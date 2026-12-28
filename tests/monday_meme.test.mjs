import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

test('Monday Golden Card Meme: assets exist and are excluded from daily cat playlist', () => {
  const videoDir = path.resolve('frontend/assets/video');
  const imgDir = path.resolve('frontend/assets/images');

  // 1. Verify weekly Christmas meme video exists and old Monday meme videos are removed
  const christmasVideo = path.join(videoDir, 'meme_christmas.mp4');
  const lookVideo = path.join(videoDir, 'meme_monday_look.mp4');
  const whatVideo = path.join(videoDir, 'meme_monday_what.mp4');
  assert.ok(fs.existsSync(christmasVideo), 'meme_christmas.mp4 must exist');
  const christmasBuf = fs.readFileSync(christmasVideo);
  assert.ok(christmasBuf.length > 10000, 'meme_christmas.mp4 must not be empty');
  assert.equal(christmasBuf.subarray(4, 8).toString('ascii'), 'ftyp', 'meme_christmas.mp4 must have valid MP4 ftyp header');
  assert.ok(!fs.existsSync(lookVideo), 'meme_monday_look.mp4 must be removed');
  assert.ok(!fs.existsSync(whatVideo), 'meme_monday_what.mp4 must be removed');

  // 2. Verify top 4 cut image exists
  const top4Img = path.join(imgDir, 'leaderboard_top4_cut.png');
  assert.ok(fs.existsSync(top4Img), 'leaderboard_top4_cut.png must exist');
  assert.ok(fs.statSync(top4Img).size > 10000, 'leaderboard_top4_cut.png must not be empty');

  // 3. Verify playlist.json does NOT contain meme videos (only daily cats)
  const playlistFile = path.join(videoDir, 'playlist.json');
  assert.ok(fs.existsSync(playlistFile), 'playlist.json must exist');
  const playlist = JSON.parse(fs.readFileSync(playlistFile, 'utf8'));
  assert.ok(Array.isArray(playlist), 'playlist must be an array');
  playlist.forEach((v) => {
    assert.match(v, /^cat\d+\.(mp4|webm|mov)$/i, `Daily playlist file ${v} must match cat pattern`);
  });
  assert.ok(!playlist.includes('meme_christmas.mp4'), 'meme_christmas.mp4 must NOT be in daily playlist');
  assert.ok(!playlist.includes('meme_monday_look.mp4'), 'meme_monday_look.mp4 must NOT be in daily playlist');
  assert.ok(!playlist.includes('meme_monday_what.mp4'), 'meme_monday_what.mp4 must NOT be in daily playlist');
});

