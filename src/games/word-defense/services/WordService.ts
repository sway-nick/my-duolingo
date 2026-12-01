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
    const learning: IndexedGameWord[] = [];
    const elementaryFallback: IndexedGameWord[] = [];
    const seenEnglish = new Set<string>();

    for (const w of rawWords) {
      if (!w || typeof w.word !== 'string') continue;
      if (this.host.isExcludedFromConveyor?.(w)) continue;

      const english = w.word.trim();
      if (!VALID_SINGLE_WORD_RE.test(english)) continue;

      const englishLower = english.toLowerCase();
      if (seenEnglish.has(englishLower)) continue;

      const prompt = (this.host.getWordTranslation(w, lang) || w.translation || '').trim();
      if (!prompt || prompt.includes('\ufffd')) continue;
      if (prompt.toLowerCase() === englishLower) continue;

      seenEnglish.add(englishLower);

      const idStr = String(w.id ?? englishLower);
      const prog = progressMap[idStr] ?? progressMap[w.id] ?? progressMap[englishLower];
      const isFav = favoritesSet.has(idStr) || favoritesSet.has(englishLower);
      const isMastered = Boolean(prog && this.host.isWordMastered(prog));
      const isLearning = Boolean(prog && !isMastered && this.host.isWordLearning(prog));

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
      } else if (isLearning) {
        learning.push({ ...baseItem, sourceTier: 'learning' });
      } else if (String(w.category || '').toLowerCase().includes('elementary')) {
        elementaryFallback.push({ ...baseItem, sourceTier: 'elementary_fallback' });
      }
    }

    const learnedItems = [...favMastered, ...mastered, ...learning];
    const learnedCount = learnedItems.length;

    if (learnedCount >= 10) {
      return {
        items: learnedItems,
        learnedCount,
        isUsingFallback: false,
      };
    }

    // Soft fallback for beginners with < 10 learned/mastered words:
    // keep any learned/favorite words first and top up with Elementary words.
    const combined = [...learnedItems, ...elementaryFallback.slice(0, 120)];
    return {
      items: combined,
      learnedCount,
      isUsingFallback: true,
    };
  }
}
