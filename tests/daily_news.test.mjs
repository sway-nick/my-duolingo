import test from 'node:test';
import assert from 'node:assert/strict';

import { SUPPORTED_LOCALE_CODES } from '../frontend/config/locales.js';
import { NEWS_I18N, getNewsStrings } from '../frontend/services/newsI18n.js';
import {
  lookupGlossaryWord,
  normalizeNewsLocale,
  detectUserNewsCountry,
  getArticleGlossaryForLocale,
  getStarterDemoEdition,
  isNewsEditionStale,
  pingActiveNewsLocale,
  PRO_PING_COOLDOWN_MS,
  TIMEZONE_TO_COUNTRY,
  LOCALE_DEFAULT_COUNTRY,
  GLOBAL_NEWS_DOC_ID as CLIENT_GLOBAL_NEWS_DOC_ID,
} from '../frontend/services/newsService.js';
import {
  DAILY_CATEGORY_PLANS,
  getDailyCategoryPlan,
  isMalformedTextFragment,
  GLOBAL_NEWS_DOC_ID,
  DEFAULT_GLOBAL_LOCALES,
  MAX_GLOBAL_ACTIVE_LOCALES,
  ACTIVE_WINDOW_DAYS,
  MAX_DYNAMIC_PRO_COUNTRIES,
  MIN_REQUEST_PACING_MS,
  GEMINI_MODEL_CONFIGS,
  LOCALE_LANGUAGE_NAMES,
  COUNTRY_NEWS_CONFIG,
  DEFAULT_ACTIVE_COUNTRIES,
  collectGlobalTargetLocales,
  getEditionDateKey,
  isMorningWindowForCountry,
  isEligibleGenerationTimeForCountry,
  getLocalTimeForOffset,
  parseRssHeadlines,
  normalizeGeneratedArticles,
  extractInteractionOutputText,
  parseJsonLenient,
  parseForcedCountriesSpec,
  buildGeminiPrompt,
  getExistingNewsDoc,
  containsWarOrPoliticsContent,
  WAR_AND_POLITICS_STOPWORDS_REGEX,
  BANNED_OUTPUT_KEYWORDS_REGEX,
} from '../scripts/generate_daily_news.mjs';
import fs from 'node:fs';
import path from 'node:path';

test('NEWS_I18N covers all 36 supported locales with Finance category and complete UI strings', () => {
  assert.equal(SUPPORTED_LOCALE_CODES.length, 36);
  const requiredKeys = Object.keys(NEWS_I18N.en);
  assert.ok(requiredKeys.includes('catFinance'), 'Expected catFinance key');
  assert.ok(requiredKeys.includes('catScience'), 'Expected catScience key');
  assert.ok(requiredKeys.includes('catCulture'), 'Expected catCulture key');
  assert.ok(requiredKeys.includes('catEcology'), 'Expected catEcology key');
  assert.ok(!requiredKeys.includes('catSports'), 'catSports should be replaced by catFinance');

  for (const code of SUPPORTED_LOCALE_CODES) {
    assert.ok(NEWS_I18N[code], `Missing locale "${code}" in NEWS_I18N`);
    const strings = getNewsStrings(code);
    for (const key of requiredKeys) {
      assert.equal(typeof strings[key], 'string', `Missing key "${key}" for locale "${code}"`);
      assert.ok(strings[key].trim().length > 0, `Empty key "${key}" for locale "${code}"`);
    }
  }
});

test('LOCALE_LANGUAGE_NAMES covers all 36 supported locales', () => {
  assert.equal(Object.keys(LOCALE_LANGUAGE_NAMES).length, 36);
  for (const code of SUPPORTED_LOCALE_CODES) {
    assert.ok(LOCALE_LANGUAGE_NAMES[code], `Missing language name for "${code}"`);
  }
});

