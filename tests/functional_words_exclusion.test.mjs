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
  clear: () => storage.clear()
};

import {
  isIrregularVerbWord,
  isPatternWord,
  isExcludedFromConveyor,
  FUNCTIONAL_GRAMMAR_WORDS,
  getQueueForCards,
  prepareTrainingBatch
} from '../frontend/services/api.js';

test('Functional words exclusion: all 19 functional words are excluded by helper', () => {
  const targetWords = [
    'the', 'it', 'this', 'that', 'these', 'those', 'its',
    'in', 'at', 'into', 'on', 'upon', 'of', 'from', 'for', 'with', 'by', 'than', 'as'
  ];

  targetWords.forEach(w => {
    assert.strictEqual(
      FUNCTIONAL_GRAMMAR_WORDS.has(w),
      true,
      `Expected ${w} to be in FUNCTIONAL_GRAMMAR_WORDS`
    );
    assert.strictEqual(
      isExcludedFromConveyor({ word: w }),
      true,
      `Expected ${w} to be excluded by isExcludedFromConveyor`
    );
    assert.strictEqual(
      isExcludedFromConveyor({ word: `  ${w.toUpperCase()}  ` }),
      true,
      `Expected uppercase/whitespace trimmed ${w} to be excluded`
    );
  });

  // Regular vocabulary words must NOT be excluded
  assert.strictEqual(isExcludedFromConveyor({ word: 'apple' }), false);
  assert.strictEqual(isExcludedFromConveyor({ word: 'table' }), false);
  assert.strictEqual(isExcludedFromConveyor({ word: 'wait for' }), false);
});

test('Functional words exclusion: getQueueForCards excludes functional words even if in list', () => {
  const testWords = [
    { id: 3859, word: 'the', category: 'Advanced' },
    { id: 3788, word: 'in', category: 'Advanced' },
    { id: 100, word: 'bread', category: 'Elementary' },
    { id: 101, word: 'water', category: 'Elementary' }
  ];

  const queue = getQueueForCards(testWords, {}, []);
  const ids = queue.map(w => w.id);

  assert.strictEqual(ids.includes(3859), false, 'the must NOT be in Cards queue');
  assert.strictEqual(ids.includes(3788), false, 'in must NOT be in Cards queue');
  assert.strictEqual(ids.includes(100), true, 'bread must be in Cards queue');
  assert.strictEqual(ids.includes(101), true, 'water must be in Cards queue');
});

test('Functional words exclusion: prepareTrainingBatch never injects functional words', () => {
  const testWords = [
    { id: 1396, word: 'it', category: 'Advanced' },
    { id: 3909, word: 'this', category: 'Advanced' },
    { id: 4005, word: 'on', category: 'Advanced' },
    { id: 200, word: 'morning', category: 'Elementary' },
    { id: 201, word: 'evening', category: 'Elementary' }
  ];

  const batch = prepareTrainingBatch(testWords, {}, []);
  const wordsInBatch = batch.map(w => w.word);

  assert.strictEqual(wordsInBatch.includes('it'), false);
  assert.strictEqual(wordsInBatch.includes('this'), false);
  assert.strictEqual(wordsInBatch.includes('on'), false);
  assert.strictEqual(wordsInBatch.includes('morning'), true);
  assert.strictEqual(wordsInBatch.includes('evening'), true);
});

