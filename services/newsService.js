// Daily News data service:
// - Detects user's country via timezone (Intl.DateTimeFormat, zero GPS/permissions) + locale fallback
// - Separates news REGION (country, e.g. KZ/UA/DE/US) from word translation LANGUAGE (interface locale, e.g. ru/uk/kk/en)
// - Fetches Firestore `daily_news/{COUNTRY}` (1 doc per active country with multi-language `glossaries`)
// - Caches today's edition in localStorage and sends once-per-day active PRO ping `news_active_locales/{COUNTRY}_{locale}`

import {
  fetchDailyNewsFirestore,
  reportActiveNewsLocaleFirestore,
} from './firebase.js?v=437.0';
import { isProActive } from './proState.js?v=437.0';
import { isLocaleSupported } from '../config/locales.js?v=437.0';

const CACHE_PREFIX = 'eb_daily_news_v2_';
const ACTIVE_PING_PREFIX = 'eb_news_active_ping_v2_';
export const GLOBAL_NEWS_DOC_ID = 'WW';

// IANA Timezone -> ISO-2 Country Code (zero permissions, works offline on Android WebView & Web)
export const TIMEZONE_TO_COUNTRY = {
  // Ukraine
  'Europe/Kyiv': 'UA',
  'Europe/Kiev': 'UA',
  'Europe/Uzhgorod': 'UA',
  'Europe/Zaporozhye': 'UA',
  // Kazakhstan
  'Asia/Almaty': 'KZ',
  'Asia/Qyzylorda': 'KZ',
  'Asia/Aqtobe': 'KZ',
  'Asia/Aqtau': 'KZ',
  'Asia/Atyrau': 'KZ',
  'Asia/Oral': 'KZ',
  'Asia/Qostanay': 'KZ',
  // Russia
  'Europe/Moscow': 'RU',
  'Europe/Kaliningrad': 'RU',
  'Europe/Samara': 'RU',
  'Europe/Volgograd': 'RU',
  'Europe/Saratov': 'RU',
  'Europe/Astrakhan': 'RU',
  'Europe/Ulyanovsk': 'RU',
  'Europe/Kirov': 'RU',
  'Asia/Yekaterinburg': 'RU',
  'Asia/Omsk': 'RU',
  'Asia/Novosibirsk': 'RU',
  'Asia/Barnaul': 'RU',
  'Asia/Tomsk': 'RU',
  'Asia/Novokuznetsk': 'RU',
  'Asia/Krasnoyarsk': 'RU',
  'Asia/Irkutsk': 'RU',
  'Asia/Chita': 'RU',
  'Asia/Yakutsk': 'RU',
  'Asia/Vladivostok': 'RU',
  'Asia/Sakhalin': 'RU',
  'Asia/Magadan': 'RU',
  'Asia/Kamchatka': 'RU',
  'Asia/Anadyr': 'RU',
  // CIS & Neighbors
  'Europe/Minsk': 'BY',
  'Asia/Tashkent': 'UZ',
  'Asia/Samarkand': 'UZ',
  'Asia/Tbilisi': 'GE',
  'Asia/Yerevan': 'AM',
  'Asia/Baku': 'AZ',
  'Asia/Bishkek': 'KG',
  'Asia/Dushanbe': 'TJ',
  'Europe/Chisinau': 'MD',
  // Europe
  'Europe/Warsaw': 'PL',
  'Europe/Berlin': 'DE',
  'Europe/Busingen': 'DE',
  'Europe/Vienna': 'AT',
  'Europe/Zurich': 'CH',
  'Europe/Paris': 'FR',
  'Europe/Madrid': 'ES',
  'Atlantic/Canary': 'ES',
  'Europe/Rome': 'IT',
  'Europe/London': 'GB',
  'Europe/Dublin': 'IE',
  'Europe/Lisbon': 'PT',
  'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE',
  'Europe/Prague': 'CZ',
  'Europe/Bratislava': 'SK',
  'Europe/Ljubljana': 'SI',
  'Europe/Zagreb': 'HR',
  'Europe/Budapest': 'HU',
  'Europe/Bucharest': 'RO',
  'Europe/Sofia': 'BG',
  'Europe/Athens': 'GR',
  'Europe/Copenhagen': 'DK',
  'Europe/Stockholm': 'SE',
  'Europe/Helsinki': 'FI',
  'Europe/Oslo': 'NO',
  'Europe/Tallinn': 'EE',
  'Europe/Riga': 'LV',
  'Europe/Vilnius': 'LT',
  'Europe/Istanbul': 'TR',
  'Asia/Istanbul': 'TR',
  'Asia/Jerusalem': 'IL',
  'Asia/Tel_Aviv': 'IL',
  // Americas
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Phoenix': 'US',
  'America/Anchorage': 'US',
  'Pacific/Honolulu': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Montreal': 'CA',
  'America/Sao_Paulo': 'BR',
  'America/Fortaleza': 'BR',
  'America/Recife': 'BR',
  'America/Bahia': 'BR',
  'America/Manaus': 'BR',
  'America/Belem': 'BR',
  'America/Mexico_City': 'MX',
  'America/Monterrey': 'MX',
  'America/Cancun': 'MX',
  'America/Tijuana': 'MX',
  'America/Argentina/Buenos_Aires': 'AR',
  'America/Bogota': 'CO',
  'America/Santiago': 'CL',
  'America/Lima': 'PE',
  'America/La_Paz': 'BO',
  'America/Guayaquil': 'EC',
  'America/Montevideo': 'UY',
  'America/Asuncion': 'PY',
  'America/Guatemala': 'GT',
  'America/Costa_Rica': 'CR',
  'America/Panama': 'PA',
  'America/Santo_Domingo': 'DO',
  'America/Caracas': 'VE',
  // Asia / Middle East / Africa / Oceania
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Dhaka': 'BD',
  'Asia/Karachi': 'PK',
  'Asia/Tehran': 'IR',
  'Asia/Dubai': 'AE',
  'Asia/Riyadh': 'SA',
  'Asia/Baghdad': 'IQ',
  'Asia/Qatar': 'QA',
  'Asia/Kuwait': 'KW',
  'Africa/Cairo': 'EG',
  'Africa/Algiers': 'DZ',
  'Africa/Casablanca': 'MA',
  'Africa/Lagos': 'NG',
  'Africa/Johannesburg': 'ZA',
  'Asia/Jakarta': 'ID',
  'Asia/Makassar': 'ID',
  'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Saigon': 'VN',
  'Asia/Bangkok': 'TH',
  'Asia/Manila': 'PH',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Seoul': 'KR',
  'Asia/Tokyo': 'JP',
  'Asia/Shanghai': 'CN',
  'Asia/Chongqing': 'CN',
  'Asia/Hong_Kong': 'HK',
  'Asia/Macau': 'MO',
  'Asia/Singapore': 'SG',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Pacific/Auckland': 'NZ',
};

export const LOCALE_DEFAULT_COUNTRY = {
  ar: 'AE',
  bn: 'BD',
  bg: 'BG',
  zh: 'CN',
  hr: 'HR',
  cs: 'CZ',
  da: 'DK',
  en: 'US',
  et: 'EE',
  fi: 'FI',
  fr: 'FR',
  de: 'DE',
  el: 'GR',
  hi: 'IN',
  hu: 'HU',
  id: 'ID',
  it: 'IT',
  ja: 'JP',
  kk: 'KZ',
  ko: 'KR',
  lv: 'LV',
  lt: 'LT',
  fa: 'IR',
  pl: 'PL',
  pt: 'BR',
  ro: 'RO',
  ru: 'RU',
  sk: 'SK',
  sl: 'SI',
  es: 'MX',
  sv: 'SE',
  th: 'TH',
  tr: 'TR',
  uk: 'UA',
  ur: 'PK',
  vi: 'VN',
};

export function getLocalDateKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeNewsLocale(rawLocale) {
  const base = String(rawLocale || 'en').toLowerCase().split(/[-_]/)[0];
  return isLocaleSupported(base) ? base : 'en';
}

