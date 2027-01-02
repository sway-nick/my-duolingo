import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SUPPORTED_LOCALE_CODES } from '../frontend/config/locales.js';
import {
  PRO_KEYS,
  PRO_LIMITS,
  isProActive,
  setEntitlement,
  getEntitlement,
  clearEntitlement,
  getFreeShieldsLeft,
  consumeFreeShield,
  getTestLearnedCount,
  getMicroRuleQuota,
  getUnlockableTenseIds,
  isPatternText,
} from '../frontend/services/proState.js';
import { PRO_I18N, getProStrings } from '../frontend/services/proI18n.js';
import { AdService } from '../frontend/services/adService.js';
import { ProService } from '../frontend/services/proService.js';
import { toggleFavoriteApi, getUserFavorites, addCustomWord } from '../frontend/services/api.js';

function installMockLocalStorage() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
  return store;
}

test('PRO State: defaults, entitlement set/clear, and 72h native cache TTL', () => {
  installMockLocalStorage();
  assert.equal(isProActive(), false);

  const t0 = 1_700_000_000_000;
  setEntitlement({ active: true, source: 'play', productId: 'eb_pro_lifetime', verifiedAt: t0 });
  assert.equal(isProActive(t0 + 1000), true);

  // Simulate native Capacitor environment to test 72h TTL
  const prevWin = globalThis.window;
  globalThis.window = {
    Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' },
  };
  try {
    assert.equal(isProActive(t0 + 71 * 3600 * 1000), true);
    assert.equal(isProActive(t0 + 73 * 3600 * 1000), false);
  } finally {
    globalThis.window = prevWin;
  }

  clearEntitlement();
  assert.equal(isProActive(), false);
  assert.equal(globalThis.localStorage.getItem(PRO_KEYS.ENTITLEMENT), null);
});

test('PRO State: 3 daily XP shields, calendar reset, and clock rollback protection', () => {
  installMockLocalStorage();
  const day1 = new Date(2026, 10, 15, 12, 0, 0).getTime();

  // Not PRO -> 0 shields
  assert.equal(getFreeShieldsLeft(day1), 0);
  assert.equal(consumeFreeShield(day1), false);

  setEntitlement({ active: true, source: 'play', verifiedAt: day1 });
  assert.equal(getFreeShieldsLeft(day1), PRO_LIMITS.PRO_DAILY_SHIELDS);

  assert.equal(consumeFreeShield(day1 + 1000), true);
  assert.equal(getFreeShieldsLeft(day1 + 1000), 2);
  assert.equal(consumeFreeShield(day1 + 2000), true);
  assert.equal(consumeFreeShield(day1 + 3000), true);
  assert.equal(getFreeShieldsLeft(day1 + 3000), 0);
  assert.equal(consumeFreeShield(day1 + 4000), false);

  // Clock rolled back 2 days -> must NOT reset shields
  const rolledBack = day1 - 2 * 86400 * 1000;
  assert.equal(getFreeShieldsLeft(rolledBack), 0);
  assert.equal(consumeFreeShield(rolledBack), false);

  // Next calendar day -> resets to 3
  const day2 = new Date(2026, 10, 16, 9, 0, 0).getTime();
  assert.equal(getFreeShieldsLeft(day2), 3);
});

test('PRO Quotas: test learned count, micro-rules, tense thresholds, and pattern detection', () => {
  const progress = {
    w1: { inputCorrect: 1, mastered: true },
    w2: { inputCorrect: 2, mastered: true },
    w3: { inputCorrect: 0, mastered: true }, // cards_know only, not input test
    w4: { inputCorrect: 1, mastered: false },
  };
  assert.equal(getTestLearnedCount(progress), 2);

  assert.equal(getMicroRuleQuota(0), 5);
  assert.equal(getMicroRuleQuota(29), 5);
  assert.equal(getMicroRuleQuota(30), 6);
  assert.equal(getMicroRuleQuota(65), 7);

  assert.deepEqual(getUnlockableTenseIds(0), ['present_simple', 'past_simple', 'future_simple']);
  assert.ok(getUnlockableTenseIds(150).includes('present_continuous'));
  assert.ok(!getUnlockableTenseIds(149).includes('present_continuous'));
  assert.equal(getUnlockableTenseIds(2500).length, 16);

  assert.equal(isPatternText('apple'), false);
  assert.equal(isPatternText('  apple  '), false);
  assert.equal(isPatternText('look forward to'), true);
  assert.equal(isPatternText('give up'), true);
});

test('AdService + PRO: interstitials disabled, banner disabled, 3 free daily shields', async () => {
  installMockLocalStorage();
  const origDisabled = AdService.interstitialsDisabled;
  AdService.interstitialsDisabled = false;
  try {
    // Set install time > 7 days ago so grace period is inactive
    globalThis.localStorage.setItem('myduo_first_install_time', String(Date.now() - 10 * 86400 * 1000));
    assert.equal(AdService.canShowHourlyInterstitial(), true);

    setEntitlement({ active: true, source: 'play', verifiedAt: Date.now() });
    assert.equal(AdService.canShowHourlyInterstitial(), false);

    // Banner suppressed when PRO
    AdService.isBannerActive = false;
    await AdService.showBottomBanner();
    assert.equal(AdService.isBannerActive, false);

    // 3 free shields work even when offline
    const origIsOnline = AdService.isOnline;
    AdService.isOnline = () => false;
    try {
      for (let i = 0; i < 3; i++) {
        const res = await AdService.showShieldRewardedAd();
        assert.equal(res.rewardEarned, true);
        assert.equal(res.source, 'pro_free');
      }
      // 4th shield falls back to normal offline check
      const res4 = await AdService.showShieldRewardedAd();
      assert.equal(res4.rewardEarned, false);
      assert.equal(res4.isOffline, true);
    } finally {
      AdService.isOnline = origIsOnline;
      clearEntitlement();
    }
  } finally {
    AdService.interstitialsDisabled = origDisabled;
  }
});

test('PRO I18N: all 36 locales + pt-br & es-mx have all 22 keys and placeholders', () => {
  const requiredKeys = [
    'pro_title',
    'pro_badge',
    'pro_buy',
    'pro_restore',
    'pro_restore_none',
    'pro_promo_placeholder',
    'pro_promo_apply',
    'pro_promo_ok',
    'pro_promo_bad',
    'pro_pending',
    'pro_benefit_noads',
    'pro_benefit_grammar',
    'pro_benefit_favs',
    'pro_benefit_shields',
    'pro_benefit_pdf',
    'pro_fav_limit',
    'pro_pattern_only',
    'pro_unlock_learn_or_pro',
    'pro_shields_left',
    'pro_discount',
    'pro_thanks',
    'pro_sim_free_on',
    'pro_sim_free_off',
    'pro_purchase_err',
    'pro_billing_unavailable',
    'pro_rewarded_unlock_btn',
    'pro_rewarded_unlock_ok',
  ];

  const expectedLocales = [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx'];
  for (const loc of expectedLocales) {
    const dict = PRO_I18N[loc];
    assert.ok(dict, `Missing PRO_I18N locale: ${loc}`);
    for (const key of requiredKeys) {
      assert.equal(typeof dict[key], 'string', `Missing key ${key} in ${loc}`);
      assert.ok(dict[key].trim().length > 0, `Empty key ${key} in ${loc}`);
    }
    assert.ok(dict.pro_unlock_learn_or_pro.includes('{n}'), `Missing {n} in pro_unlock_learn_or_pro for ${loc}`);
    assert.ok(dict.pro_shields_left.includes('{n}'), `Missing {n} in pro_shields_left for ${loc}`);
    assert.ok(dict.pro_discount.includes('{p}'), `Missing {p} in pro_discount for ${loc}`);
  }

  assert.equal(getProStrings('pt-BR'), PRO_I18N['pt-br']);
  assert.equal(getProStrings('es-MX'), PRO_I18N['es-mx']);
  assert.equal(getProStrings('xx-unknown'), PRO_I18N.en);
});

test('Free-tier gates: 100 Favorites limit and custom pattern block (bypassed in PRO)', async () => {
  installMockLocalStorage();
  clearEntitlement();

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options = {}) => {
    const body = options.body ? JSON.parse(options.body) : {};
    return {
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: {
          word: {
            id: `custom_mock_${Date.now()}`,
            word: body.word,
            translation: body.translation,
            category: body.category || 'Общие',
            notes: body.notes || '',
          },
        },
      }),
    };
  };

  try {
    // Seed 100 favorites for guest user
    const seed = Array.from({ length: 100 }, (_, i) => `w_${i}`);
    globalThis.localStorage.setItem('favs_guest', JSON.stringify(seed));

    const blockedFav = await toggleFavoriteApi('w_101', true);
    assert.deepEqual(blockedFav, { blocked: 'favorites_limit' });
    assert.equal(getUserFavorites().length, 100);

    // Custom pattern blocked in free mode
    const blockedPattern = await addCustomWord({ word: 'look forward to', translation: 'ждать', category: 'Pattern', notes: '' });
    assert.deepEqual(blockedPattern, { blocked: 'custom_pattern' });

    // Single word allowed in free mode
    const okWord = await addCustomWord({ word: 'serendipity', translation: 'интуиция', category: 'Общие', notes: 'good word' });
    assert.equal(okWord?.blocked, undefined);
    assert.equal(okWord?.word?.word, 'serendipity');

    // PRO unlocks > 100 favorites and custom patterns
    setEntitlement({ active: true, source: 'play', verifiedAt: Date.now() });
    await toggleFavoriteApi('w_101', true);
    assert.equal(getUserFavorites().length, 101);

    const okPattern = await addCustomWord({ word: 'break a leg', translation: 'удачи', category: 'Pattern', notes: '' });
    assert.equal(okPattern?.blocked, undefined);
    assert.equal(okPattern?.word?.word, 'break a leg');
  } finally {
    globalThis.fetch = origFetch;
    clearEntitlement();
  }
});

test('ProService: rejects short promo codes (<12 chars) and exposes openPaywall', async () => {
  const shortRes = await ProService.redeemPromoCode('SHORT123');
  assert.deepEqual(shortRes, { ok: false, reason: 'invalid' });
  assert.equal(typeof ProService.openPaywall, 'function');
  assert.equal(typeof ProService.restore, 'function');
});

