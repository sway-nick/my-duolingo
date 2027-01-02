import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

if (typeof global.window === 'undefined') {
  global.window = {
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  };
}
if (typeof global.localStorage === 'undefined') {
  global.localStorage = {
    _store: {
      myduo_interface_lang: 'ru',
      myduo_lang_manual: 'true',
    },
    getItem(k) {
      return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null;
    },
    setItem(k, v) {
      this._store[k] = String(v);
    },
    removeItem(k) {
      delete this._store[k];
    },
    clear() {
      this._store = { myduo_interface_lang: 'ru', myduo_lang_manual: 'true' };
    },
  };
}
if (typeof global.CustomEvent === 'undefined') {
  global.CustomEvent = class {
    constructor(name, opts) {
      this.name = name;
      this.detail = opts ? opts.detail : null;
    }
  };
}

const wordsData = JSON.parse(fs.readFileSync(path.resolve('frontend/assets/data/words.json'), 'utf8'));

function assertAll36Locales(obj, label, SUPPORTED_LOCALE_CODES) {
  assert.ok(obj && typeof obj === 'object', `${label} must be an object`);
  for (const loc of SUPPORTED_LOCALE_CODES) {
    const val = obj[loc];
    assert.equal(typeof val, 'string', `${label} missing locale "${loc}"`);
    assert.ok(val.trim().length > 0, `${label} empty for locale "${loc}"`);
    assert.equal(val.includes('\uFFFD'), false, `${label} has U+FFFD for "${loc}"`);
  }
}

test('Item 1: Prepositions data covers 9 groups (175 items) across all 36 locales', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  const { PREPOSITIONS_META_I18N, PREPOSITIONS_GROUPS } = await import('../frontend/components/favorites/prepositionsData.js');

  assert.equal(SUPPORTED_LOCALE_CODES.length, 36);
  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    const meta = PREPOSITIONS_META_I18N[loc];
    assert.ok(meta && meta.tileTitle && meta.hubTitle, `PREPOSITIONS_META_I18N missing "${loc}"`);
  }

  assert.equal(PREPOSITIONS_GROUPS.length, 9);
  const expectedCounts = {
    time: 27,
    place: 32,
    direction: 24,
    cause: 15,
    manner: 14,
    topic: 15,
    concession: 10,
    exception: 16,
    measure: 15,
  };
  let total = 0;
  for (const grp of PREPOSITIONS_GROUPS) {
    assert.equal(grp.items.length, expectedCounts[grp.id], `Group ${grp.id} item count`);
    total += grp.items.length;
    assertAll36Locales(grp.title, `prep group ${grp.id} title`, SUPPORTED_LOCALE_CODES);
    assertAll36Locales(grp.desc, `prep group ${grp.id} desc`, SUPPORTED_LOCALE_CODES);
    for (const it of grp.items) {
      assert.ok(it.word && it.example, `prep item "${it.word}" must have word & example`);
      assertAll36Locales(it.tr, `prep "${grp.id}:${it.word}"`, SUPPORTED_LOCALE_CODES);
    }
  }
  const placeGroup = PREPOSITIONS_GROUPS.find((g) => g.id === 'place');
  const proximityWords = ['next to', 'beside', 'by', 'near', 'close to'];
  const ruProximitySet = new Set();
  for (const w of proximityWords) {
    const it = placeGroup.items.find((x) => x.word === w);
    assert.ok(it && it.note, `place preposition "${w}" must include localized nuance note`);
    assertAll36Locales(it.note, `prep note "place:${w}"`, SUPPORTED_LOCALE_CODES);
    ruProximitySet.add(it.tr.ru);
  }
  assert.equal(ruProximitySet.size, proximityWords.length, 'Russian translations for proximity prepositions must all be distinct');
  const amongPlace = placeGroup.items.find((x) => x.word === 'among');
  const amidPlace = placeGroup.items.find((x) => x.word === 'amid');
  assert.ok(amongPlace && amongPlace.note, 'place preposition "among" must include localized note');
  assert.ok(amidPlace && amidPlace.note, 'place preposition "amid" must include localized note');
  assertAll36Locales(amongPlace.note, 'prep note "place:among"', SUPPORTED_LOCALE_CODES);
  assertAll36Locales(amidPlace.note, 'prep note "place:amid"', SUPPORTED_LOCALE_CODES);
  assert.equal(amongPlace.note.ru, 'С исчисляемыми предметами или людьми во множественном числе.');
  assert.equal(amidPlace.note.ru, 'С неисчисляемыми существительными, абстрактными понятиями и событиями.');
  const againstPlace = placeGroup.items.find((x) => x.word === 'against');
  assert.ok(againstPlace, 'place preposition "against" must exist');
  assert.equal(againstPlace.tr.ru, 'вплотную к (прислонясь)');
  const oppositePlace = placeGroup.items.find((x) => x.word === 'opposite');
  const acrossFromPlace = placeGroup.items.find((x) => x.word === 'across from');
  assert.ok(oppositePlace && oppositePlace.note, 'place preposition "opposite" must include localized note');
  assert.ok(acrossFromPlace && acrossFromPlace.note, 'place preposition "across from" must include localized note');
  assertAll36Locales(oppositePlace.note, 'prep note "place:opposite"', SUPPORTED_LOCALE_CODES);
  assertAll36Locales(acrossFromPlace.note, 'prep note "place:across from"', SUPPORTED_LOCALE_CODES);
  const throughoutPlace = placeGroup.items.find((x) => x.word === 'throughout');
  assert.ok(throughoutPlace && throughoutPlace.note, 'place preposition "throughout" must include localized note');
  assertAll36Locales(throughoutPlace.note, 'prep note "place:throughout"', SUPPORTED_LOCALE_CODES);
  const { syncRemotePrepositionsOta } = await import('../frontend/components/favorites/prepositionsData.js');
  const otaJson = JSON.parse(fs.readFileSync(path.resolve('frontend/assets/data/prepositions_ota.json'), 'utf8'));
  assertAll36Locales(otaJson.translations['place|against'], 'OTA tr "place|against"', SUPPORTED_LOCALE_CODES);
  assertAll36Locales(otaJson.notes['place|among'], 'OTA note "place|among"', SUPPORTED_LOCALE_CODES);
  assertAll36Locales(otaJson.notes['place|amid'], 'OTA note "place|amid"', SUPPORTED_LOCALE_CODES);
  assertAll36Locales(otaJson.notes['place|opposite'], 'OTA note "place|opposite"', SUPPORTED_LOCALE_CODES);
  assertAll36Locales(otaJson.notes['place|across from'], 'OTA note "place|across from"', SUPPORTED_LOCALE_CODES);
  assertAll36Locales(otaJson.notes['place|throughout'], 'OTA note "place|throughout"', SUPPORTED_LOCALE_CODES);
  await syncRemotePrepositionsOta(async () => ({ ok: true, json: async () => otaJson }), true);
  assert.equal(total, 168);
});

test('Item 2: Pronouns matrix (8x5) and 7 groups (59 items) cover all 36 locales', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  const { PRONOUNS_META_I18N, PRONOUNS_MATRIX, PRONOUNS_GROUPS } = await import('../frontend/components/favorites/pronounsData.js');

  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    assert.ok(PRONOUNS_META_I18N[loc]?.tileTitle && PRONOUNS_META_I18N[loc]?.matrixTitle, `PRONOUNS_META_I18N missing "${loc}"`);
  }

  assert.equal(PRONOUNS_MATRIX.rows.length, 8);
  for (const col of ['person', 'subject', 'object', 'possessiveDep', 'possessiveAbs', 'reflexive']) {
    assertAll36Locales(PRONOUNS_MATRIX.headers[col], `pronoun header ${col}`, SUPPORTED_LOCALE_CODES);
  }
  for (const row of PRONOUNS_MATRIX.rows) {
    assertAll36Locales(row.personLabel, `pronoun row ${row.id} label`, SUPPORTED_LOCALE_CODES);
    for (const formKey of ['subject', 'object', 'possessiveDep', 'possessiveAbs', 'reflexive']) {
      assert.ok(row[formKey]?.word, `row ${row.id} ${formKey} word missing`);
      assertAll36Locales(row[formKey].tr, `row ${row.id} ${formKey}`, SUPPORTED_LOCALE_CODES);
    }
  }

  assert.equal(PRONOUNS_GROUPS.length, 7);
  const expectedCounts = {
    demonstrative: 6,
    interrogative: 5,
    relative: 8,
    indefinite: 22,
    negative: 6,
    universal: 9,
    reciprocal: 2,
  };
  let total = 0;
  for (const grp of PRONOUNS_GROUPS) {
    assert.equal(grp.items.length, expectedCounts[grp.id], `Pronoun group ${grp.id} count`);
    total += grp.items.length;
    assertAll36Locales(grp.title, `pronoun group ${grp.id} title`, SUPPORTED_LOCALE_CODES);
    assertAll36Locales(grp.desc, `pronoun group ${grp.id} desc`, SUPPORTED_LOCALE_CODES);
    for (const it of grp.items) {
      assertAll36Locales(it.tr, `pronoun "${grp.id}:${it.word}"`, SUPPORTED_LOCALE_CODES);
    }
  }
  assert.equal(total, 58);
});

test('Items 3 & 4: Conjunctions (FANBOYS, Correlative, Subordinating) & Conjunctive Adverbs cover all 36 locales', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  const { CONJUNCTIONS_META_I18N, CONJUNCTIONS_SECTIONS } = await import('../frontend/components/favorites/conjunctionsData.js');

  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    const m = CONJUNCTIONS_META_I18N[loc];
    assert.ok(m?.tileTitle && m?.punctuationTitle && m?.punctuationRule, `CONJUNCTIONS_META_I18N missing "${loc}"`);
    assert.ok(Array.isArray(m.punctuationExamples) && m.punctuationExamples.length >= 2);
  }

  assert.equal(CONJUNCTIONS_SECTIONS.length, 4);
  const byId = Object.fromEntries(CONJUNCTIONS_SECTIONS.map((s) => [s.id, s]));
  assert.equal(byId.coordinating.items.length, 7);
  assert.equal(byId.correlative.items.length, 13);
  assert.equal(byId.subordinating.groups.length, 9);
  assert.equal(byId.conjunctive_adverbs.groups.length, 8);

  const subNominal = byId.subordinating.groups.find((g) => g.id === 'sub_nominal');
  assert.ok(subNominal && subNominal.items.length === 3, 'Nominal content conjunctions (that, whether, if) present');

  for (const sec of CONJUNCTIONS_SECTIONS) {
    assertAll36Locales(sec.title, `conj section ${sec.id} title`, SUPPORTED_LOCALE_CODES);
    assertAll36Locales(sec.desc, `conj section ${sec.id} desc`, SUPPORTED_LOCALE_CODES);
    const items = sec.items || sec.groups.flatMap((g) => {
      assertAll36Locales(g.title, `conj subgroup ${g.id} title`, SUPPORTED_LOCALE_CODES);
      assertAll36Locales(g.desc, `conj subgroup ${g.id} desc`, SUPPORTED_LOCALE_CODES);
      return g.items;
    });
    for (const it of items) {
      assertAll36Locales(it.tr, `conj "${sec.id}:${it.word}"`, SUPPORTED_LOCALE_CODES);
    }
  }
});

test('Item 6: Word Order Tiles cover rules 9, 52, 60, 72 across all 36 locales', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  const { WORD_ORDER_TILES_UI_I18N, WORD_ORDER_TILES_BY_RULE_ID } = await import('../frontend/components/favorites/wordOrderTilesData.js');

  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    const ui = WORD_ORDER_TILES_UI_I18N[loc];
    assert.ok(ui?.heading && ui?.instruction && ui?.checkBtn && ui?.resetBtn, `WORD_ORDER_TILES_UI_I18N missing "${loc}"`);
  }

  for (const ruleId of [9, 52, 60, 72]) {
    const exList = WORD_ORDER_TILES_BY_RULE_ID[ruleId];
    assert.ok(Array.isArray(exList) && exList.length >= 4, `Rule ${ruleId} must have >= 4 tile exercises`);
    for (const ex of exList) {
      assert.ok(Array.isArray(ex.answerTokens) && ex.answerTokens.length >= 3);
      assert.equal(ex.tiles.length, ex.answerTokens.length);
      assert.deepEqual([...ex.tiles].sort(), [...ex.answerTokens].sort(), `${ex.id} tiles must match answerTokens multiset`);
      assert.notDeepEqual(ex.tiles, ex.answerTokens, `${ex.id} tiles must be shuffled, not already solved`);
      assertAll36Locales(ex.tr, `tile ${ex.id} tr`, SUPPORTED_LOCALE_CODES);
    }
  }
});

test('Items 7, 8, 9, 10: Tense Matrix color coding, V2/V3 links, aux verbs guide & been to', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  const { TENSE_CONSTRUCTIONS_I18N } = await import('../frontend/components/favorites/grammarUiTranslations.js');
  const { TENSE_CONSTRUCTIONS } = await import('../frontend/components/favorites/tenseConstructionsData.js');
  const { getTenseAuxGuide, getPresentPerfectBeenToNote, getContinuousStativeNote } = await import('../frontend/components/favorites/tenseAuxGuideData.js');
  const { formatColorCodedFormulaHtml } = await import('../frontend/components/favorites/TenseConstructionsView.js');
  const {
    PASSIVE_MATRIX_I18N,
    PASSIVE_MATRIX_CELLS,
    PASSIVE_EXTRAS,
  } = await import('../frontend/components/favorites/passiveMatrixData.js');
  const { MICRO_RULES } = await import('../frontend/components/favorites/microRulesData.js');

  assert.equal(TENSE_CONSTRUCTIONS_I18N.ru.auxLabel, 'Вспомогательные глаголы');
  assert.equal(TENSE_CONSTRUCTIONS_I18N.en.auxLabel, 'Auxiliary verbs');

  const ruleIdsSet = new Set(MICRO_RULES.map((r) => r.id));
  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    const pm = PASSIVE_MATRIX_I18N[loc];
    for (const k of [
      'activeVoiceBtn', 'passiveVoiceBtn', 'passiveHint', 'notUsedBadge', 'notUsedSub',
      'extrasHeading', 'modalsTitle', 'basicsTitle', 'causativeTitle', 'openRuleTag',
    ]) {
      assert.ok(typeof pm?.[k] === 'string' && pm[k].trim().length > 0, `PASSIVE_MATRIX_I18N.${loc}.${k} missing`);
      assert.equal(pm[k].includes('\uFFFD'), false);
    }
    const note = getPresentPerfectBeenToNote(loc);
    assert.ok(note?.title && note?.wrongSentence && note?.rightSentence && Array.isArray(note.bullets) && note.bullets.length >= 3, `beenTo note missing for "${loc}"`);
    const stativeNote = getContinuousStativeNote(loc);
    assert.ok(stativeNote?.title && stativeNote?.wrongSentence && stativeNote?.rightSentence && stativeNote?.summary, `stativeNote missing for "${loc}"`);
    for (const tc of TENSE_CONSTRUCTIONS) {
      const guide = getTenseAuxGuide(tc.id, loc);
      assert.ok(typeof guide === 'string' && guide.trim().length > 0, `auxGuide missing for ${tc.id} / ${loc}`);
      assert.equal(guide.includes('\uFFFD'), false);
    }
  }

  const passiveEntries = Object.entries(PASSIVE_MATRIX_CELLS);
  assert.equal(passiveEntries.length, 12, 'PASSIVE_MATRIX_CELLS has 12 cells');
  const activePassiveCells = passiveEntries.filter(([, c]) => !c.notUsed);
  const unusedPassiveCells = passiveEntries.filter(([, c]) => c.notUsed);
  assert.equal(activePassiveCells.length, 8, 'Passive matrix has 8 active cells');
  assert.equal(unusedPassiveCells.length, 4, 'Passive matrix marks 4 unused cells');
  for (const [, cell] of activePassiveCells) {
    assert.ok(cell.pos.includes('V3') && cell.neg.includes('V3') && cell.ques.includes('V3'), `${cell.id} must include V3`);
    assert.ok(ruleIdsSet.has(cell.ruleId), `${cell.id} ruleId must exist in MICRO_RULES`);
  }
  assert.equal(PASSIVE_EXTRAS.length, 3);
  for (const ex of PASSIVE_EXTRAS) {
    assert.ok(ruleIdsSet.has(ex.ruleId), `${ex.id} ruleId must exist in MICRO_RULES`);
  }
  const passiveBeingHtml = formatColorCodedFormulaHtml('S + am / is / are + being + V3');
  assert.ok(passiveBeingHtml.includes('tc-tok-cont') && passiveBeingHtml.includes('being') && !passiveBeingHtml.includes('tc-tok-cont">be</span>ing'), 'highlights being as single token');
  assert.ok(passiveBeingHtml.includes('data-open-irregular="V3"'), 'Passive V3 renders clickable badge');

  const pp = TENSE_CONSTRUCTIONS.find((t) => t.id === 'present_perfect');
  assert.ok(pp.quiz.some((q) => /been\s+___\s+london/i.test(q.blanked) && q.answer === 'to'), 'present_perfect quiz tests been to');

  const html = formatColorCodedFormulaHtml('S + have / has + V3');
  assert.ok(html.includes('tc-tok-perf'), 'highlights have/has pattern');
  assert.ok(html.includes('data-open-irregular="V3"'), 'renders clickable V3 link badge');

  const tcViewSrc = fs.readFileSync(path.resolve('frontend/components/favorites/TenseConstructionsView.js'), 'utf8');
  assert.ok(
    tcViewSrc.includes('width: max-content;') &&
    tcViewSrc.includes('min-width: 280px;') &&
    tcViewSrc.includes('.tc-matrix-table .tc-matrix-cell-formula') &&
    tcViewSrc.includes('.tc-matrix-th-formulas > div') &&
    tcViewSrc.includes('white-space: nowrap;') &&
    tcViewSrc.includes('data-matrix-voice="passive"') &&
    tcViewSrc.includes('PASSIVE_MATRIX_CELLS'),
    'TenseConstructionsView matrix columns are wide with non-wrapping formulas and Active/Passive voice toggle'
  );
});

