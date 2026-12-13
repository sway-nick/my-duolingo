export type MapId = 'meadow' | 'river' | 'canyon' | 'frost' | 'citadel';

export type BaseTowerId = 'archer' | 'cannon' | 'magic' | 'lightning';

export type MasterTowerId =
  | 'crossbow'
  | 'sniper'
  | 'flame_bow'
  | 'big_mortar'
  | 'flamethrower'
  | 'shock_cannon'
  | 'frost_spire'
  | 'arcane_beam'
  | 'hex_tower'
  | 'chain_storm'
  | 'tesla_coil'
  | 'chrono_beacon';

export type TowerId = BaseTowerId | MasterTowerId;

export type EnemyTypeId =
  | 'basic'
  | 'fast'
  | 'tank'
  | 'swarm'
  | 'flying'
  | 'healer'
  | 'shield'
  | 'elite'
  | 'miniboss'
  | 'finalboss';

export type AttackKind =
  | 'projectile'
  | 'aoe'
  | 'slow'
  | 'chain'
  | 'burn'
  | 'armor_shred'
  | 'stun'
  | 'beam_ramp'
  | 'aura_pulse'
  | 'buff_ally';

export type GameStatus = 'menu' | 'playing' | 'paused' | 'victory' | 'defeat';

export interface Vec2 {
  x: number;
  y: number;
}

export interface TowerSlotConfig {
  id: string;
  /** Normalized 0..1 coordinates in virtual map space */
  x: number;
  y: number;
  /** Precomputed nearest normalized progress 0..1 along the enemy path */
  pathProgress: number;
}

export interface MapProp {
  kind:
    | 'tree'
    | 'pine'
    | 'bush'
    | 'rock'
    | 'big_rock'
    | 'mountain'
    | 'mesa'
    | 'cactus'
    | 'flower'
    | 'mushroom'
    | 'crystal'
    | 'brazier'
    | 'bridge'
    | 'ruin'
    | 'stump'
    | 'pond';
  x: number;
  y: number;
  scale?: number;
  variant?: number;
}

export interface MapBiomePalette {
  grassBg: number;
  grassPatch: number;
  pathOuter: number;
  pathInner: number;
  pathCobble: number;
  water: number;
  waterFoam: number;
  treePrimary: number;
  treeSecondary: number;
  trunk: number;
  rock: number;
  portalColor: number;
  accentColor: number;
}

export interface MapConfig {
  id: MapId;
  difficultyStars: 1 | 2 | 3 | 4 | 5;
  difficultyMultiplier: number;
  victoryXpReward: number;
  finalBossMultiplier: number;
  finalBossArmorBonus: number;
  finalBossTowerStrikeInterval?: number;
  waypoints: Vec2[];
  paths: Vec2[][];
  slots: TowerSlotConfig[];
  waterPolygons?: Vec2[][];
  props: MapProp[];
  palette: MapBiomePalette;
}

export interface TowerDef {
  id: TowerId;
  archetype: BaseTowerId;
  tier: 1 | 2 | 3;
  parentId?: TowerId;
  branchChildren?: MasterTowerId[];
  cost: number;
  range: number;
  damage: number;
  fireRate: number; // attacks per second
  attackKind: AttackKind;
  canHitFlying: boolean;
  splashRadius?: number;
  slowFactor?: number;
  slowDuration?: number;
  burnDps?: number;
  burnDuration?: number;
  armorShred?: number;
  armorShredDuration?: number;
  stunDuration?: number;
  chainCount?: number;
  chainRange?: number;
  beamMaxMultiplier?: number;
  auraBuffRate?: number; // e.g. 0.22 => +22% attack speed to nearby towers
  projectileSpeed?: number;
  color: number;
  accentColor: number;
  icon: string;
}

export interface TowerInstance {
  uid: string;
  slotId: string;
  defId: TowerId;
  archetype: BaseTowerId;
  level: 1 | 2 | 3;
  x: number;
  y: number;
  pathProgress: number;
  totalInvestedGold: number;
  cooldown: number;
  targetUid: string | null;
  aimAngle: number;
  beamTargetUid: string | null;
  beamRampTime: number;
  buffSpeedMultiplier: number;
  fireFlash: number;
}

export interface EnemyDef {
  id: EnemyTypeId;
  hp: number;
  speed: number; // pixels per second in 540x900 virtual space
  armor: number; // 0..0.75 physical mitigation
  shieldMax: number;
  killGold: number;
  scoreValue: number;
  baseDamage: number;
  isFlying: boolean;
  isBoss: boolean;
  healPerSec?: number;
  healRadius?: number;
  radius: number;
  color: number;
  accentColor: number;
}

export interface EnemyInstance {
  uid: string;
  typeId: EnemyTypeId;
  pathIndex: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  baseSpeed: number;
  baseArmor: number;
  progress: number; // 0..1 along path
  x: number;
  y: number;
  vx: number;
  vy: number;
  slowMultiplier: number;
  slowTimer: number;
  burnDps: number;
  burnTimer: number;
  armorShred: number;
  armorShredTimer: number;
  stunTimer: number;
  stunImmuneTimer: number;
  hitFlash: number;
  walkPhase: number;
  healTickAccum: number;
  towerStrikeTimer: number;
  rewardClaimed: boolean;
  isBoss: boolean;
  isFlying: boolean;
  baseDamage: number;
  killGold: number;
  scoreValue: number;
  radius: number;
}