test('ProService: clears promo entitlement on logout while preserving play entitlement', () => {
  installMockLocalStorage();
  const listeners = {};
  const origWindow = globalThis.window;
  globalThis.window = {
    ...(origWindow || {}),
    addEventListener: (ev, cb) => {
      listeners[ev] = listeners[ev] || [];
      listeners[ev].push(cb);
    },
    dispatchEvent: (ev) => {
      const list = listeners[ev?.type] || [];
      for (const cb of list) cb(ev);
      return true;
    },
  };
  try {
    ProService._logoutListenerBound = false;
    ProService._bindLogoutCleanup();

    // 1. Promo entitlement must be cleared on myduo:pre_logout
    setEntitlement({ active: true, source: 'promo', tokenHash: 'abc123', verifiedAt: Date.now() });
    globalThis.localStorage.setItem(PRO_KEYS.PROMO_REDEEMED, 'abc123');
    assert.equal(isProActive(), true);
    globalThis.window.dispatchEvent({ type: 'myduo:pre_logout' });
    assert.equal(isProActive(), false);
    assert.equal(globalThis.localStorage.getItem(PRO_KEYS.PROMO_REDEEMED), null);

    // 2. Play entitlement must remain intact on myduo:pre_logout
    setEntitlement({ active: true, source: 'play', verifiedAt: Date.now() });
    assert.equal(isProActive(), true);
    globalThis.window.dispatchEvent({ type: 'myduo:pre_logout' });
    assert.equal(isProActive(), true);
    clearEntitlement();
  } finally {
    globalThis.window = origWindow;
  }
});

test('PRO State: setDebugForceFree overrides active Play PRO without erasing entitlement', async () => {
  const { isDebugForceFree, setDebugForceFree } = await import('../frontend/services/proState.js');
  installMockLocalStorage();
  setEntitlement({ active: true, source: 'play', verifiedAt: Date.now() });
  assert.equal(isProActive(), true);
  assert.equal(isDebugForceFree(), false);

  setDebugForceFree(true);
  assert.equal(isDebugForceFree(), true);
  assert.equal(isProActive(), false, 'Force Free must disable PRO across the app');

  setDebugForceFree(false);
  assert.equal(isDebugForceFree(), false);
  assert.equal(isProActive(), true, 'Disabling Force Free restores original Play PRO');
  clearEntitlement();
});

test('PRO Rewarded 24h Fallback: expiry, rollback guard, revalidate preservation, and BILLING_UNAVAILABLE handling', async () => {
  installMockLocalStorage();
  const prevWin = globalThis.window;

  const t0 = 1_750_000_000_000;
  setEntitlement({
    active: true,
    source: 'rewarded',
    productId: 'eb_pro_lifetime',
    verifiedAt: t0,
    expiresAt: t0 + 24 * 3600 * 1000,
  });
  assert.equal(isProActive(t0 + 1000), true, 'Rewarded PRO active immediately');
  assert.equal(isProActive(t0 + 23 * 3600 * 1000), true, 'Rewarded PRO active at 23h');
  assert.equal(isProActive(t0 + 24 * 3600 * 1000 + 1), false, 'Rewarded PRO expires after 24h');
  assert.equal(isProActive(t0 - 2 * 3600 * 1000), false, 'Clock rollback guard blocks rolled-back rewarded PRO');
  clearEntitlement();

  let getDetailsCalls = 0;
  let purchaseCalls = 0;
  globalThis.window = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        Billing: {
          addListener: async () => ({ remove: () => {} }),
          init: async () => ({ ready: true, responseCode: 0, billingUnavailable: false }),
          queryPurchases: async () => ({ purchases: [] }),
          getProductDetails: async () => {
            getDetailsCalls++;
            if (getDetailsCalls === 1) {
              const err = new Error('Product details unavailable: An internal error occurred.');
              err.code = 6;
              throw err;
            }
            return { productId: 'eb_pro_lifetime', formattedPrice: '$19.99', priceMicros: 19990000, currency: 'USD', offers: [{ offerToken: 'tok1', formattedPrice: '$19.99', priceMicros: 19990000 }] };
          },
          purchase: async () => {
            purchaseCalls++;
            if (purchaseCalls === 1) {
              return { status: 'error', responseCode: 6, debugMessage: 'An internal error occurred.' };
            }
            return { status: 'error', responseCode: 3, debugMessage: 'Billing Unavailable' };
          },
          acknowledge: async () => ({ ok: true }),
        },
      },
    },
    trackEvent: () => {},
  };

  try {
    ProService._initialized = false;
    ProService._initPromise = null;
    ProService._cachedOffer = null;
    ProService._billingUnavailable = false;

    await ProService.init();
    assert.equal(ProService.isBillingUnavailable(), false);

    // 1. Transient code 6 in getOffer retries and succeeds
    const offer = await ProService.getOffer();
    assert.equal(offer?.formattedPrice, '$19.99');
    assert.equal(getDetailsCalls, 2);

    // 2. Transient code 6 in purchase retries, then sees code 3 (BILLING_UNAVAILABLE)
    const pRes = await ProService.purchase();
    assert.equal(pRes.status, 'billing_unavailable');
    assert.equal(ProService.isBillingUnavailable(), true);
    assert.equal(purchaseCalls, 2);

    // 3. Subsequent purchase short-circuits cleanly without hitting Play error again
    const pRes2 = await ProService.purchase();
    assert.equal(pRes2.status, 'billing_unavailable');
    assert.equal(purchaseCalls, 2);

    // 4. Rewarded ad fallback grants 24h PRO and survives revalidate()
    const unlockRes = await ProService.unlockWithRewardedAd({
      showLanguagePackRewardedAd: async () => ({ rewardEarned: true }),
    });
    assert.equal(unlockRes.unlocked, true);
    assert.equal(isProActive(), true);
    assert.equal(await ProService.revalidate(), true, 'revalidate() must preserve active rewarded PRO');
  } finally {
    clearEntitlement();
    ProService._billingUnavailable = false;
    ProService._cachedOffer = null;
    globalThis.window = prevWin;
  }
});
test('PRO Billing Audit Guards: offline revalidate preserves Play PRO, acknowledge dedup, and native BillingPlugin/MainActivity guards', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  installMockLocalStorage();
  const prevWin = globalThis.window;

  let queryPurchasesResp = { ok: false, responseCode: 2, purchases: [] };
  let ackCalls = 0;

  globalThis.window = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        Billing: {
          addListener: async () => ({ remove: () => {} }),
          init: async () => ({ ready: true, responseCode: 0, billingUnavailable: false }),
          queryPurchases: async () => queryPurchasesResp,
          acknowledge: async () => {
            ackCalls++;
            return { ok: true };
          },
        },
      },
    },
  };

  try {
    ProService._ackInFlight = new Set();
    ProService._ackedTokens = new Set();

    // 1. Offline / non-OK queryPurchases must preserve active Play PRO
    setEntitlement({ active: true, source: 'play', productId: 'eb_pro_lifetime', verifiedAt: Date.now() });
    assert.equal(await ProService.revalidate(), true);
    assert.equal(isProActive(), true, 'Non-authoritative queryPurchases (ok: false) must NOT clear Play PRO');

    // 2. Authoritative OK empty queryPurchases must clear revoked Play PRO
    queryPurchasesResp = { ok: true, responseCode: 0, purchases: [] };
    assert.equal(await ProService.revalidate(), false);
    assert.equal(isProActive(), false, 'Authoritative queryPurchases (ok: true, empty) must clear revoked Play PRO');

    // 3. Concurrent _grantFromPlayPurchase calls must acknowledge token strictly once
    const purchasePayload = {
      productId: 'eb_pro_lifetime',
      purchaseToken: 'tok_dedup_1',
      orderId: 'GPA.1234',
      acknowledged: false,
    };
    await Promise.all([
      ProService._grantFromPlayPurchase(purchasePayload),
      ProService._grantFromPlayPurchase(purchasePayload),
    ]);
    assert.equal(ackCalls, 1, 'acknowledge must be deduplicated per purchaseToken');

    // 4. Native Android source guards
    const billingJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/englishbreakfast/app/BillingPlugin.java'),
      'utf8'
    );
    assert.ok(billingJava.includes('PENDING_PURCHASE_STALE_MS'), 'BillingPlugin must guard stale pendingPurchaseCall');
    assert.ok(billingJava.includes('ret.put("ok", ok)'), 'BillingPlugin.queryPurchases must return explicit ok flag');
    assert.ok(billingJava.includes('if (pendingPurchaseCall != null)'), 'BillingPlugin must guard resetClient/onPurchasesUpdated');

    const mainJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/englishbreakfast/app/MainActivity.java'),
      'utf8'
    );
    assert.ok(mainJava.includes('InstallStatus.DOWNLOADED'), 'MainActivity must handle InstallStatus.DOWNLOADED');
    assert.ok(mainJava.includes('completeUpdate()'), 'MainActivity must call completeUpdate() for FLEXIBLE updates');
    assert.ok(billingJava.includes('ret.put("flowLaunched", true)'), 'BillingPlugin.onPurchasesUpdated must mark flowLaunched=true');
    assert.ok(billingJava.includes('ret.put("flowLaunched", false)'), 'BillingPlugin pre-launch failures must mark flowLaunched=false');
    assert.ok(billingJava.includes('selectBestOffer'), 'BillingPlugin must select lowest-price offer');
  } finally {
    clearEntitlement();
    ProService._ackInFlight = new Set();
    ProService._ackedTokens = new Set();
    globalThis.window = prevWin;
  }
});
test('PRO Billing Fixes: no double Play sheet on post-launch error & accurate strikethrough fullFormattedPrice', async () => {
  installMockLocalStorage();
  const prevWin = globalThis.window;

  let productDetailsPayload = null;
  let purchaseResponses = [];
  let purchaseCalls = 0;

  globalThis.window = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        Billing: {
          addListener: async () => ({ remove: () => {} }),
          init: async () => ({ ready: true, responseCode: 0, billingUnavailable: false }),
          queryPurchases: async () => ({ ok: true, responseCode: 0, purchases: [] }),
          getProductDetails: async () => productDetailsPayload,
          purchase: async () => {
            const resp = purchaseResponses[purchaseCalls] || purchaseResponses[purchaseResponses.length - 1];
            purchaseCalls++;
            return resp;
          },
          acknowledge: async () => ({ ok: true }),
        },
      },
    },
    trackEvent: () => {},
  };

  try {
    // 1. Single discounted offer where top-level details.formattedPrice equals discounted price ($9.99):
    //    must NEVER return $9.99 as fullFormattedPrice; must format 19990000 micros (~$19.99).
    ProService._cachedOffer = null;
    ProService._billingUnavailable = false;
    productDetailsPayload = {
      productId: 'eb_pro_lifetime',
      formattedPrice: '$9.99',
      priceMicros: 9990000,
      currency: 'USD',
      offerToken: 'tok_disc_only',
      offers: [
        {
          offerId: 'promo50',
          offerToken: 'tok_disc_only',
          formattedPrice: '$9.99',
          priceMicros: 9990000,
          fullPriceMicros: 19990000,
          discountPercent: 50,
        },
      ],
    };
    const offerSingle = await ProService.getOffer();
    assert.equal(offerSingle.formattedPrice, '$9.99');
    assert.notEqual(offerSingle.fullFormattedPrice, '$9.99', 'Strikethrough full price must never equal discounted price');
    assert.ok(String(offerSingle.fullFormattedPrice || '').includes('19.99'), `Expected 19.99 in fullFormattedPrice, got ${offerSingle.fullFormattedPrice}`);
    assert.equal(offerSingle.discountPercent, 50);

    // 2. Multi-offer list [base ($19.99), discounted ($9.99)]:
    //    must select lowest-price offer (tok_disc) and reuse base offer's exact formattedPrice ($19.99).
    ProService._cachedOffer = null;
    productDetailsPayload = {
      productId: 'eb_pro_lifetime',
      formattedPrice: '$19.99',
      priceMicros: 19990000,
      currency: 'USD',
      offerToken: 'tok_base',
      offers: [
        {
          offerId: '',
          offerToken: 'tok_base',
          formattedPrice: 'US$19.99',
          priceMicros: 19990000,
          fullPriceMicros: 19990000,
          discountPercent: 0,
        },
        {
          offerId: 'promo50',
          offerToken: 'tok_disc',
          formattedPrice: 'US$9.99',
          priceMicros: 9990000,
          fullPriceMicros: 19990000,
          discountPercent: 50,
        },
      ],
    };
    const offerMulti = await ProService.getOffer();
    assert.equal(offerMulti.offerToken, 'tok_disc', 'Must pick lowest-price offer token');
    assert.equal(offerMulti.formattedPrice, 'US$9.99');
    assert.equal(offerMulti.fullFormattedPrice, 'US$19.99');
    assert.equal(offerMulti.discountPercent, 50);

    // 3. Post-launch error (flowLaunched: true, e.g. card declined code 6 in onPurchasesUpdated):
    //    must NOT relaunch Play sheet automatically.
    purchaseCalls = 0;
    purchaseResponses = [
      { status: 'error', responseCode: 6, debugMessage: 'Payment declined', flowLaunched: true },
      { status: 'purchased', responseCode: 0, purchaseToken: 'should_not_run', flowLaunched: true },
    ];
    const postLaunchRes = await ProService.purchase();
    assert.equal(postLaunchRes.status, 'error');
    assert.equal(purchaseCalls, 1, 'Post-launch error (flowLaunched: true) must NOT re-open Google Play sheet');

    // 4. Pre-launch transient error (flowLaunched: false, e.g. disconnected before sheet opened):
    //    still retries once seamlessly.
    purchaseCalls = 0;
    purchaseResponses = [
      { status: 'error', responseCode: -1, debugMessage: 'Billing client not ready', flowLaunched: false },
      { status: 'purchased', responseCode: 0, purchaseToken: 'tok_ok_after_retry', orderId: 'GPA.999', acknowledged: true, flowLaunched: true },
    ];
    const preLaunchRes = await ProService.purchase();
    assert.equal(preLaunchRes.status, 'purchased');
    assert.equal(purchaseCalls, 2, 'Pre-launch transient error (flowLaunched: false) must retry once');
  } finally {
    clearEntitlement();
    ProService._cachedOffer = null;
    ProService._billingUnavailable = false;
    globalThis.window = prevWin;
  }
});

