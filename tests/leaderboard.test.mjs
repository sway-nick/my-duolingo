import test from 'node:test';
import assert from 'node:assert/strict';

// Set up minimal browser-like globals for unit testing ES modules
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(String(k), String(v)),
  removeItem: (k) => storage.delete(String(k)),
  clear: () => storage.clear(),
  key: (i) => Array.from(storage.keys())[i] || null,
  get length() {
    return storage.size;
  }
};
globalThis.sessionStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {}
};
globalThis.window = {
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {}
};

// Import modules
const { getIsoWeekKey, getRecentWeekKeys, getIsoMonthKey, getTimeUntilMonthEnd } = await import('../frontend/services/weekKey.js');
const {
  commitXpDeltaFirestore,
  reconcileWeeklyXpFirestore,
  reconcileAllTimeXpFirestore,
  getWeeklyLeaderboardFirestore,
  getAllTimeLeaderboardFirestore,
  deleteAllUserFirestoreData,
  hasPendingLeaderboardIncrements
} = await import('../frontend/services/firebase.js');
const {
  fetchUserDataFromCloud,
  addWeeklyXP,
  getUserWeeklyXP,
  getUserMonthlyXP,
  getLeaderboard,
  getCachedLeaderboard,
  checkAndApplyMonthlyLeaderboardReset,
  resetMonthlyLeaderboard
} = await import('../frontend/services/api.js');

test('1. ISO week key at boundary conditions (UTC)', () => {
  // Sunday 2026-12-27 23:59:59.999Z -> 2026-W52
  assert.equal(getIsoWeekKey(new Date('2026-12-27T23:59:59.999Z')), '2026-W52');
  // Monday 2026-12-28 00:00:00.000Z -> 2026-W53
  assert.equal(getIsoWeekKey(new Date('2026-12-28T00:00:00.000Z')), '2026-W53');
  // Sunday 2027-01-03 23:59:59.999Z -> 2026-W53
  assert.equal(getIsoWeekKey(new Date('2027-01-03T23:59:59.999Z')), '2026-W53');
  // Monday 2027-01-04 00:00:00.000Z -> 2027-W01
  assert.equal(getIsoWeekKey(new Date('2027-01-04T00:00:00.000Z')), '2027-W01');

  // Recent week keys generates 8 weeks
  const recent = getRecentWeekKeys(8, new Date('2027-01-04T00:00:00Z'));
  assert.equal(recent.length, 8);
  assert.equal(recent[0], '2027-W01');
  assert.equal(recent[1], '2026-W53');
});

