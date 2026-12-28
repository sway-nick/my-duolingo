import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('Wave 1 XSS hardening: Leaderboard, AppLayout, Settings, TrainingCard, Favorites, ReviewFunnel', () => {
  const leaderboard = readText('frontend/components/leaderboard/LeaderboardView.js');
  assert.ok(!leaderboard.includes('alt="${player.name}"'), 'LeaderboardView must not interpolate raw player.name in alt');
  assert.ok(leaderboard.includes('alt="${playerName}"'), 'LeaderboardView must use escaped playerName in alt');

  const appLayout = readText('frontend/components/layout/AppLayout.js');
  assert.ok(appLayout.includes('function escapeHtml('), 'AppLayout must define escapeHtml');
  assert.ok(appLayout.includes('function sanitizeAvatarUrl('), 'AppLayout must define sanitizeAvatarUrl');
  assert.ok(appLayout.includes('sanitizeAvatarUrl(getUserAvatar())'), 'AppLayout must sanitize avatar URL');

  const settings = readText('frontend/components/settings/SettingsView.js');
  assert.ok(settings.includes('function sanitizeAvatarUrl('), 'SettingsView must define sanitizeAvatarUrl');
  assert.ok(settings.includes('sanitizeAvatarUrl(getUserAvatar())'), 'SettingsView must sanitize avatar URL');

  const training = readText('frontend/components/training/TrainingCard.js');
  assert.ok(training.includes('${escapeHtml(getWordTranslation(activeTargetWord))}'), 'TrainingCard must escape activeTargetWord translation');
  assert.ok(training.includes('${escapeHtml(getWordTranslation(currentWord))}'), 'TrainingCard must escape currentWord translation');

  const favorites = readText('frontend/components/favorites/FavoritesView.js');
  assert.ok(favorites.includes('${escapeHtml((!word.category'), 'FavoritesView must escape word.category');

  const review = readText('frontend/components/modals/ReviewFunnelModal.js');
  assert.ok(!review.includes("window.open(webUrl, '_blank')"), 'ReviewFunnelModal must not call window.open without noopener,noreferrer');
  assert.ok(review.includes("window.open(webUrl, '_blank', 'noopener,noreferrer')"), 'ReviewFunnelModal must pass noopener,noreferrer');
});

test('Wave 1 Rewarded Ads policy: no mock fallback on native Android and no reward on early dismiss', async () => {
  const adServiceSrc = readText('frontend/services/adService.js');
  assert.ok(!adServiceSrc.includes('if (rewardGranted || adStartedPlaying)'), 'Rewarded ads must require rewardGranted, never adStartedPlaying alone');
  assert.ok(!adServiceSrc.includes('falling back to mock ad'), 'Native Android Double XP must never fall back to web mock ad');
  assert.ok(!adServiceSrc.includes('Перевод рассказа:'), 'Hardcoded Russian mock title must be removed');
  assert.ok(!adServiceSrc.includes('Перевод страницы'), 'Hardcoded Russian mock title must be removed');

  // Runtime test: REWARDED_AD_CANCELLED on native Android returns rewardEarned: false without calling mock modal
  const listeners = new Map();
  let mockCalled = false;
  globalThis.window = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        AdMob: {
          addListener: async (event, cb) => {
            listeners.set(event, cb);
            return { remove: () => listeners.delete(event) };
          },
          prepareRewardVideoAd: async () => ({ adUnitId: 'test' }),
          showRewardVideoAd: async () => {
            throw new Error('REWARDED_AD_CANCELLED');
          },
        },
      },
    },
  };
  Object.defineProperty(globalThis, 'navigator', {
    value: { onLine: true },
    configurable: true,
    writable: true,
  });
  globalThis.localStorage = {
    _data: {},
    getItem(k) { return this._data[k] ?? null; },
    setItem(k, v) { this._data[k] = String(v); },
    removeItem(k) { delete this._data[k]; },
  };

  const { AdService } = await import('../frontend/services/adService.js');
  const origMock = AdService.showWebMockRewardedAd;
  AdService.showWebMockRewardedAd = async () => {
    mockCalled = true;
    return { success: true, rewardEarned: true, isOffline: false };
  };

  try {
    const res = await AdService.showDoubleXpRewardedAd(50);
    assert.equal(res.rewardEarned, false, 'Cancelled rewarded ad must not grant Double XP');
    assert.equal(res.success, false, 'Cancelled rewarded ad must return success: false');
    assert.equal(mockCalled, false, 'Native Android must never invoke showWebMockRewardedAd');
  } finally {
    AdService.showWebMockRewardedAd = origMock;
  }
});

test('Wave 1 Android stability, BillingPlugin hardening, 36-locale res cleanup & Word Defense guard', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'android/app/src/main/res/values-mt')), false, 'values-mt must be removed');
  assert.equal(fs.existsSync(path.join(ROOT, 'android/app/src/main/res/values-ga')), false, 'values-ga must be removed');

  const bgService = readText('android/app/src/main/java/com/englishbreakfast/app/BackgroundAudioService.java');
  assert.ok(bgService.includes('if (!running)'), 'BackgroundAudioService ACTION_UPDATE must guard !running');

  const mainActivity = readText('android/app/src/main/java/com/englishbreakfast/app/MainActivity.java');
  assert.ok(mainActivity.includes('if (!BackgroundAudioService.isRunning())'), 'updateNotification must check BackgroundAudioService.isRunning()');
  assert.ok(mainActivity.includes('stopService(intent);'), 'stopBackgroundMode must use stopService(intent)');
  assert.ok(mainActivity.includes('activePrintWebView.destroy()'), 'MainActivity must destroy previous activePrintWebView');
  assert.ok(mainActivity.includes('recognizerRef.close()'), 'MainActivity OCR must close ML Kit recognizer');
  assert.ok(mainActivity.includes('bitmapRef.recycle()'), 'MainActivity OCR must recycle decoded bitmap');
  assert.ok(mainActivity.includes('JSONObject.quote(utteranceId'), 'notifyTtsDone must quote utteranceId safely');

  const billing = readText('android/app/src/main/java/com/englishbreakfast/app/BillingPlugin.java');
  assert.ok(billing.includes('orphanedCall = pendingPurchaseCall'), 'BillingPlugin.handleOnDestroy must clear pendingPurchaseCall');
  assert.ok(billing.includes('releasePendingPurchase(call)'), 'BillingPlugin must atomically claim and release pendingPurchaseCall');
  assert.ok(billing.includes('prods.contains(expectedProductId)'), 'onPurchasesUpdated must match expectedProductId');

  const indexHtml = readText('frontend/index.html');
  assert.ok(indexHtml.includes("tabName !== 'games'"), 'scheduleTabUpdate must not wipe active Word Defense match');
});
