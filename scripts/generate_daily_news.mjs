#!/usr/bin/env node
/**
 * Daily News Generator for English Breakfast (PRO feature)
 *
 * Separates NEWS REGION (ISO-2 country, e.g. KZ, UA, DE, US) from INTERFACE LANGUAGE
 * (e.g. ru, uk, kk, de, en).
 *
 * Architecture for stable 1x/day global updates:
 *   - Uses a single canonical UTC daily edition key (`getEditionDateKey()`, `YYYY-MM-DD`)
 *     so all active countries update synchronously once per 24h without midnight timezone splits
 *     or repeated evening re-generations.
 *   - Uses current GA Gemini Interactions API (`POST /v1/interactions`) with `gemini-3.5-flash-lite`
 *     and automatic fallback to `gemini-4-hydrogen` (no deprecated `gemini-2.5-*`/`gemini-2.0-*` models
 *     or deprecated sampling parameters), plus exponential backoff retries.
 *   - Isolates each country in its own `try / catch` with an automatic retry pass so a transient
 *     RSS or API error on one country never aborts updates for the rest of the world.
 *   - Overwrites Firestore `daily_news/{COUNTRY}` in place (0 history bloat) and cleans up
 *     inactive `daily_news` (>2d) and `news_active_locales` (>14d) documents.
 *
 * Environment variables:
 *   GEMINI_API_KEY                 - Google Gemini API key
 *   FIREBASE_SERVICE_ACCOUNT_JSON  - Firebase Service Account JSON with Firestore read/write
 *   FIREBASE_PROJECT_ID            - Defaults to "english-breakfast-181ba"
 *   FORCE_COUNTRIES                - Optional comma-separated country[:langs] (e.g. "KZ:ru+kk,UA:uk+ru,US:en")
 *   FORCE_ALL                      - Optional "true" to regenerate today's edition for all active countries
 *   DRY_RUN                        - Optional "true" to print generated JSON without writing to Firestore
 */

import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DEFAULT_FIREBASE_PROJECT_ID = 'english-breakfast-181ba';
export const GLOBAL_NEWS_DOC_ID = 'WW';
export const DEFAULT_GLOBAL_LOCALES = ['en', 'ru', 'uk', 'kk', 'es', 'pt'];
export const MAX_GLOBAL_ACTIVE_LOCALES = 18;
export const ACTIVE_WINDOW_DAYS = 7;
const STALE_INACTIVE_NEWS_DAYS = 2;
export const MAX_DYNAMIC_PRO_COUNTRIES = 16; // Hard cap: 9 baseline + 16 dynamic = max 25 req/day (5% of 500 RPD Free Tier)
export const MIN_REQUEST_PACING_MS = 4200; // Keeps throughput <= ~12 RPM (safely under 15 RPM Free Tier cap)

