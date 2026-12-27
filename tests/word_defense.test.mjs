import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execSync } from 'node:child_process';
import * as esbuild from 'esbuild';

import { SUPPORTED_LOCALE_CODES } from '../frontend/config/locales.js';
import { isWordMastered, isWordLearning, isExcludedFromConveyor } from '../frontend/services/api.js';
import { getWordTranslation } from '../frontend/services/i18n.js';

const ROOT_DIR = path.resolve('.');

async function loadGameEngineTestBundle() {
  const entryCode = `
    export { GAME_CONFIG } from './src/games/word-defense/config/game.config';
    export { MAPS_CONFIG, getMapConfig } from './src/games/word-defense/config/maps.config';
    export { TOWERS_CONFIG, BASE_TOWER_IDS, MASTER_TOWER_IDS, LEVEL2_UPGRADE_MULTIPLIERS, getEffectiveTowerStats } from './src/games/word-defense/config/towers.config';
    export { ENEMIES_CONFIG, ALL_ENEMY_TYPES } from './src/games/word-defense/config/enemies.config';
    export { WAVES_CONFIG } from './src/games/word-defense/config/waves.config';
    export { computeWordBaseGold, getStreakBonusRate } from './src/games/word-defense/config/economy.config';
    export { GameEngine } from './src/games/word-defense/core/GameEngine';
    export { SUPER_BOSS_CC_EFFECTIVENESS, SUPER_BOSS_STUN_IMMUNITY_SEC } from './src/games/word-defense/systems/CombatSystem';
    export { createEnemyInstance } from './src/games/word-defense/entities/Enemy';
    export { WordService } from './src/games/word-defense/services/WordService';
    export { WordChallengeSystem, RECENT_WORDS_STORAGE_PREFIX } from './src/games/word-defense/systems/WordChallengeSystem';
    export { SaveService, sanitizeSaveData } from './src/games/word-defense/services/SaveService';
    export { ProgressSystem } from './src/games/word-defense/systems/ProgressSystem';
    export { WORD_DEFENSE_I18N, ALL_36_GAME_LOCALES, getGameStrings } from './src/games/word-defense/i18n/wordDefenseI18n';
    export { hyphenateTextForLocale, isLocaleHyphenated, SOFT_HYPHEN } from './src/games/word-defense/utils/syllableHyphenator';
    export {
      MAP_MUSIC_TRACKS,
      WHEELS_TRACK,
      LOTTO_ZAHLEN_TRACK,
      MARCHE_DES_GENDARMES_TRACK,
      BUILTIN_MUSIC_PRESETS,
      MusicService,
      parseRemoteMusicConfig,
      resolveAudioAssetUrl,
      MUSIC_CONFIG_CACHE_KEY,
    } from './src/games/word-defense/services/MusicService';
  `;
  const result = await esbuild.build({
    stdin: {
      contents: entryCode,
      resolveDir: ROOT_DIR,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

function makeMockHost(overrides = {}) {
  return {
    getWords: () => [],
    getFavorites: () => [],
    getUserProgress: () => ({}),
    isWordMastered,
    isWordLearning,
    isExcludedFromConveyor,
    getInterfaceLanguage: () => 'ru',
    getWordTranslation,
    isSfxMuted: () => true,
    getEffectiveUserId: () => 'test_user_1',
    getCurrentUser: () => null,
    onExitToApp: () => {},
    ...overrides,
  };
}

test('Word Defense: Config integrity — 5 maps, 16 turrets, 10 enemies, 20 waves', async () => {
  const wd = await loadGameEngineTestBundle();

  function distToSegmentPx(p, a, b) {
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq)) : 0;
    return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
  }

  assert.equal(wd.MAPS_CONFIG.length, 5, 'Must define 5 maps');
  const seenPropKinds = new Set();
  for (const map of wd.MAPS_CONFIG) {
    assert.ok(Array.isArray(map.paths) && map.paths.length >= 1, `${map.id} must define paths array`);
    assert.ok(map.waypoints.length >= 30, `${map.id} must have silky-smooth multi-pass curved waypoints`);

    // Verify all paths on this map converge cleanly to the same shared House endpoint
    const end0 = map.paths[0][map.paths[0].length - 1];
    for (const p of map.paths) {
      assert.ok(p.length >= 30, `${map.id} every branch/path must be smoothly curved (>= 30 points)`);
      const endP = p[p.length - 1];
      const endDist = Math.hypot(
        (end0.x - endP.x) * wd.GAME_CONFIG.VIRTUAL_WIDTH,
        (end0.y - endP.y) * wd.GAME_CONFIG.VIRTUAL_HEIGHT
      );
      assert.ok(endDist <= 1, `${map.id} all paths must converge to the same House endpoint`);
    }

    assert.ok(map.slots.length >= 11 && map.slots.length <= 14, `${map.id} must have 11-14 build slots`);
    assert.ok(map.props.length >= 25, `${map.id} must have >= 25 rich scenery props`);
    for (const p of map.props) seenPropKinds.add(p.kind);

    const allPathPts = map.paths.map((path) =>
      path.map((w) => ({
        x: w.x * wd.GAME_CONFIG.VIRTUAL_WIDTH,
        y: w.y * wd.GAME_CONFIG.VIRTUAL_HEIGHT,
      }))
    );
    for (let i = 0; i < map.slots.length; i++) {
      const s = map.slots[i];
      assert.ok(s.pathProgress > 0 && s.pathProgress < 1, `${map.id}.${s.id} must have valid pathProgress`);
      const p1 = { x: s.x * wd.GAME_CONFIG.VIRTUAL_WIDTH, y: s.y * wd.GAME_CONFIG.VIRTUAL_HEIGHT };
      let dRoad = Infinity;
      for (const pts of allPathPts) {
        for (let k = 0; k < pts.length - 1; k++) {
          dRoad = Math.min(dRoad, distToSegmentPx(p1, pts[k], pts[k + 1]));
        }
      }
      assert.ok(
        dRoad >= 26 && dRoad <= 105,
        `${map.id}.${s.id} must be within 26..105px of nearest road centerline (got ${dRoad.toFixed(1)}px)`
      );
      for (let j = i + 1; j < map.slots.length; j++) {
        const s2 = map.slots[j];
        const pairDist = Math.hypot(
          (s.x - s2.x) * wd.GAME_CONFIG.VIRTUAL_WIDTH,
          (s.y - s2.y) * wd.GAME_CONFIG.VIRTUAL_HEIGHT
        );
        assert.ok(
          pairDist >= 42,
          `${map.id} slots ${s.id} and ${s2.id} must be >= 42px apart (got ${pairDist.toFixed(1)}px)`
        );
      }
    }
  }
  const byId = Object.fromEntries(wd.MAPS_CONFIG.map((m) => [m.id, m]));
  assert.equal(byId.meadow.difficultyMultiplier, 1.0);
  assert.equal(byId.river.difficultyMultiplier, 1.176);
  assert.equal(byId.canyon.difficultyMultiplier, 1.364);
  assert.equal(byId.frost.difficultyMultiplier, 1.5525);
  assert.equal(byId.citadel.difficultyMultiplier, 1.776);
  assert.equal(byId.citadel.finalBossTowerStrikeInterval, 4.5, 'Citadel finalboss must strike towers every 4.5s');
  for (const mId of ['meadow', 'river', 'canyon', 'frost']) {
    assert.ok(!byId[mId].finalBossTowerStrikeInterval, `${mId} must not strike towers`);
  }
  assert.equal(byId.meadow.paths.length, 1);
  assert.equal(byId.river.paths.length, 2, 'River must fork into 2 bridge branches');
  assert.equal(byId.canyon.paths.length, 2, 'Canyon must have 2 entrances around roundabout');
  assert.equal(byId.frost.paths.length, 3, 'Frost must have 3 entrances feeding central roundabout');
  assert.equal(byId.citadel.paths.length, 2, 'Citadel must have 2 entrances feeding twin figure-8 loops');
  for (const requiredKind of ['mountain', 'big_rock', 'cactus', 'tree', 'pine']) {
    assert.ok(seenPropKinds.has(requiredKind), `Maps must include '${requiredKind}' scenery props`);
  }

  assert.equal(wd.BASE_TOWER_IDS.length, 4, 'Must define 4 base tower archetypes');
  assert.equal(wd.MASTER_TOWER_IDS.length, 12, 'Must define 12 L3 master specializations');
  assert.equal(Object.keys(wd.TOWERS_CONFIG).length, 16, 'Must define 16 unique turrets total');

  // Verify range scales upward cleanly on L1 -> L2 -> L3, and Chrono Beacon has the widest range
  const chronoRange = wd.TOWERS_CONFIG.chrono_beacon.range;
  for (const baseId of wd.BASE_TOWER_IDS) {
    const l1 = wd.getEffectiveTowerStats(baseId, 1);
    const l2 = wd.getEffectiveTowerStats(baseId, 2);
    assert.ok(l1.range >= 145, `${baseId} L1 range (${l1.range}) must comfortably cover adjacent roads`);
    assert.ok(l2.range >= l1.range + 25, `${baseId} L2 range (${l2.range}) must clearly exceed L1 (${l1.range})`);
    for (const masterId of l1.branchChildren || []) {
      const l3 = wd.getEffectiveTowerStats(masterId, 3);
      assert.ok(l3.range > l2.range, `${masterId} L3 range (${l3.range}) must exceed L2 (${l2.range})`);
      if (masterId !== 'chrono_beacon') {
        assert.ok(chronoRange > l3.range, `chrono_beacon range (${chronoRange}) must exceed ${masterId} (${l3.range})`);
      }
    }
  }

  assert.equal(wd.ALL_ENEMY_TYPES.length, 10, 'Must define 10 enemy types');
  assert.equal(wd.WAVES_CONFIG.length, 20, 'Must define 20 waves');
  assert.equal(wd.WAVES_CONFIG[9].isBossWave, true, 'Wave 10 must be a boss wave');
  assert.equal(wd.WAVES_CONFIG[14].isBossWave, true, 'Wave 15 must be a boss wave');
  assert.equal(wd.WAVES_CONFIG[19].isBossWave, true, 'Wave 20 must be final boss wave');
});

test('Word Defense: Build, L1->L2->L3 branching upgrades, 70% sell, and combat systems', async () => {
  const wd = await loadGameEngineTestBundle();
  globalThis.localStorage = createMemoryStorage();

  const host = makeMockHost();
  const saveSvc = new wd.SaveService(host);
  const progSys = new wd.ProgressSystem(saveSvc);
  const wcs = new wd.WordChallengeSystem(new wd.WordService(host));
  const engine = new wd.GameEngine(wcs, progSys);

  engine.startMatch('meadow');
  engine.economySystem.addGold(engine.state, 1500);
  const startGold = engine.state.gold;

  // Build all 4 base archetypes on first 4 slots
  const slots = engine.getMapConfig().slots;
  const tArcher = engine.buildTower(slots[0].id, 'archer');
  const tCannon = engine.buildTower(slots[1].id, 'cannon');
  const tMagic = engine.buildTower(slots[2].id, 'magic');
  const tLight = engine.buildTower(slots[3].id, 'lightning');
  assert.ok(tArcher && tCannon && tMagic && tLight, 'All 4 base towers must build cleanly');

  // Upgrade Archer -> L2 -> Crossbow (L3)
  assert.equal(engine.upgradeTowerL2(tArcher.uid), true);
  assert.equal(tArcher.level, 2);
  assert.equal(engine.upgradeTowerMastery(tArcher.uid, 'crossbow'), true);
  assert.equal(tArcher.level, 3);
  assert.equal(tArcher.defId, 'crossbow');

  // Upgrade Lightning -> L2 -> Chain Storm (L3)
  assert.equal(engine.upgradeTowerL2(tLight.uid), true);
  assert.equal(engine.upgradeTowerMastery(tLight.uid, 'chain_storm'), true);

  // Upgrade Magic -> L2 -> Frost Spire (L3)
  assert.equal(engine.upgradeTowerL2(tMagic.uid), true);
  assert.equal(engine.upgradeTowerMastery(tMagic.uid, 'frost_spire'), true);

  // Spawn enemies near towers and step simulation to verify damage, slow, chain lightning & kills
  const startPt = engine.enemySystem.getStartPoint();
  for (let i = 0; i < 4; i++) {
    const e = wd.createEnemyInstance('basic', startPt.x, startPt.y, 1.0);
    e.progress = slots[0].pathProgress;
    const pos = engine.enemySystem.getPositionAtProgress(e.progress);
    e.x = pos.x;
    e.y = pos.y;
    engine.state.enemies.push(e);
  }

  for (let step = 0; step < 180; step++) {
    engine.stepSimulation(1 / 60);
  }

  assert.ok(engine.state.stats.enemiesKilled > 0, 'Towers must kill enemies during simulation');
  assert.ok(engine.state.stats.goldFromEnemies > 0, 'Killing enemies must award modest kill gold');

  // Test selling refunds 70%
  const goldBeforeSell = engine.state.gold;
  const refund = engine.sellTower(tCannon.uid);
  assert.equal(refund, Math.round(wd.TOWERS_CONFIG.cannon.cost * 0.7));
  assert.equal(engine.state.gold, goldBeforeSell + refund);
  assert.ok(startGold > 0);

  // Multi-entrance spawning distributes enemies across all 3 entrances on Frost
  engine.startMatch('frost');
  assert.equal(engine.enemySystem.getRouteCount(), 3);
  engine.waveSystem.startNextWaveEarly(engine.state, engine.economySystem, engine.bus);
  for (let step = 0; step < 300; step++) {
    engine.stepSimulation(1 / 60);
  }
  const spawnedRoutes = new Set(engine.state.enemies.map((e) => e.pathIndex));
  assert.ok(spawnedRoutes.has(0) && spawnedRoutes.has(1) && spawnedRoutes.has(2), 'Frost must spawn enemies across all 3 entrance routes');
  engine.destroy();
});

test('Word Defense: House HP = 5 defeat condition & boss baseDamage (2 and 3)', async () => {
  const wd = await loadGameEngineTestBundle();
  globalThis.localStorage = createMemoryStorage();

  const host = makeMockHost();
  const engine = new wd.GameEngine(
    new wd.WordChallengeSystem(new wd.WordService(host)),
    new wd.ProgressSystem(new wd.SaveService(host))
  );
  engine.startMatch('meadow');
  assert.equal(engine.state.baseHp, 5, 'House must start at 5 HP');

  // Leak 1 miniboss (-2 HP) -> 3 HP left
  const mb = wd.createEnemyInstance('miniboss', 0, 0, 1);
  mb.progress = 0.999;
  engine.state.enemies.push(mb);
  engine.stepSimulation(0.2);
  assert.equal(engine.state.baseHp, 3, 'MiniBoss leak must deal 2 damage');
  assert.equal(engine.state.status, 'playing');

  // Leak 1 finalboss (-3 HP) -> 0 HP -> defeat
  const fb = wd.createEnemyInstance('finalboss', 0, 0, 1);
  fb.progress = 0.999;
  engine.state.enemies.push(fb);
  engine.stepSimulation(0.2);
  assert.equal(engine.state.baseHp, 0, 'FinalBoss leak must deal 3 damage');
  assert.equal(engine.state.status, 'defeat', 'Reaching 0 HP must trigger defeat');
  engine.destroy();
});

test('Word Defense: Gold urgency pulse trigger (>= 50% path OR past furthest tower) & 3x Slow-Mo', async () => {
  const wd = await loadGameEngineTestBundle();
  globalThis.localStorage = createMemoryStorage();

  const host = makeMockHost();
  const engine = new wd.GameEngine(
    new wd.WordChallengeSystem(new wd.WordService(host)),
    new wd.ProgressSystem(new wd.SaveService(host))
  );
  engine.startMatch('meadow');

  // Build tower at slot 0 (early path ~0.18)
  const slot0 = engine.getMapConfig().slots[0];
  engine.buildTower(slot0.id, 'archer');

  const e = wd.createEnemyInstance('basic', 0, 0, 1);
  e.progress = 0.05;
  engine.state.enemies.push(e);
  engine.waveSystem.updateGoldUrgency(engine.state, engine.towerSystem, engine.bus);
  assert.equal(engine.state.goldUrgent, false, 'Early enemy behind tower should not blink Gold');

  // Enemy passes furthest built tower
  e.progress = slot0.pathProgress + 0.05;
  engine.waveSystem.updateGoldUrgency(engine.state, engine.towerSystem, engine.bus);
  assert.equal(engine.state.goldUrgent, true, 'Enemy past furthest tower must trigger Gold blink');

  // Verify 3x Slow-Mo flag
  assert.equal(wd.GAME_CONFIG.WORD_MODAL_TIME_SCALE, 1 / 3);
  engine.setWordModalOpen(true);
  assert.equal(engine.state.isWordModalOpen, true);
  assert.ok(Math.abs(engine.state.slowMoMultiplier - 1 / 3) < 0.001);
  engine.setWordModalOpen(false);
  assert.equal(engine.state.isWordModalOpen, false);
  engine.destroy();
});

test('Word Defense: Economy invariant — word rewards scale by length, streak bonuses & anti-duplicate', async () => {
  const wd = await loadGameEngineTestBundle();
  globalThis.localStorage = createMemoryStorage();

  // Enemy kill gold alone in waves 1..10 is strictly less than upgrading 4 towers to L3 (~1000+ gold)
  let totalWaveKillGold = 0;
  for (let i = 0; i < 10; i++) {
    const w = wd.WAVES_CONFIG[i];
    totalWaveKillGold += w.clearBonusGold;
    for (const grp of w.groups) {
      totalWaveKillGold += grp.count * wd.ENEMIES_CONFIG[grp.enemyType].killGold;
    }
  }
  assert.ok(totalWaveKillGold < 600, `Waves 1-10 passive gold (${totalWaveKillGold}) must be insufficient without Words`);

  // Word reward scaling by length
  const shortGold = wd.computeWordBaseGold('cat');
  const medGold = wd.computeWordBaseGold('garden');
  const longGold = wd.computeWordBaseGold('celebration');
  assert.ok(medGold > shortGold && longGold > medGold, 'Longer words must grant more gold');

  // Anti-negative spend & anti-duplicate token award
  const host = makeMockHost({
    getWords: () => [
      { id: 1, word: 'cat', translation: 'кот', category: 'Elementary' },
      { id: 2, word: 'garden', translation: 'сад', category: 'Elementary' },
      { id: 3, word: 'adventure', translation: 'приключение', category: 'Elementary' },
    ],
    getFavorites: () => ['3'],
    getUserProgress: () => ({
      '1': { mastered: true },
      '2': { mastered: true },
      '3': { mastered: true },
    }),
  });
  const engine = new wd.GameEngine(
    new wd.WordChallengeSystem(new wd.WordService(host)),
    new wd.ProgressSystem(new wd.SaveService(host))
  );
  engine.startMatch('meadow');
  assert.equal(engine.economySystem.spendGold(engine.state, 999999), false, 'Cannot spend more gold than balance');
  assert.ok(engine.state.gold >= 0);

  const batch = engine.generateWordBatch();
  assert.equal(batch.options.length, 2);
  const opt = batch.options[0];
  const goldBefore = engine.state.gold;
  const r1 = engine.submitWordAnswer(opt, `  ${opt.english.toUpperCase()}  `);
  assert.equal(r1.correct, true);
  assert.ok(r1.goldAwarded > 0);
  const goldAfter = engine.state.gold;
  assert.equal(goldAfter, goldBefore + r1.goldAwarded);

  // Re-submitting same token must award 0
  const r2 = engine.submitWordAnswer(opt, opt.english);
  assert.equal(r2.correct, false);
  assert.equal(r2.goldAwarded, 0);
  assert.equal(engine.state.gold, goldAfter);

  // Two wrong attempts on a word reveal exactly one hint (first letter), and never more
  const opt2 = batch.options[1];
  const expectedFirstLetter = opt2.english.trim().charAt(0).toLowerCase();
  const emptyTry = engine.submitWordAnswer(opt2, '   ');
  assert.equal(emptyTry.correct, false);
  assert.equal(emptyTry.hintFirstLetter, null);
  assert.equal(opt2.wrongAttempts, 0);
  assert.equal(opt2.hintRevealed, false);

  const wrong1 = engine.submitWordAnswer(opt2, 'zzzwrong1');
  assert.equal(wrong1.correct, false);
  assert.equal(wrong1.hintFirstLetter, null, '1st wrong attempt must not reveal hint yet');
  assert.equal(opt2.wrongAttempts, 1);
  assert.equal(opt2.hintRevealed, false);

  const wrong2 = engine.submitWordAnswer(opt2, 'zzzwrong2');
  assert.equal(wrong2.correct, false);
  assert.equal(wrong2.hintFirstLetter, expectedFirstLetter, '2nd wrong attempt must reveal only the first letter');
  assert.equal(opt2.wrongAttempts, 2);
  assert.equal(opt2.hintRevealed, true);

  const wrong3 = engine.submitWordAnswer(opt2, 'zzzwrong3');
  assert.equal(wrong3.correct, false);
  assert.equal(wrong3.hintFirstLetter, expectedFirstLetter, 'Subsequent wrong attempts must still show only the first letter');
  assert.equal(opt2.wrongAttempts, 3);

  const afterHintCorrect = engine.submitWordAnswer(opt2, opt2.english);
  assert.equal(afterHintCorrect.correct, true);
  assert.ok(afterHintCorrect.goldAwarded > 0);
  engine.destroy();
});

test('Word Defense: Real words_base.json + words_lang/ru.json integration, Favorites priority & beginner fallback', async () => {
  const wd = await loadGameEngineTestBundle();
  const base = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'frontend/assets/data/words_base.json'), 'utf8'));
  const ruMap = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'frontend/assets/data/words_lang/ru.json'), 'utf8'));

  const realWords = base.map((b) => {
    const entry = ruMap[b.i];
    const trans = Array.isArray(entry) ? (entry[0] || '') : (entry || '');
    return { id: b.i, word: b.w, translation: trans, transcription: b.p || '', category: b.c || '' };
  });

  // Case 1: Beginner with 0 mastered words -> soft curated Elementary fallback (<= 7 letters, no numerals/special categories)
  const beginnerHost = makeMockHost({ getWords: () => realWords });
  const beginnerPool = new wd.WordService(beginnerHost).buildAvailablePool();
  assert.equal(beginnerPool.isUsingFallback, true);
  assert.ok(beginnerPool.items.length >= 100, 'Beginner fallback must provide ample everyday Elementary words');
  assert.ok(
    beginnerPool.items.every((x) => x.category === 'Elementary' && x.length <= 7),
    'Beginner fallback must contain only simple <=7-letter Elementary words'
  );

  // Case 2: Experienced user with mastered & favorite words; special categories, numerals, prepositions, spoken English & learning-only words must be excluded
  const allowedCategories = new Set(['Elementary', 'Intermediate', 'Advanced']);
  const numeralTestWords = new Set(['zero', 'one', 'two', 'twenty', 'first', 'thousand', 'twelfth']);
  const prepositionTestWords = new Set([
    'about', 'between', 'through', 'under', 'without', 'during', 'despite', 'before', 'after', 'near',
  ]);
  const spokenTestWords = new Set(['gonna', 'wanna', 'gotta', 'kinda', 'sorta', 'yeah', 'yep', 'okay']);
  const excludedCatWords = realWords.filter((w) => !allowedCategories.has(w.category));
  const numeralEntries = realWords.filter((w) => numeralTestWords.has(String(w.word).toLowerCase()));
  const prepositionEntries = realWords.filter((w) => prepositionTestWords.has(String(w.word).toLowerCase()));
  const spokenEntries = realWords.filter((w) => spokenTestWords.has(String(w.word).toLowerCase()));
  const learningOnlyWords = realWords.filter((w) => w.category === 'Elementary' && Number(w.id) > 100 && Number(w.id) <= 130);

  const prog = {};
  for (let i = 1; i <= 40; i++) prog[String(i)] = { mastered: true };
  for (const w of excludedCatWords) prog[String(w.id)] = { mastered: true };
  for (const w of numeralEntries) prog[String(w.id)] = { mastered: true };
  for (const w of prepositionEntries) prog[String(w.id)] = { mastered: true };
  for (const w of spokenEntries) prog[String(w.id)] = { mastered: true };
  for (const w of learningOnlyWords) prog[String(w.id)] = { seenInCards: true };

  const expHost = makeMockHost({
    getWords: () => realWords,
    getFavorites: () => ['3', '7', '10', '12'],
    getUserProgress: () => prog,
  });
  const expPool = new wd.WordService(expHost).buildAvailablePool();
  assert.equal(expPool.isUsingFallback, false);
  assert.ok(expPool.items.some((x) => x.sourceTier === 'favorite_mastered'), 'Favorites must be prioritized');
  assert.ok(
    expPool.items.every((x) => x.sourceTier === 'favorite_mastered' || x.sourceTier === 'mastered'),
    'Only mastered words (never learning-only or fallback) may appear when learnedCount >= 10'
  );
  assert.ok(
    expPool.items.every((x) => allowedCategories.has(x.category)),
    'Pattern, Irregular verbs, Finance, IT, and Idioms must be excluded'
  );
  assert.ok(
    expPool.items.every((x) => !numeralTestWords.has(x.englishLower)),
    'Cardinal and ordinal numerals must be excluded'
  );
  assert.ok(
    expPool.items.every((x) => !prepositionTestWords.has(x.englishLower)) &&
      beginnerPool.items.every((x) => !prepositionTestWords.has(x.englishLower)),
    'Prepositions must be excluded from both pools'
  );
  assert.ok(
    expPool.items.every((x) => !spokenTestWords.has(x.englishLower)) &&
      beginnerPool.items.every((x) => !spokenTestWords.has(x.englishLower)),
    'Spoken English contractions/slang must be excluded from both pools'
  );
});

