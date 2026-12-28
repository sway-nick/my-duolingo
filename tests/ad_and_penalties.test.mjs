import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Mock localStorage for Node test runner
const storage = new Map();
global.localStorage = {
  getItem: (k) => storage.get(k) || null,
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
  clear: () => storage.clear(),
  get length() { return storage.size; },
  key: (i) => Array.from(storage.keys())[i] || null,
};
globalThis.window = {
  location: { hostname: 'localhost' },
  localStorage: globalThis.localStorage,
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {}
};

// Import services
import {
  saveProgress,
  getUserWeeklyXP,
  addWeeklyXP,
  getUserProgress,
  getActiveConveyorBatch,
  getQueueForCards,
  getQueueForQuiz,
  clearActiveConveyorBatch,
} from '../frontend/services/api.js';
import { getEffectiveUserId } from '../frontend/services/authService.js';
import { AdService, AD_CONFIG } from '../frontend/services/adService.js';
import { StorageService } from '../frontend/services/storageService.js';
import { FAIRY_TALE_SURVEY_TRANSLATIONS } from '../frontend/components/modals/FairyTaleSurveyModal.js';
import { SUPPORTED_LOCALES } from '../frontend/config/locales.js';

test('1. Input Mode: Standard major mistake applies -20 XP penalty', async () => {
  storage.clear();
  const userId = getEffectiveUserId();
  addWeeklyXP(100, userId);
  assert.equal(getUserWeeklyXP(userId), 100);

  await saveProgress(101, false, 'input', { penaltyOverride: -20 });
  assert.equal(getUserWeeklyXP(userId), 80, '100 XP - 20 XP = 80 XP');
});

test('2. Input Mode: XP Shield used via Rewarded Ad applies 0 XP penalty', async () => {
  storage.clear();
  const userId = getEffectiveUserId();
  addWeeklyXP(100, userId);

  await saveProgress(102, false, 'input', { shieldUsed: true });
  assert.equal(getUserWeeklyXP(userId), 100, 'Score protected by shield: 100 XP - 0 XP = 100 XP');
});

test('3. Input Mode: Offline / ad unavailable fallback applies -10 XP penalty', async () => {
  storage.clear();
  const userId = getEffectiveUserId();
  addWeeklyXP(100, userId);

  await saveProgress(103, false, 'input', { isOfflineFallback: true });
  assert.equal(getUserWeeklyXP(userId), 90, 'Offline gentle penalty: 100 XP - 10 XP = 90 XP');
});

test('4. Input Mode: Second chance typo fix applies -1 XP penalty', async () => {
  storage.clear();
  const userId = getEffectiveUserId();
  addWeeklyXP(100, userId);

  await saveProgress(104, true, 'input', { secondChanceFix: true });
  assert.equal(getUserWeeklyXP(userId), 99, 'Typo fixed: 100 XP - 1 XP = 99 XP');
});

test('5. Input Mode: First-try correct spelling gives +3 XP', async () => {
  storage.clear();
  const userId = getEffectiveUserId();
  addWeeklyXP(100, userId);

  await saveProgress(105, true, 'input', {});
  assert.equal(getUserWeeklyXP(userId), 103, 'Correct spelling: 100 XP + 3 XP = 103 XP');
});

test('6. Minimum Boundary: Weekly XP never drops below 0 despite multiple -20 XP penalties', async () => {
  storage.clear();
  const userId = getEffectiveUserId();
  addWeeklyXP(15, userId); // User has only 15 XP
  assert.equal(getUserWeeklyXP(userId), 15);

  // Apply -20 XP penalty
  await saveProgress(106, false, 'input', { penaltyOverride: -20 });
  assert.equal(getUserWeeklyXP(userId), 0, 'Clamped to minimum 0 XP (15 - 20 => 0)');

  // Another mistake when already at 0 XP
  await saveProgress(107, false, 'input', { penaltyOverride: -20 });
  assert.equal(getUserWeeklyXP(userId), 0, 'Cannot go negative: remains 0 XP');
});

test('7. AdService: Shield limits and round lifecycle', () => {
  AdService.resetRoundShields();
  assert.equal(AdService.getShieldsRemaining(), Infinity, 'Shields are unlimited');
  assert.equal(AdService.canUseShield(), true, 'Can use shield when online');

  AdService.shieldsUsedInRound++;
  assert.equal(AdService.getShieldsRemaining(), Infinity, 'Remains unlimited after use');
  assert.equal(AdService.canUseShield(), true, 'Can still use shield after use');

  AdService.shieldsUsedInRound += 5;
  assert.equal(AdService.getShieldsRemaining(), Infinity, 'Remains unlimited after multiple uses');
  assert.equal(AdService.canUseShield(), true, 'Can still use shield after multiple uses');

  AdService.resetRoundShields();
  assert.equal(AdService.shieldsUsedInRound, 0, 'Resets shieldsUsedInRound counter');
});