test('2. Atomic commit body contains increment transform instead of absolute value', async () => {
  const capturedRequests = [];
  globalThis.fetch = async (url, options = {}) => {
    capturedRequests.push({ url, options });
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ commitTime: new Date().toISOString() }),
      json: async () => ({ commitTime: new Date().toISOString() })
    };
  };

  const testUid = 'TestUserOwner1234567890abcde';
  localStorage.setItem('myduo_firebase_user', JSON.stringify({
    id: testUid,
    idToken: 'test.id.token',
    expiresAt: Date.now() + 3600000
  }));

  const res = await commitXpDeltaFirestore(testUid, '2026-W41', 25, 'Alice', 'avatar.png');
  assert.equal(res.success, true);

  const commitReq = capturedRequests.find(r => r.url.includes(':commit'));
  assert.ok(commitReq, 'Must call documents:commit endpoint');

  const body = JSON.parse(commitReq.options.body);
  assert.ok(Array.isArray(body.writes), 'Body must contain writes array');

  // Verify write 1: weekly leaderboard player
  const weeklyWrite = body.writes.find(w => w.update?.name?.includes('/leaderboards/2026-W41/players/'));
  assert.ok(weeklyWrite, 'Must have write for weekly leaderboard');
  const weeklyXpTransform = weeklyWrite.updateTransforms.find(t => t.fieldPath === 'xp');
  assert.ok(weeklyXpTransform, 'Must transform xp');
  assert.equal(weeklyXpTransform.increment?.integerValue, '25');
  assert.ok(!weeklyWrite.updateMask.fieldPaths.includes('xp'), 'updateMask must not overwrite xp absolutely');

  // Verify write 2: leaderboard_alltime
  const alltimeWrite = body.writes.find(w => w.update?.name?.includes('/leaderboard_alltime/'));
  assert.ok(alltimeWrite, 'Must have write for alltime leaderboard');
  const alltimeXpTransform = alltimeWrite.updateTransforms.find(t => t.fieldPath === 'totalXp');
  assert.ok(alltimeXpTransform, 'Must transform totalXp');
  assert.equal(alltimeXpTransform.increment?.integerValue, '25');

  // Penalty write (-5): weekly decreases, alltime is NOT decremented
  capturedRequests.length = 0;
  await commitXpDeltaFirestore(testUid, '2026-W41', -5, 'Alice', 'avatar.png');
  const penaltyCommit = capturedRequests.find(r => r.url.includes(':commit'));
  const penaltyBody = JSON.parse(penaltyCommit.options.body);
  const penaltyWeekly = penaltyBody.writes.find(w => w.update?.name?.includes('/leaderboards/2026-W41/players/'));
  const penaltyWeeklyXp = penaltyWeekly.updateTransforms.find(t => t.fieldPath === 'xp');
  assert.equal(penaltyWeeklyXp?.increment?.integerValue, '-5');
  const penaltyAlltime = penaltyBody.writes.find(w => w.update?.name?.includes('/leaderboard_alltime/'));
  const penaltyAlltimeXp = penaltyAlltime?.updateTransforms?.find(t => t.fieldPath === 'totalXp');
  assert.equal(penaltyAlltimeXp?.increment?.integerValue, '0', 'totalXp must NOT be decremented on penalty (increment is 0 to initialize document if absent)');
});

test('3. Reconcile only upwards and never lowers score', async () => {
  const testUid = 'TestUserOwner1234567890abcde';
  localStorage.setItem('myduo_firebase_user', JSON.stringify({
    id: testUid,
    idToken: 'test.id.token',
    expiresAt: Date.now() + 3600000
  }));

  let serverXp = 100;
  let commitCalledWith = null;

  globalThis.fetch = async (url, options = {}) => {
    if (url.includes(':commit')) {
      const b = JSON.parse(options.body);
      commitCalledWith = b;
      return { ok: true, status: 200, json: async () => ({}) };
    }
    // GET single document
    if (url.includes('/leaderboards/2026-W41/players/')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          fields: {
            xp: { integerValue: String(serverXp) }
          }
        })
      };
    }
    return { ok: true, status: 200, json: async () => ({}) };
  };

  // Case A: server has 100, local has 50 (e.g. played on another device)
  // Local must be raised to 100, server must NOT be lowered!
  const res1 = await reconcileWeeklyXpFirestore(testUid, '2026-W41', 50, 'Alice', '');
  assert.equal(res1.localXp, 100);
  assert.equal(commitCalledWith, null, 'Server must never be lowered');
  assert.equal(localStorage.getItem(`xp_${testUid}_2026-W41`), '100');

  // Case B: local has 150, server has 100 (e.g. played offline)
  // Difference of 50 must be committed to server
  commitCalledWith = null;
  const res2 = await reconcileWeeklyXpFirestore(testUid, '2026-W41', 150, 'Alice', '');
  assert.equal(res2.reconciled, true);
  assert.ok(commitCalledWith, 'Commit must be called for diff');
  const w = commitCalledWith.writes[0];
  const diffXpTransform = w.updateTransforms.find(t => t.fieldPath === 'xp');
  assert.equal(diffXpTransform?.increment?.integerValue, '50');
});