test('Item 11: NavigationStack, NumbersFolderView, and 10 Cross-Link families', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  const { pushNavReturn, popNavReturn, hasNavReturn, clearNavReturn } = await import('../frontend/services/navigationStack.js');
  const { NUMBERS_FOLDER_I18N } = await import('../frontend/components/favorites/NumbersFolderView.js');
  const { CROSS_LINK_I18N, getRelatedLinksForMicroRule, getRelatedMicroRulesForTense, getRelatedMicroRulesForCollection } = await import('../frontend/components/favorites/crossLinksMap.js');

  clearNavReturn();
  assert.equal(hasNavReturn(), false);
  const trace = [];
  pushNavReturn({ label: 'parent1', restore: () => trace.push('p1') });
  pushNavReturn({ label: 'parent2', restore: () => trace.push('p2') });
  assert.equal(hasNavReturn(), true);
  assert.equal(popNavReturn(), true);
  assert.equal(popNavReturn(), true);
  assert.equal(popNavReturn(), false);
  assert.deepEqual(trace, ['p2', 'p1']);

  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    assert.ok(NUMBERS_FOLDER_I18N[loc]?.folderTitle && NUMBERS_FOLDER_I18N[loc]?.cardinalsTitle && NUMBERS_FOLDER_I18N[loc]?.ordinalsTitle, `NUMBERS_FOLDER_I18N missing "${loc}"`);
    assert.ok(CROSS_LINK_I18N[loc]?.relatedHeading && CROSS_LINK_I18N[loc]?.numbersHub, `CROSS_LINK_I18N missing "${loc}"`);
  }

  assert.ok(getRelatedLinksForMicroRule(6, 'speech_parts').some((l) => l.targetType === 'numbers_hub'));
  assert.ok(getRelatedLinksForMicroRule(27, 'prepositions').some((l) => l.targetType === 'grammar_prepositions'));
  assert.ok(getRelatedLinksForMicroRule(13, 'pronouns').some((l) => l.targetType === 'grammar_pronouns'));
  assert.ok(getRelatedLinksForMicroRule(106, 'conjunctions_contrast').some((l) => l.targetType === 'grammar_conjunctions'));
  assert.ok(getRelatedLinksForMicroRule(35, 'tenses_basic').some((l) => l.targetType === 'irregular_verbs_packs'));
  assert.ok(getRelatedLinksForMicroRule(111, 'phrasal_verbs').some((l) => l.targetId === 'phrasal_verbs'));
  assert.ok(getRelatedLinksForMicroRule(76, 'tricky_pairs').some((l) => l.targetId === 'confusing_words'));
  assert.ok(getRelatedLinksForMicroRule(47, 'comparatives').some((l) => l.targetId === 'adjectives'));
  assert.ok(getRelatedLinksForMicroRule(31, 'prepositions').some((l) => l.targetId === 'months'));
  assert.ok(getRelatedLinksForMicroRule(59, 'tenses_perfect').some((l) => l.targetType === 'tense_construction' && l.targetId === 'present_perfect'));
  assert.ok(getRelatedMicroRulesForTense('present_perfect').includes(59));
  assert.ok(getRelatedMicroRulesForCollection('numbers').includes(6));
});

test('Item 13: Irregular Verbs 10 mnemonic packs cover 100% of irregular verbs in words.json + intro & numerals digits', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  const { IRREGULAR_PACKS_UI_I18N, IRREGULAR_VERB_PACKS, groupIrregularVerbsByPack } = await import('../frontend/components/favorites/irregularVerbsPacksData.js');
  const { getWordTranslation } = await import('../frontend/services/api.js');
  const { getCollectionWords } = await import('../frontend/services/collectionsService.js');

  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    const ui = IRREGULAR_PACKS_UI_I18N[loc];
    assert.ok(ui?.tileTitle && ui?.hubTitle && ui?.learnPackBtn, `IRREGULAR_PACKS_UI_I18N missing "${loc}"`);
    for (const k of ['tileTitle', 'introTitle', 'introDiff', 'introV1Desc', 'introV2Desc', 'introV3Desc']) {
      assert.ok(typeof ui?.[k] === 'string' && ui[k].trim().length > 0, `IRREGULAR_PACKS_UI_I18N.${loc}.${k} missing`);
      assert.equal(ui[k].includes('\uFFFD'), false);
    }
  }
  assert.equal(IRREGULAR_PACKS_UI_I18N.ru.tileTitle, 'Неправильные глаголы');
  assert.equal(IRREGULAR_PACKS_UI_I18N.en.tileTitle, 'Irregular Verbs');

  const collectionsHubSource = fs.readFileSync(path.resolve('frontend/components/favorites/CollectionsHubView.js'), 'utf8');
  assert.ok(collectionsHubSource.includes('irrStrings.tileTitle'), 'CollectionsHubView must use irrStrings.tileTitle for irregular_verbs_packs tile');
  assert.ok(!collectionsHubSource.includes('irrStrings.hubSubtitle'), 'CollectionsHubView must not render irrStrings.hubSubtitle on irregular_verbs_packs tile');

  assert.equal(IRREGULAR_VERB_PACKS.length, 10);
  assert.deepEqual(
    IRREGULAR_VERB_PACKS.map((p) => p.id),
    ['pack_aaa', 'pack_ought', 'pack_aba_core', 'pack_iau', 'pack_ew_own', 'pack_ee_et', 'pack_d_to_t', 'pack_o_o_en', 'pack_en_v3', 'pack_abb_vowel'],
    'IRREGULAR_VERB_PACKS must be ordered strictly A1 -> A2 -> B1 matching Smart Path / CEFR_LEVEL_BLUEPRINTS'
  );
  for (const pack of IRREGULAR_VERB_PACKS) {
    assertAll36Locales(pack.title, `pack ${pack.id} title`, SUPPORTED_LOCALE_CODES);
    assertAll36Locales(pack.mnemonic, `pack ${pack.id} mnemonic`, SUPPORTED_LOCALE_CODES);
  }

  const totalIrregularInDict = wordsData.filter((w) => w.category === 'Irregular verbs').length;
  const grouped = groupIrregularVerbsByPack(wordsData);
  const groupedTotal = grouped.reduce((sum, p) => sum + p.words.length, 0);
  assert.equal(groupedTotal, totalIrregularInDict, 'All irregular verbs in words.json must be mapped into the 10 packs');

  // Verify every word in numbers (30) and ordinal_numbers (20) contains digits in translation & all 36 locales
  const cardinalWords = getCollectionWords('numbers', wordsData);
  const ordinalWords = getCollectionWords('ordinal_numbers', wordsData);
  assert.equal(cardinalWords.length, 30, 'numbers collection has 30 words');
  assert.equal(ordinalWords.length, 20, 'ordinal_numbers collection has 20 words');
  for (const w of [...cardinalWords, ...ordinalWords]) {
    assert.ok(/\d/.test(w.translation), `${w.word} base translation must contain digits (got "${w.translation}")`);
    for (const loc of SUPPORTED_LOCALE_CODES) {
      const tr = loc === 'ru' ? w.translation : (w.translations?.[loc] || '');
      assert.ok(/\d/.test(tr), `${w.word} [${loc}] translation must contain digits (got "${tr}")`);
    }
  }
  const sixteen = cardinalWords.find((w) => w.word === 'sixteen');
  assert.ok(/\b16\b/.test(getWordTranslation(sixteen, 'ru')), 'sixteen ru translation shows (16)');
  const firstOrd = ordinalWords.find((w) => w.word === 'first');
  assert.ok(/\b1/.test(getWordTranslation(firstOrd, 'ru')), 'first ru translation shows digit 1');
});

test('Items 12 & 14: Spoken English practiceBtn and Daily News dictionary save across all 36 locales', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  const { SPOKEN_ENGLISH_I18N } = await import('../frontend/components/favorites/spokenEnglishI18n.js');
  const { NEWS_I18N } = await import('../frontend/services/newsI18n.js');
  const newsMod = await import('../frontend/components/favorites/DailyNewsView.js');

  for (const loc of SUPPORTED_LOCALE_CODES) {
    assert.ok(SPOKEN_ENGLISH_I18N[loc]?.practiceBtn?.trim().length > 0, `SPOKEN_ENGLISH_I18N[${loc}].practiceBtn missing`);
    for (const k of ['addToDictBtn', 'inDictBadge', 'keyVocabHeading', 'savedWordToast']) {
      assert.ok(NEWS_I18N[loc]?.[k]?.trim().length > 0, `NEWS_I18N[${loc}].${k} missing`);
    }
  }
  assert.equal(typeof newsMod.saveNewsWordToDictionary, 'function');
});

test('Item 15: Rule #63 (Agree) contrast card and quiz traps across 36 locales', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  const { MISTAKE_CARD_LABELS_I18N, RULE_MISTAKE_CARDS } = await import('../frontend/components/favorites/ruleMistakeCardsData.js');
  const { MICRO_RULES } = await import('../frontend/components/favorites/microRulesData.js');

  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    assert.ok(MISTAKE_CARD_LABELS_I18N[loc]?.wrongLabel && MISTAKE_CARD_LABELS_I18N[loc]?.rightLabel, `MISTAKE_CARD_LABELS_I18N missing "${loc}"`);
  }

  const cards63 = RULE_MISTAKE_CARDS[63];
  assert.ok(Array.isArray(cards63) && cards63.length === 4);
  assert.ok(cards63[0].wrong.includes('~~am~~') && cards63[0].right === 'I agree.');
  for (const c of cards63) {
    assertAll36Locales(c.meaning, `mistake card 63 meaning (${c.right})`, SUPPORTED_LOCALE_CODES);
  }

  const r63 = MICRO_RULES.find((r) => r.id === 63);
  assert.ok(r63.quiz.some((q) => q.answer === 'Do' && q.options.includes('Are')), 'Rule 63 tests Do vs Are agree');
  assert.ok(r63.quiz.some((q) => q.answer === "don't" && q.options.includes('am not')), 'Rule 63 tests don\'t vs am not agree');
});