test('PRO Course PDF Book: 36-locale i18n, A4 HTML export (all 7 sections + 1-page Free preview), RTL support & AndroidPrintBridge', async () => {
  const { COURSE_BOOK_I18N, getCourseBookStrings } = await import('../frontend/components/pro/courseBookI18n.js');
  const { buildCourseBookHtml, exportCourseBookPdf } = await import('../frontend/services/courseBookExportService.js');

  const bookRequiredKeys = [
    'book_nav_title',
    'book_tile_title',
    'book_tile_subtitle',
    'book_modal_title',
    'book_modal_desc',
    'book_sec_tenses',
    'book_sec_microrules',
    'book_sec_reference',
    'book_sec_irregular',
    'book_sec_spoken',
    'book_sec_pairs',
    'book_sec_favorites',
    'book_btn_export',
    'book_btn_preview',
    'book_btn_unlock_pro',
    'book_pro_locked_hint',
    'book_generating',
    'book_select_one',
    'book_toc',
    'book_prepared_for',
    'book_footer',
    'book_play_cta',
    'book_open_app_cta',
    'book_preview_badge',
    'book_word_col',
    'book_tr_col',
    'book_example_col',
    'book_formula_col',
  ];

  const expectedLocales = [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx'];
  for (const loc of expectedLocales) {
    const dict = COURSE_BOOK_I18N[loc];
    assert.ok(dict, `Missing COURSE_BOOK_I18N locale: ${loc}`);
    for (const key of bookRequiredKeys) {
      assert.equal(typeof dict[key], 'string', `Missing key ${key} in COURSE_BOOK_I18N[${loc}]`);
      assert.ok(dict[key].trim().length > 0, `Empty key ${key} in COURSE_BOOK_I18N[${loc}]`);
    }
    assert.match(dict.book_btn_preview, /5|۵|৫/, `book_btn_preview must mention 5 pages in ${loc}`);
    assert.equal(
      /1\s*(стр\.|Page|Seite)/i.test(dict.book_btn_preview),
      false,
      `book_btn_preview must not still say 1 page in ${loc}`
    );
  }
  assert.equal(getCourseBookStrings('pt-BR'), COURSE_BOOK_I18N['pt-br']);
  assert.equal(getCourseBookStrings('xx-unknown'), COURSE_BOOK_I18N.en);

  const sampleWords = [
    { id: 1, word: 'weak', translation: 'слабый', transcription: 'wiːk' },
    { id: 2, word: 'strong', translation: 'сильный', transcription: 'strɒŋ' },
    { id: 3, word: 'go - went - gone', translation: 'идти', category: 'Irregular verbs' },
  ];

  // 1. Full PRO Course Book (all 7 sections)
  const fullHtml = buildCourseBookHtml({
    lang: 'ru',
    sections: {
      tenses: true,
      microrules: true,
      reference: true,
      irregular: true,
      spoken: true,
      pairs: true,
      favorites: true,
    },
    allWords: sampleWords,
    favoriteWords: [sampleWords[0], sampleWords[1]],
    userName: 'Nikolay',
    isPreviewOnly: false,
  });

  assert.ok(fullHtml.includes('dir="ltr"'), 'RU course book must be LTR');
  assert.ok(fullHtml.includes('@page { size: A4 portrait;'), 'Book HTML must configure A4 print layout');
  assert.ok(fullHtml.includes('break-inside: avoid'), 'Book HTML must prevent card/table splitting');
  assert.ok(fullHtml.includes('class="grid-table"'), 'Book HTML must use print-safe 2-col table layout');
  assert.ok(fullHtml.includes('class="group-block"') && fullHtml.includes('class="items-table"'), 'Tall reference & irregular verb groups must use breakable .group-block + .items-table');
  assert.equal(fullHtml.includes('display: grid;'), false, 'Book HTML must avoid CSS grid pagination bugs in Chromium print');
  assert.equal(/\.stack-list\s*\{[^}]*flex-direction:\s*column/.test(fullHtml), false, 'stack-list must use display: block instead of flex column for clean page breaks');
  assert.ok(/\.chapter-title\s*\{[^}]*break-after:\s*avoid/.test(fullHtml), '.chapter-title must set break-after: avoid');
  assert.ok(/\.sub-title\s*\{[^}]*break-after:\s*avoid/.test(fullHtml), '.sub-title must set break-after: avoid');
  assert.ok(/\.group-head\s*\{[^}]*break-after:\s*avoid/.test(fullHtml), '.group-head must set break-after: avoid');
  assert.ok(/\.book-table thead\s*\{[^}]*display:\s*table-header-group/.test(fullHtml), '.book-table thead must repeat on page breaks');
  assert.equal(fullHtml.includes('class="group-block avoid-break"'), false, 'group-block must remain breakable across pages so headings are never stranded on blank sheets');
  assert.ok(fullHtml.includes('Nikolay'), 'Book cover must include user name');
  assert.ok(fullHtml.includes('Present Simple'), 'Tenses chapter must include Present Simple');
  assert.ok(fullHtml.includes('Present Simple Passive'), 'Tenses chapter must include Passive Matrix');
  assert.ok(fullHtml.includes('@page landscape-sheet { size: A4 landscape;'), 'Book HTML must define landscape A4 @page rule for Tense Matrix');
  assert.ok(fullHtml.includes('class="book-chapter landscape-sheet"') && fullHtml.includes('class="tense-matrix-table"'), 'Chapter 1 must include landscape Tense Matrix sheet');
  assert.ok(
    fullHtml.indexOf('class="tense-matrix-table"') < fullHtml.indexOf('class="grid-table"'),
    'Landscape Tense Matrix must appear BEFORE the detailed tense cards'
  );
  for (const aspectLabel of ['Simple', 'Continuous', 'Perfect', 'Perfect Continuous']) {
    assert.ok(fullHtml.includes(`<div class="tm-aspect-title">${aspectLabel}</div>`), `Landscape Tense Matrix must include ${aspectLabel} column`);
  }
  assert.ok(
    fullHtml.includes('tc-tok-time') && fullHtml.includes('tc-tok-cont') && fullHtml.includes('tc-tok-perf'),
    'Landscape Tense Matrix must render color-coded formula tokens'
  );
  assert.ok(
    fullHtml.includes('I work every day.') && fullHtml.includes('I will have been working for a year.'),
    'Landscape Tense Matrix must include ACTIVE_MATRIX_EXAMPLES'
  );
  assert.ok(fullHtml.includes('#157'), 'Micro-Rules chapter must render all 157 micro-rules');
  assert.ok(fullHtml.includes('Pronouns') || fullHtml.includes('Местоимения'), 'Reference chapter must include Pronouns');
  assert.ok(fullHtml.includes('go - went - gone'), 'Irregular Verbs chapter must include dictionary verb');
  assert.ok(fullHtml.includes("I&#39;m gonna"), 'Spoken English chapter must include spoken phrases');
  assert.ok(fullHtml.includes('weak') && fullHtml.includes('strong'), 'Pairs chapter must include Antonyms');
  assert.ok(fullHtml.includes('Моё Избранное (2)'), 'Favorites chapter must include user favorites');
  assert.ok(fullHtml.includes('cta-qr-wrap'), 'PRO cover must include QR wrapper');
  assert.ok(fullHtml.includes('aria-label="Google Play QR"'), 'PRO cover must include inline Google Play QR SVG');
  assert.ok(fullHtml.includes(COURSE_BOOK_I18N.ru.book_open_app_cta), 'PRO cover CTA must show open-app heading');
  assert.ok(fullHtml.includes('https://play.google.com/store/apps/details?id=com.englishbreakfast.app'), 'PRO cover must include Play Store URL');
  assert.equal(/<img\b[^>]*src="https?:/i.test(fullHtml), false, 'Book HTML must not depend on external HTTP images');
  assert.equal(/<li>\s*\d+\.\s/.test(fullHtml), false, 'PRO book TOC must not duplicate <ol> numbering');
  assert.equal(fullHtml.includes(COURSE_BOOK_I18N.ru.book_preview_badge), false, 'Full PRO book must NOT show Free Preview badge');
  assert.equal(/\bundefined\b/.test(fullHtml), false, 'Full book HTML must not contain literal undefined');
  assert.equal(/\bNaN\b/.test(fullHtml), false, 'Full book HTML must not contain literal NaN');

  // 2. Free 5-Page Preview (Cover + Full 7-Chapter TOC + Curated Samples)
  const previewHtml = buildCourseBookHtml({
    lang: 'ru',
    allWords: sampleWords,
    userName: 'Nikolay',
    isPreviewOnly: true,
  });
  assert.ok(previewHtml.includes(COURSE_BOOK_I18N.ru.book_preview_badge), 'Free preview must show preview badge');
  assert.ok(previewHtml.includes(COURSE_BOOK_I18N.ru.book_toc), 'Free preview must show Table of Contents');
  assert.ok(previewHtml.includes('Nikolay'), 'Free preview cover must include user name');
  for (const secKey of [
    'book_sec_tenses',
    'book_sec_microrules',
    'book_sec_reference',
    'book_sec_irregular',
    'book_sec_spoken',
    'book_sec_pairs',
    'book_sec_favorites',
  ]) {
    assert.ok(previewHtml.includes(COURSE_BOOK_I18N.ru[secKey]), `Free preview TOC must include ${secKey}`);
  }
  assert.equal((previewHtml.match(/<section class="cover-page">/g) || []).length, 1, 'Free preview must have 1 cover page');
  assert.equal((previewHtml.match(/<section class="book-chapter\b[^>]*>/g) || []).length, 4, 'Free preview must have 4 chapter sheets (5 pages total)');
  assert.ok(previewHtml.includes('break-before: avoid'), 'print-footer must prevent orphan break onto a blank 6th page');
  assert.equal((previewHtml.match(/class="print-footer"/g) || []).length, 1, 'Free preview must render exactly 1 footer');
  assert.ok(
    previewHtml.indexOf('class="print-footer"') < previewHtml.lastIndexOf('</section>'),
    'Free preview footer must sit inside Page 5 </section> so it never overflows onto a blank Page 6'
  );
  assert.ok(previewHtml.includes('class="book-chapter landscape-sheet"'), 'Free preview Page 2 must use landscape sheet for Tense Matrix');
  assert.ok(previewHtml.includes('class="tense-matrix-table"'), 'Free preview Page 2 must render 3x4 tense-matrix-table');
  assert.ok(previewHtml.includes('I work every day.'), 'Free preview Page 2 must include active matrix examples');
  assert.ok(previewHtml.includes('Present Simple'), 'Free preview must show Tense Matrix');
  assert.ok(previewHtml.includes('#10 '), 'Free preview must show curated Micro-Rules');
  assert.ok(previewHtml.includes('I&#39;m gonna'), 'Free preview must show Spoken English sample');
  assert.ok(previewHtml.includes('big') && previewHtml.includes('small'), 'Free preview must show Antonyms sample');
  assert.ok(previewHtml.includes('cta-qr-wrap') && previewHtml.includes('aria-label="Google Play QR"'), 'Free preview cover must include Google Play QR SVG');
  assert.ok(previewHtml.includes(COURSE_BOOK_I18N.ru.book_open_app_cta), 'Free preview QR CTA must show open-app heading');
  assert.equal(previewHtml.includes(COURSE_BOOK_I18N.ru.book_btn_unlock_pro), false, 'Free preview PDF must NOT say Открыть всю книгу в PRO');
  assert.equal(previewHtml.includes('(+151)'), false, 'Free preview Page 3 must NOT render QR-less (+151) box');
  assert.equal(/<img\b[^>]*src="https?:/i.test(previewHtml), false, 'Free preview HTML must not depend on external HTTP images');
  assert.equal(/<li>\s*\d+\.\s/.test(previewHtml), false, 'Free preview TOC must not duplicate <ol> numbering');
  assert.equal(previewHtml.includes('#157'), false, 'Free preview must NOT include all 157 micro-rules');
  assert.equal(/\bundefined\b/.test(previewHtml), false, 'Free preview HTML must not contain literal undefined');
  assert.equal(/\bNaN\b/.test(previewHtml), false, 'Free preview HTML must not contain literal NaN');

  // 3. RTL support for ar, fa, ur
  for (const rtlLang of ['ar', 'fa', 'ur']) {
    const rtlHtml = buildCourseBookHtml({ lang: rtlLang, isPreviewOnly: true });
    assert.ok(rtlHtml.includes(`lang="${rtlLang}" dir="rtl"`), `Book HTML for ${rtlLang} must set dir="rtl"`);
  }

  // 3b. Rotated landscape Tense Matrix (Android print fallback vs desktop @page landscape-sheet)
  assert.equal(fullHtml.includes('landscape-rotated"'), false, 'Desktop fullHtml must NOT add landscape-rotated class');
  assert.equal(previewHtml.includes('landscape-rotated"'), false, 'Desktop previewHtml must NOT add landscape-rotated class');

  const rotatedFullHtml = buildCourseBookHtml({
    lang: 'ru',
    sections: { tenses: true, microrules: false, reference: false, irregular: false, spoken: false, pairs: false, favorites: false },
    allWords: sampleWords,
    isPreviewOnly: false,
    rotateLandscapeSheet: true,
  });
  const rotatedPreviewHtml = buildCourseBookHtml({
    lang: 'ru',
    allWords: sampleWords,
    isPreviewOnly: true,
    rotateLandscapeSheet: true,
  });
  const rotatedRtlHtml = buildCourseBookHtml({
    lang: 'ar',
    allWords: sampleWords,
    isPreviewOnly: true,
    rotateLandscapeSheet: true,
  });
  for (const [label, html] of [
    ['rotatedFullHtml', rotatedFullHtml],
    ['rotatedPreviewHtml', rotatedPreviewHtml],
    ['rotatedRtlHtml', rotatedRtlHtml],
  ]) {
    assert.ok(html.includes('class="book-chapter landscape-sheet landscape-rotated"'), `${label} must include landscape-rotated class`);
    assert.ok(html.includes('class="landscape-rot-frame"'), `${label} must include .landscape-rot-frame`);
    assert.ok(html.includes('class="landscape-rot-inner"'), `${label} must include .landscape-rot-inner`);
    assert.ok(html.includes('transform: rotate(90deg);'), `${label} must define transform: rotate(90deg);`);
  }
  assert.ok(rotatedRtlHtml.includes('lang="ar" dir="rtl"'), 'Rotated RTL HTML must preserve dir="rtl"');

  // 4. AndroidPrintBridge invocation + auto-detection of Android rotated landscape matrix
  const prevWin2 = globalThis.window;
  let printedJob = null;
  let printedHtmlLen = 0;
  globalThis.window = {
    AndroidPrintBridge: {
      printHtmlDocument(html, jobName) {
        printedHtmlLen = html.length;
        printedJob = jobName;
        return true;
      },
    },
  };
  try {
    const androidAutoHtml = buildCourseBookHtml({
      lang: 'ru',
      allWords: sampleWords,
      isPreviewOnly: true,
    });
    assert.ok(
      androidAutoHtml.includes('class="book-chapter landscape-sheet landscape-rotated"'),
      'buildCourseBookHtml must auto-enable landscape-rotated when AndroidPrintBridge is present'
    );
    const res = await exportCourseBookPdf(fullHtml, 'English_Breakfast_Course');
    assert.equal(res.ok, true);
    assert.equal(res.mode, 'android_print');
    assert.equal(printedJob, 'English_Breakfast_Course');
    assert.ok(printedHtmlLen > 10000);
  } finally {
    globalThis.window = prevWin2;
  }

  // 5. Verify native MainActivity bridge & UI wiring
  const mainActivitySrc = fs.readFileSync(
    path.resolve('android/app/src/main/java/com/englishbreakfast/app/MainActivity.java'),
    'utf8'
  );
  assert.ok(mainActivitySrc.includes('"AndroidPrintBridge"'), 'MainActivity must register AndroidPrintBridge');
  assert.ok(mainActivitySrc.includes('printHtmlDocument'), 'MainActivity must expose printHtmlDocument');
  assert.ok(mainActivitySrc.includes('PrintManager'), 'MainActivity must use Android PrintManager');
  assert.ok(mainActivitySrc.includes('ISO_A4'), 'MainActivity must configure ISO_A4 print attributes');
  assert.ok(mainActivitySrc.includes('if (!isTrustedOrigin()) return false;'), 'printHtmlDocument must guard trusted origin');

  const grammarHubSrc = fs.readFileSync(path.resolve('frontend/components/favorites/GrammarHubView.js'), 'utf8');
  const settingsSrc = fs.readFileSync(path.resolve('frontend/components/settings/SettingsView.js'), 'utf8');
  const paywallSrc = fs.readFileSync(path.resolve('frontend/components/pro/ProPaywallModal.js'), 'utf8');
  assert.ok(grammarHubSrc.includes('course_pdf_export'), 'GrammarHubView must include PDF export tile');
  assert.equal(settingsSrc.includes('btn-settings-course-pdf'), false, 'SettingsView must NOT include PDF export button');
  assert.ok(paywallSrc.includes('pro_benefit_pdf'), 'ProPaywallModal must advertise PDF export benefit');

  const appLayoutSrc = fs.readFileSync(path.resolve('frontend/components/layout/AppLayout.js'), 'utf8');
  const indexHtmlSrc = fs.readFileSync(path.resolve('frontend/index.html'), 'utf8');
  const modalSrc = fs.readFileSync(path.resolve('frontend/components/pro/CourseBookModal.js'), 'utf8');
  assert.ok(appLayoutSrc.includes('id="drawer-course-pdf-btn"'), 'AppLayout burger drawer must include #drawer-course-pdf-btn');
  assert.ok(appLayoutSrc.includes('CourseBookModal.js'), 'AppLayout must lazily open CourseBookModal');
  assert.ok(appLayoutSrc.includes('drawer_course_pdf_click'), 'AppLayout must track drawer_course_pdf_click');
  const updateTrIdx = appLayoutSrc.indexOf('export function updateDrawerTranslations()');
  assert.ok(updateTrIdx >= 0 && appLayoutSrc.slice(updateTrIdx, updateTrIdx + 2600).includes('#drawer-course-pdf-btn'), 'updateDrawerTranslations must refresh #drawer-course-pdf-btn');
  assert.ok(indexHtmlSrc.includes('#drawer-course-pdf-btn'), 'index.html myduo:lang_changed must refresh #drawer-course-pdf-btn');
  const backBtnIdx = indexHtmlSrc.indexOf('window.handleAndroidBackButton = function()');
  assert.ok(backBtnIdx >= 0, 'index.html must define window.handleAndroidBackButton');
  const backBtnEndIdx = indexHtmlSrc.indexOf('// Also wire to Capacitor App plugin', backBtnIdx);
  const backBtnSlice = indexHtmlSrc.slice(backBtnIdx, backBtnEndIdx > backBtnIdx ? backBtnEndIdx : backBtnIdx + 4000);
  assert.ok(backBtnSlice.includes('#eb-course-book-modal'), 'handleAndroidBackButton must detect #eb-course-book-modal');
  assert.ok(backBtnSlice.includes('#eb-book-close-btn'), 'handleAndroidBackButton must click #eb-book-close-btn');
  assert.ok(backBtnSlice.includes('#fairy-tale-survey-overlay'), 'handleAndroidBackButton must detect #fairy-tale-survey-overlay');
  assert.ok(backBtnSlice.includes('#review-funnel-overlay'), 'handleAndroidBackButton must detect #review-funnel-overlay');
  assert.ok(modalSrc.includes('res?.data'), 'CourseBookModal must unwrap { success, data } payload returned by getWords()');

  // 6. Regression: buildCourseBookHtml unwraps { success: true, data: [...] } allWords payload
  const wrappedWordsPayload = {
    success: true,
    data: [
      ...sampleWords,
      { id: 4, word: 'buy bought bought', translation: 'покупать', category: 'Irregular verbs' },
      { id: 5, word: 'big', translation: 'большой' },
      { id: 6, word: 'small', translation: 'маленький' },
    ],
  };
  const wrappedPreview = buildCourseBookHtml({
    lang: 'ru',
    allWords: wrappedWordsPayload,
    isPreviewOnly: true,
  });
  assert.ok(wrappedPreview.includes('buy bought bought'), 'Wrapped payload must render full 3 irregular verb forms');
  assert.ok(wrappedPreview.includes('покупать'), 'Wrapped payload must render irregular verb locale translation');
  assert.ok(wrappedPreview.includes('большой ↔ маленький'), 'Wrapped payload must render antonym locale translations');

  // 7. CourseBookModal lists all Favorites folders with scrollable inner list & buildCourseBookHtml exports selectedCollections
  assert.ok(modalSrc.includes('getAllCollectionsSummary'), 'CourseBookModal must import/use getAllCollectionsSummary');
  assert.ok(modalSrc.includes('getCollectionWords'), 'CourseBookModal must import/use getCollectionWords');
  assert.ok(modalSrc.includes('data-book-col='), 'CourseBookModal must render checkboxes for Favorites folders');
  assert.ok(modalSrc.includes('overflow:hidden') && modalSrc.includes('overflow-y:auto'), 'CourseBookModal must scroll #eb-book-sections inside fixed-height flex modal');
  assert.ok(
    modalSrc.includes("'antonyms'") && modalSrc.includes("'tricky_sounds'") && modalSrc.includes("'confusing_words'"),
    'CourseBookModal must exclude duplicate pair collections already covered by core chapter 6'
  );

  const foldersOnlyHtml = buildCourseBookHtml({
    lang: 'ru',
    sections: {
      tenses: false,
      microrules: false,
      reference: false,
      irregular: false,
      spoken: false,
      pairs: false,
      favorites: false,
    },
    selectedCollections: [
      {
        id: 'col_custom_1',
        icon: '📘',
        title: 'Мой урок',
        words: [{ id: 101, word: 'coffee', translation: 'кофе', transcription: 'ˈkɒfi' }],
      },
      {
        id: 'it_terms',
        icon: '💻',
        title: 'IT термины',
        words: [{ id: 102, word: 'deploy', translation: 'развертывать', notes: 'Выкладка кода в прод' }],
      },
    ],
    allWords: sampleWords,
    favoriteWords: [],
    isPreviewOnly: false,
  });
  assert.ok(foldersOnlyHtml.includes('1. 📘 Мой урок (1)'), 'Selected custom collection must render as numbered chapter 1');
  assert.ok(foldersOnlyHtml.includes('2. 💻 IT термины (1)'), 'Selected built-in folder must render as numbered chapter 2');
  assert.ok(foldersOnlyHtml.includes('coffee') && foldersOnlyHtml.includes('кофе'), 'Custom folder word & translation must render');
  assert.ok(foldersOnlyHtml.includes('deploy') && foldersOnlyHtml.includes('Выкладка кода в прод'), 'IT folder word & note must render');
  assert.ok(foldersOnlyHtml.includes('class="grid-table pair-grid-table"'), 'Collection chapters must use print-safe table layout');
  assert.equal(foldersOnlyHtml.includes('Present Simple'), false, 'Unchecked core chapters must be omitted when exporting only folders');
});

test('PRO Billing Resilience: concurrent getOffer/revalidate deduplication and PBL 8 native guards', async () => {
  installMockLocalStorage();
  const prevWin = globalThis.window;

  let getDetailsCalls = 0;
  let queryPurchasesCalls = 0;
  let shouldFailOffer = true;

  globalThis.window = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        Billing: {
          addListener: async () => ({ remove: () => {} }),
          init: async () => ({ ready: true, responseCode: 0, billingUnavailable: false }),
          queryPurchases: async () => {
            queryPurchasesCalls++;
            await new Promise((r) => setTimeout(r, 20));
            return { ok: true, responseCode: 0, purchases: [] };
          },
          getProductDetails: async () => {
            getDetailsCalls++;
            await new Promise((r) => setTimeout(r, 20));
            if (shouldFailOffer) {
              const err = new Error('Product details unavailable: An internal error occurred.');
              err.code = 6;
              throw err;
            }
            return {
              productId: 'eb_pro_lifetime',
              formattedPrice: '$19.99',
              priceMicros: 19990000,
              currency: 'USD',
              offers: [{ offerToken: 'tok_dedup', formattedPrice: '$19.99', priceMicros: 19990000 }],
            };
          },
        },
      },
    },
  };

  try {
    ProService._cachedOffer = null;
    ProService._offerPromise = null;
    ProService._revalidatePromise = null;
    ProService._billingUnavailable = false;

    // 1. Concurrent getOffer calls share a single in-flight IPC call
    const [failedOffer1, failedOffer2] = await Promise.all([
      ProService.getOffer({ allowRetry: false }),
      ProService.getOffer({ allowRetry: false }),
    ]);
    assert.equal(failedOffer1, null);
    assert.equal(failedOffer2, null);
    assert.equal(getDetailsCalls, 1, 'Concurrent getOffer() calls must share a single Billing.getProductDetails call');
    assert.equal(ProService._offerPromise, null, '_offerPromise must reset after failure');

    // Subsequent getOffer() after failure can retry cleanly
    shouldFailOffer = false;
    const recoveredOffer = await ProService.getOffer({ allowRetry: false });
    assert.equal(recoveredOffer?.formattedPrice, '$19.99');
    assert.equal(getDetailsCalls, 2, 'Subsequent getOffer() after reset must execute new IPC call');

    // 2. Concurrent revalidate calls share a single in-flight IPC call
    const [rev1, rev2] = await Promise.all([
      ProService.revalidate(),
      ProService.revalidate(),
    ]);
    assert.equal(rev1, false);
    assert.equal(rev2, false);
    assert.equal(queryPurchasesCalls, 1, 'Concurrent revalidate() calls must share a single Billing.queryPurchases call');
    assert.equal(ProService._revalidatePromise, null, '_revalidatePromise must reset after completion');

    // 3. Native BillingPlugin PBL 8.0 source guards
    const billingJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/englishbreakfast/app/BillingPlugin.java'),
      'utf8'
    );
    assert.ok(billingJava.includes('enableAutoServiceReconnection()'), 'BillingPlugin must enable PBL 8 auto reconnection');
    assert.equal(billingJava.includes('resetClient('), false, 'BillingPlugin must NOT manually endConnection/resetClient on retries');
    assert.ok(billingJava.includes('getUnfetchedProductList()'), 'BillingPlugin must inspect PBL 8 unfetchedProductList');
    assert.ok(billingJava.includes('UnfetchedProduct.StatusCode.PRODUCT_NOT_FOUND'), 'BillingPlugin must map PRODUCT_NOT_FOUND');
    assert.ok(billingJava.includes('UnfetchedProduct.StatusCode.NO_ELIGIBLE_OFFER'), 'BillingPlugin must map NO_ELIGIBLE_OFFER');
    assert.ok(billingJava.includes('handleOnDestroy()'), 'BillingPlugin must tear down BillingClient in handleOnDestroy');
  } finally {
    clearEntitlement();
    ProService._cachedOffer = null;
    ProService._offerPromise = null;
    ProService._revalidatePromise = null;
    ProService._billingUnavailable = false;
    globalThis.window = prevWin;
  }
});

test('PRO Billing Hardening (Option C): unfetched/code 4/code 3, stale offerToken retry, PENDING already_owned, ack error & Java guards', async () => {
  installMockLocalStorage();
  const prevWin = globalThis.window;
  const events = [];

  let getDetailsCalls = 0;
  let getDetailsImpl = async () => null;
  let purchaseCalls = 0;
  let purchaseImpl = async () => ({ status: 'cancelled', responseCode: 1 });
  let queryPurchasesImpl = async () => ({ ok: true, responseCode: 0, purchases: [] });
  let ackImpl = async () => ({ ok: true, responseCode: 0, debugMessage: '' });

  globalThis.window = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        Billing: {
          addListener: async () => ({ remove: () => {} }),
          init: async () => ({ ready: true, responseCode: 0, billingUnavailable: false }),
          getProductDetails: async () => {
            getDetailsCalls++;
            return getDetailsImpl();
          },
          purchase: async (params) => {
            purchaseCalls++;
            return purchaseImpl(params);
          },
          queryPurchases: async () => queryPurchasesImpl(),
          acknowledge: async (params) => ackImpl(params),
        },
      },
    },
    trackEvent: (name, params) => events.push({ name, params: params || {} }),
  };

  const resetSvc = () => {
    ProService._initialized = true;
    ProService._initPromise = null;
    ProService._cachedOffer = null;
    ProService._cachedOfferAt = 0;
    ProService._billingUnavailable = false;
    ProService._lastBillingCode = 0;
    ProService._unavailableReason = null;
    ProService._lastOfferError = null;
    ProService._hasPendingPurchase = false;
    ProService._ackInFlight = new Set();
    ProService._ackedTokens = new Set();
    ProService._unackedTokens = new Set();
    ProService._lastFirestoreCheckAt = 0;
    ProService._offerPromise = null;
    ProService._revalidatePromise = null;
    events.length = 0;
    getDetailsCalls = 0;
    purchaseCalls = 0;
  };

  try {
    // 1. PBL 8 code 0 + unfetched:NO_ELIGIBLE_OFFER / PRODUCT_NOT_FOUND / code 4 -> permanent unavailable, NO retry
    for (const errCase of [
      { code: '0', message: 'Product details unavailable: unfetched:NO_ELIGIBLE_OFFER' },
      { code: '0', message: 'Product details unavailable: unfetched:PRODUCT_NOT_FOUND' },
      { code: '4', message: 'Product details unavailable: Item unavailable' },
    ]) {
      resetSvc();
      getDetailsImpl = async () => {
        const err = new Error(errCase.message);
        err.code = errCase.code;
        throw err;
      };
      const offer = await ProService.getOffer({ allowRetry: true });
      assert.equal(offer, null);
      assert.equal(ProService.isBillingUnavailable(), true, `Expected unavailable for ${errCase.message}`);
      assert.equal(getDetailsCalls, 1, `Must NOT retry permanent error: ${errCase.message}`);
      const offerErr = events.find((e) => e.name === 'pro_offer_load_error');
      assert.ok(offerErr, `Expected pro_offer_load_error for ${errCase.message}`);
      assert.equal(offerErr.params.permanent, true);
    }

    // 2. Empty offer list (formattedPrice: null) -> must NOT cache null-price offer, marks unavailable
    resetSvc();
    getDetailsImpl = async () => ({
      productId: 'eb_pro_lifetime',
      offers: [],
    });
    const emptyOffer = await ProService.getOffer({ allowRetry: true });
    assert.equal(emptyOffer, null);
    assert.equal(ProService._cachedOffer, null);
    assert.equal(ProService.getCachedOffer(), null);
    assert.equal(ProService.isBillingUnavailable(), true);
    assert.ok(events.some((e) => e.name === 'pro_offer_load_error' && e.params.reason === 'empty_offer_price'));

    // 3a. Stale cached offerToken hitting code 4 (flowLaunched: false) -> clears cache & retries once without offerToken -> succeeds
    resetSvc();
    ProService._cachedOffer = {
      productId: 'eb_pro_lifetime',
      formattedPrice: '$9.99',
      currency: 'USD',
      discountPercent: 50,
      offerToken: 'stale_tok_123',
    };
    ProService._cachedOfferAt = Date.now();
    const seenParams = [];
    purchaseImpl = async (params) => {
      seenParams.push({ ...params });
      if (purchaseCalls === 1) {
        return { status: 'error', responseCode: 4, debugMessage: 'Item unavailable', flowLaunched: false };
      }
      return {
        status: 'purchased',
        responseCode: 0,
        purchaseToken: 'tok_after_stale_retry',
        orderId: 'GPA.STALE.OK',
        acknowledged: true,
        flowLaunched: true,
      };
    };
    const staleRecovered = await ProService.purchase();
    assert.equal(staleRecovered.status, 'purchased');
    assert.equal(purchaseCalls, 2);
    assert.equal(seenParams[0].offerToken, 'stale_tok_123');
    assert.equal(seenParams[1].offerToken, undefined, 'Retry must omit stale offerToken');
    assert.equal(events.some((e) => e.name === 'pro_purchase_error'), false);

    // 3b. Stale offerToken hitting code 4 twice -> transitions to billing_unavailable, NOT pro_purchase_error
    resetSvc();
    ProService._cachedOffer = {
      productId: 'eb_pro_lifetime',
      formattedPrice: '$9.99',
      currency: 'USD',
      offerToken: 'stale_tok_456',
    };
    ProService._cachedOfferAt = Date.now();
    purchaseImpl = async () => ({
      status: 'error',
      responseCode: 4,
      debugMessage: 'Item unavailable',
      flowLaunched: false,
    });
    const staleFailed = await ProService.purchase();
    assert.equal(staleFailed.status, 'billing_unavailable');
    assert.equal(ProService.isBillingUnavailable(), true);
    assert.equal(purchaseCalls, 2);
    assert.ok(events.some((e) => e.name === 'pro_purchase_billing_unavailable' && e.params.code === 4));
    assert.equal(events.some((e) => e.name === 'pro_purchase_error'), false);

    // 4. code 3 (BILLING_UNAVAILABLE) during purchase -> logs pro_purchase_billing_unavailable, NOT pro_purchase_error
    resetSvc();
    getDetailsImpl = async () => ({
      productId: 'eb_pro_lifetime',
      formattedPrice: '$19.99',
      priceMicros: 19990000,
      currency: 'USD',
      offers: [{ offerToken: 'tok_b3', formattedPrice: '$19.99', priceMicros: 19990000 }],
    });
    purchaseImpl = async () => ({
      status: 'error',
      responseCode: 3,
      debugMessage: 'Billing Unavailable',
      flowLaunched: false,
    });
    const b3Res = await ProService.purchase();
    assert.equal(b3Res.status, 'billing_unavailable');
    assert.ok(events.some((e) => e.name === 'pro_purchase_billing_unavailable' && e.params.code === 3));
    assert.equal(events.some((e) => e.name === 'pro_purchase_error'), false);

    // 5. already_owned (code 7) with PENDING purchase in queryPurchases -> returns pending & logs pro_purchase_pending
    resetSvc();
    getDetailsImpl = async () => ({
      productId: 'eb_pro_lifetime',
      formattedPrice: '$19.99',
      priceMicros: 19990000,
      currency: 'USD',
      offers: [{ offerToken: 'tok_pending', formattedPrice: '$19.99', priceMicros: 19990000 }],
    });
    purchaseImpl = async () => ({
      status: 'already_owned',
      responseCode: 7,
      debugMessage: 'Item already owned',
      flowLaunched: false,
    });
    queryPurchasesImpl = async () => ({
      ok: true,
      responseCode: 0,
      purchases: [{ productId: 'eb_pro_lifetime', state: 'PENDING', purchaseToken: 'tok_pend_1' }],
    });
    const pendingRes = await ProService.purchase();
    assert.equal(pendingRes.status, 'pending');
    assert.equal(ProService.hasPendingPurchase(), true);
    assert.ok(events.some((e) => e.name === 'pro_purchase_pending' && e.params.from_already_owned === true));
    assert.equal(events.some((e) => e.name === 'pro_purchase_error'), false);

    // 6. catch (err) in purchase() preserves numeric err.code (e.g. 6) instead of -1
    resetSvc();
    getDetailsImpl = async () => ({
      productId: 'eb_pro_lifetime',
      formattedPrice: '$19.99',
      priceMicros: 19990000,
      currency: 'USD',
      offers: [{ offerToken: 'tok_err6', formattedPrice: '$19.99', priceMicros: 19990000 }],
    });
    purchaseImpl = async () => {
      const err = new Error('Internal play error');
      err.code = 6;
      throw err;
    };
    const errRes = await ProService.purchase();
    assert.equal(errRes.status, 'error');
    assert.equal(errRes.responseCode, 6);
    assert.ok(events.some((e) => e.name === 'pro_purchase_error' && e.params.code === 6));

    // 7. Failed acknowledge() logs pro_acknowledge_error and retains token in _unackedTokens
    resetSvc();
    ackImpl = async () => ({ ok: false, responseCode: 2, debugMessage: 'Service unavailable' });
    await ProService._grantFromPlayPurchase({
      productId: 'eb_pro_lifetime',
      purchaseToken: 'tok_unacked_1',
      orderId: 'GPA.ACK.FAIL',
      acknowledged: false,
    });
    assert.equal(ProService._unackedTokens.has('tok_unacked_1'), true);
    assert.ok(events.some((e) => e.name === 'pro_acknowledge_error' && e.params.code === 2));

    // 8. Native BillingPlugin.java & ProPaywallModal.js source guards
    const billingJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/englishbreakfast/app/BillingPlugin.java'),
      'utf8'
    );
    assert.ok(billingJava.includes('PRODUCT_DETAILS_CACHE_TTL_MS'), 'BillingPlugin must define PRODUCT_DETAILS_CACHE_TTL_MS');
    assert.ok(billingJava.includes('CONNECT_TIMEOUT_MS'), 'BillingPlugin must define CONNECT_TIMEOUT_MS');
    assert.ok(billingJava.includes('clearCachedProductDetails()'), 'BillingPlugin must centralize cache clearing');
    assert.ok(billingJava.includes('resolveValidOfferToken('), 'BillingPlugin must validate JS offerToken against fresh ProductDetails');
    assert.ok(billingJava.includes('acknowledgeWithRetry('), 'BillingPlugin must retry transient acknowledge failures');

    const paywallSrc = fs.readFileSync(
      path.resolve('frontend/components/pro/ProPaywallModal.js'),
      'utf8'
    );
    assert.ok(paywallSrc.includes('switchToRewardedFallback()'), 'ProPaywallModal must invoke switchToRewardedFallback()');
    assert.ok(paywallSrc.includes('myduo_debug_mode'), 'ProPaywallModal must gate 5-tap free simulation behind debug mode');
  } finally {
    resetSvc();
    clearEntitlement();
    globalThis.window = prevWin;
  }
});

