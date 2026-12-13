import { GameState } from '../core/GameState';
import { WordCardOption, WordChallengeBatch, WordTier } from '../types/game.types';
import { EconomySystem } from './EconomySystem';
import { IndexedGameWord, WordService } from '../services/WordService';

export const RECENT_WORDS_STORAGE_PREFIX = 'myduo_wd_recent_words_';

let _challengeTokenSeq = 1;

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickRandomFromCandidates(
  list: IndexedGameWord[],
  desiredTier: WordTier | null,
  excludeIds: Set<string>,
  preferLearnedOverFallback: boolean
): IndexedGameWord | null {
  const matches = list.filter(
    (c) => !excludeIds.has(c.id) && (desiredTier === null || c.tier === desiredTier)
  );
  if (matches.length === 0) return null;

  if (preferLearnedOverFallback) {
    const learned = matches.filter(
      (c) => c.sourceTier === 'favorite_mastered' || c.sourceTier === 'mastered'
    );
    if (learned.length > 0) {
      shuffleInPlace(learned);
      return learned[0];
    }
    const fallback = matches.filter((c) => c.sourceTier === 'elementary_fallback');
    if (fallback.length > 0) {
      shuffleInPlace(fallback);
      return fallback[0];
    }
  }

  shuffleInPlace(matches);
  return matches[0];
}

export class WordChallengeSystem {
  private readonly wordService: WordService;
  private recentWordIds = new Set<string>();
  private lastBatchWordIds = new Set<string>();
  private loadedUserId: string | null = null;

  constructor(wordService: WordService) {
    this.wordService = wordService;
  }

  resetMatch(): void {
    // Preserve cross-match no-repeat history so consecutive matches do not repeat the same words.
  }