test('Word Defense: SaveService recovery & isolation from learning progress', async () => {
  const wd = await loadGameEngineTestBundle();
  const mem = createMemoryStorage();
  mem.setItem('progress_test_user_1', '{"1":{"mastered":true}}');
  mem.setItem('myduo_game_word_defense_test_user_1', '{BROKEN_JSON');
  globalThis.localStorage = mem;

  const host = makeMockHost();
  const saveSvc = new wd.SaveService(host);
  const recovered = saveSvc.loadLocal();
  assert.equal(recovered.schemaVersion, 1);
  assert.equal(recovered.metaCoins, 0);

  recovered.metaCoins = 120;
  recovered.mapRecords.meadow.bestWave = 14;
  saveSvc.saveLocal(recovered);

  const reloaded = saveSvc.loadLocal();
  assert.equal(reloaded.metaCoins, 120);
  assert.equal(reloaded.mapRecords.meadow.bestWave, 14);
  assert.equal(mem.getItem('progress_test_user_1'), '{"1":{"mastered":true}}', 'Must never alter learning progress');

  // Map victory awards scaling global XP (20, 30, 40, 50, 60); defeat awards 0 XP (never penalizes)
  const expectedMapXp = { meadow: 20, river: 30, canyon: 40, frost: 50, citadel: 60 };
  const progSys = new wd.ProgressSystem(saveSvc);
  const engine = new wd.GameEngine(new wd.WordChallengeSystem(new wd.WordService(host)), progSys);

  let prevBossHp = 0;
  let prevBossArmor = -1;
  for (const mapCfg of wd.MAPS_CONFIG) {
    assert.equal(mapCfg.victoryXpReward, expectedMapXp[mapCfg.id], `${mapCfg.id} must grant ${expectedMapXp[mapCfg.id]} XP`);
    engine.startMatch(mapCfg.id);
    const winStats = progSys.finalizeMatch(engine.state, true, engine.economySystem);
    const loseStats = progSys.finalizeMatch(engine.state, false, engine.economySystem);
    assert.equal(winStats.xpAwarded, expectedMapXp[mapCfg.id], `Winning ${mapCfg.id} must grant +${expectedMapXp[mapCfg.id]} XP`);
    assert.equal(loseStats.xpAwarded, 0, `Losing ${mapCfg.id} must grant 0 XP (never negative penalty)`);

    // Trigger Wave 20 and step enough (~16s) to spawn finalboss (spawns at ~14.4s)
    engine.state.wave = 20;
    engine.waveSystem.startNextWaveEarly(engine.state, engine.economySystem, engine.bus);
    for (let s = 0; s < 480; s++) {
      engine.stepSimulation(1 / 30);
    }
    const boss = engine.state.enemies.find((e) => e.typeId === 'finalboss');
    assert.ok(boss, `${mapCfg.id} wave 20 must spawn finalboss`);
    assert.ok(boss.maxHp > prevBossHp, `${mapCfg.id} finalboss HP (${boss.maxHp}) must exceed previous map (${prevBossHp})`);
    assert.ok(boss.baseArmor >= prevBossArmor, `${mapCfg.id} finalboss armor (${boss.baseArmor}) must not decrease`);
    prevBossHp = boss.maxHp;
    prevBossArmor = boss.baseArmor;
  }
  engine.destroy();
});

