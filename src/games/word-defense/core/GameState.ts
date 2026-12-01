import { GAME_CONFIG } from '../config/game.config';
import { ECONOMY_CONFIG } from '../config/economy.config';
import {
  EnemyInstance,
  GameStatus,
  MapId,
  ProjectileInstance,
  TowerInstance,
} from '../types/game.types';

export interface MatchStatsAccumulator {
  enemiesKilled: number;
  bossesKilled: number;
  wordsCorrect: number;
  usedWordIds: Set<string>;
  favoriteWordIds: Set<string>;
  bestStreak: number;
  goldFromWords: number;
  goldFromEnemies: number;
  goldFromWaves: number;
}

export class GameState {
  mapId: MapId = 'meadow';
  status: GameStatus = 'menu';
  gold: number = ECONOMY_CONFIG.STARTING_GOLD;
  baseHp: number = GAME_CONFIG.BASE_MAX_HP;
  maxBaseHp: number = GAME_CONFIG.BASE_MAX_HP;
  wave = 1;
  totalWaves: number = GAME_CONFIG.TOTAL_WAVES;
  score = 0;
  streak = 0;
  speedMultiplier: 1 | 2 = 1;
  isWordModalOpen = false;
  slowMoMultiplier: number = GAME_CONFIG.WORD_MODAL_TIME_SCALE;
  goldUrgent = false;

  selectedSlotId: string | null = null;
  selectedTowerUid: string | null = null;

  enemies: EnemyInstance[] = [];
  towers: TowerInstance[] = [];
  projectiles: ProjectileInstance[] = [];

  stats: MatchStatsAccumulator = {
    enemiesKilled: 0,
    bossesKilled: 0,
    wordsCorrect: 0,
    usedWordIds: new Set<string>(),
    favoriteWordIds: new Set<string>(),
    bestStreak: 0,
    goldFromWords: 0,
    goldFromEnemies: 0,
    goldFromWaves: 0,
  };

  reset(mapId: MapId, bonusGold = 0, bonusHp = 0, slowMoBonus = 0): void {
    this.mapId = mapId;
    this.status = 'playing';
    this.gold = Math.max(0, ECONOMY_CONFIG.STARTING_GOLD + Math.max(0, bonusGold));
    this.maxBaseHp = GAME_CONFIG.BASE_MAX_HP + Math.max(0, bonusHp);
    this.baseHp = this.maxBaseHp;
    this.wave = 1;
    this.totalWaves = GAME_CONFIG.TOTAL_WAVES;
    this.score = 0;
    this.streak = 0;
    this.speedMultiplier = 1;
    this.isWordModalOpen = false;
    this.slowMoMultiplier = Math.max(0.18, GAME_CONFIG.WORD_MODAL_TIME_SCALE - Math.max(0, slowMoBonus));
    this.goldUrgent = false;
    this.selectedSlotId = null;
    this.selectedTowerUid = null;
    this.enemies = [];
    this.towers = [];
    this.projectiles = [];
    this.stats = {
      enemiesKilled: 0,
      bossesKilled: 0,
      wordsCorrect: 0,
      usedWordIds: new Set<string>(),
      favoriteWordIds: new Set<string>(),
      bestStreak: 0,
      goldFromWords: 0,
      goldFromEnemies: 0,
      goldFromWaves: 0,
    };
  }
}
