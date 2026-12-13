// Pair-based "easy to confuse" collections.
//  - tricky_sounds   : 50 minimal pairs (100 words) that SOUND alike (train the ear). Third item = IPA contrast.
//  - confusing_words : 50 pairs (100 words) that LOOK alike (spelling / form traps).
// Pairs are sorted from most common (A1/A2 everyday English) to least common (B2/C1).
// Words are ordered pair-by-pair so that 10-per-page pagination always keeps both
// words of a pair (5 pairs per page, 10 pages total) on the same page.

export const TRICKY_SOUNDS_ID = 'tricky_sounds';
export const CONFUSING_WORDS_ID = 'confusing_words';
export const ANTONYMS_ID = 'antonyms';

export const TRICKY_SOUNDS_PAIRS = [
  // Page 1 — Top everyday A1 traps
  ['half', 'have', '/f/ ≠ /v/'],
  ['live', 'leave', '/ɪ/ ≠ /iː/'],
  ['walk', 'work', '/ɔː/ ≠ /ɜː/'],
  ['bad', 'bed', '/æ/ ≠ /e/'],
  ['light', 'right', '/l/ ≠ /r/'],
  // Page 2 — Very common A1
  ['three', 'free', '/θ/ ≠ /f/'],
  ['not', 'note', '/ɒ/ ≠ /əʊ/'],
  ['sit', 'seat', '/ɪ/ ≠ /iː/'],
  ['house', 'horse', '/aʊ/ ≠ /ɔː/'],
  ['short', 'shirt', '/ɔː/ ≠ /ɜː/'],
  // Page 3 — Common A1–A2
  ['gold', 'cold', '/g/ ≠ /k/'],
  ['dry', 'try', '/d/ ≠ /t/'],
  ['back', 'pack', '/b/ ≠ /p/'],
  ['safe', 'save', '/f/ ≠ /v/'],
  ['full', 'fool', '/ʊ/ ≠ /uː/'],
  // Page 4 — Common A2
  ['think', 'sink', '/θ/ ≠ /s/'],
  ['fit', 'feet', '/ɪ/ ≠ /iː/'],
  ['send', 'sand', '/e/ ≠ /æ/'],
  ['dead', 'dad', '/e/ ≠ /æ/'],
  ['glass', 'grass', '/l/ ≠ /r/'],
  // Page 5 — Everyday A2
  ['cup', 'cap', '/ʌ/ ≠ /æ/'],
  ['ship', 'sheep', '/ɪ/ ≠ /iː/'],
  ['price', 'prize', '/s/ ≠ /z/'],
  ['pull', 'pool', '/ʊ/ ≠ /uː/'],
  ['bit', 'beat', '/ɪ/ ≠ /iː/'],
  // Page 6 — A2–B1
  ['play', 'pray', '/l/ ≠ /r/'],
  ['thick', 'sick', '/θ/ ≠ /s/'],
  ['bird', 'bored', '/ɜː/ ≠ /ɔː/'],
  ['bone', 'born', '/əʊ/ ≠ /ɔː/'],
  ['mouse', 'mouth', '/s/ ≠ /θ/'],
  // Page 7 — A2–B1
  ['bear', 'beer', '/eə/ ≠ /ɪə/'],
  ['pan', 'pen', '/æ/ ≠ /e/'],
  ['luck', 'lack', '/ʌ/ ≠ /æ/'],
  ['guess', 'gas', '/e/ ≠ /æ/'],
  ['farm', 'firm', '/ɑː/ ≠ /ɜː/'],
  // Page 8 — B1
  ['boat', 'vote', '/b/ ≠ /v/'],
  ['thank', 'tank', '/θ/ ≠ /t/'],
  ['tie', 'die', '/t/ ≠ /d/'],
  ['fly', 'fry', '/l/ ≠ /r/'],
  ['lend', 'land', '/e/ ≠ /æ/'],
  // Page 9 — B1
  ['chip', 'cheap', '/ɪ/ ≠ /iː/'],
  ['hill', 'heel', '/ɪ/ ≠ /iː/'],
  ['bug', 'bag', '/ʌ/ ≠ /æ/'],
  ['bat', 'bet', '/æ/ ≠ /e/'],
  ['port', 'pot', '/ɔː/ ≠ /ɒ/'],
  // Page 10 — B1–B2
  ['goat', 'coat', '/g/ ≠ /k/'],
  ['ban', 'van', '/b/ ≠ /v/'],
  ['pill', 'peel', '/ɪ/ ≠ /iː/'],
  ['cart', 'cat', '/ɑː/ ≠ /æ/'],
  ['bin', 'bean', '/ɪ/ ≠ /iː/'],
];

