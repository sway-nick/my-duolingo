import { GAME_CONFIG } from '../config/game.config';
import { getMapConfig } from '../config/maps.config';
import { EventBus } from './EventBus';
import { GameLoop } from './GameLoop';
import { GameState } from './GameState';
import { CombatSystem } from '../systems/CombatSystem';
import { EconomySystem } from '../systems/EconomySystem';
import { EnemySystem } from '../systems/EnemySystem';
import { ProgressSystem } from '../systems/ProgressSystem';
import { TowerSystem } from '../systems/TowerSystem';
import { WaveSystem } from '../systems/WaveSystem';
import { WordChallengeSystem } from '../systems/WordChallengeSystem';
import { BaseTowerId, MapConfig, MapId, MasterTowerId, WordCardOption } from '../types/game.types';

export class GameEngine {
  readonly bus = new EventBus();
  readonly state = new GameState();
  readonly enemySystem = new EnemySystem();
  readonly towerSystem = new TowerSystem();
  readonly combatSystem = new CombatSystem();
  readonly waveSystem = new WaveSystem();
  readonly economySystem = new EconomySystem();

  private readonly wordChallengeSystem: WordChallengeSystem;
  private readonly progressSystem: ProgressSystem;
  private mapConfig: MapConfig = getMapConfig('meadow');
  private loop: GameLoop | null = null;
  private onRenderFrame?: (alpha: number, dt: number) => void;

  constructor(wordChallengeSystem: WordChallengeSystem, progressSystem: ProgressSystem) {
    this.wordChallengeSystem = wordChallengeSystem;
    this.progressSystem = progressSystem;
  }

  setRenderCallback(cb: (alpha: number, dt: number) => void): void {
    this.onRenderFrame = cb;
  }

  getMapConfig(): MapConfig {
    return this.mapConfig;
  }

  startMatch(mapId: MapId): void {
    this.stopLoop();
    this.mapConfig = getMapConfig(mapId);

    this.state.reset(
      mapId,
      this.progressSystem.getStartingGoldBonus(),
      this.progressSystem.getHouseBonusHp(),
      this.progressSystem.getSlowMoExtraReduction()
    );

    this.enemySystem.setMapPaths(
      this.mapConfig.paths?.length ? this.mapConfig.paths : [this.mapConfig.waypoints],
      GAME_CONFIG.VIRTUAL_WIDTH,
      GAME_CONFIG.VIRTUAL_HEIGHT
    );
    this.combatSystem.reset();
    this.combatSystem.setTowerDamageMultiplier(this.progressSystem.getTowerDamageMultiplier());
    this.economySystem.resetMatchTracking();
    this.economySystem.setWordGoldMultiplier(this.progressSystem.getWordGoldMultiplier());
    this.waveSystem.reset();
    this.wordChallengeSystem.resetMatch();

    this.bus.emit('match:started', { mapId });

    this.loop = new GameLoop(
      (dt) => this.stepSimulation(dt),
      (alpha, dt) => this.onRenderFrame?.(alpha, dt),
      () => {
        if (this.state.status !== 'playing') return 0;
        if (this.state.isWordModalOpen) return this.state.slowMoMultiplier; // 1/3 slow-mo!
        return this.state.speedMultiplier;
      },
      () => {
        if (this.state.status === 'playing') {
          this.state.status = 'paused';
          this.bus.emit('game:paused', {});
        }
      }
    );
    this.loop.start();
  }

  stepSimulation(dt: number): void {
    if (this.state.status !== 'playing') return;

    this.waveSystem.update(
      dt,
      this.state,
      this.mapConfig,
      this.enemySystem,
      this.towerSystem,
      this.economySystem,
      this.bus
    );

    this.enemySystem.update(dt, this.state, this.bus, (killedEnemy) => {
      this.combatSystem.handleEnemyKilled(killedEnemy, this.state, this.economySystem, this.bus);
    });

    if (this.state.status !== 'playing') return;

    this.enemySystem.updateBossTowerStrikes(dt, this.state, this.mapConfig, this.towerSystem, this.bus);
    this.towerSystem.updateBuffsAndTargets(dt, this.state);
    this.combatSystem.update(dt, this.state, this.economySystem, this.bus);
  }

  pause(): void {
    if (this.state.status === 'playing') {
      this.state.status = 'paused';
      this.loop?.pause();
      this.bus.emit('game:paused', {});
    }
  }

  resume(): void {
    if (this.state.status === 'paused') {
      this.state.status = 'playing';
      this.loop?.resume();
      this.bus.emit('game:resumed', {});
    }
  }

  toggleSpeed(): 1 | 2 {
    this.state.speedMultiplier = this.state.speedMultiplier === 1 ? 2 : 1;
    this.bus.emit('hud:speedChanged', { speed: this.state.speedMultiplier });
    return this.state.speedMultiplier;
  }

  setWordModalOpen(open: boolean): void {
    this.state.isWordModalOpen = open;
    this.bus.emit('wordmodal:toggled', { open, timeScale: open ? this.state.slowMoMultiplier : this.state.speedMultiplier });
  }

  generateWordBatch() {
    return this.wordChallengeSystem.generateThreeOptions(this.state, this.economySystem);
  }

  submitWordAnswer(option: WordCardOption, input: string): { correct: boolean; goldAwarded: number; hintFirstLetter: string | null } {
    const res = this.wordChallengeSystem.submitAnswer(this.state, option, input, this.economySystem);
    if (res.correct) {
      this.bus.emit('word:correct', { option, goldAwarded: res.goldAwarded, streak: this.state.streak });
    } else if (String(input || '').trim().length > 0) {
      this.bus.emit('word:wrong', { option });
    }
    return res;
  }

  buildTower(slotId: string, archetype: BaseTowerId) {
    const t = this.towerSystem.buildTower(
      this.state,
      this.mapConfig,
      slotId,
      archetype,
      this.economySystem,
      this.bus
    );
    if (t) this.progressSystem.discoverTower(t.defId);
    return t;
  }

  upgradeTowerL2(towerUid: string): boolean {
    return this.towerSystem.upgradeToLevel2(this.state, towerUid, this.economySystem, this.bus);
  }

  upgradeTowerMastery(towerUid: string, masterId: MasterTowerId): boolean {
    const ok = this.towerSystem.upgradeToMastery(
      this.state,
      towerUid,
      masterId,
      this.economySystem,
      this.bus
    );
    if (ok) this.progressSystem.discoverTower(masterId);
    return ok;
  }

  sellTower(towerUid: string): number {
    return this.towerSystem.sellTower(this.state, towerUid, this.economySystem, this.bus);
  }

  startWaveEarly(): boolean {
    return this.waveSystem.startNextWaveEarly(this.state, this.economySystem, this.bus);
  }

  stopLoop(): void {
    if (this.loop) {
      this.loop.destroy();
      this.loop = null;
    }
  }

  destroy(): void {
    this.stopLoop();
    this.bus.clear();
  }
}
