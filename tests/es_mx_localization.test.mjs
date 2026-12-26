import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { SUPPORTED_LOCALE_CODES, RTL_LOCALES } from '../frontend/config/locales.js';
import { getWordTranslation } from '../frontend/services/i18n.js';
import { getStarterDemoEdition } from '../frontend/services/newsService.js';

const ROOT = path.resolve('.');
const FRONTEND_DIR = path.join(ROOT, 'frontend');
const I18N_DIR = path.join(FRONTEND_DIR, 'assets', 'data', 'i18n_lang');
const WORDS_PATH = path.join(FRONTEND_DIR, 'assets', 'data', 'words.json');
const WORDS_LANG_DIR = path.join(FRONTEND_DIR, 'assets', 'data', 'words_lang');
const ANDROID_RES_DIR = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
const ANDROID_JAVA_DIR = path.join(ROOT, 'android', 'app', 'src', 'main', 'java', 'com', 'englishbreakfast', 'app');

const CYRILLIC_LOCALES = new Set(['ru', 'uk', 'bg', 'kk']);
const NEW_KEYS = [
  'auth_err_invalid_email',
  'auth_err_email_exists',
  'auth_err_invalid_credential',
  'auth_err_user_disabled',
  'ad_offline_notice',
  'wotd_card_sub',
  'wotd_meaning_sub',
  'wotd_touch_watch',
  'wotd_touch_flip',
];

const REQUIRED_ANDROID_STRINGS = [
  'reminder_channel_name',
  'reminder_channel_desc',
  'reminder_notif_title',
  'reminder_notif_word_of_day',
  'reminder_notif_fallback',
  'audio_channel_name',
  'audio_channel_desc',
  'audio_notif_fallback',
  'audio_action_pause',
  'audio_action_play',
  'audio_action_next',
  'rank_channel_name',
  'rank_channel_desc',
  'rank_overtaken_default',
  'rank_overtaken_body',
  'back_press_exit_toast',
  'share_chooser_title',
  'google_signin_not_ready',
  'google_signin_failed',
  'google_signin_network_error',
  'widget_empty_fav_title',
  'widget_empty_fav_translation',
  'widget_empty_fav_hint',
  'widget_starter_knowledge',
  'widget_starter_opportunity',
  'widget_starter_confidence',
  'widget_starter_inspiration',
  'widget_starter_success',
  'widget_starter_english',
];

function extractPlaceholders(str) {
  return (String(str || '').match(/\{[a-zA-Z0-9_]+\}/g) || []).sort().join(',');
}

function walkSourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'assets' || entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(full, out);
    } else if (/\.(js|html)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

test('36-Locale i18n_lang: exact parity, 0 U+FFFD, 0 Cyrillic leaks, 6-char password msg, and placeholder parity', () => {
  assert.equal(SUPPORTED_LOCALE_CODES.length, 36);
  const en = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'en.json'), 'utf8'));
  const enKeys = Object.keys(en);

  for (const code of SUPPORTED_LOCALE_CODES) {
    const fp = path.join(I18N_DIR, `${code}.json`);
    assert.ok(fs.existsSync(fp), `Missing shard ${code}.json`);
    const raw = fs.readFileSync(fp, 'utf8');
    assert.equal(raw.includes('\ufffd'), false, `${code}.json contains corrupted U+FFFD`);
    const data = JSON.parse(raw);

    for (const key of enKeys) {
      assert.ok(Object.prototype.hasOwnProperty.call(data, key), `${code}.json missing key "${key}"`);
      assert.equal(typeof data[key], 'string', `${code}.json key "${key}" must be a string`);
      if (key !== 'lead_position_end') {
        assert.ok(data[key].trim().length > 0, `${code}.json key "${key}" must not be empty`);
      }
    }

    for (const key of NEW_KEYS) {
      assert.equal(
        extractPlaceholders(data[key]),
        extractPlaceholders(en[key]),
        `${code}.json placeholder mismatch on new key "${key}"`
      );
    }

    if (!CYRILLIC_LOCALES.has(code)) {
      for (const [k, v] of Object.entries(data)) {
        assert.equal(
          /[а-яА-ЯёЁ]/.test(String(v)),
          false,
          `${code}.json key "${k}" contains unexpected Cyrillic: ${v}`
        );
      }
    }

    assert.ok(
      /[6۶६৬]/.test(data.auth_err_password_length),
      `${code}.json auth_err_password_length should reference 6 chars, got: ${data.auth_err_password_length}`
    );
  }

  // Strict full placeholder parity for Spanish (es), Polish (pl), and Japanese (ja)
  for (const loc of ['es', 'pl', 'ja']) {
    const locData = JSON.parse(fs.readFileSync(path.join(I18N_DIR, `${loc}.json`), 'utf8'));
    for (const key of enKeys) {
      assert.equal(
        extractPlaceholders(locData[key]),
        extractPlaceholders(en[key]),
        `${loc}.json placeholder mismatch on key "${key}"`
      );
    }
  }

  // Polish typography & wording checks
  const pl = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'pl.json'), 'utf8'));
  for (const [k, v] of Object.entries(pl)) {
    assert.equal(/[«»]/.test(String(v)), false, `pl.json key "${k}" contains Russian guillemets: ${v}`);
  }
  assert.ok(pl.podium_rank_1_badge.startsWith('1. MIEJSCE'), 'pl.json podium_rank_1_badge should have Polish ordinal dot');
  assert.equal(/cyrylicy/i.test(pl.dict_err_english_chars_only), false, 'pl.json should not mention cyrylicy');

  // Japanese wording checks
  const ja = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'ja.json'), 'utf8'));
  assert.equal(/キリル文字/.test(ja.dict_err_english_chars_only), false, 'ja.json should not mention キリル文字');
  assert.equal(ja.lead_top100_desc.includes('#{rank}位'), false, 'ja.json lead_top100_desc should not have # before {rank}位');
});

test('Frontend UI: zero dangling static t("key") calls outside locale shards/i18n/widgetTranslations', () => {
  const en = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'en.json'), 'utf8'));
  const es = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'es.json'), 'utf8'));
  const i18nSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'i18n.js'), 'utf8');
  const widgetTrSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'widgetTranslations.js'), 'utf8');

  const files = walkSourceFiles(FRONTEND_DIR);
  const tCallRe = /\bt\(\s*['"]([a-zA-Z0-9_]+)['"]/g;
  const missing = [];

  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    let m;
    while ((m = tCallRe.exec(src)) !== null) {
      const key = m[1];
      if (Object.prototype.hasOwnProperty.call(en, key) && Object.prototype.hasOwnProperty.call(es, key)) continue;
      if (i18nSrc.includes(`'${key}'`) || i18nSrc.includes(`"${key}"`)) continue;
      if (widgetTrSrc.includes(key)) continue;
      missing.push(`${path.relative(FRONTEND_DIR, f)} -> t('${key}')`);
    }
  }

  assert.deepEqual(missing, [], `Found dangling t('key') calls: ${missing.join(', ')}`);
});