test('4. Fetching leaderboard queries with orderBy xp DESC and limit 110 with 250 docs (sorted by xp, not uid)', async () => {
  let capturedQuery = null;

  globalThis.fetch = async (url, options = {}) => {
    if (url.includes(':runQuery')) {
      capturedQuery = JSON.parse(options.body);
      // Simulate 250 documents in database, Firestore :runQuery returns top limitCount
      const docs = [];
      for (let i = 250; i >= 1; i--) {
        docs.push({
          document: {
            name: `projects/p/databases/d/documents/leaderboards/2026-W41/players/uid_random_${i}_${Math.random()}`,
            fields: {
              userId: { stringValue: `uid_random_${i}` },
              name: { stringValue: `Player ${i}` },
              xp: { integerValue: String(i * 10) }
            }
          }
        });
      }
      return {
        ok: true,
        status: 200,
        json: async () => docs.slice(0, capturedQuery.structuredQuery.limit)
      };
    }
    return { ok: true, status: 200, json: async () => ({}) };
  };

  const players = await getWeeklyLeaderboardFirestore('2026-W41', 100);
  assert.ok(capturedQuery, ':runQuery must be called');
  assert.equal(capturedQuery.structuredQuery.orderBy[0].field.fieldPath, 'xp');
  assert.equal(capturedQuery.structuredQuery.orderBy[0].direction, 'DESCENDING');
  assert.equal(capturedQuery.structuredQuery.limit, 110);

  assert.equal(players.length, 100);
  // Must be sorted by xp DESC, NOT by uid
  assert.equal(players[0].xp, 2500);
  assert.equal(players[99].xp, 1510);
});

test('5. Non-existent leaderboard_alltime creates record without artificial 5000 cap', async () => {
  const testUid = 'TestUserOwner1234567890abcde';
  localStorage.clear();
  localStorage.setItem('myduo_firebase_user', JSON.stringify({
    id: testUid,
    idToken: 'test.id.token',
    expiresAt: Date.now() + 3600000
  }));

  // Local keys sum = 6500 (week 1: 3000, week 2: 3500)
  localStorage.setItem(`xp_${testUid}_2026-W39`, '3000');
  localStorage.setItem(`xp_${testUid}_2026-W40`, '3500');

  const commitWrites = [];

  globalThis.fetch = async (url, options = {}) => {
    if (url.includes('/leaderboard_alltime/')) {
      // 404 does not exist
      return { ok: false, status: 404 };
    }
    if (url.includes(':commit')) {
      const b = JSON.parse(options.body);
      commitWrites.push(b.writes);
      return { ok: true, status: 200, json: async () => ({}) };
    }
    return { ok: true, status: 200, json: async () => ({}) };
  };

  const res = await reconcileAllTimeXpFirestore(testUid, 'Alice', '');
  assert.equal(res.reconciled, true);
  assert.equal(res.totalXp, 6500);

  // Must have 1 commit with full 6500 and setToServerValue REQUEST_TIME
  assert.equal(commitWrites.length, 1);
  const firstWrite = commitWrites[0][0];
  assert.equal(firstWrite.update.fields.totalXp.integerValue, '6500');
  assert.equal(firstWrite.updateTransforms[0].setToServerValue, 'REQUEST_TIME');
});

