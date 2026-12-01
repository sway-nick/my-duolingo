import { GameEngine } from '../core/GameEngine';
import { WordDefenseStrings } from '../i18n/wordDefenseI18n';

export interface HudCallbacks {
  onTogglePause: () => void;
  onToggleSpeed: () => void;
  onStartWaveEarly?: () => void;
  onOpenGoldModal: () => void;
  onToggleSound: () => void;
}

export class GameHUD {
  readonly topBarEl: HTMLElement;
  readonly goldFabEl: HTMLButtonElement;
  readonly soundFabEl: HTMLButtonElement;
  private strings: WordDefenseStrings;
  private readonly callbacks: HudCallbacks;

  constructor(strings: WordDefenseStrings, callbacks: HudCallbacks) {
    this.strings = strings;
    this.callbacks = callbacks;

    this.topBarEl = document.createElement('div');
    this.topBarEl.className = 'wd-hud-top';

    this.soundFabEl = document.createElement('button');
    this.soundFabEl.type = 'button';
    this.soundFabEl.className = 'wd-sound-fab';
    this.soundFabEl.setAttribute('data-wd-action', 'toggle-sound');
    this.soundFabEl.addEventListener('click', () => this.callbacks.onToggleSound());

    this.goldFabEl = document.createElement('button');
    this.goldFabEl.type = 'button';
    this.goldFabEl.className = 'wd-gold-fab';
    this.goldFabEl.setAttribute('data-wd-action', 'open-gold');
    this.goldFabEl.addEventListener('click', () => this.callbacks.onOpenGoldModal());

    this.topBarEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('[data-wd-action]');
      if (!btn) return;
      const act = btn.getAttribute('data-wd-action');
      if (act === 'pause') this.callbacks.onTogglePause();
      else if (act === 'speed') this.callbacks.onToggleSpeed();
    });
  }

  setStrings(strings: WordDefenseStrings): void {
    this.strings = strings;
  }

  update(engine: GameEngine, soundEnabled = true): void {
    const s = engine.state;
    const str = this.strings;

    this.topBarEl.innerHTML = `
      <div class="wd-hud-group">
        <span class="wd-stat-chip" title="${str.gold}">🪙 <b>${s.gold}</b></span>
        <span class="wd-stat-chip" title="${str.wave}">🌊 <b>${s.wave}/${s.totalWaves}</b></span>
      </div>
      <div class="wd-hud-group">
        <button type="button" class="wd-hud-btn" data-wd-action="speed">${s.speedMultiplier}×</button>
        <button type="button" class="wd-hud-btn" data-wd-action="pause" aria-label="${str.pause}">⏸</button>
      </div>
    `;

    this.soundFabEl.textContent = soundEnabled ? '🔊' : '🔇';
    this.soundFabEl.classList.toggle('is-muted', !soundEnabled);
    this.soundFabEl.setAttribute('aria-label', str.soundToggle);
    this.soundFabEl.title = str.soundToggle;
    this.soundFabEl.setAttribute('aria-pressed', String(!soundEnabled));

    this.goldFabEl.innerHTML = `<span>🪙</span><span>${str.goldBtn}</span>`;
    this.goldFabEl.classList.toggle('is-urgent', s.goldUrgent && !s.isWordModalOpen);
  }
}