test('DEFAULT_ACTIVE_COUNTRIES covers core markets and active ad campaigns (Mexico, Colombia, LATAM)', () => {
  const adCountries = ['MX', 'CO', 'AR', 'CL', 'PE', 'BR', 'UA', 'KZ', 'US'];
  for (const c of adCountries) {
    assert.ok(DEFAULT_ACTIVE_COUNTRIES[c], `Missing ${c} in DEFAULT_ACTIVE_COUNTRIES`);
    assert.ok(COUNTRY_NEWS_CONFIG[c], `Missing ${c} in COUNTRY_NEWS_CONFIG`);
    assert.ok(COUNTRY_NEWS_CONFIG[c].hl, `Missing hl for ${c}`);
    assert.ok(COUNTRY_NEWS_CONFIG[c].gl, `Missing gl for ${c}`);
    assert.ok(COUNTRY_NEWS_CONFIG[c].ceid, `Missing ceid for ${c}`);
    assert.ok(typeof COUNTRY_NEWS_CONFIG[c].tz === 'number', `Missing tz for ${c}`);
  }
  // LATAM timezone detection
  assert.equal(detectUserNewsCountry('es', { timeZone: 'America/Bogota' }), 'CO');
  assert.equal(detectUserNewsCountry('es', { timeZone: 'America/Mexico_City' }), 'MX');
  assert.equal(detectUserNewsCountry('es', { timeZone: 'America/Santiago' }), 'CL');
  assert.equal(detectUserNewsCountry('es', { timeZone: 'America/Lima' }), 'PE');
  assert.equal(detectUserNewsCountry('es', { timeZone: 'America/Argentina/Buenos_Aires' }), 'AR');
  assert.equal(detectUserNewsCountry('pt', { timeZone: 'America/Sao_Paulo' }), 'BR');
});

test('detectUserNewsCountry separates country (by timezone) from interface language', () => {
  // User in Kazakhstan with Russian UI -> KZ news + Russian word translations
  assert.equal(detectUserNewsCountry('ru', { timeZone: 'Asia/Almaty' }), 'KZ');
  // User in Ukraine with Russian UI -> UA news + Russian word translations
  assert.equal(detectUserNewsCountry('ru', { timeZone: 'Europe/Kyiv' }), 'UA');
  assert.equal(detectUserNewsCountry('ru', { timeZone: 'Europe/Kiev' }), 'UA');
  // User in Germany with English UI -> DE news
  assert.equal(detectUserNewsCountry('en', { timeZone: 'Europe/Berlin' }), 'DE');
  // Fallback to navigator region tag when timezone is unknown
  assert.equal(detectUserNewsCountry('ru', { timeZone: 'Etc/UTC', navigatorLang: 'ru-KZ' }), 'KZ');
  // Fallback to default locale country when both unknown
  assert.equal(detectUserNewsCountry('uk', { timeZone: 'Etc/UTC', navigatorLang: 'uk' }), 'UA');
});

test('getArticleGlossaryForLocale picks the user interface language glossary from multi-language article', () => {
  const article = {
    glossaries: {
      ru: { growth: 'рост' },
      uk: { growth: 'зростання' },
      kk: { growth: 'өсу' },
    },
  };
  assert.equal(lookupGlossaryWord('growth', getArticleGlossaryForLocale(article, 'ru')), 'рост');
  assert.equal(lookupGlossaryWord('growth', getArticleGlossaryForLocale(article, 'uk')), 'зростання');
  assert.equal(lookupGlossaryWord('growth', getArticleGlossaryForLocale(article, 'kk')), 'өсу');
});

test('lookupGlossaryWord matches exact and inflected English word forms', () => {
  const glossary = {
    battery: 'аккумулятор',
    charge: 'заряжать',
    city: 'город',
    run: 'бежать',
    make: 'делать',
    merchant: 'продавец',
  };

  assert.equal(lookupGlossaryWord('Battery', glossary), 'аккумулятор');
  assert.equal(lookupGlossaryWord('batteries', glossary), 'аккумулятор');
  assert.equal(lookupGlossaryWord('charges', glossary), 'заряжать');
  assert.equal(lookupGlossaryWord('charged', glossary), 'заряжать');
  assert.equal(lookupGlossaryWord('cities', glossary), 'город');
  assert.equal(lookupGlossaryWord('running', glossary), 'бежать');
  assert.equal(lookupGlossaryWord('making', glossary), 'делать');
  assert.equal(lookupGlossaryWord("merchant's", glossary), 'продавец');
  assert.equal(lookupGlossaryWord('unknownword', glossary), null);
});