test('Monday Golden Card Meme: renderMondayMemeTop4Cut dynamically renders actual completed week leaders', async () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) || null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
    get length() { return store.size; },
    key: (i) => Array.from(store.keys())[i] || null,
  };

  const { getRecentWeekKeys } = await import('../frontend/services/weekKey.js');
  const targetCompletedWeek = getRecentWeekKeys(2)[1];

  const realCompletedWeekTop4 = [
    { userId: 'u1', name: 'Julia Lipa (VoLAnD_98)', xp: 1544, avatar: 'https://lh3.googleusercontent.com/a/1' },
    { userId: 'u2', name: 'Nikola Lipniagov', xp: 1111, avatar: 'https://lh3.googleusercontent.com/a/2' },
    { userId: 'u3', name: 'Irina Mahotenko', xp: 876, avatar: 'https://lh3.googleusercontent.com/a/3' },
    { userId: 'u4', name: 'Rika Step', xp: 441, avatar: 'https://lh3.googleusercontent.com/a/4' },
  ];
  localStorage.setItem(`cache_leaderboard_${targetCompletedWeek}`, JSON.stringify(realCompletedWeekTop4));

  const { renderMondayMemeTop4Cut, getMondayMemeTop4CutHtml } = await import('../frontend/components/leaderboard/LeaderboardView.js');
  const { getCachedLeaderboard } = await import('../frontend/services/api.js');

  const expectedTop4 = getCachedLeaderboard(targetCompletedWeek, 'week').data.slice(0, 4);
  assert.equal(expectedTop4.length, 4, 'Must have at least 4 players in leaderboard');

  // Verify getMondayMemeTop4CutHtml returns valid template string
  const directHtml = getMondayMemeTop4CutHtml(targetCompletedWeek);
  assert.ok(typeof directHtml === 'string' && directHtml.length > 0, 'getMondayMemeTop4CutHtml must return non-empty HTML string');
  assert.ok(directHtml.includes('wotd-top4-frame'), 'Must contain wotd-top4-frame wrapper');

  const container = { innerHTML: '' };
  renderMondayMemeTop4Cut(container, targetCompletedWeek);

  // Verify structure & styling
  assert.ok(container.innerHTML.includes('wotd-top4-frame'), 'Must contain wotd-top4-frame wrapper');
  assert.ok(container.innerHTML.includes('wotd-top4-podium-grid'), 'Must contain wotd-top4-podium-grid');
  assert.ok(container.innerHTML.includes('diamond-laurel-wreath'), 'Rank #1 must have laurel wreath');

  // Verify top 4 players from the leaderboard are rendered accurately
  expectedTop4.forEach((player, idx) => {
    assert.ok(container.innerHTML.includes(player.name), `Rank #${idx + 1} name (${player.name}) must be rendered`);
    assert.ok(container.innerHTML.includes(`${player.xp} XP`), `Rank #${idx + 1} XP (${player.xp} XP) must be rendered`);
  });

  // Verify badges
  assert.ok(container.innerHTML.includes('💎'), 'Rank 1 must have 💎');
  assert.ok(container.innerHTML.includes('🥇'), 'Rank 2 must have 🥇');
  assert.ok(container.innerHTML.includes('🥈'), 'Rank 3 must have 🥈');
  assert.ok(container.innerHTML.includes('🥉'), 'Rank 4 must have 🥉');

  // Verify unique SVG defs IDs across consecutive renderPodiumCard(rank=1) calls
  // so hidden meme DOM cannot shadow the visible leaderboard laurel wreath
  const { renderPodiumCard } = await import('../frontend/components/leaderboard/LeaderboardView.js');
  const cardA = renderPodiumCard(expectedTop4[0], 1, 'week');
  const cardB = renderPodiumCard(expectedTop4[0], 1, 'week');
  for (const prefix of ['laurelGoldGrad', 'wreathGlow', 'laurel-pair', 'laurel-tip']) {
    const idA = cardA.match(new RegExp(`id="(${prefix}-\\d+)"`))?.[1];
    const idB = cardB.match(new RegExp(`id="(${prefix}-\\d+)"`))?.[1];
    assert.ok(idA, `cardA must define unique id for ${prefix}`);
    assert.ok(idB, `cardB must define unique id for ${prefix}`);
    assert.notEqual(idA, idB, `${prefix} IDs must differ between rendered podium cards`);
    if (prefix === 'laurelGoldGrad' || prefix === 'wreathGlow') {
      assert.ok(cardA.includes(`url(#${idA})`), `cardA must reference url(#${idA})`);
      assert.ok(cardB.includes(`url(#${idB})`), `cardB must reference url(#${idB})`);
    } else {
      assert.ok(cardA.includes(`href="#${idA}"`), `cardA must reference href="#${idA}"`);
      assert.ok(cardB.includes(`href="#${idB}"`), `cardB must reference href="#${idB}"`);
    }
  }
});

