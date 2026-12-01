import { GameEngine } from '../core/GameEngine';
import { WordDefenseStrings } from '../i18n/wordDefenseI18n';
import { PixiRenderer } from '../rendering/PixiRenderer';
import { MusicService } from '../services/MusicService';
import { SoundService } from '../services/SoundService';
import { ProgressSystem } from '../systems/ProgressSystem';
import { HostBridge, MapId, MatchStats } from '../types/game.types';
import { GameHUD } from '../ui/GameHUD';
import { TowerShop } from '../ui/TowerShop';
import { TowerUpgradePanel } from '../ui/TowerUpgradePanel';
import { WordChallengePanel } from '../ui/WordChallengePanel';
import { showResultOverlay } from './ResultScene';

export interface GameSceneCallbacks {
  onBackToMenu: () => void;
}

export class GameScene {
  readonly el: HTMLElement;
  private readonly host: HostBridge;
  private readonly engine: GameEngine;
  private readonly progress: ProgressSystem;
  private readonly sound: SoundService;
  private readonly music: MusicService;
  private readonly callbacks: GameSceneCallbacks;
  private strings: WordDefenseStrings;

  private canvasWrap: HTMLElement;
  private renderer: PixiRenderer | null = null;
  private hud: GameHUD;
  private towerShop: TowerShop;
  private upgradePanel: TowerUpgradePanel;
  private wordPanel: WordChallengePanel;
  private pauseOverlayEl: HTMLElement | null = null;
  private resultOverlayEl: HTMLElement | null = null;
  private unsubscribers: Array<() => void> = [];
  private hudAccum = 0;

  constructor(
    host: HostBridge,
    engine: GameEngine,
    progress: ProgressSystem,
    sound: SoundService,
    music: MusicService,
    strings: WordDefenseStrings,
    callbacks: GameSceneCallbacks
  ) {
    this.host = host;
    this.engine = engine;
    this.progress = progress;
    this.sound = sound;
    this.music = music;
    this.strings = strings;
    this.callbacks = callbacks;

    this.el = document.createElement('div');
    this.el.className = 'wd-battle';

    this.hud = new GameHUD(strings, {
      onTogglePause: () => this.togglePause(),
      onToggleSpeed: () => {
        this.engine.toggleSpeed();
        this.refreshHud();
      },
      onStartWaveEarly: () => {
        if (this.engine.startWaveEarly()) {
          this.sound.play('coin_collect');
          this.refreshHud();
        }
      },
      onOpenGoldModal: () => {
        this.closeBuildAndUpgradeTrays();
        this.music.setDucked(true);
        this.wordPanel.open();
        this.refreshHud();
      },
      onToggleSound: () => this.toggleSound(),
    });

    this.towerShop = new TowerShop(
      strings,
      (archetype) => {
        const slotId = this.engine.state.selectedSlotId;
        if (!slotId) return;
        const built = this.engine.buildTower(slotId, archetype);
        if (built) {
          this.sound.play('tower_build');
          this.towerShop.hide();
          this.upgradePanel.show(
            built,
            this.engine.state.gold,
            this.engine.towerSystem.getSellValue(built)
          );
          this.refreshHud();
        }
      },
      () => {
        this.engine.state.selectedSlotId = null;
        this.towerShop.hide();
      }
    );

    this.upgradePanel = new TowerUpgradePanel(strings, {
      onUpgradeL2: (uid) => {
        if (this.engine.upgradeTowerL2(uid)) {
          this.sound.play('tower_upgrade');
          const t = this.engine.state.towers.find((x) => x.uid === uid);
          if (t) {
            this.upgradePanel.show(
              t,
              this.engine.state.gold,
              this.engine.towerSystem.getSellValue(t)
            );
          }
          this.refreshHud();
        }
      },
      onUpgradeMastery: (uid, masterId) => {
        if (this.engine.upgradeTowerMastery(uid, masterId)) {
          this.sound.play('tower_upgrade');
          const t = this.engine.state.towers.find((x) => x.uid === uid);
          if (t) {
            this.upgradePanel.show(
              t,
              this.engine.state.gold,
              this.engine.towerSystem.getSellValue(t)
            );
          }
          this.refreshHud();
        }
      },
      onSell: (uid) => {
        if (this.engine.sellTower(uid) > 0) {
          this.sound.play('coin_collect');
          this.upgradePanel.hide();
          this.refreshHud();
        }
      },
      onClose: () => {
        this.engine.state.selectedTowerUid = null;
        this.upgradePanel.hide();
      },
    });

    this.wordPanel = new WordChallengePanel(host, engine, strings, {
      onClose: () => {
        this.music.setDucked(false);
        this.refreshHud();
      },
      onCorrect: (option) => {
        this.sound.play('word_correct');
        if (this.progress.getData().settings.speakWordOnCorrect) {
          this.host.speakWord?.(option.english);
        }
        this.refreshHud();
      },
      onWrong: () => {
        this.sound.play('word_wrong');
      },
    });

    this.canvasWrap = document.createElement('div');
    this.canvasWrap.className = 'wd-canvas-wrap';
    this.canvasWrap.setAttribute('dir', 'ltr');
    this.canvasWrap.appendChild(this.hud.soundFabEl);
    this.canvasWrap.appendChild(this.hud.goldFabEl);
    this.canvasWrap.appendChild(this.towerShop.el);
    this.canvasWrap.appendChild(this.upgradePanel.el);

    this.el.appendChild(this.hud.topBarEl);
    this.el.appendChild(this.canvasWrap);
  }

