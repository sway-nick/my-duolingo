import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();

test('Wave 4 Hygiene & A11y: mapping.txt untracked, dead legacy files removed, site.webmanifest internationalized, CSS focus-visible', () => {
  const trackedMapping = execSync('git ls-files "*mapping.txt"', { encoding: 'utf8', cwd: ROOT }).trim();
  assert.equal(trackedMapping, '', 'mapping.txt must not be tracked in git');

  for (const dead of [
    'frontend/app.js',
    'frontend/main.js',
    'frontend/components/Header.js',
    'frontend/components/LessonSummary.js',
    'frontend/components/SettingsModal.js',
    'frontend/components/SkillPath.js',
    'frontend/components/VocabularyView.js',
    'frontend/components/wordList.js',
  ]) {
    assert.equal(fs.existsSync(path.join(ROOT, dead)), false, `Dead legacy file must be removed: ${dead}`);
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'frontend/site.webmanifest'), 'utf8'));
  assert.equal(manifest.name, 'English Breakfast', 'site.webmanifest name must be universal');
  assert.equal(manifest.lang, 'en', 'site.webmanifest lang must be en');

  const css = fs.readFileSync(path.join(ROOT, 'frontend/assets/css/main.css'), 'utf8');
  assert.ok(css.includes(':focus-visible'), 'main.css must define keyboard :focus-visible styles');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'main.css must respect prefers-reduced-motion');
});

test('Built-in thematic collections (body_parts, food, spoken, etc.) award XP while personal favorites stay 0 XP', async () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(String(k), String(v)); },
    removeItem: (k) => { store.delete(String(k)); },
    clear: () => store.clear(),
    key: (i) => Array.from(store.keys())[i] || null,
    get length() { return store.size; },
  };
  globalThis.window = { dispatchEvent: () => true, addEventListener: () => {} };

  const { saveProgress, getUserWeeklyXP } = await import('../frontend/services/api.js');
  const { getEffectiveUserId } = await import('../frontend/services/authService.js');
  const uid = getEffectiveUserId();
  const startXp = getUserWeeklyXP(uid);

  // Quiz (+1), Pairs (+5), Test (+3) in built-in collection (e.g. body_parts)
  await saveProgress('bp_word_1', true, 'quiz', { isFavPractice: true, isBuiltInCollectionPractice: true });
  assert.equal(getUserWeeklyXP(uid), startXp + 1, 'Built-in collection Quiz must award +1 XP');

  await saveProgress('bp_word_1', true, 'pairs', { isFavPractice: true, isBuiltInCollectionPractice: true, roundComplete: true });
  assert.equal(getUserWeeklyXP(uid), startXp + 6, 'Built-in collection Pairs roundComplete must award +5 XP');

  await saveProgress('bp_word_1', true, 'input', { isFavPractice: true, isBuiltInCollectionPractice: true });
  assert.equal(getUserWeeklyXP(uid), startXp + 9, 'Built-in collection Test (input) must award +3 XP');

  // Personal favorites (isFavPractice without isBuiltInCollectionPractice) must NOT change XP
  await saveProgress('fav_word_1', true, 'input', { isFavPractice: true });
  assert.equal(getUserWeeklyXP(uid), startXp + 9, 'Personal favorites must remain 0 XP');

  // Verify index.html & TrainingCard wire isBuiltInCollectionPractice
  const indexHtml = fs.readFileSync(path.join(ROOT, 'frontend/index.html'), 'utf8');
  assert.ok(indexHtml.includes("activePracticeColId !== 'my_favorites'"), 'index.html must enable XP for all non-personal built-in collections');
  assert.ok(indexHtml.includes("!activePracticeColId.startsWith('col_')"), 'index.html must exclude custom col_* lists from XP');
});

test('Japanese fairy tale (m=0) and rating prompt stay hidden until >= 3 study days AND >= 50 mastered words', async () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(String(k), String(v)); },
    removeItem: (k) => { store.delete(String(k)); },
    clear: () => store.clear(),
    key: (i) => Array.from(store.keys())[i] || null,
    get length() { return store.size; },
  };
  globalThis.window = { dispatchEvent: () => true, addEventListener: () => {} };

  const { getUserStudyDaysCount } = await import('../frontend/services/api.js');
  const { getEffectiveUserId } = await import('../frontend/services/authService.js');
  const uid = getEffectiveUserId();

  assert.equal(getUserStudyDaysCount(uid), 0, 'New user starts with 0 study days');
  store.set(`study_dates_${uid}`, JSON.stringify(['2026-12-25', '2026-12-26']));
  assert.equal(getUserStudyDaysCount(uid), 2, '2 stored study dates must return 2');
  store.set(`progress_${uid}`, JSON.stringify({
    w1: { mastered: true, masteredAt: new Date('2026-12-27T10:00:00Z').getTime() },
  }));
  assert.equal(getUserStudyDaysCount(uid), 3, 'Additional distinct date from word progress must bring study days to 3');

  const storiesSrc = fs.readFileSync(path.join(ROOT, 'frontend/components/favorites/StoriesView.js'), 'utf8');
  assert.ok(storiesSrc.includes('studyDays >= 3 && masteredWords >= 50'), 'StoriesView must gate Japanese fairy tale behind >= 3 study days and >= 50 mastered words');

  const milestoneSrc = fs.readFileSync(path.join(ROOT, 'frontend/components/modals/MilestoneStoryModal.js'), 'utf8');
  assert.ok(milestoneSrc.includes('currentMilestone >= 50 && getUserStudyDaysCount() >= 3'), 'MilestoneStoryModal must require >= 3 study days for review prompt');
});