test('PRO Billing Live-GA4 Fixes: stale client recycling, code 6 rewarded fallback, string error_code & web CTA', async () => {
  installMockLocalStorage();
  const prevWin = globalThis.window;
  const events = [];

  // 1. Gap #1: BillingPlugin.java & AndroidManifest.xml source guards
  const manifestXml = fs.readFileSync(
    path.resolve('android/app/src/main/AndroidManifest.xml'),
    'utf8'
  );
  assert.ok(manifestXml.includes('android:launchMode="singleTop"'), 'MainActivity must use singleTop (not singleTask) to prevent Play Billing cancellation on bank-app switch');

  const billingJava = fs.readFileSync(
    path.resolve('android/app/src/main/java/com/englishbreakfast/app/BillingPlugin.java'),
    'utf8'
  );
  assert.ok(billingJava.includes('recycleStaleClientIfIdle()'), 'BillingPlugin must define recycleStaleClientIfIdle()');
  assert.ok(billingJava.includes('if (billingFlowActive || isConnecting)'), 'recycleStaleClientIfIdle must guard active billing flow/connect');
  assert.ok(billingJava.includes('BillingClient.ConnectionState.CLOSED'), 'connectOnce must detect CLOSED client before startConnection');
  assert.ok(billingJava.includes('BillingClient.ConnectionState.CONNECTING'), 'connectOnce must guard CONNECTING state during auto-reconnection');
  assert.ok(billingJava.includes('if (destroyed || billingClient != client)'), 'BillingClientStateListener must ignore late callbacks from old client');
  assert.ok(billingJava.includes('if (destroyed || pendingPurchaseCall != call)'), 'launchFlow must verify slot ownership before launching billing sheet');
  assert.ok(billingJava.includes('mainHandler.removeCallbacksAndMessages(null)'), 'handleOnDestroy must cancel all pending retry callbacks');
  assert.equal(billingJava.includes('resetClient('), false, 'BillingPlugin must NOT use resetClient mid-retry');
  const qpIdx = billingJava.indexOf('public void queryPurchases(');
  const ackIdx = billingJava.indexOf('public void acknowledge(');
  assert.ok(qpIdx >= 0 && ackIdx > qpIdx, 'BillingPlugin must contain queryPurchases before acknowledge');
  assert.equal(
    billingJava.slice(qpIdx, ackIdx).includes('recycleStaleClientIfIdle()'),
    false,
    'queryPurchases must NOT call endConnection()/recycleStaleClientIfIdle() mid-flight (breaks concurrent operations)'
  );

  // 2. Gap #4: ProService.isNativePlatform() web vs native + paywall source guards
  globalThis.window = {
    trackEvent: (name, params) => events.push({ name, params: params || {} }),
  };
  assert.equal(ProService.isNativePlatform(), false, 'isNativePlatform() must be false on web');

  const paywallSrc = fs.readFileSync(
    path.resolve('frontend/components/pro/ProPaywallModal.js'),
    'utf8'
  );
  assert.ok(paywallSrc.includes('getFunnelStrings'), 'ProPaywallModal must import getFunnelStrings for 36-locale Play Store CTA');
  assert.ok(paywallSrc.includes('isNativePlatform'), 'ProPaywallModal must check isNativePlatform');
  assert.ok(paywallSrc.includes('utm_source%3Dweb_pro_paywall'), 'ProPaywallModal web CTA must use web_pro_paywall referrer');
  assert.ok(paywallSrc.includes('pro_web_play_store_click'), 'ProPaywallModal must track pro_web_play_store_click');
  assert.ok(
    paywallSrc.includes('!hadOffer && !res.flowLaunched'),
    'ProPaywallModal must switch to rewarded fallback on pre-launch error without loaded offer (AF/IR code 6)'
  );

  // 3. Gap #2 & Gap #3: Native simulation for code 6 fallback, flowLaunched preservation & string error_code
  let getDetailsImpl = async () => null;
  let purchaseImpl = async () => ({ status: 'cancelled', responseCode: 1 });
  let ackImpl = async () => ({ ok: true, responseCode: 0 });

  globalThis.window = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        Billing: {
          addListener: async () => ({ remove: () => {} }),
          init: async () => ({ ready: true, responseCode: 0, billingUnavailable: false }),
          getProductDetails: async () => getDetailsImpl(),
          purchase: async (p) => purchaseImpl(p),
          queryPurchases: async () => ({ ok: true, responseCode: 0, purchases: [] }),
          acknowledge: async (p) => ackImpl(p),
        },
      },
    },
    trackEvent: (name, params) => events.push({ name, params: params || {} }),
  };

  const resetSvc = () => {
    ProService._initialized = true;
    ProService._initPromise = null;
    ProService._cachedOffer = null;
    ProService._cachedOfferAt = 0;
    ProService._billingUnavailable = false;
    ProService._lastBillingCode = 0;
    ProService._unavailableReason = null;
    ProService._lastOfferError = null;
    ProService._hasPendingPurchase = false;
    ProService._ackInFlight = new Set();
    ProService._ackedTokens = new Set();
    ProService._unackedTokens = new Set();
    ProService._offerPromise = null;
    ProService._revalidatePromise = null;
    events.length = 0;
  };

  try {
    assert.equal(ProService.isNativePlatform(), true, 'isNativePlatform() must be true on Capacitor Android');

    // 3a. AF/IR code=6 before Play sheet launches -> flowLaunched: false, cachedOffer: null, error_code: '6'
    resetSvc();
    getDetailsImpl = async () => {
      const err = new Error('Product details unavailable: An internal error occurred.');
      err.code = 6;
      throw err;
    };
    purchaseImpl = async () => ({
      status: 'error',
      responseCode: 6,
      debugMessage: 'Product details unavailable: An internal error occurred.',
      flowLaunched: false,
    });
    const afRes = await ProService.purchase();
    assert.equal(afRes.status, 'error');
    assert.equal(afRes.responseCode, 6);
    assert.equal(afRes.flowLaunched, false);
    assert.equal(afRes.hadOffer, false);
    assert.equal(ProService.getCachedOffer(), null);
    const offerErr6 = events.find((e) => e.name === 'pro_offer_load_error');
    const purErr6 = events.find((e) => e.name === 'pro_purchase_error');
    assert.equal(offerErr6?.params?.error_code, '6');
    assert.equal(purErr6?.params?.error_code, '6');

    // 3a-2. Pre-launch error AFTER offer WAS loaded (supported region transient failure) -> hadOffer: true preserved
    resetSvc();
    getDetailsImpl = async () => ({
      productId: 'eb_pro_lifetime',
      formattedPrice: '$9.99',
      priceMicros: 9990000,
      currency: 'USD',
      offers: [{ offerToken: 'tok_pre_ok', formattedPrice: '$9.99', priceMicros: 9990000 }],
    });
    purchaseImpl = async () => ({
      status: 'error',
      responseCode: 6,
      debugMessage: 'An internal error occurred.',
      flowLaunched: false,
    });
    const transientSupportedRes = await ProService.purchase();
    assert.equal(transientSupportedRes.status, 'error');
    assert.equal(transientSupportedRes.flowLaunched, false);
    assert.equal(transientSupportedRes.hadOffer, true);

    // 3b. Post-launch card error -> flowLaunched: true preserved (modal keeps Buy button)
    resetSvc();
    getDetailsImpl = async () => ({
      productId: 'eb_pro_lifetime',
      formattedPrice: '$9.99',
      priceMicros: 9990000,
      currency: 'USD',
      offers: [{ offerToken: 'tok_ok', formattedPrice: '$9.99', priceMicros: 9990000 }],
    });
    purchaseImpl = async () => ({
      status: 'error',
      responseCode: 6,
      debugMessage: 'Payment declined',
      flowLaunched: true,
    });
    const postLaunchRes = await ProService.purchase();
    assert.equal(postLaunchRes.status, 'error');
    assert.equal(postLaunchRes.flowLaunched, true);

    // 3c. Cancelled -> error_code: '1'
    resetSvc();
    purchaseImpl = async () => ({ status: 'cancelled', responseCode: 1 });
    await ProService.purchase();
    assert.equal(events.find((e) => e.name === 'pro_purchase_cancelled')?.params?.error_code, '1');

    // 3d. Billing unavailable code=3 -> error_code: '3'
    resetSvc();
    purchaseImpl = async () => ({ status: 'error', responseCode: 3, debugMessage: 'Billing Unavailable', flowLaunched: false });
    await ProService.purchase();
    assert.equal(events.find((e) => e.name === 'pro_purchase_billing_unavailable')?.params?.error_code, '3');

    // 3e. Offer unavailable code=4 -> error_code: '4'
    resetSvc();
    getDetailsImpl = async () => {
      const err = new Error('Item unavailable');
      err.code = 4;
      throw err;
    };
    await ProService.getOffer();
    assert.equal(events.find((e) => e.name === 'pro_offer_load_error')?.params?.error_code, '4');

    // 3f. Acknowledge error code=2 -> error_code: '2'
    resetSvc();
    ackImpl = async () => ({ ok: false, responseCode: 2, debugMessage: 'Service unavailable' });
    await ProService._grantFromPlayPurchase({
      productId: 'eb_pro_lifetime',
      purchaseToken: 'tok_ack_err_2',
      orderId: 'GPA.ACK.2',
      acknowledged: false,
    });
    assert.equal(events.find((e) => e.name === 'pro_acknowledge_error')?.params?.error_code, '2');
  } finally {
    resetSvc();
    clearEntitlement();
    globalThis.window = prevWin;
  }
});