test('Item 16: CEFR Level Readiness Matrix, 2-3 Q/Topic Exams, Topic %, PRO Gating & Nudge Modal (A1-C1)', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  const {
    LEVEL_MATRIX_I18N,
    CEFR_LEVEL_BLUEPRINTS,
    computeLevelReadiness,
    buildLevelExamQuestions,
    computeExamTopicStats,
    savePassedCefrExam,
    loadPassedCefrExams,
    getLevelMatrixStrings,
  } = await import('../frontend/components/favorites/levelMatrixData.js');
  const {
    CEFR_LEVEL_PROFILE_I18N,
    CEFR_EXAM_TOPICS,
    getCefrLevelProfile,
  } = await import('../frontend/components/favorites/cefrExamBankData.js');
  const { MICRO_RULES } = await import('../frontend/components/favorites/microRulesData.js');
  const { TENSE_CONSTRUCTIONS } = await import('../frontend/components/favorites/tenseConstructionsData.js');
  const { CONJUNCTIONS_SECTIONS } = await import('../frontend/components/favorites/conjunctionsData.js');
  const {
    STORAGE_KEY_CEFR_NUDGE,
    evaluateCefrNudgeCandidate,
  } = await import('../frontend/components/modals/LevelMatrixNudgeModal.js');

  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    const s = getLevelMatrixStrings(loc);
    assert.ok(s?.hubTitle && s?.startExamBtn && s?.closedStatus && s?.openStatus, `LEVEL_MATRIX_I18N missing "${loc}"`);
    for (const k of [
      'vocabRangeLabel', 'practicalSkillsHeading', 'topicBreakdownHeading',
      'mistakesReviewHeading', 'proErrorsLockTitle', 'proErrorsUnlockBtn',
      'freeA1MistakesNote', 'nudgeFirstTitle', 'nudgeReadyTitle', 'nudgeOpenMatrixBtn',
      'microRuleCutLabel', 'openFullRuleBtn', 'examplesLabel',
    ]) {
      assert.ok(typeof s[k] === 'string' && s[k].trim().length > 0, `LevelMatrix extra key "${k}" missing for "${loc}"`);
      assert.equal(s[k].includes('\uFFFD'), false);
    }
    assert.equal(/\b12\b/.test(s.examFailDesc || ''), false, `examFailDesc must not hardcode 12/15 for "${loc}"`);
  }

  // Verify zero non-Latin English bleed on fixed Level Matrix & Conjunction keys
  const nonLatin = ['ar', 'bn', 'bg', 'zh', 'el', 'hi', 'ja', 'kk', 'ko', 'fa', 'ru', 'th', 'uk', 'ur'];
  for (const loc of nonLatin) {
    const entry = LEVEL_MATRIX_I18N[loc];
    for (const k of ['grammar_prep', 'grammar_pron', 'grammar_conj']) {
      assert.notEqual(entry[k], LEVEL_MATRIX_I18N.en[k], `${loc}.${k} must not leak English`);
    }
    for (const sec of CONJUNCTIONS_SECTIONS) {
      assert.notEqual(sec.title[loc], sec.title.en, `CONJUNCTIONS_SECTIONS.${sec.id}.${loc} must not leak English`);
    }
  }

  // Verify CEFR micro-rule & tense level alignment
  const ruleIdsSet = new Set(MICRO_RULES.map((r) => r.id));
  assert.equal(MICRO_RULES.find((r) => /Present Continuous/i.test(r.title.en))?.level, 'A1', 'Present Continuous must be A1');
  assert.equal(MICRO_RULES.find((r) => /Past Simple: was\/were/i.test(r.title.en))?.level, 'A1', 'Basic Past Simple must be A1');
  assert.equal(MICRO_RULES.find((r) => /Past Continuous/i.test(r.title.en))?.level, 'A2', 'Past Continuous must be A2');
  assert.equal(MICRO_RULES.find((r) => /Present Perfect: Result/i.test(r.title.en))?.level, 'A2', 'Basic Present Perfect must be A2');
  assert.equal(MICRO_RULES.find((r) => /Zero & First Conditional/i.test(r.title.en))?.level, 'A2', 'Zero & First Conditionals must be A2');
  assert.equal(MICRO_RULES.find((r) => /Reported Speech: Tense Backshift/i.test(r.title.en))?.level, 'B1', 'Basic Reported Speech must be B1');
  assert.equal(MICRO_RULES.find((r) => /Phrasal Verbs: Basics/i.test(r.title.en))?.level, 'B1', 'Basic Phrasal Verbs must be B1');
  assert.equal(MICRO_RULES.find((r) => /Future Continuous/i.test(r.title.en))?.level, 'B2', 'Future Continuous must be B2');
  assert.equal(MICRO_RULES.find((r) => /Passive in Perfect, Continuous/i.test(r.title.en))?.level, 'B2', 'Complex Passive must be B2');
  assert.equal(TENSE_CONSTRUCTIONS.find((t) => t.id === 'past_continuous')?.level, 'A2');
  assert.equal(TENSE_CONSTRUCTIONS.find((t) => t.id === 'present_perfect')?.level, 'A2');
  assert.equal(TENSE_CONSTRUCTIONS.find((t) => t.id === 'future_simple')?.level, 'A2');
  assert.equal(TENSE_CONSTRUCTIONS.find((t) => t.id === 'future_continuous')?.level, 'B2');

  // Verify CEFR bank profiles, 2-3 questions per topic, and 100% microRuleId resolution
  for (const lvl of ['A1', 'A2', 'B1', 'B2', 'C1']) {
    assert.ok(CEFR_LEVEL_PROFILE_I18N[lvl]?.vocabRange && CEFR_LEVEL_PROFILE_I18N[lvl]?.vocabTargetWords > 0);
    for (const loc of SUPPORTED_LOCALE_CODES) {
      const prof = getCefrLevelProfile(lvl, loc);
      assert.ok(prof.skills && prof.skills.trim().length > 0 && !prof.skills.includes('\uFFFD'), `Missing skills for ${lvl}/${loc}`);
    }
    const topics = CEFR_EXAM_TOPICS[lvl];
    assert.ok(Array.isArray(topics) && topics.length >= 8, `${lvl} has >= 8 CEFR topics`);
    for (const top of topics) {
      assertAll36Locales(top.title, `CEFR topic ${top.topicId} title`, SUPPORTED_LOCALE_CODES);
      assert.ok(ruleIdsSet.has(top.microRuleId), `Topic ${top.topicId} must reference valid microRuleId (got ${top.microRuleId})`);
      assert.ok(top.questions.length >= 2 && top.questions.length <= 3, `Topic ${top.topicId} must have 2-3 distinct questions`);
      for (const q of top.questions) {
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options).size, 4);
        assert.ok(q.options.includes(q.answer));
        const effRule = q.microRuleId || top.microRuleId;
        assert.ok(ruleIdsSet.has(effRule), `Question ${q.id} must resolve to valid microRuleId`);
        assertAll36Locales(q.explanation, `CEFR question ${q.id} explanation`, SUPPORTED_LOCALE_CODES);
      }
    }
  }
  const toBeAnswers = CEFR_EXAM_TOPICS.A1.find((t) => t.topicId === 'a1_to_be').questions.map((q) => q.answer);
  assert.deepEqual(new Set(toBeAnswers), new Set(['am', 'is', 'are']), 'A1 to be topic must test all 3 forms: am, is, are');

  global.localStorage.clear();
  assert.equal(evaluateCefrNudgeCandidate(wordsData, 'ru'), null, 'No nudge when 0 blocks closed');

  for (const lvl of ['A1', 'A2', 'B1', 'B2', 'C1']) {
    assert.ok(CEFR_LEVEL_BLUEPRINTS[lvl], `Blueprint missing for ${lvl}`);
    const readiness = computeLevelReadiness(lvl, wordsData, 'ru');
    assert.ok(readiness.totalBlocks >= 5, `${lvl} has mandatory blocks`);
    assert.ok(readiness.blocks.some((b) => b.id === `cefr_vocab:${lvl}`), `${lvl} includes vocabulary target block`);
    assert.ok(readiness.vocabRange && readiness.skills, `${lvl} readiness includes CEFR profile`);
    assert.equal(readiness.examPassed, false);
    for (const b of readiness.blocks) {
      assert.ok(b.linkTarget && b.linkTarget.targetType, `Block ${b.id} must have linkTarget`);
    }

    const questions = buildLevelExamQuestions(lvl, wordsData, 'ru');
    assert.ok(questions.length >= 48 && questions.length <= 52, `${lvl} comprehensive exam must have ~50 questions (got ${questions.length})`);
    const tilesQs = questions.filter((q) => q.type === 'tiles');
    const vocabQs = questions.filter((q) => q.category === 'vocabulary');
    assert.ok(tilesQs.length >= 3, `${lvl} exam must have >= 3 Word Order Tile questions (got ${tilesQs.length})`);
    assert.ok(vocabQs.length >= 10, `${lvl} exam must have >= 10 challenging vocabulary questions (got ${vocabQs.length})`);
    for (const q of questions) {
      assert.ok(q.topicId && q.topicTitle && q.blockId && q.linkTarget?.targetType, `Exam question in ${lvl} must reference topic & linkTarget`);
      assert.ok(ruleIdsSet.has(Number(q.microRuleId)), `Built exam question ${q.id} must resolve to valid microRuleId`);
      if (q.type === 'tiles') {
        assert.ok(Array.isArray(q.tiles) && Array.isArray(q.answerTokens));
      } else {
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options).size, 4);
        assert.ok(q.options.includes(q.answer));
      }
    }

    // Verify per-topic percentage stats calculation + mistake microRuleId
    const sampleRecords = questions.map((q, idx) => ({
      question: q,
      userAnswer: idx % 2 === 0 ? q.answer : '__wrong__',
      correctAnswer: q.answer,
      isCorrect: idx % 2 === 0,
    }));
    const stats = computeExamTopicStats(questions, sampleRecords);
    assert.ok(stats.topicStats.length >= 8, `${lvl} topicStats covers all tested topics`);
    assert.ok(stats.mistakes.length > 0, `${lvl} records mistakes accurately`);
    assert.ok(stats.mistakes.every((m) => ruleIdsSet.has(Number(m.microRuleId))), `${lvl} every mistake includes valid microRuleId`);
    for (const ts of stats.topicStats) {
      assert.ok(ts.percent >= 0 && ts.percent <= 100);
    }
  }

  // Verify CEFR vocabulary targets aligned to actual dictionary sizes (Elementary=2554, Intermediate=2249, Advanced=1630)
  assert.equal(CEFR_LEVEL_PROFILE_I18N.A1.vocabTargetWords, 1250, 'A1 vocabTargetWords must be 1250');
  assert.equal(CEFR_LEVEL_PROFILE_I18N.A2.vocabTargetWords, 2554, 'A2 vocabTargetWords must be 2554');
  assert.equal(CEFR_LEVEL_PROFILE_I18N.B1.vocabTargetWords, 3680, 'B1 vocabTargetWords must be 3680');
  assert.equal(CEFR_LEVEL_PROFILE_I18N.B2.vocabTargetWords, 4803, 'B2 vocabTargetWords must be 4803');
  assert.equal(CEFR_LEVEL_PROFILE_I18N.C1.vocabTargetWords, 6433, 'C1 vocabTargetWords must be 6433');
  assert.equal(CEFR_LEVEL_PROFILE_I18N.A1.vocabRange, '1 250');
  assert.equal(CEFR_LEVEL_PROFILE_I18N.A2.vocabRange, '2 554');
  assert.equal(CEFR_LEVEL_PROFILE_I18N.B1.vocabRange, '3 680');
  assert.equal(CEFR_LEVEL_PROFILE_I18N.B2.vocabRange, '4 803');
  assert.equal(CEFR_LEVEL_PROFILE_I18N.C1.vocabRange, '6 433');
  assert.equal(LEVEL_MATRIX_I18N.ru.matrixTab, 'Матрица знаний');
  assert.equal(LEVEL_MATRIX_I18N.ru.hubTitle, 'Обязательные темы для каждого уровня согласно CEFR');
  for (const loc of SUPPORTED_LOCALE_CODES) {
    const lmLoc = LEVEL_MATRIX_I18N[loc];
    for (const k of [
      'matrixTab', 'hubTitle', 'examGateLockedTitle', 'examGateLockedBody', 'examGateConfirmBody',
      'examGateYes', 'examGateNo', 'examGateOk', 'examGateProBtn',
      'examGateProWarnTitle', 'examGateProWarnBody', 'examGateKeepLearningBtn', 'examGateTakeExternalBtn',
    ]) {
      assert.ok(typeof lmLoc?.[k] === 'string' && lmLoc[k].trim().length > 0, `LEVEL_MATRIX_I18N.${loc}.${k} missing`);
      assert.equal(lmLoc[k].includes('\uFFFD'), false, `LEVEL_MATRIX_I18N.${loc}.${k} has U+FFFD`);
    }
    assert.equal(lmLoc.examGateLockedBody.includes('50%'), false, `LEVEL_MATRIX_I18N.${loc}.examGateLockedBody must not reference 50%`);
  }
  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    const lmLoc = LEVEL_MATRIX_I18N[loc];
    const t = lmLoc.hubTitle;
    assert.equal(/CEFR/i.test(t), true, `hubTitle for "${loc}" must reference CEFR (got "${t}")`);
    assert.ok(lmLoc.examGateProWarnTitle && lmLoc.examGateKeepLearningBtn && lmLoc.examGateTakeExternalBtn, `Option A PRO warning keys present for "${loc}"`);
  }

  // Verify split numbers + ordinal_numbers in A1 blueprint
  const a1Cols = CEFR_LEVEL_BLUEPRINTS.A1.collections;
  assert.ok(a1Cols.some((c) => c.id === 'numbers') && a1Cols.some((c) => c.id === 'ordinal_numbers'), 'A1 collections splits numbers and ordinal_numbers');

  // Verify Grammar Reference blocks show real item totals & mastered counts (never 0/1)
  const { getEffectiveUserId: getEffUidForGref } = await import('../frontend/services/api.js');
  global.localStorage.clear();
  const grefProgKey = `progress_${getEffUidForGref()}`;
  for (const lvl of ['A1', 'A2', 'B1', 'B2']) {
    const r = computeLevelReadiness(lvl, wordsData, 'ru');
    for (const gb of r.blocks.filter((b) => b.category === 'grammar_ref')) {
      assert.ok(gb.target > 1, `${lvl} block ${gb.id} must have real item target > 1 (got ${gb.target})`);
    }
  }
  const a1Initial = computeLevelReadiness('A1', wordsData, 'ru');
  const byId = (r, id) => r.blocks.find((b) => b.id === id);
  assert.deepEqual(
    { c: byId(a1Initial, 'gref:prepositions:place').current, t: byId(a1Initial, 'gref:prepositions:place').target, d: byId(a1Initial, 'gref:prepositions:place').done },
    { c: 0, t: 32, d: false },
    'gref:prepositions:place reports 0/32 initially'
  );
  assert.equal(byId(a1Initial, 'gref:prepositions:time').target, 27, 'gref:prepositions:time target === 27');
  assert.equal(byId(a1Initial, 'gref:prepositions:direction').target, 24, 'gref:prepositions:direction target === 24');
  assert.equal(byId(a1Initial, 'gref:pronouns:matrix').target, 40, 'gref:pronouns:matrix target === 40');
  assert.equal(byId(a1Initial, 'gref:conjunctions:coordinating').target, 7, 'gref:conjunctions:coordinating target === 7');

  const c1BeforeGref = computeLevelReadiness('C1', wordsData, 'ru');
  const c1GrefBefore = byId(c1BeforeGref, 'gref:all').current;

  const grefProg = {};
  for (let i = 0; i < 5; i++) grefProg[`gref_prepositions_place_${i}`] = { mastered: true };
  for (let i = 0; i < 7; i++) grefProg[`gref_conjunctions_coordinating_${i}`] = { mastered: true };
  global.localStorage.setItem(grefProgKey, JSON.stringify(grefProg));
  global.localStorage.setItem('myduo_grammar_ref_done', JSON.stringify(['prepositions:time']));

  const a1AfterGref = computeLevelReadiness('A1', wordsData, 'ru');
  assert.deepEqual(
    { c: byId(a1AfterGref, 'gref:prepositions:place').current, t: byId(a1AfterGref, 'gref:prepositions:place').target, d: byId(a1AfterGref, 'gref:prepositions:place').done },
    { c: 5, t: 32, d: false },
    'gref:prepositions:place reflects 5/32 mastered items'
  );
  assert.deepEqual(
    { c: byId(a1AfterGref, 'gref:conjunctions:coordinating').current, t: byId(a1AfterGref, 'gref:conjunctions:coordinating').target, d: byId(a1AfterGref, 'gref:conjunctions:coordinating').done },
    { c: 7, t: 7, d: true },
    'gref:conjunctions:coordinating marks done at 7/7 mastered items'
  );
  assert.deepEqual(
    { c: byId(a1AfterGref, 'gref:prepositions:time').current, t: byId(a1AfterGref, 'gref:prepositions:time').target, d: byId(a1AfterGref, 'gref:prepositions:time').done },
    { c: 27, t: 27, d: true },
    'gref:prepositions:time shows 27/27 and done when mini-test passed'
  );
  const c1AfterGref = computeLevelReadiness('C1', wordsData, 'ru');
  assert.equal(byId(c1AfterGref, 'gref:all').current, c1GrefBefore + 2, 'C1 gref:all counts both mini-test done and fully mastered groups');
  global.localStorage.clear();

  // Verify Option A Nudge & Eligibility: no premature nudge on 1 closed block or unfinished A1 -> A2
  global.localStorage.setItem('myduo_microrules_done', JSON.stringify([1]));
  global.localStorage.setItem('myduo_grammar_ref_done', JSON.stringify(['prepositions:time']));
  assert.equal(evaluateCefrNudgeCandidate(wordsData, 'ru'), null, 'No premature A1 nudge when only 1 block is closed');

  const { evaluateLevelExamEligibility } = await import('../frontend/components/favorites/levelMatrixData.js');
  const { isExcludedFromConveyor, getEffectiveUserId } = await import('../frontend/services/api.js');
  const { getCollectionWords } = await import('../frontend/services/collectionsService.js');
  const { groupIrregularVerbsByPack } = await import('../frontend/components/favorites/irregularVerbsPacksData.js');

  // Close all A1 non-vocab blocks
  const a1ColsIds = [];
  const a1Prog = {};
  for (const col of CEFR_LEVEL_BLUEPRINTS.A1.collections) {
    if (col.type === 'numbers_hub') {
      for (const nw of [...getCollectionWords('numbers', wordsData), ...getCollectionWords('ordinal_numbers', wordsData)]) {
        a1Prog[nw.id] = { mastered: true };
      }
    } else {
      a1ColsIds.push(col.id);
      for (const cw of getCollectionWords(col.id, wordsData)) a1Prog[cw.id] = { mastered: true };
    }
  }
  for (const p of groupIrregularVerbsByPack(wordsData).filter((pk) => CEFR_LEVEL_BLUEPRINTS.A1.irregularPacks.includes(pk.id))) {
    for (const iw of p.words) a1Prog[iw.id] = { mastered: true };
  }
  // Helper to pad mastered words up to desired total without exceeding target
  const trainable = wordsData.filter((w) => !isExcludedFromConveyor(w));
  const fillMasteredTo = (targetCount) => {
    const cur = trainable.filter((w) => a1Prog[w.id]?.mastered).length;
    if (cur < targetCount) {
      let need = targetCount - cur;
      for (const w of trainable) {
        if (!a1Prog[w.id]?.mastered) {
          a1Prog[w.id] = { mastered: true };
          if (--need === 0) break;
        }
      }
    }
  };
  const progStorageKey = `progress_${getEffectiveUserId()}`;
  global.localStorage.setItem('myduo_completed_collections', JSON.stringify(a1ColsIds));
  global.localStorage.setItem('myduo_grammar_ref_done', JSON.stringify(CEFR_LEVEL_BLUEPRINTS.A1.grammarRef));
  global.localStorage.setItem('myduo_tenses_done', JSON.stringify(TENSE_CONSTRUCTIONS.filter((t) => t.level === 'A1').map((t) => t.id)));
  global.localStorage.setItem('myduo_microrules_done', JSON.stringify(MICRO_RULES.filter((r) => r.level === 'A1').map((r) => r.id)));

  // With 89% (1112 / 1250) A1 words -> ineligible
  fillMasteredTo(1112);
  global.localStorage.setItem(progStorageKey, JSON.stringify(a1Prog));
  const elig89 = evaluateLevelExamEligibility('A1', wordsData, 'ru');
  assert.equal(elig89.allNonVocabDone, true, 'All A1 non-vocab topics closed');
  assert.equal(elig89.vocabReady, false, '89% A1 vocab must NOT satisfy >= 90% threshold');
  assert.equal(elig89.eligibleForExam, false);
  assert.equal(evaluateCefrNudgeCandidate(wordsData, 'ru'), null, 'No nudge at 89% words');

  // With 90% (1125 / 1250) A1 words -> eligible + ready nudge fires and suppresses after recording
  fillMasteredTo(1125);
  global.localStorage.setItem(progStorageKey, JSON.stringify(a1Prog));
  const elig90 = evaluateLevelExamEligibility('A1', wordsData, 'ru');
  assert.equal(elig90.vocabReady, true, '90% A1 vocab satisfies >= 90% threshold');
  assert.equal(elig90.eligibleForExam, true);
  assert.equal(elig90.eligibleForNudge, true);
  const cand = evaluateCefrNudgeCandidate(wordsData, 'ru');
  assert.ok(cand && cand.levelId === 'A1' && cand.triggerType === 'ready', 'Ready nudge triggers for A1 at 100% topics + 90% words');
  global.localStorage.setItem(STORAGE_KEY_CEFR_NUDGE, JSON.stringify({ A1: 'ready' }));
  assert.equal(evaluateCefrNudgeCandidate(wordsData, 'ru'), null, 'Nudge does not repeat for same A1 ready milestone');

  // Even after passing A1 exam (before 100% A1 words done) and closing 1 A2 block, A2 nudge must NOT trigger
  savePassedCefrExam('A1');
  global.localStorage.setItem('myduo_grammar_ref_done', JSON.stringify([...CEFR_LEVEL_BLUEPRINTS.A1.grammarRef, 'prepositions:cause']));
  assert.equal(evaluateCefrNudgeCandidate(wordsData, 'ru'), null, 'A2 nudge must stay blocked while A1 is incomplete');

  // Verify UI contracts across LevelMatrixView, GrammarReferenceView, Favorites 4-stage & green completion borders
  const lmViewSrc = fs.readFileSync(path.resolve('frontend/components/favorites/LevelMatrixView.js'), 'utf8');
  assert.ok(lmViewSrc.includes("isProActive() || activeLevel === 'A1'"), 'A1 mistakes free, A2-C1 gated to PRO');
  assert.ok(lmViewSrc.includes("ProService.openPaywall('cefr_exam_errors')"), 'PRO unlock button opens paywall');
  assert.ok(lmViewSrc.includes('lm-rule-cut'), 'LevelMatrixView renders expandable inline micro-rule cut under mistakes');
  assert.ok(lmViewSrc.includes('data-open-full-rule'), 'LevelMatrixView renders full rule navigation inside cut');
  assert.ok(lmViewSrc.includes('restoreExamState'), 'LevelMatrixView restores completed exam results on Back return');
  assert.ok(lmViewSrc.includes('lm-filled-answer') && lmViewSrc.includes('formatQuizBlankedHtml'), 'Substitutes answer in blanked sentence');
  assert.ok(lmViewSrc.includes('bindQuizWordPopover(') && lmViewSrc.includes('useWordPopover'), 'A1-A2 exam prompts support tap-to-translate');
  assert.equal(lmViewSrc.includes('s.examWrongMsg'), false, 'LevelMatrixView must not render redundant Wrong banner');
  assert.equal(lmViewSrc.includes('body.dark-mode'), false, 'LevelMatrixView must use .dark-theme, never body.dark-mode');
  assert.ok(lmViewSrc.includes('.dark-theme') && lmViewSrc.includes('#38bdf8'), 'LevelMatrixView uses dark-theme turquoise #38bdf8');
  assert.ok(
    lmViewSrc.includes('setSelectedSmartPathLevel') && lmViewSrc.includes('_openSmartPathForLevel'),
    'LevelMatrixView routes pro_warn Keep Learning ("Доучить") CTA to Smart Path'
  );

  const grefSrc = fs.readFileSync(path.resolve('frontend/components/favorites/GrammarReferenceView.js'), 'utf8');
  assert.equal(grefSrc.includes('data-group-filter="all"'), false, 'GrammarReferenceView removes "All" filter chip');
  assert.equal(grefSrc.includes('data-toggle-done'), false, 'GrammarReferenceView removes honour-system mark learned button');
  assert.ok(grefSrc.includes('gref-test-box') && grefSrc.includes('gref-filled-answer'), 'GrammarReferenceView renders inline group mini-test with answer substitution');
  assert.ok(grefSrc.includes('#38bdf8') && !grefSrc.includes('body.dark-mode'), 'GrammarReferenceView uses .dark-theme turquoise #38bdf8');

  const colHubSrc = fs.readFileSync(path.resolve('frontend/components/favorites/CollectionsHubView.js'), 'utf8');
  const numViewSrc = fs.readFileSync(path.resolve('frontend/components/favorites/NumbersFolderView.js'), 'utf8');
  const irvViewSrc = fs.readFileSync(path.resolve('frontend/components/favorites/IrregularVerbsPacksView.js'), 'utf8');
  const grammarHubSrc = fs.readFileSync(path.resolve('frontend/components/favorites/GrammarHubView.js'), 'utf8');
  const indexSrc = fs.readFileSync(path.resolve('frontend/index.html'), 'utf8');
  const trainingCardSrc = fs.readFileSync(path.resolve('frontend/components/training/TrainingCard.js'), 'utf8');
  assert.ok(colHubSrc.includes('is-completed') && numViewSrc.includes('is-completed') && irvViewSrc.includes('is-completed'), 'Completed green borders wired across collections, numbers, and irregular packs');
  assert.ok(indexSrc.includes('myduo_completed_collections') && indexSrc.includes('_favQuizPassIndex') && indexSrc.includes('favQuizStage'), 'index.html runs 4-stage quiz and saves myduo_completed_collections');
  assert.ok(trainingCardSrc.includes('favQuizStage'), 'TrainingCard honors favQuizStage');

  // Verify 3 monochrome dock icons (Compass -> Knowledge Matrix -> Globe News) on main hub & removed from GrammarHubView
  assert.equal(fs.existsSync(path.resolve('frontend/assets/icons/hub_nav_compass.webp')), true, 'hub_nav_compass.webp exists');
  assert.equal(fs.existsSync(path.resolve('frontend/assets/icons/hub_nav_checklist.webp')), true, 'hub_nav_checklist.webp exists');
  assert.equal(fs.existsSync(path.resolve('frontend/assets/icons/hub_nav_globe.webp')), true, 'hub_nav_globe.webp exists');
  assert.equal(grammarHubSrc.includes('data-grammar-id="level_matrix_exams"'), false, 'GrammarHubView removes level_matrix_exams tile');
  assert.ok(
    indexSrc.includes('hub-bottom-fabs') &&
    indexSrc.includes('hub-smart-path-fab') &&
    indexSrc.includes('hub-cefr-test-fab') &&
    indexSrc.includes('hub-daily-news-fab') &&
    indexSrc.includes('hub-dock-icon-img') &&
    indexSrc.includes('assets/icons/hub_nav_globe.webp'),
    'Main hub renders 3 monochrome dock icons (AI Sparkle, Graduation Cap, Globe)'
  );
  const fabsSectionIdx = indexSrc.indexOf("fabsWrap.id = 'hub-bottom-fabs'");
  const smartAppendIdx = indexSrc.indexOf("fabsWrap.appendChild(smartBtn)", fabsSectionIdx);
  const cefrAppendIdx = indexSrc.indexOf("fabsWrap.appendChild(cefrBtn)", fabsSectionIdx);
  const newsAppendIdx = indexSrc.indexOf("fabsWrap.appendChild(fabBtn)", fabsSectionIdx);
  assert.ok(
    fabsSectionIdx !== -1 && smartAppendIdx !== -1 && cefrAppendIdx > smartAppendIdx && newsAppendIdx > cefrAppendIdx,
    'Dock icon order must be Compass (Smart Path) -> Checklist (Matrix) -> Globe (News)'
  );

  savePassedCefrExam('A1');
  assert.equal(loadPassedCefrExams().has('A1'), true);
});