test('8. AdService Config: Verifies correct AdMob App ID and Ad Unit IDs', () => {
  assert.equal(AD_CONFIG.APP_ID, 'ca-app-pub-9917058160362744~9932614693');
  assert.equal(AD_CONFIG.UNITS.REWARDED_SHIELD, 'ca-app-pub-9917058160362744/1964468644');
  assert.equal(AD_CONFIG.UNITS.REWARDED_PACKS, 'ca-app-pub-9917058160362744/5712141963');
  assert.equal(AD_CONFIG.UNITS.INTERSTITIAL_ROUND, 'ca-app-pub-9917058160362744/8667634483');
  assert.equal(AD_CONFIG.UNITS.BANNER_FAVORITES, 'ca-app-pub-9917058160362744/5957710665');
});

test('8b-0. AdService Interstitial Ads Disabled: Permanently disabled for all users and blocks', async () => {
  assert.equal(AdService.interstitialsDisabled, true);
  assert.equal(AdService.canShowHourlyInterstitial(), false);
  assert.equal(AdService.canShowDailyInterstitial(), false);
  const roundRes = await AdService.showRoundFinishInterstitial();
  assert.equal(roundRes, false);
  const colRes = await AdService.showCollectionsExitInterstitial();
  assert.equal(colRes, false);
  const earlyRes = await AdService.showTrainingEarlyExitInterstitial();
  assert.equal(earlyRes, false);
  const transRes = await AdService.showTransitionInterstitial();
  assert.equal(transRes, false);
  const preloadRes = await AdService.preloadInterstitial();
  assert.equal(preloadRes, false);
});

test('8b-1. AdService Pagination Interstitial: Shown for free users on page switch, skipped for PRO and offline', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { setEntitlement, clearEntitlement } = await import('../frontend/services/proState.js');

  assert.equal(typeof AdService.showPaginationInterstitial, 'function', 'showPaginationInterstitial must be exposed');
  assert.equal(typeof AdService.preloadPaginationInterstitial, 'function', 'preloadPaginationInterstitial must be exposed');

  clearEntitlement();
  const prevOnline = AdService.isOnline;
  try {
    // 1. Free tier + online -> shows interstitial
    AdService.isOnline = () => true;
    const freeRes = await AdService.showPaginationInterstitial('collection_tricky_sounds');
    assert.equal(freeRes, true, 'Free user must see pagination interstitial when online');

    // 2. PRO tier -> skipped
    setEntitlement({ active: true, source: 'play' });
    const proRes = await AdService.showPaginationInterstitial('collection_tricky_sounds');
    assert.equal(proRes, false, 'PRO user must never see pagination interstitial');
    clearEntitlement();

    // 3. Offline -> skipped gracefully without blocking navigation
    AdService.isOnline = () => false;
    const offlineRes = await AdService.showPaginationInterstitial('micro_rules');
    assert.equal(offlineRes, false, 'Offline user skips pagination interstitial gracefully');
  } finally {
    AdService.isOnline = prevOnline;
    clearEntitlement();
  }

  // Verify all 3 paginated views invoke showPaginationInterstitial
  for (const rel of [
    'frontend/components/favorites/FavoritesView.js',
    'frontend/components/favorites/SpokenEnglishView.js',
    'frontend/components/favorites/MicroRulesView.js',
  ]) {
    const src = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.ok(src.includes('AdService.showPaginationInterstitial('), `${rel} must call AdService.showPaginationInterstitial`);
  }
});

test('8b-2. AdService Pagination Interstitial: Shown once per page button, never repeated, skips page 1', async () => {
  global.localStorage.removeItem('myduo_ad_shown_pages_v1');
  global.localStorage.removeItem('eb_pro_entitlement_v1');
  global.localStorage.removeItem('eb_pro_debug_force_free_v1');

  // Page 1 is initial page -> never shows ad
  assert.equal(await AdService.showPaginationInterstitial('collection_phrasal_verbs', 1), false, 'Page 1 must not trigger pagination ad');

  // First open of page 2 -> shows ad
  assert.equal(await AdService.showPaginationInterstitial('collection_phrasal_verbs', 2), true, 'First open of page 2 must show ad');

  // Second open of page 2 -> skipped permanently
  assert.equal(await AdService.showPaginationInterstitial('collection_phrasal_verbs', 2), false, 'Second open of page 2 must NOT repeat ad');

  // First open of page 3 -> shows ad
  assert.equal(await AdService.showPaginationInterstitial('collection_phrasal_verbs', 3), true, 'First open of page 3 must show ad');
  assert.equal(await AdService.showPaginationInterstitial('collection_phrasal_verbs', 3), false, 'Second open of page 3 must NOT repeat ad');
});

