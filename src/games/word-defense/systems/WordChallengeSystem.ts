import { GameState } from '../core/GameState';
import { WordCardOption, WordChallengeBatch, WordTier } from '../types/game.types';
import { EconomySystem } from './EconomySystem';
import { IndexedGameWord, WordService } from '../services/WordService';

let _challengeTokenSeq = 1;

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class WordChallengeSystem {
  private readonly wordService: WordService;
  private recentWordIds = new Set<string>();

  constructor(wordService: WordService) {
    this.wordService = wordService;
  }

  resetMatch(): void {
    this.recentWordIds.clear();
  }

  generateThreeOptions(state: GameState, economy: EconomySystem): WordChallengeBatch {
    const poolResult = this.wordService.buildAvailablePool();
    let candidates = poolResult.items.filter((item) => !this.recentWordIds.has(item.id));

    if (candidates.length < 3) {
      this.recentWordIds.clear();
      candidates = [...poolResult.items];
    }

    const pickFromTier = (tier: WordTier, excludeIds: Set<string>): IndexedGameWord | null => {
      const tierMatches = candidates.filter((c) => c.tier === tier && !excludeIds.has(c.id));
      if (tierMatches.length === 0) return null;

      // Strictly preserve priority order: favorite_mastered > mastered > learning > fallback
      const priorityGroups: IndexedGameWord[][] = [
        tierMatches.filter((c) => c.sourceTier === 'favorite_mastered'),
        tierMatches.filter((c) => c.sourceTier === 'mastered'),
        tierMatches.filter((c) => c.sourceTier === 'learning'),
        tierMatches.filter((c) => c.sourceTier === 'elementary_fallback'),
      ];
      for (const grp of priorityGroups) {
        if (grp.length > 0) {
          shuffleInPlace(grp);
          return grp[0];
        }
      }
      return null;
    };

    const picked: IndexedGameWord[] = [];
    const pickedIds = new Set<string>();

    for (const desiredTier of ['short', 'medium', 'long'] as WordTier[]) {
      const item = pickFromTier(desiredTier, pickedIds);
      if (item) {
        picked.push(item);
        pickedIds.add(item.id);
      }
    }

    // Fill any missing slots if a length tier had no words left
    if (picked.length < 3) {
      const remaining = candidates.filter((c) => !pickedIds.has(c.id));
      const favFirst = [
        ...shuffleInPlace(remaining.filter((c) => c.sourceTier === 'favorite_mastered')),
        ...shuffleInPlace(remaining.filter((c) => c.sourceTier === 'mastered')),
        ...shuffleInPlace(remaining.filter((c) => c.sourceTier === 'learning')),
        ...shuffleInPlace(remaining.filter((c) => c.sourceTier === 'elementary_fallback')),
      ];
      for (const item of favFirst) {
        if (picked.length >= 3) break;
        picked.push(item);
        pickedIds.add(item.id);
      }
    }

    // Sort ascending by length so Short -> Medium -> Long (higher gold reward)
    picked.sort((a, b) => a.length - b.length);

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
