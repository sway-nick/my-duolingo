import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('Wave 2 GAS Backend & Sheets Script hardening (when private local files exist)', () => {
  const backendSpreadsheetPath = path.join(ROOT, 'backend/src/services/spreadsheet.js');
  if (fs.existsSync(backendSpreadsheetPath)) {
    const spreadsheet = readText('backend/src/services/spreadsheet.js');
    assert.ok(spreadsheet.includes('function sanitizeSheetCell('), 'spreadsheet.js must sanitize formula-injection cells');

    const postRouter = readText('backend/src/postRouter.js');
    assert.ok(!postRouter.includes('Available routes:'), 'postRouter must not enumerate routes on 404');

    const router = readText('backend/src/router.js');
    assert.ok(router.includes('isAuthorizedBackendAdmin_'), 'admin maintenance routes must verify admin authorization');
    assert.ok(!/login:\s*\{\s*get:/m.test(router), 'login must not accept GET requests');
    assert.ok(!/register:\s*\{\s*get:/m.test(router), 'register must not accept GET requests');

    const transcribe = readText('backend/src/api/transcribe.js');
    assert.ok(!transcribe.includes('keysPreview'), 'transcribePingPost must not leak Gemini key previews');
    assert.ok(transcribe.includes('audioBase64.length > 3000000'), 'transcribePost must enforce audio size limit');
    assert.ok(!transcribe.includes('Attempts: \' + errorsLog'), 'transcribePost must not return raw upstream Gemini errors');

    const wordsApi = readText('backend/src/api/words.js');
    assert.ok(wordsApi.includes('verifyFirebaseIdToken_(idToken)'), 'wordsScanImagePost must verify Firebase ID token');
    assert.ok(wordsApi.includes('imageBase64.length > 6000000'), 'wordsScanImagePost must bound imageBase64 size');
    assert.ok(wordsApi.includes('wordsList.length > 100'), 'wordsBatchAddPost must bound batch size');

    const firestoreSync = readText('backend/src/services/firestoreSync.js');
    assert.ok(!/FS_ADMIN_PASS\s*=\s*['"][^'"]{4,}['"]/.test(firestoreSync), 'firestoreSync.js must not hardcode admin password');
    assert.ok(firestoreSync.includes("getProperty('FS_ADMIN_PASS')"), 'firestoreSync.js must read FS_ADMIN_PASS from ScriptProperties');
  }

  const sheetsScriptPath = path.join(ROOT, 'GOOGLE_SHEETS_SCRIPT.js');
  if (fs.existsSync(sheetsScriptPath)) {
    const sheetsScript = readText('GOOGLE_SHEETS_SCRIPT.js');
    assert.ok(!/ADMIN_PASS\s*:\s*['"][^'"]{4,}['"]/.test(sheetsScript), 'GOOGLE_SHEETS_SCRIPT.js must not hardcode admin password');
    assert.ok(!sheetsScript.includes('"ga"') && !sheetsScript.includes('"mt"'), 'GOOGLE_SHEETS_SCRIPT.js must not contain removed ga/mt locales');
    assert.ok(sheetsScript.includes('"kk"'), 'GOOGLE_SHEETS_SCRIPT.js must include Kazakh (kk) locale');
  }
});

test('Wave 2 OTA hardening: HTTPS allowlist in videoService and lemmaGuard in remote dictionary updates', async () => {
  const apiSrc = readText('frontend/services/api.js');
  assert.ok(
    apiSrc.includes('validateDictionaryLemma(cleanWord'),
    'applyRemoteVocabularyUpdates must enforce Critical Rule #3 via validateDictionaryLemma',
  );

  const { applyRemoteVocabularyUpdates } = await import('../frontend/services/api.js');
  const words = [
    { id: 1, word: 'cat', translation: 'кот', category: 'Elementary' },
    { id: 2, word: 'ensure', translation: 'обеспечивать', category: 'Intermediate' },
  ];
  applyRemoteVocabularyUpdates(words, {
    bad_plural: { id: 9001, word: 'cats', translation: 'коты', category: 'Elementary' },
    bad_3ps: { id: 9002, word: 'ensures', translation: 'обеспечивает', category: 'Intermediate' },
    good_word: { id: 9003, word: 'horizon', translation: 'горизонт', category: 'Intermediate' },
  }, 'ru');

  assert.equal(words.some((w) => w.word === 'cats'), false, 'OTA update must reject regular plural "cats"');
  assert.equal(words.some((w) => w.word === 'ensures'), false, 'OTA update must reject 3rd-person singular "ensures"');
  assert.equal(words.some((w) => w.word === 'horizon'), true, 'OTA update must accept valid lemma "horizon"');
});

test('Wave 2 Firestore rules & GitHub Actions workflow hardening', () => {
  const rules = readText('firestore.rules');
  assert.ok(rules.includes('isAllowedStoryPollId(pollId)'), 'firestore.rules must allowlist story_polls IDs');
  assert.ok(rules.includes('totalXp <= 250000'), 'firestore.rules must cap all-time create totalXp');
  assert.ok(rules.includes('isValidUserProfileCreate'), 'firestore.rules must validate /users/{userId} creates');
  assert.ok(rules.includes('isValidSharedVocabularyUpdate'), 'firestore.rules must validate /shared/vocabulary_updates');

  const qg = readText('.github/workflows/quality_gates.yml');
  assert.ok(qg.includes('permissions:'), 'quality_gates.yml must declare explicit permissions');
  assert.ok(qg.includes('npm run typecheck:games'), 'quality_gates.yml must run typecheck:games');
  assert.ok(!qg.includes('npm ci || npm install'), 'quality_gates.yml must not mask lockfile drift with || npm install');
  assert.ok(qg.includes('timeout-minutes:'), 'quality_gates.yml must set timeout-minutes');

  for (const wf of ['generate_daily_news.yml', 'sync_audio.yml', 'sync_ga4_stats.yml']) {
    const content = readText(`.github/workflows/${wf}`);
    assert.ok(content.includes('permissions:'), `${wf} must declare explicit permissions`);
    assert.ok(content.includes('concurrency:'), `${wf} must declare concurrency`);
    assert.ok(content.includes('timeout-minutes:'), `${wf} must declare timeout-minutes`);
  }
});