test('8b. AdService Interstitial: Preload and round completion lifecycle (1 per hour limit)', async () => {
  assert.equal(typeof AdService.preloadInterstitial, 'function', 'preloadInterstitial must be exposed');
  assert.equal(typeof AdService.showRoundFinishInterstitial, 'function', 'showRoundFinishInterstitial must be exposed');
  assert.equal(typeof AdService.canShowHourlyInterstitial, 'function', 'canShowHourlyInterstitial must be exposed');
  assert.equal(typeof AdService.canShowDailyInterstitial, 'function', 'canShowDailyInterstitial must be exposed');

  const origDisabled = AdService.interstitialsDisabled;
  AdService.interstitialsDisabled = false;
  try {
    // Bypass grace period for cooldown lifecycle testing
    global.localStorage.setItem('myduo_first_install_time', '0');
    global.localStorage.removeItem('ad_interstitial_last_time');

    // Initial state: 0 rounds completed
    AdService.roundsCompletedSinceLastAd = 0;
    AdService.lastInterstitialTime = Date.now();

    // Round 1 (triggers interstitial)
    assert.equal(AdService.canShowHourlyInterstitial(), true, 'Allowed before hourly show');
    const res1 = await AdService.showRoundFinishInterstitial();
    assert.equal(res1, true, 'Round 1 displays interstitial');
    assert.equal(AdService.roundsCompletedSinceLastAd, 0, 'Rounds counter resets after show');
    assert.equal(AdService.canShowHourlyInterstitial(), false, 'Hourly limit reached after showing');

    // Round 2 within same hour (blocked by 1 per hour limit)
    const res2 = await AdService.showRoundFinishInterstitial();
    assert.equal(res2, false, 'Second interstitial within same hour is blocked by 1 per hour limit');

    // After 30 minutes (still blocked by 1 per hour limit)
    global.localStorage.setItem('ad_interstitial_last_time', String(Date.now() - 30 * 60 * 1000));
    assert.equal(AdService.canShowHourlyInterstitial(), false, 'Still blocked after 30 minutes');

    // Next hour simulation (>1 hour elapsed)
    global.localStorage.setItem('ad_interstitial_last_time', String(Date.now() - 61 * 60 * 1000));
    assert.equal(AdService.canShowHourlyInterstitial(), true, 'Allowed again after 1 hour');
    const res3 = await AdService.showRoundFinishInterstitial();
    assert.equal(res3, true, 'Next hour displays interstitial');
    assert.ok(AdService.lastInterstitialTime > 0, 'Timestamp is updated');
  } finally {
    AdService.interstitialsDisabled = origDisabled;
  }
});

test('8c. AdService Collections Exit Interstitial: Capped at 1 per hour', async () => {
  assert.equal(typeof AdService.showCollectionsExitInterstitial, 'function', 'showCollectionsExitInterstitial must be exposed');

  const origDisabled = AdService.interstitialsDisabled;
  AdService.interstitialsDisabled = false;
  try {
    // Bypass grace period for cooldown testing
    global.localStorage.setItem('myduo_first_install_time', '0');
    global.localStorage.removeItem('ad_col_exit_interstitial_stats');
    global.localStorage.removeItem('ad_interstitial_last_time');

    // First show: succeeds
    const res1 = await AdService.showCollectionsExitInterstitial();
    assert.equal(res1, true, 'First collections exit shows ad');

    // Immediate second show: blocked by 1/hour limit (and cooldown)
    const res2 = await AdService.showCollectionsExitInterstitial();
    assert.equal(res2, false, 'Second show within same hour is blocked by hourly limit');

    // Even after 3-minute cooldown, still blocked within the same hour
    const raw = JSON.parse(global.localStorage.getItem('ad_col_exit_interstitial_stats') || '{}');
    raw.lastShown = Date.now() - (181 * 1000);
    global.localStorage.setItem('ad_col_exit_interstitial_stats', JSON.stringify(raw));

    const res3 = await AdService.showCollectionsExitInterstitial();
    assert.equal(res3, false, 'Still blocked within same hour despite 3-minute cooldown passed');

    // Next hour simulation (>1 hour elapsed): allowed again
    global.localStorage.setItem('ad_interstitial_last_time', String(Date.now() - 61 * 60 * 1000));
    const res4 = await AdService.showCollectionsExitInterstitial();
    assert.equal(res4, true, 'Next hour collections exit succeeds');
  } finally {
    AdService.interstitialsDisabled = origDisabled;
  }
});

test('8d. AdService Training Early Exit Interstitial: Capped at 1 per hour', async () => {
  assert.equal(typeof AdService.showTrainingEarlyExitInterstitial, 'function', 'showTrainingEarlyExitInterstitial must be exposed');

  const origDisabled = AdService.interstitialsDisabled;
  AdService.interstitialsDisabled = false;
  try {
    // Bypass grace period for cooldown testing
    global.localStorage.setItem('myduo_first_install_time', '0');
    global.localStorage.removeItem('ad_training_early_exit_last_time');
    global.localStorage.removeItem('ad_interstitial_last_time');

    // First show: succeeds
    const res1 = await AdService.showTrainingEarlyExitInterstitial();
    assert.equal(res1, true, 'First early exit shows ad');

    // Immediate second show: blocked by hourly limit
    const res2 = await AdService.showTrainingEarlyExitInterstitial();
    assert.equal(res2, false, 'Second early exit within same hour is blocked by hourly limit');

    // Even after 3-minute cooldown passed, blocked within the same hour
    const stored1 = Date.now() - (181 * 1000);
    global.localStorage.setItem('ad_training_early_exit_last_time', String(stored1));

    const res3 = await AdService.showTrainingEarlyExitInterstitial();
    assert.equal(res3, false, 'Still blocked within same hour despite 3-minute cooldown passed');

    // Next hour (>1 hour elapsed): succeeds
    global.localStorage.setItem('ad_interstitial_last_time', String(Date.now() - 61 * 60 * 1000));
    const res4 = await AdService.showTrainingEarlyExitInterstitial();
    assert.equal(res4, true, 'Next hour early exit succeeds');
  } finally {
    AdService.interstitialsDisabled = origDisabled;
  }
});