/**
 * Detects the user's country (ISO-2 uppercase, e.g. 'KZ', 'UA', 'DE', 'US')
 * without GPS or permissions:
 *   1. IANA timezone via Intl.DateTimeFormat().resolvedOptions().timeZone
 *   2. Region subtag from navigator.languages / navigator.language (e.g. 'ru-KZ' -> 'KZ')
 *   3. Default country for the current interface locale
 */
export function detectUserNewsCountry(rawLocale = 'en', { timeZone = null, navigatorLang = null } = {}) {
  let tz = timeZone;
  if (!tz) {
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch (_) {
      tz = '';
    }
  }
  if (tz && TIMEZONE_TO_COUNTRY[tz]) {
    return TIMEZONE_TO_COUNTRY[tz];
  }

  let navTag = navigatorLang;
  if (!navTag && typeof navigator !== 'undefined') {
    navTag = (Array.isArray(navigator.languages) && navigator.languages[0]) || navigator.language || '';
  }
  const regionMatch = /[-_]([A-Za-z]{2})(?:$|[-_])/.exec(String(navTag || ''));
  if (regionMatch && regionMatch[1]) {
    return regionMatch[1].toUpperCase();
  }

  const locale = normalizeNewsLocale(rawLocale);
  return LOCALE_DEFAULT_COUNTRY[locale] || 'US';
}

/**
 * Picks the contextual glossary object for the user's interface language from an article.
 * Supports both new multi-language `article.glossaries[locale]` and legacy `article.glossary`.
 */
export function getArticleGlossaryForLocale(article, locale) {
  if (!article || typeof article !== 'object') return null;
  const code = normalizeNewsLocale(locale);
  if (article.glossaries && typeof article.glossaries === 'object') {
    if (article.glossaries[code] && typeof article.glossaries[code] === 'object') {
      return article.glossaries[code];
    }
  }
  if (article.glossary && typeof article.glossary === 'object') {
    return article.glossary;
  }
  return null;
}

/**
 * Resolves a tapped word against an article's contextual glossary.
 * Tries exact lowercase match, apostrophe-stripped match, and common English inflections.
 */
export function lookupGlossaryWord(rawWord, glossary) {
  if (!rawWord || !glossary || typeof glossary !== 'object') return null;
  const cleaned = String(rawWord)
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BC\u02BB]/g, "'")
    .replace(/^[^a-z]+|[^a-z]+$/g, '');
  if (!cleaned) return null;

  const candidates = [cleaned];
  if (cleaned.endsWith("'s") && cleaned.length > 3) {
    candidates.push(cleaned.slice(0, -2));
  }
  if (cleaned.endsWith('ies') && cleaned.length > 4) {
    candidates.push(cleaned.slice(0, -3) + 'y');
  }
  if (cleaned.endsWith('es') && cleaned.length > 3) {
    candidates.push(cleaned.slice(0, -2));
  }
  if (cleaned.endsWith('s') && cleaned.length > 3 && !cleaned.endsWith('ss')) {
    candidates.push(cleaned.slice(0, -1));
  }
  if (cleaned.endsWith('ied') && cleaned.length > 4) {
    candidates.push(cleaned.slice(0, -3) + 'y');
  }
  if (cleaned.endsWith('ed') && cleaned.length > 4) {
    candidates.push(cleaned.slice(0, -2));
    candidates.push(cleaned.slice(0, -1));
  }
  if (cleaned.endsWith('ing') && cleaned.length > 5) {
    const stem = cleaned.slice(0, -3);
    candidates.push(stem);
    candidates.push(stem + 'e');
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }

  for (const cand of candidates) {
    if (Object.prototype.hasOwnProperty.call(glossary, cand) && glossary[cand]) {
      return String(glossary[cand]);
    }
  }
  return null;
}

/**
 * Starter edition (1 Tech + 1 Finance + 1 Good News) used only if Firestore is unreachable/unseeded.
 */