test('normalizeNewsLocale handles region tags and unsupported fallbacks', () => {
  assert.equal(normalizeNewsLocale('pt-BR'), 'pt');
  assert.equal(normalizeNewsLocale('es-MX'), 'es');
  assert.equal(normalizeNewsLocale('uk_UA'), 'uk');
  assert.equal(normalizeNewsLocale('xx'), 'en');
});

test('isMorningWindowForCountry triggers only during 06:00–07:59 local time', () => {
  assert.ok(COUNTRY_NEWS_CONFIG.KZ);
  // 01:30 UTC -> KZ (UTC+5) is 06:30 (true), UA (UTC+2) is 03:30 (false)
  const utc0130 = new Date('2026-11-22T01:30:00Z');
  assert.equal(isMorningWindowForCountry('KZ', utc0130), true);
  assert.equal(isMorningWindowForCountry('UA', utc0130), false);

  // 04:15 UTC -> UA (UTC+2) is 06:15 (true), KZ (UTC+5) is 09:15 (false)
  const utc0415 = new Date('2026-11-22T04:15:00Z');
  assert.equal(isMorningWindowForCountry('UA', utc0415), true);
  assert.equal(isMorningWindowForCountry('KZ', utc0415), false);

  // Fractional timezone: IN (UTC+5.5) at 01:00 UTC -> 06:30 local
  const utc0100 = new Date('2026-11-22T01:00:00Z');
  assert.equal(isMorningWindowForCountry('IN', utc0100), true);
  assert.equal(getLocalTimeForOffset(5.5, utc0100).hour, 6);
});

test('isEligibleGenerationTimeForCountry allows generation globally', () => {
  const utc0130 = new Date('2026-11-22T01:30:00Z');
  assert.equal(isEligibleGenerationTimeForCountry('KZ', utc0130), true);
  assert.equal(isEligibleGenerationTimeForCountry('UA', utc0130), true);

  const utc0730 = new Date('2026-11-22T07:30:00Z');
  assert.equal(isEligibleGenerationTimeForCountry('UA', utc0730), true);
  assert.equal(isMorningWindowForCountry('UA', utc0730), false);
});

test('parseForcedCountriesSpec parses COUNTRY:lang+lang format', () => {
  const m = parseForcedCountriesSpec('KZ:ru+kk,UA:uk+ru,US:en');
  assert.deepEqual(Array.from(m.get('KZ')), ['ru', 'kk']);
  assert.deepEqual(Array.from(m.get('UA')), ['uk', 'ru']);
  assert.deepEqual(Array.from(m.get('US')), ['en']);
});

test('parseRssHeadlines extracts clean title and sourceName without HTML tags', () => {
  const sampleXml = `
    <rss><channel>
      <item>
        <title><![CDATA[New Solar Battery Reaches Record Efficiency - TechCrunch]]></title>
        <source>TechCrunch</source>
        <description><![CDATA[<a href="https://example.com">Read more</a> about solar cells.]]></description>
      </item>
    </channel></rss>
  `;
  const items = parseRssHeadlines(sampleXml, 'technology', 5);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'New Solar Battery Reaches Record Efficiency');
  assert.equal(items[0].sourceName, 'TechCrunch');
});

test('normalizeGeneratedArticles supports tech, finance, positive and multi-language glossaries', () => {
  const raw = [
    { category: 'tech', title: 'A', paragraphs: ['P1'], sourceName: 'The Verge', glossaries: { ru: { 'Solar!': 'солнечный' } } },
    { category: 'business', title: 'B', paragraphs: ['P2'], sourceName: 'Bloomberg', glossaries: { ru: { market: 'рынок' }, kk: { market: 'нарық' } } },
    { category: 'positive', title: 'C', paragraphs: ['P3'], sourceName: 'Good News', glossaries: {} },
    { category: 'tech', title: 'D', paragraphs: ['P4'], sourceName: 'Extra', glossaries: {} },
  ];
  const out = normalizeGeneratedArticles(raw, ['ru', 'kk']);
  assert.equal(out.length, 3);
  assert.equal(out[0].category, 'tech');
  assert.equal(out[0].glossaries.ru.solar, 'солнечный');
  assert.equal(out[1].category, 'finance');
  assert.equal(out[1].glossaries.kk.market, 'нарық');
  assert.equal(out[0].sourceUrl, undefined);
});

