import { GAME_CONFIG } from '../config/game.config';
import { WAVES_CONFIG } from '../config/waves.config';
import { EventBus } from '../core/EventBus';
import { GameState } from '../core/GameState';
import { createEnemyInstance } from '../entities/Enemy';
import { EnemyTypeId, MapConfig, WaveDef } from '../types/game.types';
import { EconomySystem } from './EconomySystem';
import { EnemySystem } from './EnemySystem';
import { TowerSystem } from './TowerSystem';

interface SpawnEvent {
  enemyType: EnemyTypeId;
  timeOffset: number;
}

export class WaveSystem {
  private phase: 'prep' | 'spawning' | 'waiting_clear' | 'finished' = 'prep';
  private prepTimer = 3.0; // short initial prep before Wave 1
  private spawnQueue: SpawnEvent[] = [];
  private waveElapsed = 0;
  private spawnCounter = 0;
  private currentWaveDef: WaveDef = WAVES_CONFIG[0];

  reset(): void {
    this.phase = 'prep';
    this.prepTimer = 3.0;
    this.spawnQueue = [];
    this.waveElapsed = 0;
    this.spawnCounter = 0;
    this.currentWaveDef = WAVES_CONFIG[0];
  }

  getPhase(): 'prep' | 'spawning' | 'waiting_clear' | 'finished' {
    return this.phase;
  }

  getPrepSecondsRemaining(): number {
    return Math.max(0, Math.ceil(this.prepTimer));
  }

  getRemainingEnemiesInWave(state: GameState): number {
    return state.enemies.length + this.spawnQueue.length;
  }

  startNextWaveEarly(state: GameState, economy: EconomySystem, bus: EventBus): boolean {
    if (state.status !== 'playing' || this.phase !== 'prep') return false;
    const bonus = state.wave > 1 ? GAME_CONFIG.EARLY_WAVE_BONUS_GOLD : 0;
    if (bonus > 0) {
      economy.addGold(state, bonus);
      state.stats.goldFromWaves += bonus;
    }
    this.beginWave(state.wave, state, bus);
    return true;
  }

  private beginWave(waveNumber: number, state: GameState, bus: EventBus): void {
    const def = WAVES_CONFIG[waveNumber - 1] || WAVES_CONFIG[WAVES_CONFIG.length - 1];
    this.currentWaveDef = def;
    this.spawnQueue = [];
    this.waveElapsed = 0;

    let cursor = 0;
    for (const grp of def.groups) {
      cursor += grp.delayBefore;
      for (let i = 0; i < grp.count; i++) {
        this.spawnQueue.push({ enemyType: grp.enemyType, timeOffset: cursor });
        cursor += grp.interval;
      }
    }
    this.spawnQueue.sort((a, b) => a.timeOffset - b.timeOffset);
    this.phase = 'spawning';
    bus.emit('wave:started', { wave: waveNumber, isBossWave: def.isBossWave });
  }

  update(
    dt: number,
    state: GameState,
    map: MapConfig,
    enemySystem: EnemySystem,
    towerSystem: TowerSystem,
    economy: EconomySystem,
    bus: EventBus
  ): void {
    if (state.status !== 'playing') return;

    if (this.phase === 'prep') {
      this.prepTimer -= dt;
      if (this.prepTimer <= 0) {
        this.beginWave(state.wave, state, bus);
      }
    } else if (this.phase === 'spawning') {
      this.waveElapsed += dt;
      const routeCount = enemySystem.getRouteCount();
      while (this.spawnQueue.length > 0 && this.spawnQueue[0].timeOffset <= this.waveElapsed) {
        const next = this.spawnQueue.shift()!;
        const pathIndex = routeCount > 1 ? this.spawnCounter++ % routeCount : 0;
        const startPt = enemySystem.getStartPoint(pathIndex);
        const waveScale = 1 + (state.wave - 1) * 0.045;
        const bossMult = next.enemyType === 'finalboss' ? (map.finalBossMultiplier ?? 1) : 1;
        const enemy = createEnemyInstance(
          next.enemyType,
          startPt.x,
          startPt.y,
          map.difficultyMultiplier * waveScale * bossMult,
          pathIndex
        );
        if (next.enemyType === 'finalboss') {
          enemy.baseArmor = Math.min(0.75, enemy.baseArmor + (map.finalBossArmorBonus ?? 0));
          enemy.radius = Math.round(enemy.radius + (map.difficultyStars - 1) * 1.5);
        }
        state.enemies.push(enemy);
        bus.emit('enemy:spawned', { enemy });
      }
      if (this.spawnQueue.length === 0) {
        this.phase = 'waiting_clear';
      }
    } else if (this.phase === 'waiting_clear') {
      if (state.enemies.length === 0) {
        economy.awardWaveClearGold(state, this.currentWaveDef.clearBonusGold);
        bus.emit('wave:cleared', {
          wave: state.wave,
          bonusGold: this.currentWaveDef.clearBonusGold,
        });

        if (state.wave >= state.totalWaves) {
          this.phase = 'finished';
          state.status = 'victory';
          bus.emit('game:victory', {});
        } else {
          state.wave += 1;
          this.phase = 'prep';
          this.prepTimer = GAME_CONFIG.WAVE_PREP_SECONDS;
        }
      }
    }

    // Evaluate Gold Urgency indicator:
    // Pulsates/blinks when any enemy reached >= 50% of path OR passed the furthest-forward tower.
    this.updateGoldUrgency(state, towerSystem, bus);
  }

  updateGoldUrgency(state: GameState, towerSystem: TowerSystem, bus: EventBus): void {
    let maxEnemyProg = 0;
    for (const e of state.enemies) {
      if (e.hp > 0 && e.progress > maxEnemyProg) {
        maxEnemyProg = e.progress;
      }
    }
    const furthestTowerProg = towerSystem.getFurthestTowerProgress(state);
    const urgent =
      state.enemies.length > 0 &&
      (maxEnemyProg >= GAME_CONFIG.GOLD_URGENCY_PATH_THRESHOLD ||
        (furthestTowerProg > 0 && maxEnemyProg > furthestTowerProg) ||
        (state.towers.length === 0 && maxEnemyProg >= GAME_CONFIG.GOLD_URGENCY_NO_TOWER_THRESHOLD));

    if (urgent !== state.goldUrgent) {
      state.goldUrgent = urgent;
      bus.emit('hud:goldUrgencyChanged', { urgent });
    }
  }
}