test('Word Defense: Critical Rule #1 — EXACTLY 36 locales in game i18n and host shards', async () => {
  const wd = await loadGameEngineTestBundle();

  assert.equal(SUPPORTED_LOCALE_CODES.length, 36);
  assert.equal(wd.ALL_36_GAME_LOCALES.length, 36);

  const en = wd.WORD_DEFENSE_I18N.en;
  const topKeys = Object.keys(en).filter((k) => typeof en[k] === 'string');
  const nestedGroups = ['maps', 'towers', 'towerAbilities', 'enemyNames', 'upgradeNames'];

  for (const loc of SUPPORTED_LOCALE_CODES) {
    assert.ok(wd.WORD_DEFENSE_I18N[loc], `Missing Word Defense i18n for locale '${loc}'`);
    const s = wd.getGameStrings(loc);

    for (const k of topKeys) {
      assert.ok(typeof s[k] === 'string' && s[k].trim().length > 0, `Missing '${k}' for '${loc}'`);
      assert.equal(s[k].includes('\ufffd'), false, `Corrupted U+FFFD in '${loc}.${k}'`);
    }
    for (const grp of nestedGroups) {
      for (const itemKey of Object.keys(en[grp])) {
        const val = s[grp]?.[itemKey];
        assert.ok(typeof val === 'string' && val.trim().length > 0, `Missing '${grp}.${itemKey}' for '${loc}'`);
        assert.equal(val.includes('\ufffd'), false, `Corrupted U+FFFD in '${loc}.${grp}.${itemKey}'`);
      }
    }

    if (loc !== 'en') {
      assert.notEqual(s.buildTower, en.buildTower, `${loc}.buildTower must be natively translated`);
      assert.notEqual(s.goldModalTitle, en.goldModalTitle, `${loc}.goldModalTitle must be natively translated`);
      assert.notEqual(s.hintFirstLetter, en.hintFirstLetter, `${loc}.hintFirstLetter must be natively translated`);
      assert.notEqual(s.backToBattle, en.backToBattle, `${loc}.backToBattle must be natively translated`);
      assert.notEqual(s.victoryTitle, en.victoryTitle, `${loc}.victoryTitle must be natively translated`);
      assert.notEqual(s.defeatTitle, en.defeatTitle, `${loc}.defeatTitle must be natively translated`);
      assert.ok(s.secretMapUnlocked.includes('{map}'), `${loc}.secretMapUnlocked must contain {map} placeholder`);
      assert.notEqual(s.secretMapUnlocked, en.secretMapUnlocked, `${loc}.secretMapUnlocked must be natively translated`);
      for (const mapKey of Object.keys(en.maps)) {
        assert.notEqual(s.maps[mapKey], en.maps[mapKey], `${loc}.maps.${mapKey} must be natively translated`);
      }
      for (const abKey of Object.keys(en.towerAbilities)) {
        assert.notEqual(s.towerAbilities[abKey], en.towerAbilities[abKey], `${loc}.towerAbilities.${abKey} must be natively translated`);
      }
      for (const upgKey of Object.keys(en.upgradeNames)) {
        assert.notEqual(s.upgradeNames[upgKey], en.upgradeNames[upgKey], `${loc}.upgradeNames.${upgKey} must be natively translated`);
      }
    }

    const shardPath = path.join(ROOT_DIR, `frontend/assets/data/i18n_lang/${loc}.json`);
    const shard = JSON.parse(fs.readFileSync(shardPath, 'utf8'));
    assert.ok(typeof shard.games === 'string' && shard.games.trim().length > 0, `Missing 'games' key in ${loc}.json`);
    assert.equal(shard.games.includes('\ufffd'), false);
  }

  const wdCss = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/styles/word-defense.css'), 'utf8');
  const wdEntry = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/index.ts'), 'utf8');
  const wdRenderer = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/rendering/PixiRenderer.ts'), 'utf8');
  const wdMenu = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/scenes/MenuScene.ts'), 'utf8');
  const wdHud = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/ui/GameHUD.ts'), 'utf8');
  assert.ok(wdCss.includes('html.wd-active-screen') && wdCss.includes('overflow: hidden !important'), 'word-defense.css must lock viewport against vertical scroll');
  assert.ok(wdCss.includes('.wd-battle') && wdCss.includes('position: fixed') && wdCss.includes('100dvh'), 'Battle viewport must be true full-screen edge-to-edge');
  assert.ok(wdCss.includes('flex-wrap: nowrap') && !wdHud.includes('next-wave') && !wdHud.includes('s.baseHp'), 'Top HUD must stay single-line without next-wave button or baseHp/enemies chips');
  assert.ok(wdHud.includes('wd-sound-fab') && wdHud.includes('toggle-sound'), 'GameHUD must render bottom-left speaker toggle button');
  assert.ok(
    wdCss.includes('.wd-sound-fab') && wdCss.includes('left: 14px') && wdCss.includes('bottom:'),
    'word-defense.css must position .wd-sound-fab at the bottom-left'
  );

  const wdMusicSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/services/MusicService.ts'), 'utf8');
  for (const mapTrack of ['meadow', 'river', 'canyon', 'frost']) {
    assert.ok(wdMusicSrc.includes(`${mapTrack}:`), `MusicService must define melody track '${mapTrack}'`);
  }
  assert.equal(wdMusicSrc.includes('celesta'), false, 'Old frost celesta instrument must be removed');
  assert.equal(wdMusicSrc.includes('chime'), false, 'Old frost chime arp must be removed');
  const { MAP_MUSIC_TRACKS, MARCHE_DES_GENDARMES_TRACK } = wd;
  assert.equal(MAP_MUSIC_TRACKS.frost.bpm, 122);
  assert.equal(MAP_MUSIC_TRACKS.frost.stepsPerBeat, 4);
  assert.equal(MAP_MUSIC_TRACKS.frost.leadInst, 'marimba');
  assert.equal(MAP_MUSIC_TRACKS.frost.arpInst, 'banjo_chop');
  assert.equal(MAP_MUSIC_TRACKS.frost.drumType, 'western');
  assert.equal(MAP_MUSIC_TRACKS.frost.delayMix, 0.5);
  assert.equal(MAP_MUSIC_TRACKS.frost.chords.length, 16);
  assert.deepEqual(MAP_MUSIC_TRACKS.frost.chords, MARCHE_DES_GENDARMES_TRACK.chords);
  assert.deepEqual(MAP_MUSIC_TRACKS.frost.lead, MARCHE_DES_GENDARMES_TRACK.lead);
  const gainMatch = wdMusicSrc.match(/BASE_MUSIC_GAIN\s*=\s*([0-9.]+)/);
  assert.ok(gainMatch && Number(gainMatch[1]) > 0 && Number(gainMatch[1]) <= 0.25, 'MusicService BASE_MUSIC_GAIN must be gentle background volume (<= 0.25)');

  const wdSceneSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/scenes/GameScene.ts'), 'utf8');
  for (const hook of ['music.playMap', 'music.setDucked', 'music.pause', 'music.resume', 'music.stop', 'onToggleSound']) {
    assert.ok(wdSceneSrc.includes(hook), `GameScene must wire ${hook}`);
  }
  for (const forbiddenDir of ['', 'frontend', 'docs', 'frontend/games', 'docs/games']) {
    assert.equal(
      fs.existsSync(path.join(ROOT_DIR, forbiddenDir, 'music-preview.html')),
      false,
      'music-preview.html must NOT be shipped inside the app repo'
    );
  }
  assert.ok(
    wdCss.includes('grid-template-columns: repeat(2, 1fr)') && wdCss.includes('grid-template-rows: repeat(2, 1fr)'),
    'Menu map grid must be a fixed 2x2 tile grid without scrolling'
  );
  assert.equal(wdMenu.includes('wd-subtabs'), false, 'MenuScene must not render Upgrades/Collection/Settings subtabs');
  assert.ok(wdMenu.includes('MAPS_CONFIG.slice(0, 4)'), 'MenuScene must render 4 map tiles');
  assert.ok(wdEntry.includes("'wd-active-screen'") || wdEntry.includes('"wd-active-screen"'), 'word-defense entry must toggle wd-active-screen on mount/unmount');
  assert.ok(wdEntry.includes("'wd-battle-active'") || wdEntry.includes('"wd-battle-active"'), 'word-defense entry must toggle wd-battle-active for full-screen battle');
  assert.ok(wdEntry.includes('setKeepScreenOn?.(true)') && wdEntry.includes('setKeepScreenOn?.(false)'), 'word-defense entry must toggle keepScreenOn on mount/unmount');
  assert.ok(wdEntry.includes('lockPortraitOrientation?.(true)') && wdEntry.includes('lockPortraitOrientation?.(false)'), 'word-defense entry must lock portrait orientation on mount and unlock on unmount');
  assert.ok(wdRenderer.includes('MAP_BLEED_X') && wdRenderer.includes('availW'), 'PixiRenderer must resize canvas to full viewport and use overscan bleed');

  const resultSceneSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/scenes/ResultScene.ts'), 'utf8');
  assert.equal(wd.WORD_DEFENSE_I18N.ru.secretMapUnlocked, 'Вы открыли секретную карту "{map}"');
  assert.ok(resultSceneSrc.includes('strings.secretMapUnlocked'), 'ResultScene must show secretMapUnlocked label for Citadel');
  assert.equal(resultSceneSrc.includes('strings.uniqueWords'), false, 'ResultScene must not display uniqueWords row');
  assert.equal(resultSceneSrc.includes('strings.bestStreak'), false, 'ResultScene must not display bestStreak row');
  assert.ok(resultSceneSrc.includes('class="wd-result-menu-btn"'), 'ResultScene Main Menu button must use wd-result-menu-btn');
  assert.equal(resultSceneSrc.includes('↻'), false, 'ResultScene Retry button must not include circular arrow icon');
  assert.equal(resultSceneSrc.includes('${strings.nextMap}:'), false, 'ResultScene next-map button must not include nextMap prefix');
  assert.equal(wdSceneSrc.includes('str.pausedTitle'), false, 'GameScene pause overlay must not render pausedTitle heading');
  assert.equal(wdSceneSrc.includes('↻'), false, 'GameScene pause Retry button must not include circular arrow icon');
  assert.ok(wdSceneSrc.includes('class="wd-result-menu-btn" data-wd-p="quit"'), 'GameScene pause Quit button must use wd-result-menu-btn');
  assert.ok(
    wdCss.includes('.wd-result-menu-btn') && wdCss.includes('padding: 14px 16px') && wdCss.includes('font-size: 16.5px'),
    'word-defense.css must size .wd-result-menu-btn identically to .wd-play-btn'
  );
  assert.ok(wdCss.includes('.wd-play-btn.wd-retry-btn'), 'word-defense.css must define flat .wd-retry-btn style');
  assert.equal(wdCss.includes('border-bottom: 4px solid'), false, 'Word Defense modal buttons must be flat without 4px 3D bottom border');
  assert.ok(
    wdCss.includes('.wd-gold-fab.is-above-tray') && wdCss.includes('--wd-tray-offset'),
    'word-defense.css must position .wd-gold-fab above open bottom tray'
  );
  assert.ok(wdSceneSrc.includes('syncGoldFabPosition'), 'GameScene must lift Gold FAB above open bottom tray');
});