export const GEMINI_MODEL_CONFIGS = [
  { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal', maxOutputTokens: 32768 }, // Free tier: 15 RPM / 500 RPD
  { model: 'gemini-3.1-flash-lite', thinkingLevel: 'minimal', maxOutputTokens: 32768 }, // Free tier backup: 15 RPM / 500 RPD
  { model: 'gemini-4-hydrogen', thinkingLevel: 'low', maxOutputTokens: 32768 }, // Secondary backup: 5 RPM / 20 RPD
];

export const LOCALE_LANGUAGE_NAMES = {
  ar: 'Arabic',
  bn: 'Bengali',
  bg: 'Bulgarian',
  zh: 'Simplified Chinese',
  hr: 'Croatian',
  cs: 'Czech',
  da: 'Danish',
  en: 'Simple English (short learner definition)',
  et: 'Estonian',
  fi: 'Finnish',
  fr: 'French',
  de: 'German',
  el: 'Greek',
  hi: 'Hindi',
  hu: 'Hungarian',
  id: 'Indonesian',
  it: 'Italian',
  ja: 'Japanese',
  kk: 'Kazakh',
  ko: 'Korean',
  lv: 'Latvian',
  lt: 'Lithuanian',
  fa: 'Persian (Farsi)',
  pl: 'Polish',
  pt: 'Brazilian Portuguese',
  ro: 'Romanian',
  ru: 'Russian',
  sk: 'Slovak',
  sl: 'Slovenian',
  es: 'Mexican / Latin American Spanish',
  sv: 'Swedish',
  th: 'Thai',
  tr: 'Turkish',
  uk: 'Ukrainian',
  ur: 'Urdu',
  vi: 'Vietnamese',
};

// Baseline active countries (core markets + active ad campaign regions: Mexico, Colombia & LATAM) generated daily.
export const DEFAULT_ACTIVE_COUNTRIES = {
  US: ['en'],
  UA: ['uk', 'ru'],
  KZ: ['ru', 'kk'],
  MX: ['es'],
  CO: ['es'],
  AR: ['es'],
  CL: ['es'],
  PE: ['es'],
  BR: ['pt'],
};

// ISO-2 Country -> Regional Google News RSS parameters & local timezone offset (hours)
export const COUNTRY_NEWS_CONFIG = {
  AE: { hl: 'ar', gl: 'AE', ceid: 'AE:ar', tz: 4, name: 'United Arab Emirates' },
  AM: { hl: 'ru', gl: 'AM', ceid: 'AM:ru', tz: 4, name: 'Armenia' },
  AR: { hl: 'es-419', gl: 'AR', ceid: 'AR:es-419', tz: -3, name: 'Argentina' },
  AT: { hl: 'de', gl: 'AT', ceid: 'AT:de', tz: 1, name: 'Austria' },
  AU: { hl: 'en-AU', gl: 'AU', ceid: 'AU:en', tz: 10, name: 'Australia' },
  AZ: { hl: 'ru', gl: 'AZ', ceid: 'AZ:ru', tz: 4, name: 'Azerbaijan' },
  BD: { hl: 'bn', gl: 'BD', ceid: 'BD:bn', tz: 6, name: 'Bangladesh' },
  BE: { hl: 'fr', gl: 'BE', ceid: 'BE:fr', tz: 1, name: 'Belgium' },
  BG: { hl: 'bg', gl: 'BG', ceid: 'BG:bg', tz: 2, name: 'Bulgaria' },
  BO: { hl: 'es-419', gl: 'BO', ceid: 'BO:es-419', tz: -4, name: 'Bolivia' },
  BR: { hl: 'pt-BR', gl: 'BR', ceid: 'BR:pt-419', tz: -3, name: 'Brazil' },
  BY: { hl: 'ru', gl: 'BY', ceid: 'BY:ru', tz: 3, name: 'Belarus' },
  CA: { hl: 'en-CA', gl: 'CA', ceid: 'CA:en', tz: -5, name: 'Canada' },
  CH: { hl: 'de', gl: 'CH', ceid: 'CH:de', tz: 1, name: 'Switzerland' },
  CL: { hl: 'es-419', gl: 'CL', ceid: 'CL:es-419', tz: -3, name: 'Chile' },
  CN: { hl: 'zh-CN', gl: 'CN', ceid: 'CN:zh-Hans', tz: 8, name: 'China' },
  CO: { hl: 'es-419', gl: 'CO', ceid: 'CO:es-419', tz: -5, name: 'Colombia' },
  CR: { hl: 'es-419', gl: 'CR', ceid: 'CR:es-419', tz: -6, name: 'Costa Rica' },
  CZ: { hl: 'cs', gl: 'CZ', ceid: 'CZ:cs', tz: 1, name: 'Czechia' },
  DE: { hl: 'de', gl: 'DE', ceid: 'DE:de', tz: 1, name: 'Germany' },
  DK: { hl: 'da', gl: 'DK', ceid: 'DK:da', tz: 1, name: 'Denmark' },
  DO: { hl: 'es-419', gl: 'DO', ceid: 'DO:es-419', tz: -4, name: 'Dominican Republic' },
  DZ: { hl: 'fr', gl: 'DZ', ceid: 'DZ:fr', tz: 1, name: 'Algeria' },
  EC: { hl: 'es-419', gl: 'EC', ceid: 'EC:es-419', tz: -5, name: 'Ecuador' },
  EE: { hl: 'et', gl: 'EE', ceid: 'EE:et', tz: 2, name: 'Estonia' },
  EG: { hl: 'ar', gl: 'EG', ceid: 'EG:ar', tz: 2, name: 'Egypt' },
  ES: { hl: 'es', gl: 'ES', ceid: 'ES:es', tz: 1, name: 'Spain' },
  FI: { hl: 'fi', gl: 'FI', ceid: 'FI:fi', tz: 2, name: 'Finland' },
  FR: { hl: 'fr', gl: 'FR', ceid: 'FR:fr', tz: 1, name: 'France' },
  GB: { hl: 'en-GB', gl: 'GB', ceid: 'GB:en', tz: 0, name: 'United Kingdom' },
  GE: { hl: 'ru', gl: 'GE', ceid: 'GE:ru', tz: 4, name: 'Georgia' },
  GR: { hl: 'el', gl: 'GR', ceid: 'GR:el', tz: 2, name: 'Greece' },
  GT: { hl: 'es-419', gl: 'GT', ceid: 'GT:es-419', tz: -6, name: 'Guatemala' },
  HK: { hl: 'zh-HK', gl: 'HK', ceid: 'HK:zh-Hant', tz: 8, name: 'Hong Kong' },
  HR: { hl: 'hr', gl: 'HR', ceid: 'HR:hr', tz: 1, name: 'Croatia' },
  HU: { hl: 'hu', gl: 'HU', ceid: 'HU:hu', tz: 1, name: 'Hungary' },
  ID: { hl: 'id', gl: 'ID', ceid: 'ID:id', tz: 7, name: 'Indonesia' },
  IE: { hl: 'en-IE', gl: 'IE', ceid: 'IE:en', tz: 0, name: 'Ireland' },
  IL: { hl: 'he', gl: 'IL', ceid: 'IL:he', tz: 2, name: 'Israel' },
  IN: { hl: 'hi', gl: 'IN', ceid: 'IN:hi', tz: 5.5, name: 'India' },
  IQ: { hl: 'ar', gl: 'EG', ceid: 'EG:ar', tz: 3, name: 'Iraq' },
  IR: { hl: 'fa', gl: 'IR', ceid: 'IR:fa', tz: 3.5, name: 'Iran' },
  IT: { hl: 'it', gl: 'IT', ceid: 'IT:it', tz: 1, name: 'Italy' },
  JP: { hl: 'ja', gl: 'JP', ceid: 'JP:ja', tz: 9, name: 'Japan' },
  KG: { hl: 'ru', gl: 'KZ', ceid: 'KZ:ru', tz: 6, name: 'Kyrgyzstan' },
  KR: { hl: 'ko', gl: 'KR', ceid: 'KR:ko', tz: 9, name: 'South Korea' },
  KW: { hl: 'ar', gl: 'AE', ceid: 'AE:ar', tz: 3, name: 'Kuwait' },
  KZ: {
    hl: 'ru',
    gl: 'KZ',
    ceid: 'KZ:ru',
    tz: 5,
    name: 'Kazakhstan',
    searchTopics: {
      technology: 'Казахстан технологии ИИ стартап when:3d',
      business: 'Казахстан финансы бизнес инвестиции when:3d',
      science: 'Казахстан наука инновации открытие when:3d',
    },
  },
  LT: { hl: 'lt', gl: 'LT', ceid: 'LT:lt', tz: 2, name: 'Lithuania' },
  LV: { hl: 'lv', gl: 'LV', ceid: 'LV:lv', tz: 2, name: 'Latvia' },
  MA: { hl: 'fr', gl: 'MA', ceid: 'MA:fr', tz: 1, name: 'Morocco' },
  MD: { hl: 'ro', gl: 'MD', ceid: 'MD:ro', tz: 2, name: 'Moldova' },
  MO: { hl: 'zh-HK', gl: 'HK', ceid: 'HK:zh-Hant', tz: 8, name: 'Macau' },
  MX: { hl: 'es-419', gl: 'MX', ceid: 'MX:es-419', tz: -6, name: 'Mexico' },
  MY: { hl: 'en-MY', gl: 'MY', ceid: 'MY:en', tz: 8, name: 'Malaysia' },
  NG: { hl: 'en-NG', gl: 'NG', ceid: 'NG:en', tz: 1, name: 'Nigeria' },
  NL: { hl: 'nl', gl: 'NL', ceid: 'NL:nl', tz: 1, name: 'Netherlands' },
  NO: { hl: 'no', gl: 'NO', ceid: 'NO:no', tz: 1, name: 'Norway' },
  NZ: { hl: 'en-NZ', gl: 'NZ', ceid: 'NZ:en', tz: 12, name: 'New Zealand' },
  PA: { hl: 'es-419', gl: 'PA', ceid: 'PA:es-419', tz: -5, name: 'Panama' },
  PE: { hl: 'es-419', gl: 'PE', ceid: 'PE:es-419', tz: -5, name: 'Peru' },
  PH: { hl: 'en-PH', gl: 'PH', ceid: 'PH:en', tz: 8, name: 'Philippines' },
  PK: { hl: 'ur', gl: 'PK', ceid: 'PK:ur', tz: 5, name: 'Pakistan' },
  PL: { hl: 'pl', gl: 'PL', ceid: 'PL:pl', tz: 1, name: 'Poland' },
  PT: { hl: 'pt-PT', gl: 'PT', ceid: 'PT:pt-150', tz: 0, name: 'Portugal' },
  PY: { hl: 'es-419', gl: 'PY', ceid: 'PY:es-419', tz: -3, name: 'Paraguay' },
  QA: { hl: 'ar', gl: 'AE', ceid: 'AE:ar', tz: 3, name: 'Qatar' },
  RO: { hl: 'ro', gl: 'RO', ceid: 'RO:ro', tz: 2, name: 'Romania' },
  RU: { hl: 'ru', gl: 'RU', ceid: 'RU:ru', tz: 3, name: 'Russia' },
  SA: { hl: 'ar', gl: 'SA', ceid: 'SA:ar', tz: 3, name: 'Saudi Arabia' },
  SE: { hl: 'sv', gl: 'SE', ceid: 'SE:sv', tz: 1, name: 'Sweden' },
  SG: { hl: 'en-SG', gl: 'SG', ceid: 'SG:en', tz: 8, name: 'Singapore' },
  SI: { hl: 'sl', gl: 'SI', ceid: 'SI:sl', tz: 1, name: 'Slovenia' },
  SK: { hl: 'sk', gl: 'SK', ceid: 'SK:sk', tz: 1, name: 'Slovakia' },
  TH: { hl: 'th', gl: 'TH', ceid: 'TH:th', tz: 7, name: 'Thailand' },
  TJ: { hl: 'ru', gl: 'KZ', ceid: 'KZ:ru', tz: 5, name: 'Tajikistan' },
  TR: { hl: 'tr', gl: 'TR', ceid: 'TR:tr', tz: 3, name: 'Turkey' },
  UA: {
    hl: 'uk',
    gl: 'UA',
    ceid: 'UA:uk',
    tz: 2,
    name: 'Ukraine',
    searchTopics: {
      technology: 'Україна технології гаджети "штучний інтелект" інновації стартап -війна -дрон -дрони -зброя -ракет -обстріл -удар -росія -рф -військ -путін -вибух when:3d',
      business: 'Україна бізнес інвестиції стартап економіка ринки -війна -зброя -санкції -обстріл -удар -руйнування when:3d',
      science: 'Україна наука відкриття космос екологія медицина -війна -зброя -дрон when:3d',
    },
  },
  US: { hl: 'en-US', gl: 'US', ceid: 'US:en', tz: -5, name: 'United States' },
  UY: { hl: 'es-419', gl: 'UY', ceid: 'UY:es-419', tz: -3, name: 'Uruguay' },
  UZ: { hl: 'ru', gl: 'UZ', ceid: 'UZ:ru', tz: 5, name: 'Uzbekistan' },
  VE: { hl: 'es-419', gl: 'VE', ceid: 'VE:es-419', tz: -4, name: 'Venezuela' },
  VN: { hl: 'vi', gl: 'VN', ceid: 'VN:vi', tz: 7, name: 'Vietnam' },
  ZA: { hl: 'en-ZA', gl: 'ZA', ceid: 'ZA:en', tz: 2, name: 'South Africa' },
};

/**
 * Canonical daily edition date (`YYYY-MM-DD` in UTC).
 * Using a single UTC date across all countries guarantees that:
 *   1. All countries update synchronously in a single daily run (~05:23 UTC).
 *   2. Delayed or manual runs later on the same UTC day never overwrite eastern timezones
 *      with premature next-day dates or split players across different dates.
 */
export function getEditionDateKey(now = new Date()) {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalTimeForOffset(tzOffsetHours, now = new Date()) {
  const shiftedMs = now.getTime() + tzOffsetHours * 3600 * 1000;
  const d = new Date(shiftedMs);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    dateKey: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`,
  };
}

export function isMorningWindowForCountry(country, now = new Date()) {
  const cfg = COUNTRY_NEWS_CONFIG[country] || COUNTRY_NEWS_CONFIG.US;
  const { hour } = getLocalTimeForOffset(cfg.tz, now);
  return hour === 6 || hour === 7;
}

export function isEligibleGenerationTimeForCountry(_country, _now = new Date()) {
  // Global single daily run: all active countries are eligible together
  return true;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Multilingual regex strictly matching military, weapons, war, drones, attacks, casualties, and politics
export const WAR_AND_POLITICS_STOPWORDS_REGEX = new RegExp(
  '\\b(' +
  // English
  'drone|drones|uav|uavs|missile|missiles|rocket|rockets|war|warfare|military|militarism|militant|' +
  'weapon|weapons|weaponry|explosive|explosives|bomb|bombs|bombing|ammunition|ammo|artillery|' +
  'shelling|airfield|tank|tanks|armored|armoured|warship|warships|battleship|corvette|submarine|torpedo|' +
  'gun|guns|pistol|pistols|rifle|rifles|firearm|firearms|shooting|shooter|casualt|casualties|' +
  'troops|soldier|soldiers|army|armies|combat|battlefield|frontline|invasion|sanction|sanctions|' +
  'pentagon|nato|shahed' +
  ')\\b|(' +
  // Ukrainian & Russian stems (matches prefix/suffix inflections)
  'дрон|дрони|дронів|дрона|бпла|безпілотник|безпилотник|' +
  'війн|войн|воєнн|военн|військ|войск|збро|оружи|вооружен|' +
  'ракет|вибух|взрыв|вибухівк|взрывчатк|снаряд|артилер|боєприпас|боеприпас|бомб|' +
  'танк|танки|бронетехнік|бронетехник|корабел|корабл|корвет|підводн|подводн|субмарин|' +
  'пістолет|пистолет|гвинтівк|винтовк|автомат|стрілянин|стрельб|поранен|ранен|загибл|погиб|жертв|' +
  'обстріл|обстрел|удар|атака|атакув|штурм|фронт|мобілізац|мобилизац|' +
  'санкці|санкци|нато|nato|пентагон|міноборон|миноборон|генштаб|шахед|шахід' +
  ')',
  'i'
);

export function containsWarOrPoliticsContent(text) {
  if (!text || typeof text !== 'string') return false;
  return WAR_AND_POLITICS_STOPWORDS_REGEX.test(text);
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseRssHeadlines(xmlText, topic, maxItems = 8) {
  const items = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRegex.exec(String(xmlText || ''))) !== null && items.length < maxItems) {
    const block = match[1];
    const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(block);
    const sourceMatch = /<source\b[^>]*>([\s\S]*?)<\/source>/i.exec(block);
    const descMatch = /<description\b[^>]*>([\s\S]*?)<\/description>/i.exec(block);
    const rawTitle = decodeXmlEntities(titleMatch?.[1] || '');
    if (!rawTitle) continue;
    let sourceName = decodeXmlEntities(sourceMatch?.[1] || '');
    let cleanTitle = rawTitle;
    if (!sourceName && rawTitle.includes(' - ')) {
      const parts = rawTitle.split(' - ');
      sourceName = parts.pop().trim();
      cleanTitle = parts.join(' - ').trim();
    } else if (sourceName && cleanTitle.endsWith(` - ${sourceName}`)) {
      cleanTitle = cleanTitle.slice(0, -(sourceName.length + 3)).trim();
    }
    const snippet = decodeXmlEntities(descMatch?.[1] || '').slice(0, 260);

    // Strictly filter out war, weapons, military, drones, casualties, and political conflict
    if (containsWarOrPoliticsContent(cleanTitle) || containsWarOrPoliticsContent(snippet)) {
      continue;
    }

    items.push({
      topic,
      title: cleanTitle,
      sourceName: sourceName || 'News Wire',
      snippet,
    });
  }
  return items;
}

async function fetchRegionalHeadlines(country) {
  const cfg = COUNTRY_NEWS_CONFIG[country] || {
    hl: 'en',
    gl: 'US',
    ceid: 'US:en',
    tz: 0,
    name: country,
  };
  const topics = ['TECHNOLOGY', 'BUSINESS', 'SCIENCE'];
  const all = [];

  for (const topic of topics) {
    const lowerTopic = topic.toLowerCase();
    const searchQ = cfg.searchTopics?.[lowerTopic];
    const url = searchQ
      ? `https://news.google.com/rss/search?q=${encodeURIComponent(searchQ)}&hl=${encodeURIComponent(cfg.hl)}&gl=${encodeURIComponent(cfg.gl)}&ceid=${encodeURIComponent(cfg.ceid)}`
      : `https://news.google.com/rss/headlines/section/topic/${topic}?hl=${encodeURIComponent(cfg.hl)}&gl=${encodeURIComponent(cfg.gl)}&ceid=${encodeURIComponent(cfg.ceid)}`;
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(12_000),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept': 'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.1',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      if (!res.ok) {
        console.warn(`[${country}] RSS fetch ${topic} HTTP ${res.status}`);
        continue;
      }
      const xml = await res.text();
      all.push(...parseRssHeadlines(xml, lowerTopic, 5));
    } catch (err) {
      console.warn(`[${country}] RSS fetch failed for ${topic}:`, err.message);
    }
  }

  if (all.length === 0 && country !== 'US') {
    const usHeadlines = await fetchRegionalHeadlines('US');
    if (usHeadlines.length > 0) return usHeadlines;
  }
  return all;
}