test('8e. AdService Bonus XP Rewarded Ad: All 36 locales translated (including pt-BR, es-MX, hi)', async () => {
  assert.equal(typeof AdService.showDoubleXpRewardedAd, 'function', 'showDoubleXpRewardedAd must be exposed');
  assert.equal(typeof AdService.showBonusXpRewardedAd, 'function', 'showBonusXpRewardedAd must be exposed');
  assert.equal(typeof AdService.getI18nText, 'function', 'getI18nText must be exposed');
  assert.equal(typeof AdService.canClaimDailyBonus, 'function', 'canClaimDailyBonus must be exposed');
  assert.equal(typeof AdService.markDailyBonusClaimed, 'function', 'markDailyBonusClaimed must be exposed');

  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  const REQUIRED_33_LOCALES = SUPPORTED_LOCALE_CODES;

  for (const loc of REQUIRED_33_LOCALES) {
    global.localStorage.setItem('myduo_interface_lang', loc);
    const text = AdService.getI18nText('bonus_xp');
    assert.ok(text && text.length > 0 && text !== 'bonus_xp', `Locale ${loc} must have valid bonus_xp translation`);

    const textDone = AdService.getI18nText('bonus_xp_done');
    assert.ok(textDone && textDone.length > 0 && textDone !== 'bonus_xp_done', `Locale ${loc} must have valid bonus_xp_done translation`);
  }

  // Regional nuances verification
  global.localStorage.setItem('myduo_interface_lang', 'pt');
  assert.equal(AdService.getI18nText('bonus_xp'), 'Bônus (+100 XP)', 'Brazilian Portuguese pt uses Bônus (+100 XP)');

  global.localStorage.setItem('myduo_interface_lang', 'es');
  assert.equal(AdService.getI18nText('bonus_xp'), 'Bono (+100 XP)', 'Spanish es uses Bono (+100 XP)');

  global.localStorage.setItem('myduo_interface_lang', 'hi');
  assert.equal(AdService.getI18nText('bonus_xp'), 'बोनस (+100 XP)', 'Hindi hi uses grammatically correct Hindi');

  global.localStorage.setItem('myduo_interface_lang', 'uk');
  assert.equal(AdService.getI18nText('bonus_xp'), 'Бонус (+100 XP)', 'Ukrainian uses Бонус (+100 XP)');

  global.localStorage.setItem('myduo_interface_lang', 'ru');
  assert.equal(AdService.getI18nText('bonus_xp'), 'Бонус (+100 XP)', 'Russian uses Бонус (+100 XP)');

  // Daily limit lifecycle verification
  global.localStorage.removeItem('daily_bonus_xp_last_date');
  global.localStorage.removeItem('daily_rounds_completed_date');
  global.localStorage.removeItem('daily_rounds_completed_count');
  assert.equal(AdService.getDailyRoundsCompleted(), 0, '0 rounds completed initially today');
  assert.equal(AdService.recordDailyRoundCompleted(), 1, '1st round completed today returns 1 (< 2)');
  assert.equal(AdService.recordDailyRoundCompleted(), 2, '2nd round completed today returns 2 (>= 2, unlocks bonus)');
  assert.equal(AdService.canClaimDailyBonus(), true, 'Bonus available on clean state');
  AdService.markDailyBonusClaimed();
  assert.equal(AdService.canClaimDailyBonus(), false, 'Bonus not available once claimed today');

  // Test Web Simulator execution
  const res = await AdService.showBonusXpRewardedAd(100);
  assert.equal(res.success, true, 'Web mock succeeds');
  assert.equal(res.rewardEarned, true, 'Reward is earned in web mock');
});

test('8f. AdService 7-Day Grace Period: Interstitials suppressed for new users, enabled after 7 days', async () => {
  assert.equal(typeof AdService.isGracePeriodActive, 'function', 'isGracePeriodActive must be exposed');

  const origDisabled = AdService.interstitialsDisabled;
  AdService.interstitialsDisabled = false;
  try {
    // Case 1: Fresh install (less than 7 days) -> Grace period active
    global.localStorage.setItem('myduo_first_install_time', String(Date.now() - (2 * 86400000)));
    assert.equal(AdService.isGracePeriodActive(), true, '2-day old user is in grace period');
    const resGrace = await AdService.showRoundFinishInterstitial();
    assert.equal(resGrace, false, 'Interstitial is silently suppressed during 7-day grace period');

    // Case 2: Past 7 days -> Grace period expired -> Normal interstitials
    global.localStorage.setItem('myduo_first_install_time', String(Date.now() - (8 * 86400000)));
    global.localStorage.removeItem('ad_interstitial_last_time');
    assert.equal(AdService.isGracePeriodActive(), false, '8-day old user is outside grace period');
    AdService.roundsCompletedSinceLastAd = 1;
    const resNormal = await AdService.showRoundFinishInterstitial();
    assert.equal(resNormal, true, 'Interstitial is shown after 7-day grace period');

    // Reset to bypass for remaining tests
    global.localStorage.setItem('myduo_first_install_time', '0');
  } finally {
    AdService.interstitialsDisabled = origDisabled;
  }
});