test('6. User with big history and legacy xp key enters new week -> weekly XP starts at 0', async (t) => {
  const { mock } = await import('node:test');
  // Advance mock time to Monday of next week: 2026-10-12T02:00:00.000Z
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-10-12T02:00:00.000Z') });

  try {
    const testUid = 'TestUserOwner1234567890abcde';
    const currentWeekKey = getIsoWeekKey(); // dynamically evaluates to '2026-W42'

    localStorage.clear();
    localStorage.setItem('myduo_current_user', JSON.stringify({
      id: testUid,
      email: 'user@example.com',
      name: 'Alice',
      firebaseUid: testUid
    }));
    localStorage.setItem('myduo_firebase_user', JSON.stringify({
      id: testUid,
      idToken: 'test.id.token',
      expiresAt: Date.now() + 3600000
    }));

    // Old legacy keys: xp = 1250 (from past week)
    localStorage.setItem('xp', '1250');
    localStorage.setItem('dl_xp', '1250');
    // Past week XP key:
    localStorage.setItem(`xp_${testUid}_2026-W41`, '1250');

    // User has 50 mastered words in progress
    const bigProgress = {};
    for (let i = 1; i <= 50; i++) {
      bigProgress[`word_${i}`] = { mastered: true, stage: 'mastered' };
    }
    localStorage.setItem(`progress_${testUid}`, JSON.stringify(bigProgress));

    // Migrate guest data (simulates app load/login)
    const { setCurrentUser } = await import('../frontend/services/authService.js');
    setCurrentUser({ id: testUid, email: 'user@example.com', name: 'Alice', firebaseUid: testUid }, 'test.token');

    // Current week key must NOT get past week's 1250 points
    let currentWeeklyXp = getUserWeeklyXP(testUid, currentWeekKey);
    assert.equal(currentWeeklyXp, 0, `migrateGuestData must NOT transfer old plain xp to current week ${currentWeekKey}`);

    globalThis.fetch = async (url) => {
      // Return empty weekly XP (0) from Firestore
      return {
        ok: true,
        status: 200,
        json: async () => ({ documents: [] })
      };
    };

    await fetchUserDataFromCloud(testUid, currentWeekKey);

    const weeklyXpAfterCloud = getUserWeeklyXP(testUid, currentWeekKey);
    assert.equal(weeklyXpAfterCloud, 0, 'fetchUserDataFromCloud must NOT transfer calcXp or plain xp');
    assert.equal(localStorage.getItem('xp'), null, 'Legacy xp key must be cleared from storage');
  } finally {
    mock.timers.reset();
  }
});

test('7. deleteAllUserFirestoreData deletes leaderboard_alltime and recent 8 weeks', async () => {
  const testUid = 'TestUserOwner1234567890abcde';
  const deletedUrls = [];

  globalThis.fetch = async (url, options = {}) => {
    if (options.method === 'DELETE') {
      deletedUrls.push(url);
    }
    return { ok: true, status: 200, json: async () => ({}) };
  };

  await deleteAllUserFirestoreData(testUid, 'test.token');

  // Verify leaderboard_alltime is deleted
  assert.ok(deletedUrls.some(u => u.includes(`/leaderboard_alltime/${testUid}`)), 'Must delete leaderboard_alltime');

  // Verify recent weekly player documents deleted
  const recentWeeks = getRecentWeekKeys(8);
  for (const wKey of recentWeeks) {
    assert.ok(
      deletedUrls.some(u => u.includes(`/leaderboards/${wKey}/players/${testUid}`)),
      `Must delete player doc for ${wKey}`
    );
  }
});

test('8. getLeaderboard caches data for 30 minutes without re-querying network', async () => {
  let fetchCount = 0;
  globalThis.fetch = async (url) => {
    if (url.includes('runQuery') || url.includes('/leaderboards/')) {
      fetchCount++;
    }
    return {
      ok: true,
      status: 200,
      json: async () => ([])
    };
  };

  const wKey = '2026-W43';
  localStorage.setItem(`cache_leaderboard_${wKey}`, JSON.stringify([
    { userId: 'u1', name: 'Alice', xp: 500 }
  ]));
  localStorage.setItem(`cache_leaderboard_time_${wKey}`, String(Date.now()));

  // Call 1: Within 30 minutes -> returns from cache, fetchCount must NOT increase
  const initialFetchCount = fetchCount;
  const res1 = await getLeaderboard(wKey, 'week', false);
  assert.equal(res1.success, true);
  assert.equal(fetchCount, initialFetchCount, 'Should not query network within 30 min TTL');

  // Call 2: Force refresh -> bypasses cache, queries network
  await getLeaderboard(wKey, 'week', true);
  assert.ok(fetchCount > initialFetchCount, 'Force refresh must query network');
});