test('Item 17: Smart Course Path (100-word soft entry, proportional waves, 36 locales)', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  const { SMART_PATH_WAVE_TARGETS, buildSmartPathPlan } = await import('../frontend/services/smartPathService.js');
  const { SMART_PATH_I18N, getSmartPathStrings } = await import('../frontend/components/modals/SmartPathModal.js');

  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    const s = getSmartPathStrings(loc);
    assert.ok(SMART_PATH_I18N[loc], `SMART_PATH_I18N missing "${loc}"`);
    for (const k of [
      'title', 'subtitle', 'waveLabel', 'progressLabel', 'nextStepLabel', 'upcomingLabel',
      'startBtn', 'otherStepBtn', 'openMatrixBtn', 'closeLabel', 'typeVocab', 'typeMicroRule',
      'typeTense', 'typeGrammarRef', 'typeCollection', 'typeIrregular', 'typeSpoken',
      'typeExam', 'vocabDesc', 'examDesc', 'allDoneTitle', 'allDoneDesc',
    ]) {
      assert.ok(typeof s?.[k] === 'string' && s[k].trim().length > 0, `SMART_PATH_I18N.${loc}.${k} missing`);
      assert.equal(s[k].includes('\uFFFD'), false);
    }
  }
  assert.equal(SMART_PATH_I18N.ru.subtitle, 'Это умное продвижение по курсу (рекомендуется)');
  assert.equal(SMART_PATH_WAVE_TARGETS.A1[0], 25, 'A1 starts with 25-word micro-wave');
  assert.equal(SMART_PATH_WAVE_TARGETS.A1[1], 50, 'A1 Wave 2 targets 50 words');
  assert.equal(SMART_PATH_WAVE_TARGETS.A1.length, 50, 'A1 has 50 micro-waves up to 1250 words');
  assert.equal(SMART_PATH_WAVE_TARGETS.A1[49], 1250, 'A1 ends at 1250 words');
  assert.equal(SMART_PATH_WAVE_TARGETS.A2[49], 2554, 'A2 ends at full Elementary (2554 words)');
  assert.equal(SMART_PATH_WAVE_TARGETS.B1[49], 3680, 'B1 ends at Elementary + half Intermediate (3680 words)');
  assert.equal(SMART_PATH_WAVE_TARGETS.B2[49], 4803, 'B2 ends at full Elementary + Intermediate (4803 words)');
  assert.equal(SMART_PATH_WAVE_TARGETS.C1[49], 6433, 'C1 ends at full main dictionary (6433 words)');

  // Fresh user (0 mastered words): starts with A1 Wave 1 targeting 25 words and interleaves without stacking micro-rules
  global.localStorage.clear();
  const plan0 = buildSmartPathPlan(wordsData, 'ru');
  assert.equal(plan0.levelId, 'A1');
  assert.equal(plan0.currentWave, 1);
  assert.equal(plan0.totalWaves, 50);
  assert.equal(plan0.currentStep?.stepType, 'vocab');
  assert.equal(plan0.currentStep?.targetWords, 25);
  assert.ok(Array.isArray(plan0.upcomingSteps) && plan0.upcomingSteps.length >= 10);
  assert.ok(plan0.upcomingSteps.some((st) => st.stepType !== 'vocab'), 'Wave 1 interleaves non-vocab steps right after 20 words');
  assert.ok(plan0.currentStep?.linkTarget?.targetType);
  // Ensure no two consecutive micro_rule steps and no two consecutive vocab steps in the upcoming roadmap
  for (let i = 1; i < plan0.upcomingSteps.length; i++) {
    assert.notEqual(
      plan0.upcomingSteps[i - 1].stepType === 'micro_rule' && plan0.upcomingSteps[i].stepType === 'micro_rule',
      true,
      `Micro-rules should not appear back-to-back at index ${i}`
    );
    assert.notEqual(
      plan0.upcomingSteps[i - 1].stepType === 'vocab' && plan0.upcomingSteps[i].stepType === 'vocab',
      true,
      `Vocab steps should not appear back-to-back at index ${i}`
    );
  }

  // User with 25 mastered words: Wave 1 vocab is satisfied, so Smart Path advances immediately into Wave 1 micro-rule
  const { getEffectiveUserId } = await import('../frontend/services/api.js');
  const prog25 = {};
  for (let i = 0; i < 25; i++) {
    prog25[wordsData[i].id] = { mastered: true, known: true, inputCorrect: 1 };
  }
  global.localStorage.setItem(`progress_${getEffectiveUserId()}`, JSON.stringify(prog25));
  const plan25 = buildSmartPathPlan(wordsData, 'ru');
  assert.equal(plan25.levelId, 'A1');
  assert.equal(plan25.totalMastered, 25);
  assert.equal(plan25.currentStep?.stepType, 'micro_rule', 'At 25 mastered words, next step pivots to Wave 1 micro-rule');
  assert.equal(plan25.currentStep?.requiresAdUnlock, true, 'Locked micro-rule requires high-eCPM Rewarded Ad for free user');
  assert.equal(plan25.currentWave, 1);

  // Unlocking Wave 1 micro-rule via Rewarded Ad clears requiresAdUnlock
  const firstRuleId = Number(plan25.currentStep.id.split(':')[1]);
  global.localStorage.setItem('myduo_microrules_unlocked', JSON.stringify([firstRuleId]));
  const plan25Unlocked = buildSmartPathPlan(wordsData, 'ru');
  assert.equal(plan25Unlocked.currentStep?.requiresAdUnlock, false, 'Unlocked micro-rule requires no ad');

  // Completing Wave 1 micro-rule does NOT shift rule #2 back into Wave 1 — advances cleanly to Wave 2 (50 words)
  global.localStorage.setItem('myduo_microrules_done', JSON.stringify([firstRuleId]));
  const planAfterWave1 = buildSmartPathPlan(wordsData, 'ru');
  assert.equal(planAfterWave1.currentWave, 2, 'After finishing Wave 1 vocab + rule, advances cleanly to Wave 2');
  assert.equal(planAfterWave1.currentStep?.stepType, 'vocab');
  assert.equal(planAfterWave1.currentStep?.targetWords, 50);

  // SmartPathModal uses high-eCPM REWARDED_PACKS ad (showLanguagePackRewardedAd) for locked steps
  const smartModalSrc = fs.readFileSync(path.resolve('frontend/components/modals/SmartPathModal.js'), 'utf8');
  assert.ok(smartModalSrc.includes('AdService.showLanguagePackRewardedAd'), 'SmartPathModal uses high-eCPM rewarded video ad');

  // Popular Verbs Action vs Stative toggle & 36-locale labels
  const { STATIVE_VERBS_SET, VERB_FILTER_I18N } = await import('../frontend/services/collectionsService.js');
  assert.ok(STATIVE_VERBS_SET.size >= 45 && STATIVE_VERBS_SET.has('know') && STATIVE_VERBS_SET.has('belong') && STATIVE_VERBS_SET.has('prefer'));
  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    const vf = VERB_FILTER_I18N[loc];
    assert.ok(vf?.all && vf?.action && vf?.stative && vf?.stativeHint, `VERB_FILTER_I18N missing keys for "${loc}"`);
  }

  // Another step switches to a distinct activity type
  const altPlan = buildSmartPathPlan(wordsData, 'ru', { skipOffset: 1 });
  assert.notEqual(altPlan.currentStep?.id, planAfterWave1.currentStep?.id);

  // Verify Compass wink animation hooks on hub open (light & dark theme safe)
  const indexHtmlSrc = fs.readFileSync(path.resolve('frontend/index.html'), 'utf8');
  const mainCssSrc = fs.readFileSync(path.resolve('frontend/assets/css/main.css'), 'utf8');
  assert.ok(indexHtmlSrc.includes('hub-dock-btn-compass'), 'index.html applies hub-dock-btn-compass class');
  assert.ok(
    mainCssSrc.includes('hubCompassWinkLight') && mainCssSrc.includes('hubCompassWinkDark'),
    'main.css defines light and dark Compass wink animations'
  );
});

test('Startup ES Module Graph Integrity: all static imports and named exports resolve cleanly', () => {
  const baseDir = path.resolve('frontend');
  const indexHtmlPath = path.join(baseDir, 'index.html');
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  const scriptMatches = [...html.matchAll(/<script[^>]*type="module"[^>]*>([\s\S]*?)<\/script>/g)];
  assert.ok(scriptMatches.length > 0, 'index.html has module script');

  const visited = new Set();
  const queue = [];

  function extractImports(code, filePath) {
    const importRegex = /import\s+(?:(\*\s+as\s+\w+)|(\{[\s\S]*?\})|(\w+))(?:\s*,\s*(?:(\{[\s\S]*?\})|(\w+)))?\s+from\s+['"]([^'"]+)['"]/g;
    let m;
    while ((m = importRegex.exec(code)) !== null) {
      const spec = m[6];
      const bracePart = m[2] || m[4];
      const names = [];
      if (bracePart) {
        const inner = bracePart.slice(1, -1);
        for (const part of inner.split(',')) {
          const cleaned = part.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
          if (!cleaned) continue;
          const origName = cleaned.split(/\s+as\s+/)[0].trim();
          if (origName) names.push(origName);
        }
      }
      queue.push({ fromFile: filePath, specifier: spec, names });
    }
    const bareRegex = /import\s+['"]([^'"]+)['"]/g;
    while ((m = bareRegex.exec(code)) !== null) {
      queue.push({ fromFile: filePath, specifier: m[1], names: [] });
    }
    const dynamicRegex = /\b(?:import|lazyMod|lazyLayoutMod)\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((m = dynamicRegex.exec(code)) !== null) {
      queue.push({ fromFile: filePath, specifier: m[1], names: [] });
    }
  }

  for (const m of scriptMatches) extractImports(m[1], indexHtmlPath);

  const errors = [];
  while (queue.length > 0) {
    const { fromFile, specifier, names } = queue.shift();
    const cleanSpec = specifier.split('?')[0].split('#')[0];
    if (!cleanSpec.startsWith('.')) continue;

    const resolved = path.resolve(path.dirname(fromFile), cleanSpec);
    if (!fs.existsSync(resolved)) {
      errors.push(`Missing file: ${specifier} (from ${path.relative(baseDir, fromFile)})`);
      continue;
    }

    const content = fs.readFileSync(resolved, 'utf8');
    for (const name of names) {
      if (name === '*' || name === 'default') continue;
      const exportRegex = new RegExp(
        `export\\s+(?:async\\s+)?(?:function|const|let|var|class)\\s+${name}\\b|` +
        `export\\s*\\{[^}]*\\b(?:as\\s+)?${name}\\b[^}]*\\}`
      );
      if (!exportRegex.test(content)) {
        errors.push(`Missing export '${name}' in ${path.relative(baseDir, resolved)} (imported by ${path.relative(baseDir, fromFile)})`);
      }
    }

    if (!visited.has(resolved)) {
      visited.add(resolved);
      extractImports(content, resolved);
    }
  }

  assert.equal(errors.length, 0, `ES module graph errors:\n${errors.join('\n')}`);
  assert.ok(visited.size >= 50, `Expected full module graph (>=50 modules), checked ${visited.size}`);
});

test('Cloud Achievements Sync: micro-rules, tenses, grammar ref, spoken, CEFR exams & collections survive reinstall', async () => {
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = {
    get length() { return store.size; },
    key: (i) => Array.from(store.keys())[i] ?? null,
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(String(k), String(v)); },
    removeItem: (k) => { store.delete(String(k)); },
    clear: () => { store.clear(); },
  };
  try {
    const apiMod = await import('../frontend/services/api.js');
    const fbMod = await import('../frontend/services/firebase.js');
    assert.equal(typeof fbMod.saveUserAchievementsFirestore, 'function');
    assert.equal(typeof apiMod.collectLocalAchievementsSnapshot, 'function');
    assert.equal(typeof apiMod.mergeAchievementsSnapshots, 'function');
    assert.equal(typeof apiMod.applyAchievementsSnapshotToLocal, 'function');

    // Simulate user learning progress before reinstall
    localStorage.setItem('myduo_microrules_done', JSON.stringify([1, 2, 5, 14]));
    localStorage.setItem('myduo_microrules_quiz_done', JSON.stringify([1, 5]));
    localStorage.setItem('myduo_tenses_done', JSON.stringify(['present_simple', 'past_simple']));
    localStorage.setItem('myduo_grammar_ref_done', JSON.stringify(['prepositions:time', 'pronouns:matrix']));
    localStorage.setItem('myduo_spoken_practiced', JSON.stringify(['sp_1', 'sp_2']));
    localStorage.setItem('myduo_completed_collections', JSON.stringify(['numbers', 'finance_terms']));
    localStorage.setItem('myduo_cefr_exams_passed', JSON.stringify(['A1']));
    localStorage.setItem('myduo_milestone_highest_unlocked', '500');
    localStorage.setItem('myduo_story_0_unlocked', 'true');
    localStorage.setItem('myduo_milestone_story_100_completed', 'true');
    localStorage.setItem('myduo_time_best_clock', '9');
    localStorage.setItem('myduo_custom_collections', JSON.stringify([{ id: 'col_1', name: 'Work', wordIds: ['10', '20'] }]));

    const cloudBackup = apiMod.collectLocalAchievementsSnapshot();
    assert.deepEqual(cloudBackup.myduo_microrules_done.sort((a, b) => a - b), [1, 2, 5, 14]);
    assert.deepEqual(cloudBackup.myduo_cefr_exams_passed, ['A1']);
    assert.equal(cloudBackup.myduo_milestone_highest_unlocked, 500);
    assert.equal(cloudBackup.myduo_story_0_unlocked, true);

    // Simulate full reinstall (wiped localStorage) + new local rule #20 learned before cloud sync finishes
    localStorage.clear();
    localStorage.setItem('myduo_microrules_done', JSON.stringify([20]));
    localStorage.setItem('myduo_milestone_highest_unlocked', '100');

    const localAfterReinstall = apiMod.collectLocalAchievementsSnapshot();
    const merged = apiMod.mergeAchievementsSnapshots(localAfterReinstall, cloudBackup);
    apiMod.applyAchievementsSnapshotToLocal(merged);

    // Verify lossless union + max restore
    assert.deepEqual(JSON.parse(localStorage.getItem('myduo_microrules_done')).sort((a, b) => a - b), [1, 2, 5, 14, 20]);
    assert.deepEqual(JSON.parse(localStorage.getItem('myduo_microrules_quiz_done')).sort((a, b) => a - b), [1, 5]);
    assert.deepEqual(JSON.parse(localStorage.getItem('myduo_tenses_done')).sort(), ['past_simple', 'present_simple']);
    assert.deepEqual(JSON.parse(localStorage.getItem('myduo_grammar_ref_done')).sort(), ['prepositions:time', 'pronouns:matrix']);
    assert.deepEqual(JSON.parse(localStorage.getItem('myduo_spoken_practiced')).sort(), ['sp_1', 'sp_2']);
    assert.deepEqual(JSON.parse(localStorage.getItem('myduo_completed_collections')).sort(), ['finance_terms', 'numbers']);
    assert.deepEqual(JSON.parse(localStorage.getItem('myduo_cefr_exams_passed')), ['A1']);
    assert.equal(localStorage.getItem('myduo_milestone_highest_unlocked'), '500');
    assert.equal(localStorage.getItem('myduo_story_0_unlocked'), 'true');
    assert.equal(localStorage.getItem('myduo_milestone_story_100_completed'), 'true');
    assert.equal(localStorage.getItem('myduo_time_best_clock'), '9');
    assert.equal(JSON.parse(localStorage.getItem('myduo_custom_collections'))[0].wordIds.length, 2);
  } finally {
    globalThis.localStorage = prevStorage;
  }
});

test('Tense Matrix: Active (12 tenses) and Passive (8 active cells) include (+), (-), (?) and short answer examples', async () => {
  const { ACTIVE_MATRIX_EXAMPLES } = await import('../frontend/components/favorites/TenseConstructionsView.js');
  const { PASSIVE_MATRIX_CELLS } = await import('../frontend/components/favorites/passiveMatrixData.js');

  const expectedActiveIds = [
    'present_simple', 'past_simple', 'future_simple',
    'present_continuous', 'past_continuous', 'future_continuous',
    'present_perfect', 'past_perfect', 'future_perfect',
    'present_perfect_continuous', 'past_perfect_continuous', 'future_perfect_continuous',
  ];
  for (const id of expectedActiveIds) {
    const ex = ACTIVE_MATRIX_EXAMPLES[id];
    assert.ok(ex, `ACTIVE_MATRIX_EXAMPLES must define ${id}`);
    assert.ok(ex.pos && ex.pos.trim().length > 0, `${id} pos example required`);
    assert.ok(ex.neg && ex.neg.trim().length > 0, `${id} neg example required`);
    assert.ok(ex.ques && ex.ques.trim().endsWith('?'), `${id} ques example must end with ?`);
    assert.ok(ex.short && ex.short.includes('Yes,') && ex.short.includes('No,'), `${id} short answer must show Yes/No`);
  }

  let passiveActiveCount = 0;
  for (const [key, cell] of Object.entries(PASSIVE_MATRIX_CELLS)) {
    if (cell.notUsed) continue;
    passiveActiveCount++;
    const ex = cell.matrixExamples;
    assert.ok(ex, `PASSIVE_MATRIX_CELLS.${key} must define matrixExamples`);
    assert.ok(ex.pos && ex.pos.trim().length > 0, `passive ${key} pos required`);
    assert.ok(ex.neg && ex.neg.trim().length > 0, `passive ${key} neg required`);
    assert.ok(ex.ques && ex.ques.trim().endsWith('?'), `passive ${key} ques must end with ?`);
    assert.ok(ex.short && ex.short.includes('Yes,') && ex.short.includes('No,'), `passive ${key} short answer must show Yes/No`);
  }
  assert.equal(passiveActiveCount, 8, 'Expected 8 active Passive Matrix cells');
});