export function getStarterDemoEdition(locale, country = null) {
  const code = normalizeNewsLocale(locale);
  const resolvedCountry = country || detectUserNewsCountry(code);
  const today = getLocalDateKey();

  return {
    country: resolvedCountry,
    locale: code,
    date: today,
    isDemoEdition: true,
    isFallbackEdition: false,
    articles: [
      {
        id: 'starter-tech-1',
        category: 'tech',
        title: 'New Lightweight Battery Charges in Ten Minutes',
        paragraphs: [
          'Engineers have announced a lightweight battery breakthrough that stores nearly twice the energy of previous models. It charges in just ten minutes using ordinary household outlets.',
          'Researchers expect electric bicycles and portable devices to adopt the technology within two years, making clean travel more affordable for everyday commuters.',
        ],
        sourceName: 'Tech Daily Digest',
        glossaries: {
          ru: {
            lightweight: 'лёгкий',
            battery: 'батарея / аккумулятор',
            breakthrough: 'прорыв',
            store: 'хранить',
            charge: 'заряжать / заряжаться',
            outlet: 'розетка',
            adopt: 'внедрить',
            affordable: 'доступный по цене',
            commuter: 'пассажир / тот, кто ездит на работу',
          },
          uk: {
            lightweight: 'легкий',
            battery: 'батарея / акумулятор',
            breakthrough: 'прорив',
            store: 'зберігати',
            charge: 'заряджати / заряджатися',
            outlet: 'розетка',
            adopt: 'впровадити',
            affordable: 'доступний за ціною',
            commuter: 'пасажир, що їздить на роботу',
          },
          en: {
            breakthrough: 'a sudden, important discovery',
            outlet: 'wall socket for electricity',
            affordable: 'not too expensive',
            commuter: 'person who travels regularly to work',
          },
          es: {
            lightweight: 'ligera',
            battery: 'batería',
            breakthrough: 'avance / descubrimiento',
            store: 'almacenar',
            charge: 'cargar / cargarse',
            outlet: 'enchufe / contacto eléctrico',
            adopt: 'adoptar',
            affordable: 'accesible / económico',
            commuter: 'persona que viaja diario al trabajo',
          },
          pl: {
            lightweight: 'lekki',
            battery: 'bateria / akumulator',
            breakthrough: 'przełom',
            store: 'magazynować / przechowywać',
            charge: 'ładować / ładować się',
            outlet: 'gniazdko elektryczne',
            adopt: 'wdrożyć / przyjąć',
            affordable: 'przystępny cenowo',
            commuter: 'osoba dojeżdżająca do pracy',
          },
          ja: {
            lightweight: '軽量な',
            battery: 'バッテリー / 電池',
            breakthrough: '画期的な発見 / ブレイクスルー',
            store: '蓄える / 保存する',
            charge: '充電する',
            outlet: 'コンセント',
            adopt: '採用する / 導入する',
            affordable: '手頃な価格の',
            commuter: '通勤・通学者',
          },
          kk: {
            lightweight: 'жеңіл',
            battery: 'батарея / аккумулятор',
            breakthrough: 'серпіліс / ірі жаңалық',
            store: 'сақтау / жинау',
            charge: 'қуаттау / зарядтау',
            outlet: 'розетка',
            adopt: 'енгізу / қабылдау',
            affordable: 'қолжетімді бағада',
            commuter: 'жұмысқа қатынайтын жолаушы',
          },
          ko: {
            lightweight: '가벼운 / 경량의',
            battery: '배터리',
            breakthrough: '획기적인 돌파구',
            store: '저장하다',
            charge: '충전하다',
            outlet: '콘센트',
            adopt: '도입하다 / 채택하다',
            affordable: '가격이 합리적인',
            commuter: '통근·통학자',
          },
          id: {
            lightweight: 'ringan',
            battery: 'baterai',
            breakthrough: 'terobosan',
            store: 'menyimpan',
            charge: 'mengisi daya',
            outlet: 'stopkontak',
            adopt: 'menerapkan / mengadopsi',
            affordable: 'terjangkau',
            commuter: 'komuter / pengguna transportasi harian',
          },
          tr: {
            lightweight: 'hafif',
            battery: 'batarya / pil',
            breakthrough: 'çığır açan buluş',
            store: 'depolamak',
            charge: 'şarj etmek',
            outlet: 'priz',
            adopt: 'benimsemek / uygulamaya almak',
            affordable: 'uygun fiyatlı',
            commuter: 'işe gidip gelen yolcu',
          },
          fa: {
            lightweight: 'سبک‌وزن',
            battery: 'باتری',
            breakthrough: 'دستاورد بزرگ / پیشرفت چشمگیر',
            store: 'ذخیره کردن',
            charge: 'شارژ کردن',
            outlet: 'پریز برق',
            adopt: 'به‌کارگیری / پذیرفتن',
            affordable: 'مقرون‌به‌صرفه',
            commuter: 'مسافر روزانه رفت‌وآمد',
          },
          hi: {
            lightweight: 'हल्का',
            battery: 'बैटरी',
            breakthrough: 'बड़ी सफलता / महत्वपूर्ण खोज',
            store: 'संग्रहीत करना / सहेजना',
            charge: 'चार्ज करना',
            outlet: 'बिजली का सॉकेट',
            adopt: 'अपनाना / लागू करना',
            affordable: 'किफ़ायती / सस्ता',
            commuter: 'रोज़ाना आने-जाने वाला यात्री',
          },
          de: {
            lightweight: "leicht",
            battery: "Akku / Batterie",
            breakthrough: "Durchbruch",
            store: "speichern",
            charge: "laden / aufladen",
            outlet: "Steckdose",
            adopt: "übernehmen / einführen",
            affordable: "erschwinglich",
            commuter: "Pendler",
          },
          fr: {
            lightweight: "léger",
            battery: "batterie",
            breakthrough: "percée / avancée majeure",
            store: "stocker",
            charge: "charger / recharger",
            outlet: "prise électrique",
            adopt: "adopter",
            affordable: "abordable",
            commuter: "navetteur / usager quotidien",
          },
          it: {
            lightweight: "leggero",
            battery: "batteria",
            breakthrough: "svolta",
            store: "immagazzinare",
            charge: "caricare / ricaricare",
            outlet: "presa elettrica",
            adopt: "adottare",
            affordable: "conveniente / accessibile",
            commuter: "pendolare",
          },
          pt: {
            lightweight: "leve",
            battery: "bateria",
            breakthrough: "avanço / descoberta",
            store: "armazenar",
            charge: "carregar",
            outlet: "tomada",
            adopt: "adotar",
            affordable: "acessível",
            commuter: "passageiro diário",
          },
          ro: {
            lightweight: "ușor",
            battery: "baterie",
            breakthrough: "descoperire majoră",
            store: "stoca",
            charge: "încărca",
            outlet: "priză",
            adopt: "adopta",
            affordable: "accesibil ca preț",
            commuter: "navetist",
          },
          bg: {
            lightweight: "лек",
            battery: "батерия",
            breakthrough: "пробив",
            store: "съхранява",
            charge: "зарежда",
            outlet: "контакт",
            adopt: "въвежда / приема",
            affordable: "достъпен",
            commuter: "пътуващ до работа",
          },
          hu: {
            lightweight: "könnyű",
            battery: "akkumulátor / elem",
            breakthrough: "áttörés",
            store: "tárol",
            charge: "tölt / feltölt",
            outlet: "konnektor",
            adopt: "alkalmaz / bevezet",
            affordable: "megfizethető",
            commuter: "ingázó",
          },
          el: {
            lightweight: "ελαφρύς",
            battery: "μπαταρία",
            breakthrough: "σημαντική ανακάλυψη",
            store: "αποθηκεύω",
            charge: "φορτίζω",
            outlet: "πρίζα",
            adopt: "υιοθετώ",
            affordable: "προσιτός",
            commuter: "καθημερινός ταξιδιώτης",
          },
          da: {
            lightweight: "letvægts / let",
            battery: "batteri",
            breakthrough: "gennembrud",
            store: "lagre / opbevare",
            charge: "oplade",
            outlet: "stikkontakt",
            adopt: "indføre / tage i brug",
            affordable: "overkommelig",
            commuter: "pendler",
          },
          lv: {
            lightweight: "viegls",
            battery: "baterija / akumulators",
            breakthrough: "izrāviens",
            store: "uzglabāt",
            charge: "uzlādēt",
            outlet: "kontaktligzda",
            adopt: "pieņemt / ieviest",
            affordable: "pieejams cenā",
            commuter: "ikdienas braucējs",
          },
          lt: {
            lightweight: "lengvas",
            battery: "baterija / akumuliatorius",
            breakthrough: "proveržis",
            store: "kaupti / saugoti",
            charge: "įkrauti",
            outlet: "elektros lizdas",
            adopt: "pritaikyti / įdiegti",
            affordable: "įperkamas",
            commuter: "kasdienis keliautojas",
          },
          sk: {
            lightweight: "ľahký",
            battery: "batéria",
            breakthrough: "prelom / objav",
            store: "uchovávať / ukladať",
            charge: "nabíjať",
            outlet: "zásuvka",
            adopt: "osvojiť si / zaviesť",
            affordable: "cenovo dostupný",
            commuter: "dochádzajúci",
          },
          sl: {
            lightweight: "lahek",
            battery: "baterija",
            breakthrough: "preboj",
            store: "shranjevati",
            charge: "polniti",
            outlet: "vtičnica",
            adopt: "sprejeti / uvesti",
            affordable: "cenovno dostopen",
            commuter: "dnevni migrant / potnik",
          },
          fi: {
            lightweight: "kevyt",
            battery: "akku / paristo",
            breakthrough: "läpimurto",
            store: "varastoida",
            charge: "ladata",
            outlet: "pistorasia",
            adopt: "ottaa käyttöön",
            affordable: "edullinen",
            commuter: "työmatkalainen",
          },
          hr: {
            lightweight: "lagan",
            battery: "baterija",
            breakthrough: "proboj",
            store: "pohranjivati",
            charge: "puniti",
            outlet: "utičnica",
            adopt: "usvojiti / uvesti",
            affordable: "pristupačan",
            commuter: "dnevni putnik",
          },
          cs: {
            lightweight: "lehký",
            battery: "baterie",
            breakthrough: "průlom",
            store: "uchovávat / ukládat",
            charge: "nabíjet",
            outlet: "zásuvka",
            adopt: "přijmout / zavést",
            affordable: "cenově dostupný",
            commuter: "dojíždějící",
          },
          sv: {
            lightweight: "lätt",
            battery: "batteri",
            breakthrough: "genombrott",
            store: "lagra",
            charge: "ladda",
            outlet: "eluttag",
            adopt: "införa / anta",
            affordable: "prisvärd",
            commuter: "pendlare",
          },
          et: {
            lightweight: "kerge",
            battery: "aku / patarei",
            breakthrough: "läbimurre",
            store: "salvestada",
            charge: "laadida",
            outlet: "pistikupesa",
            adopt: "kasutusele võtta",
            affordable: "taskukohane",
            commuter: "igapäevane töölesõitja",
          },
          bn: {
            lightweight: "হালকা",
            battery: "ব্যাটারি",
            breakthrough: "যুগান্তকারী সাফল্য",
            store: "সংরক্ষণ করা",
            charge: "চার্জ করা",
            outlet: "বিদ্যুৎ সকেট",
            adopt: "গ্রহণ করা / চালু করা",
            affordable: "সাশ্রয়ী",
            commuter: "নিত্যযাত্রী",
          },
          ar: {
            lightweight: "خفيف الوزن",
            battery: "بطارية",
            breakthrough: "طفرة / إنجاز كبير",
            store: "يخزن",
            charge: "يشحن",
            outlet: "مقبس كهربائي",
            adopt: "يتبنى / يعتمد",
            affordable: "بأسعار معقولة",
            commuter: "مسافر يومي للعمل",
          },
          ur: {
            lightweight: "ہلکا",
            battery: "بیٹری",
            breakthrough: "بڑی کامیابی",
            store: "ذخیرہ کرنا",
            charge: "چارج کرنا",
            outlet: "بجلی کا ساکٹ",
            adopt: "اپنانا",
            affordable: "سستا / مناسب قیمت",
            commuter: "روزانہ آنے جانے والا مسافر",
          },
          vi: {
            lightweight: "nhẹ",
            battery: "pin",
            breakthrough: "đột phá",
            store: "lưu trữ",
            charge: "sạc",
            outlet: "ổ cắm điện",
            adopt: "áp dụng",
            affordable: "giá cả phải chăng",
            commuter: "người đi làm hằng ngày",
          },
          th: {
            lightweight: "น้ำหนักเบา",
            battery: "แบตเตอรี่",
            breakthrough: "ความก้าวหน้าครั้งสำคัญ",
            store: "กักเก็บ",
            charge: "ชาร์จ",
            outlet: "ปลั๊กไฟ",
            adopt: "นำมาใช้",
            affordable: "ราคาย่อมเยา",
            commuter: "ผู้เดินทางไปทำงานประจำ",
          },
          zh: {
            lightweight: "轻量的",
            battery: "电池",
            breakthrough: "突破",
            store: "储存",
            charge: "充电",
            outlet: "插座",
            adopt: "采用",
            affordable: "实惠的",
            commuter: "通勤者",
          },
        },
      },
      {
        id: 'starter-finance-2',
        category: 'finance',
        title: 'Small Online Businesses Report Strongest Quarterly Growth in Three Years',
        paragraphs: [
          'Independent online shops recorded steady revenue growth this quarter as digital payments became faster and cheaper for small merchants. Lower transfer fees helped many founders invest in better delivery and customer support.',
          'Analysts note that rising demand for local handmade goods is creating new jobs and healthy competition across regional markets.',
        ],
        sourceName: 'Global Business Wire',
        glossaries: {
          ru: {
            quarterly: 'квартальный',
            growth: 'рост',
            independent: 'независимый',
            record: 'фиксировать, записывать',
            steady: 'стабильный',
            revenue: 'выручка / доход',
            payment: 'платёж',
            merchant: 'продавец / торговец',
            fee: 'комиссия',
            founder: 'основатель',
            invest: 'инвестировать',
            delivery: 'доставка',
            analyst: 'аналитик',
            demand: 'спрос',
            competition: 'конкуренция',
            market: 'рынок',
          },
          uk: {
            quarterly: 'квартальний',
            growth: 'зростання',
            independent: 'незалежний',
            record: 'фіксувати, записувати',
            steady: 'стабільний',
            revenue: 'виручка / дохід',
            payment: 'платіж',
            merchant: 'продавець / підприємець',
            fee: 'комісія',
            founder: 'засновник',
            invest: 'інвестувати',
            delivery: 'доставка',
            analyst: 'аналітик',
            demand: 'попит',
            competition: 'конкуренція',
            market: 'ринок',
          },
          en: {
            quarterly: 'occurring every three months',
            revenue: 'total income earned by a business',
            merchant: 'person or company who sells goods',
            fee: 'charge paid for a service',
            demand: 'desire of customers to buy something',
          },
          es: {
            quarterly: 'trimestral',
            growth: 'crecimiento',
            independent: 'independiente',
            record: 'registrar',
            steady: 'estable / constante',
            revenue: 'ingresos / ganancias',
            payment: 'pago',
            merchant: 'comerciante / vendedor',
            fee: 'comisión',
            founder: 'fundador',
            invest: 'invertir',
            delivery: 'entrega / envío',
            analyst: 'analista',
            demand: 'demanda',
            competition: 'competencia',
            market: 'mercado',
          },
          pl: {
            quarterly: 'kwartalny',
            growth: 'wzrost',
            independent: 'niezależny',
            record: 'odnotować / zarejestrować',
            steady: 'stabilny',
            revenue: 'przychód',
            payment: 'płatność',
            merchant: 'sprzedawca / kupiec',
            fee: 'prowizja / opłata',
            founder: 'założyciel',
            invest: 'inwestować',
            delivery: 'dostawa',
            analyst: 'analityk',
            demand: 'popyt',
            competition: 'konkurencja',
            market: 'rynek',
          },
          ja: {
            quarterly: '四半期の',
            growth: '成長',
            independent: '独立した',
            record: '記録する',
            steady: '安定した',
            revenue: '収益 / 売上',
            payment: '支払い / 決済',
            merchant: '販売者 / 事業者',
            fee: '手数料',
            founder: '創業者',
            invest: '投資する',
            delivery: '配送',
            analyst: 'アナリスト',
            demand: '需要',
            competition: '競争',
            market: '市場',
          },
          kk: {
            quarterly: 'тоқсандық',
            growth: 'өсім / өсу',
            independent: 'тәуелсіз',
            record: 'тіркеу / рекорд жасау',
            steady: 'тұрақты',
            revenue: 'табыс / түсім',
            payment: 'төлем',
            merchant: 'сатушы / кәсіпкер',
            fee: 'комиссия / алым',
            founder: 'негізін қалаушы',
            invest: 'инвестиция салу',
            delivery: 'жеткізу',
            analyst: 'сарапшы / аналитик',
            demand: 'сұраныс',
            competition: 'бәсекелестік',
            market: 'нарық',
          },
          ko: {
            quarterly: '분기별',
            growth: '성장',
            independent: '독립적인',
            record: '기록하다',
            steady: '꾸준한 / 안정적인',
            revenue: '매출 / 수익',
            payment: '결제 / 지불',
            merchant: '판매자 / 상인',
            fee: '수수료',
            founder: '창업자',
            invest: '투자하다',
            delivery: '배송',
            analyst: '애널리스트 / 분석가',
            demand: '수요',
            competition: '경쟁',
            market: '시장',
          },
          id: {
            quarterly: 'kuartalan / per tiga bulan',
            growth: 'pertumbuhan',
            independent: 'independen / mandiri',
            record: 'mencatat',
            steady: 'stabil / mantap',
            revenue: 'pendapatan',
            payment: 'pembayaran',
            merchant: 'pedagang / penjual',
            fee: 'biaya / komisi',
            founder: 'pendiri',
            invest: 'berinvestasi',
            delivery: 'pengiriman',
            analyst: 'analis',
            demand: 'permintaan',
            competition: 'persaingan',
            market: 'pasar',
          },
          tr: {
            quarterly: 'üç aylık / çeyreklik',
            growth: 'büyüme',
            independent: 'bağımsız',
            record: 'kaydetmek',
            steady: 'istikrarlı',
            revenue: 'gelir / hasılat',
            payment: 'ödeme',
            merchant: 'satıcı / tüccar',
            fee: 'ücret / komisyon',
            founder: 'kurucu',
            invest: 'yatırım yapmak',
            delivery: 'teslimat',
            analyst: 'analist',
            demand: 'talep',
            competition: 'rekabet',
            market: 'pazar / piyasa',
          },
          fa: {
            quarterly: 'فصلی / سه‌ماهه',
            growth: 'رشد',
            independent: 'مستقل',
            record: 'ثبت کردن',
            steady: 'پایدار / ثابت',
            revenue: 'درآمد',
            payment: 'پرداخت',
            merchant: 'فروشنده / بازرگان',
            fee: 'کارمزد / هزینه',
            founder: 'بنیان‌گذار',
            invest: 'سرمایه‌گذاری کردن',
            delivery: 'تحویل / ارسال',
            analyst: 'تحلیلگر',
            demand: 'تقاضا',
            competition: 'رقابت',
            market: 'بازار',
          },
          hi: {
            quarterly: 'तिमाही',
            growth: 'वृद्धि / बढ़ोतरी',
            independent: 'स्वतंत्र',
            record: 'दर्ज करना',
            steady: 'स्थिर / लगातार',
            revenue: 'राजस्व / आय',
            payment: 'भुगतान',
            merchant: 'व्यापारी / विक्रेता',
            fee: 'शुल्क / फ़ीस',
            founder: 'संस्थापक',
            invest: 'निवेश करना',
            delivery: 'डिलीवरी / वितरण',
            analyst: 'विश्लेषक',
            demand: 'माँग',
            competition: 'प्रतिस्पर्धा',
            market: 'बाज़ार',
          },
          de: {
            quarterly: "vierteljährlich",
            growth: "Wachstum",
            independent: "unabhängig",
            record: "verzeichnen",
            steady: "stabil",
            revenue: "Umsatz / Einnahmen",
            payment: "Zahlung",
            merchant: "Händler",
            fee: "Gebühr",
            founder: "Gründer",
            invest: "investieren",
            delivery: "Lieferung",
            analyst: "Analyst",
            demand: "Nachfrage",
            competition: "Wettbewerb",
            market: "Markt",
          },
          fr: {
            quarterly: "trimestriel",
            growth: "croissance",
            independent: "indépendant",
            record: "enregistrer",
            steady: "stable / régulier",
            revenue: "revenus / chiffre d’affaires",
            payment: "paiement",
            merchant: "commerçant",
            fee: "frais",
            founder: "fondateur",
            invest: "investir",
            delivery: "livraison",
            analyst: "analyste",
            demand: "demande",
            competition: "concurrence",
            market: "marché",
          },
          it: {
            quarterly: "trimestrale",
            growth: "crescita",
            independent: "indipendente",
            record: "registrare",
            steady: "stabile / costante",
            revenue: "ricavi / entrate",
            payment: "pagamento",
            merchant: "commerciante",
            fee: "commissione",
            founder: "fondatore",
            invest: "investire",
            delivery: "consegna",
            analyst: "analista",
            demand: "domanda",
            competition: "concorrenza",
            market: "mercato",
          },
          pt: {
            quarterly: "trimestral",
            growth: "crescimento",
            independent: "independente",
            record: "registrar",
            steady: "estável / constante",
            revenue: "receita",
            payment: "pagamento",
            merchant: "comerciante",
            fee: "taxa",
            founder: "fundador",
            invest: "investir",
            delivery: "entrega",
            analyst: "analista",
            demand: "demanda",
            competition: "concorrência",
            market: "mercado",
          },
          ro: {
            quarterly: "trimestrial",
            growth: "creștere",
            independent: "independent",
            record: "înregistra",
            steady: "constant / stabil",
            revenue: "venituri",
            payment: "plată",
            merchant: "comerciant",
            fee: "comision / taxă",
            founder: "fondator",
            invest: "investi",
            delivery: "livrare",
            analyst: "analist",
            demand: "cerere",
            competition: "concurență",
            market: "piață",
          },
          bg: {
            quarterly: "тримесечен",
            growth: "растеж",
            independent: "независим",
            record: "отбелязва / записва",
            steady: "стабилен",
            revenue: "приходи",
            payment: "плащане",
            merchant: "търговец",
            fee: "такса / комисиона",
            founder: "основател",
            invest: "инвестира",
            delivery: "доставка",
            analyst: "анализатор",
            demand: "търсене",
            competition: "конкуренция",
            market: "пазар",
          },
          hu: {
            quarterly: "negyedéves",
            growth: "növekedés",
            independent: "független",
            record: "rögzít / elér",
            steady: "stabil / egyenletes",
            revenue: "bevétel",
            payment: "fizetés",
            merchant: "kereskedő",
            fee: "díj / jutalék",
            founder: "alapító",
            invest: "befektet",
            delivery: "szállítás",
            analyst: "elemző",
            demand: "kereslet",
            competition: "verseny",
            market: "piac",
          },
          el: {
            quarterly: "τριμηνιαίος",
            growth: "ανάπτυξη",
            independent: "ανεξάρτητος",
            record: "καταγράφω",
            steady: "σταθερός",
            revenue: "έσοδα",
            payment: "πληρωμή",
            merchant: "έμπορος",
            fee: "προμήθεια / χρέωση",
            founder: "ιδρυτής",
            invest: "επενδύω",
            delivery: "παράδοση",
            analyst: "αναλυτής",
            demand: "ζήτηση",
            competition: "ανταγωνισμός",
            market: "αγορά",
          },
          da: {
            quarterly: "kvartalsvis",
            growth: "vækst",
            independent: "uafhængig",
            record: "registrere / notere",
            steady: "stabil",
            revenue: "omsætning / indtægt",
            payment: "betaling",
            merchant: "forhandler",
            fee: "gebyr",
            founder: "grundlægger",
            invest: "investere",
            delivery: "levering",
            analyst: "analytiker",
            demand: "efterspørgsel",
            competition: "konkurrence",
            market: "marked",
          },
          lv: {
            quarterly: "ceturkšņa",
            growth: "izaugsme",
            independent: "neatkarīgs",
            record: "fiksēt / sasniegt",
            steady: "stabils",
            revenue: "ieņēmumi",
            payment: "maksājums",
            merchant: "tirgotājs",
            fee: "maksa / komisija",
            founder: "dibinātājs",
            invest: "investēt",
            delivery: "piegāde",
            analyst: "analītiķis",
            demand: "pieprasījums",
            competition: "konkurence",
            market: "tirgus",
          },
          lt: {
            quarterly: "ketvirtinis",
            growth: "augimas",
            independent: "nepriklausomas",
            record: "fiksuoti / pasiekti",
            steady: "stabilus",
            revenue: "pajamos",
            payment: "mokėjimas",
            merchant: "prekybininkas",
            fee: "mokestis",
            founder: "įkūrėjas",
            invest: "investuoti",
            delivery: "pristatymas",
            analyst: "analitikas",
            demand: "paklausa",
            competition: "konkurencija",
            market: "rinka",
          },
          sk: {
            quarterly: "štvrťročný",
            growth: "rast",
            independent: "nezávislý",
            record: "zaznamenať",
            steady: "stabilný",
            revenue: "príjmy / tržby",
            payment: "platba",
            merchant: "obchodník",
            fee: "poplatok",
            founder: "zakladateľ",
            invest: "investovať",
            delivery: "doručenie",
            analyst: "analytik",
            demand: "dopyt",
            competition: "konkurencia",
            market: "trh",
          },
          sl: {
            quarterly: "četrtletni",
            growth: "rast",
            independent: "neodvisen",
            record: "zabeležiti",
            steady: "stabilen",
            revenue: "prihodki",
            payment: "plačilo",
            merchant: "trgovec",
            fee: "provizija / pristojbina",
            founder: "ustanovitelj",
            invest: "vlagati",
            delivery: "dostava",
            analyst: "analitik",
            demand: "povpraševanje",
            competition: "konkurenca",
            market: "trg",
          },
          fi: {
            quarterly: "neljännesvuosittainen",
            growth: "kasvu",
            independent: "itsenäinen",
            record: "kirjata",
            steady: "vakaa",
            revenue: "liikevaihto / tulot",
            payment: "maksu",
            merchant: "kauppias",
            fee: "maksu / palkkio",
            founder: "perustaja",
            invest: "sijoittaa",
            delivery: "toimitus",
            analyst: "analyytikko",
            demand: "kysyntä",
            competition: "kilpailu",
            market: "markkina",
          },
          hr: {
            quarterly: "tromjesečni",
            growth: "rast",
            independent: "neovisan",
            record: "zabilježiti",
            steady: "stabilan",
            revenue: "prihodi",
            payment: "plaćanje",
            merchant: "trgovac",
            fee: "naknada",
            founder: "osnivač",
            invest: "ulagati",
            delivery: "dostava",
            analyst: "analitičar",
            demand: "potražnja",
            competition: "konkurencija",
            market: "tržište",
          },
          cs: {
            quarterly: "čtvrtletní",
            growth: "růst",
            independent: "nezávislý",
            record: "zaznamenat",
            steady: "stabilní",
            revenue: "tržby / příjmy",
            payment: "platba",
            merchant: "obchodník",
            fee: "poplatek",
            founder: "zakladatel",
            invest: "investovat",
            delivery: "doručení",
            analyst: "analytik",
            demand: "poptávka",
            competition: "konkurence",
            market: "trh",
          },
          sv: {
            quarterly: "kvartalsvis",
            growth: "tillväxt",
            independent: "oberoende",
            record: "notera / registrera",
            steady: "stabil",
            revenue: "intäkter",
            payment: "betalning",
            merchant: "handlare",
            fee: "avgift",
            founder: "grundare",
            invest: "investera",
            delivery: "leverans",
            analyst: "analytiker",
            demand: "efterfrågan",
            competition: "konkurrens",
            market: "marknad",
          },
          et: {
            quarterly: "kvartali",
            growth: "kasv",
            independent: "sõltumatu",
            record: "registreerida",
            steady: "stabiilne",
            revenue: "tulu",
            payment: "makse",
            merchant: "kaupmees",
            fee: "tasu",
            founder: "asutaja",
            invest: "investeerida",
            delivery: "kohaletoimetamine",
            analyst: "analüütik",
            demand: "nõudlus",
            competition: "konkurents",
            market: "turg",
          },
          bn: {
            quarterly: "ত্রৈমাসিক",
            growth: "বৃদ্ধি",
            independent: "স্বাধীন",
            record: "রেকর্ড করা",
            steady: "স্থিতিশীল",
            revenue: "রাজস্ব / আয়",
            payment: "পেমেন্ট / পরিশোধ",
            merchant: "ব্যবসায়ী / বিক্রেতা",
            fee: "ফি / চার্জ",
            founder: "প্রতিষ্ঠাতা",
            invest: "বিনিয়োগ করা",
            delivery: "ডেলিভারি / সরবরাহ",
            analyst: "বিশ্লেষক",
            demand: "চাহিদা",
            competition: "প্রতিযোগিতা",
            market: "বাজার",
          },
          ar: {
            quarterly: "ربع سنوي",
            growth: "نمو",
            independent: "مستقل",
            record: "يسجل",
            steady: "ثابت / مستقر",
            revenue: "إيرادات",
            payment: "دفع / سداد",
            merchant: "تاجر",
            fee: "رسوم",
            founder: "مؤسس",
            invest: "يستثمر",
            delivery: "توصيل",
            analyst: "محلل",
            demand: "طلب",
            competition: "منافسة",
            market: "سوق",
          },
          ur: {
            quarterly: "سہ ماہی",
            growth: "ترقی / نمو",
            independent: "آزاد",
            record: "ریکارڈ کرنا",
            steady: "مستقل / مستحکم",
            revenue: "آمدنی",
            payment: "ادائیگی",
            merchant: "تاجر / دکاندار",
            fee: "فیس / چارج",
            founder: "بانی",
            invest: "سرمایہ کاری کرنا",
            delivery: "ترسیل / ڈیلیوری",
            analyst: "تجزیہ کار",
            demand: "مانگ",
            competition: "مقابلہ",
            market: "بازار / مارکیٹ",
          },
          vi: {
            quarterly: "theo quý",
            growth: "tăng trưởng",
            independent: "độc lập",
            record: "ghi nhận",
            steady: "ổn định",
            revenue: "doanh thu",
            payment: "thanh toán",
            merchant: "người bán / thương nhân",
            fee: "phí",
            founder: "nhà sáng lập",
            invest: "đầu tư",
            delivery: "giao hàng",
            analyst: "nhà phân tích",
            demand: "nhu cầu",
            competition: "cạnh tranh",
            market: "thị trường",
          },
          th: {
            quarterly: "รายไตรมาส",
            growth: "การเติบโต",
            independent: "อิสระ",
            record: "บันทึก",
            steady: "มั่นคง / สม่ำเสมอ",
            revenue: "รายได้",
            payment: "การชำระเงิน",
            merchant: "ผู้ค้า / ร้านค้า",
            fee: "ค่าธรรมเนียม",
            founder: "ผู้ก่อตั้ง",
            invest: "ลงทุน",
            delivery: "การจัดส่ง",
            analyst: "นักวิเคราะห์",
            demand: "ความต้องการ",
            competition: "การแข่งขัน",
            market: "ตลาด",
          },
          zh: {
            quarterly: "季度的",
            growth: "增长",
            independent: "独立的",
            record: "记录",
            steady: "稳定的",
            revenue: "营收 / 收入",
            payment: "支付",
            merchant: "商家",
            fee: "手续费",
            founder: "创始人",
            invest: "投资",
            delivery: "配送",
            analyst: "分析师",
            demand: "需求",
            competition: "竞争",
            market: "市场",
          },
        },
      },
      {
        id: 'starter-positive-3',
        category: 'positive',
        title: 'Volunteers Transform Empty City Roofs Into Green Gardens',
        paragraphs: [
          'A local community of volunteers has planted herbs, flowers, and berry bushes across twelve apartment buildings. The green rooftop spaces help cool the city in summer and attract bees and butterflies.',
          'Neighbors now gather on weekends to water the plants and share fresh mint tea together.',
        ],
        sourceName: 'Good News Network',
        glossaries: {
          ru: {
            volunteer: 'волонтёр',
            transform: 'превращать',
            roof: 'крыша',
            herb: 'трава / зелень',
            bush: 'куст',
            rooftop: 'на крыше',
            cool: 'охлаждать',
            attract: 'привлекать',
            neighbor: 'сосед',
            gather: 'собираться',
            mint: 'мята',
          },
          uk: {
            volunteer: 'волонтер',
            transform: 'перетворювати',
            roof: 'дах',
            herb: 'трава / зелень',
            bush: 'кущ',
            rooftop: 'на даху',
            cool: 'охолоджувати',
            attract: 'приваблювати',
            neighbor: 'сусід',
            gather: 'збиратися',
            mint: 'м’ята',
          },
          en: {
            volunteer: 'person who helps without being paid',
            transform: 'change completely into something better',
            herb: 'plant used for flavor or tea',
            gather: 'come together as a group',
          },
          es: {
            volunteer: 'voluntario',
            transform: 'transformar',
            roof: 'techo / azotea',
            herb: 'hierba',
            bush: 'arbusto',
            rooftop: 'en la azotea',
            cool: 'refrescar / enfriar',
            attract: 'atraer',
            neighbor: 'vecino',
            gather: 'reunirse',
            mint: 'menta',
          },
          pl: {
            volunteer: 'wolontariusz',
            transform: 'przekształcić',
            roof: 'dach',
            herb: 'zioło',
            bush: 'krzew',
            rooftop: 'na dachu',
            cool: 'chłodzić',
            attract: 'przyciągać',
            neighbor: 'sąsiad',
            gather: 'zbierać się',
            mint: 'mięta',
          },
          ja: {
            volunteer: 'ボランティア',
            transform: '変える / 生まれ変わらせる',
            roof: '屋根 / 屋上',
            herb: 'ハーブ',
            bush: '低木 / 茂み',
            rooftop: '屋上の',
            cool: '冷やす / 涼しくする',
            attract: '引き寄せる',
            neighbor: '近所の人',
            gather: '集まる',
            mint: 'ミント',
          },
          kk: {
            volunteer: 'ерікті',
            transform: 'өзгерту / айналдыру',
            roof: 'шатыр / төбе',
            herb: 'шөп / дәмді шөп',
            bush: 'бұта',
            rooftop: 'шатырдағы',
            cool: 'салқындату',
            attract: 'тарту / қызықтыру',
            neighbor: 'көрші',
            gather: 'жиналу',
            mint: 'жалбыз',
          },
          ko: {
            volunteer: '자원봉사자',
            transform: '변화시키다 / 탈바꿈시키다',
            roof: '지붕 / 옥상',
            herb: '허브 / 약초',
            bush: '덤불 / 관목',
            rooftop: '옥상의',
            cool: '식히다 / 시원하게 하다',
            attract: '끌어들이다',
            neighbor: '이웃',
            gather: '모이다',
            mint: '민트 / 박하',
          },
          id: {
            volunteer: 'relawan',
            transform: 'mengubah',
            roof: 'atap',
            herb: 'tanaman herbal / rempah',
            bush: 'semak',
            rooftop: 'atap gedung',
            cool: 'mendinginkan / menyejukkan',
            attract: 'menarik',
            neighbor: 'tetangga',
            gather: 'berkumpul',
            mint: 'daun mint',
          },
          tr: {
            volunteer: 'gönüllü',
            transform: 'dönüştürmek',
            roof: 'çatı',
            herb: 'ot / şifalı bitki',
            bush: 'çalı',
            rooftop: 'çatı katı / çatıdaki',
            cool: 'serinletmek',
            attract: 'çekmek / cezbetmek',
            neighbor: 'komşu',
            gather: 'toplanmak',
            mint: 'nane',
          },
          fa: {
            volunteer: 'داوطلب',
            transform: 'تبدیل کردن / دگرگون کردن',
            roof: 'پشت‌بام / سقف',
            herb: 'گیاه دارویی / سبزی معطر',
            bush: 'بوته',
            rooftop: 'روی پشت‌بام',
            cool: 'خنک کردن',
            attract: 'جذب کردن',
            neighbor: 'همسایه',
            gather: 'گرد هم آمدن',
            mint: 'نعناع',
          },
          hi: {
            volunteer: 'स्वयंसेवक',
            transform: 'बदलना / रूप बदल देना',
            roof: 'छत',
            herb: 'जड़ी-बूटी / सुगंधित पौधा',
            bush: 'झाड़ी',
            rooftop: 'छत पर',
            cool: 'ठंडा करना',
            attract: 'आकर्षित करना',
            neighbor: 'पड़ोसी',
            gather: 'इकट्ठा होना',
            mint: 'पुदीना',
          },
          de: {
            volunteer: "Freiwilliger",
            transform: "verwandeln",
            roof: "Dach",
            herb: "Kraut",
            bush: "Strauch / Busch",
            rooftop: "Dach-",
            cool: "kühlen",
            attract: "anziehen",
            neighbor: "Nachbar",
            gather: "sich versammeln",
            mint: "Minze",
          },
          fr: {
            volunteer: "bénévole",
            transform: "transformer",
            roof: "toit",
            herb: "herbe aromatique",
            bush: "arbuste / buisson",
            rooftop: "sur le toit",
            cool: "rafraîchir",
            attract: "attirer",
            neighbor: "voisin",
            gather: "se réunir",
            mint: "menthe",
          },
          it: {
            volunteer: "volontario",
            transform: "trasformare",
            roof: "tetto",
            herb: "erba aromatica",
            bush: "cespuglio",
            rooftop: "sul tetto",
            cool: "rinfrescare",
            attract: "attirare",
            neighbor: "vicino",
            gather: "riunirsi",
            mint: "menta",
          },
          pt: {
            volunteer: "voluntário",
            transform: "transformar",
            roof: "telhado / terraço",
            herb: "erva",
            bush: "arbusto",
            rooftop: "no telhado",
            cool: "resfriar / refrescar",
            attract: "atrair",
            neighbor: "vizinho",
            gather: "reunir-se",
            mint: "hortelã",
          },
          ro: {
            volunteer: "voluntar",
            transform: "transforma",
            roof: "acoperiș",
            herb: "plantă aromatică",
            bush: "tufă / arbust",
            rooftop: "de pe acoperiș",
            cool: "răcori",
            attract: "atrage",
            neighbor: "vecin",
            gather: "a se aduna",
            mint: "mentă",
          },
          bg: {
            volunteer: "доброволец",
            transform: "превръща",
            roof: "покрив",
            herb: "билка",
            bush: "храст",
            rooftop: "покривен",
            cool: "охлажда",
            attract: "привлича",
            neighbor: "съсед",
            gather: "събират се",
            mint: "мента",
          },
          hu: {
            volunteer: "önkéntes",
            transform: "átalakít",
            roof: "tető",
            herb: "fűszernövény",
            bush: "bokor",
            rooftop: "tetőtéri",
            cool: "hűt",
            attract: "vonz",
            neighbor: "szomszéd",
            gather: "összegyűlik",
            mint: "menta",
          },
          el: {
            volunteer: "εθελοντής",
            transform: "μεταμορφώνω",
            roof: "στέγη / ταράτσα",
            herb: "βότανο",
            bush: "θάμνος",
            rooftop: "ταράτσας",
            cool: "δροσίζω",
            attract: "ελκύω",
            neighbor: "γείτονας",
            gather: "συγκεντρώνομαι",
            mint: "μέντα",
          },
          da: {
            volunteer: "frivillig",
            transform: "forvandle",
            roof: "tag",
            herb: "krydderurt",
            bush: "busk",
            rooftop: "på taget",
            cool: "køle",
            attract: "tiltrække",
            neighbor: "nabo",
            gather: "samles",
            mint: "mynte",
          },
          lv: {
            volunteer: "brīvprātīgais",
            transform: "pārveidot",
            roof: "jumts",
            herb: "garšaugs",
            bush: "krūms",
            rooftop: "uz jumta",
            cool: "atdzesēt",
            attract: "piesaistīt",
            neighbor: "kaimiņš",
            gather: "pulcēties",
            mint: "piparmētra",
          },
          lt: {
            volunteer: "savanoris",
            transform: "paversti",
            roof: "stogas",
            herb: "vaistažolė / prieskonis",
            bush: "krūmas",
            rooftop: "ant stogo",
            cool: "vėsinti",
            attract: "pritraukti",
            neighbor: "kaimynas",
            gather: "susirinkti",
            mint: "mėta",
          },
          sk: {
            volunteer: "dobrovoľník",
            transform: "premeniť",
            roof: "strecha",
            herb: "bylinka",
            bush: "ker",
            rooftop: "strešný",
            cool: "ochladzovať",
            attract: "prilákať",
            neighbor: "sused",
            gather: "stretávať sa",
            mint: "mäta",
          },
          sl: {
            volunteer: "prostovoljec",
            transform: "preobraziti",
            roof: "streha",
            herb: "zelišče",
            bush: "grm",
            rooftop: "strešni",
            cool: "hladiti",
            attract: "privlačiti",
            neighbor: "sosed",
            gather: "zbirati se",
            mint: "meta",
          },
          fi: {
            volunteer: "vapaaehtoinen",
            transform: "muuttaa",
            roof: "katto",
            herb: "yrtti",
            bush: "pensas",
            rooftop: "katolla oleva",
            cool: "viilentää",
            attract: "houkutella",
            neighbor: "naapuri",
            gather: "kokoontua",
            mint: "minttu",
          },
          hr: {
            volunteer: "volonter",
            transform: "pretvoriti",
            roof: "krov",
            herb: "začinska biljka",
            bush: "grm",
            rooftop: "krovni",
            cool: "hladiti",
            attract: "privlačiti",
            neighbor: "susjed",
            gather: "okupljati se",
            mint: "menta",
          },
          cs: {
            volunteer: "dobrovolník",
            transform: "proměnit",
            roof: "střecha",
            herb: "bylinka",
            bush: "keř",
            rooftop: "střešní",
            cool: "ochlazovat",
            attract: "přilákat",
            neighbor: "soused",
            gather: "scházet se",
            mint: "máta",
          },
          sv: {
            volunteer: "volontär",
            transform: "förvandla",
            roof: "tak",
            herb: "ört",
            bush: "buske",
            rooftop: "på taket",
            cool: "kyla",
            attract: "locka / attrahera",
            neighbor: "granne",
            gather: "samlas",
            mint: "mynta",
          },
          et: {
            volunteer: "vabatahtlik",
            transform: "muuta",
            roof: "katus",
            herb: "ürt",
            bush: "põõsas",
            rooftop: "katuse-",
            cool: "jahutada",
            attract: "meelitada",
            neighbor: "naaber",
            gather: "koguneda",
            mint: "münt",
          },
          bn: {
            volunteer: "স্বেচ্ছাসেবক",
            transform: "রূপান্তর করা",
            roof: "ছাদ",
            herb: "ভেষজ উদ্ভিদ",
            bush: "ঝোপ",
            rooftop: "ছাদের ওপর",
            cool: "ঠান্ডা করা",
            attract: "আকর্ষণ করা",
            neighbor: "প্রতিবেশী",
            gather: "একত্রিত হওয়া",
            mint: "পুদিনা",
          },
          ar: {
            volunteer: "متطوع",
            transform: "يحول / يغير",
            roof: "سطح",
            herb: "عشبة",
            bush: "شجيرة",
            rooftop: "فوق السطح",
            cool: "يبرد",
            attract: "يجذب",
            neighbor: "جار",
            gather: "يجتمع",
            mint: "نعناع",
          },
          ur: {
            volunteer: "رضاکار",
            transform: "تبدیل کرنا",
            roof: "چھت",
            herb: "جڑی بوٹی",
            bush: "جھاڑی",
            rooftop: "چھت پر",
            cool: "ٹھنڈا کرنا",
            attract: "کشش کرنا",
            neighbor: "پڑوسی",
            gather: "اکٹھا ہونا",
            mint: "پودینہ",
          },
          vi: {
            volunteer: "tình nguyện viên",
            transform: "biến đổi",
            roof: "mái nhà / sân thượng",
            herb: "thảo mộc",
            bush: "bụi cây",
            rooftop: "trên sân thượng",
            cool: "làm mát",
            attract: "thu hút",
            neighbor: "hàng xóm",
            gather: "tụ họp",
            mint: "bạc hà",
          },
          th: {
            volunteer: "อาสาสมัคร",
            transform: "เปลี่ยนโฉม",
            roof: "หลังคา / ดาดฟ้า",
            herb: "สมุนไพร",
            bush: "พุ่มไม้",
            rooftop: "บนดาดฟ้า",
            cool: "ทำให้เย็นลง",
            attract: "ดึงดูด",
            neighbor: "เพื่อนบ้าน",
            gather: "รวมตัวกัน",
            mint: "สะระแหน่ / มินต์",
          },
          zh: {
            volunteer: "志愿者",
            transform: "改造 / 转变",
            roof: "屋顶",
            herb: "香草 / 草药",
            bush: "灌木",
            rooftop: "屋顶的",
            cool: "降温 / 变凉",
            attract: "吸引",
            neighbor: "邻居",
            gather: "聚集",
            mint: "薄荷",
          },
        },
      },
    ],
  };
}