  private ensureLoadedForCurrentUser(): void {
    const userId = this.wordService.getUserId();
    if (this.loadedUserId === userId) return;

    this.loadedUserId = userId;
    this.recentWordIds.clear();
    this.lastBatchWordIds.clear();

    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(`${RECENT_WORDS_STORAGE_PREFIX}${userId}`);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          if (typeof id === 'string' && id) {
            this.recentWordIds.add(id);
          }
        }
      }
    } catch {
      // Ignore storage or JSON parse errors
    }
  }

  private persistRecentWords(validPoolIds: Set<string>): void {
    const pruned = Array.from(this.recentWordIds).filter((id) => validPoolIds.has(id));
    this.recentWordIds = new Set(pruned);

    if (typeof localStorage === 'undefined') return;
    const userId = this.loadedUserId ?? this.wordService.getUserId();
    try {
      localStorage.setItem(`${RECENT_WORDS_STORAGE_PREFIX}${userId}`, JSON.stringify(pruned));
    } catch {
      // Ignore storage quota errors
    }
  }

  generateThreeOptions(state: GameState, economy: EconomySystem): WordChallengeBatch {
    this.ensureLoadedForCurrentUser();

    const poolResult = this.wordService.buildAvailablePool();
    if (poolResult.items.length === 0) {
      return {
        options: [],
        isUsingFallback: poolResult.isUsingFallback,
        learnedCount: poolResult.learnedCount,
      };
    }

    const targetCount = Math.min(3, poolResult.items.length);
    const unseen = poolResult.items.filter((item) => !this.recentWordIds.has(item.id));
    const picked: IndexedGameWord[] = [];
    const pickedIds = new Set<string>();

    if (unseen.length >= 3) {
      for (const desiredTier of ['short', 'medium', 'long'] as WordTier[]) {
        const item = pickRandomFromCandidates(
          unseen,
          desiredTier,
          pickedIds,
          poolResult.isUsingFallback
        );
        if (item) {
          picked.push(item);
          pickedIds.add(item.id);
        }
      }

      while (picked.length < targetCount) {
        const item = pickRandomFromCandidates(
          unseen,
          null,
          pickedIds,
          poolResult.isUsingFallback
        );
        if (!item) break;
        picked.push(item);
        pickedIds.add(item.id);
      }
    } else {
      // Consume all remaining unseen words so none are skipped at the end of a cycle
      for (const item of unseen) {
        if (!pickedIds.has(item.id)) {
          picked.push(item);
          pickedIds.add(item.id);
        }
      }

      this.recentWordIds.clear();

      const refillAll = poolResult.items.filter((c) => !pickedIds.has(c.id));
      const refillPreferred = refillAll.filter((c) => !this.lastBatchWordIds.has(c.id));
      const coveredTiers = new Set<WordTier>(picked.map((p) => p.tier));

      for (const desiredTier of ['short', 'medium', 'long'] as WordTier[]) {
        if (picked.length >= targetCount) break;
        if (coveredTiers.has(desiredTier)) continue;
        const item = pickRandomFromCandidates(
          refillPreferred,
          desiredTier,
          pickedIds,
          poolResult.isUsingFallback
        );
        if (item) {
          picked.push(item);
          pickedIds.add(item.id);
          coveredTiers.add(desiredTier);
        }
      }

      while (picked.length < targetCount) {
        const item = pickRandomFromCandidates(
          refillPreferred,
          null,
          pickedIds,
          poolResult.isUsingFallback
        );
        if (!item) break;
        picked.push(item);
        pickedIds.add(item.id);
      }

      // Only fall back to lastBatchWordIds if the total pool is too small (< 6 words)
      while (picked.length < targetCount) {
        const item = pickRandomFromCandidates(
          refillAll,
          null,
          pickedIds,
          poolResult.isUsingFallback
        );
        if (!item) break;
        picked.push(item);
        pickedIds.add(item.id);
      }
    }

    // Sort ascending by length so Short -> Medium -> Long (higher gold reward)
    picked.sort((a, b) => a.length - b.length);
    this.lastBatchWordIds = new Set(picked.map((item) => item.id));

    const options: WordCardOption[] = picked.map((item) => {
      this.recentWordIds.add(item.id);
      const preview = economy.previewWordReward(item.english, state.streak + 1);
      return {
        token: `wd_tok_${_challengeTokenSeq++}`,
        wordId: item.id,
        english: item.english,
        promptTranslation: item.prompt,
        transcription: item.transcription,
        length: item.length,
        tier: item.tier,
        sourceTier: item.sourceTier,
        isFavorite: item.isFavorite,
        baseGold: preview.baseGold,
        rewardGold: preview.totalGold,
        consumed: false,
        wrongAttempts: 0,
        hintRevealed: false,
      };
    });

    this.persistRecentWords(new Set(poolResult.items.map((x) => x.id)));

    return {
      options,
      isUsingFallback: poolResult.isUsingFallback,
      learnedCount: poolResult.learnedCount,
    };
  }

  submitAnswer(
    state: GameState,
    option: WordCardOption,
    rawInput: string,
    economy: EconomySystem
  ): { correct: boolean; goldAwarded: number; hintFirstLetter: string | null } {
    const normalized = String(rawInput || '')
      .trim()
      .toLowerCase();

    if (!normalized || !option || option.consumed) {
      return {
        correct: false,
        goldAwarded: 0,
        hintFirstLetter: option?.hintRevealed ? option.english.trim().charAt(0).toLowerCase() : null,
      };
    }

    const expected = option.english.trim().toLowerCase();
    if (normalized === expected) {
      const goldAwarded = economy.awardWordGold(state, option);
      return { correct: goldAwarded > 0, goldAwarded, hintFirstLetter: null };
    }

    option.wrongAttempts = (option.wrongAttempts ?? 0) + 1;
    if (option.wrongAttempts >= 2) {
      option.hintRevealed = true;
    }
    economy.recordWordMistake(state);
    return {
      correct: false,
      goldAwarded: 0,
      hintFirstLetter: option.hintRevealed ? expected.charAt(0) : null,
    };
  }
}