export function collectGlobalTargetLocales(countryLocalesMap, maxLocales = MAX_GLOBAL_ACTIVE_LOCALES) {
  const result = [];
  const seen = new Set();
  const pushLocale = (loc) => {
    const clean = String(loc || '').toLowerCase().trim();
    if (!clean || !LOCALE_LANGUAGE_NAMES[clean] || seen.has(clean)) return;
    if (result.length >= maxLocales) return;
    seen.add(clean);
    result.push(clean);
  };

  for (const loc of DEFAULT_GLOBAL_LOCALES) {
    pushLocale(loc);
  }
  if (countryLocalesMap && typeof countryLocalesMap.values === 'function') {
    for (const localesSet of countryLocalesMap.values()) {
      for (const loc of localesSet || []) {
        pushLocale(loc);
        if (result.length >= maxLocales) return result;
      }
    }
  }
  return result;
}

export const DAILY_CATEGORY_PLANS = [
  ['science', 'culture', 'ecology'],
  ['science', 'ecology', 'tech'],
  ['culture', 'science', 'finance'],
];

export function getDailyCategoryPlan(editionDate = getEditionDateKey()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(editionDate || '').trim());
  const dayNum = m
    ? Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000)
    : Math.floor(Date.now() / 86400000);
  const idx = ((dayNum % DAILY_CATEGORY_PLANS.length) + DAILY_CATEGORY_PLANS.length) % DAILY_CATEGORY_PLANS.length;
  return [...DAILY_CATEGORY_PLANS[idx]];
}

