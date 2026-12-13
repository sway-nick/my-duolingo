import { HostBridge, MapId } from '../types/game.types';

export const BASE_MUSIC_GAIN = 0.16;
const DUCK_MULTIPLIER = 0.25;

export const REMOTE_MUSIC_CONFIG_URL =
  'https://raw.githubusercontent.com/sway-nick/my-duolingo/main/frontend/games/assets/music-config.json';
export const LOCAL_MUSIC_CONFIG_URL = './games/assets/music-config.json';
export const REMOTE_MUSIC_ASSETS_BASE =
  'https://raw.githubusercontent.com/sway-nick/my-duolingo/main/frontend/games/assets/';
export const MUSIC_CONFIG_CACHE_KEY = 'myduo_wd_music_config_v1';

export type LeadInstrument = 'flute' | 'ocarina' | 'oud' | 'accordion' | 'marimba';
export type ArpInstrument = 'lute' | 'harp' | 'oud_arp' | 'oompah' | 'banjo_chop';
export type DrumType = 'folk' | 'water' | 'darbuka' | 'polka' | 'western';
type VoiceKind = LeadInstrument | 'lute' | 'harp' | 'pad' | 'banjo';

export type MusicTrackId = 'meadow' | 'river' | 'canyon' | 'frost';

const VALID_LEAD_INST = new Set<LeadInstrument>(['flute', 'ocarina', 'oud', 'accordion', 'marimba']);
const VALID_ARP_INST = new Set<ArpInstrument>(['lute', 'harp', 'oud_arp', 'oompah', 'banjo_chop']);
const VALID_DRUM_TYPES = new Set<DrumType>(['folk', 'water', 'darbuka', 'polka', 'western']);
const ALL_MAP_IDS: readonly MapId[] = ['meadow', 'river', 'canyon', 'frost', 'citadel'];

export interface MusicTrackSpec {
  id: MusicTrackId | MapId | string;
  bpm: number;
  /** Steps per quarter-note beat: 2 = eighth-note grid (64 steps), 4 = sixteenth-note grid (128 steps) */
  stepsPerBeat?: 2 | 4;
  leadInst: LeadInstrument;
  arpInst: ArpInstrument;
  drumType: DrumType;
  chords: readonly (readonly number[])[];
  lead: readonly (readonly [number, number, number])[];
  /** Optional external .mp3 / .ogg loop URL or filename inside frontend/games/assets/ */
  audioUrl?: string;
  /** Optional volume multiplier (0.05..2.0) when playing audioUrl */
  audioVolume?: number;
  /** Whether feedback delay/echo bus is active for this track (default true; false = dry mix) */
  echo?: boolean;
  /** Multiplier (0..2) for delay wet level (default 1 => 0.26; 0.5 => 50% quieter delay 0.13) */
  delayMix?: number;
}

export interface RemoteMapMusicEntry {
  preset?: string;
  bpm?: number;
  stepsPerBeat?: 2 | 4;
  leadInst?: LeadInstrument;
  arpInst?: ArpInstrument;
  drumType?: DrumType;
  chords?: readonly (readonly number[])[];
  lead?: readonly (readonly [number, number, number])[];
  audioUrl?: string;
  audioVolume?: number;
  echo?: boolean;
  delayMix?: number;
}

export interface RemoteMusicConfig {
  version: number;
  baseGain?: number;
  presets?: Record<string, Omit<MusicTrackSpec, 'id'>>;
  maps?: Partial<Record<MapId, RemoteMapMusicEntry>>;
}

function midi(n: number): number {
  return 440 * Math.pow(2, (n - 69) / 12);
}

const N = {
  A2: 45,
  Bb2: 46,
  C3: 48,
  D3: 50,
  Eb3: 51,
  E3: 52,
  F3: 53,
  Fs3: 54,
  G3: 55,
  A3: 57,
  Bb3: 58,
  B3: 59,
  C4: 60,
  Cs4: 61,
  D4: 62,
  Eb4: 63,
  E4: 64,
  F4: 65,
  Fs4: 66,
  G4: 67,
  Gs4: 68,
  A4: 69,
  Bb4: 70,
  B4: 71,
  C5: 72,
  Cs5: 73,
  D5: 74,
  Eb5: 75,
  E5: 76,
  F5: 77,
  Fs5: 78,
  G5: 79,
  Gs5: 80,
  A5: 81,
  Bb5: 82,
  B5: 83,
  C6: 84,
  D6: 86,
  E6: 88,
} as const;

/**
 * Billy Vaughn - "Wheels" (0:02..0:11 8-bar main theme in A major, seamlessly looped)
 */
export const WHEELS_TRACK: Omit<MusicTrackSpec, 'id'> = {
  bpm: 124,
  leadInst: 'marimba',
  arpInst: 'banjo_chop',
  drumType: 'western',
  delayMix: 0.5,
  chords: [
    [N.A3, N.E4, N.A4, N.Cs5, N.E5],
    [N.A3, N.E4, N.A4, N.Cs5, N.E5],
    [N.E3, N.B3, N.Gs4, N.B4, N.D5],
    [N.E3, N.B3, N.Gs4, N.B4, N.D5],
    [N.A3, N.E4, N.A4, N.Cs5, N.E5],
    [N.A3, N.E4, N.A4, N.Cs5, N.E5],
    [N.E3, N.B3, N.Gs4, N.B4, N.D5],
    [N.A3, N.E4, N.A4, N.Cs5, N.E5],
  ],
  lead: [
    [0, N.Cs5, 3], [3, N.A4, 1], [4, N.E5, 3], [7, N.Cs5, 1],
    [8, N.A5, 2], [10, N.Gs5, 2], [12, N.Fs5, 1], [13, N.E5, 1], [14, N.Cs5, 1], [15, N.A4, 1],
    [16, N.D5, 3], [19, N.Gs4, 1], [20, N.E5, 3], [23, N.Gs4, 1],
    [24, N.Gs5, 2], [26, N.Fs5, 2], [28, N.E5, 1], [29, N.D5, 1], [30, N.Fs4, 1], [31, N.Gs4, 1],
    [32, N.Cs5, 3], [35, N.A4, 1], [36, N.E5, 3], [39, N.Cs5, 1],
    [40, N.A5, 2], [42, N.Gs5, 2], [44, N.Fs5, 1], [45, N.E5, 1], [46, N.Cs5, 1], [47, N.A4, 1],
    [48, N.D5, 1], [49, N.Gs4, 1], [50, N.B4, 1], [51, N.D5, 1],
    [52, N.Fs5, 1], [53, N.E5, 1], [54, N.Fs4, 1], [55, N.Gs4, 1],
    [56, N.A4, 5], [62, N.A4, 1], [63, N.B4, 1],
  ],
};