test('Conveyor batch composition: 5 new words + 3 oldest favorites + 2 oldest mastered = 10 words', () => {
  const categoryWords = [
    // 8 unstarted new words
    { id: 1, word: 'new1', category: 'Elementary', zipf: 7.0 },
    { id: 2, word: 'new2', category: 'Elementary', zipf: 6.9 },
    { id: 3, word: 'new3', category: 'Elementary', zipf: 6.8 },
    { id: 4, word: 'new4', category: 'Elementary', zipf: 6.7 },
    { id: 5, word: 'new5', category: 'Elementary', zipf: 6.6 },
    { id: 6, word: 'new6', category: 'Elementary', zipf: 6.5 },
    { id: 7, word: 'new7', category: 'Elementary', zipf: 6.4 },
    { id: 8, word: 'new8', category: 'Elementary', zipf: 6.3 },
    // 5 favorite words
    { id: 101, word: 'fav1', category: 'Elementary', zipf: 5.0 },
    { id: 102, word: 'fav2', category: 'Elementary', zipf: 5.0 },
    { id: 103, word: 'fav3', category: 'Elementary', zipf: 5.0 },
    { id: 104, word: 'fav4', category: 'Elementary', zipf: 5.0 },
    { id: 105, word: 'fav5', category: 'Elementary', zipf: 5.0 },
    // 5 mastered words
    { id: 201, word: 'mast1', category: 'Elementary', zipf: 4.0 },
    { id: 202, word: 'mast2', category: 'Elementary', zipf: 4.0 },
    { id: 203, word: 'mast3', category: 'Elementary', zipf: 4.0 },
    { id: 204, word: 'mast4', category: 'Elementary', zipf: 4.0 },
    { id: 205, word: 'mast5', category: 'Elementary', zipf: 4.0 },
  ];

  const progress = {
    101: { lastReviewedAt: 500 },
    102: { lastReviewedAt: 100 }, // oldest fav #1
    103: { lastReviewedAt: 300 }, // oldest fav #3
    104: { lastReviewedAt: 200 }, // oldest fav #2
    105: { lastReviewedAt: 400 },
    201: { mastered: true, lastReviewedAt: 900 },
    202: { mastered: true, lastReviewedAt: 150 }, // oldest mastered #1
    203: { mastered: true, lastReviewedAt: 250 }, // oldest mastered #2
    204: { mastered: true, lastReviewedAt: 350 }, // oldest mastered #3 (used if favs < 3)
    205: { mastered: true, lastReviewedAt: 450 },
  };
  const favorites = ['101', '102', '103', '104', '105'];

  // 1. Standard case: 5 new + 3 oldest favs + 2 oldest mastered = 10
  const batch = prepareTrainingBatch(categoryWords, progress, favorites);
  assert.strictEqual(batch.length, 10, 'Batch should have exactly 10 words');
  assert.deepStrictEqual(
    batch.map(w => w.id),
    [1, 2, 3, 4, 5, 102, 104, 103, 202, 203],
    'Batch should contain top 5 new words, 3 oldest favorites, and 2 oldest mastered words'
  );

  // 2. Fallback when only 1 favorite exists: 5 new + 1 fav + 4 oldest mastered = 10
  const batchOneFav = prepareTrainingBatch(categoryWords, progress, ['102']);
  assert.strictEqual(batchOneFav.length, 10, 'Batch with 1 fav should still fill up to 10 words using mastered');
  assert.deepStrictEqual(
    batchOneFav.map(w => w.id),
    [1, 2, 3, 4, 5, 102, 202, 203, 204, 205]
  );

  // 3. Cards intake queue finishes after 5 words are picked in round
  const cardsProgress = {
    1: { roundCardsDone: true },
    2: { roundCardsDone: true },
    3: { roundCardsDone: true },
    4: { roundCardsDone: true },
    5: { roundCardsDone: true },
  };
  const remainingCardsQueue = getQueueForCards(categoryWords, cardsProgress, favorites);
  assert.strictEqual(remainingCardsQueue.length, 0, 'Cards queue should close once 5 new words are picked');
});

