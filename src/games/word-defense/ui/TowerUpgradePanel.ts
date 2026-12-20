import {
  LEVEL2_UPGRADE_MULTIPLIERS,
  TOWERS_CONFIG,
  getEffectiveTowerStats,
} from '../config/towers.config';
import { WordDefenseStrings } from '../i18n/wordDefenseI18n';
import { MasterTowerId, TowerInstance } from '../types/game.types';

export interface TowerUpgradeCallbacks {
  onUpgradeL2: (towerUid: string) => void;
  onUpgradeMastery: (towerUid: string, masterId: MasterTowerId) => void;
  onSell: (towerUid: string) => void;
  onClose: () => void;
}

export class TowerUpgradePanel {
  readonly el: HTMLElement;
  private strings: WordDefenseStrings;
  private currentTowerUid: string | null = null;
  private readonly callbacks: TowerUpgradeCallbacks;

  constructor(strings: WordDefenseStrings, callbacks: TowerUpgradeCallbacks) {
    this.strings = strings;
    this.callbacks = callbacks;
    this.el = document.createElement('div');
    this.el.className = 'wd-bottom-tray';
    this.el.style.display = 'none';

    this.el.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-wd-close]')) {
        this.callbacks.onClose();
        return;
      }
      if (!this.currentTowerUid) return;

      const l2Btn = target.closest('[data-wd-up-l2]') as HTMLElement | null;
      if (l2Btn) {
        if (!l2Btn.hasAttribute('disabled')) {
          this.callbacks.onUpgradeL2(this.currentTowerUid);
        }
        return;
      }
      const mBtn = target.closest('[data-wd-master]') as HTMLElement | null;
      if (mBtn && !mBtn.hasAttribute('disabled')) {
        this.callbacks.onUpgradeMastery(
          this.currentTowerUid,
          mBtn.getAttribute('data-wd-master') as MasterTowerId
        );
        return;
      }
      if (target.closest('[data-wd-sell]')) {
        this.callbacks.onSell(this.currentTowerUid);
      }
    });
  }

  setStrings(strings: WordDefenseStrings): void {
    this.strings = strings;
  }

  show(tower: TowerInstance, gold: number, sellValue: number): void {
    this.currentTowerUid = tower.uid;
    const str = this.strings;
    const stats = getEffectiveTowerStats(tower.defId, tower.level);
    const baseDef = TOWERS_CONFIG[tower.archetype];

    let actionHtml = '';
    if (tower.level === 1) {
      const cost = LEVEL2_UPGRADE_MULTIPLIERS[tower.archetype].cost;
      const ok = gold >= cost;
      actionHtml = `
        <div style="display:flex; gap:8px; margin-top:8px;">
          <button type="button" class="wd-tower-btn" style="flex:2; flex-direction:row; justify-content:center; gap:6px; padding:10px;" data-wd-up-l2="1" data-wd-cost="${cost}" ${ok ? '' : 'disabled'}>
            <span>⬆️ ${str.upgradeToL2}</span>
            <span class="wd-tower-cost" style="color:${ok ? '#fde047' : '#ef4444'};">🪙 ${cost}</span>
          </button>
          <button type="button" class="wd-tower-btn" style="flex:1; background:#7f1d1d;" data-wd-sell="1">
            <span>${str.sellTower} (+${sellValue})</span>
          </button>
        </div>
      `;
    } else if (tower.level === 2 && baseDef.branchChildren) {
      const branches = baseDef.branchChildren
        .map((mId) => {
          const mDef = TOWERS_CONFIG[mId];
          const ok = gold >= mDef.cost;
          return `
            <button type="button" class="wd-tower-btn" data-wd-master="${mId}" data-wd-cost="${mDef.cost}" ${ok ? '' : 'disabled'} title="${str.towerAbilities[mId]}">
              <span style="font-size:18px;">${mDef.icon}</span>
              <span>${str.towers[mId]}</span>
              <span style="font-size:10px; opacity:0.8;">${str.towerAbilities[mId]}</span>
              <span class="wd-tower-cost" style="color:${ok ? '#fde047' : '#ef4444'};">🪙 ${mDef.cost}</span>
            </button>
          `;
        })
        .join('');
      actionHtml = `
        <div style="font-size:11px; color:#cbd5e1; margin:6px 0 4px;">${str.chooseMastery}</div>
        <div class="wd-master-grid">${branches}</div>
        <button type="button" class="wd-tower-btn" style="width:100%; margin-top:6px; background:#7f1d1d;" data-wd-sell="1">
          ${str.sellTower} (+${sellValue} 🪙)
        </button>
      `;
    } else {
      actionHtml = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px; gap:8px;">
          <span style="font-size:12px; color:#fde047; font-weight:800;">★ ${str.maxLevel} • ${str.towerAbilities[tower.defId]}</span>
          <button type="button" class="wd-tower-btn" style="padding:8px 12px; background:#7f1d1d;" data-wd-sell="1">
            ${str.sellTower} (+${sellValue})
          </button>
        </div>
      `;
    }

    this.el.innerHTML = `
      <div class="wd-tray-header">
        <span>${stats.icon} ${str.towers[tower.defId]} (Lv.${tower.level})</span>
        <button type="button" class="wd-tray-close" data-wd-close="1">✕</button>
      </div>
      <div style="display:flex; gap:12px; font-size:12px; color:#cbd5e1;">
        <span>${str.damageLabel}: <b>${stats.damage}</b></span>
        <span>${str.rangeLabel}: <b>${stats.range}</b></span>
        <span>${str.speedLabel}: <b>${stats.fireRate}/s</b></span>
      </div>
      ${actionHtml}
    `;
    this.el.style.display = 'block';
  }

  isVisible(): boolean {
    return this.el.style.display !== 'none';
  }

  updateAffordability(gold: number): void {
    if (!this.isVisible()) return;
    this.el.querySelectorAll<HTMLButtonElement>('button[data-wd-cost]').forEach((btn) => {
      const cost = Number(btn.getAttribute('data-wd-cost'));
      if (!Number.isFinite(cost)) return;
      const canAfford = gold >= cost;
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
    this.currentTowerUid = null;
    this.el.style.display = 'none';
  }
}
