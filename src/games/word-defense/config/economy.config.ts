import { MetaUpgradeDef } from '../types/game.types';

export const ECONOMY_CONFIG = {
  STARTING_GOLD: 110,
  BASE_WORD_GOLD: 12,
  GOLD_PER_CHAR: 6,
  LONG_WORD_BONUS_7: 12,
  LONG_WORD_BONUS_10: 15,
  STREAK_THRESHOLDS: [
    { streak: 10, bonusRate: 0.3 },
    { streak: 5, bonusRate: 0.2 },
    { streak: 3, bonusRate: 0.1 },
  ],
  MINIBOSS_BONUS_GOLD: 28,
  FINALBOSS_BONUS_GOLD: 75,
  META_COINS_PER_WAVE: 4,
  META_COINS_VICTORY_BONUS: 30,
  META_COINS_PER_WORD: 1,
} as const;

export const META_UPGRADES_CONFIG: MetaUpgradeDef[] = [
  {
    id: 'start_gold',
    maxLevel: 5,
    baseCost: 25,
    costStep: 20,
    bonusPerLevel: 20, // +20 starting gold per level
    icon: '🪙',
  },
  {
    id: 'tower_damage',
    maxLevel: 5,
    baseCost: 35,
    costStep: 25,
    bonusPerLevel: 0.06, // +6% tower damage per level
    icon: '⚔️',
  },
  {
    id: 'word_gold',
    maxLevel: 5,
    baseCost: 30,
    costStep: 25,
    bonusPerLevel: 0.08, // +8% word gold reward per level
    icon: '📖',
  },
  {
    id: 'house_fortify',
    maxLevel: 3,
    baseCost: 45,
    costStep: 40,
    bonusPerLevel: 1, // +1 bonus House HP per level
    icon: '🏰',
  },
  {
    id: 'slowmo_bonus',
    maxLevel: 3,
    baseCost: 35,
    costStep: 30,
    bonusPerLevel: 0.04, // slows enemies slightly extra during word modal (1/3 -> ~1/4)
    icon: '⏳',
  },
];

export function computeWordBaseGold(englishWord: string): number {
  const len = Math.max(1, englishWord.trim().length);
  return Math.round(
    ECONOMY_CONFIG.BASE_WORD_GOLD +
      len * ECONOMY_CONFIG.GOLD_PER_CHAR +
      (len >= 7 ? ECONOMY_CONFIG.LONG_WORD_BONUS_7 : 0) +
      (len >= 10 ? ECONOMY_CONFIG.LONG_WORD_BONUS_10 : 0)
  );
}

export function getStreakBonusRate(streak: number): number {
  for (const tier of ECONOMY_CONFIG.STREAK_THRESHOLDS) {
    if (streak >= tier.streak) return tier.bonusRate;
  }
  return 0;
}

export function getMetaUpgradeCost(def: MetaUpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}