test('Cognates: getWordTranslation returns non-empty translations for Latin locales while en keeps fallback', () => {
  const words = JSON.parse(fs.readFileSync(WORDS_PATH, 'utf8'));

  // Spanish cognates
  const esCognates = ['hospital', 'hotel', 'animal', 'pizza', 'chocolate', 'taxi', 'internet', 'video', 'error', 'honor'];
  for (const wName of esCognates) {
    const entry = words.find((w) => String(w.word || '').toLowerCase() === wName);
    assert.ok(entry, `Expected word "${wName}" in words.json`);
    const esTrans = getWordTranslation(entry, 'es');
    assert.ok(esTrans && esTrans.trim().length > 0, `Spanish translation for "${wName}" must not be empty`);
    assert.equal(esTrans.toLowerCase(), wName);
  }

  // Polish cognates
  const plCognates = ['hotel', 'pizza', 'weekend', 'parking', 'ocean', 'studio', 'metal', 'ketchup'];
  for (const wName of plCognates) {
    const entry = words.find((w) => String(w.word || '').toLowerCase() === wName);
    assert.ok(entry, `Expected word "${wName}" in words.json`);
    const plTrans = getWordTranslation(entry, 'pl');
    assert.ok(plTrans && plTrans.trim().length > 0, `Polish translation for "${wName}" must not be empty`);
    assert.equal(plTrans.toLowerCase(), wName);
  }

  // Spot-check other Latin locales only where the dictionary translation actually equals the English word
  const latinSpot = ['pt', 'fr', 'de', 'it'];
  const candidates = ['hotel', 'animal', 'taxi', 'hospital', 'video'];
  for (const lang of latinSpot) {
    for (const wName of candidates) {
      const entry = words.find((w) => String(w.word || '').toLowerCase() === wName);
      if (!entry || !entry.translations || !entry.translations[lang]) continue;
      if (String(entry.translations[lang]).trim().toLowerCase() === wName) {
        const res = getWordTranslation(entry, lang);
        assert.ok(res && res.trim().length > 0, `${lang} cognate "${wName}" must not be dropped to empty string`);
      }
    }
  }

  // English locale must NOT treat identical English word as valid translation
  const knowledge = words.find((w) => String(w.word || '').toLowerCase() === 'knowledge');
  assert.ok(knowledge, 'Expected knowledge in words.json');
  const enFallback = getWordTranslation(knowledge, 'en');
  assert.notEqual(enFallback.toLowerCase(), 'knowledge', 'English locale must fall back to base translation');
});

test('Android Native Localization: all Java files have 0 Cyrillic literals and all 37 strings.xml files are valid', () => {
  const javaFiles = fs.readdirSync(ANDROID_JAVA_DIR).filter((f) => f.endsWith('.java')).sort();
  assert.ok(javaFiles.length > 0, 'Expected Android Java source files');

  for (const jf of javaFiles) {
    const src = fs.readFileSync(path.join(ANDROID_JAVA_DIR, jf), 'utf8');
    const noComments = src
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    const cyrLiterals = noComments.match(/"[^"]*[А-Яа-яЁё][^"]*"/g) || [];
    assert.deepEqual(cyrLiterals, [], `${jf} contains hardcoded Cyrillic string literals: ${cyrLiterals.join(', ')}`);
  }

  const targetFolders = [
    'values',
    'values-b+zh+Hans',
    ...SUPPORTED_LOCALE_CODES.filter((c) => c !== 'en').map((c) => `values-${c}`),
  ];

  const unescapedAmpRe = /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/;
  for (const folder of targetFolders) {
    const xmlPath = path.join(ANDROID_RES_DIR, folder, 'strings.xml');
    assert.ok(fs.existsSync(xmlPath), `Missing ${xmlPath}`);
    const xml = fs.readFileSync(xmlPath, 'utf8');
    assert.equal(unescapedAmpRe.test(xml), false, `${folder}/strings.xml contains unescaped "&"`);
    for (const key of REQUIRED_ANDROID_STRINGS) {
      assert.ok(xml.includes(`name="${key}"`), `${folder}/strings.xml missing string "${key}"`);
    }
  }

  const esXml = fs.readFileSync(path.join(ANDROID_RES_DIR, 'values-es', 'strings.xml'), 'utf8');
  assert.ok(esXml.includes('Tarjeta Dorada'), 'values-es/strings.xml should translate widget_gold_card_name to Tarjeta Dorada');
  assert.equal(/[а-яА-ЯёЁ]/.test(esXml), false, 'values-es/strings.xml must not contain Cyrillic');

  const jaXml = fs.readFileSync(path.join(ANDROID_RES_DIR, 'values-ja', 'strings.xml'), 'utf8');
  assert.ok(jaXml.includes('ゴールドカード'), 'values-ja/strings.xml should translate widget_gold_card_name to ゴールドカード');
});