test('getStarterDemoEdition returns 1 Tech + 1 Finance + 1 Positive with multi-language glossaries', () => {
  const ed = getStarterDemoEdition('ru', 'KZ');
  assert.equal(ed.country, 'KZ');
  assert.equal(ed.locale, 'ru');
  assert.equal(ed.articles.length, 3);
  assert.deepEqual(ed.articles.map((a) => a.category), ['tech', 'finance', 'positive']);
  assert.ok(Object.keys(ed.articles[1].glossaries.ru).length > 10);
});

test('buildGeminiPrompt injects previous day stories into deduplication block', () => {
  const headlines = [
    { topic: 'technology', title: 'Fresh Headline 1', sourceName: 'Wire' },
    { topic: 'business', title: 'Fresh Headline 2', sourceName: 'Wire' },
  ];
  const previousArticles = [
    { title: 'Yesterday Starship Launch Story' },
    { title: 'Yesterday Grand Theft Auto Debut' },
  ];

  const promptWithDeduplication = buildGeminiPrompt('MX', ['es'], headlines, previousArticles);
  assert.ok(promptWithDeduplication.includes('DEDUPLICATION'));
  assert.ok(promptWithDeduplication.includes('Yesterday Starship Launch Story'));
  assert.ok(promptWithDeduplication.includes('Yesterday Grand Theft Auto Debut'));
  assert.ok(promptWithDeduplication.includes('Strictly DO NOT repeat'));

  const promptWithoutPrevious = buildGeminiPrompt('MX', ['es'], headlines, []);
  assert.ok(!promptWithoutPrevious.includes('DEDUPLICATION'));
  assert.ok(promptWithoutPrevious.includes('Pick 3 completely fresh and engaging stories.'));
});

test('containsWarOrPoliticsContent filters out war, drones, weapons, missiles in multiple languages', () => {
  assert.equal(containsWarOrPoliticsContent('UK Discovers Fake Explosives for Drones'), true);
  assert.equal(containsWarOrPoliticsContent('Безпілотники атакували одразу декілька НПЗ'), true);
  assert.equal(containsWarOrPoliticsContent('Удар по російському корвету "Меркурій"'), true);
  assert.equal(containsWarOrPoliticsContent('Британія закупила вибухівку для ударних дронів'), true);
  assert.equal(containsWarOrPoliticsContent('Росія закуповує танки у Китаї'), true);
  assert.equal(containsWarOrPoliticsContent('Стрілянина біля торгового центру, є поранені'), true);
  assert.equal(containsWarOrPoliticsContent('Новые ракеты и военные учения армии'), true);

  // Peaceful tech / business headlines must be allowed:
  assert.equal(containsWarOrPoliticsContent('New Solar Battery Reaches Record Efficiency'), false);
  assert.equal(containsWarOrPoliticsContent('Google Pixel 11: новини, оновлення та особливості'), false);
  assert.equal(containsWarOrPoliticsContent('Казахстанский стартап привлек миллион долларов на развитие ИИ'), false);
});

test('parseRssHeadlines automatically drops war and drone items from feed', () => {
  const sampleXml = `
    <rss><channel>
      <item>
        <title><![CDATA[Британія закупила вибухівку для ударних дронів ЗСУ - РБК-Україна]]></title>
        <source>РБК-Україна</source>
        <description><![CDATA[Деталі постачання безпілотників]]></description>
      </item>
      <item>
        <title><![CDATA[Next-Gen Smartphone Displays Promise Zero Glare - Tech Daily]]></title>
        <source>Tech Daily</source>
        <description><![CDATA[Innovative screen crystals reduce glare]]></description>
      </item>
    </channel></rss>
  `;
  const items = parseRssHeadlines(sampleXml, 'technology', 5);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'Next-Gen Smartphone Displays Promise Zero Glare');
});