export const MEADOW_FOLK_TRACK: Omit<MusicTrackSpec, 'id'> = {
  bpm: 112,
  leadInst: 'flute',
  arpInst: 'lute',
  drumType: 'folk',
  chords: [
    [N.G3, N.B3, N.D4, N.G4],
    [N.D3, N.A3, N.D4, N.Fs4],
    [N.E3, N.B3, N.E4, N.G4],
    [N.C3, N.G3, N.C4, N.E4],
    [N.G3, N.B3, N.D4, N.G4],
    [N.E3, N.B3, N.E4, N.G4],
    [N.C3, N.G3, N.D4, N.Fs4],
    [N.G3, N.B3, N.D4, N.G4],
  ],
  lead: [
    [0, N.G4, 2], [2, N.A4, 1], [3, N.B4, 2], [5, N.D5, 3],
    [8, N.E5, 2], [10, N.D5, 2], [12, N.B4, 2], [14, N.A4, 2],
    [16, N.G4, 2], [18, N.B4, 2], [20, N.E5, 3], [23, N.D5, 1],
    [24, N.C5, 2], [26, N.B4, 2], [28, N.A4, 4],
    [32, N.G4, 2], [34, N.B4, 1], [35, N.D5, 2], [37, N.G5, 3],
    [40, N.Fs5, 2], [42, N.E5, 2], [44, N.D5, 2], [46, N.B4, 2],
    [48, N.C5, 2], [50, N.E5, 2], [52, N.D5, 2], [54, N.A4, 2],
    [56, N.B4, 2], [58, N.A4, 2], [60, N.G4, 4],
  ],
};

const CANYON_TRACK: Omit<MusicTrackSpec, 'id'> = {
  bpm: 142,
  leadInst: 'marimba',
  arpInst: 'banjo_chop',
  drumType: 'western',
  chords: [
    [N.G3, N.D4, N.G4, N.B4, N.D5],
    [N.C4, N.G3, N.E4, N.G4, N.C5],
    [N.G3, N.D4, N.G4, N.B4, N.D5],
    [N.D4, N.A3, N.Fs4, N.A4, N.D5],
    [N.G3, N.D4, N.G4, N.B4, N.D5],
    [N.C4, N.G3, N.E4, N.G4, N.C5],
    [N.D4, N.A3, N.Fs4, N.A4, N.D5],
    [N.G3, N.D4, N.G4, N.B4, N.D5],
  ],
  lead: [
    [0, N.B4, 1], [1, N.D5, 1], [2, N.G5, 2], [4, N.E5, 1], [5, N.D5, 1], [6, N.B4, 2],
    [8, N.C5, 1], [9, N.E5, 1], [10, N.G5, 2], [12, N.E5, 2], [14, N.C5, 2],
    [16, N.D5, 1], [17, N.B4, 1], [18, N.G4, 2], [20, N.B4, 1], [21, N.D5, 1], [22, N.G5, 2],
    [24, N.Fs5, 2], [26, N.E5, 1], [27, N.D5, 1], [28, N.A4, 2], [30, N.D5, 2],
    [32, N.G5, 2], [34, N.G5, 1], [35, N.A5, 1], [36, N.B5, 2], [38, N.G5, 2],
    [40, N.E5, 1], [41, N.G5, 1], [42, N.C6, 2], [44, N.A5, 2], [46, N.G5, 2],
    [48, N.Fs5, 1], [49, N.G5, 1], [50, N.A5, 2], [52, N.Fs5, 1], [53, N.E5, 1], [54, N.D5, 2],
    [56, N.G5, 2], [58, N.D5, 1], [59, N.B4, 1], [60, N.G5, 3], [63, N.D5, 1],
  ],
};

const RIVER_CALM_TRACK: Omit<MusicTrackSpec, 'id'> = {
  bpm: 96,
  leadInst: 'ocarina',
  arpInst: 'harp',
  drumType: 'water',
  chords: [
    [N.D3, N.A3, N.D4, N.Fs4, N.A4],
    [N.G3, N.D4, N.G4, N.B4, N.D5],
    [N.E3, N.B3, N.E4, N.Gs4, N.B4],
    [N.A3, N.E4, N.A4, N.Cs5, N.E5],
    [N.B3, N.Fs4, N.B4, N.D5, N.Fs5],
    [N.G3, N.D4, N.G4, N.B4, N.D5],
    [N.E3, N.B3, N.E4, N.G4, N.B4],
    [N.A3, N.E4, N.A4, N.D5, N.Fs5],
  ],
  lead: [
    [0, N.Fs5, 3], [3, N.E5, 1], [4, N.D5, 4],
    [8, N.B4, 2], [10, N.D5, 2], [12, N.G5, 4],
    [16, N.Fs5, 2], [18, N.E5, 2], [20, N.Gs4, 2], [22, N.B4, 2],
    [24, N.A4, 3], [27, N.Cs5, 1], [28, N.E5, 4],
    [32, N.Fs5, 2], [34, N.A5, 2], [36, N.G5, 2], [38, N.Fs5, 2],
    [40, N.D5, 3], [43, N.B4, 1], [44, N.G5, 4],
    [48, N.E5, 2], [50, N.D5, 2], [52, N.B4, 2], [54, N.D5, 2],
    [56, N.E5, 4], [60, N.D5, 4],
  ],
};

/**
 * Klaus Wunderlich - "Lotto-Zahlen" (0:08..0:22 8-bar main theme in F major, 128 BPM, 16th-note grid, Marimba + Banjo)
 */
