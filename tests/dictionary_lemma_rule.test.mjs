import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Mock localStorage for Node test runner before importing api.js
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
  clear: () => storage.clear(),
};

import { SUPPORTED_LOCALE_CODES } from '../frontend/config/locales.js';
import {
  LEMMA_GUARD_I18N,
  validateDictionaryLemma,
  resolveCanonicalNewsLemma,
  formatLemmaRejectMessage,
} from '../frontend/services/lemmaGuard.js';
import { applyRemoteVocabularyUpdates } from '../frontend/services/api.js';

const REMOVED_INFLECTED_WORDS = [
  'shoes',
  'socks',
  'boots',
  'gloves',
  'apologies',
  'expenses',
  'groceries',
  'verbs',
  'equals',
  'breathed',
  'befell',
  'eggs',
  'vehicles',
];

test('Dictionary canonical lemma audit: frontend and docs words.json contain 0 disallowed inflections', () => {
  const frontendWords = JSON.parse(fs.readFileSync(path.resolve('frontend/assets/data/words.json'), 'utf8'));
  const docsWords = JSON.parse(fs.readFileSync(path.resolve('docs/assets/data/words.json'), 'utf8'));

  assert.equal(frontendWords.length, 7554, 'frontend words.json should have exactly 7554 entries after cleanup');
  assert.equal(docsWords.length, frontendWords.length, 'docs words.json must stay synced with frontend words.json');

  for (const label of ['frontend', 'docs']) {
    const list = label === 'frontend' ? frontendWords : docsWords;
    const wordSet = new Set(list.map((w) => String(w.word || '').toLowerCase().trim()));

    for (const removed of REMOVED_INFLECTED_WORDS) {
      assert.equal(wordSet.has(removed), false, `${label} words.json must not contain "${removed}"`);
    }

    for (const entry of list) {
      const res = validateDictionaryLemma(entry.word, {
        category: entry.category,
        translation: entry.translation,
        knownWordsSet: wordSet,
      });
      assert.equal(
        res.valid,
        true,
        `${label} words.json entry #${entry.id} ("${entry.word}") failed canonical lemma check: ${res.reason} (suggested: ${res.suggestedBase})`
      );
    }
  }
});

test('validateDictionaryLemma rejects regular plurals, 3rd-person singular verbs, and standalone past verbs while keeping allowed exceptions', () => {
  const dictWords = new Set([
    'shoe', 'sock', 'boot', 'glove', 'verb', 'apology', 'expense', 'grocery',
    'experience', 'device', 'command', 'advisor', 'book', 'cat',
    'ensure', 'equal', 'empower', 'highlight', 'encourage', 'go', 'make', 'do', 'have',
    'breathe', 'befall befell befallen', 'take', 'speak', 'write', 'cause', 'announce', 'swap',
    'man', 'men', 'woman', 'child', 'foot', 'tooth', 'mouse', 'person', 'people',
    'jeans', 'scissors', 'trousers', 'pants', 'clothes', 'news', 'stairs', 'species', 'series',
    'tired', 'experienced', 'acquainted', 'rose', 'saw', 'left',
  ]);

  const disallowed = [
    'shoes', 'socks', 'boots', 'gloves', 'verbs', 'apologies', 'expenses', 'groceries',
    'experiences', 'devices', 'commands', 'advisors', 'books', 'cats',
    'ensures', 'equals', 'empowers', 'highlights', 'encourages', 'goes', 'makes', 'does', 'has',
    'breathed', 'befell', 'went', 'took', 'spoke', 'wrote', 'caused', 'announced', 'swapped',
  ];

  for (const w of disallowed) {
    const res = validateDictionaryLemma(w, { knownWordsSet: dictWords });
    assert.equal(res.valid, false, `Expected "${w}" to be rejected by validateDictionaryLemma`);
    assert.ok(res.suggestedBase, `Expected "${w}" rejection to suggest canonical base form`);
  }

  const allowed = [
    { word: 'men', category: 'Elementary' },
    { word: 'women', category: 'Elementary' },
    { word: 'children', category: 'Elementary' },
    { word: 'feet', category: 'Elementary' },
    { word: 'teeth', category: 'Elementary' },
    { word: 'mice', category: 'Elementary' },
    { word: 'people', category: 'Elementary' },
    { word: 'criteria', category: 'Intermediate' },
    { word: 'data', category: 'Elementary' },
    { word: 'media', category: 'Intermediate' },
    { word: 'jeans', category: 'Elementary' },
    { word: 'scissors', category: 'Elementary' },
    { word: 'trousers', category: 'Elementary' },
    { word: 'pants', category: 'Elementary' },
    { word: 'clothes', category: 'Elementary' },
    { word: 'news', category: 'Elementary' },
    { word: 'stairs', category: 'Elementary' },
    { word: 'species', category: 'Elementary' },
    { word: 'series', category: 'Intermediate' },
    { word: 'ensure', category: 'Intermediate' },
    { word: 'breathe', category: 'Elementary' },
    { word: 'empower', category: 'Intermediate' },
    { word: 'go', category: 'Elementary' },
    { word: 'make', category: 'Elementary' },
    { word: 'go went gone', category: 'Irregular verbs' },
    { word: 'befall befell befallen', category: 'Irregular verbs' },
    { word: 'be was/were been', category: 'Irregular verbs' },
    { word: 'tired', category: 'Elementary' },
    { word: 'experienced', category: 'Elementary' },
    { word: 'acquainted', category: 'Intermediate' },
    { word: 'rose', category: 'Elementary' },
    { word: 'saw', category: 'Elementary' },
    { word: 'left', category: 'Elementary' },
    { word: 'time flies', category: 'Pattern' },
    { word: 'go bananas', category: 'Pattern' },
  ];

  for (const item of allowed) {
    const res = validateDictionaryLemma(item.word, {
      category: item.category,
      knownWordsSet: dictWords,
    });
    assert.equal(res.valid, true, `Expected "${item.word}" [${item.category}] to be allowed`);
  }
});