test('normalizeGeneratedArticles drops articles containing banned war or military keywords', () => {
  const badArticle = [
    {
      category: 'tech',
      title: 'Army Unveils Advanced Recon Drone',
      paragraphs: ['A new military drone was deployed today for defense operations.'],
      sourceName: 'Defense News',
      glossaries: { en: { drone: 'flying robot' } }
    },
    {
      category: 'tech',
      title: 'New Solar Powered Bicycle',
      paragraphs: ['Engineers created an electric bicycle powered by clean solar panels.'],
      sourceName: 'Clean Tech',
      glossaries: { en: { bicycle: 'two wheeled vehicle' } }
    }
  ];
  const out = normalizeGeneratedArticles(badArticle, ['en']);
  assert.equal(out.length, 1);
  assert.equal(out[0].title, 'New Solar Powered Bicycle');
});

test('getEditionDateKey returns a single canonical UTC YYYY-MM-DD date across timezones', () => {
  // Even late on Dec 5 UTC (when UTC+5/+9 have crossed local midnight), global edition date stays 2026-12-05
  assert.equal(getEditionDateKey(new Date('2026-12-05T22:25:09Z')), '2026-12-05');
  assert.equal(getEditionDateKey(new Date('2026-12-06T05:23:00Z')), '2026-12-06');
});

test('GEMINI_MODEL_CONFIGS uses non-deprecated Gemini 3.5+ / 4 models and valid thinking levels', () => {
  assert.ok(GEMINI_MODEL_CONFIGS.length >= 2);
  for (const cfg of GEMINI_MODEL_CONFIGS) {
    assert.ok(!cfg.model.startsWith('gemini-2.'), `Deprecated model ${cfg.model} must not be used`);
    assert.ok(!cfg.model.startsWith('gemini-1.'), `Deprecated model ${cfg.model} must not be used`);
    if (cfg.model.startsWith('gemini-4-')) {
      assert.notEqual(cfg.thinkingLevel, 'minimal', 'Gemini 4 models reject minimal thinking_level');
    }
    assert.ok(cfg.maxOutputTokens >= 32768);
  }
});

test('extractInteractionOutputText and parseJsonLenient handle Interactions API steps and code fences', () => {
  const interactionPayload = {
    id: 'inter_123',
    status: 'completed',
    steps: [
      { type: 'thought', signature: 'sig_1', summary: 'Selecting peaceful tech/finance/science stories' },
      {
        type: 'model_output',
        content: [
          {
            type: 'text',
            text: '```json\n{"articles":[{"category":"tech","title":"Clean Chip","paragraphs":["Fast chip."],"sourceName":"Wired","glossaries":{"en":{"chip":"processor"}}}]}\n```',
          },
        ],
      },
    ],
  };
  const raw = extractInteractionOutputText(interactionPayload);
  const parsed = parseJsonLenient(raw);
  assert.equal(parsed.articles.length, 1);
  assert.equal(parsed.articles[0].title, 'Clean Chip');
});

test('every mapped country in TIMEZONE_TO_COUNTRY and LOCALE_DEFAULT_COUNTRY has COUNTRY_NEWS_CONFIG', () => {
  const allCountries = new Set([
    ...Object.values(TIMEZONE_TO_COUNTRY),
    ...Object.values(LOCALE_DEFAULT_COUNTRY),
  ]);
  for (const c of allCountries) {
    assert.ok(COUNTRY_NEWS_CONFIG[c], `Missing COUNTRY_NEWS_CONFIG entry for "${c}"`);
    assert.ok(COUNTRY_NEWS_CONFIG[c].name.length > 2, `Expected full country name for "${c}"`);
  }
});