const STALE_FETCH_COOLDOWN_MS = 10 * 60 * 1000;
export const PRO_PING_COOLDOWN_MS = 3 * 86400 * 1000; // Refresh PRO locale heartbeat once every 3 days (within 7-day server window)
const recentRemoteFetchMemory = new Map();

export function isNewsEditionStale(editionDate, todayKey, maxAgeDays = 2) {
  const m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(editionDate || '').trim());
  const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(todayKey || '').trim());
  if (!m1 || !m2) return true;
  const t1 = Date.UTC(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]));
  const t2 = Date.UTC(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
  if (Number.isNaN(t1) || Number.isNaN(t2)) return true;
  const diffDays = (t2 - t1) / 86400000;
  return diffDays > maxAgeDays;
}

function readCachedEdition(country, todayKey) {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(`${CACHE_PREFIX}${country}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.date === todayKey && Array.isArray(parsed.articles) && parsed.articles.length > 0) {
      return parsed;
    }
  } catch (_) {}
  const mem = recentRemoteFetchMemory.get(country);
  if (mem && Date.now() - mem.fetchedAt < STALE_FETCH_COOLDOWN_MS) {
    return mem.edition;
  }
  return null;
}

function writeCachedEdition(country, edition) {
  try {
    if (typeof localStorage === 'undefined' || !edition || edition.isDemoEdition) return;
    localStorage.setItem(`${CACHE_PREFIX}${country}`, JSON.stringify(edition));
  } catch (_) {}
}

/**
 * Reports that an active PRO subscriber in `country` uses interface language `locale`
 * (throttled to once every 3 days to minimize Firestore writes while staying inside the 7-day active window).
 * Free users never send heartbeats so curiosity clicks do not inflate daily Gemini API generation.
 */
export function pingActiveNewsLocale(rawLocale, explicitCountry = null) {
  if (!isProActive()) {
    return Promise.resolve(false);
  }
  const locale = normalizeNewsLocale(rawLocale);
  const country = explicitCountry || detectUserNewsCountry(locale);
  const today = getLocalDateKey();
  const nowMs = Date.now();
  const pingKey = `${ACTIVE_PING_PREFIX}${country}_${locale}`;
  try {
    if (typeof localStorage !== 'undefined') {
      const existing = localStorage.getItem(pingKey);
      if (existing === today) {
        return Promise.resolve(true);
      }
      const ts = Number(existing);
      if (Number.isFinite(ts) && ts > 0 && nowMs - ts < PRO_PING_COOLDOWN_MS) {
        return Promise.resolve(true);
      }
    }
  } catch (_) {}

  return reportActiveNewsLocaleFirestore(country, locale)
    .then((ok) => {
      if (ok) {
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(pingKey, String(nowMs));
          }
        } catch (_) {}
      }
      return ok;
    })
    .catch(() => false);
}

/**
 * Loads today's shared Global Daily News edition (`daily_news/WW`) while still
 * reporting the user's active PRO interface language so the generator translates glossaries.
 * Order:
 * 1. Today's localStorage cache for `GLOBAL_NEWS_DOC_ID` (`WW`)
 * 2. Firestore `daily_news/WW` (global world edition)
 * 3. Firestore `daily_news/US` (transition bridge if `WW` is not yet seeded)
 * 4. Built-in starter demo edition (if offline / unseeded)
 */
export async function fetchDailyNews(rawLocale, { forceRefresh = false, countryOverride = null } = {}) {
  const locale = normalizeNewsLocale(rawLocale);
  const detectedCountry = countryOverride || detectUserNewsCountry(locale);
  const today = getLocalDateKey();

  pingActiveNewsLocale(locale, detectedCountry);

  if (!forceRefresh) {
    const cached = readCachedEdition(GLOBAL_NEWS_DOC_ID, today);
    if (cached) return { ...cached, locale };
  }

  // 1. Fetch canonical Global edition from Firestore (`daily_news/WW`)
  const remote = await fetchDailyNewsFirestore(GLOBAL_NEWS_DOC_ID);
  const remoteValid = remote && Array.isArray(remote.articles) && remote.articles.length > 0;
  const remoteStale = remoteValid ? isNewsEditionStale(remote.date, today, 2) : true;

  if (remoteValid && !remoteStale) {
    const edition = {
      ...remote,
      country: GLOBAL_NEWS_DOC_ID,
      locale,
      isFallbackEdition: false,
      isDemoEdition: false,
    };
    if (remote.date >= today) {
      writeCachedEdition(GLOBAL_NEWS_DOC_ID, edition);
      recentRemoteFetchMemory.delete(GLOBAL_NEWS_DOC_ID);
    } else {
      recentRemoteFetchMemory.set(GLOBAL_NEWS_DOC_ID, { edition, fetchedAt: Date.now() });
    }
    return edition;
  }

  // 2. Transition bridge fallback to `daily_news/US` if `WW` is missing or stale
  const fallbackUs = await fetchDailyNewsFirestore('US');
  if (fallbackUs && Array.isArray(fallbackUs.articles) && fallbackUs.articles.length > 0) {
    if (!remoteValid || (fallbackUs.date && (!remote.date || fallbackUs.date > remote.date))) {
      const fallbackEdition = {
        ...fallbackUs,
        country: GLOBAL_NEWS_DOC_ID,
        locale,
        isFallbackEdition: false,
        isDemoEdition: false,
      };
      if (fallbackUs.date >= today) {
        writeCachedEdition(GLOBAL_NEWS_DOC_ID, fallbackEdition);
        recentRemoteFetchMemory.delete(GLOBAL_NEWS_DOC_ID);
      } else {
        recentRemoteFetchMemory.set(GLOBAL_NEWS_DOC_ID, { edition: fallbackEdition, fetchedAt: Date.now() });
      }
      return fallbackEdition;
    }
  }

  if (remoteValid) {
    const edition = {
      ...remote,
      country: GLOBAL_NEWS_DOC_ID,
      locale,
      isFallbackEdition: false,
      isDemoEdition: false,
    };
    recentRemoteFetchMemory.set(GLOBAL_NEWS_DOC_ID, { edition, fetchedAt: Date.now() });
    return edition;
  }

  // 3. Offline / unseeded fallback
  return getStarterDemoEdition(locale, GLOBAL_NEWS_DOC_ID);
}