test('PRO Billing Audit Behavioral Checks: rewarded isolation, GA4 stage/attempt/success, transient UI & PENDING->PURCHASED', async () => {
  installMockLocalStorage();
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevFetch = globalThis.fetch;
  const events = [];

  let purchaseUpdatedListener = null;
  let getDetailsImpl = async () => null;
  let purchaseImpl = async () => ({ status: 'cancelled', responseCode: 1 });
  let queryPurchasesImpl = async () => ({ ok: true, responseCode: 0, purchases: [] });
  let ackImpl = async () => ({ ok: true, responseCode: 0 });
  const ackedTokensCalled = [];

  const resetSvc = () => {
    ProService._initialized = true;
    ProService._initPromise = null;
    ProService._listenerHandle = null;
    ProService._cachedOffer = null;
    ProService._cachedOfferAt = 0;
    ProService._billingUnavailable = false;
    ProService._lastBillingCode = 0;
    ProService._unavailableReason = null;
    ProService._lastOfferError = null;
    ProService._hasPendingPurchase = false;
    ProService._ackInFlight = new Set();
    ProService._ackedTokens = new Set();
    ProService._unackedTokens = new Set();
    ProService._offerPromise = null;
    ProService._revalidatePromise = null;
    events.length = 0;
    ackedTokensCalled.length = 0;
  };

  globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });

  globalThis.window = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        Billing: {
          addListener: async (eventName, cb) => {
            if (eventName === 'purchaseUpdated') purchaseUpdatedListener = cb;
            return { remove: () => {} };
          },
          init: async () => ({ ready: true, responseCode: 0, billingUnavailable: false }),
          getProductDetails: async () => getDetailsImpl(),
          purchase: async (p) => purchaseImpl(p),
          queryPurchases: async () => queryPurchasesImpl(),
          acknowledge: async (p) => {
            ackedTokensCalled.push(p?.purchaseToken);
            return ackImpl(p);
          },
        },
      },
    },
    trackEvent: (name, params) => events.push({ name, params: params || {} }),
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  };

  try {
    // 1. Rewarded PRO isolation in restore() & already_owned
    resetSvc();
    clearEntitlement();
    setEntitlement({
      active: true,
      source: 'rewarded',
      productId: 'eb_pro_lifetime',
      verifiedAt: Date.now(),
      expiresAt: Date.now() + 86_400_000,
    });
    queryPurchasesImpl = async () => ({ ok: true, responseCode: 0, purchases: [] });
    const restoreRewarded = await ProService.restore();
    assert.equal(restoreRewarded.restored, false, 'restore() must NOT treat rewarded PRO as a restored Play purchase');
    assert.equal(restoreRewarded.status, 'none');
    assert.equal(events.some((e) => e.name === 'pro_restore_success'), false);

    purchaseImpl = async () => ({ status: 'already_owned', responseCode: 7, flowLaunched: true });
    const alreadyOwnedRewarded = await ProService.purchase();
    assert.notEqual(alreadyOwnedRewarded.status, 'purchased', 'already_owned must NOT treat rewarded PRO as purchased');
    assert.equal(events.some((e) => e.name === 'pro_restore_success'), false);

    // Real Play purchase in queryPurchases restores properly
    resetSvc();
    clearEntitlement();
    queryPurchasesImpl = async () => ({
      ok: true,
      responseCode: 0,
      purchases: [{
        productId: 'eb_pro_lifetime',
        state: 'PURCHASED',
        purchaseToken: 'tok_play_real',
        orderId: 'GPA.999',
        acknowledged: true,
      }],
    });
    const restorePlay = await ProService.restore();
    assert.equal(restorePlay.restored, true, 'restore() must succeed for real Play purchase');
    assert.equal(restorePlay.status, 'restored');
    assert.equal(getEntitlement()?.source, 'play');
    assert.equal(events.some((e) => e.name === 'pro_restore_success'), true);

    // Promo entitlement is also recognized by restore()
    resetSvc();
    clearEntitlement();
    setEntitlement({
      active: true,
      source: 'promo',
      productId: 'eb_pro_lifetime',
      verifiedAt: Date.now(),
    });
    queryPurchasesImpl = async () => ({ ok: true, responseCode: 0, purchases: [] });
    const restorePromo = await ProService.restore();
    assert.equal(restorePromo.restored, true, 'restore() must recognize promo entitlement');
    assert.equal(restorePromo.status, 'restored');
    assert.equal(events.some((e) => e.name === 'pro_restore_success'), true);

    // 2. GA4 Telemetry: pro_offer_load_success (attempt 2), stage on errors
    resetSvc();
    clearEntitlement();
    let offerCalls = 0;
    getDetailsImpl = async () => {
      offerCalls += 1;
      if (offerCalls === 1) {
        const err = new Error('An internal error occurred.');
        err.code = 6;
        throw err;
      }
      return {
        productId: 'eb_pro_lifetime',
        formattedPrice: '$9.99',
        priceMicros: 9990000,
        currency: 'USD',
        offers: [{ offerToken: 'tok_retry_ok', formattedPrice: '$9.99', priceMicros: 9990000 }],
      };
    };
    const retryOffer = await ProService.getOffer();
    assert.ok(retryOffer && retryOffer.formattedPrice === '$9.99');
    const offerOkEv = events.find((e) => e.name === 'pro_offer_load_success');
    assert.ok(offerOkEv, 'pro_offer_load_success must be emitted on success');
    assert.equal(offerOkEv.params.attempt, 2);
    assert.equal(offerOkEv.params.currency, 'USD');

    // Permanent code 4 offer load error includes stage & attempt
    resetSvc();
    getDetailsImpl = async () => {
      const err = new Error('Item unavailable');
      err.code = 4;
      throw err;
    };
    await ProService.getOffer({ forceRefresh: true });
    const offerErr4 = events.find((e) => e.name === 'pro_offer_load_error');
    assert.equal(offerErr4?.params?.stage, 'get_offer');
    assert.equal(offerErr4?.params?.attempt, 1);
    assert.equal(offerErr4?.params?.error_code, '4');

    // Purchase error stage: product_details vs billing_flow
    resetSvc();
    getDetailsImpl = async () => {
      const err = new Error('An internal error occurred.');
      err.code = 6;
      throw err;
    };
    purchaseImpl = async () => ({
      status: 'error',
      responseCode: 6,
      debugMessage: 'An internal error occurred.',
      flowLaunched: false,
    });
    await ProService.purchase();
    assert.equal(events.find((e) => e.name === 'pro_purchase_error')?.params?.stage, 'product_details');

    resetSvc();
    purchaseImpl = async () => ({
      status: 'error',
      responseCode: 6,
      debugMessage: 'Payment declined',
      flowLaunched: true,
    });
    await ProService.purchase();
    assert.equal(events.find((e) => e.name === 'pro_purchase_error')?.params?.stage, 'billing_flow');

    // 3. ProPaywallModal UI behavior: transient error keeps Buy button visible + shows rewarded alongside
    const makeEl = (id = '') => {
      const listeners = new Map();
      return {
        id,
        style: { display: '' },
        disabled: false,
        textContent: '',
        innerHTML: '',
        isConnected: true,
        addEventListener: (type, fn) => listeners.set(type, fn),
        removeEventListener: (type) => listeners.delete(type),
        clickAsync: async () => {
          const fn = listeners.get('click');
          if (fn) await fn();
        },
        remove: () => {},
      };
    };
    const elementsById = new Map();
    for (const id of [
      'eb-pro-buy-btn',
      'eb-pro-rewarded-btn',
      'eb-pro-restore-btn',
      'eb-pro-price-box',
      'eb-pro-price',
      'eb-pro-full-price',
      'eb-pro-discount-badge',
      'eb-pro-status-msg',
      'eb-pro-close-btn',
      'eb-pro-modal-header',
      'eb-pro-promo-input',
      'eb-pro-promo-btn',
    ]) {
      elementsById.set(id, makeEl(id));
    }
    const overlayEl = makeEl('eb-pro-paywall-modal');
    overlayEl.querySelector = (sel) => elementsById.get(String(sel).replace(/^#/, '')) || null;
    globalThis.document = {
      getElementById: () => null,
      createElement: () => overlayEl,
      body: { appendChild: () => {} },
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const { showProPaywall } = await import('../frontend/components/pro/ProPaywallModal.js');
    resetSvc();
    clearEntitlement();
    elementsById.get('eb-pro-buy-btn').style.display = 'block';
    elementsById.get('eb-pro-rewarded-btn').style.display = 'none';
    getDetailsImpl = async () => {
      const err = new Error('An internal error occurred.');
      err.code = 6;
      throw err;
    };
    purchaseImpl = async () => ({
      status: 'error',
      responseCode: 6,
      debugMessage: 'An internal error occurred.',
      flowLaunched: false,
    });
    showProPaywall({ reason: 'settings' });
    await new Promise((r) => setTimeout(r, 20));
    elementsById.get('eb-pro-buy-btn').disabled = false;
    await elementsById.get('eb-pro-buy-btn').clickAsync();
    assert.notEqual(
      elementsById.get('eb-pro-buy-btn').style.display,
      'none',
      'Transient error code 6 must keep Buy/Retry button visible'
    );
    assert.equal(
      elementsById.get('eb-pro-rewarded-btn').style.display,
      'block',
      'Transient error code 6 must show rewarded fallback alongside Buy button'
    );

    // Permanent billing_unavailable (code 3) hides Buy button and shows only rewarded fallback
    purchaseImpl = async () => ({
      status: 'error',
      responseCode: 3,
      debugMessage: 'Billing Unavailable',
      flowLaunched: false,
    });
    elementsById.get('eb-pro-buy-btn').disabled = false;
    await elementsById.get('eb-pro-buy-btn').clickAsync();
    assert.equal(
      elementsById.get('eb-pro-buy-btn').style.display,
      'none',
      'Permanent billing_unavailable (code 3) must hide Buy button'
    );
    assert.equal(
      elementsById.get('eb-pro-rewarded-btn').style.display,
      'block',
      'Permanent billing_unavailable (code 3) must show rewarded fallback'
    );

    // 4. PENDING -> PURCHASED transition via purchaseUpdated listener
    resetSvc();
    ProService._initialized = false;
    clearEntitlement();
    queryPurchasesImpl = async () => ({ ok: true, responseCode: 0, purchases: [] });
    ackImpl = async () => ({ ok: true, responseCode: 0 });
    await ProService.init();
    assert.equal(typeof purchaseUpdatedListener, 'function', 'ProService.init() must register purchaseUpdated listener');

    purchaseImpl = async () => ({ status: 'pending', responseCode: 0, flowLaunched: true });
    const pendingRes = await ProService.purchase();
    assert.equal(pendingRes.status, 'pending');
    assert.equal(ProService.hasPendingPurchase(), true);

    purchaseUpdatedListener({
      purchases: [{
        productId: 'eb_pro_lifetime',
        state: 'PURCHASED',
        purchaseToken: 'tok_pending_done',
        orderId: 'GPA.555',
        acknowledged: false,
      }],
    });
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(ackedTokensCalled.includes('tok_pending_done'), true, 'PENDING->PURCHASED must acknowledge token');
    assert.equal(getEntitlement()?.active, true);
    assert.equal(getEntitlement()?.source, 'play');
    assert.equal(ProService.hasPendingPurchase(), false);
  } finally {
    resetSvc();
    clearEntitlement();
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    globalThis.fetch = prevFetch;
  }
});