test('LEMMA_GUARD_I18N covers EXACTLY 36 supported locales with zero U+FFFD characters', () => {
  assert.equal(SUPPORTED_LOCALE_CODES.length, 36);
  const keys = Object.keys(LEMMA_GUARD_I18N);
  assert.equal(keys.length, 36, 'LEMMA_GUARD_I18N must cover exactly 36 locales');

  for (const code of SUPPORTED_LOCALE_CODES) {
    const entry = LEMMA_GUARD_I18N[code];
    assert.ok(entry && typeof entry.withBase === 'string' && entry.withBase.includes('{base}') && entry.withBase.includes('{word}'), `Missing withBase template for ${code}`);
    assert.ok(typeof entry.generic === 'string' && entry.generic.trim().length > 5, `Missing generic message for ${code}`);
    assert.equal(entry.withBase.includes('\ufffd'), false, `U+FFFD found in ${code}.withBase`);
    assert.equal(entry.generic.includes('\ufffd'), false, `U+FFFD found in ${code}.generic`);
    const formatted = formatLemmaRejectMessage(code, 'ensures', 'ensure');
    assert.ok(formatted.includes('ensure') && formatted.includes('ensures'), `Formatted message for ${code} must include both word and base`);
  }
});

test('applyRemoteVocabularyUpdates removes entries marked removed: true and ignores absent tombstones', () => {
  const wordsList = [
    { id: 1889, word: 'experience', translation: 'опыт' },
    { id: 6875, word: 'shoes', translation: 'туфли, обувь' },
    { id: 'custom_123', word: 'experiences', translation: 'опыт' },
    { id: 'custom_456', word: 'ensures', translation: 'обеспечивает' },
  ];

  const remoteUpdates = {
    '6875': { id: 6875, word: 'shoes', excludeFromTraining: true, removed: true },
    rm_experiences: { word: 'experiences', excludeFromTraining: true, removed: true },
    rm_ensures: { word: 'ensures', excludeFromTraining: true, removed: true },
    rm_nonexistent: { word: 'devices', excludeFromTraining: true, removed: true },
  };

  const changed = applyRemoteVocabularyUpdates(wordsList, remoteUpdates, 'ru');
  assert.equal(changed, true);
  assert.deepStrictEqual(
    wordsList.map((w) => w.word),
    ['experience'],
    'Only canonical "experience" should remain after applying OTA removals'
  );
});

test('DailyNews lemma normalization maps inflected news tokens to canonical base lemmas', () => {
  const dictSet = new Set(['experience', 'ensure', 'device', 'command', 'advisor', 'explore']);
  assert.equal(resolveCanonicalNewsLemma('experiences', dictSet), 'experience');
  assert.equal(resolveCanonicalNewsLemma('ensures', dictSet), 'ensure');
  assert.equal(resolveCanonicalNewsLemma('empowers', dictSet), 'empower');
  assert.equal(resolveCanonicalNewsLemma('devices', dictSet), 'device');
  assert.equal(resolveCanonicalNewsLemma('advisors', dictSet), 'advisor');
  assert.equal(resolveCanonicalNewsLemma('explored', dictSet), 'explore');
});

test('Permanent canonical lemma rule is documented in AGENTS.md, GEMINI.md, and enforced in backend/src/api/words.js (when present locally)', () => {
  const agents = fs.readFileSync(path.resolve('AGENTS.md'), 'utf8');
  const gemini = fs.readFileSync(path.resolve('GEMINI.md'), 'utf8');
  const dailyNewsView = fs.readFileSync(path.resolve('frontend/components/favorites/DailyNewsView.js'), 'utf8');

  assert.ok(agents.includes('CRITICAL RULE #3: DICTIONARY CANONICAL FORM (LEMMA) STANDARD'));
  assert.ok(gemini.includes('CRITICAL RULE #3: DICTIONARY CANONICAL FORM (LEMMA) STANDARD'));
  assert.ok(dailyNewsView.includes('resolveCanonicalNewsLemma'));

  // backend/ is private and gitignored, so only assert backend source when present in the workspace
  const backendWordsPath = path.resolve('backend/src/api/words.js');
  if (fs.existsSync(backendWordsPath)) {
    const backendWords = fs.readFileSync(backendWordsPath, 'utf8');
    assert.ok(backendWords.includes('validateBackendDictionaryLemma_'));
    assert.ok(backendWords.includes('Step 5. Canonical Dictionary Form (Lemma) Check:'));
  }
});