test('isNewsEditionStale flags zombie editions older than 2 days while keeping today and yesterday valid', () => {
  assert.equal(isNewsEditionStale('2026-12-06', '2026-12-06', 2), false);
  assert.equal(isNewsEditionStale('2026-12-05', '2026-12-06', 2), false);
  assert.equal(isNewsEditionStale('2026-12-04', '2026-12-06', 2), false);
  assert.equal(isNewsEditionStale('2026-11-22', '2026-12-06', 2), true);
  assert.equal(isNewsEditionStale('', '2026-12-06', 2), true);
});

test('generate_daily_news.yml disables duplicate cron schedule and keeps workflow_dispatch + concurrency guard', () => {
  const wf = fs.readFileSync(path.resolve('.github/workflows/generate_daily_news.yml'), 'utf8');
  const cronMatches = wf.match(/^\s*-\s*cron:\s*['"][^'"]+['"]/gm) || [];
  assert.equal(cronMatches.length, 0, `Expected 0 cron schedules (single daily external workflow_dispatch), found ${cronMatches.length}`);
  assert.ok(wf.includes('workflow_dispatch:'), 'Expected workflow_dispatch trigger in generate_daily_news.yml');
  assert.ok(wf.includes('concurrency:'), 'Expected concurrency lock in generate_daily_news.yml');
});

test('Free Tier quota guards: PRO-only locale pings, 3-day heartbeat cooldown, 7-day window, and <=15 RPM pacing', async () => {
  assert.equal(ACTIVE_WINDOW_DAYS, 7);
  assert.ok(MAX_DYNAMIC_PRO_COUNTRIES <= 16, 'Dynamic PRO countries cap keeps total daily requests <= 25');
  assert.ok(MIN_REQUEST_PACING_MS >= 4000, 'Pacing >= 4s keeps throughput safely below 15 RPM Free Tier limit');
  assert.equal(PRO_PING_COOLDOWN_MS, 3 * 86400 * 1000);
  assert.equal(GEMINI_MODEL_CONFIGS[0].model, 'gemini-3.5-flash-lite');
  assert.equal(GEMINI_MODEL_CONFIGS[1].model, 'gemini-3.1-flash-lite');

  // Non-PRO users must NEVER trigger news_active_locales Firestore writes or inflate country generation
  const freePingResult = await pingActiveNewsLocale('zh', 'MO');
  assert.equal(freePingResult, false);
});

test('Global Daily News mode: valid WW doc ID, active locales aggregation, compact 8-10 word prompt, and clean UI header', () => {
  assert.equal(GLOBAL_NEWS_DOC_ID, 'WW');
  assert.equal(CLIENT_GLOBAL_NEWS_DOC_ID, 'WW');
  assert.match(GLOBAL_NEWS_DOC_ID, /^[A-Z]{2}$/, 'GLOBAL_NEWS_DOC_ID must match ^[A-Z]{2}$ in firestore.rules');
  assert.deepEqual(DEFAULT_GLOBAL_LOCALES, ['en', 'ru', 'uk', 'kk', 'es', 'pt']);

  const activeMap = new Map([
    ['DE', new Set(['de', 'en'])],
    ['TR', new Set(['tr', 'invalid_xx'])],
    ['JP', new Set(['ja'])],
  ]);
  const collected = collectGlobalTargetLocales(activeMap, MAX_GLOBAL_ACTIVE_LOCALES);
  assert.deepEqual(collected, ['en', 'ru', 'uk', 'kk', 'es', 'pt', 'de', 'tr', 'ja']);
  assert.equal(collectGlobalTargetLocales(activeMap, 4).length, 4);

  const headlines = [
    { topic: 'technology', title: 'Global AI Chip Launch', sourceName: 'Tech Wire' },
    { topic: 'business', title: 'Green Energy Fund Expands', sourceName: 'Finance Wire' },
  ];
  const prev = [{ title: 'Yesterday Space Telescope Story' }];
  const globalPrompt = buildGeminiPrompt('WW', ['en', 'ru', 'es'], headlines, prev);
  assert.ok(globalPrompt.includes("today's global world news headlines"), 'Global prompt must address global world news');
  assert.ok(!globalPrompt.includes('for WW (WW)'), 'Global prompt must not format WW as a country name');
  assert.ok(globalPrompt.includes("yesterday's global edition"), 'Global deduplication must mention global edition');
  assert.ok(globalPrompt.includes('Yesterday Space Telescope Story'));
  assert.ok(globalPrompt.includes('8–10 key non-trivial lowercase English BASE LEMMAS'), 'Prompt must request compact 8-10 word glossaries in base lemma form');

  const viewSrc = fs.readFileSync(path.resolve('frontend/components/favorites/DailyNewsView.js'), 'utf8');
  assert.ok(
    viewSrc.includes("editionCountry === 'WW'"),
    'DailyNewsView must hide region suffix for global WW editions'
  );
});