async function fetchGlobalHeadlines() {
  const feeds = [
    {
      topic: 'science',
      url: 'https://news.google.com/rss/headlines/section/topic/SCIENCE?hl=en-US&gl=US&ceid=US:en',
      maxItems: 4,
    },
    {
      topic: 'science',
      url: `https://news.google.com/rss/search?q=${encodeURIComponent('"scientific discovery" OR "researchers discovered" OR "archaeology" OR "space telescope" OR "medical breakthrough" when:4d')}&hl=en-US&gl=US&ceid=US:en`,
      maxItems: 4,
    },
    {
      topic: 'ecology',
      url: `https://news.google.com/rss/search?q=${encodeURIComponent('"wildlife conservation" OR "coral reef" OR "endangered species" OR "reforestation" OR "ecology" OR "ocean conservation" OR "renewable energy" when:4d')}&hl=en-US&gl=US&ceid=US:en`,
      maxItems: 4,
    },
    {
      topic: 'culture',
      url: `https://news.google.com/rss/search?q=${encodeURIComponent('"museum exhibition" OR "cultural heritage" OR "architecture" OR "film festival" OR "orchestra" OR "art restoration" OR "archaeological site" when:4d')}&hl=en-US&gl=US&ceid=US:en`,
      maxItems: 4,
    },
    {
      topic: 'tech',
      url: 'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-US&gl=US&ceid=US:en',
      maxItems: 3,
    },
    {
      topic: 'finance',
      url: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en',
      maxItems: 3,
    },
  ];

  const buckets = new Map([
    ['science', []],
    ['ecology', []],
    ['culture', []],
    ['tech', []],
    ['finance', []],
  ]);
  const seenTitles = new Set();

  for (const feed of feeds) {
    try {
      const res = await fetch(feed.url, {
        signal: AbortSignal.timeout(12_000),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.1',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      if (!res.ok) {
        console.warn(`[${GLOBAL_NEWS_DOC_ID}] RSS fetch ${feed.topic} HTTP ${res.status}`);
        continue;
      }
      const xml = await res.text();
      const parsed = parseRssHeadlines(xml, feed.topic, feed.maxItems);
      const bucket = buckets.get(feed.topic);
      for (const item of parsed) {
        const normTitle = String(item.title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        if (!normTitle || seenTitles.has(normTitle)) continue;
        seenTitles.add(normTitle);
        bucket.push(item);
      }
    } catch (err) {
      console.warn(`[${GLOBAL_NEWS_DOC_ID}] RSS fetch failed for ${feed.topic}:`, err.message);
    }
  }

  // Interleave across topics so all 5 topics are fairly represented in the prompt
  const balanced = [];
  const topicOrder = ['science', 'ecology', 'culture', 'tech', 'finance'];
  let idx = 0;
  let added = true;
  while (added && balanced.length < 20) {
    added = false;
    for (const topic of topicOrder) {
      const arr = buckets.get(topic);
      if (idx < arr.length && balanced.length < 20) {
        balanced.push(arr[idx]);
        added = true;
      }
    }
    idx++;
  }

  if (balanced.length > 0) return balanced;
  return [
    {
      topic: 'science',
      title: 'Recent global scientific breakthroughs, astronomy, archaeology, medicine, and biology discoveries',
      sourceName: 'Science Wire',
    },
    {
      topic: 'culture',
      title: 'Recent global culture, museum exhibitions, architecture, film, music, and heritage stories',
      sourceName: 'Culture Wire',
    },
    {
      topic: 'ecology',
      title: 'Recent global ecology, wildlife conservation, ocean protection, reforestation, and clean energy stories',
      sourceName: 'Ecology Wire',
    },
  ];
}

export const BANNED_OUTPUT_KEYWORDS_REGEX = /\b(drone|drones|uav|uavs|missile|missiles|rocket|rockets|war|warfare|military|weapon|weapons|weaponry|explosive|explosives|bomb|bombs|bombing|ammunition|artillery|tank|tanks|warship|warships|corvette|gun|guns|pistol|pistols|rifle|rifles|troops|soldier|soldiers|casualt|casualties|sanction|sanctions)\b/i;

export function isMalformedTextFragment(str) {
  const s = String(str || '').trim();
  if (!s) return true;
  if (/^[,.;:!?)\]]/.test(s)) return true;
  if (/^\d+[,;:]/.test(s)) return true;
  // Allow valid camel-cased brand names like iPhone, iPad, macOS, eBay, eSIM
  if (/^[a-z]{2,}\b/.test(s) && !/^[a-z][A-Z]/.test(s)) return true;
  return false;
}