test('Irregular verbs exclusion: never enter regular conveyor queues, Quiz distractors, Pairs padding, or regular category progression', () => {
  const irrGo = { id: 1952, word: 'go went gone', category: 'Irregular verbs', zipf: 7.0 };
  const irrFreeze = { id: 741, word: 'freeze froze frozen', category: 'Irregular verbs', zipf: 5.5 };
  const regWord1 = { id: 100, word: 'bread', category: 'Elementary', zipf: 6.0 };
  const regWord2 = { id: 101, word: 'water', category: 'Elementary', zipf: 6.1 };

  assert.strictEqual(isIrregularVerbWord(irrGo), true);
  assert.strictEqual(isIrregularVerbWord(irrFreeze), true);
  assert.strictEqual(isIrregularVerbWord(regWord1), false);

  assert.strictEqual(isExcludedFromConveyor(irrGo), true, 'go went gone must be excluded from regular conveyor');
  assert.strictEqual(isExcludedFromConveyor(irrFreeze), true, 'freeze froze frozen must be excluded from regular conveyor');
  assert.strictEqual(isExcludedFromConveyor(regWord1), false);

  const mixedWords = [irrGo, irrFreeze, regWord1, regWord2];
  const progress = {
    1952: { mastered: true, lastReviewedAt: 100 },
    741: { mastered: false, lastReviewedAt: 50 },
  };
  const favorites = ['741', '1952'];

  const cardsQ = getQueueForCards(mixedWords, {}, favorites);
  assert.deepStrictEqual(cardsQ.map((w) => w.id), [101, 100], 'getQueueForCards must exclude irregular verbs');

  const batch = prepareTrainingBatch(mixedWords, progress, favorites);
  assert.strictEqual(batch.some((w) => w.id === 1952 || w.id === 741), false, 'prepareTrainingBatch must never include irregular verbs even when favorited or mastered');
  assert.deepStrictEqual(batch.map((w) => w.id), [101, 100]);

  const trainingCardSrc = fs.readFileSync(path.resolve('frontend/components/training/TrainingCard.js'), 'utf8');
  assert.ok(
    trainingCardSrc.includes('isIrregularVerbWord') &&
    trainingCardSrc.includes('!isIrregularPractice && isIrregularVerbWord(w)') &&
    trainingCardSrc.includes('isIrregularPairs'),
    'TrainingCard must isolate irregular verbs in Quiz distractors and Pairs padding'
  );

  const indexHtmlSrc = fs.readFileSync(path.resolve('frontend/index.html'), 'utf8');
  assert.ok(
    indexHtmlSrc.includes("const CANONICAL_CATEGORY_ORDER = ['Elementary', 'Intermediate', 'Advanced']") &&
    indexHtmlSrc.includes("openCollectionCardsHandler('irregular_verbs_packs')") &&
    indexHtmlSrc.includes('allWords.filter((w) => !isIrregularVerbWord(w) &&'),
    'index.html must exclude irregular verbs from regular category sequence and redirect irregular category selection to irregular_verbs_packs'
  );

  const levelMatrixSrc = fs.readFileSync(path.resolve('frontend/components/favorites/levelMatrixData.js'), 'utf8');
  assert.ok(
    levelMatrixSrc.includes("otherCat.includes('irregular') || otherCat.includes('pattern')"),
    'levelMatrixData.js buildVocabQuestion must skip irregular verbs and patterns when sampling distractors'
  );
});

test('Pattern isolation: excluded from regular/mixed conveyor rounds, Quiz distractors, Pairs padding & auto progression, while explicit Pattern course works', () => {
  const pat1 = { id: 1, word: 'interested in', category: 'Pattern', zipf: 6.5 };
  const pat2 = { id: 2, word: 'good at', category: 'Pattern', zipf: 6.4 };
  const reg1 = { id: 100, word: 'bread', category: 'Elementary', zipf: 6.0 };
  const reg2 = { id: 101, word: 'water', category: 'Elementary', zipf: 6.1 };

  assert.strictEqual(isPatternWord(pat1), true);
  assert.strictEqual(isPatternWord(pat2), true);
  assert.strictEqual(isPatternWord(reg1), false);

  const mixed = [pat1, pat2, reg1, reg2];
  const progress = {
    1: { mastered: true, lastReviewedAt: 100 },
    2: { mastered: false, lastReviewedAt: 50 },
  };
  const favorites = ['1', '2'];

  const cardsMixed = getQueueForCards(mixed, {}, favorites);
  assert.deepStrictEqual(cardsMixed.map((w) => w.id), [101, 100], 'Mixed getQueueForCards must exclude Pattern entries');

  const batchMixed = prepareTrainingBatch(mixed, progress, favorites);
  assert.strictEqual(batchMixed.some((w) => w.id === 1 || w.id === 2), false, 'Mixed prepareTrainingBatch must never include Pattern entries');
  assert.deepStrictEqual(batchMixed.map((w) => w.id), [101, 100]);

  const purePatternPool = [pat1, pat2];
  const cardsPat = getQueueForCards(purePatternPool, {}, []);
  assert.deepStrictEqual(cardsPat.map((w) => w.id), [1, 2], 'Pure Pattern course must still queue Pattern entries in Cards');
  const batchPat = prepareTrainingBatch(purePatternPool, {}, []);
  assert.deepStrictEqual(batchPat.map((w) => w.id), [1, 2], 'Pure Pattern course must still train Pattern entries');

  const trainingCardSrc = fs.readFileSync(path.resolve('frontend/components/training/TrainingCard.js'), 'utf8');
  assert.ok(
    trainingCardSrc.includes('isPatternWord') &&
    trainingCardSrc.includes('!isPatternPractice && isPatternWord(w)') &&
    trainingCardSrc.includes('isPatternPairs'),
    'TrainingCard must isolate Pattern entries in Quiz distractors and Pairs padding'
  );
});