test('Regional Geo-QA Guardrails: MX/PL/JA checks, regional XP terms, JA notes, and Daily News demo glossaries', () => {
  const mxTabooRe = /\bcoger\w*\b|\bcog[eoíaé]\w*\b/i;

  const esUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'es.json'), 'utf8'));
  for (const [k, v] of Object.entries(esUi)) {
    assert.equal(mxTabooRe.test(String(v)), false, `i18n_lang/es.json key "${k}" contains MX taboo word: ${v}`);
  }

  const esWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'es.json'), 'utf8'));
  for (const [id, val] of Object.entries(esWords)) {
    const text = Array.isArray(val) ? val.join(' ') : String(val || '');
    assert.equal(mxTabooRe.test(text), false, `words_lang/es.json id "${id}" contains MX taboo word: ${text}`);
  }

  const adSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'adService.js'), 'utf8');
  assert.ok(adSrc.includes('Duplicar XP'), 'adService.js must preserve Duplicar XP for es/es-MX');
  assert.ok(adSrc.includes('Dobrar XP'), 'adService.js must preserve Dobrar XP for pt/pt-BR');
  assert.ok(adSrc.includes('Podwój XP'), 'adService.js must preserve Podwój XP for pl');
  assert.ok(adSrc.includes('XPを2倍にする'), 'adService.js must preserve XPを2倍にする for ja');

  // Japanese dictionary completeness checks
  const ruWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'ru.json'), 'utf8'));
  const jaWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'ja.json'), 'utf8'));
  assert.equal(Array.isArray(jaWords['3799']) ? jaWords['3799'][0] : jaWords['3799'], '八, 8', 'eight in ja must be 八, 8');
  assert.equal(Array.isArray(jaWords['3560']) ? jaWords['3560'][0] : jaWords['3560'], '十一, 11', 'eleven in ja must be 十一, 11');
  for (const [id, ruVal] of Object.entries(ruWords)) {
    const ruNote = Array.isArray(ruVal) ? String(ruVal[1] || '').trim() : '';
    const jaVal = jaWords[id];
    const jaNote = Array.isArray(jaVal) ? String(jaVal[1] || '').trim() : '';
    if (ruNote) {
      assert.ok(jaNote.length > 0, `words_lang/ja.json id "${id}" is missing Japanese note`);
      assert.equal(/[а-яА-ЯёЁ]/.test(jaNote), false, `words_lang/ja.json id "${id}" note has Cyrillic: ${jaNote}`);
      assert.ok(/[\u3040-\u30ff\u4e00-\u9fff]/.test(jaNote), `words_lang/ja.json id "${id}" note has no Japanese chars: ${jaNote}`);
    }
  }

  for (const [lang, country] of [['es', 'MX'], ['pl', 'PL'], ['ja', 'JP']]) {
    const edition = getStarterDemoEdition(lang, country);
    assert.equal(edition.articles.length, 3);
    for (const article of edition.articles) {
      const gloss = article.glossaries && article.glossaries[lang];
      assert.ok(gloss && typeof gloss === 'object', `Article ${article.id} missing glossaries.${lang}`);
      assert.ok(Object.keys(gloss).length > 0, `Article ${article.id} has empty glossaries.${lang}`);
      for (const [word, tr] of Object.entries(gloss)) {
        assert.ok(String(tr).trim().length > 0, `Article ${article.id} empty translation for ${word} (${lang})`);
        assert.equal(/[а-яА-ЯёЁ]/.test(String(tr)), false, `Article ${article.id} Cyrillic in ${lang} glossary for ${word}`);
      }
    }
  }
});

test('Kazakh (kk) localization quality: no Russian UI leaks, notes parity, ipad/three, Android XML, news & story', () => {
  const enUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'en.json'), 'utf8'));
  const ruUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'ru.json'), 'utf8'));
  const kkUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'kk.json'), 'utf8'));

  assert.equal(String(kkUi.dict_filter_learning).includes('{count}'), false, 'dict_filter_learning must not have {count}');
  assert.equal(String(kkUi.dict_filter_mastered).includes('{count}'), false, 'dict_filter_mastered must not have {count}');

  const ruSame = Object.keys(enUi).filter((k) => kkUi[k] === ruUi[k] && kkUi[k] !== enUi[k]);
  assert.ok(ruSame.length <= 10, `kk.json has too many Russian-identical active keys (${ruSame.length}): ${ruSame.join(', ')}`);

  const kkXml = fs.readFileSync(path.join(ANDROID_RES_DIR, 'values-kk', 'strings.xml'), 'utf8');
  assert.ok(kkXml.includes('name="widget_gold_card_name">Алтын карта</string>'), 'values-kk/strings.xml must translate widget_gold_card_name to Алтын карта');

  const ruWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'ru.json'), 'utf8'));
  const kkWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'kk.json'), 'utf8'));
  for (const [id, ruVal] of Object.entries(ruWords)) {
    const ruNote = Array.isArray(ruVal) ? String(ruVal[1] || '').trim() : '';
    const kkVal = kkWords[id];
    const kkNote = Array.isArray(kkVal) ? String(kkVal[1] || '').trim() : '';
    if (ruNote) {
      assert.ok(kkNote.length > 0, `words_lang/kk.json id "${id}" is missing Kazakh note`);
    }
  }
  assert.equal(Array.isArray(kkWords['3807']) ? kkWords['3807'][0] : kkWords['3807'], 'Үш, 3', 'three in kk must be Үш, 3');

  const words = JSON.parse(fs.readFileSync(path.join(FRONTEND_DIR, 'assets', 'data', 'words.json'), 'utf8'));
  const ipad = words.find((w) => String(w.id) === '3505');
  assert.ok(ipad, 'Expected ipad (id=3505) in words.json');
  const ipadKk = getWordTranslation(ipad, 'kk');
  assert.ok(ipadKk && ipadKk.trim().length > 0, 'getWordTranslation(ipad, "kk") must return non-empty translation');

  const adSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'adService.js'), 'utf8');
  assert.ok(adSrc.includes('XP екі еселеу'), 'adService.js must preserve XP екі еселеу for kk');

  const edition = getStarterDemoEdition('kk', 'KZ');
  assert.equal(edition.articles.length, 3);
  for (const article of edition.articles) {
    const gloss = article.glossaries && article.glossaries.kk;
    assert.ok(gloss && typeof gloss === 'object' && Object.keys(gloss).length > 0, `Article ${article.id} missing glossaries.kk`);
  }

  const i18nSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'i18n.js'), 'utf8');
  assert.ok(i18nSrc.includes("kk: `«${rawCategory}» санатындағы сөздер`"), 'i18n.js CATEGORY_FALLBACK_DESC must include kk');

  const storySrc = fs.readFileSync(path.join(FRONTEND_DIR, 'components', 'modals', 'storyTranslations.js'), 'utf8');
  assert.ok(storySrc.includes('Ей Теодора Одзакидің жапон ертегілері'), 'storyTranslations.js kk storyTitle0 must be translated');

  const spokenSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'components', 'favorites', 'spokenEnglishData.js'), 'utf8');
  assert.ok(spokenSrc.includes('IMO = Менің пікірімше'), 'spokenEnglishData.js item 59 kk explanation must be translated');
});