export function normalizeGeneratedArticles(rawArticles, targetLocales = ['en']) {
  if (!Array.isArray(rawArticles)) return [];
  const validCategories = new Set(['tech', 'finance', 'positive', 'science', 'culture', 'ecology']);
  const categoryAliases = {
    business: 'finance',
    economy: 'finance',
    technology: 'tech',
    environment: 'ecology',
    nature: 'ecology',
    climate: 'ecology',
    art: 'culture',
    arts: 'culture',
    history: 'culture',
    heritage: 'culture',
    discovery: 'science',
    space: 'science',
    health: 'science',
  };
  const cleanGlossaryObj = (obj) => {
    const res = {};
    if (!obj || typeof obj !== 'object') return res;
    for (const [k, v] of Object.entries(obj)) {
      const cleanKey = String(k || '').toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '');
      const cleanVal = String(v || '').trim();
      if (cleanKey && cleanVal) {
        res[cleanKey] = cleanVal;
      }
    }
    return res;
  };

  return rawArticles
    .map((a) => {
      const rawCat = String(a?.category || 'positive').toLowerCase().trim();
      const cat = categoryAliases[rawCat] || rawCat;
      const paragraphs = Array.isArray(a?.paragraphs)
        ? a.paragraphs.map((p) => String(p || '').replace(/\s+/g, ' ').trim()).filter(Boolean)
        : [];
      const title = String(a?.title || '').replace(/\s+/g, ' ').trim();
      const sourceName = String(a?.sourceName || 'News Digest').trim().slice(0, 60);
      if (!title || paragraphs.length === 0) return null;

      if (isMalformedTextFragment(title) || paragraphs.some((p) => isMalformedTextFragment(p))) {
        console.warn(`[SAFETY] Dropping malformed/truncated article "${title}".`);
        return null;
      }

      const combinedText = `${title} ${paragraphs.join(' ')}`;
      if (BANNED_OUTPUT_KEYWORDS_REGEX.test(combinedText)) {
        console.warn(`[SAFETY] Dropping generated article "${title}" because it contains banned military/war keyword.`);
        return null;
      }

      const glossaries = {};
      if (a?.glossaries && typeof a.glossaries === 'object') {
        for (const [loc, g] of Object.entries(a.glossaries)) {
          const cleanLoc = String(loc || '').toLowerCase().slice(0, 2);
          if (LOCALE_LANGUAGE_NAMES[cleanLoc]) {
            glossaries[cleanLoc] = cleanGlossaryObj(g);
          }
        }
      } else if (a?.glossary && typeof a.glossary === 'object') {
        const primary = targetLocales[0] || 'en';
        glossaries[primary] = cleanGlossaryObj(a.glossary);
      }

      return {
        category: validCategories.has(cat) ? cat : 'positive',
        title,
        paragraphs,
        sourceName,
        glossaries,
      };
    })
    .filter(Boolean)
    .slice(0, 3)
    .map((a, idx) => ({
      id: `news-${idx + 1}`,
      ...a,
    }));
}

export function extractInteractionOutputText(data) {
  if (typeof data?.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  const steps = Array.isArray(data?.steps) ? data.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step?.type === 'model_output') {
      const parts = Array.isArray(step.content) ? step.content : [];
      const joined = parts
        .filter((p) => p?.type === 'text' && typeof p.text === 'string')
        .map((p) => p.text)
        .join('')
        .trim();
      if (joined) return joined;
    }
  }
  // Defensive fallback if an upstream proxy returned legacy candidates shape
  const legacyText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return typeof legacyText === 'string' ? legacyText.trim() : '';
}

export function parseJsonLenient(rawText) {
  const trimmed = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!trimmed) {
    throw new Error('Empty JSON response from Gemini');
  }
  try {
    return JSON.parse(trimmed);
  } catch (firstErr) {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw firstErr;
  }
}