test('Daily News: toast #news-saved-toast cleans up on exit and timeout so no unstyled text lingers in body', () => {
  const src = fs.readFileSync(path.resolve('frontend/components/favorites/DailyNewsView.js'), 'utf8');
  assert.ok(src.includes('function clearNewsToast()'), 'DailyNewsView must define clearNewsToast()');
  assert.ok(src.includes('activeNewsToastRemoveTimer'), 'DailyNewsView must remove #news-saved-toast from DOM after hide transition');
  const stopMatch = src.match(/export function stopDailyNewsAudio\(\)\s*\{[\s\S]*?clearNewsToast\(\);/);
  const closeMatch = src.match(/export function closeNewsWordPopover\(\)\s*\{[\s\S]*?clearNewsToast\(\);/);
  assert.ok(stopMatch, 'stopDailyNewsAudio() must call clearNewsToast()');
  assert.ok(closeMatch, 'closeNewsWordPopover() must call clearNewsToast()');
});

test('Smart Course auto-return: completing any recommended step returns to Smart Course modal', () => {
  const indexHtmlSrc = fs.readFileSync(path.resolve('frontend/index.html'), 'utf8');
  assert.ok(indexHtmlSrc.includes('window._completeSmartPathStep = function'), 'index.html defines window._completeSmartPathStep');
  assert.ok(indexHtmlSrc.includes('window._cancelSmartPathReturn = function'), 'index.html defines window._cancelSmartPathReturn');
  assert.ok(
    /function removeHubFloatingFabs\(options = \{\}\)[\s\S]*?keepSmartPathModal = false[\s\S]*?if \(!keepSmartPathModal\)/.test(indexHtmlSrc) &&
    indexHtmlSrc.includes('removeHubFloatingFabs({ keepSmartPathModal: true })'),
    'removeHubFloatingFabs preserves #smart-path-modal-overlay during Hub re-renders'
  );
  assert.ok(
    /onNavigateLink:\s*\(target\)\s*=>\s*\{[\s\S]*?window\._showHubScreen = false;[\s\S]*?window\._navigateToTopicLink\(target\)/.test(indexHtmlSrc),
    'Smart Path onNavigateLink clears window._showHubScreen before navigating to step'
  );
  assert.ok(
    indexHtmlSrc.includes('function isSmartPathActiveOrOpen()') &&
    indexHtmlSrc.includes('_trainingRenderSeq'),
    'index.html guards background re-renders and async renderTrainingTab against Smart Path race conditions'
  );

  // Practice completion must prioritize wasSmartPathReturn BEFORE hasNavReturn()
  const favCompleteMatch = indexHtmlSrc.match(/const wasSmartPathReturn = Boolean\(window\._returnToSmartPath\);[\s\S]{0,400}popNavReturn\(\);/);
  assert.ok(favCompleteMatch, 'Favorite/collection practice completion checks wasSmartPathReturn before popNavReturn()');
  const firstSmartIdx = favCompleteMatch[0].indexOf('if (wasSmartPathReturn');
  const popIdx = favCompleteMatch[0].indexOf('popNavReturn()');
  assert.ok(firstSmartIdx >= 0 && firstSmartIdx < popIdx, 'wasSmartPathReturn branch precedes popNavReturn()');

  // Tab switch away from training cancels pending Smart Path return
  const tabSwitchMatch = indexHtmlSrc.match(/if \(tabName !== 'training'\) \{\s*window\._cancelSmartPathReturn\?\.\(\);\s*window\._returnToSmartPath = false;/);
  assert.ok(tabSwitchMatch, 'Switching tabs away from training clears Smart Path return state');

  const viewFiles = [
    'frontend/components/favorites/MicroRulesView.js',
    'frontend/components/favorites/TenseConstructionsView.js',
    'frontend/components/favorites/GrammarReferenceView.js',
    'frontend/components/favorites/NumberAudioTrainerView.js',
    'frontend/components/favorites/TimeTrainerView.js',
    'frontend/components/favorites/LevelMatrixView.js',
  ];
  for (const relPath of viewFiles) {
    const src = fs.readFileSync(path.resolve(relPath), 'utf8');
    assert.ok(src.includes('_completeSmartPathStep'), `${relPath} must call window._completeSmartPathStep on completion`);
    assert.ok(src.includes('_cancelSmartPathReturn'), `${relPath} must cancel Smart Path timer on Back/Retry`);
  }

  // Micro-Rules last quiz answer must keep card expanded and NOT auto-jump back to Smart Path
  const microRulesSrc = fs.readFileSync(path.resolve('frontend/components/favorites/MicroRulesView.js'), 'utf8');
  const quizCompleteStart = microRulesSrc.indexOf('function checkAndCompleteRuleQuiz(');
  const quizCompleteEnd = microRulesSrc.indexOf("rootEl.querySelectorAll('[data-mr-quiz-opt]')", quizCompleteStart);
  assert.ok(quizCompleteStart >= 0 && quizCompleteEnd > quizCompleteStart, 'MicroRulesView defines checkAndCompleteRuleQuiz');
  const quizCompleteSlice = microRulesSrc.slice(quizCompleteStart, quizCompleteEnd);
  assert.equal(quizCompleteSlice.includes('_completeSmartPathStep'), false, 'checkAndCompleteRuleQuiz must NOT auto-return to Smart Path');
  assert.ok(quizCompleteSlice.includes('expandedDoneSet.add(ruleId)'), 'checkAndCompleteRuleQuiz must keep rule card expanded');
  assert.equal(quizCompleteSlice.includes('expandedDoneSet.delete(ruleId)'), false, 'checkAndCompleteRuleQuiz must NOT collapse completed rule card');

  // Pressing Android Back from Smart Path step restores Smart Path modal and syncs cloud progress
  const smartRestoreStart = indexHtmlSrc.indexOf("label: 'main_hub_smart_path'");
  const smartRestoreSlice = indexHtmlSrc.slice(smartRestoreStart, smartRestoreStart + 1200);
  assert.ok(smartRestoreSlice.includes('pushUserDataToCloud'), 'main_hub_smart_path restore must sync cloud progress');
  assert.ok(smartRestoreSlice.includes('window._openSmartPathModal'), 'main_hub_smart_path restore must reopen Smart Path modal');
});

test('Cloud Progress Recovery & Guard: monotonic merge, multi-page /progress/* pagination, and no empty overwrite before hydration', async () => {
  const prevStorage = globalThis.localStorage;
  const prevFetch = globalThis.fetch;
  const store = new Map();
  globalThis.localStorage = {
    get length() { return store.size; },
    key(i) { return Array.from(store.keys())[i] ?? null; },
    getItem(k) { return store.has(String(k)) ? store.get(String(k)) : null; },
    setItem(k, v) { store.set(String(k), String(v)); },
    removeItem(k) { store.delete(String(k)); },
    clear() { store.clear(); },
  };

  try {
    const {
      mergeWordProgressEntry,
      loadFullUserDataFirestore,
      saveBulkProgressFirestore,
    } = await import('../frontend/services/firebase.js');
    const apiMod = await import('../frontend/services/api.js');

    // 1. Monotonic merge preserves mastered state & higher counters
    const merged = mergeWordProgressEntry(
      { mastered: true, known: true, inputCorrect: 2, quizCorrect: 4, stage: 'mastered', masteredAt: 1000, lastPracticed: 2000 },
      { mastered: false, inputCorrect: 0, quizCorrect: 1, stage: 'quiz', needsTestRepeat: true, lastPracticed: 5000 }
    );
    assert.equal(merged.mastered, true, 'Mastered flag must never regress');
    assert.equal(merged.stage, 'mastered', 'Mastered stage must never regress');
    assert.equal(merged.needsTestRepeat, false, 'Mastered word must clear needsTestRepeat');
    assert.equal(merged.inputCorrect, 2);
    assert.equal(merged.quizCorrect, 4);
    assert.equal(merged.lastPracticed, 5000);
    assert.equal(merged.masteredAt, 1000);

    // 2. Paginated /users/{uid}/progress recovery & auto-heal of smaller /data/progress
    const uid = 'TestUserUid1234567890ABCD';
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ user_id: uid, sub: uid, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    const mockJwt = `${header}.${payload}.`;
    localStorage.setItem('myduo_firebase_user', JSON.stringify({ id: uid, idToken: mockJwt, expiresAt: Date.now() + 3600000 }));
    localStorage.setItem('myduo_current_user', JSON.stringify({ id: uid, firebaseUid: uid, email: 'test@example.com', name: 'Test', idToken: mockJwt }));

    const patchUrls = [];
    const makeSubDoc = (wordId) => ({
      name: `projects/english-breakfast-181ba/databases/(default)/documents/users/${uid}/progress/${wordId}`,
      fields: { mastered: { booleanValue: true }, inputCorrect: { integerValue: '1' }, seenInCards: { booleanValue: true } },
    });

    globalThis.fetch = async (url, opts = {}) => {
      const u = String(url);
      const method = String(opts.method || 'GET').toUpperCase();
      if (method === 'PATCH') {
        patchUrls.push(u);
        return { ok: true, status: 200, json: async () => ({}) };
      }
      if (u.includes(`/users/${uid}/progress`) && !u.includes('pageToken=page2')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            documents: Array.from({ length: 25 }, (_, idx) => makeSubDoc(`w_${idx + 1}`)),
            nextPageToken: 'page2',
          }),
        };
      }
      if (u.includes(`/users/${uid}/progress`) && u.includes('pageToken=page2')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            documents: [makeSubDoc('w_26'), makeSubDoc('w_27')],
          }),
        };
      }
      if (u.includes(`/users/${uid}/data`)) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            documents: [{
              name: `projects/english-breakfast-181ba/databases/(default)/documents/users/${uid}/data/progress`,
              fields: { progressJson: { stringValue: JSON.stringify({ w_1: { mastered: true, inputCorrect: 1 } }) } },
            }],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };

    // Empty bulk save is skipped
    const beforeEmptyPatch = patchUrls.length;
    await saveBulkProgressFirestore(uid, {});
    assert.equal(patchUrls.length, beforeEmptyPatch, 'saveBulkProgressFirestore must ignore empty {} map');

    // pushUserDataToCloud before hydration must NOT write /data/progress
    apiMod.resetCloudHydrationStateForTests();
    assert.equal(apiMod.isCloudHydratedForUid(uid), false);
    apiMod.pushUserDataToCloud(uid, null, true);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(patchUrls.some((u) => u.includes('/data/progress')), false, 'pushUserDataToCloud must skip before hydration');

    // loadFullUserDataFirestore reads all paginated /progress/* pages (27 > 20 cap)
    const full = await loadFullUserDataFirestore(uid);
    assert.equal(Object.keys(full.progress).length, 27, 'All 27 paginated /progress/* words must load');
    assert.equal(full.bulkProgressKeyCount, 1);

    // fetchUserDataFromCloud recovers all 27 into localStorage and heals /data/progress in Firestore
    await apiMod.fetchUserDataFromCloud(uid);
    await new Promise((r) => setTimeout(r, 20));
    const restoredLocal = JSON.parse(localStorage.getItem(`progress_${uid}`) || '{}');
    assert.equal(Object.keys(restoredLocal).length, 27, 'fetchUserDataFromCloud restores all 27 words locally');
    assert.equal(apiMod.isCloudHydratedForUid(uid), true);
    assert.ok(patchUrls.some((u) => u.includes('/data/progress')), 'Auto-heal PATCHes recovered map back to /data/progress');
  } finally {
    globalThis.localStorage = prevStorage;
    globalThis.fetch = prevFetch;
  }
});

test('loadFullUserDataFirestore & loadUserProgressFirestore skip legacy /progress/* once /data/progress is stamped legacyMerged: true', async () => {
  const prevStorage = globalThis.localStorage;
  const prevFetch = globalThis.fetch;
  try {
    const store = new Map();
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear(),
    };

    const uid = 'uid_migrated_skip_legacy';
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ user_id: uid, sub: uid, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    const mockJwt = `${header}.${payload}.`;
    localStorage.setItem('myduo_firebase_user', JSON.stringify({ id: uid, idToken: mockJwt, expiresAt: Date.now() + 3600000 }));
    localStorage.setItem('myduo_current_user', JSON.stringify({ id: uid, firebaseUid: uid, email: 'migrated@example.com', name: 'Migrated', idToken: mockJwt }));
    let savedBody = null;
    const requestedUrls = [];

    globalThis.fetch = async (url, opts = {}) => {
      const s = String(url);
      requestedUrls.push(s);
      if (opts && opts.method === 'PATCH' && s.includes(`/users/${uid}/data/progress`)) {
        savedBody = JSON.parse(opts.body);
        return { ok: true, status: 200, json: async () => ({}) };
      }
      if (s.includes(`/users/${uid}/data`)) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            documents: [{
              name: `projects/english-breakfast-181ba/databases/(default)/documents/users/${uid}/data/progress`,
              fields: {
                progressJson: { stringValue: JSON.stringify({ w_1: { mastered: true, inputCorrect: 1 } }) },
                legacyMerged: { booleanValue: true },
              },
            }],
          }),
        };
      }
      if (s.includes(`/users/${uid}/progress`)) {
        throw new Error('Legacy /progress/* subcollection must NOT be queried when legacyMerged is true');
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };

    const fbMod = await import('../frontend/services/firebase.js');
    await fbMod.saveBulkProgressFirestore(uid, { w_1: { mastered: true, inputCorrect: 1 } });
    assert.equal(savedBody?.fields?.legacyMerged?.booleanValue, true, 'saveBulkProgressFirestore must stamp legacyMerged: true');

    const full = await fbMod.loadFullUserDataFirestore(uid);
    assert.equal(full.legacyProgressMerged, true);
    assert.equal(Object.keys(full.progress).length, 1);

    const progOnly = await fbMod.loadUserProgressFirestore(uid);
    assert.equal(Object.keys(progOnly).length, 1);

    assert.equal(
      requestedUrls.some((u) => u.includes(`/users/${uid}/progress`)),
      false,
      'Must never query legacy /progress/* subcollection once legacyMerged: true'
    );
  } finally {
    globalThis.localStorage = prevStorage;
    globalThis.fetch = prevFetch;
  }
});

test('Irregular verbs cleanup & small-card layout + Quiz audio overlap protection', async () => {
  const irregWords = wordsData.filter((w) => w.category === 'Irregular verbs');
  const slashVerbs = irregWords.filter((w) => String(w.word || '').includes('/'));
  assert.equal(slashVerbs.length, 1, 'Only "be was/were been" keeps a slash among irregular verbs');
  assert.equal(slashVerbs[0].word, 'be was/were been');

  const bustVerbs = irregWords.filter((w) => /^bust\b/i.test(String(w.word || '')));
  assert.equal(bustVerbs.length, 1, 'bust appears only once in Irregular verbs');
  assert.equal(bustVerbs[0].word, 'bust bust bust');

  const ivpSrc = fs.readFileSync(path.resolve('frontend/components/favorites/IrregularVerbsPacksView.js'), 'utf8');
  assert.equal(ivpSrc.includes('ivp-verb-trans'), false, 'Small irregular verb cards must not render transcriptions');
  assert.ok(ivpSrc.includes('.ivp-verb-main.is-long .ivp-row-actions') && ivpSrc.includes('order: -1'), 'Long irregular verbs lift audio/fav buttons above the 3 forms row');

  const audioSrc = fs.readFileSync(path.resolve('frontend/services/audioService.js'), 'utf8');
  const tcSrc = fs.readFileSync(path.resolve('frontend/components/training/TrainingCard.js'), 'utf8');
  const audioMod = await import('../frontend/services/audioService.js');
  assert.equal(typeof audioMod.stopWordPlayback, 'function', 'audioService exports stopWordPlayback');
  assert.ok(audioSrc.includes('wordAudioPending') && audioSrc.includes('activeWordAudioElements'), 'audioService tracks pending & playing elements');
  assert.ok(tcSrc.includes('stopWordPlayback()'), 'TrainingCard stops lingering word playback on card render/advance');
  assert.ok(tcSrc.includes('window.__trainingRenderToken !== capturedToken'), 'onNextAfterSpeech aborts stale card timers');

  // Consonants quiz: no invisible spacer element that could start a wrapped row and shift it right
  assert.equal(tcSrc.includes('consonants-word-spacer'), false, 'Consonant quiz rows must not contain a wrapping spacer element');

  // Word Blocks: one tile per unique letter; repeated letters keep their tile until the last occurrence
  const wbSrc = fs.readFileSync(path.resolve('frontend/components/exercises/WordBlocksExercise.js'), 'utf8');
  assert.ok(wbSrc.includes('uniqueLetterChars') && wbSrc.includes('settleTileAfterCorrect'), 'Word Blocks builds unique tiles and keeps repeated-letter tiles in pool');
});