test('Ukrainian (uk) localization quality: no Russianisms/calques, notes parity, Android XML, news, story & listing', () => {
  const ruOnlyRe = /[ыэъёЫЭЪЁ]/;
  const ukUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'uk.json'), 'utf8'));
  for (const [k, v] of Object.entries(ukUi)) {
    assert.equal(ruOnlyRe.test(String(v)), false, `uk.json key "${k}" contains Russian-only letter: ${v}`);
  }
  assert.equal(String(ukUi.auth_err_password_match).includes('співпадають'), false, 'Use збігаються instead of співпадають');
  assert.equal(String(ukUi.train_correct_xp).includes('Вірно'), false, 'Use Правильно instead of Вірно');
  assert.equal(String(ukUi.auth_err_invalid_credential).includes('Невірний'), false, 'Use Неправильний instead of Невірний');

  const ukXml = fs.readFileSync(path.join(ANDROID_RES_DIR, 'values-uk', 'strings.xml'), 'utf8');
  assert.ok(ukXml.includes('name="widget_gold_card_name">Золота картка</string>'), 'values-uk/strings.xml must translate widget_gold_card_name');
  assert.equal(/Вибран[ео]/i.test(ukXml), false, 'values-uk/strings.xml should use Обране/Обраного consistently');
  assert.equal(ruOnlyRe.test(ukXml), false, 'values-uk/strings.xml must not contain Russian-only letters');

  const ruWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'ru.json'), 'utf8'));
  const ukWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'uk.json'), 'utf8'));
  for (const [id, ruVal] of Object.entries(ruWords)) {
    const ruNote = Array.isArray(ruVal) ? String(ruVal[1] || '').trim() : '';
    const ukVal = ukWords[id];
    const ukNote = Array.isArray(ukVal) ? String(ukVal[1] || '').trim() : '';
    if (ruNote) {
      assert.ok(ukNote.length > 0, `words_lang/uk.json id "${id}" is missing Ukrainian note`);
    }
    const ukText = Array.isArray(ukVal) ? ukVal.join(' ') : String(ukVal || '');
    assert.equal(ruOnlyRe.test(ukText), false, `words_lang/uk.json id "${id}" contains Russian-only letter: ${ukText}`);
  }
  assert.equal(Array.isArray(ukWords['4037']) ? ukWords['4037'][1] : '', 'множина', 'peas (4037) uk note must be множина');

  const edition = getStarterDemoEdition('uk', 'UA');
  assert.equal(edition.articles.length, 3);
  for (const article of edition.articles) {
    const gloss = article.glossaries && article.glossaries.uk;
    assert.ok(gloss && typeof gloss === 'object' && Object.keys(gloss).length > 0, `Article ${article.id} missing glossaries.uk`);
    for (const [w, tr] of Object.entries(gloss)) {
      assert.equal(ruOnlyRe.test(String(tr)), false, `Article ${article.id} Russian-only letter in uk glossary for ${w}: ${tr}`);
    }
  }

  const storySrc = fs.readFileSync(path.join(FRONTEND_DIR, 'components', 'modals', 'storyTranslations.js'), 'utf8');
  assert.ok(storySrc.includes('Японські народні казки Єй Теодори Одзакі'), 'storyTranslations.js uk storyTitle0 must be translated');
  assert.equal(storySrc.includes('«Це ти щойно дзвонив мені?»'), false, 'storyTranslations.js uk storyFull0 must not mistranslate call as phone call');

  const listingPath = path.join(ROOT, 'google_play_assets', 'store_listings', 'uk.md');
  const listingSrc = fs.readFileSync(listingPath, 'utf8');
  assert.equal(listingSrc.includes('ПІДКАСТ'), false, 'store_listings/uk.md must use ПОДКАСТ');
  assert.equal(listingSrc.includes('Продовжуючих'), false, 'store_listings/uk.md must not use Продовжуючих calque');
});

test('Korean (ko) localization quality: no Cyrillic artifacts, notes parity, ten numeral, Android XML, news & story', () => {
  const cyrRe = /[а-яА-ЯёЁ]/;
  const hangulRe = /[\uac00-\ud7af]/;
  const koUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'ko.json'), 'utf8'));
  for (const [k, v] of Object.entries(koUi)) {
    assert.equal(cyrRe.test(String(v)), false, `ko.json key "${k}" contains Cyrillic: ${v}`);
  }
  assert.equal(String(koUi.dict_err_english_chars_only).includes('키릴'), false, 'ko.json must not mention Cyrillic (키릴)');

  const koXml = fs.readFileSync(path.join(ANDROID_RES_DIR, 'values-ko', 'strings.xml'), 'utf8');
  assert.ok(koXml.includes('name="widget_gold_card_name">골드 카드</string>'), 'values-ko/strings.xml must translate widget_gold_card_name to 골드 카드');
  assert.equal(cyrRe.test(koXml), false, 'values-ko/strings.xml must not contain Cyrillic');

  const ruWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'ru.json'), 'utf8'));
  const koWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'ko.json'), 'utf8'));
  for (const [id, ruVal] of Object.entries(ruWords)) {
    const ruNote = Array.isArray(ruVal) ? String(ruVal[1] || '').trim() : '';
    const koVal = koWords[id];
    const koNote = Array.isArray(koVal) ? String(koVal[1] || '').trim() : '';
    if (ruNote) {
      assert.ok(koNote.length > 0, `words_lang/ko.json id "${id}" is missing Korean note`);
    }
    const koText = Array.isArray(koVal) ? koVal.join(' ') : String(koVal || '');
    assert.equal(cyrRe.test(koText), false, `words_lang/ko.json id "${id}" contains Cyrillic: ${koText}`);
  }
  assert.equal(Array.isArray(koWords['3863']) ? koWords['3863'][0] : koWords['3863'], '열, 10', 'ten (3863) in ko must be 열, 10');

  const edition = getStarterDemoEdition('ko', 'KR');
  assert.equal(edition.articles.length, 3);
  for (const article of edition.articles) {
    const gloss = article.glossaries && article.glossaries.ko;
    assert.ok(gloss && typeof gloss === 'object' && Object.keys(gloss).length > 0, `Article ${article.id} missing glossaries.ko`);
    for (const [w, tr] of Object.entries(gloss)) {
      assert.ok(hangulRe.test(String(tr)), `Article ${article.id} ko glossary for ${w} missing Hangul: ${tr}`);
      assert.equal(cyrRe.test(String(tr)), false, `Article ${article.id} Cyrillic in ko glossary for ${w}: ${tr}`);
    }
  }

  const storySrc = fs.readFileSync(path.join(FRONTEND_DIR, 'components', 'modals', 'storyTranslations.js'), 'utf8');
  assert.ok(storySrc.includes('예이 테오도라 오자키의 일본 전래동화'), 'storyTranslations.js ko storyTitle0 must be translated');
  assert.equal(storySrc.includes('전화한 게 너였어'), false, 'storyTranslations.js ko storyFull0 must not mistranslate call as phone call');
  assert.equal(storySrc.includes('타와라 토다(타와라 토다)'), false, 'storyTranslations.js ko storyFull0 must not duplicate Tawara Toda');

  const adSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'adService.js'), 'utf8');
  assert.ok(adSrc.includes('XP 2배 받기'), 'adService.js must preserve XP 2배 받기 for ko');
});