export const LOTTO_ZAHLEN_TRACK: Omit<MusicTrackSpec, 'id'> = {
  bpm: 128,
  stepsPerBeat: 4,
  leadInst: 'marimba',
  arpInst: 'banjo_chop',
  drumType: 'western',
  echo: false,
  chords: [
    [N.F3, N.C4, N.F4, N.A4, N.C5],
    [N.F3, N.C4, N.F4, N.A4, N.C5],
    [N.F3, N.C4, N.F4, N.A4, N.C5],
    [N.G3, N.C4, N.E4, N.Bb4, N.C5],
    [N.C3, N.G3, N.E4, N.G4, N.Bb4],
    [N.C3, N.G3, N.E4, N.G4, N.Bb4],
    [N.C3, N.G3, N.E4, N.G4, N.Bb4],
    [N.F3, N.C4, N.F4, N.A4, N.C5],
    [N.F3, N.C4, N.F4, N.A4, N.C5],
    [N.F3, N.C4, N.F4, N.A4, N.C5],
    [N.F3, N.C4, N.F4, N.A4, N.C5],
    [N.D3, N.A3, N.F4, N.A4, N.D5],
    [N.G3, N.D4, N.F4, N.B4, N.D5],
    [N.A3, N.E4, N.G4, N.C5, N.E5],
    [N.C3, N.G3, N.E4, N.Bb4, N.D5],
    [N.F3, N.C4, N.F4, N.A4, N.C5],
  ],
  lead: [
    [0, N.A4, 1], [1, N.C4, 1], [2, N.F4, 1], [3, N.A4, 1], [4, N.D5, 1], [5, N.C5, 1], [6, N.A4, 1], [7, N.F4, 1],
    [8, N.A4, 1], [9, N.C4, 1], [10, N.F4, 1], [11, N.A4, 1], [12, N.D5, 1], [13, N.C5, 1], [14, N.A4, 1], [15, N.F4, 1],
    [16, N.A4, 1], [17, N.C4, 1], [18, N.F4, 1], [19, N.A4, 1], [20, N.D5, 1], [21, N.C5, 1], [22, N.A4, 1], [23, N.C5, 1],
    [24, N.Bb4, 2], [26, N.A4, 2], [28, N.G4, 3], [31, N.C4, 1],
    [32, N.Bb4, 1], [33, N.E4, 1], [34, N.G4, 1], [35, N.Bb4, 1], [36, N.D5, 1], [37, N.C5, 1], [38, N.Bb4, 1], [39, N.A4, 1],
    [40, N.Bb4, 1], [41, N.E4, 1], [42, N.G4, 1], [43, N.Bb4, 1], [44, N.D5, 1], [45, N.C5, 1], [46, N.Bb4, 1], [47, N.A4, 1],
    [48, N.Bb4, 1], [49, N.E4, 1], [50, N.G4, 1], [51, N.Bb4, 1], [52, N.D5, 1], [53, N.C5, 1], [54, N.Bb4, 1], [55, N.C5, 1],
    [56, N.A4, 1], [57, N.G4, 2], [59, N.F4, 4], [63, N.C4, 1],
    [64, N.A4, 1], [65, N.C4, 1], [66, N.F4, 1], [67, N.A4, 1], [68, N.D5, 1], [69, N.C5, 1], [70, N.A4, 1], [71, N.F4, 1],
    [72, N.A4, 1], [73, N.C4, 1], [74, N.F4, 1], [75, N.A4, 1], [76, N.D5, 1], [77, N.C5, 1], [78, N.A4, 1], [79, N.F4, 1],
    [80, N.A4, 1], [81, N.C4, 1], [82, N.F4, 1], [83, N.A4, 1], [84, N.D5, 1], [85, N.C5, 1], [86, N.A4, 1], [87, N.F4, 1],
    [88, N.D5, 4], [92, N.A4, 2], [94, N.F4, 2],
    [96, N.D4, 1], [97, N.Cs4, 1], [98, N.D4, 1], [99, N.E4, 1], [100, N.F4, 1], [101, N.E4, 1], [102, N.F4, 1], [103, N.G4, 1],
    [104, N.A4, 1], [105, N.Gs4, 1], [106, N.A4, 1], [107, N.Bb4, 1], [108, N.C5, 1], [109, N.B4, 1], [110, N.C5, 1], [111, N.Cs5, 1],
    [112, N.D5, 1], [113, N.Cs5, 1], [114, N.D5, 1], [115, N.Eb5, 1], [116, N.E5, 1], [117, N.D5, 1], [118, N.E5, 1], [119, N.F5, 1],
    [120, N.F5, 3], [124, N.C4, 1], [125, N.F4, 1], [126, N.G4, 2],
  ],
};

/**
 * Raymond Lefèvre - "Marche des gendarmes" (0:00..0:16 8-bar main theme in D major, 122 BPM, 16th-note grid, Marimba + Banjo, 50% echo)
 */
export const MARCHE_DES_GENDARMES_TRACK: Omit<MusicTrackSpec, 'id'> = {
  bpm: 122,
  stepsPerBeat: 4,
  leadInst: 'marimba',
  arpInst: 'banjo_chop',
  drumType: 'western',
  delayMix: 0.5,
  chords: [
    [N.D3, N.A3, N.D4, N.Fs4, N.A4],
    [N.D3, N.A3, N.D4, N.Fs4, N.A4],
    [N.G3, N.D3, N.B3, N.D4, N.G4],
    [N.D3, N.A3, N.D4, N.Fs4, N.A4],
    [N.D3, N.A3, N.D4, N.Fs4, N.A4],
    [N.D3, N.A3, N.D4, N.Fs4, N.A4],
    [N.E3, N.B3, N.E4, N.Gs4, N.B4],
    [N.A3, N.E3, N.Cs4, N.E4, N.G4],
    [N.D3, N.A3, N.D4, N.Fs4, N.A4],
    [N.D3, N.A3, N.D4, N.Fs4, N.A4],
    [N.G3, N.D3, N.B3, N.D4, N.G4],
    [N.B3, N.Fs3, N.D4, N.Fs4, N.B4],
    [N.E3, N.B3, N.E4, N.G4, N.B4],
    [N.D3, N.A3, N.D4, N.Fs4, N.A4],
    [N.A3, N.E3, N.Cs4, N.E4, N.G4],
    [N.D3, N.A3, N.D4, N.Fs4, N.A4],
  ],
  lead: [
    [0, N.A4, 4], [4, N.Fs4, 3], [7, N.G4, 1], [8, N.A4, 2], [10, N.Fs4, 2], [12, N.G4, 2], [14, N.A4, 2],
    [16, N.B4, 4], [20, N.D5, 3], [23, N.B4, 1], [24, N.A4, 6],
    [32, N.A4, 4], [36, N.Fs4, 2], [38, N.G4, 1], [39, N.Fs4, 1], [40, N.E4, 1], [41, N.D4, 1], [42, N.E4, 2], [44, N.Fs4, 2], [46, N.D4, 2],
    [48, N.Fs4, 2], [50, N.F4, 1], [51, N.E4, 3], [54, N.G4, 1], [55, N.Fs4, 1], [56, N.E4, 6],
    [64, N.A4, 4], [68, N.Fs4, 3], [71, N.G4, 1], [72, N.A4, 2], [74, N.Fs4, 2], [76, N.G4, 2], [78, N.A4, 2],
    [80, N.B4, 4], [84, N.D5, 3], [87, N.E5, 1], [88, N.Fs5, 6], [94, N.B4, 2],
    [96, N.E5, 2], [98, N.D5, 2], [100, N.Cs5, 2], [102, N.B4, 2], [104, N.A4, 2], [106, N.Fs4, 2], [108, N.D4, 2], [110, N.G4, 2],
    [112, N.Fs4, 4], [116, N.E4, 4], [120, N.D4, 6],
  ],
};

export const BUILTIN_MUSIC_PRESETS: Record<string, Omit<MusicTrackSpec, 'id'>> = {
  wheels: WHEELS_TRACK,
  lotto_zahlen: LOTTO_ZAHLEN_TRACK,
  meadow_folk: MEADOW_FOLK_TRACK,
  river_calm: RIVER_CALM_TRACK,
  canyon_western: CANYON_TRACK,
  marche_des_gendarmes: MARCHE_DES_GENDARMES_TRACK,
};

export const MAP_MUSIC_TRACKS: Record<MusicTrackId, MusicTrackSpec> = {
  meadow: { id: 'meadow', ...WHEELS_TRACK },
  river: { id: 'river', ...LOTTO_ZAHLEN_TRACK },
  canyon: { id: 'canyon', ...CANYON_TRACK, delayMix: 0.5 },
  frost: { id: 'frost', ...MARCHE_DES_GENDARMES_TRACK },
};

