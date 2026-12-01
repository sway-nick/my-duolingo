import { MAPS_CONFIG } from '../config/maps.config';
import { WordDefenseStrings } from '../i18n/wordDefenseI18n';
import { MapId, MatchStats } from '../types/game.types';

export interface ResultSceneCallbacks {
  onRetry: (mapId: MapId) => void;
  onNextMap: (mapId: MapId) => void;
  onMainMenu: () => void;
}

export function showResultOverlay(
  stats: MatchStats,
  strings: WordDefenseStrings,
  callbacks: ResultSceneCallbacks
): HTMLElement {
  const overlay = document.createElement('div');
  overlay.className = 'wd-overlay-modal';

  const starsHtml = stats.victory
    ? `<div style="font-size:28px; color:#f59e0b;">${'★'.repeat(stats.starsEarned)}${'☆'.repeat(3 - stats.starsEarned)}</div>`
    : '<div style="font-size:32px;">🏚️</div>';

  const mapIdx = MAPS_CONFIG.findIndex((m) => m.id === stats.mapId);
  const nextMap = mapIdx >= 0 && mapIdx + 1 < MAPS_CONFIG.length ? MAPS_CONFIG[mapIdx + 1] : null;
  const totalGold = stats.goldFromWords + stats.goldFromEnemies + stats.goldFromWaves;

  overlay.innerHTML = `
    <div class="wd-overlay-card" role="dialog" aria-modal="true">
      ${starsHtml}
      <h2 style="margin:0; font-size:22px; font-weight:900;">${stats.victory ? strings.victoryTitle : strings.defeatTitle}</h2>
      <div style="font-size:13px; color:var(--text-muted, #64748b);">${strings.maps[stats.mapId]}</div>

      <div class="wd-stats-list">
        <div class="wd-stats-row"><span>${strings.wave}</span><b>${stats.waveReached}/${stats.totalWaves}</b></div>
        <div class="wd-stats-row"><span>${strings.enemies}</span><b>${stats.enemiesKilled}</b></div>
        <div class="wd-stats-row"><span>${strings.wordsUsed}</span><b>${stats.wordsCorrect}</b></div>
        <div class="wd-stats-row"><span>${strings.uniqueWords}</span><b>${stats.uniqueWordsUsed}</b></div>
        <div class="wd-stats-row"><span>${strings.bestStreak}</span><b>${stats.bestStreak}</b></div>
        <div class="wd-stats-row"><span>${strings.goldEarned}</span><b>🪙 ${totalGold}</b></div>
        ${
          stats.victory && stats.xpAwarded > 0
            ? `<div class="wd-stats-row"><span>⚡ XP</span><b style="color:#16a34a;">+${stats.xpAwarded} XP</b></div>`
            : ''
        }
      </div>

      <div style="display:flex; flex-direction:column; gap:8px;">
        ${
          stats.victory && nextMap
            ? `<button type="button" class="wd-play-btn" data-wd-res="next">${strings.nextMap}: ${strings.maps[nextMap.id]}</button>`
            : ''
        }
        <button type="button" class="wd-play-btn" style="background:linear-gradient(180deg,#3b82f6,#2563eb); border-bottom-color:#1d4ed8;" data-wd-res="retry">↻ ${strings.retry}</button>
        <button type="button" class="wd-back-app-btn" style="justify-content:center;" data-wd-res="menu">${strings.mainMenu}</button>
      </div>
    </div>
  `;

  overlay.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('[data-wd-res]') as HTMLElement | null;
    if (!btn) return;
    const act = btn.getAttribute('data-wd-res');
    overlay.remove();
    if (act === 'retry') callbacks.onRetry(stats.mapId);
    else if (act === 'next' && nextMap) callbacks.onNextMap(nextMap.id);
    else callbacks.onMainMenu();
  });

  document.body.appendChild(overlay);
  return overlay;
}