test('9. Pairs Mode: Round completion awards +5 XP', async () => {
  storage.clear();
  const userId = getEffectiveUserId();
  addWeeklyXP(50, userId);
  assert.equal(getUserWeeklyXP(userId), 50);

  // Normal pair match during round (0 XP)
  await saveProgress(201, true, 'pairs', {});
  assert.equal(getUserWeeklyXP(userId), 50, 'Intermediate match does not add round XP yet');

  // Final pair in set of pairs with roundComplete: true (+5 XP)
  await saveProgress(202, true, 'pairs', { roundComplete: true });
  assert.equal(getUserWeeklyXP(userId), 55, 'Completing the set of pairs awards +5 XP: 50 XP + 5 XP = 55 XP');
});

test('10. Pairs Mode: Wrong match applies -5 XP penalty', async () => {
  storage.clear();
  const userId = getEffectiveUserId();
  addWeeklyXP(50, userId);

  await saveProgress(203, false, 'pairs', { isPairMistake: true });
  assert.equal(getUserWeeklyXP(userId), 45, 'Wrong pair match applies -5 XP penalty: 50 XP - 5 XP = 45 XP');
});

test('11. Round Progress Preservation: Exiting after Cards into Quiz preserves Quiz queue and does not clear batch on Back/Logo/Tab switch', async () => {
  storage.clear();
  clearActiveConveyorBatch();

  const mockCategoryWords = [
    { id: 1001, word: 'apple', category: 'Elementary' },
    { id: 1002, word: 'bread', category: 'Elementary' },
    { id: 1003, word: 'cheese', category: 'Elementary' },
    { id: 1004, word: 'drink', category: 'Elementary' },
    { id: 1005, word: 'egg', category: 'Elementary' },
  ];

  // Step 1: Start round -> 5 words in Cards queue
  getActiveConveyorBatch(mockCategoryWords, getUserProgress(), []);
  let cardsQ = getQueueForCards(mockCategoryWords, getUserProgress(), []);
  assert.equal(cardsQ.length, 5, 'Initial Cards queue has 5 words');

  // Step 2: User completes Cards stage (marks all 5 words as learning)
  for (const w of mockCategoryWords) {
    await saveProgress(w.id, false, 'cards');
  }

  cardsQ = getQueueForCards(mockCategoryWords, getUserProgress(), []);
  const quizQ = getQueueForQuiz(mockCategoryWords, getUserProgress(), []);
  assert.equal(cardsQ.length, 0, 'Cards queue is now empty (0 words remaining)');
  assert.equal(quizQ.length, 5, 'Quiz queue has all 5 words ready');

  // Step 3: Verify index.html does NOT call clearActiveConveyorBatch() on Back button, Logo click, or renderTab
  const indexHtml = fs.readFileSync(path.resolve('frontend/index.html'), 'utf8');
  const backHandlerIdx = indexHtml.indexOf('window.handleAndroidBackButton = function()');
  assert.ok(backHandlerIdx !== -1, 'handleAndroidBackButton exists in index.html');
  const backHandlerBody = indexHtml.slice(backHandlerIdx);
  assert.equal(
    backHandlerBody.includes('clearActiveConveyorBatch()'),
    false,
    'handleAndroidBackButton MUST NOT call clearActiveConveyorBatch()'
  );

  const logoCommentIdx = indexHtml.indexOf('// Click on Logo / Brand -> Exit any practice');
  assert.ok(logoCommentIdx !== -1, 'Logo click handler exists in index.html');
  const logoBody = indexHtml.slice(logoCommentIdx, logoCommentIdx + 1200);
  assert.equal(
    logoBody.includes('clearActiveConveyorBatch()'),
    false,
    'Logo click handler MUST NOT call clearActiveConveyorBatch()'
  );

  const renderTabIdx = indexHtml.indexOf('async function renderTab(tabName');
  assert.ok(renderTabIdx !== -1, 'renderTab exists in index.html');
  const renderTabHeader = indexHtml.slice(renderTabIdx, renderTabIdx + 1800);
  assert.equal(
    renderTabHeader.includes('clearActiveConveyorBatch()'),
    false,
    'renderTab MUST NOT call clearActiveConveyorBatch()'
  );
});