export function buildGeminiPrompt(country, targetLocales, headlines, previousArticles = [], editionDate = getEditionDateKey()) {
  const isGlobal = !country || country === GLOBAL_NEWS_DOC_ID || country === 'GLOBAL';
  const cfg = COUNTRY_NEWS_CONFIG[country] || { name: country };
  const [slot1, slot2, slot3] = getDailyCategoryPlan(editionDate);
  const headlinesText = headlines
    .slice(0, 20)
    .map((h, i) => `${i + 1}. [${h.topic}] ${h.title} (Source: ${h.sourceName})`)
    .join('\n');

  const langSpec = targetLocales
    .map((loc) => `"${loc}": ${LOCALE_LANGUAGE_NAMES[loc] || loc}`)
    .join(', ');

  const previousTitles = (previousArticles || [])
    .map((a) => String(a?.title || '').trim())
    .filter(Boolean);

  const prevBlock = previousTitles.length > 0
    ? [
        '',
        `IMPORTANT - DEDUPLICATION (PREVIOUS STORIES TO EXCLUDE):`,
        isGlobal
          ? `The following stories were ALREADY featured in yesterday's global edition. Strictly DO NOT repeat or cover the same events, companies, or topics:`
          : `The following stories were ALREADY featured in yesterday's edition for ${cfg.name} (${country}). Strictly DO NOT repeat or cover the same events, companies, or topics:`,
        ...previousTitles.map((t, idx) => `  ${idx + 1}. "${t}"`),
      ].join('\n')
    : '';

  return [
    `You are an editor for the English learning app "English Breakfast".`,
    isGlobal
      ? `Below are today's global world news headlines:`
      : `Below are today's regional news headlines for ${cfg.name} (${country}):`,
    headlinesText,
    prevBlock,
    '',
    'Task:',
    '1. STRICT ZERO TOLERANCE FOR WAR, WEAPONS & POLITICS:',
    '   English Breakfast is a peaceful educational app for learners of all ages.',
    '   Strictly and absolutely NEVER select, reference, or write about:',
    '   - War, military operations, conflicts, armed forces, troops, or soldiers.',
    '   - Weapons of any kind: drones, UAVs, missiles, rockets, explosives, bombs, guns, pistols, rifles, tanks, warships.',
    '   - Defense procurement, military budgets, artillery, or ammunition.',
    '   - Casualties, bombings, shelling, strikes, crime, violence, or disasters.',
    '   - Elections, government disputes, geopolitical sanctions, or politics.',
    '   Even if a news item mentions "drones" or "military technology" in a technology or business context, REJECT IT ENTIRELY.',
    '   For peaceful space exploration stories, use civilian words like "spacecraft", "satellite", or "launch vehicle" (never use the word "rocket" or "rockets").',
    '   Select ONLY 100% peaceful civilian stories covering diverse real-world domains: scientific discoveries (space, biology, medicine, archaeology, physics), culture & arts (museums, heritage, architecture, music, literature, film), ecology & environment (wildlife conservation, oceans, forests, clean energy, climate solutions), and constructive economy.',
    previousTitles.length > 0
      ? '2. Strictly DO NOT repeat or cover the same events/stories featured yesterday (listed above). Pick 3 COMPLETELY FRESH stories.'
      : '2. Pick 3 completely fresh and engaging stories.',
    `3. Pick EXACTLY 3 diverse stories matching today's rotating category plan: 1 "${slot1}", 1 "${slot2}", and 1 "${slot3}".`,
    '   ANTI-REPETITION & ANTI-AI RULE: Avoid repetitive AI, chatbot, GPU, or software-bug stories. NEVER select more than 1 "tech" story per edition, and prefer non-AI real-world stories whenever possible.',
    '4. For each story, write a short, engaging original digest in natural, clean, grammatical learner-friendly English (A2–B1 level, 2 short paragraphs, 75–110 words total). Every title and paragraph must be complete sentences with proper capitalization and NO truncated fragments. Do NOT copy full copyrighted articles.',
    `5. For each story, include a "glossaries" object containing contextual word-by-word translations for these active interface languages: { ${langSpec} }. For each language, include 8–10 key non-trivial lowercase English BASE LEMMAS (singular nouns and bare infinitive verbs ONLY — NEVER use regular plural nouns, 3rd-person singular Present Simple -s/-es verbs, or conjugated past-tense verbs as glossary keys; skip basic A1–A2 words already known by beginners) from that story's title and paragraphs, with natural base-form translations.`,
    '6. Include "sourceName" (just the publication name as plain text, NO URLs).',
    '',
    'Return ONLY valid JSON matching this exact schema:',
    '{ "articles": [ { "category": "science"|"culture"|"ecology"|"tech"|"finance"|"positive", "title": "...", "paragraphs": ["...", "..."], "sourceName": "...", "glossaries": { "ru": { "word": "translation" } } } ] }',
  ].filter(Boolean).join('\n');
}

async function generateArticlesWithGemini(country, targetLocales, headlines, apiKey, previousArticles = [], editionDate = getEditionDateKey()) {
  const prompt = buildGeminiPrompt(country, targetLocales, headlines, previousArticles, editionDate);
  const url = 'https://generativelanguage.googleapis.com/v1/interactions';

  let lastErr = null;
  let partialFallbackArticles = null;

  for (const modelCfg of GEMINI_MODEL_CONFIGS) {
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          signal: AbortSignal.timeout(60_000),
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
            'Api-Revision': '2026-05-20',
          },
          body: JSON.stringify({
            model: modelCfg.model,
            store: false,
            system_instruction:
              'You are a careful educational news editor. Output strictly valid JSON with 3 peaceful civilian learner digests and word glossaries. Never include markdown fences or commentary.',
            input: prompt,
            generation_config: {
              thinking_level: modelCfg.thinkingLevel,
              max_output_tokens: modelCfg.maxOutputTokens,
            },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
            },
          }),
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          lastErr = new Error(`Gemini ${modelCfg.model} HTTP ${res.status}: ${errText.slice(0, 220)}`);
          if ((res.status === 429 || res.status >= 500) && attempt < maxAttempts) {
            const delayMs = res.status === 429 ? attempt * 12_000 : attempt * 3500;
            await sleep(delayMs);
            continue;
          }
          break;
        }

        const data = await res.json();
        const rawText = extractInteractionOutputText(data);
        const parsed = parseJsonLenient(rawText);
        const articles = normalizeGeneratedArticles(parsed?.articles, targetLocales);

        if (articles.length >= 3) {
          return articles;
        }
        if (articles.length > 0) {
          partialFallbackArticles = articles;
          lastErr = new Error(`Gemini ${modelCfg.model} returned only ${articles.length}/3 peaceful articles`);
          if (attempt < maxAttempts) {
            await sleep(1000);
            continue;
          }
        } else {
          lastErr = new Error(`Gemini ${modelCfg.model} returned empty articles array`);
        }
      } catch (err) {
        lastErr = err;
        if (attempt < maxAttempts) {
          await sleep(attempt * 2000);
        }
      }
    }
  }

  if (partialFallbackArticles && partialFallbackArticles.length > 0) {
    return partialFallbackArticles;
  }
  throw lastErr || new Error('Gemini generation failed');
}

// --- Firebase Service Account JWT Auth ---
function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function getGoogleAccessToken(serviceAccount) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    }),
  );
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(`${header}.${claim}`);
  const signature = sign
    .sign(serviceAccount.private_key, 'base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  const jwt = `${header}.${claim}.${signature}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    signal: AbortSignal.timeout(15_000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  if (!res.ok) {
    throw new Error(`Service account token exchange failed (${res.status})`);
  }
  const data = await res.json();
  return data.access_token;
}

/**
 * Reads `news_active_locales/{COUNTRY}_{locale}` docs active in the last 14 days
 * and groups them as Map<country, Set<locale>>, ordering most recently active locales first
 * after baseline default locales.
 */