test('OTA Video Service: ota_manifest exists, resolveVideoUrl and getWeeklyMemeConfig work', async () => {
  const manifestPath = path.resolve('frontend/assets/video/ota_manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'ota_manifest.json must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.ok(manifest.versions && typeof manifest.versions === 'object', 'ota_manifest must have versions map');
  assert.ok(manifest.versions['cat6.mp4'] >= 1, 'cat6.mp4 must have a version defined');
  assert.ok(manifest.versions['meme_christmas.mp4'] >= 1, 'meme_christmas.mp4 must have a version defined');
  assert.deepEqual(
    manifest.playlist,
    ['cat1.mp4', 'cat2.mp4', 'cat3.mp4', 'cat4.mp4', 'cat5.mp4', 'cat6.mp4'],
    'ota_manifest.playlist must match bundled daily cat playlist',
  );
  assert.ok(manifest.weeklyMeme && typeof manifest.weeklyMeme === 'object', 'ota_manifest must have weeklyMeme config');
  assert.equal(manifest.weeklyMeme.enabled, true, 'weeklyMeme.enabled must be true');
  assert.equal(manifest.weeklyMeme.video, 'meme_christmas.mp4', 'weeklyMeme.video must be meme_christmas.mp4');
  assert.equal(manifest.weeklyMeme.secondVideo, null, 'weeklyMeme.secondVideo must be null');
  assert.equal(manifest.weeklyMeme.showTop4Cut, true, 'weeklyMeme.showTop4Cut must be true');
  assert.ok(manifest.weeklyMeme.top4DurationMs >= 1500, 'weeklyMeme.top4DurationMs must be >= 1500');

  const {
    resolveVideoUrl,
    syncRemoteVideos,
    getWeeklyMemeConfig,
    getDailyVideoPlaylist,
  } = await import('../frontend/services/videoService.js');
  assert.equal(typeof resolveVideoUrl, 'function', 'resolveVideoUrl must be a function');
  assert.equal(typeof syncRemoteVideos, 'function', 'syncRemoteVideos must be a function');
  assert.equal(typeof getWeeklyMemeConfig, 'function', 'getWeeklyMemeConfig must be a function');
  assert.equal(typeof getDailyVideoPlaylist, 'function', 'getDailyVideoPlaylist must be a function');

  const prevStorage = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(String(k), String(v)); },
    removeItem: (k) => { store.delete(String(k)); },
    clear: () => { store.clear(); },
  };
  try {
    // Verify default daily playlist fallback & OTA override
    assert.deepEqual(
      getDailyVideoPlaylist(['cat1.mp4', 'cat2.mp4']),
      ['cat1.mp4', 'cat2.mp4'],
      'getDailyVideoPlaylist must return fallback when no OTA playlist is stored',
    );
    store.set('ota_video_playlist_v1', JSON.stringify(['cat7.mp4', 'cat3.mp4', 'bad.txt', 'cat7.mp4']));
    assert.deepEqual(
      getDailyVideoPlaylist(['cat1.mp4']),
      ['cat7.mp4', 'cat3.mp4'],
      'getDailyVideoPlaylist must sanitize and prioritize OTA playlist',
    );

    // Verify default weekly meme config when localStorage has no override
    const defCfg = getWeeklyMemeConfig();
    assert.equal(defCfg.enabled, true, 'Default weeklyMeme.enabled must be true');
    assert.equal(defCfg.video, 'meme_christmas.mp4', 'Default weeklyMeme video must be meme_christmas.mp4');
    assert.equal(defCfg.secondVideo, null, 'Default weeklyMeme secondVideo must be null');
    assert.equal(defCfg.showTop4Cut, true, 'Default weeklyMeme.showTop4Cut must be true');
    assert.equal(defCfg.top4DurationMs, 2600, 'Default weeklyMeme top4DurationMs must be 2600');

    // Verify cached OTA override in localStorage is respected and sanitized
    store.set('ota_weekly_meme_config_v1', JSON.stringify({
      enabled: false,
      video: 'meme_spring.mp4',
      secondVideo: 'meme_spring_outro.mp4',
      showTop4Cut: false,
      top4DurationMs: 2200,
    }));
    const customCfg = getWeeklyMemeConfig();
    assert.equal(customCfg.enabled, false);
    assert.equal(customCfg.video, 'meme_spring.mp4');
    assert.equal(customCfg.secondVideo, 'meme_spring_outro.mp4');
    assert.equal(customCfg.showTop4Cut, false);
    assert.equal(customCfg.top4DurationMs, 2200);

    // Verify malformed JSON falls back safely to defaults
    store.set('ota_weekly_meme_config_v1', '{broken-json');
    store.set('ota_video_playlist_v1', '{broken-json');
    assert.equal(getWeeklyMemeConfig().video, 'meme_christmas.mp4');
    assert.deepEqual(getDailyVideoPlaylist(['cat1.mp4']), ['cat1.mp4']);
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }

  // Verify frontend/index.html has no legacy meme_monday video references and wires full OTA helpers
  const indexHtml = fs.readFileSync(path.resolve('frontend/index.html'), 'utf8');
  assert.ok(!indexHtml.includes('meme_monday_look.mp4'), 'index.html must not reference meme_monday_look.mp4');
  assert.ok(!indexHtml.includes('meme_monday_what.mp4'), 'index.html must not reference meme_monday_what.mp4');
  assert.ok(indexHtml.includes('getWeeklyMemeConfig'), 'index.html must use getWeeklyMemeConfig');
  assert.ok(indexHtml.includes('getDailyVideoPlaylist'), 'index.html must use getDailyVideoPlaylist');
  assert.ok(indexHtml.includes('ota-videos-updated'), 'index.html must listen for ota-videos-updated');

  // Verify default fallback when cache is empty
  const url = await resolveVideoUrl('cat6.mp4');
  assert.equal(url, 'assets/video/cat6.mp4', 'Fallback URL must point to local bundled asset');

  // Verify trusted HTTPS CDN URLs are preserved while HTTP and untrusted hosts are rejected
  const trustedUrl = 'https://cdn.jsdelivr.net/gh/sway-nick/my-duolingo@main/frontend/assets/video/test.mp4';
  assert.equal(await resolveVideoUrl(trustedUrl), trustedUrl, 'Trusted HTTPS CDN URLs must be preserved');
  assert.equal(await resolveVideoUrl('http://cdn.jsdelivr.net/test.mp4'), '', 'Unencrypted HTTP URLs must be rejected');
  assert.equal(await resolveVideoUrl('https://example.com/test.mp4'), '', 'Untrusted external hosts must be rejected');
});