test('Word Defense: Lazy loading, bundle size (< 1.5 MB gzip) & host integration gates', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'frontend/index.html'), 'utf8');
  const appLayoutJs = fs.readFileSync(path.join(ROOT_DIR, 'frontend/components/layout/AppLayout.js'), 'utf8');

  // Verify no eager static import of games or pixi in index.html
  assert.equal(/import\s+.*from\s+['"][^'"]*games\//.test(indexHtml), false, 'index.html must not statically import games/');
  assert.equal(/import\s+.*from\s+['"]pixi\.js['"]/.test(indexHtml), false, 'index.html must not statically import pixi.js');

  // Verify 4th bottom dock button & drawer tab
  assert.ok(indexHtml.includes('id = \'hub-games-fab\'') || indexHtml.includes("id = 'hub-games-fab'") || indexHtml.includes("gamesBtn.id = 'hub-games-fab'"), 'Bottom dock must include #hub-games-fab');
  assert.ok(indexHtml.includes("tabName === 'games'") && indexHtml.includes("lazyMod('./games/index.js?v="), 'index.html must lazy load games/index.js on Games tab');
  assert.ok(
    indexHtml.includes('awardGlobalXp:') && indexHtml.includes('addWeeklyXP(safeDelta') && indexHtml.includes('updateHeaderUser()'),
    'hostBridge must expose awardGlobalXp wired to addWeeklyXP & updateHeaderUser with positive guard'
  );
  assert.ok(
    indexHtml.includes('setKeepScreenOn:') && indexHtml.includes('lockPortraitOrientation:'),
    'hostBridge must expose setKeepScreenOn and lockPortraitOrientation'
  );
  const mainActivitySrc = fs.readFileSync(path.join(ROOT_DIR, 'android/app/src/main/java/com/englishbreakfast/app/MainActivity.java'), 'utf8');
  assert.ok(
    mainActivitySrc.includes('AndroidDeviceBridge') &&
      mainActivitySrc.includes('FLAG_KEEP_SCREEN_ON') &&
      mainActivitySrc.includes('SCREEN_ORIENTATION_PORTRAIT'),
    'MainActivity must expose AndroidDeviceBridge with keep-screen-on and portrait orientation lock'
  );
  const gameSceneSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/scenes/GameScene.ts'), 'utf8');
  assert.ok(
    gameSceneSrc.includes('if (victory && stats.xpAwarded > 0)') && gameSceneSrc.includes('awardGlobalXp'),
    'GameScene must award global XP only on victory'
  );
  assert.ok(appLayoutJs.includes('data-tab="games"'), 'AppLayout drawer must include data-tab="games"');
  assert.ok(appLayoutJs.includes('drawer_games_click'), 'AppLayout drawer must track drawer_games_click');

  const wdEntrySrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/index.ts'), 'utf8');
  for (const ev of ['word_defense_opened', 'word_defense_exit', 'word_defense_menu']) {
    assert.ok(/^[a-z0-9_]{1,40}$/.test(ev), `Invalid GA4 event name: ${ev}`);
    assert.ok(wdEntrySrc.includes(`'${ev}'`), `index.ts must track ${ev}`);
  }
  const requiredGameEvents = [
    'word_defense_battle',
    'word_defense_match_start',
    'word_defense_wave_cleared',
    'word_defense_boss_defeated',
    'word_defense_tower_built',
    'word_defense_tower_upgraded',
    'word_defense_word_modal_open',
    'word_defense_word_modal_close',
    'word_defense_match_end',
    'word_defense_match_quit',
    'word_defense_victory',
    'word_defense_defeat',
  ];
  for (const ev of requiredGameEvents) {
    assert.ok(/^[a-z0-9_]{1,40}$/.test(ev), `Invalid GA4 event name: ${ev}`);
    assert.ok(gameSceneSrc.includes(`'${ev}'`), `GameScene.ts must track ${ev}`);
  }

  // Verify built outputs & gzip size budget
  const entryPath = path.join(ROOT_DIR, 'frontend/games/index.js');
  const bundlePath = path.join(ROOT_DIR, 'frontend/games/dist/word-defense.bundle.js');
  assert.ok(fs.existsSync(entryPath), 'frontend/games/index.js must exist');
  assert.ok(fs.existsSync(bundlePath), 'frontend/games/dist/word-defense.bundle.js must exist');

  // Verify 4 map card artworks and OTA music-config.json exist across frontend/, docs/, and root games/assets/
  const wdMenuSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/scenes/MenuScene.ts'), 'utf8');
  assert.ok(wdMenuSrc.includes('wd-map-art'), 'MenuScene must render full-bleed .wd-map-art artwork');
  for (const mapImg of ['map-meadow.jpg', 'map-river.jpg', 'map-canyon.jpg', 'map-frost.jpg', 'music-config.json', 'frost-marche-des-gendarmes-v2.ogg']) {
    for (const baseDir of ['frontend/games/assets', 'docs/games/assets', 'games/assets']) {
      assert.ok(fs.existsSync(path.join(ROOT_DIR, baseDir, mapImg)), `Missing ${baseDir}/${mapImg}`);
    }
  }

  execSync(`node --check "${entryPath}"`, { stdio: 'pipe' });
  execSync(`node --check "${bundlePath}"`, { stdio: 'pipe' });

  const gzSize = zlib.gzipSync(fs.readFileSync(bundlePath)).length;
  assert.ok(gzSize < 1.5 * 1024 * 1024, `word-defense.bundle.js gzipped (${(gzSize / 1024).toFixed(1)} KB) must be < 1.5 MB`);

  // Verify build.cjs synced to docs/ and root games/
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'docs/games/dist/word-defense.bundle.js')), 'docs/games must be synced');
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'games/dist/word-defense.bundle.js')), 'root games/ must be synced');
});