test('Indonesian (id) localization quality: no Cyrillic artifacts, notes parity, Android XML, news, i18n & story', () => {
  const cyrRe = /[а-яА-ЯёЁ]/;
  const idUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'id.json'), 'utf8'));
  for (const [k, v] of Object.entries(idUi)) {
    assert.equal(cyrRe.test(String(v)), false, `id.json key "${k}" contains Cyrillic: ${v}`);
  }
  assert.equal(/sirilik/i.test(String(idUi.dict_err_english_chars_only)), false, 'id.json must not mention sirilik');

  const idXml = fs.readFileSync(path.join(ANDROID_RES_DIR, 'values-id', 'strings.xml'), 'utf8');
  assert.ok(idXml.includes('name="widget_gold_card_name">Kartu Emas</string>'), 'values-id/strings.xml must translate widget_gold_card_name to Kartu Emas');
  assert.equal(cyrRe.test(idXml), false, 'values-id/strings.xml must not contain Cyrillic');

  const ruWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'ru.json'), 'utf8'));
  const idWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'id.json'), 'utf8'));
  for (const [idKey, ruVal] of Object.entries(ruWords)) {
    const ruNote = Array.isArray(ruVal) ? String(ruVal[1] || '').trim() : '';
    const idVal = idWords[idKey];
    const idNote = Array.isArray(idVal) ? String(idVal[1] || '').trim() : '';
    if (ruNote) {
      assert.ok(idNote.length > 0, `words_lang/id.json id "${idKey}" is missing Indonesian note`);
    }
    const idText = Array.isArray(idVal) ? idVal.join(' ') : String(idVal || '');
    assert.equal(cyrRe.test(idText), false, `words_lang/id.json id "${idKey}" contains Cyrillic: ${idText}`);
  }

  const edition = getStarterDemoEdition('id', 'ID');
  assert.equal(edition.articles.length, 3);
  for (const article of edition.articles) {
    const gloss = article.glossaries && article.glossaries.id;
    assert.ok(gloss && typeof gloss === 'object' && Object.keys(gloss).length > 0, `Article ${article.id} missing glossaries.id`);
    for (const [w, tr] of Object.entries(gloss)) {
      assert.equal(cyrRe.test(String(tr)), false, `Article ${article.id} Cyrillic in id glossary for ${w}: ${tr}`);
    }
  }

  const i18nSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'i18n.js'), 'utf8');
  assert.ok(i18nSrc.includes('id: `Kata-kata dari kategori "${rawCategory}"`'), 'i18n.js CATEGORY_FALLBACK_DESC must include id');

  const storySrc = fs.readFileSync(path.join(FRONTEND_DIR, 'components', 'modals', 'storyTranslations.js'), 'utf8');
  assert.ok(storySrc.includes('Dongeng Jepang karya Yei Theodora Ozaki'), 'storyTranslations.js id storyTitle0 must be translated');
  assert.equal(storySrc.includes('sabuk pengaman pada kedua pedangnya'), false, 'storyTranslations.js id must not say seatbelt');
  assert.equal(storySrc.includes('Krisis, krisis!'), false, 'storyTranslations.js id must not say Krisis, krisis!');
  assert.equal(storySrc.includes('baru saja meneleponku'), false, 'storyTranslations.js id must not mistranslate call as phone call');

  const adSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'adService.js'), 'utf8');
  assert.ok(adSrc.includes('Gandakan XP'), 'adService.js must preserve Gandakan XP for id');
});

test('Turkish (tr) localization quality: placeholders, English leftovers, notes parity, İki, Android XML, news & story', () => {
  const cyrRe = /[а-яА-ЯёЁ]/;
  const trUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'tr.json'), 'utf8'));
  for (const [k, v] of Object.entries(trUi)) {
    assert.equal(cyrRe.test(String(v)), false, `tr.json key "${k}" contains Cyrillic: ${v}`);
  }
  assert.ok(String(trUi.lead_verify_email_desc).includes('{email}'), 'tr.json lead_verify_email_desc must preserve {email}');
  assert.ok(String(trUi.lead_position_end).trim().length > 0, 'tr.json lead_position_end must not be empty');
  assert.equal(trUi.share_copy_link, 'Kopyala');
  assert.equal(trUi.auth_loading, 'Yükleniyor...');
  assert.equal(/kiril/i.test(String(trUi.dict_err_english_chars_only)), false, 'tr.json must not mention Kiril');

  const trXml = fs.readFileSync(path.join(ANDROID_RES_DIR, 'values-tr', 'strings.xml'), 'utf8');
  assert.ok(trXml.includes('name="widget_gold_card_name">Altın Kart</string>'), 'values-tr/strings.xml must translate widget_gold_card_name to Altın Kart');
  assert.ok(trXml.includes('name="widget_starter_english">İngilizce</string>'), 'values-tr/strings.xml widget_starter_english should be İngilizce');
  assert.equal(cyrRe.test(trXml), false, 'values-tr/strings.xml must not contain Cyrillic');

  const ruWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'ru.json'), 'utf8'));
  const trWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'tr.json'), 'utf8'));
  for (const [idKey, ruVal] of Object.entries(ruWords)) {
    const ruNote = Array.isArray(ruVal) ? String(ruVal[1] || '').trim() : '';
    const trVal = trWords[idKey];
    const trNote = Array.isArray(trVal) ? String(trVal[1] || '').trim() : '';
    if (ruNote) {
      assert.ok(trNote.length > 0, `words_lang/tr.json id "${idKey}" is missing Turkish note`);
    }
    const trText = Array.isArray(trVal) ? trVal.join(' ') : String(trVal || '');
    assert.equal(cyrRe.test(trText), false, `words_lang/tr.json id "${idKey}" contains Cyrillic: ${trText}`);
  }
  assert.equal(Array.isArray(trWords['3844']) ? trWords['3844'][0] : trWords['3844'], 'İki, 2', 'two (3844) in tr must be İki, 2');

  const edition = getStarterDemoEdition('tr', 'TR');
  assert.equal(edition.articles.length, 3);
  for (const article of edition.articles) {
    const gloss = article.glossaries && article.glossaries.tr;
    assert.ok(gloss && typeof gloss === 'object' && Object.keys(gloss).length > 0, `Article ${article.id} missing glossaries.tr`);
    for (const [w, t] of Object.entries(gloss)) {
      assert.equal(cyrRe.test(String(t)), false, `Article ${article.id} Cyrillic in tr glossary for ${w}: ${t}`);
    }
  }

  const i18nSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'i18n.js'), 'utf8');
  assert.ok(i18nSrc.includes('tr: `"${rawCategory}" kategorisindeki kelimeler`'), 'i18n.js CATEGORY_FALLBACK_DESC must include tr');

  const storySrc = fs.readFileSync(path.join(FRONTEND_DIR, 'components', 'modals', 'storyTranslations.js'), 'utf8');
  assert.ok(storySrc.includes("Yei Theodora Ozaki'den Japon Masalları"), 'storyTranslations.js tr storyTitle0 must be translated');
  assert.equal(storySrc.includes('cesedin üzerinden'), false, 'storyTranslations.js tr must not say corpse');
  assert.equal(storySrc.includes('beni arayan sen miydin'), false, 'storyTranslations.js tr must not mistranslate call as phone call');

  const adSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'adService.js'), 'utf8');
  assert.ok(adSrc.includes('2 Kat XP Kazan'), 'adService.js must preserve 2 Kat XP Kazan for tr');
});

