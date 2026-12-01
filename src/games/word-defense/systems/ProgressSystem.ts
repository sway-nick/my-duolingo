import { GAME_CONFIG } from '../config/game.config';
import { META_UPGRADES_CONFIG, getMetaUpgradeCost } from '../config/economy.config';
import { getMapConfig } from '../config/maps.config';
import { GameState } from '../core/GameState';
import { GameSaveData, MatchStats, MetaUpgradeDef } from '../types/game.types';
import { EconomySystem } from './EconomySystem';
import { SaveService } from '../services/SaveService';

export class ProgressSystem {
  private readonly saveService: SaveService;
  private data: GameSaveData;

  constructor(saveService: SaveService) {
    this.saveService = saveService;
    this.data = this.saveService.loadLocal();
  }

  getData(): GameSaveData {
    return this.data;
  }

  async hydrateCloud(): Promise<GameSaveData> {
    this.data = await this.saveService.syncFromCloud();
    return this.data;
  }

  getUpgradeLevel(id: MetaUpgradeDef['id']): number {
    return this.data.upgrades[id] || 0;
  }

  getStartingGoldBonus(): number {
    const def = META_UPGRADES_CONFIG.find((u) => u.id === 'start_gold')!;
    return this.getUpgradeLevel('start_gold') * def.bonusPerLevel;
  }

  getTowerDamageMultiplier(): number {
    const def = META_UPGRADES_CONFIG.find((u) => u.id === 'tower_damage')!;
    return 1 + this.getUpgradeLevel('tower_damage') * def.bonusPerLevel;
  }

  getWordGoldMultiplier(): number {
    const def = META_UPGRADES_CONFIG.find((u) => u.id === 'word_gold')!;
    return 1 + this.getUpgradeLevel('word_gold') * def.bonusPerLevel;
  }

  getHouseBonusHp(): number {
    const def = META_UPGRADES_CONFIG.find((u) => u.id === 'house_fortify')!;
    return this.getUpgradeLevel('house_fortify') * def.bonusPerLevel;
  }

  getSlowMoExtraReduction(): number {
    const def = META_UPGRADES_CONFIG.find((u) => u.id === 'slowmo_bonus')!;
    return this.getUpgradeLevel('slowmo_bonus') * def.bonusPerLevel;
  }

  buyUpgrade(id: MetaUpgradeDef['id']): boolean {
    const def = META_UPGRADES_CONFIG.find((u) => u.id === id);
    if (!def) return false;
    const current = this.getUpgradeLevel(id);
    if (current >= def.maxLevel) return false;
    const cost = getMetaUpgradeCost(def, current);
    if (this.data.metaCoins < cost) return false;

    this.data.metaCoins -= cost;
    this.data.upgrades[id] = current + 1;
    this.saveService.scheduleCloudSave(this.data);
    return true;
  }

  discoverTower(towerId: string): void {
    if (!this.data.discoveredTowers.includes(towerId)) {
      this.data.discoveredTowers.push(towerId);
    }
  }

  discoverEnemy(enemyId: string): void {
    if (!this.data.discoveredEnemies.includes(enemyId)) {
      this.data.discoveredEnemies.push(enemyId);
    }
  }

  updateSettings(patch: Partial<GameSaveData['settings']>): void {
    this.data.settings = { ...this.data.settings, ...patch };
    this.saveService.saveLocal(this.data);
  }

  finalizeMatch(state: GameState, victory: boolean, economy: EconomySystem): MatchStats {
    const metaCoinsEarned = economy.calculateMetaCoinsReward(state, victory);
    const mapCfg = getMapConfig(state.mapId);
    const xpAwarded = victory ? (mapCfg.victoryXpReward ?? GAME_CONFIG.MAP_VICTORY_XP_REWARD) : 0;
    const starsEarned = victory
      ? state.baseHp >= state.maxBaseHp
        ? 3
        : state.baseHp >= 3
        ? 2
        : 1
      : 0;

    const rec = this.data.mapRecords[state.mapId] || { bestWave: 0, stars: 0, victories: 0 };
    const isNewRecord = state.wave > rec.bestWave;

    rec.bestWave = Math.max(rec.bestWave, state.wave);
    rec.stars = Math.max(rec.stars, starsEarned);
    if (victory) rec.victories += 1;
    this.data.mapRecords[state.mapId] = rec;

    this.data.metaCoins += metaCoinsEarned;
    this.data.totalGoldEarned +=
      state.stats.goldFromWords + state.stats.goldFromEnemies + state.stats.goldFromWaves;
    this.data.totalWordsTranslated += state.stats.wordsCorrect;
    this.data.bestStreak = Math.max(this.data.bestStreak, state.stats.bestStreak);

    this.saveService.scheduleCloudSave(this.data);

    return {
      waveReached: state.wave,
      totalWaves: state.totalWaves,
      enemiesKilled: state.stats.enemiesKilled,
      bossesKilled: state.stats.bossesKilled,
      wordsCorrect: state.stats.wordsCorrect,
      uniqueWordsUsed: state.stats.usedWordIds.size,
      favoriteWordsUsed: state.stats.favoriteWordIds.size,
      bestStreak: state.stats.bestStreak,
      goldFromWords: state.stats.goldFromWords,
      goldFromEnemies: state.stats.goldFromEnemies,
      goldFromWaves: state.stats.goldFromWaves,
      metaCoinsEarned,
      xpAwarded,
      starsEarned,
      isNewRecord,
      victory,
      mapId: state.mapId,
    };
  }
}
