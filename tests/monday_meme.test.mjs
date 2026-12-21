import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

test('Monday Golden Card Meme: assets exist and are excluded from daily cat playlist', () => {
  const videoDir = path.resolve('frontend/assets/video');
  const imgDir = path.resolve('frontend/assets/images');

  // 1. Verify meme video files exist
  const lookVideo = path.join(videoDir, 'meme_monday_look.mp4');
  const whatVideo = path.join(videoDir, 'meme_monday_what.mp4');
  assert.ok(fs.existsSync(lookVideo), 'meme_monday_look.mp4 must exist');
  assert.ok(fs.existsSync(whatVideo), 'meme_monday_what.mp4 must exist');
  assert.ok(fs.statSync(lookVideo).size > 10000, 'meme_monday_look.mp4 must not be empty');
  assert.ok(fs.statSync(whatVideo).size > 10000, 'meme_monday_what.mp4 must not be empty');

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

test('OTA Video Service: ota_manifest exists, resolveVideoUrl resolves fallback and cached video', async () => {
  const manifestPath = path.resolve('frontend/assets/video/ota_manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'ota_manifest.json must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.ok(manifest.versions && typeof manifest.versions === 'object', 'ota_manifest must have versions map');
  assert.ok(manifest.versions['cat6.mp4'] >= 1, 'cat6.mp4 must have a version defined');

  const { resolveVideoUrl, syncRemoteVideos } = await import('../frontend/services/videoService.js');
  assert.equal(typeof resolveVideoUrl, 'function', 'resolveVideoUrl must be a function');
  assert.equal(typeof syncRemoteVideos, 'function', 'syncRemoteVideos must be a function');

  // Verify default fallback when cache is empty
  const url = await resolveVideoUrl('cat6.mp4');
  assert.equal(url, 'assets/video/cat6.mp4', 'Fallback URL must point to local bundled asset');

  // Verify direct URLs are preserved
  const httpUrl = await resolveVideoUrl('https://example.com/test.mp4');
  assert.equal(httpUrl, 'https://example.com/test.mp4', 'External HTTP URLs must be preserved');
});
