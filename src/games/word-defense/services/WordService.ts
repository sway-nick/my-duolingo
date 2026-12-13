import { HostBridge, WordRecord, WordSourceTier, WordTier } from '../types/game.types';

export interface IndexedGameWord {
  id: string;
  english: string;
  englishLower: string;
  prompt: string;
  transcription: string;
  length: number;
  tier: WordTier;
  sourceTier: WordSourceTier;
  isFavorite: boolean;
  category: string;
}

const VALID_SINGLE_WORD_RE = /^[a-zA-Z]{2,18}$/;

const ALLOWED_REGULAR_CATEGORIES = new Set(['elementary', 'intermediate', 'advanced']);

const EXCLUDED_NUMERAL_WORDS = new Set([
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
  'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred', 'thousand', 'million', 'billion', 'trillion',
  'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth',
  'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth',
  'thirtieth', 'fortieth', 'fiftieth', 'sixtieth', 'seventieth', 'eightieth', 'ninetieth',
  'hundredth', 'thousandth', 'millionth', 'billionth',
]);

const EXCLUDED_PREPOSITION_WORDS = new Set([
  'about', 'above', 'across', 'after', 'against', 'along', 'amid', 'amidst', 'among', 'amongst',
  'around', 'as', 'at', 'before', 'behind', 'below', 'beneath', 'beside', 'besides', 'between',
  'beyond', 'but', 'by', 'concerning', 'considering', 'despite', 'down', 'during', 'except', 'for',
  'from', 'in', 'inside', 'into', 'like', 'minus', 'near', 'of', 'off', 'on', 'onto', 'opposite',
  'out', 'outside', 'over', 'past', 'per', 'plus', 'regarding', 'since', 'than', 'through',
  'throughout', 'till', 'to', 'toward', 'towards', 'under', 'underneath', 'unlike', 'until', 'unto',
  'up', 'upon', 'versus', 'via', 'with', 'within', 'without',
]);

const EXCLUDED_SPOKEN_ENGLISH_WORDS = new Set([
  'gonna', 'wanna', 'gotta', 'hafta', 'dunno', 'gimme', 'lemme', 'kinda', 'sorta', 'outta', 'tryna',
  'prolly', 'coulda', 'shoulda', 'woulda', 'musta', 'mighta', 'oughta', 'betcha', 'gotcha', 'whatcha',
  'whaddaya', 'didja', 'dontcha', 'wontcha', 'wouldja', 'needta', 'sposta', 'usta', 'hasta', 'frunna',
  'finna', 'boutta', 'buncha', 'coupla', 'cuppa', 'typa', 'innit', 'tho', 'lowkey', 'yeah', 'yep',
  'yup', 'nope', 'nah', 'okay', 'ok', 'abt', 'asap', 'bc', 'brb', 'btw', 'dm', 'eod', 'eta', 'fomo',
  'fr', 'fyi', 'gm', 'gn', 'icymi', 'idk', 'iirc', 'ikr', 'ily', 'imo', 'imho', 'jk', 'lmk', 'ngl',
  'np', 'nvm', 'omw', 'ooo', 'rn', 'smh', 'tbf', 'tbh', 'tmi', 'tmrw', 'ttyl', 'wth', 'yw',
]);

const BASIC_FALLBACK_WORDS = new Set([
  'cat', 'dog', 'sun', 'red', 'blue', 'green', 'black', 'white', 'big', 'small', 'good', 'bad',
  'hot', 'cold', 'day', 'night', 'woman', 'boy', 'girl', 'book', 'pen', 'car', 'bus', 'home',
  'house', 'room', 'door', 'bed', 'table', 'chair', 'water', 'milk', 'tea', 'food', 'bread',
  'apple', 'egg', 'fish', 'meat', 'cake', 'hand', 'head', 'eye', 'ear', 'nose', 'face', 'hair',
  'tree', 'sky', 'star', 'moon', 'rain', 'snow', 'wind', 'fire', 'time', 'year', 'week', 'work',
  'play', 'read', 'run', 'jump', 'walk', 'drink', 'sleep', 'love', 'help', 'open',
  'close', 'stop', 'city', 'road', 'park', 'shop', 'school', 'friend', 'family', 'mother',
  'father', 'sister', 'brother', 'happy', 'sad', 'fast', 'slow', 'new', 'old', 'warm', 'cool',
  'bird', 'bear', 'wolf', 'lion', 'duck', 'frog', 'soup', 'salt', 'sugar', 'music', 'movie',
  'phone', 'clock', 'watch', 'shirt', 'shoes', 'hat', 'bag', 'cup', 'box', 'key', 'map', 'ship',
  'boat', 'train', 'plane', 'river', 'lake', 'hill', 'rock', 'sand', 'gold', 'king', 'queen',
  'hero', 'magic', 'sword', 'arrow', 'tower', 'wall', 'gate', 'flag', 'tent', 'lamp', 'wood',
  'stone', 'garden', 'flower', 'grass', 'orange', 'banana', 'summer', 'winter', 'spring',
  'autumn', 'coffee', 'butter', 'cheese', 'window', 'bridge', 'forest', 'island', 'silver',
  'animal', 'planet',
]);

