import { MAPS_CONFIG } from '../config/maps.config';
import { WordDefenseStrings } from '../i18n/wordDefenseI18n';
import { ProgressSystem } from '../systems/ProgressSystem';
import { MapId } from '../types/game.types';

export interface MenuSceneCallbacks {
  onPlayMap: (mapId: MapId) => void;
  onExitToApp: () => void;
  onSettingsChanged?: () => void;
}

const MAP_ART_PATHS: Partial<Record<MapId, string>> = {
  meadow: './games/assets/map-meadow.jpg',
  river: './games/assets/map-river.jpg',
  canyon: './games/assets/map-canyon.jpg',
  frost: './games/assets/map-frost.jpg',
};

export class MenuScene {
  readonly el: HTMLElement;
  private strings: WordDefenseStrings;
  private readonly progress: ProgressSystem;
  private readonly callbacks: MenuSceneCallbacks;
  private selectedMapId: MapId = 'meadow';

  constructor(
    strings: WordDefenseStrings,
    progress: ProgressSystem,
    callbacks: MenuSceneCallbacks
  ) {
    this.strings = strings;
    this.progress = progress;
    this.callbacks = callbacks;
    this.el = document.createElement('div');
    this.el.className = 'wd-menu';

    this.el.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-wd-exit-app]')) {
        this.callbacks.onExitToApp();
        return;
      }
      if (target.closest('[data-wd-play]')) {
        this.callbacks.onPlayMap(this.selectedMapId);
        return;
      }
      const mapCard = target.closest('[data-wd-map]') as HTMLElement | null;
      if (mapCard) {
        this.selectedMapId = mapCard.getAttribute('data-wd-map') as MapId;
        this.render();
      }
    });
  }

  setStrings(strings: WordDefenseStrings): void {
    this.strings = strings;
    this.render();
  }

  render(): void {
    const str = this.strings;
    const data = this.progress.getData();

    const mapsHtml = MAPS_CONFIG.slice(0, 4)
      .map((m) => {
        const rec = data.mapRecords[m.id] || { bestWave: 0, stars: 0, victories: 0 };
        const isSel = m.id === this.selectedMapId;
        const starsStr = '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars);
        const diffStr = '⚡'.repeat(m.difficultyStars);
        const bgHex = `#${m.palette.grassBg.toString(16).padStart(6, '0')}`;
        const pathHex = `#${m.palette.pathInner.toString(16).padStart(6, '0')}`;
        const artUrl = MAP_ART_PATHS[m.id];
        return `
          <button type="button" class="wd-map-card ${isSel ? 'is-selected' : ''}" data-wd-map="${m.id}">
            <div class="wd-map-swatch" style="background:linear-gradient(135deg, ${bgHex}, ${pathHex});">
              ${artUrl ? `<img class="wd-map-art" src="${artUrl}" alt="" loading="eager" decoding="async" />` : ''}
              <div class="wd-map-swatch-scrim"></div>
              <div class="wd-map-swatch-top">
                <span class="wd-map-pill">${diffStr}</span>
                <span class="wd-map-pill">${starsStr}</span>
              </div>
            </div>
            <div class="wd-map-name">${str.maps[m.id]}</div>
            <div class="wd-map-meta">
              <span>${str.bestWave}: ${rec.bestWave}/20</span>
              <span class="wd-map-xp">+${m.victoryXpReward} XP</span>
            </div>
          </button>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="wd-menu-top">
        <button type="button" class="wd-back-app-btn" data-wd-exit-app="1">← ${str.backToApp}</button>
      </div>

      <div class="wd-map-grid">${mapsHtml}</div>

      <button type="button" class="wd-play-btn" data-wd-play="1">▶ ${str.play} — ${str.maps[this.selectedMapId]}</button>
    `;
  }
}
