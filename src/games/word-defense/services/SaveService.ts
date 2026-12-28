import { MAPS_CONFIG } from '../config/maps.config';
import { GameSaveData, HostBridge, MapId } from '../types/game.types';

const SCHEMA_VERSION = 1;
const STORAGE_PREFIX = 'myduo_game_word_defense_';
const CLOUD_DOC_ID = 'word_defense';

export function createDefaultSaveData(): GameSaveData {
  const mapRecords = {} as Record<MapId, { bestWave: number; stars: number; victories: number }>;
  for (const m of MAPS_CONFIG) {
    mapRecords[m.id] = { bestWave: 0, stars: 0, victories: 0 };
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    metaCoins: 0,
    totalGoldEarned: 0,
    totalWordsTranslated: 0,
    bestStreak: 0,
    mapRecords,
    discoveredTowers: ['archer', 'cannon', 'magic', 'lightning'],
    discoveredEnemies: ['basic'],
    upgrades: {
      start_gold: 0,
      tower_damage: 0,
      word_gold: 0,
      house_fortify: 0,
      slowmo_bonus: 0,
    },
    achievements: [],
    settings: {
      soundEnabled: true,
      speakWordOnCorrect: true,
      useBuiltInKeyboard: true,
    },
  };
}

export function sanitizeSaveData(raw: any): GameSaveData {
  const base = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') return base;

  base.metaCoins = Math.max(0, Math.floor(Number(raw.metaCoins) || 0));
  base.totalGoldEarned = Math.max(0, Math.floor(Number(raw.totalGoldEarned) || 0));
  base.totalWordsTranslated = Math.max(0, Math.floor(Number(raw.totalWordsTranslated) || 0));
  base.bestStreak = Math.max(0, Math.floor(Number(raw.bestStreak) || 0));

  if (raw.mapRecords && typeof raw.mapRecords === 'object') {
    for (const m of MAPS_CONFIG) {
      const rec = raw.mapRecords[m.id];
      if (rec && typeof rec === 'object') {
        base.mapRecords[m.id] = {
          bestWave: Math.max(0, Math.min(20, Math.floor(Number(rec.bestWave) || 0))),
          stars: Math.max(0, Math.min(3, Math.floor(Number(rec.stars) || 0))),
          victories: Math.max(0, Math.floor(Number(rec.victories) || 0)),
        };
      }
    }
  }

  if (Array.isArray(raw.discoveredTowers)) {
    const s = new Set([...base.discoveredTowers, ...raw.discoveredTowers.map(String)]);
    base.discoveredTowers = Array.from(s);
  }
  if (Array.isArray(raw.discoveredEnemies)) {
    const s = new Set([...base.discoveredEnemies, ...raw.discoveredEnemies.map(String)]);
    base.discoveredEnemies = Array.from(s);
  }
  if (raw.upgrades && typeof raw.upgrades === 'object') {
    for (const key of Object.keys(base.upgrades)) {
      base.upgrades[key] = Math.max(0, Math.min(10, Math.floor(Number(raw.upgrades[key]) || 0)));
    }
  }
  if (Array.isArray(raw.achievements)) {
    base.achievements = Array.from(new Set(raw.achievements.map(String)));
  }
  if (raw.settings && typeof raw.settings === 'object') {
    base.settings = {
      soundEnabled: raw.settings.soundEnabled !== false,
      speakWordOnCorrect: raw.settings.speakWordOnCorrect !== false,
      useBuiltInKeyboard: raw.settings.useBuiltInKeyboard !== false,
    };
  }

  return base;
}