test('splitIntoSentences is lossless for version numbers, decimals, domains, and abbreviations', async () => {
  const { splitIntoSentences } = await import('../frontend/components/favorites/DailyNewsView.js');

  const title = 'Linux 6.19.4 adds HDMI 2.1 support for AMD graphics cards';
  assert.deepEqual(splitIntoSentences(title), [title]);

  const body =
    'Dr. Smith said the U.S. team invested $3.5 billion into clean ocean tech. Targets keep warming below 1.5°C! More updates appear on science.org today.';
  assert.deepEqual(splitIntoSentences(body), [
    'Dr. Smith said the U.S. team invested $3.5 billion into clean ocean tech.',
    'Targets keep warming below 1.5°C!',
    'More updates appear on science.org today.',
  ]);
});

test('Daily News rotation covers science, culture, ecology with anti-AI cap and rejects malformed fragments', () => {
  assert.equal(DAILY_CATEGORY_PLANS.length, 3);
  const seen = new Set();
  for (const d of ['2026-12-25', '2026-12-26', '2026-12-27']) {
    const plan = getDailyCategoryPlan(d);
    assert.equal(plan.length, 3);
    assert.equal(new Set(plan).size, 3, 'Each day must have 3 distinct categories');
    const techCount = plan.filter((c) => c === 'tech').length;
    assert.ok(techCount <= 1, 'At most 1 tech story per day');
    const diverseCount = plan.filter((c) => c === 'science' || c === 'culture' || c === 'ecology').length;
    assert.ok(diverseCount >= 2, 'At least 2 science/culture/ecology stories per day');
    for (const c of plan) seen.add(c);
  }
  for (const expected of ['science', 'culture', 'ecology', 'tech', 'finance']) {
    assert.ok(seen.has(expected), `3-day rotation must cover ${expected}`);
  }

  // Category aliases and fragment filtering
  assert.equal(isMalformedTextFragment('4, brings exciting news for computer users.'), true);
  assert.equal(isMalformedTextFragment(', broken title'), true);
  assert.equal(isMalformedTextFragment('support for AMD graphics cards'), true);
  assert.equal(isMalformedTextFragment('iPhone 17 Battery Upgrade'), false);

  const normalized = normalizeGeneratedArticles([
    { category: 'environment', title: 'Coral Reef Recovery Accelerates', paragraphs: ['Divers documented healthy new coral growth.'], sourceName: 'Nature' },
    { category: 'arts', title: 'Ancient Fresco Restored in Rome', paragraphs: ['Curators opened a restored gallery this week.'], sourceName: 'Culture Wire' },
    { category: 'discovery', title: 'Astronomers Map Distant Ocean World', paragraphs: ['Researchers used a space telescope to study the atmosphere.'], sourceName: 'Space' },
    { category: 'tech', title: '1 support for AMD graphics cards', paragraphs: ['4, brings exciting news.'], sourceName: 'Broken' },
  ], ['en']);
  assert.deepEqual(normalized.map((a) => a.category), ['ecology', 'culture', 'science']);

  const prompt = buildGeminiPrompt('WW', ['en', 'ru'], [{ topic: 'science', title: 'Test', sourceName: 'Wire' }], [], '2026-12-25');
  assert.ok(prompt.includes('ANTI-REPETITION & ANTI-AI RULE'), 'Prompt must include anti-AI repetition rule');
  assert.ok(prompt.includes('rotating category plan'), 'Prompt must include rotating category plan');
});




