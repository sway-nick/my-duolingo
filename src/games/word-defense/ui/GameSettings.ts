import { WordDefenseStrings } from '../i18n/wordDefenseI18n';
import { GameSettingsData } from '../types/game.types';

export function renderGameSettingsHtml(
  settings: GameSettingsData,
  strings: WordDefenseStrings
): string {
  return `
    <div class="wd-panel-box">
      <label class="wd-upgrade-row" style="cursor:pointer;">
        <span style="font-weight:700; font-size:13px;">🔊 ${strings.soundToggle}</span>
        <input type="checkbox" data-wd-setting="soundEnabled" ${settings.soundEnabled ? 'checked' : ''} />
      </label>
      <label class="wd-upgrade-row" style="cursor:pointer;">
        <span style="font-weight:700; font-size:13px;">🗣️ ${strings.speakWordToggle}</span>
        <input type="checkbox" data-wd-setting="speakWordOnCorrect" ${settings.speakWordOnCorrect ? 'checked' : ''} />
      </label>
    </div>
  `;
}