test('Russian (ru) localization quality: no typos, corrupted IPA, English notes, Android XML & story', () => {
  const cyrRe = /[а-яА-ЯёЁ]/;
  const ruUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'ru.json'), 'utf8'));
  assert.ok(String(ruUi.train_no_words_test_sub).includes('Сюда'), 'ru.json train_no_words_test_sub must say Сюда, not Сюди');

  const ruXml = fs.readFileSync(path.join(ANDROID_RES_DIR, 'values-ru', 'strings.xml'), 'utf8');
  assert.ok(ruXml.includes('name="widget_gold_card_name">Золотая карточка</string>'), 'values-ru/strings.xml must translate widget_gold_card_name');
  assert.ok(ruXml.includes('Зайди повторить слова'), 'values-ru/strings.xml reminder_notif_fallback should use consistent ты-form (Зайди)');

  const ruWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'ru.json'), 'utf8'));
  for (const [idKey, ruVal] of Object.entries(ruWords)) {
    const trText = Array.isArray(ruVal) ? String(ruVal[0] || '') : String(ruVal || '');
    assert.ok(cyrRe.test(trText), `words_lang/ru.json id "${idKey}" translation must contain Cyrillic: ${trText}`);
  }
  const getTr = (v) => (Array.isArray(v) ? String(v[0] || '') : String(v || ''));
  const getNote = (v) => (Array.isArray(v) ? String(v[1] || '') : '');
  assert.equal(getTr(ruWords['4661']), 'правонарушение, преступление, обида', 'offence (4661) must not have corrupted IPA');
  assert.ok(getTr(ruWords['6948']).includes('удостоверение личности'), 'ID (6948) must contain Russian translation');

  const checkedNotes = ['823', '1396', '1855', '1909', '2038', '3270', '4110', '5134', '5137', '5533', '6931', '6932', '6933', '6934', '6935', '6936'];
  for (const idKey of checkedNotes) {
    const note = getNote(ruWords[idKey]);
    assert.ok(cyrRe.test(note), `words_lang/ru.json id "${idKey}" note must be in Russian: ${note}`);
  }
  assert.equal(/дурачиться|обстракт|проблемм|неисчесл|будушее|в отличии|cancould/i.test(checkedNotes.map((id) => getNote(ruWords[id])).join(' | ')), false, 'Fixed Russian notes must have zero typos');

  const storySrc = fs.readFileSync(path.join(FRONTEND_DIR, 'components', 'modals', 'storyTranslations.js'), 'utf8');
  assert.ok(storySrc.includes('Японские сказки Ей Теодоры Одзаки'), 'storyTranslations.js ru storyTitle0 must be translated');
  assert.equal(storySrc.includes('только что звонил?'), false, 'storyTranslations.js ru must not mistranslate call as phone call');
  assert.equal(storySrc.includes('Одна из его огромных когтей'), false, 'storyTranslations.js ru must use correct gender for коготь');

  const adSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'adService.js'), 'utf8');
  assert.ok(adSrc.includes('Удвоить XP'), 'adService.js must preserve Удвоить XP for ru');
});

test('Persian / Iran (fa, RTL) localization quality: placeholders, RTL, notes parity, Android XML, news & story', () => {
  const cyrRe = /[а-яА-ЯёЁ]/;
  const faRe = /[\u0600-\u06ff]/;
  const getPh = (s) => (String(s || '').match(/\{[a-zA-Z0-9_]+\}/g) || []).sort().join(',');

  const enUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'en.json'), 'utf8'));
  const faUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'fa.json'), 'utf8'));
  for (const k of Object.keys(enUi)) {
    assert.equal(getPh(faUi[k]), getPh(enUi[k]), `fa.json key "${k}" placeholder mismatch: en=[${getPh(enUi[k])}] fa=[${getPh(faUi[k])}]`);
    assert.equal(cyrRe.test(String(faUi[k])), false, `fa.json key "${k}" contains Cyrillic: ${faUi[k]}`);
  }
  assert.equal(String(faUi.train_correct_xp).includes('{xp}'), false, 'train_correct_xp must not have literal {xp}');
  assert.equal(String(faUi.train_penalty_xp).includes('{xp}'), false, 'train_penalty_xp must not have literal {xp}');
  assert.ok(String(faUi.dict_word_already_exists_notice).includes('{trans}'), 'dict_word_already_exists_notice must include {trans}');
  assert.ok(String(faUi.dict_word_already_exists_notice).includes('{cat}'), 'dict_word_already_exists_notice must include {cat}');

  const faXml = fs.readFileSync(path.join(ANDROID_RES_DIR, 'values-fa', 'strings.xml'), 'utf8');
  assert.ok(faXml.includes('name="widget_gold_card_name">کارت طلایی</string>'), 'values-fa/strings.xml must translate widget_gold_card_name to کارت طلایی');
  assert.equal(cyrRe.test(faXml), false, 'values-fa/strings.xml must not contain Cyrillic');

  const ruWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'ru.json'), 'utf8'));
  const faWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'fa.json'), 'utf8'));
  for (const [idKey, ruVal] of Object.entries(ruWords)) {
    const ruNote = Array.isArray(ruVal) ? String(ruVal[1] || '').trim() : '';
    const faVal = faWords[idKey];
    const faNote = Array.isArray(faVal) ? String(faVal[1] || '').trim() : '';
    if (ruNote) {
      assert.ok(faNote.length > 0, `words_lang/fa.json id "${idKey}" is missing Persian note`);
    }
    const faText = Array.isArray(faVal) ? faVal.join(' ') : String(faVal || '');
    assert.equal(cyrRe.test(faText), false, `words_lang/fa.json id "${idKey}" contains Cyrillic: ${faText}`);
  }

  const edition = getStarterDemoEdition('fa', 'IR');
  assert.equal(edition.articles.length, 3);
  for (const article of edition.articles) {
    const gloss = article.glossaries && article.glossaries.fa;
    assert.ok(gloss && typeof gloss === 'object' && Object.keys(gloss).length > 0, `Article ${article.id} missing glossaries.fa`);
    for (const [w, t] of Object.entries(gloss)) {
      assert.ok(faRe.test(String(t)), `Article ${article.id} fa glossary for ${w} missing Persian script: ${t}`);
      assert.equal(cyrRe.test(String(t)), false, `Article ${article.id} Cyrillic in fa glossary for ${w}: ${t}`);
    }
  }

  const storySrc = fs.readFileSync(path.join(FRONTEND_DIR, 'components', 'modals', 'storyTranslations.js'), 'utf8');
  assert.ok(storySrc.includes('افسانه‌های ژاپنی اثر یئی تئودورا اوزاکی'), 'storyTranslations.js fa storyTitle0 must be translated');
  assert.equal(storySrc.includes('به من زنگ زدی'), false, 'storyTranslations.js fa must not mistranslate call as phone call');
  assert.equal(storySrc.includes('کتک خود را'), false, 'storyTranslations.js fa must not say beating instead of quiver');
  assert.equal(storySrc.includes('سیم پیچ هایش'), false, 'storyTranslations.js fa must not say electric coils');

  const adSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'adService.js'), 'utf8');
  assert.ok(adSrc.includes('دو برابر کردن XP'), 'adService.js must preserve دو برابر کردن XP for fa');

  assert.equal(RTL_LOCALES.has('fa'), true, 'locales.js RTL_LOCALES must include fa');
});

