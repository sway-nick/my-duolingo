import { BASE_TOWER_IDS, TOWERS_CONFIG } from '../config/towers.config';
import { WordDefenseStrings } from '../i18n/wordDefenseI18n';
import { BaseTowerId } from '../types/game.types';

export class TowerShop {
  readonly el: HTMLElement;
  private strings: WordDefenseStrings;
  private onBuild: (archetype: BaseTowerId) => void;
  private onClose: () => void;

  constructor(
    strings: WordDefenseStrings,
    onBuild: (archetype: BaseTowerId) => void,
    onClose: () => void
  ) {
    this.strings = strings;
    this.onBuild = onBuild;
    this.onClose = onClose;
    this.el = document.createElement('div');
    this.el.className = 'wd-bottom-tray';
    this.el.style.display = 'none';

    this.el.addEventListener('click', (e) => {
      const closeBtn = (e.target as HTMLElement).closest('[data-wd-close]');
      if (closeBtn) {
        this.onClose();
        return;
      }
      const btn = (e.target as HTMLElement).closest('[data-wd-build]') as HTMLElement | null;
      if (btn && !btn.hasAttribute('disabled')) {
        const id = btn.getAttribute('data-wd-build') as BaseTowerId;
        this.onBuild(id);
      }
    });
  }

  setStrings(strings: WordDefenseStrings): void {
    this.strings = strings;
  }

  show(gold: number): void {
    const str = this.strings;
    const cards = BASE_TOWER_IDS.map((id) => {
      const def = TOWERS_CONFIG[id];
      const canAfford = gold >= def.cost;
      return `
        <button type="button" class="wd-tower-btn" data-wd-build="${id}" ${canAfford ? '' : 'disabled'} title="${str.towerAbilities[id]}">
          <span style="font-size:20px;">${def.icon}</span>
          <span>${str.towers[id]}</span>
          <span class="wd-tower-cost" style="color:${canAfford ? '#fde047' : '#ef4444'};">🪙 ${def.cost}</span>
        </button>
      `;
    }).join('');

    this.el.innerHTML = `
      <div class="wd-tray-header">
        <span>${str.buildTower}</span>
        <button type="button" class="wd-tray-close" data-wd-close="1">✕</button>
      </div>
      <div class="wd-tower-grid">${cards}</div>
    `;
    this.el.style.display = 'block';
  }

  isVisible(): boolean {
    return this.el.style.display !== 'none';
  }

  updateAffordability(gold: number): void {
    if (!this.isVisible()) return;
    this.el.querySelectorAll<HTMLButtonElement>('[data-wd-build]').forEach((btn) => {
      const id = btn.getAttribute('data-wd-build') as BaseTowerId;
      const def = TOWERS_CONFIG[id];
      if (!def) return;
      const canAfford = gold >= def.cost;
      if (btn.disabled !== !canAfford) {
        btn.disabled = !canAfford;
        if (canAfford) {
          btn.removeAttribute('disabled');
        } else {
          btn.setAttribute('disabled', '');
        }
      }
      const costEl = btn.querySelector('.wd-tower-cost') as HTMLElement | null;
      if (costEl) {
        const nextColor = canAfford ? '#fde047' : '#ef4444';
        if (costEl.style.color !== nextColor) {
          costEl.style.color = nextColor;
        }
      }
    });
  }

  hide(): void {
    this.el.style.display = 'none';
  }
}