test('9. Monthly reset: beginning of month resets Общий зачет for all players and bots to 0', () => {
  storage.clear();
  const testUid = 'UserMonthlyResetTest123456';
  localStorage.setItem('myduo_current_user', JSON.stringify({
    id: testUid,
    email: 'champion@example.com',
    name: 'Champion'
  }));

  // Simulate previous month (2026-10) with cached data and user XP
  localStorage.setItem('myduo_leaderboard_month_key', '2026-10');
  localStorage.setItem(`xp_${testUid}_month_2026-10`, '1450');
  localStorage.setItem('cache_leaderboard_all', JSON.stringify([
    { userId: testUid, name: 'Champion', xp: 1450, isCurrentUser: true },
    { userId: 'bot_1', name: 'Alex Smith', xp: 980, isBot: true }
  ]));
  localStorage.setItem('cache_leaderboard_time_all', String(Date.now()));

  // Transition to 2026-11 (November 1st)
  const nov1 = new Date('2026-11-01T00:00:00.000Z');
  const wasReset = checkAndApplyMonthlyLeaderboardReset(nov1);
  assert.equal(wasReset, true, 'Monthly reset must trigger when transitioning to 2026-11');
  assert.equal(localStorage.getItem('myduo_leaderboard_month_key'), '2026-11');
  assert.equal(localStorage.getItem('cache_leaderboard_all'), null, 'Old month cache must be purged');
  assert.equal(getUserMonthlyXP(testUid, '2026-11'), 0, 'User score in new month must start at 0');

  // Verify getCachedLeaderboard in new month returns 0 for user and 0 for bots
  const board = getCachedLeaderboard(null, 'all');
  assert.equal(board.period, 'all');
  const me = board.data.find(p => p.isCurrentUser);
  assert.ok(me, 'Current user must be in all-time leaderboard');
  assert.equal(me.xp, 0, 'User XP in Общий зачет must be 0 after monthly reset');

  const bot1 = board.data.find(p => p.userId === 'bot_1');
  assert.ok(bot1, 'Bot must be present');
  assert.equal(bot1.xp, 0, 'Bot XP in Общий зачет must be 0 after monthly reset');
});

test('10. Monthly score accumulates during current month after reset', () => {
  storage.clear();
  const curMonth = getIsoMonthKey();
  const curWeek = getIsoWeekKey();
  const testUid = 'UserMonthlyGainTest123456';
  localStorage.setItem('myduo_current_user', JSON.stringify({
    id: testUid,
    email: 'climber@example.com',
    name: 'Climber'
  }));

  // Perform reset for active month
  resetMonthlyLeaderboard(curMonth);
  assert.equal(getUserMonthlyXP(testUid, curMonth), 0);

  // User completes rounds and earns +25 XP
  addWeeklyXP(25, testUid, curWeek);
  assert.equal(getUserMonthlyXP(testUid, curMonth), 25, 'Monthly XP must increase by 25');

  // Add another +15 XP
  addWeeklyXP(15, testUid, curWeek);
  assert.equal(getUserMonthlyXP(testUid, curMonth), 40, 'Monthly XP must reach 40');

  const board = getCachedLeaderboard(curWeek, 'all');
  const me = board.data.find(p => p.isCurrentUser);
  assert.equal(me.xp, 40, 'Общий зачет must reflect current month accumulated XP');
});