test('Hindi / India (hi) localization quality: no Cyrillic artifacts, notes parity, Android XML, news & story', () => {
  const cyrRe = /[а-яА-ЯёЁ]/;
  const devaRe = /[\u0900-\u097f]/;
  const hiUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'hi.json'), 'utf8'));
  for (const [k, v] of Object.entries(hiUi)) {
    assert.equal(cyrRe.test(String(v)), false, `hi.json key "${k}" contains Cyrillic: ${v}`);
  }
  assert.equal(String(hiUi.dict_err_english_chars_only).includes('सिरिलिक'), false, 'hi.json must not mention सिरिलिक');

  const hiXml = fs.readFileSync(path.join(ANDROID_RES_DIR, 'values-hi', 'strings.xml'), 'utf8');
  assert.ok(hiXml.includes('name="widget_gold_card_name">गोल्ड कार्ड</string>'), 'values-hi/strings.xml must translate widget_gold_card_name to गोल्ड कार्ड');
  assert.equal(cyrRe.test(hiXml), false, 'values-hi/strings.xml must not contain Cyrillic');

  const ruWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'ru.json'), 'utf8'));
  const hiWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'hi.json'), 'utf8'));
  for (const [idKey, ruVal] of Object.entries(ruWords)) {
    const ruNote = Array.isArray(ruVal) ? String(ruVal[1] || '').trim() : '';
    const hiVal = hiWords[idKey];
    const hiNote = Array.isArray(hiVal) ? String(hiVal[1] || '').trim() : '';
    if (ruNote) {
      assert.ok(hiNote.length > 0, `words_lang/hi.json id "${idKey}" is missing Hindi note`);
    }
    const hiText = Array.isArray(hiVal) ? hiVal.join(' ') : String(hiVal || '');
    assert.equal(cyrRe.test(hiText), false, `words_lang/hi.json id "${idKey}" contains Cyrillic: ${hiText}`);
  }

  const edition = getStarterDemoEdition('hi', 'IN');
  assert.equal(edition.articles.length, 3);
  for (const article of edition.articles) {
    const gloss = article.glossaries && article.glossaries.hi;
    assert.ok(gloss && typeof gloss === 'object' && Object.keys(gloss).length > 0, `Article ${article.id} missing glossaries.hi`);
    for (const [w, t] of Object.entries(gloss)) {
      assert.ok(devaRe.test(String(t)), `Article ${article.id} hi glossary for ${w} missing Devanagari: ${t}`);
      assert.equal(cyrRe.test(String(t)), false, `Article ${article.id} Cyrillic in hi glossary for ${w}: ${t}`);
    }
  }

  const storySrc = fs.readFileSync(path.join(FRONTEND_DIR, 'components', 'modals', 'storyTranslations.js'), 'utf8');
  assert.ok(storySrc.includes('येई थियोडोरा ओज़ाकी की जापानी लोककथाएँ'), 'storyTranslations.js hi storyTitle0 must be translated');

  const adSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'adService.js'), 'utf8');
  assert.ok(adSrc.includes('XP दोगुना करें'), 'adService.js must preserve XP दोगुना करें for hi');
  assert.ok(adSrc.includes('XP दोगुना हो गया!'), 'adService.js must preserve XP दोगुना हो गया! for hi');
});