test('OTA Video Service: syncRemoteVideos downloads new daily/weekly clips, skips bundled, prunes stale, rejects bad HTML', async () => {
  const {
    syncRemoteVideos,
    resolveVideoUrl,
    getDailyVideoPlaylist,
    getWeeklyMemeConfig,
  } = await import('../frontend/services/videoService.js');

  const prevStorage = globalThis.localStorage;
  const prevFetch = globalThis.fetch;
  const prevCaches = globalThis.caches;
  const prevUrl = globalThis.URL;

  const store = new Map();
  const cacheMap = new Map();
  // Seed a stale cached clip that is no longer in the remote manifest
  cacheMap.set('ota_video_old_removed.mp4', new Response(new Uint8Array(2048), { status: 200, headers: { 'Content-Type': 'video/mp4' } }));
  store.set('ota_video_ver_old_removed.mp4', '1');

  const fetchedUrls = [];
  let shouldFailNewYear = false;

  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(String(k), String(v)); },
    removeItem: (k) => { store.delete(String(k)); },
    clear: () => { store.clear(); },
  };
  globalThis.caches = {
    open: async () => ({
      match: async (k) => cacheMap.get(k) || undefined,
      put: async (k, res) => { cacheMap.set(k, res); },
      delete: async (k) => {
        const keyStr = typeof k === 'string' ? k : k.url;
        return cacheMap.delete(keyStr);
      },
      keys: async () => Array.from(cacheMap.keys()).map((k) => ({ url: k })),
    }),
  };
  const origCreateObjUrl = prevUrl?.createObjectURL;
  const origRevokeObjUrl = prevUrl?.revokeObjectURL;
  globalThis.URL = Object.assign(prevUrl, {
    createObjectURL: (blob) => `blob:mock-${blob.size}-${Math.random()}`,
    revokeObjectURL: () => {},
  });

  const localBundledManifest = {
    versions: { 'cat1.mp4': 1, 'cat2.mp4': 1, 'meme_christmas.mp4': 1 },
    playlist: ['cat1.mp4', 'cat2.mp4'],
    weeklyMeme: { enabled: true, video: 'meme_christmas.mp4', secondVideo: null, showTop4Cut: true, top4DurationMs: 2600 },
  };

  let remoteManifest = {
    versions: { 'cat1.mp4': 1, 'cat2.mp4': 1, 'cat7.mp4': 1, 'meme_newyear.mp4': 1 },
    playlist: ['cat7.mp4', 'cat1.mp4'],
    weeklyMeme: { enabled: true, video: 'meme_newyear.mp4', secondVideo: null, showTop4Cut: false, top4DurationMs: 2000 },
  };

  globalThis.fetch = async (url) => {
    const s = String(url);
    fetchedUrls.push(s);
    if (s.startsWith('assets/video/ota_manifest.json')) {
      return new Response(JSON.stringify(localBundledManifest), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (s.includes('ota_manifest.json')) {
      return new Response(JSON.stringify(remoteManifest), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (s.includes('cat7.mp4')) {
      return new Response(new Uint8Array(4096), { status: 200, headers: { 'Content-Type': 'video/mp4' } });
    }
    if (s.includes('meme_newyear.mp4')) {
      if (shouldFailNewYear) {
        return new Response('<html>404 Not Found</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
      }
      return new Response(new Uint8Array(8192), { status: 200, headers: { 'Content-Type': 'video/mp4' } });
    }
    return new Response('', { status: 404 });
  };

  try {
    // 1. Failed / HTML response must block switching weeklyMeme to broken video and block adding broken clip to playlist
    shouldFailNewYear = true;
    remoteManifest = {
      versions: { 'cat1.mp4': 1, 'cat2.mp4': 1, 'meme_newyear.mp4': 1 },
      playlist: ['cat1.mp4', 'meme_newyear.mp4'],
      weeklyMeme: { enabled: true, video: 'meme_newyear.mp4', secondVideo: null, showTop4Cut: false, top4DurationMs: 2000 },
    };
    const res1 = await syncRemoteVideos();
    assert.ok(res1.failedFiles.includes('meme_newyear.mp4'), 'HTML response must be treated as failed download');
    assert.equal(store.has('ota_weekly_meme_config_v1'), false, 'weeklyMeme must not switch to a failed video');
    assert.deepEqual(getDailyVideoPlaylist(), ['cat1.mp4'], 'playlist must exclude failed video');
    assert.ok(!fetchedUrls.some((u) => u.includes('cat1.mp4?v=')), 'bundled cat1.mp4 v1 must NOT be re-downloaded');
    assert.equal(cacheMap.has('ota_video_old_removed.mp4'), false, 'stale cached clip must be pruned');
    assert.equal(store.has('ota_video_ver_old_removed.mp4'), false, 'stale clip version key must be removed');

    // 2. Successful download caches new daily & weekly clips, updates configs, and resolves via blob: URL
    shouldFailNewYear = false;
    remoteManifest = {
      versions: { 'cat1.mp4': 1, 'cat2.mp4': 1, 'cat7.mp4': 1, 'meme_newyear.mp4': 1 },
      playlist: ['cat7.mp4', 'cat1.mp4'],
      weeklyMeme: { enabled: true, video: 'meme_newyear.mp4', secondVideo: null, showTop4Cut: false, top4DurationMs: 2000 },
    };
    const res2 = await syncRemoteVideos();
    assert.equal(res2.updated, true, 'syncRemoteVideos must report updated=true');
    assert.deepEqual(res2.failedFiles, [], 'no downloads should fail');
    assert.equal(cacheMap.has('ota_video_cat7.mp4'), true, 'cat7.mp4 must be cached');
    assert.equal(cacheMap.has('ota_video_meme_newyear.mp4'), true, 'meme_newyear.mp4 must be cached');
    assert.deepEqual(getDailyVideoPlaylist(), ['cat7.mp4', 'cat1.mp4'], 'OTA playlist must be persisted');
    assert.deepEqual(getWeeklyMemeConfig(), {
      enabled: true,
      video: 'meme_newyear.mp4',
      secondVideo: null,
      showTop4Cut: false,
      top4DurationMs: 2000,
    }, 'OTA weeklyMeme config must be persisted');
    const resolvedNewYear = await resolveVideoUrl('meme_newyear.mp4');
    assert.ok(resolvedNewYear.startsWith('blob:mock-8192-'), `Expected blob URL for meme_newyear.mp4, got ${resolvedNewYear}`);
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
    if (prevFetch === undefined) delete globalThis.fetch;
    else globalThis.fetch = prevFetch;
    if (prevCaches === undefined) delete globalThis.caches;
    else globalThis.caches = prevCaches;
    if (origCreateObjUrl) globalThis.URL.createObjectURL = origCreateObjUrl;
    else delete globalThis.URL.createObjectURL;
    if (origRevokeObjUrl) globalThis.URL.revokeObjectURL = origRevokeObjUrl;
    else delete globalThis.URL.revokeObjectURL;
  }
});