test('UX & Content Fixes (1-8): exam threshold, smart level selector, days/months audio test, button radius, numeric distractors, eggs cleanup, collection batch loop, bookish/parenthetical removal', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');

  // 1. CEFR exam threshold: >= 94% and <= 3 errors
  const { isCefrExamPassed, CEFR_EXTRA_I18N } = await import('../frontend/components/favorites/levelMatrixData.js');
  assert.equal(isCefrExamPassed(47, 50), true, '47/50 (94%, 3 mistakes) must pass');
  assert.equal(isCefrExamPassed(46, 50), false, '46/50 (92%, 4 mistakes) must fail');
  assert.equal(isCefrExamPassed(44, 50), false, '44/50 (88%) must fail');
  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    const desc = CEFR_EXTRA_I18N[loc]?.examFailDesc || '';
    assert.ok(desc.includes('94'), `CEFR_EXTRA_I18N.${loc}.examFailDesc must reference 94%`);
    assert.equal(desc.includes('80'), false, `CEFR_EXTRA_I18N.${loc}.examFailDesc must not reference 80%`);
  }

  // 2. Smart Course level selector & no auto-switch after passing A1 exam
  global.localStorage.clear();
  const { savePassedCefrExam } = await import('../frontend/components/favorites/levelMatrixData.js');
  const { buildSmartPathPlan, setSelectedSmartPathLevel } = await import('../frontend/services/smartPathService.js');
  const { SMART_PATH_I18N } = await import('../frontend/components/modals/SmartPathModal.js');
  savePassedCefrExam('A1');
  const planAfterA1Pass = buildSmartPathPlan(wordsData, 'ru');
  assert.equal(planAfterA1Pass.levelId, 'A1', 'Smart Course must stay on A1 after passing A1 exam unless user switches');
  setSelectedSmartPathLevel('A2');
  assert.equal(buildSmartPathPlan(wordsData, 'ru').levelId, 'A2');
  setSelectedSmartPathLevel('A1');
  assert.equal(buildSmartPathPlan(wordsData, 'ru').levelId, 'A1');
  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    assert.ok(SMART_PATH_I18N[loc]?.levelDoneTitle, `SMART_PATH_I18N.${loc}.levelDoneTitle missing`);
    assert.ok(SMART_PATH_I18N[loc]?.nextLevelBtn, `SMART_PATH_I18N.${loc}.nextLevelBtn missing`);
    assert.equal(SMART_PATH_I18N[loc].levelDoneTitle.includes('\uFFFD'), false);
    assert.equal(SMART_PATH_I18N[loc].nextLevelBtn.includes('\uFFFD'), false);
  }
  const smartModalSrc = fs.readFileSync(path.resolve('frontend/components/modals/SmartPathModal.js'), 'utf8');
  assert.ok(smartModalSrc.includes('data-smart-level'), 'SmartPathModal renders level selector buttons');

  // 3. Days & Months audio listening test + 36-locale strings + button wiring
  const {
    NUMBER_AUDIO_TRAINER_I18N,
    DAYS_OF_WEEK_LABELS_I18N,
    MONTHS_LABELS_I18N,
    buildNumberAudioQuestions,
  } = await import('../frontend/components/favorites/NumberAudioTrainerView.js');
  for (const loc of SUPPORTED_LOCALE_CODES) {
    const s = NUMBER_AUDIO_TRAINER_I18N[loc];
    for (const k of ['daysTitle', 'monthsTitle', 'listenDayPrompt', 'listenMonthPrompt', 'audioTestBtn']) {
      assert.ok(typeof s?.[k] === 'string' && s[k].trim().length > 0, `NUMBER_AUDIO_TRAINER_I18N.${loc}.${k} missing`);
      assert.equal(s[k].includes('\uFFFD'), false);
    }
    assert.equal(DAYS_OF_WEEK_LABELS_I18N[loc]?.length, 7, `DAYS_OF_WEEK_LABELS_I18N.${loc} must have 7 items`);
    assert.equal(MONTHS_LABELS_I18N[loc]?.length, 12, `MONTHS_LABELS_I18N.${loc} must have 12 items`);
  }
  const dayQs = buildNumberAudioQuestions('days_of_week', null, 'ru');
  assert.equal(dayQs.length, 7);
  for (const q of dayQs) assert.equal(new Set(q.choices).size, 4);
  const monthQs = buildNumberAudioQuestions('months', null, 'ru');
  assert.equal(monthQs.length, 12);
  assert.ok(monthQs.some((q) => q.spoken === 'may' && q.display === 'Май'), 'May in Months test must display Май, not мочь');
  for (const q of monthQs) assert.equal(new Set(q.choices).size, 4);
  const favViewSrc = fs.readFileSync(path.resolve('frontend/components/favorites/FavoritesView.js'), 'utf8');
  const indexHtmlSrc = fs.readFileSync(path.resolve('frontend/index.html'), 'utf8');
  assert.ok(favViewSrc.includes('start-fav-audio-test-btn') && indexHtmlSrc.includes('onStartAudioTest'), 'FavoritesView and index.html wire days/months audio test');

  // 4. Add Word modal bottom buttons have identical border-radius: 18px
  const dictViewSrc = fs.readFileSync(path.resolve('frontend/components/dictionary/DictionaryView.js'), 'utf8');
  assert.ok(
    dictViewSrc.includes('id="add-word-cancel-btn"') &&
    /id="add-word-cancel-btn"[^>]*border-radius:\s*18px/.test(dictViewSrc) &&
    /id="add-word-submit-btn"[^>]*border-radius:\s*18px/.test(dictViewSrc),
    'Add word modal cancel and submit buttons share border-radius: 18px'
  );

  // 5. Numeric words excluded as distractors in non-numeric quiz rounds
  const { isNumericQuizWord, BUILTIN_COLLECTIONS_DEF } = await import('../frontend/services/collectionsService.js');
  assert.equal(isNumericQuizWord({ word: 'thirty', translation: 'Тридцать, 30' }), true);
  assert.equal(isNumericQuizWord({ word: 'first', translation: 'Первый, 1-й' }), true);
  assert.equal(isNumericQuizWord({ word: 'hundred', translation: 'Сто, 100' }), true);
  assert.equal(isNumericQuizWord({ word: 'apple', translation: 'яблоко' }), false);
  assert.equal(isNumericQuizWord({ word: 'sprint', translation: 'спринт (короткий рабочий цикл в Agile обычно 1-2 недели)' }), false);
  const tcSrc = fs.readFileSync(path.resolve('frontend/components/training/TrainingCard.js'), 'utf8');
  const leSrc = fs.readFileSync(path.resolve('frontend/components/LessonEngine.js'), 'utf8');
  assert.ok(tcSrc.includes('isNumericQuizWord') && leSrc.includes('isNumericQuizWord'), 'Both TrainingCard and LessonEngine guard against numeric distractors');

  // 6. Remove plural 'eggs', keep singular 'egg'; remove plural 'vehicles', keep singular 'vehicle'
  assert.equal(wordsData.some((w) => w.id === 6874 || /^eggs$/i.test(w.word)), false, 'words.json must not contain plural eggs');
  assert.equal(wordsData.some((w) => w.id === 1408 && /^egg$/i.test(w.word)), true, 'words.json must keep singular egg');
  assert.equal(wordsData.some((w) => w.id === 3888 || /^vehicles$/i.test(w.word)), false, 'words.json must not contain plural vehicles');
  assert.equal(wordsData.some((w) => w.id === 4542 && /^vehicle$/i.test(w.word)), true, 'words.json must keep singular vehicle');
  const foodDef = BUILTIN_COLLECTIONS_DEF.find((c) => c.id === 'food');
  assert.ok(foodDef && foodDef.wordKeys.includes('egg') && !foodDef.wordKeys.includes('eggs'), 'food collection includes egg and not eggs');

  // 7. Continuous 10-word batch loop in collections before returning to origin
  assert.ok(
    indexHtmlSrc.includes('remainingInCollection') &&
    /remainingInCollection\.length > 0[\s\S]{0,1600}favoritePracticeMethod = 'cards'/.test(indexHtmlSrc),
    'Collection practice continues next 10-word batch in cards mode until all collection words are mastered'
  );

  // 8. Bookish and parenthetical forms removed from dictionary & grammar reference
  assert.equal(wordsData.some((w) => w.id === 2263 || /^beneath$/i.test(w.word)), false, 'beneath removed from words.json');
  const { PREPOSITIONS_GROUPS } = await import('../frontend/components/favorites/prepositionsData.js');
  const { PRONOUNS_GROUPS } = await import('../frontend/components/favorites/pronounsData.js');
  const { CONJUNCTIONS_SECTIONS } = await import('../frontend/components/favorites/conjunctionsData.js');
  const allGrammarItems = [
    ...PREPOSITIONS_GROUPS.flatMap((g) => g.items || []),
    ...PRONOUNS_GROUPS.flatMap((g) => g.items || []),
    ...CONJUNCTIONS_SECTIONS.flatMap((s) => s.items || (s.groups || []).flatMap((g) => g.items || [])),
  ];
  assert.equal(allGrammarItems.some((it) => /\(|\)/.test(it.word)), false, 'No grammar item heading contains parentheses');
  for (const removed of ['atop', 'beneath', 'upon', 'vis-à-vis', 'notwithstanding', 'save', 'in lieu of', 'whomever', 'inasmuch as', 'lest']) {
    assert.equal(allGrammarItems.some((it) => it.word === removed), false, `Bookish item "${removed}" removed from grammar reference`);
  }
  const prepSrc = fs.readFileSync(path.resolve('frontend/components/favorites/prepositionsData.js'), 'utf8');
  assert.equal(/amongst/i.test(prepSrc), false, 'prepositionsData.js must not mention amongst');
});