export const CONFUSING_WORDS_PAIRS = [
  // Page 1 — Top everyday A1–A2 traps
  ['hear', 'here'],
  ['through', 'though'],
  ['quiet', 'quite'],
  ['whether', 'weather'],
  ['wait', 'weight'],
  // Page 2 — Very common A2
  ['lose', 'loose'],
  ['accept', 'except'],
  ['whole', 'hole'],
  ['piece', 'peace'],
  ['lie', 'lay'],
  // Page 3 — Common A2–B1
  ['advice', 'advise'],
  ['affect', 'effect'],
  ['raise', 'rise'],
  ['breath', 'breathe'],
  ['bored', 'board'],
  // Page 4 — Common A2–B1
  ['desert', 'dessert'],
  ['later', 'latter'],
  ['cell', 'sell'],
  ['role', 'roll'],
  ['sight', 'site'],
  // Page 5 — B1
  ['pair', 'pear'],
  ['brake', 'break'],
  ['steal', 'steel'],
  ['sweat', 'sweet'],
  ['flour', 'flower'],
  // Page 6 — B1
  ['fair', 'fare'],
  ['beside', 'besides'],
  ['personal', 'personnel'],
  ['sauce', 'source'],
  ['root', 'route'],
  // Page 7 — B1
  ['recipe', 'receipt'],
  ['custom', 'costume'],
  ['angel', 'angle'],
  ['wander', 'wonder'],
  ['adapt', 'adopt'],
  // Page 8 — B1–B2
  ['suit', 'suite'],
  ['classic', 'classical'],
  ['historic', 'historical'],
  ['electric', 'electrical'],
  ['economic', 'economical'],
  // Page 9 — B2
  ['sensible', 'sensitive'],
  ['principal', 'principle'],
  ['tail', 'tale'],
  ['heal', 'heel'],
  ['die', 'dye'],
  // Page 10 — B2–C1
  ['pray', 'prey'],
  ['conscience', 'conscious'],
  ['council', 'counsel'],
  ['imply', 'infer'],
  ['elicit', 'illicit'],
];

