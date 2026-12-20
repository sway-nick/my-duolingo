export const SOFT_HYPHEN = '\u00AD';

const NON_HYPHENATED_LOCALES = new Set([
  'ar',
  'fa',
  'ur',
  'hi',
  'bn',
  'th',
  'zh',
  'ja',
  'ko',
  'vi',
]);

const RTL_LOCALES = new Set(['ar', 'fa', 'ur']);

const CYRILLIC_VOWELS: Record<string, Set<string>> = {
  ru: new Set('аеёиоуыэюя'.split('')),
  uk: new Set('аеєиіїоуюя'.split('')),
  bg: new Set('аеиоуъюя'.split('')),
  kk: new Set('аәеёиоөуүұыіэюя'.split('')),
};

const CYRILLIC_NON_INITIAL: Record<string, Set<string>> = {
  ru: new Set("ьъй'’".split('')),
  uk: new Set("ьъй'’".split('')),
  bg: new Set('ьй'.split('')),
  kk: new Set("ьъй'’".split('')),
};

const GREEK_VOWELS = new Set('αεηιουωάέήίόύώϊϋΐΰ'.split(''));
const GREEK_DIPHTHONGS = new Set([
  'αι',
  'ει',
  'οι',
  'υι',
  'ου',
  'αυ',
  'ευ',
  'ηυ',
  'αί',
  'εί',
  'οί',
  'υί',
  'ού',
  'αύ',
  'εύ',
  'ηύ',
]);
const GREEK_CLUSTERS = new Set(['μπ', 'ντ', 'γκ', 'τζ', 'τσ']);

const LATIN_VOWELS = new Set(
  'aeiouyàáâãäåæèéêëìíîïòóôõöøùúûüýÿāăąēĕėęěīĭįıōŏőœūŭůűų'.split('')
);
const LATIN_TRIGRAPHS = new Set(['sch', 'tch']);
const LATIN_DIGRAPHS = new Set([
  'ch',
  'sh',
  'th',
  'ph',
  'wh',
  'ck',
  'qu',
  'cz',
  'sz',
  'rz',
  'dz',
  'gh',
  'gn',
  'll',
  'rr',
  'nh',
  'lh',
  'cs',
  'gy',
  'ly',
  'ny',
  'ty',
  'zs',
  'zh',
  'ng',
]);