test('Word Defense: Obsidian Citadel super-boss destroys 1 whole tower every 4.5s', async () => {
  const wd = await loadGameEngineTestBundle();
  globalThis.localStorage = createMemoryStorage();

  const host = makeMockHost();
  const progSys = new wd.ProgressSystem(new wd.SaveService(host));
  const wcs = new wd.WordChallengeSystem(new wd.WordService(host));
  const engine = new wd.GameEngine(wcs, progSys);

  engine.startMatch('citadel');
  engine.economySystem.addGold(engine.state, 3000);
  const slots = engine.getMapConfig().slots;
  const built = engine.buildTower(slots[0].id, 'archer');
  assert.ok(built, 'Tower must build on Citadel slot 0');
  assert.equal(engine.upgradeTowerL2(built.uid), true);
  assert.equal(engine.upgradeTowerMastery(built.uid, 'crossbow'), true);
  assert.equal(built.level, 3);
  assert.equal(built.defId, 'crossbow');

  const secondTower = engine.buildTower(slots[1].id, 'cannon');
  assert.ok(secondTower, 'Second tower must build on Citadel slot 1');
  assert.equal(engine.upgradeTowerL2(secondTower.uid), true);
  assert.equal(secondTower.level, 2);

  engine.state.selectedTowerUid = built.uid;

  const boss = wd.createEnemyInstance('finalboss', built.x, built.y, 1, 0);
  boss.hp = 999999;
  boss.maxHp = 999999;
  boss.baseSpeed = 0; // Keep stationary during unit test
  engine.state.enemies.push(boss);

  const strikes = [];
  engine.bus.on('boss:towerStruck', (ev) => strikes.push(ev));

  const stepSec = (totalSec) => {
    const steps = Math.round(totalSec * 10);
    for (let i = 0; i < steps; i++) engine.stepSimulation(0.1);
  };

  stepSec(4.4);
  assert.equal(strikes.length, 0, 'Must not strike before 4.5 seconds');
  assert.equal(engine.state.towers.length, 2);
  assert.equal(built.level, 3);

  stepSec(0.2);
  assert.equal(strikes.length, 1, '1st strike fires at 4.5s and destroys L3 tower completely');
  assert.equal(strikes[0].previousLevel, 3);
  assert.equal(strikes[0].newLevel, 0);
  assert.equal(strikes[0].destroyed, true);
  assert.equal(engine.state.towers.length, 1);
  assert.equal(engine.state.selectedTowerUid, null);

  stepSec(4.5);
  assert.equal(strikes.length, 2, '2nd strike fires at 9s and destroys L2 tower completely');
  assert.equal(strikes[1].previousLevel, 2);
  assert.equal(strikes[1].newLevel, 0);
  assert.equal(strikes[1].destroyed, true);
  assert.equal(engine.state.towers.length, 0);

  // Freed slot allows rebuilding
  const rebuilt = engine.buildTower(slots[0].id, 'cannon');
  assert.ok(rebuilt, 'Destroyed slot can be rebuilt');
  engine.destroy();

  // Verify frost map finalboss does NOT strike towers
  const engineFrost = new wd.GameEngine(
    new wd.WordChallengeSystem(new wd.WordService(host)),
    new wd.ProgressSystem(new wd.SaveService(host))
  );
  engineFrost.startMatch('frost');
  engineFrost.economySystem.addGold(engineFrost.state, 500);
  const frostTower = engineFrost.buildTower(engineFrost.getMapConfig().slots[0].id, 'archer');
  assert.ok(frostTower);
  const frostBoss = wd.createEnemyInstance('finalboss', frostTower.x, frostTower.y, 1, 0);
  frostBoss.hp = 999999;
  frostBoss.maxHp = 999999;
  frostBoss.baseSpeed = 0;
  engineFrost.state.enemies.push(frostBoss);
  const frostStrikes = [];
  engineFrost.bus.on('boss:towerStruck', (ev) => frostStrikes.push(ev));
  for (let i = 0; i < 150; i++) engineFrost.stepSimulation(0.1);
  assert.equal(frostStrikes.length, 0, 'Frost map finalboss must never strike towers');
  assert.equal(engineFrost.state.towers.length, 1);
  assert.equal(frostTower.level, 1);
  engineFrost.destroy();
});

test('Word Defense: organic rounded lake shorelines with Chaikin smoothing', async () => {
  const spriteSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/games/word-defense/rendering/CartoonSpriteFactory.ts'),
    'utf8'
  );
  assert.ok(
    spriteSrc.includes('smoothClosedPolygon'),
    'CartoonSpriteFactory.ts must define smoothClosedPolygon for organic rounded lake shores'
  );

  const wd = await loadGameEngineTestBundle();
  for (const mapId of ['meadow', 'frost', 'citadel']) {
    const cfg = wd.MAPS_CONFIG.find((m) => m.id === mapId);
    assert.ok(cfg && Array.isArray(cfg.waterPolygons) && cfg.waterPolygons.length > 0, `${mapId} must define waterPolygons`);
    for (const poly of cfg.waterPolygons) {
      assert.ok(Array.isArray(poly) && poly.length >= 6, `${mapId} lake polygon must have >= 6 vertices for organic shores (got ${poly?.length})`);
    }
  }
});

