import { PART1_TRANSLATIONS } from './wordDefenseI18nPart1';
import { PART2_TRANSLATIONS } from './wordDefenseI18nPart2';
import { WordDefenseStrings } from './wordDefenseI18nTypes';

export type { WordDefenseStrings };

export const WORD_DEFENSE_I18N: Record<string, WordDefenseStrings> = {
  ...PART1_TRANSLATIONS,
  ...PART2_TRANSLATIONS,
};

export const ALL_36_GAME_LOCALES = Object.keys(WORD_DEFENSE_I18N);

export function getGameStrings(lang?: string): WordDefenseStrings {
  const raw = String(lang || 'en').toLowerCase().trim();
  const base = raw.startsWith('zh') ? 'zh' : raw.split(/[-_]/)[0];
  return WORD_DEFENSE_I18N[base] || WORD_DEFENSE_I18N.en;
}