  private isSoundEnabled(): boolean {
    return this.progress.getData().settings.soundEnabled;
  }

  private refreshHud(): void {
    this.hud.update(this.engine, this.isSoundEnabled());
  }

  private toggleSound(): void {
    const next = !this.isSoundEnabled();
    this.progress.updateSettings({ soundEnabled: next });
    this.sound.setEnabled(next);
    this.music.setEnabled(next);
    this.refreshHud();
  }

  async start(mapId: MapId): Promise<void> {
    this.music.unlock();
    this.music.setDucked(false);
    this.cleanupOverlays();
    this.closeBuildAndUpgradeTrays();

    if (!this.renderer) {
      this.renderer = new PixiRenderer(this.canvasWrap, this.engine, {
        onSlotClick: (slotId) => {
          if (this.engine.state.status !== 'playing') return;
          this.engine.state.selectedTowerUid = null;
          this.upgradePanel.hide();
          this.engine.state.selectedSlotId = slotId;
          this.towerShop.show(this.engine.state.gold);
        },
        onTowerClick: (towerUid) => {
          if (this.engine.state.status !== 'playing') return;
          this.engine.state.selectedSlotId = null;
          this.towerShop.hide();
          const tower = this.engine.state.towers.find((t) => t.uid === towerUid);
          if (tower) {
            this.engine.state.selectedTowerUid = tower.uid;
            this.upgradePanel.show(
              tower,
              this.engine.state.gold,
              this.engine.towerSystem.getSellValue(tower)
            );
          }
        },
        onEmptyMapClick: () => {
          this.closeBuildAndUpgradeTrays();
        },
      });
      await this.renderer.init();
    }

    this.bindEvents();
    this.engine.setRenderCallback((_alpha, dt) => {
      this.renderer?.renderFrame(dt);
      this.hudAccum += Math.max(0.016, dt);
      if (this.hudAccum >= 0.12) {
        this.hudAccum = 0;
        this.refreshHud();
      }
    });

    this.engine.startMatch(mapId);
    this.renderer.loadMap(this.engine.getMapConfig());
    this.refreshHud();
    this.music.playMap(mapId);
  }

  private bindEvents(): void {
    this.clearEventSubs();
    const bus = this.engine.bus;
    this.unsubscribers.push(
      bus.on('combat:shoot', ({ archetype }) => {
        if (archetype === 'archer') this.sound.play('shoot_archer');
        else if (archetype === 'cannon') this.sound.play('shoot_cannon');
        else if (archetype === 'magic') this.sound.play('shoot_magic');
        else this.sound.play('shoot_lightning');
      }),
      bus.on('combat:explosion', () => this.sound.play('hit_explosion')),
      bus.on('base:damaged', () => {
        this.sound.play('base_hit');
        this.refreshHud();
      }),
      bus.on('enemy:killed', ({ enemy }) => {
        this.progress.discoverEnemy(enemy.typeId);
        if (enemy.isBoss) this.sound.play('boss_defeat');
      }),
      bus.on('hud:goldUrgencyChanged', () => {
        this.refreshHud();
      }),
      bus.on('game:paused', () => {
        this.music.pause();
        this.showPauseOverlay();
      }),
      bus.on('game:victory', () => this.finishMatch(true)),
      bus.on('game:defeat', () => this.finishMatch(false))
    );
  }