export interface ProjectileInstance {
  uid: string;
  active: boolean;
  sourceTowerUid: string;
  targetUid: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  damage: number;
  attackKind: AttackKind;
  splashRadius: number;
  slowFactor: number;
  slowDuration: number;
  burnDps: number;
  burnDuration: number;
  armorShred: number;
  armorShredDuration: number;
  stunDuration: number;
  color: number;
  radius: number;
}

export interface WaveGroup {
  enemyType: EnemyTypeId;
  count: number;
  interval: number;
  delayBefore: number;
}

export interface WaveDef {
  waveNumber: number;
  groups: WaveGroup[];
  clearBonusGold: number;
  isBossWave: boolean;
}

export type WordTier = 'short' | 'medium' | 'long';
export type WordSourceTier = 'favorite_mastered' | 'mastered' | 'elementary_fallback';

export interface WordRecord {
  id: string | number;
  word: string;
  translation: string;
  transcription?: string;
  category?: string;
  level?: string;
  translations?: Record<string, string>;
}

export interface WordCardOption {
  token: string;
  wordId: string;
  english: string;
  promptTranslation: string;
  transcription: string;
  length: number;
  tier: WordTier;
  sourceTier: WordSourceTier;
  isFavorite: boolean;
  baseGold: number;
  rewardGold: number;
  consumed: boolean;
  wrongAttempts: number;
  hintRevealed: boolean;
}

export interface WordChallengeBatch {
  options: WordCardOption[];
  isUsingFallback: boolean;
  learnedCount: number;
}

export interface MetaUpgradeDef {
  id: 'start_gold' | 'tower_damage' | 'word_gold' | 'house_fortify' | 'slowmo_bonus';
  maxLevel: number;
  baseCost: number;
  costStep: number;
  bonusPerLevel: number;
  icon: string;
}

export interface MapRecord {
  bestWave: number;
  stars: number; // 0..3
  victories: number;
}

export interface GameSettingsData {
  soundEnabled: boolean;
  speakWordOnCorrect: boolean;
  useBuiltInKeyboard: boolean;
}

export interface GameSaveData {
  schemaVersion: number;
  metaCoins: number;
  totalGoldEarned: number;
  totalWordsTranslated: number;
  bestStreak: number;
  mapRecords: Record<MapId, MapRecord>;
  discoveredTowers: string[];
  discoveredEnemies: string[];
  upgrades: Record<string, number>;
  achievements: string[];
  settings: GameSettingsData;
}

export interface MatchStats {
  waveReached: number;
  totalWaves: number;
  enemiesKilled: number;
  bossesKilled: number;
  wordsCorrect: number;
  uniqueWordsUsed: number;
  favoriteWordsUsed: number;
  bestStreak: number;
  goldFromWords: number;
  goldFromEnemies: number;
  goldFromWaves: number;
  metaCoinsEarned: number;
  xpAwarded: number;
  starsEarned: number;
  isNewRecord: boolean;
  victory: boolean;
  mapId: MapId;
}

export interface HostKeyboardOptions {
  showSymbolsRow?: boolean;
  onChar?: (ch: string) => void;
  onBackspace?: () => void;
  onToggleMode?: (enabled: boolean) => void;
}

export interface HostBridge {
  getWords: () => WordRecord[];
  getFavorites: () => string[];
  getUserProgress: () => Record<string, any>;
  isWordMastered: (prog: any) => boolean;
  isWordLearning: (prog: any) => boolean;
  isExcludedFromConveyor?: (word: WordRecord) => boolean;
  getUserSettings?: () => Record<string, any>;
  getSmartPathLevel?: () => string;
  getInterfaceLanguage: () => string;
  getWordTranslation: (word: WordRecord, lang?: string) => string;
  isSfxMuted: () => boolean;
  triggerHaptic?: (type?: 'light' | 'medium' | 'success' | 'error') => void;
  speakWord?: (word: string) => void;
  getEffectiveUserId: () => string;
  getCurrentUser?: () => { id?: string; email?: string; name?: string } | null;
  saveCloudGameData?: (userId: string, docId: string, payload: Record<string, any>) => Promise<boolean>;
  loadCloudGameData?: (userId: string, docId: string) => Promise<Record<string, any> | null>;
  renderEnglishKeyboard?: (mountEl: HTMLElement, options: HostKeyboardOptions) => void;
  isCustomKeyboardEnabled?: () => boolean;
  trackScreen?: (screenName: string, screenClass?: string, params?: Record<string, any>) => void;
  trackEvent?: (eventName: string, params?: Record<string, any>) => void;
  awardGlobalXp?: (delta: number, reason?: string) => void;
  isProActive?: () => boolean;
  showSecretMapRewardedAd?: (mapTitle: string) => Promise<{
    success: boolean;
    rewardEarned?: boolean;
    isOffline?: boolean;
    skippedForPro?: boolean;
  }>;
  setKeepScreenOn?: (enabled: boolean) => void;
  lockPortraitOrientation?: (locked: boolean) => void;
  onExitToApp: () => void;
}