export const ANTONYMS_PAIRS = [
  // Batch 1 (A1)
  ['big', 'small'],
  ['hot', 'cold'],
  ['happy', 'sad'],
  ['fast', 'slow'],
  ['open', 'close'],
  // Batch 2 (A1)
  ['good', 'bad'],
  ['high', 'low'],
  ['strong', 'weak'],
  ['day', 'night'],
  ['buy', 'sell'],
  // Batch 3 (A1)
  ['old', 'young'],
  ['long', 'short'],
  ['clean', 'dirty'],
  ['rich', 'poor'],
  ['give', 'take'],
  // Batch 4 (A1)
  ['easy', 'difficult'],
  ['full', 'empty'],
  ['black', 'white'],
  ['start', 'finish'],
  ['love', 'hate'],
  // Batch 5 (A1)
  ['first', 'last'],
  ['best', 'worst'],
  ['more', 'less'],
  ['sit', 'stand'],
  ['in', 'out'],
  // Batch 6 (A1)
  ['many', 'few'],
  ['here', 'there'],
  ['before', 'after'],
  ['come', 'go'],
  ['yes', 'no'],
  // Batch 7 (A1)
  ['early', 'late'],
  ['near', 'far'],
  ['left', 'right'],
  ['up', 'down'],
  ['teach', 'learn'],
  // Batch 8 (A1–A2)
  ['dark', 'bright'],
  ['hard', 'soft'],
  ['true', 'false'],
  ['ask', 'reply'],
  ['above', 'below'],
  // Batch 9 (A1–A2)
  ['loud', 'quiet'],
  ['heavy', 'light'],
  ['front', 'back'],
  ['speak', 'listen'],
  ['north', 'south'],
  // Batch 10 (A1–A2)
  ['top', 'bottom'],
  ['summer', 'winter'],
  ['east', 'west'],
  ['sleep', 'wake'],
  ['work', 'rest'],
  // Batch 11 (A2)
  ['thick', 'thin'],
  ['wet', 'dry'],
  ['warm', 'cool'],
  ['push', 'pull'],
  ['win', 'lose'],
  // Batch 12 (A2)
  ['deep', 'shallow'],
  ['sweet', 'bitter'],
  ['safe', 'dangerous'],
  ['cheap', 'expensive'],
  ['laugh', 'cry'],
  // Batch 13 (A2)
  ['beautiful', 'ugly'],
  ['smart', 'stupid'],
  ['kind', 'cruel'],
  ['polite', 'rude'],
  ['wide', 'narrow'],
  // Batch 14 (A2)
  ['interesting', 'boring'],
  ['funny', 'serious'],
  ['noisy', 'silent'],
  ['huge', 'tiny'],
  ['live', 'die'],
  // Batch 15 (A2)
  ['calm', 'nervous'],
  ['alive', 'dead'],
  ['awake', 'asleep'],
  ['enter', 'exit'],
  ['save', 'spend'],
  // Batch 16 (A2)
  ['fresh', 'stale'],
  ['smooth', 'rough'],
  ['loose', 'tight'],
  ['straight', 'curved'],
  ['healthy', 'sick'],
  // Batch 17 (A2)
  ['busy', 'free'],
  ['real', 'fake'],
  ['same', 'different'],
  ['always', 'never'],
  ['stop', 'continue'],
  // Batch 18 (A2)
  ['together', 'apart'],
  ['join', 'leave'],
  ['lead', 'follow'],
  ['wait', 'hurry'],
  ['like', 'dislike'],
  // Batch 19 (A2–B1)
  ['public', 'private'],
  ['simple', 'complex'],
  ['common', 'rare'],
  ['modern', 'ancient'],
  ['arrive', 'depart'],
  // Batch 20 (A2–B1)
  ['build', 'destroy'],
  ['lock', 'unlock'],
  ['adult', 'child'],
  ['beginning', 'end'],
  ['usual', 'unusual'],
  // Batch 21 (B1)
  ['agree', 'disagree'],
  ['accept', 'refuse'],
  ['appear', 'disappear'],
  ['succeed', 'fail'],
  ['borrow', 'lend'],
  // Batch 22 (B1)
  ['positive', 'negative'],
  ['useful', 'useless'],
  ['careful', 'careless'],
  ['proud', 'ashamed'],
  ['trust', 'doubt'],
  // Batch 23 (B1)
  ['comfortable', 'uncomfortable'],
  ['fair', 'unfair'],
  ['necessary', 'unnecessary'],
  ['confident', 'shy'],
  ['protect', 'harm'],
  // Batch 24 (B1)
  ['increase', 'decrease'],
  ['freeze', 'melt'],
  ['notice', 'ignore'],
  ['friend', 'enemy'],
  ['winner', 'loser'],
  // Batch 25 (B1)
  ['hire', 'fire'],
  ['attack', 'defend'],
  ['include', 'exclude'],
  ['peace', 'war'],
  ['guest', 'host'],
  // Batch 26 (B1)
  ['rise', 'fall'],
  ['enjoy', 'suffer'],
  ['victory', 'defeat'],
  ['truth', 'lie'],
  ['visible', 'invisible'],
  // Batch 27 (B1)
  ['birth', 'death'],
  ['pleasure', 'pain'],
  ['question', 'answer'],
  ['strength', 'weakness'],
  ['possible', 'impossible'],
  // Batch 28 (B1)
  ['formal', 'informal'],
  ['guilty', 'innocent'],
  ['patient', 'impatient'],
  ['heal', 'hurt'],
  ['problem', 'solution'],
  // Batch 29 (B1–B2)
  ['success', 'failure'],
  ['reward', 'punishment'],
  ['advantage', 'disadvantage'],
  ['cause', 'effect'],
  ['local', 'global'],
  // Batch 30 (B1–B2)
  ['legal', 'illegal'],
  ['honest', 'dishonest'],
  ['active', 'passive'],
  ['physical', 'mental'],
  ['fact', 'fiction'],
];

export const PAIR_COLLECTIONS = {
  [TRICKY_SOUNDS_ID]: TRICKY_SOUNDS_PAIRS,
  [CONFUSING_WORDS_ID]: CONFUSING_WORDS_PAIRS,
  [ANTONYMS_ID]: ANTONYMS_PAIRS,
};