export function mergeSaveData(localRaw: GameSaveData, cloudRaw: GameSaveData): GameSaveData {
  const local = sanitizeSaveData(localRaw);
  const cloud = sanitizeSaveData(cloudRaw);
  const merged = createDefaultSaveData();

  merged.metaCoins = Math.max(local.metaCoins, cloud.metaCoins);
  merged.totalGoldEarned = Math.max(local.totalGoldEarned, cloud.totalGoldEarned);
  merged.totalWordsTranslated = Math.max(local.totalWordsTranslated, cloud.totalWordsTranslated);
  merged.bestStreak = Math.max(local.bestStreak, cloud.bestStreak);

  for (const m of MAPS_CONFIG) {
    const lr = local.mapRecords[m.id];
    const cr = cloud.mapRecords[m.id];
    merged.mapRecords[m.id] = {
      bestWave: Math.max(lr.bestWave, cr.bestWave),
      stars: Math.max(lr.stars, cr.stars),
      victories: Math.max(lr.victories, cr.victories),
    };
  }

  merged.discoveredTowers = Array.from(new Set([...local.discoveredTowers, ...cloud.discoveredTowers]));
  merged.discoveredEnemies = Array.from(new Set([...local.discoveredEnemies, ...cloud.discoveredEnemies]));

  for (const key of Object.keys(merged.upgrades)) {
    merged.upgrades[key] = Math.max(local.upgrades[key] || 0, cloud.upgrades[key] || 0);
  }
  merged.achievements = Array.from(new Set([...local.achievements, ...cloud.achievements]));
  merged.settings = { ...local.settings };

  return merged;
}

export class SaveService {
  private readonly host: HostBridge;
  private cloudSyncTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(host: HostBridge) {
    this.host = host;
  }

  private getStorageKey(): string {
    const uid = this.host.getEffectiveUserId?.() || 'guest';
    return `${STORAGE_PREFIX}${uid}`;
  }

  loadLocal(): GameSaveData {
    try {
      if (typeof localStorage === 'undefined') return createDefaultSaveData();
      const raw = localStorage.getItem(this.getStorageKey());
      if (!raw) return createDefaultSaveData();
      return sanitizeSaveData(JSON.parse(raw));
    } catch {
      return createDefaultSaveData();
    }
  }

  saveLocal(data: GameSaveData): boolean {
    try {
      if (typeof localStorage === 'undefined') return false;
      const clean = sanitizeSaveData(data);
      localStorage.setItem(this.getStorageKey(), JSON.stringify(clean));
      return true;
    } catch {
      return false;
    }
  }

  async syncFromCloud(): Promise<GameSaveData> {
    const local = this.loadLocal();
    const user = this.host.getCurrentUser?.();
    if (!user || !user.id || !this.host.loadCloudGameData) return local;
    try {
      const remote = await this.host.loadCloudGameData(String(user.id), CLOUD_DOC_ID);
      if (!remote) return local;
      const merged = mergeSaveData(local, sanitizeSaveData(remote));
      this.saveLocal(merged);
      return merged;
    } catch {
      return local;
    }
  }

  private pendingCloudSave: { userId: string; data: GameSaveData } | null = null;

  scheduleCloudSave(data: GameSaveData): void {
    const clean = sanitizeSaveData(data);
    this.saveLocal(clean);
    const user = this.host.getCurrentUser?.();
    if (!user || !user.id || !this.host.saveCloudGameData) return;

    this.pendingCloudSave = { userId: String(user.id), data: clean };
    if (this.cloudSyncTimer) clearTimeout(this.cloudSyncTimer);
    this.cloudSyncTimer = setTimeout(() => {
      this.cloudSyncTimer = null;
      const pending = this.pendingCloudSave;
      this.pendingCloudSave = null;
      if (pending) {
        this.host.saveCloudGameData?.(pending.userId, CLOUD_DOC_ID, pending.data).catch(() => {});
      }
    }, 1200);
  }

  dispose(): void {
    if (this.cloudSyncTimer) {
      clearTimeout(this.cloudSyncTimer);
      this.cloudSyncTimer = null;
    }
    if (this.pendingCloudSave) {
      const pending = this.pendingCloudSave;
      this.pendingCloudSave = null;
      this.host.saveCloudGameData?.(pending.userId, CLOUD_DOC_ID, pending.data).catch(() => {});
    }
  }
}