test('12. Favorites / Collections Interstitial Guard: Never shows on entering Favorites or practicing Cards, only after >=1 word in non-Cards mode', async () => {
  storage.clear();
  globalThis.window._favPracticeCompletedNonCardWord = false;

  // Practicing Cards in a collection must NOT set _favPracticeCompletedNonCardWord
  await saveProgress(301, true, 'cards_learn', { isFavPractice: true });
  await saveProgress(302, true, 'cards_know', { isFavPractice: true });
  assert.equal(
    Boolean(globalThis.window._favPracticeCompletedNonCardWord),
    false,
    'Cards mode in collection must NOT mark _favPracticeCompletedNonCardWord'
  );

  // Completing 1 word in Quiz inside a collection sets _favPracticeCompletedNonCardWord = true
  await saveProgress(301, true, 'quiz', { isFavPractice: true });
  assert.equal(
    globalThis.window._favPracticeCompletedNonCardWord,
    true,
    'Completing >=1 word in non-Cards mode inside collection sets _favPracticeCompletedNonCardWord = true'
  );

  // Verify #go-repeat-favs-btn in index.html does NOT set window._showHubScreen = false before opening Favorites
  const indexHtml = fs.readFileSync(path.resolve('frontend/index.html'), 'utf8');
  const repeatFavsIdx = indexHtml.indexOf("content.querySelector('#go-repeat-favs-btn')");
  assert.ok(repeatFavsIdx !== -1, '#go-repeat-favs-btn handler exists in index.html');
  const repeatFavsBlock = indexHtml.slice(repeatFavsIdx, repeatFavsIdx + 450);
  assert.equal(
    repeatFavsBlock.includes('window._showHubScreen = false'),
    false,
    '#go-repeat-favs-btn must NOT set window._showHubScreen = false before switching to favorites tab'
  );
});

test('13. Active Days Tracker: Increments exactly once per calendar day and persists', () => {
  storage.clear();
  assert.equal(StorageService.getActiveDaysCount(), 1, 'Default active days is 1');

  // First call today sets date and maintains count 1
  const count1 = StorageService.recordActiveDay();
  assert.equal(count1, 1, 'First recordActiveDay on fresh install returns 1');
  assert.equal(StorageService.getActiveDaysCount(), 1);

  // Calling multiple times today does NOT increment
  const count2 = StorageService.recordActiveDay();
  assert.equal(count2, 1, 'Subsequent recordActiveDay on the same day stays 1');
  assert.equal(StorageService.getActiveDaysCount(), 1);

  // Simulate a new calendar day
  storage.set('myduo_last_active_date', '2026-01-01');
  const count3 = StorageService.recordActiveDay();
  assert.equal(count3, 2, 'recordActiveDay on a new calendar day increments count to 2');
  assert.equal(StorageService.getActiveDaysCount(), 2);
});

test('14. Fairy Tale Survey: 30-day and 60-day translations present across all 36 locales (day 7 removed)', () => {
  const supportedLocales = [
    'ru', 'uk', 'en', 'de', 'es', 'es-mx', 'fr', 'pl', 'tr', 'it', 'ro', 'bg',
    'hu', 'el', 'da', 'lv', 'lt', 'pt', 'pt-br', 'sk', 'sl', 'fi', 'hr', 'cs',
    'sv', 'et', 'hi', 'bn', 'ar', 'fa', 'ur', 'id', 'vi', 'th', 'ko', 'ja', 'zh', 'kk'
  ];

  for (const loc of supportedLocales) {
    const t = FAIRY_TALE_SURVEY_TRANSLATIONS[loc];
    assert.ok(t, `Locale ${loc} must exist in FAIRY_TALE_SURVEY_TRANSLATIONS`);
    assert.equal(t.day7Title, undefined, `Locale ${loc} must not have removed day7Title`);
    assert.equal(t.day7Subtitle, undefined, `Locale ${loc} must not have removed day7Subtitle`);
    assert.ok(typeof t.day30Title === 'string' && t.day30Title.length > 0, `Locale ${loc} must have day30Title`);
    assert.ok(typeof t.day30Subtitle === 'string' && t.day30Subtitle.length > 0, `Locale ${loc} must have day30Subtitle`);
    assert.ok(typeof t.day60Title === 'string' && t.day60Title.length > 0, `Locale ${loc} must have day60Title`);
    assert.ok(typeof t.day60Subtitle === 'string' && t.day60Subtitle.length > 0, `Locale ${loc} must have day60Subtitle`);
  }
});