async function fetchActiveCountryLocalesFromFirestore(projectId, accessToken) {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/news_active_locales?pageSize=300`;
  const grouped = new Map();
  for (const [c, langs] of Object.entries(DEFAULT_ACTIVE_COUNTRIES)) {
    grouped.set(c, new Set(langs));
  }
  const res = await fetch(url, {
    signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return grouped;
  const data = await res.json();
  const cutoffMs = Date.now() - ACTIVE_WINDOW_DAYS * 86400 * 1000;

  const activeEntries = [];
  for (const doc of data?.documents || []) {
    const country = String(doc?.fields?.country?.stringValue || '').toUpperCase();
    const locale = String(doc?.fields?.locale?.stringValue || '').toLowerCase();
    const ts = doc?.fields?.lastActiveAt?.timestampValue || doc?.updateTime;
    const ms = ts ? Date.parse(ts) : 0;
    if (/^[A-Z]{2}$/.test(country) && LOCALE_LANGUAGE_NAMES[locale] && ms >= cutoffMs) {
      activeEntries.push({ country, locale, ms });
    }
  }

  activeEntries.sort((a, b) => b.ms - a.ms);
  let dynamicCountriesAdded = 0;
  for (const { country, locale } of activeEntries) {
    if (!grouped.has(country)) {
      if (dynamicCountriesAdded >= MAX_DYNAMIC_PRO_COUNTRIES) continue;
      grouped.set(country, new Set());
      dynamicCountriesAdded++;
    }
    if (grouped.get(country).size < 4) {
      grouped.get(country).add(locale);
    }
  }
  return grouped;
}

function parseFirestoreNewsDoc(doc) {
  if (!doc?.fields) return null;
  const date = doc.fields.date?.stringValue || null;
  let articles = [];
  try {
    const raw = doc.fields.articlesJson?.stringValue || '[]';
    articles = JSON.parse(raw);
  } catch (_) {}
  return { date, articles };
}

export async function getExistingNewsDoc(projectId, accessToken, country) {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/daily_news/${encodeURIComponent(country)}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const doc = await res.json();
  return parseFirestoreNewsDoc(doc);
}

export async function getExistingNewsDate(projectId, accessToken, country) {
  const doc = await getExistingNewsDoc(projectId, accessToken, country);
  return doc?.date || null;
}

async function fetchExistingNewsDocsBatch(projectId, accessToken, countries) {
  const map = new Map();
  if (!countries.length) return map;
  const basePath = `projects/${projectId}/databases/(default)/documents`;
  const url = `https://firestore.googleapis.com/v1/${basePath}:batchGet`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(20_000),
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        documents: countries.map((c) => `${basePath}/daily_news/${c}`),
      }),
    });
    if (!res.ok) throw new Error(`batchGet HTTP ${res.status}`);
    const rows = await res.json();
    for (const row of Array.isArray(rows) ? rows : []) {
      if (row?.found?.name) {
        const c = row.found.name.split('/').pop();
        const parsed = parseFirestoreNewsDoc(row.found);
        if (c && parsed) map.set(c, parsed);
      }
    }
    return map;
  } catch (_) {
    // Fallback to individual reads if batchGet is unavailable
    for (const c of countries) {
      const doc = await getExistingNewsDoc(projectId, accessToken, c).catch(() => null);
      if (doc) map.set(c, doc);
    }
    return map;
  }
}

async function writeDailyNewsToFirestore(projectId, accessToken, country, dateKey, articles) {
  // Overwrites daily_news/{COUNTRY} in place so previous day's articles are immediately replaced.
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/daily_news/${encodeURIComponent(country)}`;
  const res = await fetch(url, {
    method: 'PATCH',
    signal: AbortSignal.timeout(20_000),
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        country: { stringValue: country },
        date: { stringValue: dateKey },
        generatedAt: { timestampValue: new Date().toISOString() },
        articlesJson: { stringValue: JSON.stringify(articles) },
      },
    }),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Firestore write failed for ${country} (${res.status}): ${txt.slice(0, 200)}`);
  }
}

async function cleanupStaleNewsDocs(projectId, accessToken, activeCountriesSet) {
  const activeCutoffMs = Date.now() - ACTIVE_WINDOW_DAYS * 86400 * 1000;
  const staleNewsCutoffMs = Date.now() - STALE_INACTIVE_NEWS_DAYS * 86400 * 1000;

  for (const collection of ['daily_news', 'news_active_locales']) {
    try {
      const listUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${collection}?pageSize=300`;
      const res = await fetch(listUrl, {
        signal: AbortSignal.timeout(15_000),
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) continue;
      const data = await res.json();
      for (const doc of data?.documents || []) {
        const docName = String(doc?.name || '');
        const docId = docName.split('/').pop();
        if (!docId || docId === GLOBAL_NEWS_DOC_ID || DEFAULT_ACTIVE_COUNTRIES[docId] || DEFAULT_ACTIVE_COUNTRIES[docId.split('_')[0]]) continue;
        const country = collection === 'daily_news' ? docId : docId.split('_')[0];
        if (collection === 'daily_news' && activeCountriesSet.has(country)) continue;

        const ts =
          doc?.fields?.lastActiveAt?.timestampValue ||
          doc?.fields?.generatedAt?.timestampValue ||
          doc?.updateTime;
        const ms = ts ? Date.parse(ts) : 0;
        const cutoff = collection === 'daily_news' ? staleNewsCutoffMs : activeCutoffMs;

        if (ms > 0 && ms < cutoff) {
          const delUrl = `https://firestore.googleapis.com/v1/${docName}`;
          const delRes = await fetch(delUrl, {
            method: 'DELETE',
            signal: AbortSignal.timeout(15_000),
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (delRes.ok) {
            console.log(`🧹 Deleted stale ${collection}/${docId}.`);
          }
        }
      }
    } catch (err) {
      console.warn(`Cleanup skipped for ${collection}:`, err.message);
    }
  }
}

export function parseForcedCountriesSpec(spec) {
  const map = new Map();
  for (const token of String(spec || '').split(',')) {
    const trimmed = token.trim();
    if (!trimmed) continue;
    const [rawCountry, rawLangs] = trimmed.split(':');
    const country = String(rawCountry || '').trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) continue;
    const langs = (rawLangs || 'en')
      .split('+')
      .map((l) => l.trim().toLowerCase())
      .filter((l) => Boolean(LOCALE_LANGUAGE_NAMES[l]));
    map.set(country, new Set(langs.length > 0 ? langs : ['en']));
  }
  return map;
}