test('Word Defense: Meadow uses Wheels (124 BPM Marimba+Banjo) & OTA music-config.json hot-swaps map tracks without AAB rebuild', async () => {
  const wd = await loadGameEngineTestBundle();
  globalThis.localStorage = createMemoryStorage();

  // 1. Default Meadow track is Wheels (124 BPM), River track is Lotto-Zahlen (128 BPM, 16th-note 128-step grid, marimba + banjo_chop + western)
  assert.equal(wd.MAP_MUSIC_TRACKS.meadow.bpm, 124);
  assert.equal(wd.MAP_MUSIC_TRACKS.meadow.leadInst, 'marimba');
  assert.equal(wd.MAP_MUSIC_TRACKS.meadow.arpInst, 'banjo_chop');
  assert.equal(wd.MAP_MUSIC_TRACKS.meadow.drumType, 'western');
  assert.equal(wd.MAP_MUSIC_TRACKS.meadow.delayMix, 0.5, 'Map 1 (meadow) must use 50% quieter delay (delayMix: 0.5)');
  assert.deepEqual(wd.MAP_MUSIC_TRACKS.meadow.lead, wd.WHEELS_TRACK.lead);

  assert.equal(wd.MAP_MUSIC_TRACKS.river.bpm, 128);
  assert.equal(wd.MAP_MUSIC_TRACKS.river.stepsPerBeat, 4);
  assert.equal(wd.MAP_MUSIC_TRACKS.river.leadInst, 'marimba');
  assert.equal(wd.MAP_MUSIC_TRACKS.river.arpInst, 'banjo_chop');
  assert.equal(wd.MAP_MUSIC_TRACKS.river.drumType, 'western');
  assert.equal(wd.MAP_MUSIC_TRACKS.river.echo, false, 'Map 2 (river) must disable delay/echo');
  assert.equal(wd.MAP_MUSIC_TRACKS.river.chords.length, 16);
  assert.deepEqual(wd.MAP_MUSIC_TRACKS.river.lead, wd.LOTTO_ZAHLEN_TRACK.lead);
  assert.equal(wd.MAP_MUSIC_TRACKS.canyon.delayMix, 0.5, 'Map 3 (canyon) must use 50% quieter delay (delayMix: 0.5)');

  // 2. Validate shipped frontend/games/assets/music-config.json
  const rawCfgJson = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'frontend/games/assets/music-config.json'), 'utf8')
  );
  const parsedShipped = wd.parseRemoteMusicConfig(rawCfgJson);
  assert.ok(parsedShipped, 'Shipped music-config.json must parse cleanly');
  assert.equal(parsedShipped.tracks.meadow.bpm, 124);
  assert.equal(parsedShipped.tracks.meadow.leadInst, 'marimba');
  assert.equal(parsedShipped.tracks.meadow.delayMix, 0.5, 'OTA music-config meadow must set delayMix: 0.5');
  assert.ok(
    parsedShipped.tracks.meadow.audioUrl?.endsWith('/frontend/games/assets/meadow-wheels-v2.ogg'),
    'OTA music-config meadow must point to 50%-delay gapless Ogg loop for already-installed APKs'
  );
  assert.ok(
    fs.existsSync(path.join(ROOT_DIR, 'frontend/games/assets/meadow-wheels-v2.ogg')),
    'frontend/games/assets/meadow-wheels-v2.ogg must exist'
  );
  assert.equal(parsedShipped.tracks.river.bpm, 128);
  assert.equal(parsedShipped.tracks.river.stepsPerBeat, 4);
  assert.equal(parsedShipped.tracks.river.leadInst, 'marimba');
  assert.equal(parsedShipped.tracks.river.echo, false, 'OTA music-config river must disable echo');
  assert.ok(
    parsedShipped.tracks.river.audioUrl?.endsWith('/frontend/games/assets/river-lotto-zahlen-v2.ogg'),
    'OTA music-config river must point to dry gapless Ogg loop for already-installed APKs'
  );
  assert.ok(
    fs.existsSync(path.join(ROOT_DIR, 'frontend/games/assets/river-lotto-zahlen-v2.ogg')),
    'frontend/games/assets/river-lotto-zahlen-v2.ogg must exist'
  );
  assert.equal(parsedShipped.tracks.canyon.delayMix, 0.5, 'OTA music-config canyon must set delayMix: 0.5');
  for (const mapKey of ['frost', 'citadel']) {
    assert.equal(parsedShipped.tracks[mapKey].bpm, 122, `OTA music-config ${mapKey} must set bpm 122`);
    assert.equal(parsedShipped.tracks[mapKey].stepsPerBeat, 4, `OTA music-config ${mapKey} must use 16th-note grid`);
    assert.equal(parsedShipped.tracks[mapKey].leadInst, 'marimba');
    assert.equal(parsedShipped.tracks[mapKey].arpInst, 'banjo_chop');
    assert.equal(parsedShipped.tracks[mapKey].drumType, 'western');
    assert.equal(parsedShipped.tracks[mapKey].delayMix, 0.5, `OTA music-config ${mapKey} must set delayMix: 0.5`);
    assert.ok(
      parsedShipped.tracks[mapKey].audioUrl?.endsWith('/frontend/games/assets/frost-marche-des-gendarmes-v2.ogg'),
      `OTA music-config ${mapKey} must point to 50%-delay gapless Ogg loop for already-installed APKs`
    );
    assert.ok(
      fs.existsSync(path.join(ROOT_DIR, 'frontend/games/assets/frost-marche-des-gendarmes-v2.ogg')),
      'frontend/games/assets/frost-marche-des-gendarmes-v2.ogg must exist'
    );
    assert.deepEqual(parsedShipped.tracks[mapKey].lead, wd.MARCHE_DES_GENDARMES_TRACK.lead);
  }

  // 3. Verify OTA hot-swap of map presets, custom synth notes, and optional external .mp3/.ogg loop URLs
  const host = makeMockHost();
  const music = new wd.MusicService(host, true, { autoSyncRemote: false });
  assert.equal(music.getResolvedTrack('meadow').bpm, 124);
  assert.equal(music.getResolvedTrack('frost').bpm, 122);
  assert.equal(music.getResolvedTrack('citadel').bpm, 122);

  const mockRemotePayload = {
    version: 2,
    baseGain: 0.18,
    maps: {
      meadow: { preset: 'meadow_folk', bpm: 118 },
      river: { preset: 'wheels', leadInst: 'accordion', arpInst: 'oompah', drumType: 'polka' },
      canyon: { preset: 'canyon_western', audioUrl: 'custom_loop.mp3', audioVolume: 0.9 },
    },
  };
  const synced = await music.syncRemoteConfig(async () => ({
    ok: true,
    json: async () => mockRemotePayload,
  }));
  assert.equal(synced, true);
  assert.equal(music.getResolvedTrack('meadow').leadInst, 'flute');
  assert.equal(music.getResolvedTrack('meadow').bpm, 118);
  assert.equal(music.getResolvedTrack('river').leadInst, 'accordion');
  assert.equal(music.getResolvedTrack('river').bpm, 124);
  assert.ok(
    music.getResolvedTrack('canyon').audioUrl.endsWith('/frontend/games/assets/custom_loop.mp3'),
    'Relative audioUrl filename must resolve to GitHub raw assets CDN'
  );
  assert.ok(globalThis.localStorage.getItem(wd.MUSIC_CONFIG_CACHE_KEY), 'Synced OTA music config must cache in localStorage');
  music.dispose();

  // 4. New instance hydrates immediately from localStorage cache even when offline
  const offlineMusic = new wd.MusicService(host, true, { autoSyncRemote: false });
  assert.equal(offlineMusic.getResolvedTrack('meadow').bpm, 118);
  assert.equal(offlineMusic.getResolvedTrack('river').leadInst, 'accordion');
  offlineMusic.dispose();
});