test('11. getTimeUntilMonthEnd calculates accurate countdown to 1st of next month', () => {
  // Test mid-month: 2026-11-20 12:00:00 UTC (November has 30 days -> 10 days and 12 hours left)
  const midNov = new Date('2026-11-20T12:00:00.000Z');
  const tMid = getTimeUntilMonthEnd(midNov);
  assert.equal(tMid.days, 10, 'Must have 10 full days left');
  assert.equal(tMid.hours, 12, 'Must have 12 hours left');

  // Test 1 hour before next month: 2026-11-30 23:00:00 UTC
  const endNov = new Date('2026-11-30T23:00:00.000Z');
  const tEnd = getTimeUntilMonthEnd(endNov);
  assert.equal(tEnd.days, 0);
  assert.equal(tEnd.hours, 1);
});

test('12. Built-in avatars use existing .webp assets and auto-heal legacy .png URLs', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { VECTOR_AVATARS, normalizeAvatarAssetUrl, getUserAvatar } = await import('../frontend/services/authService.js');

  assert.equal(VECTOR_AVATARS.length, 16);
  for (const avPath of VECTOR_AVATARS) {
    assert.ok(avPath.includes('.webp'), `Avatar must use .webp: ${avPath}`);
    assert.equal(avPath.includes('.png'), false, `Avatar must not reference deleted .png: ${avPath}`);
    const rel = avPath.split('?')[0].replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.resolve('frontend', rel)), `Missing avatar file frontend/${rel}`);
  }

  assert.equal(
    normalizeAvatarAssetUrl('./assets/avatars/avatar_5.png?v=425.0'),
    './assets/avatars/avatar_5.webp?v=425.0'
  );
  assert.equal(
    normalizeAvatarAssetUrl('https://example.com/photo.png'),
    'https://example.com/photo.png'
  );

  // Saved legacy .png avatar auto-heals on read and persists .webp back to localStorage
  storage.clear();
  localStorage.setItem('avatar_guest', './assets/avatars/avatar_7.png?v=410.0');
  const healed = getUserAvatar('guest');
  assert.equal(healed, './assets/avatars/avatar_7.webp?v=410.0');
  assert.equal(localStorage.getItem('avatar_guest'), './assets/avatars/avatar_7.webp?v=410.0');

  const lbSrc = fs.readFileSync(path.resolve('frontend/components/leaderboard/LeaderboardView.js'), 'utf8');
  assert.ok(
    lbSrc.includes('normalizeAvatarAssetUrl(url.trim())'),
    'LeaderboardView sanitizeAvatarUrl must normalize legacy .png avatar URLs'
  );
});

test('13. Monthly League queries /leaderboards_monthly/{monthKey} and never falls back to all-time XP', async () => {
  storage.clear();
  const curMonth = getIsoMonthKey();
  const testUid = 'UserMonthlyIsolation123456';
  localStorage.setItem('myduo_current_user', JSON.stringify({
    id: testUid,
    email: 'monthly@example.com',
    name: 'MonthlyPlayer'
  }));
  localStorage.setItem('myduo_leaderboard_month_key', curMonth);
  // Pre-seed old weekly XP from previous months
  localStorage.setItem(`xp_${testUid}_2026-W44`, '3200');

  const queriedUrls = [];
  globalThis.fetch = async (url) => {
    queriedUrls.push(String(url));
    // Simulate brand new month in Firestore with 0 player docs yet
    return {
      ok: true,
      status: 200,
      json: async () => ([])
    };
  };

  const res = await getLeaderboard(null, 'all', true);
  assert.equal(res.period, 'all');
  assert.ok(
    queriedUrls.some(u => u.includes(`/leaderboards_monthly/${curMonth}:runQuery`)),
    'Monthly leaderboard must query /leaderboards_monthly/{monthKey}:runQuery'
  );
  assert.equal(
    queriedUrls.some(u => u.includes('leaderboard_alltime')),
    false,
    'Monthly leaderboard must NOT query unreset leaderboard_alltime'
  );
  const me = res.data.find(p => p.isCurrentUser);
  assert.ok(me);
  assert.equal(me.xp, 0, 'Player with no XP in current month must have 0 XP even with old weekly XP');
});