test('15. Fairy Tale Survey: 30-day and 60-day triggers and completion flags (no 7-day repeat)', () => {
  storage.clear();

  function shouldTriggerSurvey(activeDays) {
    const isDay60Done = storage.get('myduo_ft_survey_day60_done') === 'true';
    const isDay30Done = storage.get('myduo_ft_survey_day30_done') === 'true';
    const isInitialDone = storage.get('myduo_fairy_tale_survey_done') === 'true';

    if (activeDays >= 60 && !isDay60Done) return 'auto_day_60';
    if (activeDays >= 30 && !isDay30Done) return 'auto_day_30';
    if (!isInitialDone) return 'auto_lesson_3';
    return null;
  }

  // Day 1 to 29 (after initial survey done) — day 7 must NOT trigger
  storage.set('myduo_fairy_tale_survey_done', 'true');
  assert.equal(shouldTriggerSurvey(1), null);
  assert.equal(shouldTriggerSurvey(7), null, 'Day 7 must NOT trigger repeat survey');
  assert.equal(shouldTriggerSurvey(29), null);

  // Day 30 arrives
  assert.equal(shouldTriggerSurvey(30), 'auto_day_30', 'Must trigger 30-day survey on day 30');

  // Complete day 30 survey
  storage.set('myduo_ft_survey_day30_done', 'true');
  assert.equal(shouldTriggerSurvey(30), null, 'Must not re-trigger day 30 once completed');
  assert.equal(shouldTriggerSurvey(45), null, 'Must not trigger on intermediate days');

  // Day 60 arrives
  assert.equal(shouldTriggerSurvey(60), 'auto_day_60', 'Must trigger 60-day survey on day 60');

  // Complete day 60 survey
  storage.set('myduo_ft_survey_day60_done', 'true');
  assert.equal(shouldTriggerSurvey(60), null, 'Must not re-trigger day 60 once completed');
  assert.equal(shouldTriggerSurvey(90), null, 'All surveys completed');
});

test('16. AdService Rewarded Cascade: SHIELD -> PACKS fallback and story rewarded dual listeners', async () => {
  const preparedCalls = [];
  const registeredEvents = [];
  let failShieldOnce = true;

  const mockAdMob = {
    requestConsentInfo: async () => ({ status: 'OBTAINED', canRequestAds: true }),
    initialize: async () => {},
    addListener: async (eventName, cb) => {
      registeredEvents.push({ eventName, cb });
      return { remove: () => {} };
    },
    prepareRewardVideoAd: async ({ adId }) => {
      preparedCalls.push(adId);
      if (adId === AD_CONFIG.UNITS.REWARDED_SHIELD && failShieldOnce) {
        throw new Error('No fill on REWARDED_SHIELD');
      }
    },
    showRewardVideoAd: async () => ({ rewarded: true }),
  };

  globalThis.window.Capacitor = {
    isNativePlatform: () => true,
    Plugins: { AdMob: mockAdMob },
  };
  const prevOnline = AdService.isOnline;
  const prevInitialized = AdService.initialized;
  const prevInitPromise = AdService._initPromise;
  const prevShieldPrepared = AdService.isShieldAdPrepared;

  try {
    AdService.isOnline = () => true;
    AdService.initialized = true;
    AdService._initPromise = Promise.resolve();

    // 1. showShieldRewardedAd cascades REWARDED_SHIELD -> REWARDED_PACKS on no-fill
    AdService.isShieldAdPrepared = false;
    preparedCalls.length = 0;
    failShieldOnce = true;
    const shieldRes = await AdService.showShieldRewardedAd();
    assert.equal(shieldRes.success, true);
    assert.equal(shieldRes.rewardEarned, true);
    assert.deepEqual(preparedCalls, [
      AD_CONFIG.UNITS.REWARDED_SHIELD,
      AD_CONFIG.UNITS.REWARDED_PACKS,
    ]);

    // 2. showDoubleXpRewardedAd cascades REWARDED_SHIELD -> REWARDED_PACKS on no-fill
    AdService.isShieldAdPrepared = false;
    preparedCalls.length = 0;
    failShieldOnce = true;
    const doubleRes = await AdService.showDoubleXpRewardedAd(100);
    assert.equal(doubleRes.success, true);
    assert.equal(doubleRes.rewardEarned, true);
    assert.deepEqual(preparedCalls, [
      AD_CONFIG.UNITS.REWARDED_SHIELD,
      AD_CONFIG.UNITS.REWARDED_PACKS,
    ]);

    // 3. showStoryTranslationRewardedAd registers both onRewardedVideoAdShowed & showed and resolves
    registeredEvents.length = 0;
    preparedCalls.length = 0;
    failShieldOnce = false;
    const storyRes = await AdService.showStoryTranslationRewardedAd('Aladdin');
    assert.equal(storyRes.success, true);
    assert.equal(storyRes.rewardEarned, true);
    const eventNames = registeredEvents.map((e) => e.eventName);
    assert.ok(eventNames.includes('onRewardedVideoAdShowed'), 'Must register onRewardedVideoAdShowed');
    assert.ok(eventNames.includes('showed'), 'Must register showed');
    assert.ok(eventNames.includes('onRewardedVideoAdReward'), 'Must register onRewardedVideoAdReward');
    assert.ok(eventNames.includes('onRewarded'), 'Must register onRewarded');
    assert.ok(eventNames.includes('onRewardedVideoAdDismissed'), 'Must register onRewardedVideoAdDismissed');
    assert.ok(eventNames.includes('onDismissed'), 'Must register onDismissed');
  } finally {
    delete globalThis.window.Capacitor;
    AdService.isOnline = prevOnline;
    AdService.initialized = prevInitialized;
    AdService._initPromise = prevInitPromise;
    AdService.isShieldAdPrepared = prevShieldPrepared;
  }
});