const WORD_TOKEN_RE = /[\p{L}]+(?:['’][\p{L}]+)*/gu;
const CYRILLIC_WORD_RE = /^[\u0400-\u04FF'’]+$/;
const GREEK_WORD_RE = /^[\u0370-\u03FF\u1F00-\u1FFF'’]+$/;
const LATIN_WORD_RE = /^[\p{Script=Latin}'’]+$/u;

export function normalizeBaseLocale(locale?: string): string {
  const raw = String(locale || 'en')
    .trim()
    .toLowerCase();
  if (!raw) return 'en';
  return raw.split(/[-_]/)[0] || 'en';
}

export function isLocaleHyphenated(locale?: string): boolean {
  const base = normalizeBaseLocale(locale);
  return !NON_HYPHENATED_LOCALES.has(base);
}

export function isLocaleRtl(locale?: string): boolean {
  const base = normalizeBaseLocale(locale);
  return RTL_LOCALES.has(base);
}

function insertSoftHyphens(word: string, rawSplits: number[], checkSuffix?: (s: number) => boolean): string {
  if (rawSplits.length === 0) return word;
  const accepted: number[] = [];
  let lastBreak = 0;
  for (const s of rawSplits) {
    if (s < 2) continue;
    if (word.length - s < 2) continue;
    if (s - lastBreak < 2) continue;
    if (checkSuffix && !checkSuffix(s)) continue;
    accepted.push(s);
    lastBreak = s;
  }
  if (accepted.length === 0) return word;

  let out = '';
  let prev = 0;
  for (const s of accepted) {
    out += word.slice(prev, s) + SOFT_HYPHEN;
    prev = s;
  }
  out += word.slice(prev);
  return out;
}

function hyphenateCyrillicWord(word: string, base: string): string {
  const vowels = CYRILLIC_VOWELS[base] || CYRILLIC_VOWELS.ru;
  const nonInitial = CYRILLIC_NON_INITIAL[base] || CYRILLIC_NON_INITIAL.ru;
  const lw = word.toLowerCase();

  const vowelIndices: number[] = [];
  for (let i = 0; i < lw.length; i++) {
    if (vowels.has(lw[i])) {
      vowelIndices.push(i);
    }
  }
  if (vowelIndices.length < 2) return word;

  const splits: number[] = [];
  for (let k = 0; k < vowelIndices.length - 1; k++) {
    const v1 = vowelIndices[k];
    const v2 = vowelIndices[k + 1];
    const cStart = v1 + 1;
    const cLen = v2 - v1 - 1;

    let splitIdx: number;
    if (cLen === 0) {
      splitIdx = v2;
    } else if (cLen === 1) {
      splitIdx = nonInitial.has(lw[cStart]) ? cStart + 1 : cStart;
    } else {
      if (nonInitial.has(lw[cStart])) {
        splitIdx = cStart + 1;
      } else if (nonInitial.has(lw[cStart + 1])) {
        splitIdx = cStart + 2;
      } else {
        splitIdx = cStart + 1;
      }
    }

    if (splitIdx < lw.length && !nonInitial.has(lw[splitIdx])) {
      splits.push(splitIdx);
    }
  }

  return insertSoftHyphens(word, splits, (s) => !nonInitial.has(lw[s]));
}

function hyphenateGreekWord(word: string): string {
  const lw = word.toLowerCase();
  const nuclei: Array<[number, number]> = [];
  let i = 0;
  while (i < lw.length) {
    if (GREEK_VOWELS.has(lw[i])) {
      const start = i;
      if (i + 1 < lw.length && GREEK_DIPHTHONGS.has(lw.slice(i, i + 2))) {
        i += 2;
      } else {
        i += 1;
      }
      nuclei.push([start, i]);
    } else {
      i += 1;
    }
  }
  if (nuclei.length < 2) return word;

  const splits: number[] = [];
  for (let k = 0; k < nuclei.length - 1; k++) {
    const [, n1End] = nuclei[k];
    const [n2Start] = nuclei[k + 1];
    const cStart = n1End;
    const cLen = n2Start - n1End;

    let splitIdx: number;
    if (cLen === 0) {
      splitIdx = n2Start;
    } else if (cLen === 1) {
      splitIdx = cStart;
    } else {
      const head2 = lw.slice(cStart, cStart + 2);
      const tail2 = cLen >= 3 ? lw.slice(n2Start - 2, n2Start) : '';
      if (GREEK_CLUSTERS.has(head2)) {
        splitIdx = cLen === 2 ? cStart : cStart + 2;
      } else if (tail2 && GREEK_CLUSTERS.has(tail2)) {
        splitIdx = n2Start - 2;
      } else {
        splitIdx = cStart + 1;
      }
    }
    splits.push(splitIdx);
  }

  return insertSoftHyphens(word, splits);
}

function isLatinVowelAt(lw: string, idx: number): boolean {
  const ch = lw[idx];
  if (!LATIN_VOWELS.has(ch)) return false;
  if (ch === 'y') {
    const prevIsVowel = idx > 0 && LATIN_VOWELS.has(lw[idx - 1]) && lw[idx - 1] !== 'y';
    const nextIsVowel = idx + 1 < lw.length && LATIN_VOWELS.has(lw[idx + 1]) && lw[idx + 1] !== 'y';
    if (idx === 0 && nextIsVowel) return false;
    if (prevIsVowel && nextIsVowel) return false;
  }
  return true;
}

function hyphenateLatinWord(word: string, base: string): string {
  const lw = word.toLowerCase();
  const nuclei: Array<[number, number]> = [];
  let i = 0;
  while (i < lw.length) {
    if (isLatinVowelAt(lw, i)) {
      const start = i;
      while (i < lw.length && isLatinVowelAt(lw, i)) {
        i += 1;
      }
      nuclei.push([start, i]);
    } else {
      i += 1;
    }
  }
  if (nuclei.length < 2) return word;

  const splits: number[] = [];
  for (let k = 0; k < nuclei.length - 1; k++) {
    const [, n1End] = nuclei[k];
    const [n2Start] = nuclei[k + 1];
    const cStart = n1End;
    const cLen = n2Start - n1End;

    let splitIdx: number;
    if (cLen === 0) {
      splitIdx = n2Start;
    } else if (cLen === 1) {
      splitIdx = cStart;
    } else {
      const head3 = cLen >= 3 ? lw.slice(cStart, cStart + 3) : '';
      const head2 = lw.slice(cStart, cStart + 2);
      const tail2 = cLen >= 3 ? lw.slice(n2Start - 2, n2Start) : '';

      if (head3 && LATIN_TRIGRAPHS.has(head3)) {
        splitIdx = cLen === 3 ? cStart : cStart + 3;
      } else if (LATIN_DIGRAPHS.has(head2)) {
        splitIdx = cLen === 2 ? cStart : cStart + 2;
      } else if (tail2 && LATIN_DIGRAPHS.has(tail2)) {
        splitIdx = n2Start - 2;
      } else {
        splitIdx = cStart + 1;
      }
    }

    if (splitIdx < lw.length && lw[splitIdx] !== "'" && lw[splitIdx] !== '’') {
      splits.push(splitIdx);
    }
  }

  const checkSuffix =
    base === 'en' || base === 'fr'
      ? (s: number) => {
          const rest = lw.slice(s);
          if (rest.length === 2 && rest[1] === 'e') return false;
          return true;
        }
      : undefined;

  return insertSoftHyphens(word, splits, checkSuffix);
}

function hyphenateWord(word: string, base: string): string {
  if (word.length < 6) return word;
  if (CYRILLIC_VOWELS[base] && CYRILLIC_WORD_RE.test(word)) {
    return hyphenateCyrillicWord(word, base);
  }
  if (base === 'el' && GREEK_WORD_RE.test(word)) {
    return hyphenateGreekWord(word);
  }
  if (LATIN_WORD_RE.test(word)) {
    return hyphenateLatinWord(word, base);
  }
  return word;
}

export function hyphenateTextForLocale(text: string, locale?: string): string {
  if (!text) return '';
  const base = normalizeBaseLocale(locale);
  if (NON_HYPHENATED_LOCALES.has(base)) {
    return text;
  }
  return text.replace(WORD_TOKEN_RE, (token) => hyphenateWord(token, base));
}
