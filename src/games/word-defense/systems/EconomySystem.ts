import {
  ECONOMY_CONFIG,
  computeWordBaseGold,
  getStreakBonusRate,
} from '../config/economy.config';
import { GameState } from '../core/GameState';
import { EnemyInstance, WordCardOption } from '../types/game.types';

export class EconomySystem {
  private wordGoldMultiplier = 1;
  private awardedChallengeTokens = new Set<string>();

  setWordGoldMultiplier(mult: number): void {
    this.wordGoldMultiplier = Math.max(1, mult);
  }

  resetMatchTracking(): void {
    this.awardedChallengeTokens.clear();
  }

  addGold(state: GameState, amount: number): number {
    const safeAmt = Math.max(0, Math.round(amount));
    state.gold = Math.max(0, state.gold + safeAmt);
    return state.gold;
  }

  spendGold(state: GameState, cost: number): boolean {
    const safeCost = Math.max(0, Math.round(cost));
    if (state.gold < safeCost) return false;
    state.gold = Math.max(0, state.gold - safeCost);
    return true;
  }

  previewWordReward(englishWord: string, currentStreak: number): { baseGold: number; totalGold: number } {
    const baseGold = computeWordBaseGold(englishWord);
    const streakBonus = getStreakBonusRate(currentStreak);
    const totalGold = Math.round(baseGold * (1 + streakBonus) * this.wordGoldMultiplier);
    return { baseGold, totalGold };
  }

  awardWordGold(state: GameState, option: WordCardOption): number {
    if (!option || option.consumed || this.awardedChallengeTokens.has(option.token)) {
      return 0;
    }
    option.consumed = true;
    this.awardedChallengeTokens.add(option.token);

    state.streak += 1;
    state.stats.wordsCorrect += 1;
    state.stats.usedWordIds.add(option.wordId);
    if (option.isFavorite) {
      state.stats.favoriteWordIds.add(option.wordId);
    }
    if (state.streak > state.stats.bestStreak) {
      state.stats.bestStreak = state.streak;
    }

    const { totalGold } = this.previewWordReward(option.english, state.streak);
    this.addGold(state, totalGold);
    state.stats.goldFromWords += totalGold;
    state.score += totalGold;
    return totalGold;
  }

  recordWordMistake(state: GameState): void {
    state.streak = 0;
  }

  awardEnemyKillGold(state: GameState, enemy: EnemyInstance): number {
    if (enemy.rewardClaimed) return 0;
    enemy.rewardClaimed = true;
    let reward = enemy.killGold;
    if (enemy.typeId === 'miniboss') reward += ECONOMY_CONFIG.MINIBOSS_BONUS_GOLD;
    if (enemy.typeId === 'finalboss') reward += ECONOMY_CONFIG.FINALBOSS_BONUS_GOLD;
    this.addGold(state, reward);
    state.stats.goldFromEnemies += reward;
    return reward;
  }

  awardWaveClearGold(state: GameState, bonusGold: number): number {
    const safe = Math.max(0, Math.round(bonusGold));
    this.addGold(state, safe);
    state.stats.goldFromWaves += safe;
    return safe;
  }

  calculateMetaCoinsReward(state: GameState, victory: boolean): number {
    const waveCoins = state.wave * ECONOMY_CONFIG.META_COINS_PER_WAVE;
    const wordCoins = state.stats.wordsCorrect * ECONOMY_CONFIG.META_COINS_PER_WORD;
    const victoryBonus = victory ? ECONOMY_CONFIG.META_COINS_VICTORY_BONUS : 0;
    return Math.max(5, waveCoins + wordCoins + victoryBonus);
  }
}