test('Universal 36-Locale Quality Gate: 100% notes parity, 0 Cyrillic leaks, localized Gold Card XML, news glossaries & stories', () => {
  const cyrRe = /[а-яА-ЯёЁ]/;
  const ruOnlyRe = /[ыэёЫЭЁ]/;
  const getPh = (s) => (String(s || '').match(/\{[a-zA-Z0-9_]+\}/g) || []).sort().join(',');

  const enUi = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'en.json'), 'utf8'));
  const ruWords = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, 'ru.json'), 'utf8'));
  const storySrc = fs.readFileSync(path.join(FRONTEND_DIR, 'components', 'modals', 'storyTranslations.js'), 'utf8');

  for (const lang of SUPPORTED_LOCALE_CODES) {
    // 1. i18n_lang parity & zero leaks
    const ui = JSON.parse(fs.readFileSync(path.join(I18N_DIR, `${lang}.json`), 'utf8'));
    for (const k of Object.keys(enUi)) {
      assert.ok(ui[k] !== undefined && ui[k] !== '', `i18n_lang/${lang}.json missing key "${k}"`);
      assert.equal(getPh(ui[k]), getPh(enUi[k]), `i18n_lang/${lang}.json placeholder mismatch on "${k}"`);
      if (!CYRILLIC_LOCALES.has(lang)) {
        assert.equal(cyrRe.test(String(ui[k])), false, `i18n_lang/${lang}.json Cyrillic leak in "${k}": ${ui[k]}`);
      }
      if (lang === 'bg' || lang === 'uk') {
        assert.equal(ruOnlyRe.test(String(ui[k])), false, `i18n_lang/${lang}.json Russian-only char in "${k}": ${ui[k]}`);
      }
    }

    // 2. words_lang 100% notes parity & zero Cyrillic leaks
    const lw = JSON.parse(fs.readFileSync(path.join(WORDS_LANG_DIR, `${lang}.json`), 'utf8'));
    for (const [idKey, ruVal] of Object.entries(ruWords)) {
      const ruNote = Array.isArray(ruVal) ? String(ruVal[1] || '').trim() : '';
      const lVal = lw[idKey];
      const lNote = Array.isArray(lVal) ? String(lVal[1] || '').trim() : '';
      if (ruNote) {
        assert.ok(lNote.length > 0, `words_lang/${lang}.json id "${idKey}" is missing note`);
      }
      if (!CYRILLIC_LOCALES.has(lang)) {
        // en intentionally keeps Russian word-translation fallback; check en notes only
        const lText = lang === 'en' ? lNote : (Array.isArray(lVal) ? lVal.join(' ') : String(lVal || ''));
        assert.equal(cyrRe.test(lText), false, `words_lang/${lang}.json id "${idKey}" Cyrillic leak: ${lText}`);
      }
      if (lang === 'bg' || lang === 'uk') {
        const lText = Array.isArray(lVal) ? lVal.join(' ') : String(lVal || '');
        assert.equal(ruOnlyRe.test(lText), false, `words_lang/${lang}.json id "${idKey}" Russian-only char: ${lText}`);
      }
    }

    // 3. Android strings.xml Gold Card localized for all 35 non-en locales
    if (lang !== 'en') {
      const folder = lang === 'zh' ? 'values-b+zh+Hans' : `values-${lang}`;
      const xml = fs.readFileSync(path.join(ANDROID_RES_DIR, folder, 'strings.xml'), 'utf8');
      assert.equal(xml.includes('name="widget_gold_card_name">Gold Card</string>'), false, `${folder}/strings.xml must localize widget_gold_card_name`);
    }

    // 4. Daily News starter demo glossaries exist for all 36 locales
    const edition = getStarterDemoEdition(lang, lang.toUpperCase());
    assert.equal(edition.articles.length, 3);
    for (const article of edition.articles) {
      const gloss = article.glossaries && article.glossaries[lang];
      assert.ok(gloss && typeof gloss === 'object' && Object.keys(gloss).length > 0, `Article ${article.id} missing glossaries.${lang}`);
    }

    // 5. storyTranslations.js storyTitle0 translated for all 35 non-en locales
    if (lang !== 'en') {
      const blockStart = storySrc.indexOf(`"${lang}": {`);
      assert.ok(blockStart !== -1, `storyTranslations.js missing block "${lang}"`);
      const slice = storySrc.slice(blockStart, blockStart + 1500);
      assert.equal(slice.includes('"storyTitle0": "Japanese Fairy Tales by Yei Theodora Ozaki"'), false, `storyTranslations.js "${lang}" storyTitle0 must be translated`);
    }
  }

  // 6. Regional XP phrases preserved in adService.js
  const adSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'services', 'adService.js'), 'utf8');
  for (const phrase of ['Duplicar XP', 'Dobrar XP', 'Podwój XP', 'XPを2倍にする', 'XP екі еселеу', 'XP दोगुना करें', 'ڈبل XP', '双倍经验']) {
    assert.ok(adSrc.includes(phrase), `adService.js missing regional XP phrase: ${phrase}`);
  }
});

test('Google Play store listings quality gate: all 36 locales covered, char limits, no 100% free / outdated 33 langs / 100-word story claims', () => {
  const listingsDir = path.join(ROOT, 'google_play_assets', 'store_listings');
  const files = fs.readdirSync(listingsDir).filter((f) => f.endsWith('.md')).sort();
  assert.ok(files.length >= 36, `Expected at least 36 store listing files, got ${files.length}`);

  for (const lang of SUPPORTED_LOCALE_CODES) {
    const fileName = lang === 'zh' ? 'zh-CN.md' : `${lang}.md`;
    assert.ok(fs.existsSync(path.join(listingsDir, fileName)), `Missing Google Play store listing for locale "${lang}": ${fileName}`);
  }

  const free100Re = /100\s*%.*(free|бесплат|zdarma|tasuta|ilmainen|무료|無料|বিনামূল্যে|مفت|gratis|gratuit|kostenlos|ingyenes|δωρεάν|bezmaksas|nemokam|zadarmo|brezplač|besplatn|gratuito|gratuită|ücretsiz|رایگان|निःशुल्क|miễn phí|ฟรี|مجاني|免费|тегін|безкоштовн)|(free|бесплат|zdarma|tasuta|ilmainen|무료|無料|বিনামূল্যে|مفت|gratis|gratuit|kostenlos|ingyenes|δωρεάν|bezmaksas|nemokam|zadarmo|brezplač|besplatn|gratuito|gratuită|ücretsiz|رایگان|निःशुल्क|miễn phí|ฟรี|مجاني|免费|тегін|безкоштовн).*100\s*%/i;
  const outdatedLangsRe = /\b33\s+(IDIOMAS|idiomas|SPRÅK|språk|NGÔN NGỮ|TALEN|talen|languages|язык)|32 ngôn ngữ khác/i;

  for (const f of files) {
    const txt = fs.readFileSync(path.join(listingsDir, f), 'utf8');
    const lines = txt.split(/\r?\n/);
    const hIdx = [];
    lines.forEach((l, i) => {
      if (/^#{2,3}\s/.test(l)) hIdx.push(i);
    });
    assert.ok(hIdx.length >= 3, `${f}: expected 3 section headings (title/short/full), found ${hIdx.length}`);

    const title = lines.slice(hIdx[0] + 1, hIdx[1]).join('\n').trim();
    const shortDesc = lines.slice(hIdx[1] + 1, hIdx[2]).join('\n').trim();
    const fullDesc = lines.slice(hIdx[2] + 1).join('\n').trim();

    assert.ok(title.length >= 1 && title.length <= 30, `${f}: title length ${title.length} out of [1, 30]: "${title}"`);
    assert.ok(shortDesc.length >= 1 && shortDesc.length <= 80, `${f}: shortDesc length ${shortDesc.length} out of [1, 80]: "${shortDesc}"`);
    assert.ok(fullDesc.length >= 1 && fullDesc.length <= 4000, `${f}: fullDesc length ${fullDesc.length} out of [1, 4000]`);

    assert.equal(free100Re.test(fullDesc), false, `${f}: must not contain hard "100% free" claim`);
    assert.equal(outdatedLangsRe.test(fullDesc), false, `${f}: must not contain outdated 33-language count`);

    const paras = fullDesc.split(/\n\s*\n/);
    const storyPara = paras.find((p) => p.includes('📖'));
    if (storyPara) {
      assert.equal(/100|۱۰۰|১০০/.test(storyPara), false, `${f}: story section must use 50-word cadence, not 100: ${storyPara}`);
    }
  }
});
