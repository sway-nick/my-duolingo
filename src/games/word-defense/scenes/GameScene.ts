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
  private matchStartMs = 0;
  private matchTowersBuilt = 0;
  private matchWordsWrong = 0;
  private modalWordsCorrect = 0;
  private modalWordsWrong = 0;
  private modalGoldEarned = 0;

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
        this.modalWordsCorrect = 0;
        this.modalWordsWrong = 0;
        this.modalGoldEarned = 0;
        this.host.trackEvent?.('word_defense_word_modal_open', {
          map_id: this.engine.state.mapId,
          wave: this.engine.state.wave,
          gold: this.engine.state.gold,
          gold_urgent: Boolean(this.engine.state.goldUrgent),
        });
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
          this.matchTowersBuilt += 1;
          this.host.trackEvent?.('word_defense_tower_built', {
            map_id: this.engine.state.mapId,
            tower_id: archetype,
            wave: this.engine.state.wave,
          });
          this.sound.play('tower_build');
          this.towerShop.hide();
          this.upgradePanel.show(
            built,
            this.engine.state.gold,
            this.engine.towerSystem.getSellValue(built)
          );
          this.syncGoldFabPosition();
          this.refreshHud();
        }
      },
      () => {
        this.engine.state.selectedSlotId = null;
        this.towerShop.hide();
        this.syncGoldFabPosition();
      }
    );

    this.upgradePanel = new TowerUpgradePanel(strings, {
      onUpgradeL2: (uid) => {
        if (this.engine.upgradeTowerL2(uid)) {
          this.sound.play('tower_upgrade');
          const t = this.engine.state.towers.find((x) => x.uid === uid);
          if (t) {
            this.host.trackEvent?.('word_defense_tower_upgraded', {
              map_id: this.engine.state.mapId,
              tower_id: t.defId,
              level: 2,
              wave: this.engine.state.wave,
            });
            this.upgradePanel.show(
              t,
              this.engine.state.gold,
              this.engine.towerSystem.getSellValue(t)
            );
            this.syncGoldFabPosition();
          }
          this.refreshHud();
        }
      },
      onUpgradeMastery: (uid, masterId) => {
        if (this.engine.upgradeTowerMastery(uid, masterId)) {
          this.sound.play('tower_upgrade');
          this.host.trackEvent?.('word_defense_tower_upgraded', {
            map_id: this.engine.state.mapId,
            tower_id: masterId,
            level: 3,
            wave: this.engine.state.wave,
          });
          const t = this.engine.state.towers.find((x) => x.uid === uid);
          if (t) {
            this.upgradePanel.show(
              t,
              this.engine.state.gold,
              this.engine.towerSystem.getSellValue(t)
            );
            this.syncGoldFabPosition();
          }
          this.refreshHud();
        }
      },
      onSell: (uid) => {
        if (this.engine.sellTower(uid) > 0) {
          this.sound.play('coin_collect');
          this.upgradePanel.hide();
          this.syncGoldFabPosition();
          this.refreshHud();
        }
      },
      onClose: () => {
        this.engine.state.selectedTowerUid = null;
        this.upgradePanel.hide();
        this.syncGoldFabPosition();
      },
    });

    this.wordPanel = new WordChallengePanel(host, engine, strings, {
      onClose: () => {
        this.music.setDucked(false);
        this.host.trackEvent?.('word_defense_word_modal_close', {
          map_id: this.engine.state.mapId,
          wave: this.engine.state.wave,
          correct_count: this.modalWordsCorrect,
          wrong_count: this.modalWordsWrong,
          gold_earned: this.modalGoldEarned,
        });
        this.refreshHud();
      },
      onCorrect: (option, goldAwarded) => {
        this.modalWordsCorrect += 1;
        this.modalGoldEarned += goldAwarded;
        this.sound.play('word_correct');
        if (this.progress.getData().settings.speakWordOnCorrect) {
          this.host.speakWord?.(option.english);
        }
        this.refreshHud();
      },
      onWrong: () => {
        this.modalWordsWrong += 1;
        this.matchWordsWrong += 1;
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

  private syncOpenTrayAffordability(): void {
    const gold = this.engine.state.gold;
    if (this.towerShop.isVisible()) {
      this.towerShop.updateAffordability(gold);
    }
    if (this.upgradePanel.isVisible()) {
      this.upgradePanel.updateAffordability(gold);
    }
  }

  private refreshHud(): void {
    this.hud.update(this.engine, this.isSoundEnabled());
    this.syncOpenTrayAffordability();
  }

  private toggleSound(): void {
    const next = !this.isSoundEnabled();
    this.progress.updateSettings({ soundEnabled: next });
    this.sound.setEnabled(next);
    this.music.setEnabled(next);
    this.refreshHud();
  }

  async start(mapId: MapId, trigger: 'menu' | 'retry' | 'next_map' = 'menu'): Promise<void> {
    this.matchStartMs = Date.now();
    this.matchTowersBuilt = 0;
    this.matchWordsWrong = 0;
    this.modalWordsCorrect = 0;
    this.modalWordsWrong = 0;
    this.modalGoldEarned = 0;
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
          this.syncGoldFabPosition();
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
          this.syncGoldFabPosition();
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
    this.host.trackScreen?.('word_defense_battle', 'GameScreen', { map_id: mapId });
    this.host.trackEvent?.('word_defense_match_start', {
      map_id: mapId,
      trigger,
      locale: this.host.getInterfaceLanguage(),
    });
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
      bus.on('combat:beam', () => this.sound.play('shoot_magic')),
      bus.on('combat:explosion', () => this.sound.play('hit_explosion')),
      bus.on('base:damaged', () => {
        this.sound.play('base_hit');
        this.refreshHud();
      }),
      bus.on('boss:towerStruck', ({ tower, destroyed }) => {
        this.sound.play('boss_tower_blast');
        if (destroyed) {
          if (this.upgradePanel.el.style.display !== 'none' && !this.engine.state.selectedTowerUid) {
            this.upgradePanel.hide();
            this.syncGoldFabPosition();
          }
        } else if (
          tower &&
          this.engine.state.selectedTowerUid === tower.uid &&
          this.upgradePanel.el.style.display !== 'none'
        ) {
          this.upgradePanel.show(
            tower,
            this.engine.state.gold,
            this.engine.towerSystem.getSellValue(tower)
          );
          this.syncGoldFabPosition();
        }
        this.refreshHud();
      }),
      bus.on('enemy:killed', ({ enemy }) => {
        this.progress.discoverEnemy(enemy.typeId);
        this.syncOpenTrayAffordability();
        if (enemy.isBoss) {
          this.sound.play('boss_defeat');
          this.host.trackEvent?.('word_defense_boss_defeated', {
            map_id: this.engine.state.mapId,
            boss_type: enemy.typeId,
            wave: this.engine.state.wave,
          });
        }
      }),
      bus.on('wave:cleared', ({ wave }) => {
        this.syncOpenTrayAffordability();
        if (wave === 5 || wave === 10 || wave === 15 || wave === 20) {
          this.host.trackEvent?.('word_defense_wave_cleared', {
            map_id: this.engine.state.mapId,
            wave,
            base_hp: this.engine.state.baseHp,
            towers_count: this.engine.state.towers.length,
            words_correct: this.engine.state.stats.wordsCorrect,
            is_boss_wave: wave === 10 || wave === 15 || wave === 20,
          });
        }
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
    const durationSec = this.matchStartMs > 0 ? Math.max(0, Math.round((Date.now() - this.matchStartMs) / 1000)) : 0;
    this.host.trackEvent?.('word_defense_match_end', {
      map_id: stats.mapId,
      result: victory ? 'victory' : 'defeat',
      victory,
      wave_reached: stats.waveReached,
      total_waves: stats.totalWaves,
      stars_earned: stats.starsEarned,
      enemies_killed: stats.enemiesKilled,
      bosses_killed: stats.bossesKilled,
      words_correct: stats.wordsCorrect,
      words_wrong: this.matchWordsWrong,
      unique_words: stats.uniqueWordsUsed,
      best_streak: stats.bestStreak,
      towers_built: this.matchTowersBuilt,
      xp_awarded: stats.xpAwarded,
      duration_sec: durationSec,
      is_new_record: stats.isNewRecord,
    });
    this.host.trackScreen?.(victory ? 'word_defense_victory' : 'word_defense_defeat', 'GameScreen', {
      map_id: stats.mapId,
      stars: stats.starsEarned,
    });
    if (victory && stats.xpAwarded > 0) {
      this.host.awardGlobalXp?.(stats.xpAwarded, 'word_defense_map_clear');
    }
    const isPro = Boolean(this.host.isProActive?.());
    this.resultOverlayEl = showResultOverlay(stats, this.strings, {
      isPro,
      onRetry: (mapId) => this.start(mapId, 'retry'),
      onNextMap: async (mapId) => {
        if (mapId === 'citadel' && !this.host.isProActive?.() && typeof this.host.showSecretMapRewardedAd === 'function') {
          this.host.trackEvent?.('word_defense_secret_map_ad_click', { map_id: mapId });
          const adRes = await this.host.showSecretMapRewardedAd(this.strings.maps.citadel);
          if (!adRes || (!adRes.rewardEarned && !adRes.success)) {
            return false;
          }
          this.host.trackEvent?.('word_defense_secret_map_unlocked', { map_id: mapId, via: 'rewarded_ad' });
        }
        await this.start(mapId, 'next_map');
        return true;
      },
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
        <button type="button" class="wd-play-btn" data-wd-p="resume">▶ ${str.resume}</button>
        <button type="button" class="wd-play-btn wd-retry-btn" data-wd-p="retry">${str.retry}</button>
        <button type="button" class="wd-result-menu-btn" data-wd-p="quit">${str.quitMatch}</button>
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
        this.start(this.engine.state.mapId, 'retry');
      } else if (act === 'quit') {
        this.host.trackEvent?.('word_defense_match_quit', {
          map_id: this.engine.state.mapId,
          wave_reached: this.engine.state.wave,
          words_correct: this.engine.state.stats.wordsCorrect,
          duration_sec: this.matchStartMs > 0 ? Math.max(0, Math.round((Date.now() - this.matchStartMs) / 1000)) : 0,
        });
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

  private syncGoldFabPosition(): void {
    const activeTray =
      this.towerShop.el.style.display !== 'none'
        ? this.towerShop.el
        : this.upgradePanel.el.style.display !== 'none'
          ? this.upgradePanel.el
          : null;

    if (activeTray) {
      const applyOffset = () => {
        const h = activeTray.offsetHeight || 132;
        this.hud.goldFabEl.style.setProperty('--wd-tray-offset', `${h + 10}px`);
        this.hud.goldFabEl.classList.add('is-above-tray');
      };
      applyOffset();
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          if (activeTray.style.display !== 'none') applyOffset();
        });
      }
    } else {
      this.hud.goldFabEl.classList.remove('is-above-tray');
      this.hud.goldFabEl.style.removeProperty('--wd-tray-offset');
    }
  }

  private closeBuildAndUpgradeTrays(): void {
    this.engine.state.selectedSlotId = null;
    this.engine.state.selectedTowerUid = null;
    this.towerShop.hide();
    this.upgradePanel.hide();
    this.syncGoldFabPosition();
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