export function isAntonymsCollection(collectionId) {
  return collectionId === ANTONYMS_ID;
}

export const ANTONYMS_DONE_PAIRS_KEY = 'myduo_antonyms_done_pairs_v1';

export function getCompletedAntonymPairs() {
  try {
    if (typeof localStorage === 'undefined') return new Set();
    const raw = localStorage.getItem(ANTONYMS_DONE_PAIRS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch (_) {
    return new Set();
  }
}

export function markAntonymPairsCompleted(pairKeys = []) {
  const doneSet = getCompletedAntonymPairs();
  for (const key of pairKeys) {
    if (key) doneSet.add(String(key));
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ANTONYMS_DONE_PAIRS_KEY, JSON.stringify([...doneSet]));
    }
  } catch (_) {}
  return doneSet;
}

export function isAntonymsCollectionCompleted() {
  const doneSet = getCompletedAntonymPairs();
  return ANTONYMS_PAIRS.length > 0 && ANTONYMS_PAIRS.every(([a, b]) => doneSet.has(`${a}::${b}`));
}

export const ANTONYMS_PAIRS_TITLE_I18N = {
  ru: 'Найдите антонимы',
  uk: 'Знайдіть антоніми',
  en: 'Match antonyms',
  de: 'Finde die Antonyme',
  es: 'Encuentra los antónimos',
  'es-mx': 'Encuentra los antónimos',
  fr: 'Trouvez les antonymes',
  pl: 'Znajdź antonimy',
  tr: 'Zıt anlamlıları eşleştir',
  it: 'Trova i contrari',
  ro: 'Găsește antonimele',
  bg: 'Намерете антонимите',
  hu: 'Keresd meg az ellentéteket',
  el: 'Βρείτε τα αντώνυμα',
  da: 'Find antonymerne',
  lv: 'Atrodi antonīmus',
  lt: 'Raskite antonimus',
  pt: 'Encontre os antônimos',
  'pt-br': 'Encontre os antônimos',
  sk: 'Nájdite antonymá',
  sl: 'Poišči protipomenke',
  fi: 'Etsi vastakohdat',
  hr: 'Pronađi antonime',
  cs: 'Najděte antonyma',
  sv: 'Hitta antonymerna',
  et: 'Leia antonüümid',
  hi: 'विलोम शब्द मिलाएँ',
  bn: 'বিপরীত শব্দ মেলাও',
  ar: 'طابق المتضادات',
  fa: 'متضادها را پیدا کنید',
  ur: 'متضاد الفاظ ملائیں',
  id: 'Cocokkan antonim',
  vi: 'Tìm từ trái nghĩa',
  th: 'จับคู่คำตรงข้าม',
  ko: '반의어 짝짓기',
  ja: '対義語をマッチ',
  zh: '匹配反义词',
  kk: 'Антонимдерді табыңыз',
};

export function getAntonymsFindPairsTitle(lang = 'en') {
  const raw = String(lang || 'en').toLowerCase().trim();
  return ANTONYMS_PAIRS_TITLE_I18N[raw] || ANTONYMS_PAIRS_TITLE_I18N[raw.split(/[-_]/)[0]] || ANTONYMS_PAIRS_TITLE_I18N.en;
}

export function isPairCollection(collectionId) {
  return Object.prototype.hasOwnProperty.call(PAIR_COLLECTIONS, collectionId);
}

export function getPairWordKeys(collectionId) {
  const pairs = PAIR_COLLECTIONS[collectionId] || [];
  const keys = [];
  pairs.forEach(([a, b]) => {
    keys.push(a, b);
  });
  return keys;
}

// Returns { partner, contrast } for a word of a pair collection, or null.
export function getPairInfo(collectionId, wordText) {
  const pairs = PAIR_COLLECTIONS[collectionId];
  if (!pairs || !wordText) return null;
  const key = String(wordText).toLowerCase().trim();
  for (let i = 0; i < pairs.length; i++) {
    const [a, b, contrast] = pairs[i];
    if (a === key) return { partner: b, contrast: contrast || '', pairIndex: i + 1, pairTotal: pairs.length };
    if (b === key) return { partner: a, contrast: contrast || '', pairIndex: i + 1, pairTotal: pairs.length };
  }
  return null;
}