export function classifyWordLength(len: number): WordTier {
  if (len <= 5) return 'short';
  if (len <= 8) return 'medium';
  return 'long';
}

export class WordService {
  private readonly host: HostBridge;

  constructor(host: HostBridge) {
    this.host = host;
  }

  getUserId(): string {
    return String(this.host.getEffectiveUserId?.() || 'guest');
  }

  buildAvailablePool(): {
    items: IndexedGameWord[];
    learnedCount: number;
    isUsingFallback: boolean;
  } {
    const rawWords = this.host.getWords() || [];
    const favoritesSet = new Set((this.host.getFavorites() || []).map(String));
    const progressMap = this.host.getUserProgress() || {};
    const lang = this.host.getInterfaceLanguage() || 'en';

    const favMastered: IndexedGameWord[] = [];
    const mastered: IndexedGameWord[] = [];
    const basicElementaryFallback: IndexedGameWord[] = [];
    const extraElementaryFallback: IndexedGameWord[] = [];
    const seenEnglish = new Set<string>();

    for (const w of rawWords) {
      if (!w || typeof w.word !== 'string') continue;
      if (this.host.isExcludedFromConveyor?.(w)) continue;

      const catLower = String(w.category || '').toLowerCase().trim();
      if (!ALLOWED_REGULAR_CATEGORIES.has(catLower)) continue;

      const english = w.word.trim();
      if (!VALID_SINGLE_WORD_RE.test(english)) continue;

      const englishLower = english.toLowerCase();
      if (EXCLUDED_NUMERAL_WORDS.has(englishLower)) continue;
      if (EXCLUDED_PREPOSITION_WORDS.has(englishLower)) continue;
      if (EXCLUDED_SPOKEN_ENGLISH_WORDS.has(englishLower)) continue;
      if (seenEnglish.has(englishLower)) continue;

      const prompt = (this.host.getWordTranslation(w, lang) || w.translation || '').trim();
      if (!prompt || prompt.includes('\ufffd')) continue;
      if (prompt.toLowerCase() === englishLower) continue;

      seenEnglish.add(englishLower);

      const idStr = String(w.id ?? englishLower);
      const prog = progressMap[idStr] ?? progressMap[w.id] ?? progressMap[englishLower];
      const isFav = favoritesSet.has(idStr) || favoritesSet.has(englishLower);
      const isMastered = Boolean(prog && this.host.isWordMastered(prog));

      const baseItem: Omit<IndexedGameWord, 'sourceTier'> = {
        id: idStr,
        english,
        englishLower,
        prompt,
        transcription: String(w.transcription || '').trim(),
        length: english.length,
        tier: classifyWordLength(english.length),
        isFavorite: isFav,
        category: String(w.category || ''),
      };

      if (isFav && isMastered) {
        favMastered.push({ ...baseItem, sourceTier: 'favorite_mastered' });
      } else if (isMastered) {
        mastered.push({ ...baseItem, sourceTier: 'mastered' });
      } else if (catLower === 'elementary') {
        if (BASIC_FALLBACK_WORDS.has(englishLower)) {
          basicElementaryFallback.push({ ...baseItem, sourceTier: 'elementary_fallback' });
        } else {
          extraElementaryFallback.push({ ...baseItem, sourceTier: 'elementary_fallback' });
        }
      }
    }

    const learnedItems = [...favMastered, ...mastered];
    const learnedCount = learnedItems.length;

    if (learnedCount >= 10) {
      return {
        items: learnedItems,
        learnedCount,
        isUsingFallback: false,
      };
    }

    // Soft fallback for beginners with < 10 mastered words:
    // prioritize curated everyday <=7-letter Elementary words.
    const fallbackPool = basicElementaryFallback.slice(0, 120);
    if (fallbackPool.length < 120 && extraElementaryFallback.length > 0) {
      const shortestExtra = [...extraElementaryFallback].sort((a, b) => a.length - b.length);
      fallbackPool.push(...shortestExtra.slice(0, 120 - fallbackPool.length));
    }
    return {
      items: [...learnedItems, ...fallbackPool],
      learnedCount,
      isUsingFallback: true,
    };
  }
}