export function resolveAudioAssetUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  if (trimmed.startsWith('./') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return `${REMOTE_MUSIC_ASSETS_BASE}${trimmed}`;
}

function isValidChordsArray(chords: unknown): chords is readonly (readonly number[])[] {
  if (!Array.isArray(chords) || (chords.length !== 8 && chords.length !== 16)) return false;
  return chords.every(
    (bar) =>
      Array.isArray(bar) &&
      bar.length >= 2 &&
      bar.length <= 8 &&
      bar.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 24 && n <= 108)
  );
}

function isValidLeadArray(
  lead: unknown,
  totalSteps = 128
): lead is readonly (readonly [number, number, number])[] {
  if (!Array.isArray(lead) || lead.length === 0 || lead.length > 256) return false;
  return lead.every(
    (item) =>
      Array.isArray(item) &&
      item.length === 3 &&
      typeof item[0] === 'number' &&
      item[0] >= 0 &&
      item[0] < totalSteps &&
      typeof item[1] === 'number' &&
      item[1] >= 24 &&
      item[1] <= 108 &&
      typeof item[2] === 'number' &&
      item[2] > 0 &&
      item[2] <= totalSteps
  );
}

/**
 * Validates and resolves a remote music-config.json payload into safe per-map MusicTrackSpecs.
 * Falls back cleanly to built-in tracks whenever a field is omitted or malformed.
 */
export function parseRemoteMusicConfig(
  raw: unknown
): { baseGain: number; tracks: Partial<Record<MapId, MusicTrackSpec>> } | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  let baseGain = BASE_MUSIC_GAIN;
  if (typeof obj.baseGain === 'number' && Number.isFinite(obj.baseGain) && obj.baseGain > 0 && obj.baseGain <= 0.35) {
    baseGain = obj.baseGain;
  }

  const presetPool: Record<string, Omit<MusicTrackSpec, 'id'>> = { ...BUILTIN_MUSIC_PRESETS };
  if (obj.presets && typeof obj.presets === 'object') {
    for (const [presetName, pVal] of Object.entries(obj.presets as Record<string, unknown>)) {
      if (!pVal || typeof pVal !== 'object') continue;
      const p = pVal as Record<string, unknown>;
      const bpm = typeof p.bpm === 'number' && p.bpm >= 50 && p.bpm <= 240 ? p.bpm : null;
      const stepsPerBeat: 2 | 4 = p.stepsPerBeat === 4 ? 4 : 2;
      const totalSteps = stepsPerBeat === 4 ? 128 : 64;
      const leadInst = VALID_LEAD_INST.has(p.leadInst as LeadInstrument) ? (p.leadInst as LeadInstrument) : null;
      const arpInst = VALID_ARP_INST.has(p.arpInst as ArpInstrument) ? (p.arpInst as ArpInstrument) : null;
      const drumType = VALID_DRUM_TYPES.has(p.drumType as DrumType) ? (p.drumType as DrumType) : null;
      const audioUrl = typeof p.audioUrl === 'string' && p.audioUrl.trim() ? resolveAudioAssetUrl(p.audioUrl) : undefined;
      const audioVolume =
        typeof p.audioVolume === 'number' && p.audioVolume >= 0.05 && p.audioVolume <= 2
          ? p.audioVolume
          : undefined;
      const echo = typeof p.echo === 'boolean' ? p.echo : undefined;
      const delayMix =
        typeof p.delayMix === 'number' && Number.isFinite(p.delayMix) && p.delayMix >= 0 && p.delayMix <= 2
          ? p.delayMix
          : undefined;

      if (bpm && leadInst && arpInst && drumType && isValidChordsArray(p.chords) && isValidLeadArray(p.lead, totalSteps)) {
        presetPool[presetName] = {
          bpm,
          ...(stepsPerBeat === 4 ? { stepsPerBeat: 4 } : {}),
          leadInst,
          arpInst,
          drumType,
          chords: p.chords,
          lead: p.lead,
          ...(audioUrl ? { audioUrl } : {}),
          ...(audioVolume !== undefined ? { audioVolume } : {}),
          ...(echo !== undefined ? { echo } : {}),
          ...(delayMix !== undefined ? { delayMix } : {}),
        };
      }
    }
  }

  const tracks: Partial<Record<MapId, MusicTrackSpec>> = {};
  if (obj.maps && typeof obj.maps === 'object') {
    const mapsObj = obj.maps as Record<string, unknown>;
    for (const mapId of ALL_MAP_IDS) {
      const entry = mapsObj[mapId];
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;

      const fallbackBase = mapId === 'citadel' ? MAP_MUSIC_TRACKS.frost : MAP_MUSIC_TRACKS[mapId];
      const presetBase =
        typeof e.preset === 'string' && presetPool[e.preset] ? presetPool[e.preset] : fallbackBase;

      const bpm =
        typeof e.bpm === 'number' && e.bpm >= 50 && e.bpm <= 240 ? e.bpm : presetBase.bpm;
      const stepsPerBeat: 2 | 4 =
        e.stepsPerBeat === 4 || e.stepsPerBeat === 2
          ? e.stepsPerBeat
          : presetBase.stepsPerBeat === 4
            ? 4
            : 2;
      const totalSteps = stepsPerBeat === 4 ? 128 : 64;
      const leadInst = VALID_LEAD_INST.has(e.leadInst as LeadInstrument)
        ? (e.leadInst as LeadInstrument)
        : presetBase.leadInst;
      const arpInst = VALID_ARP_INST.has(e.arpInst as ArpInstrument)
        ? (e.arpInst as ArpInstrument)
        : presetBase.arpInst;
      const drumType = VALID_DRUM_TYPES.has(e.drumType as DrumType)
        ? (e.drumType as DrumType)
        : presetBase.drumType;
      const chords = isValidChordsArray(e.chords) ? e.chords : presetBase.chords;
      const lead = isValidLeadArray(e.lead, totalSteps) ? e.lead : presetBase.lead;
      const rawAudio =
        typeof e.audioUrl === 'string'
          ? e.audioUrl.trim()
          : presetBase.audioUrl || '';
      const audioUrl = rawAudio ? resolveAudioAssetUrl(rawAudio) : undefined;
      const audioVolume =
        typeof e.audioVolume === 'number' && e.audioVolume >= 0.05 && e.audioVolume <= 2
          ? e.audioVolume
          : presetBase.audioVolume;
      const echo = typeof e.echo === 'boolean' ? e.echo : presetBase.echo;
      const delayMix =
        typeof e.delayMix === 'number' && Number.isFinite(e.delayMix) && e.delayMix >= 0 && e.delayMix <= 2
          ? e.delayMix
          : presetBase.delayMix;

      tracks[mapId] = {
        id: mapId,
        bpm,
        ...(stepsPerBeat === 4 ? { stepsPerBeat: 4 } : {}),
        leadInst,
        arpInst,
        drumType,
        chords,
        lead,
        ...(audioUrl ? { audioUrl } : {}),
        ...(audioVolume !== undefined ? { audioVolume } : {}),
        ...(echo !== undefined ? { echo } : {}),
        ...(delayMix !== undefined ? { delayMix } : {}),
      };
    }
  }

  return { baseGain, tracks };
}