test('Word Defense: +5% enemy buff, 5% weaker Freeze & Shock on Super-Boss without permalock, and orange Rewarded-Ad secret map button', async () => {
  const wd = await loadGameEngineTestBundle();
  globalThis.localStorage = createMemoryStorage();

  // 1. Regular/miniboss enemies buffed by +5%; finalboss (super-boss) nerfed by 5% again (4289 -> 4075 HP, 838 -> 796 shield)
  assert.equal(wd.ENEMIES_CONFIG.basic.hp, 61);
  assert.equal(wd.ENEMIES_CONFIG.fast.hp, 44);
  assert.equal(wd.ENEMIES_CONFIG.tank.hp, 205);
  assert.equal(wd.ENEMIES_CONFIG.swarm.hp, 27);
  assert.equal(wd.ENEMIES_CONFIG.flying.hp, 71);
  assert.equal(wd.ENEMIES_CONFIG.healer.hp, 101);
  assert.equal(wd.ENEMIES_CONFIG.shield.hp, 116);
  assert.equal(wd.ENEMIES_CONFIG.shield.shieldMax, 89);
  assert.equal(wd.ENEMIES_CONFIG.elite.hp, 305);
  assert.equal(wd.ENEMIES_CONFIG.elite.shieldMax, 74);
  assert.equal(wd.ENEMIES_CONFIG.miniboss.hp, 861);
  assert.equal(wd.ENEMIES_CONFIG.miniboss.shieldMax, 168);
  assert.equal(wd.ENEMIES_CONFIG.finalboss.hp, 4075);
  assert.equal(wd.ENEMIES_CONFIG.finalboss.shieldMax, 796);

  // 2. Super-boss CC effectiveness & anti-permalock
  assert.equal(wd.SUPER_BOSS_CC_EFFECTIVENESS, 0.95);
  assert.ok(wd.SUPER_BOSS_STUN_IMMUNITY_SEC > 0);

  const host = makeMockHost();
  const engine = new wd.GameEngine(
    new wd.WordChallengeSystem(new wd.WordService(host)),
    new wd.ProgressSystem(new wd.SaveService(host))
  );
  engine.startMatch('frost');
  engine.economySystem.addGold(engine.state, 5000);
  const slots = engine.getMapConfig().slots;

  // Build Frost Spire and verify 5% weaker slow on finalboss vs basic enemy
  const tMagic = engine.buildTower(slots[0].id, 'magic');
  assert.ok(tMagic);
  assert.equal(engine.upgradeTowerL2(tMagic.uid), true);
  assert.equal(engine.upgradeTowerMastery(tMagic.uid, 'frost_spire'), true);

  const basicEnemy = wd.createEnemyInstance('basic', tMagic.x + 10, tMagic.y, 1, 0);
  const bossEnemy = wd.createEnemyInstance('finalboss', tMagic.x + 10, tMagic.y, 1, 0);
  bossEnemy.hp = 999999;
  bossEnemy.maxHp = 999999;

  // Direct projectile hit checks via CombatSystem
  const frostDef = wd.TOWERS_CONFIG.frost_spire;
  const mockProj = {
    uid: 'p_test',
    active: true,
    sourceTowerUid: tMagic.uid,
    targetUid: basicEnemy.uid,
    x: basicEnemy.x,
    y: basicEnemy.y,
    targetX: basicEnemy.x,
    targetY: basicEnemy.y,
    speed: 380,
    damage: 10,
    attackKind: 'slow',
    splashRadius: 0,
    slowFactor: frostDef.slowFactor,
    slowDuration: frostDef.slowDuration,
    burnDps: 0,
    burnDuration: 0,
    armorShred: 0,
    armorShredDuration: 0,
    stunDuration: 0,
    color: 0xffffff,
    radius: 4,
  };
  engine.combatSystem.applyHitToEnemy(basicEnemy, 10, mockProj, engine.state, engine.economySystem, engine.bus);
  engine.combatSystem.applyHitToEnemy(bossEnemy, 10, mockProj, engine.state, engine.economySystem, engine.bus);

  const expectedBossSlowFactor = 1 - (1 - frostDef.slowFactor) * 0.95;
  assert.ok(Math.abs(basicEnemy.slowMultiplier - frostDef.slowFactor) < 1e-6);
  assert.ok(Math.abs(bossEnemy.slowMultiplier - expectedBossSlowFactor) < 1e-6, 'Super-boss slow factor must be 5% weaker');
  assert.ok(Math.abs(bossEnemy.slowTimer - frostDef.slowDuration * 0.95) < 1e-6, 'Super-boss slow duration must be 5% shorter');

  // Verify Shock Cannon stuns finalboss 5% shorter and cannot permanently stop it even with multiple cannons firing
  const shockDef = wd.TOWERS_CONFIG.shock_cannon;
  const stunBoss = wd.createEnemyInstance('finalboss', slots[1].x * 540, slots[1].y * 900, 1, 0);
  stunBoss.hp = 999999;
  stunBoss.maxHp = 999999;
  stunBoss.progress = 0.2;
  const startProg = stunBoss.progress;
  engine.state.enemies.push(stunBoss);

  const shockProj = {
    ...mockProj,
    attackKind: 'stun',
    slowFactor: 1,
    slowDuration: 0,
    stunDuration: shockDef.stunDuration,
  };

  engine.combatSystem.applyHitToEnemy(stunBoss, 10, shockProj, engine.state, engine.economySystem, engine.bus);
  assert.ok(Math.abs(stunBoss.stunTimer - shockDef.stunDuration * 0.95) < 1e-6, 'Super-boss stun must be 5% shorter');

  // Simulate repeated shock cannon hits every 0.1s for 4 seconds: boss must still advance forward
  for (let i = 0; i < 40; i++) {
    engine.combatSystem.applyHitToEnemy(stunBoss, 1, shockProj, engine.state, engine.economySystem, engine.bus);
    engine.stepSimulation(0.1);
  }
  assert.ok(stunBoss.progress > startProg, 'Super-boss must keep advancing and never be permanently stopped by shock cannons');
  engine.destroy();

  // 3. Orange secret map button & rewarded ad gating for non-PRO players
  const cssSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/styles/word-defense.css'), 'utf8');
  assert.ok(
    cssSrc.includes('.wd-secret-map-btn') && cssSrc.includes('#fb923c') && cssSrc.includes('#ea580c'),
    'word-defense.css must style .wd-secret-map-btn orange'
  );
  const resultSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/scenes/ResultScene.ts'), 'utf8');
  assert.ok(
    resultSrc.includes('needsRewardedAd') && resultSrc.includes('wd-secret-map-btn'),
    'ResultScene.ts must gate secret map button behind rewarded ad for non-PRO users'
  );
  const gameSceneSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/scenes/GameScene.ts'), 'utf8');
  assert.ok(
    gameSceneSrc.includes('showSecretMapRewardedAd') && gameSceneSrc.includes('word_defense_secret_map_ad_click'),
    'GameScene.ts must invoke showSecretMapRewardedAd for citadel when user is not PRO'
  );
  const indexHtmlSrc = fs.readFileSync(path.join(ROOT_DIR, 'frontend/index.html'), 'utf8');
  assert.ok(
    indexHtmlSrc.includes('showSecretMapRewardedAd') && indexHtmlSrc.includes('AdService.showLanguagePackRewardedAd'),
    'frontend/index.html must wire showSecretMapRewardedAd to high-eCPM AdService.showLanguagePackRewardedAd'
  );
});

test('Word Defense: Learned words randomize uniformly without favorite lock & persist no-repeat history across matches/sessions', async () => {
  const wd = await loadGameEngineTestBundle();
  const mem = createMemoryStorage();
  mem.setItem('progress_test_user_1', '{"1":{"mastered":true}}');
  globalThis.localStorage = mem;

  // 48 mastered words across short (<=5), medium (6..8), long (>=9)
  const mkWord = (idx, len) => {
    const a = String.fromCharCode(97 + Math.floor(idx / 26));
    const b = String.fromCharCode(97 + (idx % 26));
    return `w${a}${b}${'x'.repeat(Math.max(0, len - 3))}`;
  };

  const words = [];
  const prog = {};
  for (let i = 0; i < 48; i++) {
    const len = i < 16 ? 4 : i < 32 ? 7 : 10;
    const id = String(i + 1);
    words.push({
      id,
      word: mkWord(i, len),
      translation: `перевод_${id}`,
      category: 'Elementary',
    });
    prog[id] = { mastered: true };
  }
  // 6 favorites (2 short, 2 medium, 2 long) + 42 regular mastered
  const favIds = ['1', '2', '17', '18', '33', '34'];

  const host = makeMockHost({
    getWords: () => words,
    getFavorites: () => favIds,
    getUserProgress: () => prog,
  });

  let engine = new wd.GameEngine(
    new wd.WordChallengeSystem(new wd.WordService(host)),
    new wd.ProgressSystem(new wd.SaveService(host))
  );
  engine.startMatch('meadow');

  const seenIds = [];
  let lastBatchIds = new Set();

  for (let b = 0; b < 24; b++) {
    if (b === 8) {
      // Mid-cycle map restart must NOT reset recent word history
      engine.startMatch('canyon');
    }
    if (b === 16) {
      // Simulated exit & re-entry into mini-game must hydrate recent word history from localStorage
      engine.destroy();
      engine = new wd.GameEngine(
        new wd.WordChallengeSystem(new wd.WordService(host)),
        new wd.ProgressSystem(new wd.SaveService(host))
      );
      engine.startMatch('river');
    }

    const batch = engine.generateWordBatch();
    assert.equal(batch.options.length, 2, `Batch ${b + 1} must return 2 cards`);
    const ids = batch.options.map((o) => o.wordId);
    seenIds.push(...ids);
    if (b === 23) {
      lastBatchIds = new Set(ids);
    }
  }

  const uniqueSeen = new Set(seenIds);
  assert.equal(seenIds.length, 48);
  assert.equal(uniqueSeen.size, 48, 'All 48 learned words must appear once with zero duplicates across matches and sessions');

  // Batch 25 starts a new cycle and must not immediately repeat words from Batch 24
  const batch25 = engine.generateWordBatch();
  assert.equal(batch25.options.length, 2);
  for (const opt of batch25.options) {
    assert.equal(lastBatchIds.has(opt.wordId), false, 'New cycle must not repeat words from immediately preceding batch');
  }

  // Storage check: recent words persisted under user key, learning progress untouched
  assert.ok(mem.getItem(`${wd.RECENT_WORDS_STORAGE_PREFIX}test_user_1`), 'Recent words must be persisted in localStorage');
  assert.equal(mem.getItem('progress_test_user_1'), '{"1":{"mastered":true}}', 'Must never alter learning progress');
  engine.destroy();

  // Statistical check: non-favorite mastered words must NOT be blocked until all favorites are exhausted
  const bigWords = [];
  const bigProg = {};
  for (let i = 0; i < 303; i++) {
    const len = i < 101 ? 4 : i < 202 ? 7 : 10;
    const id = String(1000 + i);
    bigWords.push({
      id,
      word: mkWord(i, len),
      translation: `слово_${id}`,
      category: 'Elementary',
    });
    bigProg[id] = { mastered: true };
  }
  const bigHost = makeMockHost({
    getWords: () => bigWords,
    getFavorites: () => ['1000', '1101', '1202'], // 1 favorite per length tier vs 300 regular mastered
    getUserProgress: () => bigProg,
  });

  let nonFavCount = 0;
  for (let trial = 0; trial < 10; trial++) {
    mem.removeItem(`${wd.RECENT_WORDS_STORAGE_PREFIX}test_user_1`);
    const trialEngine = new wd.GameEngine(
      new wd.WordChallengeSystem(new wd.WordService(bigHost)),
      new wd.ProgressSystem(new wd.SaveService(bigHost))
    );
    trialEngine.startMatch('meadow');
    const b1 = trialEngine.generateWordBatch();
    for (const opt of b1.options) {
      if (opt.sourceTier === 'mastered') nonFavCount++;
    }
    trialEngine.destroy();
  }
  assert.ok(nonFavCount > 0, 'Regular mastered words must appear immediately without being blocked behind favorites');
});