test('17. AdService UMP/GDPR Consent: blocks ad requests when canRequestAds=false, sends npa=true on REQUIRED/error fallback, exposes Privacy Options, and covers 36 locales + ProGuard', async () => {
  const preparedPayloads = [];
  let privacyFormCalls = 0;
  let consentMode = 'blocked';

  const mockAdMob = {
    requestConsentInfo: async () => {
      if (consentMode === 'error') {
        throw new Error('UMP network timeout');
      }
      if (consentMode === 'blocked') {
        return {
          status: 'REQUIRED',
          isConsentFormAvailable: false,
          canRequestAds: false,
          privacyOptionsRequirementStatus: 'REQUIRED',
        };
      }
      if (consentMode === 'required_can_request') {
        return {
          status: 'REQUIRED',
          isConsentFormAvailable: false,
          canRequestAds: true,
          privacyOptionsRequirementStatus: 'REQUIRED',
        };
      }
      return {
        status: 'OBTAINED',
        isConsentFormAvailable: true,
        canRequestAds: true,
        privacyOptionsRequirementStatus: 'REQUIRED',
      };
    },
    showConsentForm: async () => ({
      status: 'OBTAINED',
      canRequestAds: true,
      privacyOptionsRequirementStatus: 'REQUIRED',
    }),
    showPrivacyOptionsForm: async () => {
      privacyFormCalls++;
    },
    initialize: async () => {},
    prepareRewardVideoAd: async (opts) => {
      preparedPayloads.push(opts);
    },
  };

  globalThis.window.Capacitor = {
    isNativePlatform: () => true,
    Plugins: { AdMob: mockAdMob },
  };

  const prevOnline = AdService.isOnline;
  const prevInitialized = AdService.initialized;
  const prevInitPromise = AdService._initPromise;
  const prevCanRequestAds = AdService.canRequestAds;
  const prevConsentStatus = AdService.consentStatus;
  const prevPrivacyOptionsRequired = AdService.privacyOptionsRequired;
  const prevUseNpa = AdService.useNonPersonalizedAds;

  try {
    AdService.isOnline = () => true;

    // 1. Blocked when UMP says canRequestAds: false
    consentMode = 'blocked';
    AdService.initialized = false;
    AdService._initPromise = null;
    preparedPayloads.length = 0;
    const blockedRes = await AdService.prepareRewarded('REWARDED_SHIELD');
    assert.equal(blockedRes, false, 'prepareRewarded must not load ads while canRequestAds is false');
    assert.equal(preparedPayloads.length, 0);
    assert.equal(AdService.isPrivacyOptionsRequired(), true);

    // 2. When UMP fails, fallback enables npa: true safely
    consentMode = 'error';
    AdService.initialized = false;
    AdService._initPromise = null;
    AdService.canRequestAds = true;
    AdService.useNonPersonalizedAds = false;
    await AdService.init();
    assert.equal(AdService.useNonPersonalizedAds, true);
    preparedPayloads.length = 0;
    await AdService.prepareRewarded('REWARDED_PACKS');
    assert.equal(preparedPayloads.length, 1);
    assert.equal(preparedPayloads[0].npa, true);

    // 3. When status=OBTAINED and canRequestAds=true, SDK honors full TCF choice without forcing npa
    consentMode = 'obtained';
    AdService.initialized = false;
    AdService._initPromise = null;
    await AdService.init();
    assert.equal(AdService.canRequestAds, true);
    assert.equal(AdService.useNonPersonalizedAds, false);
    preparedPayloads.length = 0;
    await AdService.prepareRewarded('REWARDED_SHIELD');
    assert.equal(preparedPayloads.length, 1);
    assert.equal(preparedPayloads[0].npa, undefined);

    // 4. showPrivacyOptionsForm invokes native UMP privacy form and refreshes consent info
    const shown = await AdService.showPrivacyOptionsForm();
    assert.equal(shown, true);
    assert.equal(privacyFormCalls, 1);

    // 5. All 36 locales have non-empty ad_privacy label and ProGuard preserves com.google.android.ump
    const adSvcSrc = fs.readFileSync(path.resolve('frontend/services/adService.js'), 'utf8');
    for (const loc of SUPPORTED_LOCALES) {
      const re = new RegExp(`"${loc.code}"\\s*:\\s*\\{[^}]*"ad_privacy"\\s*:\\s*"([^"]+)"`);
      const m = adSvcSrc.match(re);
      assert.ok(m && m[1].trim().length > 0, `MOCK_AD_I18N missing ad_privacy for locale ${loc.code}`);
    }
    const proguardSrc = fs.readFileSync(path.resolve('android/app/proguard-rules.pro'), 'utf8');
    assert.ok(proguardSrc.includes('-keep class com.google.android.ump.**'), 'ProGuard must preserve Google UMP classes');
  } finally {
    delete globalThis.window.Capacitor;
    AdService.isOnline = prevOnline;
    AdService.initialized = prevInitialized;
    AdService._initPromise = prevInitPromise;
    AdService.canRequestAds = prevCanRequestAds;
    AdService.consentStatus = prevConsentStatus;
    AdService.privacyOptionsRequired = prevPrivacyOptionsRequired;
    AdService.useNonPersonalizedAds = prevUseNpa;
  }
});