test('Gate Batch 2: Story dialogue split (36 locales), multi-word Pattern rule, sticky matrix column, trainable vocab caps, and on-demand site stats', async () => {
  const { SUPPORTED_LOCALE_CODES } = await import('../frontend/config/locales.js');
  // 1. At the Store (milestone 200 / storyFull200) split across English & all 36 locales
  const storyModalSrc = fs.readFileSync(path.resolve('frontend/components/modals/MilestoneStoryModal.js'), 'utf8');
  assert.ok(
    storyModalSrc.includes('"— It\'s twenty-five."') &&
    storyModalSrc.includes('"— I\'ll take it."') &&
    !storyModalSrc.includes("It's twenty-five. I'll take it."),
    'MilestoneStoryModal splits price and buyer reply into separate lines'
  );
  const { STORY_TRANSLATIONS } = await import('../frontend/components/modals/storyTranslations.js');
  for (const loc of SUPPORTED_LOCALE_CODES) {
    const arr = STORY_TRANSLATIONS[loc]?.storyFull200;
    assert.ok(Array.isArray(arr) && arr.length === 9, `STORY_TRANSLATIONS.${loc}.storyFull200 must have 9 lines`);
    for (const line of arr) {
      assert.equal(String(line).includes('\uFFFD'), false, `STORY_TRANSLATIONS.${loc}.storyFull200 has replacement char`);
    }
  }
  assert.deepEqual(STORY_TRANSLATIONS.ru.storyFull200.slice(-2), ['— Двадцать пять.', '— Я возьму.']);
  assert.deepEqual(STORY_TRANSLATIONS.pt.storyFull200.slice(-2), ['— Vinte e cinco.', '— Eu levo.']);

  // 2. Multi-word phrases always become 'Pattern' (frontend + backend)
  const dailyNewsSrc = fs.readFileSync(path.resolve('frontend/components/favorites/DailyNewsView.js'), 'utf8');
  assert.ok(dailyNewsSrc.includes("isMultiWord ? 'Pattern' : 'News'"), 'DailyNewsView classifies multi-word phrases as Pattern');

  const backendWordsPath = path.resolve('backend/src/api/words.js');
  if (fs.existsSync(backendWordsPath)) {
    const backendWordsSrc = fs.readFileSync(backendWordsPath, 'utf8');
    assert.equal(backendWordsSrc.includes("if (wordsCount === 3 || w.includes('/'))"), false, 'Backend must not classify 3-word phrases as Irregular verbs');
    const normMatch = backendWordsSrc.match(/function normalizeVocabularyCategory\([\s\S]*?\n\}/);
    assert.ok(normMatch, 'normalizeVocabularyCategory exists in backend/src/api/words.js');
    const normalizeVocabularyCategory = new Function(`${normMatch[0]}; return normalizeVocabularyCategory;`)();
    assert.equal(normalizeVocabularyCategory('middle of nowhere', 'B2', 'News'), 'Pattern');
    assert.equal(normalizeVocabularyCategory('middle of nowhere', 'B2', 'Irregular verbs'), 'Pattern');
    assert.equal(normalizeVocabularyCategory('serendipity', 'C1', 'Advanced'), 'Advanced');
  }

  const { setEntitlement, clearEntitlement } = await import('../frontend/services/proState.js');
  const { addCustomWord } = await import('../frontend/services/api.js');
  const origLs = globalThis.localStorage;
  const origFetch = globalThis.fetch;
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
  try {
    setEntitlement({ active: true, source: 'play', verifiedAt: Date.now() });
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          word: {
            id: 'custom_test_1',
            word: 'middle of nowhere',
            translation: 'в глуши',
            category: 'Irregular verbs',
            level: 'B2',
            transcription: '/fake/',
          },
        },
      }),
    });
    const res = await addCustomWord({ word: 'middle of nowhere', translation: 'в глуши', category: 'News', notes: 'News' });
    assert.equal(res?.word?.category, 'Pattern', 'addCustomWord enforces Pattern for multi-word phrase even if server returns Irregular verbs');
    assert.equal(res?.word?.level, '', 'Pattern custom word has empty level');
  } finally {
    globalThis.fetch = origFetch;
    clearEntitlement();
    globalThis.localStorage = origLs;
  }

  // 3. Sticky first column in Pronouns Matrix and Tense Matrix
  const grefSrc = fs.readFileSync(path.resolve('frontend/components/favorites/GrammarReferenceView.js'), 'utf8');
  const tenseSrc = fs.readFileSync(path.resolve('frontend/components/favorites/TenseConstructionsView.js'), 'utf8');
  assert.ok(
    /\.gref-matrix-table\s*\{[\s\S]*border-collapse:\s*separate/.test(grefSrc) &&
    /\.gref-matrix-rowhead\s*\{[\s\S]*position:\s*sticky/.test(grefSrc),
    'GrammarReferenceView Pronouns matrix pins first column with sticky positioning'
  );
  assert.ok(
    /\.tc-matrix-table\s*\{[\s\S]*border-collapse:\s*separate/.test(tenseSrc) &&
    /\.tc-matrix-rowhead\s*\{[\s\S]*position:\s*sticky/.test(tenseSrc),
    'TenseConstructionsView Tense matrix pins first column with sticky positioning'
  );

  // 4. Trainable vocabulary exclusions (Advanced excludes 19 FUNCTIONAL_GRAMMAR_WORDS -> 1618 trainable after lemma cleanup)
  const wordsData = JSON.parse(fs.readFileSync(path.resolve('frontend/assets/data/words.json'), 'utf8'));
  const { isExcludedFromConveyor } = await import('../frontend/services/api.js');
  const { computeLevelReadiness } = await import('../frontend/components/favorites/levelMatrixData.js');
  const { buildSmartPathPlan } = await import('../frontend/services/smartPathService.js');
  const trainableAdvCount = wordsData.filter((w) => w.category === 'Advanced' && !isExcludedFromConveyor(w)).length;
  const c1Readiness = computeLevelReadiness('C1', wordsData, 'ru');
  const c1AdvBlock = c1Readiness.blocks.find((b) => b.id === 'vocab:Advanced');
  assert.ok(c1AdvBlock, 'C1 readiness includes vocab:Advanced block');
  assert.equal(c1AdvBlock.target, trainableAdvCount, 'vocab:Advanced target matches trainable Advanced count (excludes functional words)');
  assert.equal(trainableAdvCount, 1618, 'Trainable Advanced words count equals 1618');
  const tinyWords = wordsData.slice(0, 50);
  const tinyPlan = buildSmartPathPlan(tinyWords, 'ru', { forceLevel: 'A1' });
  const tinySteps = [tinyPlan.currentStep, ...(tinyPlan.upcomingSteps || [])].filter(Boolean);
  const tinyFirstVocab = tinySteps.find((s) => s.stepType === 'vocab');
  assert.ok(!tinyFirstVocab || tinyFirstVocab.targetWords <= 50, 'Smart Path clamps vocab target to available trainable words');

  // 6. On-demand site stats refresh, no-store Firestore fetch & PRO purchase deduplication
  const firebaseSrc = fs.readFileSync(path.resolve('frontend/services/firebase.js'), 'utf8');
  const settingsSrc = fs.readFileSync(path.resolve('frontend/components/settings/SettingsView.js'), 'utf8');
  const ga4SyncSrc = fs.readFileSync(path.resolve('scripts/sync_ga4_report.mjs'), 'utf8');
  const proSvcSrc = fs.readFileSync(path.resolve('frontend/services/proService.js'), 'utf8');
  assert.ok(
    /getSiteStatsSummaryFirestore[\s\S]*cache:\s*'no-store'[\s\S]*getGa4CountryReportFirestore[\s\S]*cache:\s*'no-store'/.test(firebaseSrc),
    'firebase.js disables HTTP caching when fetching site statistics'
  );
  assert.ok(
    settingsSrc.includes('eb-site-stats-refresh-btn') &&
    settingsSrc.includes('eb-site-stats-gh-cfg-btn') &&
    settingsSrc.includes('sync_ga4_stats.yml/dispatches') &&
    settingsSrc.includes('data-ga4-sort') &&
    settingsSrc.includes('eb-ga4-kpi-grid'),
    'SettingsView site stats modal exposes manual refresh, workflow dispatch, KPI strip, and sortable columns'
  );
  assert.equal(settingsSrc.includes('settings-secret-stats-trigger'), false, 'SettingsView must remove bottom #settings-secret-stats-trigger');
  assert.equal(settingsSrc.includes('English Breakfast v386.0'), false, 'SettingsView must remove bottom English Breakfast v386.0 label');
  assert.ok(
    /id="settings-profile-email-trigger"/.test(settingsSrc) &&
    /querySelector\('#settings-profile-email-trigger'\)[\s\S]*statsTapCount >= 5[\s\S]*openSiteStatsModal\(\)/.test(settingsSrc),
    'SettingsView must wire the 5-tap openSiteStatsModal trigger to #settings-profile-email-trigger'
  );
  assert.ok(
    !ga4SyncSrc.includes("name: 'ecommercePurchases'") &&
    /PRO Purchases[\s\S]*metrics:\s*\[\{\s*name:\s*'totalUsers'\s*\}\]/.test(ga4SyncSrc) &&
    !/inListFilter[\s\S]*metrics:\s*\[\{\s*name:\s*'eventCount'/.test(ga4SyncSrc),
    'scripts/sync_ga4_report.mjs deduplicates PRO purchases via totalUsers instead of raw eventCount/ecommercePurchases'
  );
  assert.ok(
    !proSvcSrc.includes("trackEvent('in_app_purchase'") &&
    !/already_owned[\s\S]{0,300}pro_purchase_success/.test(proSvcSrc),
    'proService.js avoids emitting duplicate in_app_purchase or purchase events on restore'
  );

  // 7. Option A UI & SmartPathModal progressive level lock across 36 locales
  const lmViewSrc = fs.readFileSync(path.resolve('frontend/components/favorites/LevelMatrixView.js'), 'utf8');
  assert.ok(
    lmViewSrc.includes('evaluateLevelExamEligibility') &&
    lmViewSrc.includes("'pro_warn'") &&
    lmViewSrc.includes("'locked'"),
    'LevelMatrixView implements Option A hybrid gating (locked for Free, pro_warn for PRO)'
  );
  const { SMART_PATH_I18N } = await import('../frontend/components/modals/SmartPathModal.js');
  for (const loc of [...SUPPORTED_LOCALE_CODES, 'pt-br', 'es-mx']) {
    const hint = SMART_PATH_I18N[loc]?.levelLockedHint;
    assert.ok(typeof hint === 'string' && hint.trim().length > 0, `SMART_PATH_I18N.${loc}.levelLockedHint missing`);
    assert.equal(hint.includes('\uFFFD'), false);
  }
  const smartModalSrc = fs.readFileSync(path.resolve('frontend/components/modals/SmartPathModal.js'), 'utf8');
  assert.ok(
    smartModalSrc.includes('data-smart-locked') &&
    smartModalSrc.includes('smart-path-lock-hint'),
    'SmartPathModal locks unreached CEFR level tabs until prior exam is passed or PRO is active'
  );

  // 8. Unlocked story modal omits "in Favorites" / "в Избранном" across all 36 locales
  const { UNLOCKED_STORY_MODAL_I18N } = await import('../frontend/components/modals/MilestoneStoryModal.js');
  for (const loc of SUPPORTED_LOCALE_CODES) {
    const msg = UNLOCKED_STORY_MODAL_I18N[loc]?.msg;
    assert.ok(typeof msg === 'string' && msg.includes('{title}'), `UNLOCKED_STORY_MODAL_I18N.${loc}.msg must include {title}`);
    assert.equal(msg.includes('\uFFFD'), false);
    assert.equal(/в Избранном|in Favorites/i.test(msg), false, `UNLOCKED_STORY_MODAL_I18N.${loc}.msg must not reference Favorites`);
  }
});

test('syncRemoteVocabularyUpdates: prevents +1 index shift when remote update is prepended and verifies word identity', async () => {
  const { applyRemoteVocabularyUpdates } = await import('../frontend/services/api.js');

  const wordsList = [
    { id: 6873, word: 'fish', translation: 'рыба, ловить рыбу', transcription: 'fɪʃ', category: 'Elementary', level: 'A1' },
    { id: 6875, word: 'shoes', translation: 'туфли, обувь', transcription: 'ʃuːz', category: 'Elementary', level: 'A1' },
    { id: 6881, word: 'deer', translation: 'олень, лань', transcription: 'dɪə', category: 'Elementary', level: 'A2' },
    { id: 6882, word: 'dolphin', translation: 'дельфин', transcription: 'ˈdɒlfɪn', category: 'Elementary', level: 'A2' },
    { id: 6926, word: 'waterfall', translation: 'водопад', transcription: 'ˈwɔː.tə.fɔːl', category: 'Elementary', level: 'A2' },
    { id: 6927, word: 'chilly', translation: 'прохладный, зябкий', transcription: 'ˈtʃɪl.i', category: 'Intermediate', level: 'B1' },
  ];

  // Reproduce the exact scenario where id 6874 ('eggs') was removed locally but remained in Firestore updates
  const remoteUpdates = {
    '6874': { id: 6874, word: 'eggs', translation: 'яйца', transcription: 'eɡz', category: 'Elementary', level: 'A1' },
    '6875': { id: 6875, word: 'shoes', translation: 'туфли, обувь' },
    '6881': { id: 6881, word: 'deer', translation: 'олень, лань' },
    '6882': { id: 6882, word: 'dolphin', translation: 'дельфин' },
    '6926': { id: 6926, word: 'waterfall', translation: 'водопад' },
    '6927': { id: 6927, word: 'chilly', translation: 'прохладный, зябкий' },
  };

  applyRemoteVocabularyUpdates(wordsList, remoteUpdates, 'ru');

  const byWord = new Map(wordsList.map((w) => [w.word, w]));
  assert.equal(byWord.get('deer').translation, 'олень, лань', 'deer must keep oлень translation with zero +1 shift');
  assert.equal(byWord.get('dolphin').translation, 'дельфин', 'dolphin must keep дельфин translation');
  assert.equal(byWord.get('waterfall').translation, 'водопад', 'waterfall must keep водопад translation with zero +1 shift');
  assert.equal(byWord.get('chilly').translation, 'прохладный, зябкий', 'chilly must keep прохладный, зябкий translation');

  // Guard: mismatched ID must NOT overwrite another word's translation
  applyRemoteVocabularyUpdates(wordsList, {
    '6881': { id: 6881, word: 'dolphin', translation: 'дельфин (обновл.)' },
  }, 'ru');
  assert.equal(byWord.get('deer').translation, 'олень, лань', 'mismatched ID update must not overwrite deer');
  assert.equal(byWord.get('dolphin').translation, 'дельфин (обновл.)', 'mismatched ID update falls back to matching word');

  const yearEntry = wordsData.find((w) => w.word === 'year');
  assert.ok(yearEntry, 'year must exist in words.json');
  assert.equal(yearEntry.translation, 'год', 'year must have exact translation "год"');
  const andEntry = wordsData.find((w) => w.id === 3826 && w.word === 'and');
  assert.ok(andEntry, 'and (3826) must exist in words.json');
  assert.equal(andEntry.translation, 'и', 'and must have exact translation "и"');
  const fatherEntry = wordsData.find((w) => w.id === 1338 && w.word === 'father');
  assert.ok(fatherEntry, 'father (1338) must exist in words.json');
  assert.equal(fatherEntry.translation, 'отец', 'father must have exact translation "отец"');
  const herEntry = wordsData.find((w) => w.id === 3781 && w.word === 'her');
  assert.ok(herEntry, 'her (3781) must exist in words.json');
  assert.equal(herEntry.translation, 'её, ей', 'her must have exact translation "её, ей"');
  const ruShard = JSON.parse(fs.readFileSync(path.resolve('frontend/assets/data/words_lang/ru.json'), 'utf8'));
  assert.equal(ruShard['4562'], 'год', 'words_lang/ru.json entry 4562 (year) must equal "год"');
  assert.equal(Array.isArray(ruShard['3826']) ? ruShard['3826'][0] : ruShard['3826'], 'и', 'words_lang/ru.json entry 3826 (and) must equal "и"');
  assert.equal(ruShard['1338'], 'отец', 'words_lang/ru.json entry 1338 (father) must equal "отец"');
  assert.equal(Array.isArray(ruShard['3781']) ? ruShard['3781'][0] : ruShard['3781'], 'её, ей', 'words_lang/ru.json entry 3781 (her) must equal "её, ей"');

  const furEntry = wordsData.find((w) => w.id === 4464 && w.word === 'fur');
  assert.ok(furEntry, 'fur (4464) must exist in words.json');
  assert.equal(furEntry.translation, 'мех, шкура', 'fur must have exact translation "мех, шкура"');
  assert.equal(furEntry.translations.ru, undefined, 'fur must not have stale translations.ru override');
  assert.equal(furEntry.notes, undefined, 'fur must not have conflicting notes');
  assert.equal(furEntry.all_notes, undefined, 'fur must not have conflicting all_notes');
  assert.equal(ruShard['4464'], 'мех, шкура', 'words_lang/ru.json entry 4464 (fur) must equal "мех, шкура"');
  assert.equal(furEntry.translations.uk, 'хутро, шкура', 'fur uk translation');
  assert.equal(furEntry.translations.pl, 'futro', 'fur pl translation');
  assert.equal(furEntry.translations.cs, 'kožešina', 'fur cs translation');
  assert.equal(furEntry.translations.kk, 'үлбір, аң терісі', 'fur kk translation');
  assert.equal(furEntry.translations.bn, 'ফার, লোমশ চামড়া', 'fur bn translation');
  assert.equal(furEntry.translations.ja, '毛皮、ファー', 'fur ja translation');
  assert.equal(furEntry.translations.ko, '모피, 털가죽', 'fur ko translation');

  const apiSrc = fs.readFileSync(path.resolve('frontend/services/api.js'), 'utf8');
  assert.ok(
    apiSrc.includes("const WORDS_CACHE_VERSION = 'v433_fur_fix_7554';"),
    'WORDS_CACHE_VERSION must be bumped to invalidate poisoned localStorage caches'
  );
});

test('Sync Resilience & Progress Sharding: bloat stripping, compaction, multi-shard save/load, network grace, and monthly XP exclusion', async () => {
  const prevStorage = globalThis.localStorage;
  const prevFetch = globalThis.fetch;
  const prevWin = globalThis.window;

  const store = new Map();
  globalThis.localStorage = {
    get length() { return store.size; },
    key(i) { return Array.from(store.keys())[i] ?? null; },
    getItem(k) { return store.has(String(k)) ? store.get(String(k)) : null; },
    setItem(k, v) { store.set(String(k), String(v)); },
    removeItem(k) { store.delete(String(k)); },
    clear() { store.clear(); },
  };

  const dispatched = [];
  globalThis.window = {
    dispatchEvent: (ev) => {
      dispatched.push(ev);
      return true;
    },
  };

  try {
    const fbMod = await import('../frontend/services/firebase.js');
    const uid = 'TestShardUser1234567890AB';
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ user_id: uid, sub: uid, email_verified: true, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    const validJwt = `${header}.${payload}.`;

    localStorage.setItem('myduo_firebase_user', JSON.stringify({
      id: uid,
      idToken: validJwt,
      refreshToken: 'valid_refresh_tok',
      expiresAt: Date.now() + 3600000,
    }));
    localStorage.setItem('myduo_current_user', JSON.stringify({
      id: uid,
      firebaseUid: uid,
      email: 'shard@example.com',
      name: 'ShardTester',
      idToken: validJwt,
      refreshToken: 'valid_refresh_tok',
    }));

    // 1. mergeWordProgressEntry strips transport bloat fields
    const mergedClean = fbMod.mergeWordProgressEntry(
      { mastered: true, inputCorrect: 2, userId: 'u_old', route: 'progress', action: 'progress', xpDelta: 5 },
      { lastPracticed: 9999, method: 'input', isCorrect: true, wordId: 42, updatedAt: 12345 }
    );
    for (const bloatKey of ['userId', 'route', 'action', 'method', 'isCorrect', 'xpDelta', 'wordId', 'updatedAt']) {
      assert.equal(bloatKey in mergedClean, false, `mergeWordProgressEntry must strip bloat key ${bloatKey}`);
    }

    // 2. saveBulkProgressFirestore compacts and automatically shards huge maps (> 650 KB)
    const hugeMap = {};
    for (let i = 1; i <= 5000; i++) {
      hugeMap[String(i)] = {
        correct: 10,
        error: 0,
        quizCorrect: 4,
        pairsCorrect: 1,
        inputCorrect: 2,
        seenInCards: true,
        hardCount: 0,
        mastered: true,
        masteredAt: 1790000000000 + i,
        lastPracticed: 1795000000000 + i,
        lastReviewedAt: 1795000000000 + i,
        stage: 'mastered',
        needsTestRepeat: false,
        userId: 'u_bloat_should_be_stripped',
        route: 'progress',
        action: 'progress',
      };
    }

    const writtenDocs = new Map();
    globalThis.fetch = async (url, opts = {}) => {
      const u = String(url);
      const method = String(opts.method || 'GET').toUpperCase();
      if (method === 'PATCH' && u.includes(`/users/${uid}/data/progress`)) {
        const docName = u.split('/data/')[1].split('?')[0];
        const body = JSON.parse(opts.body);
        const jsonStr = body.fields.progressJson.stringValue;
        assert.ok(Buffer.byteLength(jsonStr, 'utf8') <= 850000, `${docName} shard must stay <= 850KB`);
        writtenDocs.set(docName, { name: `projects/x/databases/(default)/documents/users/${uid}/data/${docName}`, fields: body.fields });
        return { ok: true, status: 200, json: async () => ({}) };
      }
      if (u.includes(`/users/${uid}/data`)) {
        return { ok: true, status: 200, json: async () => ({ documents: Array.from(writtenDocs.values()) }) };
      }
      if (u.includes(`/users/${uid}/progress`)) {
        return { ok: true, status: 200, json: async () => ({ documents: [] }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };

    await fbMod.saveBulkProgressFirestore(uid, hugeMap);
    assert.ok(writtenDocs.has('progress'), 'Must write primary /data/progress shard');
    assert.ok(writtenDocs.has('progress_1'), 'Must spill >650KB progress into /data/progress_1 shard');
    assert.ok(dispatched.some((ev) => ev?.type === 'myduo:sync-recovered'), 'Successful write emits myduo:sync-recovered');

    const loadedFull = await fbMod.loadFullUserDataFirestore(uid);
    assert.equal(Object.keys(loadedFull.progress).length, 5000, 'loadFullUserDataFirestore must recombine all 5000 words from shards');

    // 3. Transient network failure during token refresh must NOT emit relogin sync-issue
    dispatched.length = 0;
    const expPayload = Buffer.from(JSON.stringify({ user_id: uid, sub: uid, exp: Math.floor(Date.now() / 1000) - 600 })).toString('base64url');
    const expiredJwt = `${header}.${expPayload}.`;
    localStorage.setItem('myduo_firebase_user', JSON.stringify({
      id: uid,
      idToken: expiredJwt,
      refreshToken: 'valid_refresh_tok',
      expiresAt: Date.now() - 600000,
    }));
    localStorage.setItem('myduo_current_user', JSON.stringify({
      id: uid,
      firebaseUid: uid,
      email: 'shard@example.com',
      name: 'ShardTester',
      idToken: expiredJwt,
      refreshToken: 'valid_refresh_tok',
    }));
    localStorage.setItem('myduo_auth_token', expiredJwt);

    let firestoreWriteAttempted = false;
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes('securetoken.googleapis.com')) {
        throw new Error('Network offline');
      }
      firestoreWriteAttempted = true;
      return { ok: false, status: 403, json: async () => ({}) };
    };

    const netRes = await fbMod.firestoreFetch(`https://firestore.googleapis.com/v1/projects/x/databases/(default)/documents/users/${uid}/data/settings`, {
      method: 'PATCH',
      body: JSON.stringify({ fields: {} }),
    });
    assert.equal(netRes.ok, false);
    assert.equal(firestoreWriteAttempted, false, 'Must not fire unauthenticated write when refresh failed due to network');
    assert.equal(dispatched.some((ev) => ev?.type === 'myduo:sync-issue'), false, 'Network refresh error must NOT emit relogin badge');

    // 4. reconcileAllTimeXpFirestore counts ONLY YYYY-Www weekly keys and ignores _month_ keys
    localStorage.setItem('myduo_firebase_user', JSON.stringify({
      id: uid,
      idToken: validJwt,
      refreshToken: 'valid_refresh_tok',
      expiresAt: Date.now() + 3600000,
    }));
    localStorage.setItem(`xp_${uid}_2026-W48`, '100');
    localStorage.setItem(`xp_${uid}_2026-W49`, '50');
    localStorage.setItem(`xp_${uid}_month_2026-12`, '150');

    let committedTotalXp = null;
    globalThis.fetch = async (url, opts = {}) => {
      const u = String(url);
      if (u.includes(`/leaderboard_alltime/${uid}`)) {
        return { ok: false, status: 404, json: async () => ({}) };
      }
      if (u.includes(':commit')) {
        const body = JSON.parse(opts.body);
        committedTotalXp = Number(body.writes?.[0]?.update?.fields?.totalXp?.integerValue);
        return { ok: true, status: 200, json: async () => ({}) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };

    await fbMod.reconcileAllTimeXpFirestore(uid, 'ShardTester', '');
    assert.equal(committedTotalXp, 150, 'reconcileAllTimeXpFirestore must sum only weekly keys (100+50=150) and ignore month key');
  } finally {
    globalThis.localStorage = prevStorage;
    globalThis.fetch = prevFetch;
    globalThis.window = prevWin;
  }
});

test('Regression Tasks 1, 2, 4, 5: Elves poll percentages, auth input hardening, instant startup, DailyNews instant heart', async () => {
  const { computePollPercentages, adjustPollCountsForVoteChange, MILESTONE_STORIES } = await import('../frontend/components/modals/MilestoneStoryModal.js');

  // Task 1: Elves Poll percentages sum to 100 and never expose raw counts
  assert.deepEqual(computePollPercentages([0, 0, 0, 0]), [0, 0, 0, 0]);
  const split3 = computePollPercentages([1, 1, 1, 0]);
  assert.equal(split3.reduce((a, b) => a + b, 0), 100);
  assert.deepEqual(computePollPercentages([5, 3, 2, 0]), [50, 30, 20, 0]);
  assert.ok(MILESTONE_STORIES[2], 'MILESTONE_STORIES[2] (Elves) must exist');
  assert.equal(MILESTONE_STORIES[2].isProOnly, false);
  assert.equal(MILESTONE_STORIES[2].isAdUnlockable, true);

  // Changing poll answer shifts user vote without inflating total count
  const firstVote = adjustPollCountsForVoteChange({ opt_0: 4, opt_1: 3, opt_2: 2, opt_3: 0 }, null, 0);
  assert.deepEqual(firstVote, { opt_0: 5, opt_1: 3, opt_2: 2, opt_3: 0 });
  const changedVote = adjustPollCountsForVoteChange(firstVote, 0, 3);
  assert.deepEqual(changedVote, { opt_0: 4, opt_1: 3, opt_2: 2, opt_3: 1 });
  const soloChanged = adjustPollCountsForVoteChange({ opt_0: 1, opt_1: 0, opt_2: 0, opt_3: 0 }, 0, 2);
  assert.deepEqual(soloChanged, { opt_0: 0, opt_1: 0, opt_2: 1, opt_3: 0 });

  // Elves cover image proportions match Aladdin cover image proportions
  const readWebpDims = (relPath) => {
    const buf = fs.readFileSync(path.resolve(relPath));
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const bits = buf.readUInt32LE(21);
      return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
    }
    return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
  };
  const aladdinDims = readWebpDims('frontend/assets/images/aladdin_and_the_magic_lamp.webp');
  const elvesDims = readWebpDims('frontend/assets/images/elves_and_the_shoemaker.webp');
  assert.ok(
    Math.abs((elvesDims.w / elvesDims.h) - (aladdinDims.w / aladdinDims.h)) < 0.002,
    `Elves cover aspect ratio (${elvesDims.w}x${elvesDims.h}) must match Aladdin (${aladdinDims.w}x${aladdinDims.h})`
  );

  const modalSrc = fs.readFileSync(path.resolve('frontend/components/modals/MilestoneStoryModal.js'), 'utf8');
  assert.ok(modalSrc.includes('const pcts = computePollPercentages(countsArr);'), 'renderPollResults uses computePollPercentages');
  assert.ok(modalSrc.includes('<span class="story-poll-bar-pct">${pct}%</span>'), 'poll bar renders percentages only');
  assert.ok(modalSrc.includes('id="story-poll-change-btn"'), 'poll results render change-answer button');
  assert.ok(modalSrc.includes('getStoryPollStrings('), 'poll resolves localized strings');
  assert.equal(/\$\{countsArr\[idx\]\}|\$\{totalVotes\}/.test(modalSrc), false, 'poll must not render raw vote counts');

  // LevelMatrixView Back button matches mode pills rounding (border-radius: 999px)
  const lmViewSrc = fs.readFileSync(path.resolve('frontend/components/favorites/LevelMatrixView.js'), 'utf8');
  assert.match(lmViewSrc, /\.lm-back-btn\s*\{[^}]*border-radius:\s*999px;/, '.lm-back-btn must use pill border-radius: 999px matching .lm-mode-pills');

  // Dictionary notes (including lamb) have no leading comma, and getWordNotes sanitizes legacy leading commas
  const { getWordNotes } = await import('../frontend/services/i18n.js');
  const lambEntry = wordsData.find((w) => w.id === 4338 || w.word === 'lamb');
  assert.ok(lambEntry, 'lamb must exist in words.json');
  assert.equal(lambEntry.notes, 'мясо молодого барана');
  assert.equal(getWordNotes({ id: 999999, word: 'test', notes: ', мясо молодого барана' }, 'ru'), 'мясо молодого барана');
  assert.equal(getWordNotes({ id: 999999, word: 'test', all_notes: { uk: ", м'ясо молодого барана" } }, 'uk'), "м'ясо молодого барана");

  // Task 2: AuthModal input hardening
  const authSrc = fs.readFileSync(path.resolve('frontend/components/auth/AuthModal.js'), 'utf8');
  assert.match(authSrc, /<input[^>]*id="auth-email"[^>]*maxlength="254"/, 'Auth email must allow RFC 5321 max 254 chars');
  assert.equal(/<input[^>]*id="auth-email"[^>]*maxlength="40"/.test(authSrc), false, 'Auth email must NOT be capped at 40 chars');
  assert.ok(authSrc.includes('cleanEmailInput'), 'AuthModal must normalize/strip whitespace via cleanEmailInput');
  assert.ok(authSrc.includes('isSubmitting'), 'AuthModal must guard against double-submit');
  assert.ok(authSrc.includes("autocomplete', 'new-password'") || authSrc.includes('new-password'), 'Register tab must use new-password autocomplete');
  assert.ok(authSrc.includes('password.trim().length === 0') || authSrc.includes('!password.trim()'), 'AuthModal must reject whitespace-only passwords');

  // Task 4: Instant local-first startup
  const indexSrc = fs.readFileSync(path.resolve('frontend/index.html'), 'utf8');
  assert.ok(indexSrc.includes('loadData({ awaitCloud: false })'), 'Startup must render local data without blocking on cloud sync');
  assert.ok(indexSrc.includes('function syncCloudDataInBackground()') || indexSrc.includes('async function syncCloudDataInBackground()'), 'Startup must sync cloud data in background');

  // Task 5: DailyNews instant favorite heart with lemma lookup & background sync
  const newsSrc = fs.readFileSync(path.resolve('frontend/components/favorites/DailyNewsView.js'), 'utf8');
  assert.ok(newsSrc.includes('findExistingWordInSnapshot'), 'DailyNewsView must resolve dictionary lemmas before saving/toggling');
  assert.ok(newsSrc.includes('backgroundSync: true'), 'DailyNewsView must pass backgroundSync: true for instant heart toggle');
});

test('Regression Task 3: Firebase deadRefreshToken circuit breaker stops 400 USER_NOT_FOUND & 403 PATCH loops', async () => {
  const prevStorage = globalThis.localStorage;
  const prevFetch = globalThis.fetch;
  const prevWin = globalThis.window;

  const store = new Map();
  globalThis.localStorage = {
    get length() { return store.size; },
    key(i) { return Array.from(store.keys())[i] ?? null; },
    getItem(k) { return store.has(String(k)) ? store.get(String(k)) : null; },
    setItem(k, v) { store.set(String(k), String(v)); },
    removeItem(k) { store.delete(String(k)); },
    clear() { store.clear(); },
  };

  const dispatched = [];
  globalThis.window = {
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: (ev) => {
      dispatched.push(ev);
      return true;
    },
  };

  let fbMod;
  try {
    fbMod = await import('../frontend/services/firebase.js');
    const uid = 'u_dead';
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const expPayload = Buffer.from(JSON.stringify({ user_id: uid, sub: uid, exp: Math.floor(Date.now() / 1000) - 600 })).toString('base64url');
    const expiredJwt = `${header}.${expPayload}.`;

    localStorage.setItem('myduo_firebase_user', JSON.stringify({
      id: uid,
      idToken: expiredJwt,
      refreshToken: 'dead_tok_user_not_found',
      expiresAt: Date.now() - 600000,
    }));
    localStorage.setItem('myduo_current_user', JSON.stringify({
      id: uid,
      firebaseUid: uid,
      email: 'dead@example.com',
      name: 'DeadTokenUser',
      idToken: expiredJwt,
      refreshToken: 'dead_tok_user_not_found',
    }));
    localStorage.setItem('myduo_auth_token', expiredJwt);

    let secureTokenCalls = 0;
    let firestoreCalls = 0;
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes('securetoken.googleapis.com')) {
        secureTokenCalls++;
        return {
          ok: false,
          status: 400,
          json: async () => ({ error: { message: 'USER_NOT_FOUND' } }),
        };
      }
      if (u.includes('firestore.googleapis.com')) {
        firestoreCalls++;
        return { ok: false, status: 403, json: async () => ({}) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };

    const url = `https://firestore.googleapis.com/v1/projects/x/databases/(default)/documents/users/${uid}/data/settings`;
    const res1 = await fbMod.firestoreFetch(url, { method: 'PATCH', body: '{}' });
    const res2 = await fbMod.firestoreFetch(url, { method: 'PATCH', body: '{}' });

    assert.equal(res1.ok, false, 'First firestoreFetch must fail cleanly');
    assert.equal(res2.ok, false, 'Second firestoreFetch must fail cleanly');
    assert.equal(secureTokenCalls, 1, 'deadRefreshToken circuit breaker must allow at most 1 securetoken request for a permanently rejected refresh token');
    assert.equal(firestoreCalls, 0, 'Must make 0 unauthenticated PATCH calls to Firestore after dead refresh token');
    assert.ok(
      dispatched.some((ev) => ev?.name === 'myduo:sync-issue' && ev?.detail?.kind === 'relogin')
        || dispatched.some((ev) => ev?.type === 'myduo:sync-issue' && ev?.detail?.kind === 'relogin'),
      'Must emit myduo:sync-issue with kind relogin'
    );
  } finally {
    if (fbMod && typeof fbMod.logoutFirebase === 'function') {
      fbMod.logoutFirebase();
    }
    globalThis.localStorage = prevStorage;
    globalThis.fetch = prevFetch;
    globalThis.window = prevWin;
  }
});

test('GrammarReferenceView group mini-test persists in-progress state across re-renders & clears on retry', async () => {
  const prevStorage = globalThis.localStorage;
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;

  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };

  function makeInteractiveContainer() {
    let html = '';
    const listeners = { opt: [], next: [], retry: [] };
    const rebuildListeners = () => {
      listeners.opt = [];
      listeners.next = [];
      listeners.retry = [];
      for (const m of html.matchAll(/data-gtest-opt="([^"]+)"/g)) {
        const attr = m[1];
        listeners.opt.push({
          getAttribute: (n) => (n === 'data-gtest-opt' ? attr : null),
          addEventListener: function (ev, fn) {
            if (ev === 'click') this._click = fn;
          },
          click() {
            if (this._click) this._click();
          },
        });
      }
      for (const m of html.matchAll(/data-gtest-next="([^"]+)"/g)) {
        const attr = m[1];
        listeners.next.push({
          getAttribute: (n) => (n === 'data-gtest-next' ? attr : null),
          addEventListener: function (ev, fn) {
            if (ev === 'click') this._click = fn;
          },
          click() {
            if (this._click) this._click();
          },
        });
      }
      for (const m of html.matchAll(/data-gtest-retry="([^"]+)"/g)) {
        const attr = m[1];
        listeners.retry.push({
          getAttribute: (n) => (n === 'data-gtest-retry' ? attr : null),
          addEventListener: function (ev, fn) {
            if (ev === 'click') this._click = fn;
          },
          click() {
            if (this._click) this._click();
          },
        });
      }
    };
    return {
      isConnected: true,
      get innerHTML() {
        return html;
      },
      set innerHTML(v) {
        html = String(v);
        rebuildListeners();
      },
      querySelector: () => null,
      querySelectorAll: (sel) => {
        if (sel === '[data-gtest-opt]') return listeners.opt;
        if (sel === '[data-gtest-next]') return listeners.next;
        if (sel === '[data-gtest-retry]') return listeners.retry;
        return [];
      },
    };
  }

  let currentContainer = makeInteractiveContainer();
  globalThis.document = {
    querySelector: (sel) => (sel === '#app-content' ? currentContainer : null),
    querySelectorAll: () => [],
  };
  globalThis.window = {
    localStorage: globalThis.localStorage,
    trackScreen: () => {},
  };

  try {
    const {
      renderGrammarReferenceView,
      loadGrammarRefQuizStateMap,
      saveGrammarRefQuizState,
    } = await import('../frontend/components/favorites/GrammarReferenceView.js');

    // 1. Fresh render starts at 1 / 32
    renderGrammarReferenceView('pronouns', '#app-content', { initialGroup: 'matrix' });
    assert.ok(currentContainer.innerHTML.includes('1 / 32'), 'Initial matrix quiz must start at 1 / 32');

    // 2. Answer 5 questions via opt + next (first 3 correct, next 2 arbitrary)
    let expectedScore = 0;
    for (let i = 0; i < 5; i++) {
      const savedBefore = loadGrammarRefQuizStateMap()['pronouns:matrix'];
      const optBtns = currentContainer.querySelectorAll('[data-gtest-opt]');
      assert.equal(optBtns.length, 4, 'Each matrix question must have 4 options');
      if (i < 3 && savedBefore?.questions?.[i]) {
        const q = savedBefore.questions[i];
        const correctIdx = q.options.indexOf(q.answer);
        optBtns[correctIdx >= 0 ? correctIdx : 0].click();
        if (correctIdx >= 0) expectedScore += 1;
      } else {
        optBtns[0].click();
      }
      const savedAfterOpt = loadGrammarRefQuizStateMap()['pronouns:matrix'];
      assert.equal(savedAfterOpt.checked, true, `Question ${i + 1} must persist checked=true immediately after choosing option`);
      const nextBtns = currentContainer.querySelectorAll('[data-gtest-next]');
      assert.equal(nextBtns.length, 1, 'Next button must render after answering');
      nextBtns[0].click();
    }
    const savedAt6 = loadGrammarRefQuizStateMap()['pronouns:matrix'];
    assert.equal(savedAt6.idx, 5, 'Saved index must be 5 (6 / 32)');
    assert.equal(savedAt6.checked, false, 'After advancing, checked must be false');
    assert.ok(currentContainer.innerHTML.includes('6 / 32'), 'UI must show 6 / 32');
    const scoreAt6 = savedAt6.score;
    assert.ok(scoreAt6 >= expectedScore, 'Saved score must preserve answered score');

    // 3. Simulate leaving the screen & reopening app (fresh container + fresh renderGrammarReferenceView)
    currentContainer = makeInteractiveContainer();
    renderGrammarReferenceView('pronouns', '#app-content', { initialGroup: 'matrix' });
    assert.ok(currentContainer.innerHTML.includes('6 / 32'), 'Reopening Pronouns matrix must resume at 6 / 32 instead of resetting to 1 / 32');
    const restoredAfterReopen = loadGrammarRefQuizStateMap()['pronouns:matrix'];
    assert.equal(restoredAfterReopen.idx, 5);
    assert.equal(restoredAfterReopen.score, scoreAt6);

    // 4. Answer question 6 WITHOUT clicking Next -> reopening must restore checked state and Next button
    const opt6 = currentContainer.querySelectorAll('[data-gtest-opt]');
    const q6 = restoredAfterReopen.questions[5];
    const correct6 = q6.options.indexOf(q6.answer);
    opt6[correct6 >= 0 ? correct6 : 0].click();
    const expectedScore6 = scoreAt6 + (correct6 >= 0 ? 1 : 0);

    currentContainer = makeInteractiveContainer();
    renderGrammarReferenceView('pronouns', '#app-content', { initialGroup: 'matrix' });
    assert.ok(currentContainer.innerHTML.includes('6 / 32'), 'Reopening mid-question must stay on 6 / 32');
    assert.equal(currentContainer.querySelectorAll('[data-gtest-next]').length, 1, 'Reopening mid-question must keep Next button visible');
    assert.equal(loadGrammarRefQuizStateMap()['pronouns:matrix'].score, expectedScore6, 'Score from answered question must persist');
    assert.equal(loadGrammarRefQuizStateMap()['pronouns:matrix'].checked, true);

    // 5. Retry button clears saved state and restarts at 1 / 32
    const finishedState = loadGrammarRefQuizStateMap()['pronouns:matrix'];
    saveGrammarRefQuizState('pronouns:matrix', { ...finishedState, finished: true });
    currentContainer = makeInteractiveContainer();
    renderGrammarReferenceView('pronouns', '#app-content', { initialGroup: 'matrix' });
    const retryBtns = currentContainer.querySelectorAll('[data-gtest-retry]');
    assert.equal(retryBtns.length, 1, 'Finished quiz must render Retry button');
    retryBtns[0].click();
    assert.equal(loadGrammarRefQuizStateMap()['pronouns:matrix'], undefined, 'Retry must clear persisted state');
    assert.ok(currentContainer.innerHTML.includes('1 / 32'), 'Retry must restart quiz at 1 / 32');
  } finally {
    globalThis.localStorage = prevStorage;
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test('Pronouns GrammarReferenceView: no Widget btn, no 0/40 card pill, edge-to-edge card, and Back returns from Training before Smart Path', async () => {
  const prevStorage = globalThis.localStorage;
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;

  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };

  function makePracticeContainer() {
    let html = '';
    const practiceBtns = [];
    return {
      isConnected: true,
      get innerHTML() {
        return html;
      },
      set innerHTML(v) {
        html = String(v);
        practiceBtns.length = 0;
        for (const m of html.matchAll(/data-practice-group="([^"]+)"/g)) {
          const gId = m[1];
          practiceBtns.push({
            getAttribute: (n) => (n === 'data-practice-group' ? gId : null),
            addEventListener: function (ev, fn) {
              if (ev === 'click') this._click = fn;
            },
            click() {
              if (this._click) this._click();
            },
          });
        }
      },
      querySelector: () => null,
      querySelectorAll: (sel) => (sel === '[data-practice-group]' ? practiceBtns : []),
    };
  }

  const container = makePracticeContainer();
  globalThis.document = {
    querySelector: (sel) => (sel === '#app-content' ? container : null),
    querySelectorAll: () => [],
  };
  let syncedTab = null;
  globalThis.window = {
    localStorage: globalThis.localStorage,
    _activeTab: 'favorites',
    _syncActiveTabUi: (tab) => {
      syncedTab = tab;
      globalThis.window._activeTab = tab;
    },
    trackScreen: () => {},
  };

  try {
    const { renderGrammarReferenceView } = await import('../frontend/components/favorites/GrammarReferenceView.js');
    const { clearNavReturn, pushNavReturn, popNavReturn, hasNavReturn } = await import('../frontend/services/navigationStack.js');
    clearNavReturn();

    // 1. Pre-populate nav stack with Smart Path (simulating user entering Pronouns from Smart Path)
    let smartPathRestored = false;
    pushNavReturn({
      label: 'smart_path',
      restore: () => {
        smartPathRestored = true;
      },
    });

    // 2. Render Pronouns Matrix
    let startedColId = null;
    renderGrammarReferenceView('pronouns', '#app-content', {
      initialGroup: 'matrix',
      onStartPractice: (_words, colId) => {
        startedColId = colId;
        globalThis.window._activeTab = 'training';
      },
    });
    const htmlPronouns = container.innerHTML;
    assert.equal(htmlPronouns.includes('data-widget-group='), false, 'Pronouns must NOT render Widget button');
    assert.equal(htmlPronouns.includes('0 / 40'), false, 'Pronouns Matrix card must NOT render 0 / 40 pill');
    const matrixCardSlice = htmlPronouns.slice(htmlPronouns.indexOf('data-group-card="matrix"'));
    assert.equal(matrixCardSlice.includes('gref-progress-pill'), false, 'Pronouns Matrix card must NOT render .gref-progress-pill');
    assert.ok(htmlPronouns.includes('border-radius: 0;'), 'Mobile .gref-card must use border-radius: 0 edge-to-edge');
    assert.ok(htmlPronouns.includes('border-left: none;') && htmlPronouns.includes('border-right: none;'), 'Mobile .gref-card must drop left/right borders');

    // Also verify non-matrix Pronouns group omits Widget button and card progress pill
    renderGrammarReferenceView('pronouns', '#app-content', { initialGroup: 'demonstrative' });
    assert.equal(container.innerHTML.includes('data-widget-group='), false, 'Other Pronouns groups must NOT render Widget button');
    const demoCardSlice = container.innerHTML.slice(container.innerHTML.indexOf('data-group-card="demonstrative"'));
    assert.equal(demoCardSlice.includes('gref-progress-pill'), false, 'Other Pronouns groups must NOT render card .gref-progress-pill');

    // 3. Prepositions still keeps Widget button and card progress pill
    renderGrammarReferenceView('prepositions', '#app-content');
    assert.ok(container.innerHTML.includes('data-widget-group='), 'Prepositions must keep Widget button');
    const prepCardSlice = container.innerHTML.slice(container.innerHTML.indexOf('<section class="gref-card'));
    assert.ok(prepCardSlice.includes('gref-progress-pill'), 'Prepositions cards must keep .gref-progress-pill');

    // 4. Clicking Training inside Pronouns Matrix pushes Pronouns return BEFORE Smart Path
    renderGrammarReferenceView('pronouns', '#app-content', {
      initialGroup: 'matrix',
      onStartPractice: (_words, colId) => {
        startedColId = colId;
        globalThis.window._activeTab = 'training';
      },
    });
    const matrixPracticeBtns = container.querySelectorAll('[data-practice-group]');
    assert.equal(matrixPracticeBtns.length, 1);
    matrixPracticeBtns[0].click();
    assert.equal(startedColId, 'gref_pronouns_matrix');
    assert.equal(hasNavReturn(), true);

    // First Back press must restore Pronouns Matrix (NOT Smart Path)
    container.innerHTML = '<div>TRAINING</div>';
    popNavReturn();
    assert.equal(smartPathRestored, false, 'First Back press from Pronouns Training must NOT jump straight to Smart Path');
    assert.ok(container.innerHTML.includes('data-group-card="matrix"'), 'First Back press must restore Pronouns Matrix view');
    assert.equal(syncedTab, 'favorites', 'First Back press must sync origin tab back to favorites');

    // Second Back press now pops Smart Path cleanly
    popNavReturn();
    assert.equal(smartPathRestored, true, 'Second Back press must return to Smart Path');
    assert.equal(hasNavReturn(), false);
  } finally {
    globalThis.localStorage = prevStorage;
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});