test('Word Defense: 2-card grid layout and multi-locale syllable hyphenation (36 locales)', async () => {
  const wd = await loadGameEngineTestBundle();
  const SHY = wd.SOFT_HYPHEN;
  assert.equal(SHY, '\u00AD');

  // 1. CSS & WordChallengePanel wiring guards
  const cssSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/styles/word-defense.css'), 'utf8');
  const panelSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/ui/WordChallengePanel.ts'), 'utf8');
  assert.ok(cssSrc.includes('grid-template-columns: repeat(2, minmax(0, 1fr))'), 'Word cards must use 2-column minmax(0, 1fr) grid');
  assert.ok(cssSrc.includes('hyphens: manual'), '.wd-word-prompt must use hyphens: manual');
  assert.equal(cssSrc.includes('overflow-wrap: anywhere'), false, '.wd-word-prompt must not break words arbitrarily with overflow-wrap: anywhere');
  assert.ok(panelSrc.includes('wd-word-cards-2'), 'WordChallengePanel must render .wd-word-cards-2');
  assert.ok(panelSrc.includes('hyphenateTextForLocale'), 'WordChallengePanel must apply hyphenateTextForLocale');
  assert.ok(panelSrc.includes('lang="'), 'WordChallengePanel must set lang attribute on word prompts');

  // 2. Cyrillic syllabification (ru, uk, bg, kk)
  assert.equal(wd.hyphenateTextForLocale('расслабляться', 'ru'), `рас${SHY}слаб${SHY}лять${SHY}ся`);
  assert.equal(wd.hyphenateTextForLocale('большой', 'ru'), `боль${SHY}шой`);
  assert.equal(wd.hyphenateTextForLocale('семья', 'ru'), 'семья', 'Short words / orphan suffixes must not hyphenate');
  assert.equal(wd.hyphenateTextForLocale('расслабляться, отдыхать', 'ru'), `рас${SHY}слаб${SHY}лять${SHY}ся, от${SHY}ды${SHY}хать`);
  assert.equal(wd.hyphenateTextForLocale('відповідальність', 'uk'), wd.hyphenateTextForLocale('відповідальність', 'uk'));
  assert.ok(wd.hyphenateTextForLocale('відповідальність', 'uk').includes(SHY), 'Ukrainian long word must hyphenate');
  assert.ok(wd.hyphenateTextForLocale('отговорност', 'bg').includes(SHY), 'Bulgarian long word must hyphenate');
  assert.equal(wd.hyphenateTextForLocale('жауапкершілік', 'kk'), `жа${SHY}уап${SHY}кер${SHY}ші${SHY}лік`);

  // 3. Latin & Greek syllabification
  for (const [word, loc] of [
    ['Verantwortung', 'de'],
    ['comfortable', 'en'],
    ['sorumluluk', 'tr'],
    ['mahdollisuus', 'fi'],
    ['υπευθυνότητα', 'el'],
  ]) {
    const out = wd.hyphenateTextForLocale(word, loc);
    assert.ok(out.includes(SHY), `${loc} word '${word}' should receive soft hyphens`);
    const parts = out.split(SHY);
    for (const part of parts) {
      assert.ok(part.length >= 2, `${loc} word '${word}' produced 1-char fragment '${part}' in '${out}'`);
    }
  }
  assert.equal(wd.hyphenateTextForLocale('comfortable', 'en').endsWith(`${SHY}le`), false, 'EN must not leave orphan 2-char silent-e suffix');

  // 4. Non-hyphenated locales must return text strictly untouched (0 soft hyphens)
  for (const loc of ['ar', 'fa', 'ur', 'hi', 'bn', 'th', 'zh', 'ja', 'ko', 'vi']) {
    assert.equal(wd.isLocaleHyphenated(loc), false, `${loc} must be marked non-hyphenated`);
    const sample = 'responsibility відповідальність расслабляться';
    assert.equal(wd.hyphenateTextForLocale(sample, loc), sample, `${loc} must not insert soft hyphens`);
  }

  // 5. All 36 supported locales: no errors, no U+FFFD, no 1-char hyphen fragments
  assert.equal(SUPPORTED_LOCALE_CODES.length, 36);
  const sampleWords = ['responsibility', 'расслабляться', 'відповідальність', 'Verantwortung', 'mahdollisuus', 'sorumluluk', 'υπευθυνότητα', 'жауапкершілік'];
  for (const loc of SUPPORTED_LOCALE_CODES) {
    for (const w of sampleWords) {
      const res = wd.hyphenateTextForLocale(w, loc);
      assert.equal(res.includes('\ufffd'), false, `Corrupted U+FFFD for ${loc}: ${w}`);
      if (wd.isLocaleHyphenated(loc)) {
        const parts = res.split(SHY);
        for (const p of parts) {
          assert.ok(p.length >= 2, `1-char hyphen fragment '${p}' for ${loc} on '${w}'`);
        }
      } else {
        assert.equal(res, w, `Non-hyphenated locale ${loc} must not alter '${w}'`);
      }
    }
  }
});

test('Word Defense: build and upgrade trays reactively update affordability in-place as gold changes', () => {
  const shopSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/ui/TowerShop.ts'), 'utf8');
  const upgradeSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/ui/TowerUpgradePanel.ts'), 'utf8');
  const sceneSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/scenes/GameScene.ts'), 'utf8');

  // 1. TowerShop updates disabled state & price color in place without rebuilding innerHTML
  assert.ok(shopSrc.includes('isVisible(): boolean'), 'TowerShop must expose isVisible()');
  assert.ok(shopSrc.includes('updateAffordability(gold: number): void'), 'TowerShop must expose updateAffordability()');
  assert.ok(shopSrc.includes('class="wd-tower-cost"'), 'TowerShop must tag cost span with .wd-tower-cost');
  const shopUpdateSlice = shopSrc.slice(shopSrc.indexOf('updateAffordability('), shopSrc.indexOf('hide(): void'));
  assert.equal(shopUpdateSlice.includes('innerHTML'), false, 'TowerShop.updateAffordability must mutate DOM in-place without innerHTML');

  // 2. TowerUpgradePanel guards disabled L2 clicks and updates L2/Mastery buttons in place
  assert.ok(upgradeSrc.includes('isVisible(): boolean'), 'TowerUpgradePanel must expose isVisible()');
  assert.ok(upgradeSrc.includes('updateAffordability(gold: number): void'), 'TowerUpgradePanel must expose updateAffordability()');
  assert.ok(upgradeSrc.includes('data-wd-cost='), 'TowerUpgradePanel must store upgrade cost in data-wd-cost');
  assert.ok(upgradeSrc.includes('class="wd-tower-cost"'), 'TowerUpgradePanel must tag cost spans with .wd-tower-cost');
  assert.ok(upgradeSrc.includes("!l2Btn.hasAttribute('disabled')"), 'TowerUpgradePanel must ignore clicks on disabled L2 upgrade button');
  const upgUpdateSlice = upgradeSrc.slice(upgradeSrc.indexOf('updateAffordability('), upgradeSrc.indexOf('hide(): void'));
  assert.equal(upgUpdateSlice.includes('innerHTML'), false, 'TowerUpgradePanel.updateAffordability must mutate DOM in-place without innerHTML');

  // 3. GameScene wires syncOpenTrayAffordability into refreshHud, enemy:killed, and wave:cleared
  assert.ok(sceneSrc.includes('private syncOpenTrayAffordability(): void'), 'GameScene must define syncOpenTrayAffordability()');
  const refreshHudSlice = sceneSrc.slice(sceneSrc.indexOf('private refreshHud()'), sceneSrc.indexOf('private toggleSound()'));
  assert.ok(refreshHudSlice.includes('this.syncOpenTrayAffordability()'), 'refreshHud must call syncOpenTrayAffordability()');
  const killedSlice = sceneSrc.slice(sceneSrc.indexOf("bus.on('enemy:killed'"), sceneSrc.indexOf("bus.on('wave:cleared'"));
  assert.ok(killedSlice.includes('this.syncOpenTrayAffordability()'), 'enemy:killed must call syncOpenTrayAffordability()');
  const waveClearedSlice = sceneSrc.slice(sceneSrc.indexOf("bus.on('wave:cleared'"), sceneSrc.indexOf("bus.on('hud:goldUrgencyChanged'"));
  assert.ok(waveClearedSlice.includes('this.syncOpenTrayAffordability()'), 'wave:cleared must call syncOpenTrayAffordability()');
});

test('Word Defense: arcane_beam emits valid ramping beam width and PixiRenderer draws continuous live beams', async () => {
  const wd = await loadGameEngineTestBundle();
  const host = makeMockHost({
    getWords: () => [
      { id: 1, word: 'apple', translation: 'яблоко', category: 'Elementary' },
      { id: 2, word: 'book', translation: 'книга', category: 'Elementary' },
    ],
  });
  const engine = new wd.GameEngine(
    new wd.WordChallengeSystem(new wd.WordService(host)),
    new wd.ProgressSystem(new wd.SaveService(host))
  );
  engine.startMatch('meadow');
  const map = engine.getMapConfig();
  engine.economySystem.addGold(engine.state, 9999);

  const tower = engine.buildTower(map.slots[0].id, 'magic');
  assert.ok(tower, 'Must build magic tower');
  assert.ok(engine.upgradeTowerL2(tower.uid), 'Must upgrade magic tower to L2');
  assert.ok(engine.upgradeTowerMastery(tower.uid, 'arcane_beam'), 'Must evolve to arcane_beam');

  const enemy = wd.createEnemyInstance('tank', map.paths[0], 1, 0);
  enemy.hp = 50000;
  enemy.maxHp = 50000;
  enemy.x = tower.x + 40;
  enemy.y = tower.y;
  engine.state.enemies.push(enemy);
  tower.targetUid = enemy.uid;

  const beamEvents = [];
  engine.bus.on('combat:beam', (ev) => beamEvents.push(ev));

  for (let i = 0; i < 6; i++) {
    tower.cooldown = 0;
    tower.targetUid = enemy.uid;
    engine.combatSystem.update(0.05, engine.state, engine.economySystem, engine.bus);
  }

  assert.ok(beamEvents.length >= 4, `Expected >= 4 combat:beam events, got ${beamEvents.length}`);
  const first = beamEvents[0];
  const last = beamEvents[beamEvents.length - 1];
  assert.ok(Number.isFinite(first.width) && first.width > 0, 'combat:beam must emit positive numeric width');
  assert.ok(Number.isFinite(first.thickness) && first.thickness > 0, 'combat:beam must keep numeric thickness');
  assert.equal(first.y1, tower.y - 44, 'arcane_beam must originate from the crystal spire orb (y - 44)');
  assert.ok(last.width > first.width, `beam width must ramp up on sustained lock (first=${first.width}, last=${last.width})`);
  assert.ok(last.rampRatio > first.rampRatio, 'beam rampRatio must increase on sustained lock');

  const rendererSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/rendering/PixiRenderer.ts'), 'utf8');
  const effectsSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/rendering/EffectsLayer.ts'), 'utf8');
  const sceneSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/games/word-defense/scenes/GameScene.ts'), 'utf8');
  assert.ok(rendererSrc.includes('liveBeams'), 'PixiRenderer must collect continuous liveBeams for arcane_beam towers');
  assert.ok(rendererSrc.includes('this.effects.update(') && rendererSrc.includes('liveBeams'), 'PixiRenderer must pass liveBeams to EffectsLayer.update');
  assert.ok(rendererSrc.includes("bus.on('combat:beam', ({ x1, y1, x2, y2, color, width, thickness })"), 'PixiRenderer must accept both width and thickness safely');
  assert.ok(effectsSrc.includes('LiveBeamDescriptor'), 'EffectsLayer must export LiveBeamDescriptor');
  assert.ok(sceneSrc.includes("bus.on('combat:beam'"), 'GameScene must play SFX on combat:beam');
});