export class MusicService {
  private readonly host: HostBridge;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private fbBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private localEnabled: boolean;
  private ducked = false;
  private paused = false;
  private activeMapId: MapId | null = null;
  private step = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private unlockBound = false;
  private hiddenByVisibility = false;

  private baseGain = BASE_MUSIC_GAIN;
  private trackOverrides: Partial<Record<MapId, MusicTrackSpec>> = {};
  private audioEl: HTMLAudioElement | null = null;
  private activeAudioUrl: string | null = null;
  private decodedBuffers = new Map<string, AudioBuffer>();
  private bufferSource: AudioBufferSourceNode | null = null;
  private bufferGain: GainNode | null = null;
  private bufferLoadToken = 0;
  private failedAudioUrls = new Set<string>();
  private disposed = false;

  private readonly onVisibilityChange = () => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      this.hiddenByVisibility = true;
      this.clearLoop();
      this.pauseAudioElement();
      this.fadeMasterTo(0.0001, 0.03);
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (this.hiddenByVisibility) {
      this.hiddenByVisibility = false;
      if (this.activeMapId && !this.paused && this.canPlay()) {
        this.startCurrentMapPlayback();
      }
    }
  };

  private readonly onUserGestureUnlock = () => {
    if (this.audioEl && this.activeMapId && !this.paused && this.canPlay()) {
      this.audioEl.play().catch(() => {});
    }
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx.state === 'running') {
      this.detachUnlockListeners();
    }
  };

  constructor(host: HostBridge, enabled = true, options?: { autoSyncRemote?: boolean }) {
    this.host = host;
    this.localEnabled = enabled;
    this.hydrateCachedConfig();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (options?.autoSyncRemote !== false) {
      this.syncRemoteConfig().catch(() => {});
    }
  }

  isEnabled(): boolean {
    return this.localEnabled;
  }

  canPlay(): boolean {
    if (!this.localEnabled) return false;
    if (this.host.isSfxMuted?.()) return false;
    return typeof window !== 'undefined';
  }

  unlock(): void {
    if (!this.canPlay()) return;
    this.ensureCtx();
  }

  /**
   * Applies a validated remote or custom music config object directly (also persists to localStorage cache).
   */
  applyRemoteConfig(raw: unknown, persist = true): boolean {
    const parsed = parseRemoteMusicConfig(raw);
    if (!parsed) return false;
    this.baseGain = parsed.baseGain;
    this.trackOverrides = parsed.tracks;
    if (persist && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(MUSIC_CONFIG_CACHE_KEY, JSON.stringify(raw));
      } catch {
        // Ignore storage quota errors
      }
    }
    return true;
  }

  /**
   * Fetches latest music-config.json over the air from GitHub raw CDN (with local asset fallback)
   * so map melodies or optional .mp3/.ogg loops can be updated anytime without rebuilding AAB/APK.
   */
  async syncRemoteConfig(customFetch?: typeof fetch): Promise<boolean> {
    const fetchFn = customFetch ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    if (!fetchFn) return false;

    const urls = [
      `${REMOTE_MUSIC_CONFIG_URL}?t=${Date.now()}`,
      `${LOCAL_MUSIC_CONFIG_URL}?t=${Date.now()}`,
    ];

    for (const url of urls) {
      try {
        const res = await fetchFn(url, { cache: 'no-store' });
        if (!res || !res.ok) continue;
        const json = await res.json();
        if (this.disposed) return false;
        if (this.applyRemoteConfig(json, true)) {
          return true;
        }
      } catch {
        // Try fallback URL or keep cached/built-in tracks
      }
    }
    return false;
  }

  getResolvedTrack(mapId: MapId): MusicTrackSpec {
    const override = this.trackOverrides[mapId];
    if (override) return override;
    return mapId === 'citadel' ? MAP_MUSIC_TRACKS.frost : MAP_MUSIC_TRACKS[mapId];
  }

  playMap(mapId: MapId): void {
    this.clearLoop();
    this.stopAudioElement();
    this.activeMapId = mapId;
    this.paused = false;
    this.step = 0;

    if (!this.canPlay()) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    this.startCurrentMapPlayback();
  }

  pause(): void {
    this.paused = true;
    this.clearLoop();
    this.pauseAudioElement();
    this.fadeMasterTo(0.0001, 0.04);
  }

  resume(): void {
    this.paused = false;
    if (!this.activeMapId || !this.canPlay()) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    this.startCurrentMapPlayback(true);
  }

  stop(): void {
    this.clearLoop();
    this.stopAudioElement();
    this.activeMapId = null;
    this.paused = false;
    this.ducked = false;
    this.fadeMasterTo(0.0001, 0.04);
  }

  setDucked(ducked: boolean): void {
    this.ducked = ducked;
    if (!this.paused && this.canPlay()) {
      this.fadeMasterTo(this.getTargetGain(), 0.08);
      this.syncAudioElementVolume();
    }
  }

  setEnabled(enabled: boolean): void {
    this.localEnabled = enabled;
    if (!this.canPlay()) {
      this.clearLoop();
      this.pauseAudioElement();
      this.fadeMasterTo(0.0001, 0.04);
      return;
    }
    if (this.activeMapId && !this.paused) {
      if (typeof document !== 'undefined' && document.hidden) return;
      this.startCurrentMapPlayback(true);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.stop();
    this.detachUnlockListeners();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.master = null;
      this.dryBus = null;
      this.wetBus = null;
      this.fbBus = null;
      this.noiseBuf = null;
    }
  }

  private hydrateCachedConfig(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(MUSIC_CONFIG_CACHE_KEY);
      if (raw) {
        this.applyRemoteConfig(JSON.parse(raw), false);
      }
    } catch {
      // Ignore corrupted local cache
    }
  }

  private startCurrentMapPlayback(isResume = false): void {
    if (!this.activeMapId) return;
    const track = this.getResolvedTrack(this.activeMapId);

    // Optional external .mp3 / .ogg loop mode (decoded into Web Audio AudioBufferSourceNode for 0ms gapless looping)
    if (track.audioUrl && !this.failedAudioUrls.has(track.audioUrl) && (typeof fetch === 'function' || typeof Audio !== 'undefined')) {
      this.clearLoop();
      this.fadeMasterTo(0.0001, 0.03);
      this.startAudioElement(track, isResume);
      return;
    }

    this.stopAudioElement();
    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return;
    this.syncEchoBusForTrack(track);

    if (isResume) {
      this.fadeMasterTo(this.getTargetGain(), 0.08);
    } else {
      const now = ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(0.0001, now);
      this.master.gain.linearRampToValueAtTime(this.getTargetGain(), now + 0.25);
      this.tick();
    }
    this.clearLoop();
    this.startLoop();
  }

  private startAudioElement(track: MusicTrackSpec, isResume: boolean): void {
    const url = track.audioUrl;
    if (!url) return;

    const ctx = this.ensureCtx();
    if (ctx && typeof fetch === 'function') {
      if (isResume && this.bufferSource && this.activeAudioUrl === url) {
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        this.syncAudioElementVolume();
        return;
      }
      this.stopBufferSourceOnly();
      this.activeAudioUrl = url;
      const cached = this.decodedBuffers.get(url);
      if (cached) {
        this.playDecodedBuffer(ctx, cached, url);
        return;
      }
      const token = ++this.bufferLoadToken;
      fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.arrayBuffer();
        })
        .then((ab) => ctx.decodeAudioData(ab))
        .then((audioBuf) => {
          this.decodedBuffers.set(url, audioBuf);
          if (this.disposed || token !== this.bufferLoadToken || this.paused || !this.canPlay()) return;
          if (!this.activeMapId || this.getResolvedTrack(this.activeMapId).audioUrl !== url) return;
          this.playDecodedBuffer(ctx, audioBuf, url);
        })
        .catch(() => {
          this.failedAudioUrls.add(url);
          if (token === this.bufferLoadToken && this.activeMapId && !this.paused && this.canPlay()) {
            this.stopAudioElement();
            this.startCurrentMapPlayback(false);
          }
        });
      return;
    }

    if (typeof Audio === 'undefined') return;
    try {
      if (!this.audioEl || this.activeAudioUrl !== url) {
        this.stopAudioElement();
        const el = new Audio(url);
        el.loop = true;
        el.preload = 'auto';
        el.crossOrigin = 'anonymous';
        el.onerror = () => {
          this.failedAudioUrls.add(url);
          this.stopAudioElement();
          if (this.activeMapId && !this.paused && this.canPlay()) {
            this.startCurrentMapPlayback(false);
          }
        };
        this.audioEl = el;
        this.activeAudioUrl = url;
      } else if (!isResume) {
        this.audioEl.currentTime = 0;
      }

      this.syncAudioElementVolume();
      this.audioEl.play().catch(() => {
        this.attachUnlockListeners();
      });
    } catch {
      this.failedAudioUrls.add(url);
      this.stopAudioElement();
      this.startCurrentMapPlayback(false);
    }
  }

  private playDecodedBuffer(ctx: AudioContext, buf: AudioBuffer, url: string): void {
    this.stopBufferSourceOnly();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = ctx.createGain();
    src.connect(g);
    g.connect(ctx.destination);
    this.bufferSource = src;
    this.bufferGain = g;
    this.activeAudioUrl = url;
    this.syncAudioElementVolume();
    src.start(0);
  }

  private stopBufferSourceOnly(): void {
    if (this.bufferSource) {
      try {
        this.bufferSource.stop();
        this.bufferSource.disconnect();
      } catch {}
      this.bufferSource = null;
    }
    if (this.bufferGain) {
      try {
        this.bufferGain.disconnect();
      } catch {}
      this.bufferGain = null;
    }
  }

  private syncAudioElementVolume(): void {
    if (!this.activeMapId) return;
    const track = this.getResolvedTrack(this.activeMapId);
    const mult = track.audioVolume ?? 1.0;
    const targetVol = Math.max(0, Math.min(1, this.getTargetGain() * 2.2 * mult));
    if (this.bufferGain && this.ctx) {
      try {
        this.bufferGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.05);
      } catch {
        this.bufferGain.gain.value = targetVol;
      }
    }
    if (this.audioEl) {
      this.audioEl.volume = targetVol;
    }
  }

  private pauseAudioElement(): void {
    if (this.bufferGain && this.ctx) {
      try {
        this.bufferGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
      } catch {}
    }
    if (this.audioEl) {
      try {
        this.audioEl.pause();
      } catch {}
    }
  }

  private stopAudioElement(): void {
    this.bufferLoadToken++;
    this.stopBufferSourceOnly();
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.src = '';
      } catch {}
      this.audioEl = null;
    }
    this.activeAudioUrl = null;
  }

  private getTargetGain(): number {
    return this.ducked ? this.baseGain * DUCK_MULTIPLIER : this.baseGain;
  }

  private fadeMasterTo(target: number, timeConstant: number): void {
    if (this.master && this.ctx) {
      try {
        this.master.gain.setTargetAtTime(target, this.ctx.currentTime, timeConstant);
      } catch {
        // Ignore restricted audio state
      }
    }
  }

  private attachUnlockListeners(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    window.addEventListener('pointerdown', this.onUserGestureUnlock, { passive: true });
    window.addEventListener('keydown', this.onUserGestureUnlock, { passive: true });
  }

  private detachUnlockListeners(): void {
    if (!this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = false;
    window.removeEventListener('pointerdown', this.onUserGestureUnlock);
    window.removeEventListener('keydown', this.onUserGestureUnlock);
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!Ctor) return null;
      try {
        const ctx: AudioContext = new Ctor();
        const master = ctx.createGain();
        master.gain.value = 0.0001;

        const warmth = ctx.createBiquadFilter();
        warmth.type = 'lowpass';
        warmth.frequency.value = 3400;
        warmth.Q.value = 0.6;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 3;

        const dryBus = ctx.createGain();
        dryBus.gain.value = 1;

        const delay = ctx.createDelay(1.0);
        delay.delayTime.value = 0.31;
        const delayLp = ctx.createBiquadFilter();
        delayLp.type = 'lowpass';
        delayLp.frequency.value = 1900;
        const fb = ctx.createGain();
        fb.gain.value = 0.28;
        const wet = ctx.createGain();
        wet.gain.value = 0.26;

        dryBus.connect(master);
        dryBus.connect(delay);
        delay.connect(delayLp);
        delayLp.connect(fb);
        fb.connect(delay);
        delayLp.connect(wet);
        wet.connect(master);

        master.connect(warmth);
        warmth.connect(comp);
        comp.connect(ctx.destination);

        const len = Math.max(1, Math.floor(ctx.sampleRate * 0.25));
        const noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

        this.ctx = ctx;
        this.master = master;
        this.dryBus = dryBus;
        this.wetBus = wet;
        this.fbBus = fb;
        this.noiseBuf = noiseBuf;
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      this.attachUnlockListeners();
    } else {
      this.detachUnlockListeners();
    }
    return this.ctx;
  }

  private syncEchoBusForTrack(track: MusicTrackSpec): void {
    if (!this.ctx || !this.wetBus || !this.fbBus) return;
    const mix = track.echo === false ? 0 : (track.delayMix ?? 1);
    const wetGain = 0.26 * mix;
    const fbGain = mix > 0 ? 0.28 : 0;
    const now = this.ctx.currentTime;
    try {
      this.wetBus.gain.cancelScheduledValues(now);
      this.wetBus.gain.setValueAtTime(wetGain, now);
      this.fbBus.gain.cancelScheduledValues(now);
      this.fbBus.gain.setValueAtTime(fbGain, now);
    } catch {
      this.wetBus.gain.value = wetGain;
      this.fbBus.gain.value = fbGain;
    }
  }

  private startLoop(): void {
    if (!this.activeMapId || this.timer) return;
    const track = this.getResolvedTrack(this.activeMapId);
    const spb = track.stepsPerBeat === 4 ? 4 : 2;
    const stepMs = (60 / track.bpm / spb) * 1000;
    this.timer = setInterval(() => this.tick(), stepMs);
  }

  private clearLoop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private tick(): void {
    if (!this.activeMapId || this.paused || !this.ctx || !this.dryBus) return;
    if (this.ctx.state !== 'running') return;

    const track = this.getResolvedTrack(this.activeMapId);
    const spb = track.stepsPerBeat === 4 ? 4 : 2;
    const totalSteps = spb === 4 ? 128 : 64;
    const stepDur = 60 / track.bpm / spb;
    const t = this.ctx.currentTime + 0.02;
    const s = this.step % totalSteps;

    // 1. Lead voice
    const leadGate =
      track.leadInst === 'marimba'
        ? spb === 4
          ? 0.88
          : 0.84
        : track.leadInst === 'accordion'
          ? 0.85
          : 0.94;
    for (const [noteStep, nMidi, lenSteps] of track.lead) {
      if (noteStep === s) {
        this.playVoice(track.leadInst, midi(nMidi), t, lenSteps * stepDur * leadGate);
      }
    }

    if (spb === 4) {
      // 16th-note grid (128 steps = 16 half-bars of 8 sixteenths each, matching preview player 1:1)
      const halfBar = Math.floor(s / 8);
      const stepInHalf = s % 8;
      const chord = track.chords[halfBar % track.chords.length];
      const durMult = 1.7;

      // 2. Accompaniment on 2-beat half-bars
      if (track.arpInst === 'harp') {
        if (stepInHalf % 2 === 0) {
          const arpNote = chord[(stepInHalf / 2) % chord.length];
          this.playVoice('harp', midi(arpNote), t, stepDur * 2.2, 0.13);
        }
        if (stepInHalf === 0) {
          this.playVoice('pad', midi(chord[0] + 12), t, stepDur * 7.5, 0.08);
        }
      } else if (track.arpInst === 'lute') {
        if (stepInHalf % 2 === 0) {
          const idx = Math.floor(stepInHalf / 2) % chord.length;
          this.playVoice('lute', midi(chord[idx]), t, stepDur * 2.4, 0.13);
        }
      } else if (track.arpInst === 'banjo_chop') {
        if (stepInHalf === 2 || stepInHalf === 6) {
          for (const c of chord.slice(2)) {
            this.playVoice('banjo', midi(c), t, stepDur * 1.15, 0.065);
          }
        }
      } else if (track.arpInst === 'oompah') {
        if (stepInHalf === 2 || stepInHalf === 6) {
          for (const c of chord.slice(2)) {
            this.playVoice('accordion', midi(c), t, stepDur * 1.2, 0.055);
          }
        }
      } else if (track.arpInst === 'oud_arp') {
        if (stepInHalf === 0 || stepInHalf === 3 || stepInHalf === 6) {
          const idx = stepInHalf === 0 ? 1 : stepInHalf === 3 ? 2 : 3;
          this.playVoice('lute', midi(chord[idx % chord.length]), t, stepDur * (1.3 * durMult), 0.14);
        }
      }

      // 3. Bouncy alternating bass on quarter beats 0 and 4
      if (stepInHalf === 0 || stepInHalf === 4) {
        const raw = (stepInHalf === 0 ? chord[0] : chord[1]) - 12;
        const bNote = raw < 41 ? raw + 12 : raw;
        this.playBass(midi(bNote), t, stepDur * 3.1, 0.2);
      }

      // 4. Crisp percussion on quarter beats (0, 4) and eighth off-beats (2, 6)
      if (track.drumType === 'western') {
        if (stepInHalf === 0) this.kick(t, 145, 52, 0.16, 0.11);
        if (stepInHalf === 4) this.shaker(t, 0.065, 2900);
        if (stepInHalf === 2 || stepInHalf === 6) this.kick(t, 920, 760, 0.04, 0.03);
      } else if (track.drumType === 'polka') {
        if (stepInHalf === 0) this.kick(t, 155, 55, 0.17, 0.12);
        if (stepInHalf === 4) {
          this.kick(t, 280, 130, 0.08, 0.06);
          this.shaker(t, 0.055);
        }
        if (stepInHalf === 2 || stepInHalf === 6) this.shaker(t, 0.032);
      } else {
        if (stepInHalf === 0) this.kick(t, 130, 52, 0.14);
        if (stepInHalf === 4) this.shaker(t, 0.042);
        if (stepInHalf === 2 || stepInHalf === 6) this.shaker(t, 0.022);
      }

      this.step = (this.step + 1) % totalSteps;
      return;
    }

    const bar = Math.floor(s / 8);
    const stepInBar = s % 8;
    const chord = track.chords[bar % track.chords.length];

    // 2. Arpeggio / chord accompaniment
    if (track.arpInst === 'harp') {
      const arpNote = chord[stepInBar % chord.length];
      this.playVoice('harp', midi(arpNote), t, stepDur * 1.4, 0.14);
      if (stepInBar === 0) {
        this.playVoice('pad', midi(chord[0] + 12), t, stepDur * 7.5, 0.09);
      }
    } else if (track.arpInst === 'lute') {
      if (stepInBar % 2 === 0) {
        const idx = Math.floor(stepInBar / 2) % chord.length;
        this.playVoice('lute', midi(chord[idx]), t, stepDur * 1.6, 0.14);
      }
    } else if (track.arpInst === 'oud_arp') {
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6) {
        const idx = stepInBar === 0 ? 1 : stepInBar === 3 ? 2 : 3;
        this.playVoice('lute', midi(chord[idx % chord.length]), t, stepDur * 1.3, 0.14);
      }
    } else if (track.arpInst === 'banjo_chop') {
      if (stepInBar === 2 || stepInBar === 6) {
        for (const c of chord.slice(2)) {
          this.playVoice('banjo', midi(c), t, stepDur * 0.68, 0.065);
        }
      }
    } else if (track.arpInst === 'oompah') {
      if (stepInBar === 2 || stepInBar === 6) {
        for (const c of chord.slice(2)) {
          this.playVoice('accordion', midi(c), t, stepDur * 0.72, 0.055);
        }
      }
    }

    // 3. Warm Bass
    if (track.drumType === 'western') {
      if (stepInBar === 0 || stepInBar === 4 || stepInBar === 7) {
        const raw =
          stepInBar === 4
            ? chord[1] - 12
            : stepInBar === 7
              ? chord[0] - 5
              : chord[0] - 12;
        const bNote = raw < 43 ? raw + 12 : raw;
        this.playBass(midi(bNote), t, stepDur * (stepInBar === 7 ? 0.75 : 1.45), 0.2);
      }
    } else if (track.drumType === 'polka') {
      if (stepInBar === 0 || stepInBar === 4) {
        const raw = (stepInBar === 0 ? chord[0] : chord[1]) - 12;
        const bNote = raw < 43 ? raw + 12 : raw;
        this.playBass(midi(bNote), t, stepDur * 1.45, 0.2);
      }
    } else if (track.drumType === 'darbuka') {
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 4 || stepInBar === 6) {
        this.playBass(midi(chord[0] - 12), t, stepDur * (stepInBar === 4 ? 1.5 : 1.1), 0.18);
      }
    } else if (stepInBar === 0 || stepInBar === 4) {
      const bNote = stepInBar === 0 ? chord[0] - 12 : chord[1] - 12;
      this.playBass(midi(bNote), t, stepDur * 3.2, 0.16);
    }

    // 4. Soft Percussion
    this.playDrum(track.drumType, stepInBar, t);

    this.step = (this.step + 1) % 64;
  }

  private playVoice(kind: VoiceKind, freq: number, t: number, dur: number, gainOverride?: number): void {
    const ctx = this.ctx;
    const dest = this.dryBus;
    if (!ctx || !dest) return;

    if (kind === 'flute' || kind === 'ocarina') {
      const vol = gainOverride ?? (kind === 'flute' ? 0.2 : 0.17);
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const g = ctx.createGain();
      const h2G = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, t);
      h2G.gain.value = kind === 'flute' ? 0.18 : 0.08;

      lfo.frequency.value = 5.2;
      lfoG.gain.value = freq * 0.006;
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(0.06, dur * 0.2));
      g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.06, dur * 0.72));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(g);
      osc2.connect(h2G);
      h2G.connect(g);
      g.connect(dest);

      lfo.start(t);
      osc.start(t);
      osc2.start(t);
      lfo.stop(t + dur + 0.04);
      osc.stop(t + dur + 0.04);
      osc2.stop(t + dur + 0.04);
    } else if (kind === 'lute' || kind === 'harp' || kind === 'oud') {
      const vol = gainOverride ?? (kind === 'oud' ? 0.22 : 0.16);
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = kind === 'oud' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(kind === 'oud' ? freq * 0.992 : freq, t);
      if (kind === 'oud') {
        osc.frequency.exponentialRampToValueAtTime(freq, t + 0.035);
      }

      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(kind === 'harp' ? 3200 : 2400, t);
      flt.frequency.exponentialRampToValueAtTime(480, t + Math.min(dur, 0.36));

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.18, dur));

      osc.connect(flt);
      flt.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + Math.max(0.22, dur + 0.04));
    } else if (kind === 'marimba') {
      const vol = gainOverride ?? 0.22;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g1 = ctx.createGain();
      const g2 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 4, t);

      g1.gain.setValueAtTime(0.0001, t);
      g1.gain.linearRampToValueAtTime(vol, t + 0.006);
      g1.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.14, dur * 1.15));

      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.linearRampToValueAtTime(vol * 0.35, t + 0.005);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);

      osc1.connect(g1);
      g1.connect(dest);
      osc2.connect(g2);
      g2.connect(dest);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + Math.max(0.18, dur * 1.25));
      osc2.stop(t + 0.12);
    } else if (kind === 'banjo') {
      const vol = gainOverride ?? 0.08;
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2800, t);
      flt.frequency.exponentialRampToValueAtTime(650, t + Math.max(0.06, dur));

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.06, dur));

      osc.connect(flt);
      flt.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + Math.max(0.09, dur + 0.02));
    } else if (kind === 'accordion') {
      const vol = gainOverride ?? 0.17;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 1.004, t);

      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2400, t);
      flt.Q.value = 1.2;

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.02, dur * 0.72));
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.06, dur));

      osc1.connect(flt);
      osc2.connect(flt);
      flt.connect(g);
      g.connect(dest);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + Math.max(0.09, dur + 0.03));
      osc2.stop(t + Math.max(0.09, dur + 0.03));
    } else if (kind === 'pad') {
      const vol = gainOverride ?? 0.08;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 1.003, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.22);
      g.gain.setValueAtTime(vol * 0.9, t + Math.max(0.25, dur - 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc1.connect(g);
      osc2.connect(g);
      g.connect(dest);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + dur + 0.05);
      osc2.stop(t + dur + 0.05);
    }
  }

  private playBass(freq: number, t: number, dur: number, vol: number): void {
    const ctx = this.ctx;
    const dest = this.dryBus;
    if (!ctx || !dest) return;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    flt.type = 'lowpass';
    flt.frequency.value = 340;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  private playDrum(type: DrumType, stepInBar: number, t: number): void {
    if (type === 'folk') {
      if (stepInBar === 0 || stepInBar === 4) this.kick(t, 130, 52, 0.14);
      if (stepInBar % 2 === 1) this.shaker(t, 0.025);
      if (stepInBar === 2 || stepInBar === 6) this.shaker(t, 0.04);
    } else if (type === 'water') {
      if (stepInBar === 0) this.kick(t, 110, 48, 0.1);
      if (stepInBar === 3 || stepInBar === 7) this.shaker(t, 0.02);
    } else if (type === 'darbuka') {
      if (stepInBar === 0 || stepInBar === 3) this.kick(t, 165, 58, 0.19);
      if (stepInBar === 2 || stepInBar === 4 || stepInBar === 6 || stepInBar === 7) {
        this.kick(t, 340, 140, 0.09, 0.07);
      }
    } else if (type === 'western') {
      if (stepInBar === 0 || stepInBar === 4) this.kick(t, 145, 52, 0.16, 0.11);
      if (stepInBar === 2 || stepInBar === 6) this.shaker(t, 0.065, 2900);
      if (stepInBar === 1 || stepInBar === 3 || stepInBar === 5 || stepInBar === 7) {
        this.kick(t, 920, 760, 0.045, 0.03);
      }
    } else if (type === 'polka') {
      if (stepInBar === 0 || stepInBar === 4) this.kick(t, 155, 55, 0.17, 0.12);
      if (stepInBar === 2 || stepInBar === 6) {
        this.kick(t, 280, 130, 0.07, 0.06);
        this.shaker(t, 0.055);
      }
      if (stepInBar % 2 === 1) this.shaker(t, 0.024);
    }
  }

  private kick(t: number, f1: number, f2: number, vol: number, len = 0.14): void {
    const ctx = this.ctx;
    const dest = this.dryBus;
    if (!ctx || !dest) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f1, t);
    osc.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + len + 0.03);
  }

  private shaker(t: number, vol: number, freq = 6200): void {
    const ctx = this.ctx;
    const dest = this.dryBus;
    if (!ctx || !dest || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(t);
    src.stop(t + 0.065);
  }
}