async function generateGlobalEditionAndMirror({
  targetLocales,
  mirrorCountries,
  editionDate,
  previousArticles,
  projectId,
  accessToken,
  apiKey,
  dryRun,
}) {
  if (previousArticles.length > 0) {
    console.log(`[${GLOBAL_NEWS_DOC_ID}] Found ${previousArticles.length} previous stories for deduplication.`);
  }

  const dailyPlan = getDailyCategoryPlan(editionDate);
  console.log(`[${GLOBAL_NEWS_DOC_ID}] Fetching diverse global RSS (Science + Ecology + Culture + Tech + Finance) | Plan: ${dailyPlan.join(', ')}...`);
  const headlines = await fetchGlobalHeadlines();

  console.log(
    `[${GLOBAL_NEWS_DOC_ID}] Generating 1 shared edition (3 English stories + compact 8–10 word glossaries for ${targetLocales.length} locales: ${targetLocales.join(', ')}) via Gemini...`,
  );
  const articles = await generateArticlesWithGemini(
    GLOBAL_NEWS_DOC_ID,
    targetLocales,
    headlines,
    apiKey,
    previousArticles,
    editionDate,
  );

  if (dryRun) {
    console.log(`[${GLOBAL_NEWS_DOC_ID}] DRY RUN (${editionDate}) | Mirror targets (${mirrorCountries.length}): ${mirrorCountries.join(', ')}`);
    console.log(JSON.stringify(articles, null, 2));
    return;
  }

  await writeDailyNewsToFirestore(projectId, accessToken, GLOBAL_NEWS_DOC_ID, editionDate, articles);
  console.log(`[${GLOBAL_NEWS_DOC_ID}] ✅ Saved ${articles.length} articles to daily_news/${GLOBAL_NEWS_DOC_ID} (${editionDate}).`);

  const legacyTargets = mirrorCountries.filter((c) => c !== GLOBAL_NEWS_DOC_ID);
  const batchSize = 5;
  let mirrored = 0;
  for (let i = 0; i < legacyTargets.length; i += batchSize) {
    const chunk = legacyTargets.slice(i, i + batchSize);
    const results = await Promise.allSettled(
      chunk.map((country) => writeDailyNewsToFirestore(projectId, accessToken, country, editionDate, articles)),
    );
    results.forEach((res, idx) => {
      if (res.status === 'fulfilled') {
        mirrored++;
      } else {
        console.warn(`[${chunk[idx]}] Mirror write failed: ${res.reason?.message || res.reason}`);
      }
    });
  }
  console.log(`🔁 Mirrored global edition to ${mirrored}/${legacyTargets.length} legacy country docs (0 extra Gemini tokens).`);
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY || '';
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is required.');
  }

  const dryRun = process.env.DRY_RUN === 'true' || process.argv.includes('--dry-run');
  const forceAll = process.env.FORCE_ALL === 'true' || process.argv.includes('--force');
  const countriesArg = process.argv.find((a) => a.startsWith('--countries='));
  const forceSpec = countriesArg
    ? countriesArg.split('=')[1]
    : process.env.FORCE_COUNTRIES || process.env.FORCE_LOCALES || '';
  const forcedMap = parseForcedCountriesSpec(forceSpec);

  const projectId = process.env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID;
  let accessToken = null;
  if (!dryRun) {
    const saRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.GA4_SERVICE_ACCOUNT_JSON;
    if (!saRaw) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON or GA4_SERVICE_ACCOUNT_JSON is required (or pass --dry-run).');
    }
    const sa = JSON.parse(saRaw);
    accessToken = await getGoogleAccessToken(sa);
  }

  const countryLocalesMap =
    forcedMap.size > 0
      ? forcedMap
      : accessToken
        ? await fetchActiveCountryLocalesFromFirestore(projectId, accessToken)
        : new Map(Object.entries(DEFAULT_ACTIVE_COUNTRIES).map(([c, ls]) => [c, new Set(ls)]));

  let targetLocales;
  if (forcedMap.size > 0) {
    const forcedLocalesSet = new Set();
    for (const ls of forcedMap.values()) {
      for (const l of ls) forcedLocalesSet.add(l);
    }
    targetLocales = forcedLocalesSet.size > 0
      ? Array.from(forcedLocalesSet).slice(0, MAX_GLOBAL_ACTIVE_LOCALES)
      : [...DEFAULT_GLOBAL_LOCALES];
  } else {
    targetLocales = collectGlobalTargetLocales(countryLocalesMap, MAX_GLOBAL_ACTIVE_LOCALES);
  }

  const mirrorCountries = Array.from(
    new Set([GLOBAL_NEWS_DOC_ID, 'US', ...countryLocalesMap.keys()]),
  );

  const editionDate = getEditionDateKey();

  console.log(
    `Edition date (UTC): ${editionDate} | Global mode (1 Gemini call) | Locales (${targetLocales.length}): ${targetLocales.join(', ')} | Mirror countries (${mirrorCountries.length}): ${mirrorCountries.join(', ')}`,
  );

  const existingDocsMap =
    !dryRun && accessToken
      ? await fetchExistingNewsDocsBatch(projectId, accessToken, [GLOBAL_NEWS_DOC_ID, 'US'])
      : new Map();
  const existingGlobalDoc = existingDocsMap.get(GLOBAL_NEWS_DOC_ID) || existingDocsMap.get('US') || null;
  const isForced = forcedMap.size > 0 || forceAll;

  if (!isForced && existingGlobalDoc?.date && existingGlobalDoc.date >= editionDate) {
    console.log(`[${GLOBAL_NEWS_DOC_ID}] Global edition already generated (${existingGlobalDoc.date}), skipping.`);
    return;
  }

  const previousArticles = Array.isArray(existingGlobalDoc?.articles) ? existingGlobalDoc.articles : [];

  let generated = false;
  let lastError = null;
  for (let pass = 1; pass <= 2; pass++) {
    try {
      await generateGlobalEditionAndMirror({
        targetLocales,
        mirrorCountries,
        editionDate,
        previousArticles,
        projectId,
        accessToken,
        apiKey,
        dryRun,
      });
      generated = true;
      break;
    } catch (err) {
      lastError = err;
      console.error(`[${GLOBAL_NEWS_DOC_ID}] ⚠️ Pass ${pass} failed: ${err.message}`);
      if (pass < 2) {
        console.log('Retrying global edition after 4s cooldown...');
        await sleep(4000);
      }
    }
  }

  if (!generated) {
    throw lastError || new Error('Global Daily News generation failed');
  }

  if (!dryRun && accessToken) {
    await cleanupStaleNewsDocs(projectId, accessToken, new Set(mirrorCountries));
  }

  console.log(`Done (${editionDate}). Global edition generated with 1 Gemini request and synced to ${mirrorCountries.length} docs.`);
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  main().catch((err) => {
    console.error('❌ Daily News generation failed:', err);
    process.exit(1);
  });
}