  private finishMatch(victory: boolean): void {
    this.engine.stopLoop();
    this.closeBuildAndUpgradeTrays();
    if (this.wordPanel.isOpen()) this.wordPanel.close();
    this.music.stop();
    this.sound.play(victory ? 'victory' : 'defeat');

    const stats: MatchStats = this.progress.finalizeMatch(
      this.engine.state,
      victory,
      this.engine.economySystem
    );
    if (victory && stats.xpAwarded > 0) {
      this.host.awardGlobalXp?.(stats.xpAwarded, 'word_defense_map_clear');
    }
    this.resultOverlayEl = showResultOverlay(stats, this.strings, {
      onRetry: (mapId) => this.start(mapId),
      onNextMap: (mapId) => this.start(mapId),
      onMainMenu: () => this.callbacks.onBackToMenu(),
    });
  }

  private togglePause(): void {
    if (this.engine.state.status === 'playing') {
      this.engine.pause();
    } else if (this.engine.state.status === 'paused') {
      this.hidePauseOverlay();
      this.engine.resume();
      this.music.resume();
    }
  }

  private showPauseOverlay(): void {
    if (this.pauseOverlayEl) return;
    const str = this.strings;
    const ov = document.createElement('div');
    ov.className = 'wd-overlay-modal';
    ov.innerHTML = `
      <div class="wd-overlay-card" role="dialog" aria-modal="true">
        <h2 style="margin:0; font-size:20px; font-weight:900;">⏸ ${str.pausedTitle}</h2>
        <button type="button" class="wd-play-btn" data-wd-p="resume">▶ ${str.resume}</button>
        <button type="button" class="wd-play-btn" style="background:linear-gradient(180deg,#3b82f6,#2563eb); border-bottom-color:#1d4ed8;" data-wd-p="retry">↻ ${str.retry}</button>
        <button type="button" class="wd-back-app-btn" style="justify-content:center;" data-wd-p="quit">${str.quitMatch}</button>
      </div>
    `;
    ov.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('[data-wd-p]') as HTMLElement | null;
      if (!btn) return;
      const act = btn.getAttribute('data-wd-p');
      this.hidePauseOverlay();
      if (act === 'resume') {
        this.engine.resume();
        this.music.resume();
      } else if (act === 'retry') {
        this.start(this.engine.state.mapId);
      } else if (act === 'quit') {
        this.music.stop();
        this.engine.stopLoop();
        this.callbacks.onBackToMenu();
      }
    });
    document.body.appendChild(ov);
    this.pauseOverlayEl = ov;
  }

  private hidePauseOverlay(): void {
    if (this.pauseOverlayEl) {
      this.pauseOverlayEl.remove();
      this.pauseOverlayEl = null;
    }
  }

  private closeBuildAndUpgradeTrays(): void {
    this.engine.state.selectedSlotId = null;
    this.engine.state.selectedTowerUid = null;
    this.towerShop.hide();
    this.upgradePanel.hide();
  }

  handleBackButton(): boolean {
    if (this.wordPanel.isOpen()) {
      this.wordPanel.close();
      return true;
    }
    if (this.pauseOverlayEl) {
      this.hidePauseOverlay();
      this.engine.resume();
      this.music.resume();
      return true;
    }
    if (this.engine.state.status === 'playing') {
      this.engine.pause();
      return true;
    }
    return false;
  }

  private cleanupOverlays(): void {
    this.hidePauseOverlay();
    if (this.resultOverlayEl) {
      this.resultOverlayEl.remove();
      this.resultOverlayEl = null;
    }
    if (this.wordPanel.isOpen()) {
      this.wordPanel.close();
    }
  }

  private clearEventSubs(): void {
    for (const u of this.unsubscribers) u();
    this.unsubscribers = [];
  }

  destroy(): void {
    this.music.stop();
    this.clearEventSubs();
    this.cleanupOverlays();
    this.engine.stopLoop();
    if (this.renderer) {
      this.renderer.destroy();
      this.renderer = null;
    }
  }
}
