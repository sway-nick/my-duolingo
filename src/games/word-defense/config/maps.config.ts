import { MapConfig, MapId, Vec2 } from '../types/game.types';

/**
 * Multi-pass Chaikin corner subdivision producing silky-smooth rounded curves
 * while preserving exact entrance (Portal) and exit (House) endpoints.
 */
function smoothWaypoints(controlPts: Vec2[], passes = 3): Vec2[] {
  let pts = controlPts;
  for (let p = 0; p < passes; p++) {
    if (pts.length < 3) break;
    const next: Vec2[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (i > 0) {
        next.push({
          x: Number((a.x * 0.75 + b.x * 0.25).toFixed(4)),
          y: Number((a.y * 0.75 + b.y * 0.25).toFixed(4)),
        });
      }
      if (i < pts.length - 2) {
        next.push({
          x: Number((a.x * 0.25 + b.x * 0.75).toFixed(4)),
          y: Number((a.y * 0.25 + b.y * 0.75).toFixed(4)),
        });
      }
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }
  return pts;
}

/**
 * Computes nearest normalized progress (0..1) across all paths of a map for a slot position.
 * Used at config load time so we know how far along the route each tower slot guards.
 */
function computeSlotPathProgress(paths: Vec2[][], pt: Vec2): number {
  let bestDistSq = Infinity;
  let bestProgress = 0.05;

  for (const waypoints of paths) {
    if (waypoints.length < 2) continue;
    let totalLen = 0;
    const segLens: number[] = [];
    for (let i = 0; i < waypoints.length - 1; i++) {
      const len = Math.hypot(waypoints[i + 1].x - waypoints[i].x, waypoints[i + 1].y - waypoints[i].y);
      segLens.push(len);
      totalLen += len;
    }
    if (totalLen <= 0) continue;

    let accum = 0;
    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i];
      const b = waypoints[i + 1];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const lenSq = abx * abx + aby * aby;
      const t = lenSq > 0 ? Math.max(0, Math.min(1, ((pt.x - a.x) * abx + (pt.y - a.y) * aby) / lenSq)) : 0;
      const projX = a.x + abx * t;
      const projY = a.y + aby * t;
      const dSq = (pt.x - projX) ** 2 + (pt.y - projY) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestProgress = (accum + segLens[i] * t) / totalLen;
      }
      accum += segLens[i];
    }
  }

  return Math.max(0.02, Math.min(0.98, Number(bestProgress.toFixed(3))));
}

function buildSlots(paths: Vec2[][], rawSlots: Array<{ id: string; x: number; y: number }>) {
  return rawSlots.map((s) => ({
    ...s,
    pathProgress: computeSlotPathProgress(paths, { x: s.x, y: s.y }),
  }));
}

// === Map 1: Meadow Valley (1 entrance, gentle organic flowing curves) ===
const MEADOW_PATHS: Vec2[][] = [
  smoothWaypoints(
    [
      { x: 0.76, y: 0.11 },
      { x: 0.78, y: 0.19 },
      { x: 0.48, y: 0.23 },
      { x: 0.22, y: 0.22 },
      { x: 0.15, y: 0.32 },
      { x: 0.42, y: 0.39 },
      { x: 0.76, y: 0.40 },
      { x: 0.84, y: 0.50 },
      { x: 0.54, y: 0.58 },
      { x: 0.22, y: 0.59 },
      { x: 0.16, y: 0.70 },
      { x: 0.48, y: 0.77 },
      { x: 0.74, y: 0.81 },
      { x: 0.62, y: 0.88 },
      { x: 0.24, y: 0.89 },
    ],
    3
  ),
];

// === Map 2: Crystal River (1 entrance -> Y-fork across 2 bridges -> converges to House) ===
const RIVER_PATHS: Vec2[][] = [
  // West branch over West Bridge
  smoothWaypoints(
    [
      { x: 0.50, y: 0.10 },
      { x: 0.50, y: 0.21 },
      { x: 0.26, y: 0.26 },
      { x: 0.17, y: 0.37 },
      { x: 0.18, y: 0.49 },
      { x: 0.20, y: 0.63 },
      { x: 0.38, y: 0.73 },
      { x: 0.50, y: 0.77 },
      { x: 0.50, y: 0.89 },
    ],
    3
  ),
  // East branch over East Bridge
  smoothWaypoints(
    [
      { x: 0.50, y: 0.10 },
      { x: 0.50, y: 0.21 },
      { x: 0.74, y: 0.26 },
      { x: 0.83, y: 0.37 },
      { x: 0.82, y: 0.49 },
      { x: 0.80, y: 0.63 },
      { x: 0.62, y: 0.73 },
      { x: 0.50, y: 0.77 },
      { x: 0.50, y: 0.89 },
    ],
    3
  ),
];

// === Map 3: Amber Canyon (2 entrances -> circular central roundabout -> converging exit to House) ===
const CANYON_PATHS: Vec2[][] = [
  // NW Portal -> West-South arc of roundabout -> curved canyon choke -> House
  smoothWaypoints(
    [
      { x: 0.16, y: 0.11 },
      { x: 0.20, y: 0.22 },
      { x: 0.38, y: 0.29 },
      { x: 0.50, y: 0.335 },
      { x: 0.33, y: 0.37 },
      { x: 0.24, y: 0.49 },
      { x: 0.33, y: 0.61 },
      { x: 0.50, y: 0.645 },
      { x: 0.50, y: 0.73 },
      { x: 0.33, y: 0.81 },
      { x: 0.48, y: 0.89 },
    ],
    3
  ),
  // NE Portal -> East-South arc of roundabout -> curved canyon choke -> House
  smoothWaypoints(
    [
      { x: 0.84, y: 0.11 },
      { x: 0.80, y: 0.22 },
      { x: 0.62, y: 0.29 },
      { x: 0.50, y: 0.335 },
      { x: 0.67, y: 0.37 },
      { x: 0.76, y: 0.49 },
      { x: 0.67, y: 0.61 },
      { x: 0.50, y: 0.645 },
      { x: 0.50, y: 0.73 },
      { x: 0.33, y: 0.81 },
      { x: 0.48, y: 0.89 },
    ],
    3
  ),
];

// === Map 4: Frostbite Pass (3 entrances -> closed circular glacier roundabout -> converging approach to House) ===
const FROST_PATHS: Vec2[][] = [
  // North Summit Portal -> East arc of glacier roundabout -> shared approach -> House
  smoothWaypoints(
    [
      { x: 0.50, y: 0.10 },
      { x: 0.50, y: 0.23 },
      { x: 0.50, y: 0.335 },
      { x: 0.67, y: 0.37 },
      { x: 0.76, y: 0.49 },
      { x: 0.67, y: 0.61 },
      { x: 0.50, y: 0.645 },
      { x: 0.50, y: 0.74 },
      { x: 0.64, y: 0.83 },
      { x: 0.48, y: 0.89 },
    ],
    3
  ),
  // West Cliff Portal -> West arc of glacier roundabout -> shared approach -> House
  smoothWaypoints(
    [
      { x: 0.11, y: 0.26 },
      { x: 0.19, y: 0.36 },
      { x: 0.24, y: 0.49 },
      { x: 0.33, y: 0.61 },
      { x: 0.50, y: 0.645 },
      { x: 0.50, y: 0.74 },
      { x: 0.64, y: 0.83 },
      { x: 0.48, y: 0.89 },
    ],
    3
  ),
  // East Glacier Portal -> Top-West arc -> West arc -> shared approach -> House (completes full circular ring)
  smoothWaypoints(
    [
      { x: 0.89, y: 0.26 },
      { x: 0.74, y: 0.26 },
      { x: 0.50, y: 0.335 },
      { x: 0.33, y: 0.37 },
      { x: 0.24, y: 0.49 },
      { x: 0.33, y: 0.61 },
      { x: 0.50, y: 0.645 },
      { x: 0.50, y: 0.74 },
      { x: 0.64, y: 0.83 },
      { x: 0.48, y: 0.89 },
    ],
    3
  ),
];

// === Map 5: Obsidian Citadel (2 entrances -> twin figure-8 circular loops -> converge to House) ===
const CITADEL_PATHS: Vec2[][] = [
  smoothWaypoints(
    [
      { x: 0.16, y: 0.11 },
      { x: 0.26, y: 0.22 },
      { x: 0.50, y: 0.25 },
      { x: 0.33, y: 0.28 },
      { x: 0.26, y: 0.36 },
      { x: 0.34, y: 0.45 },
      { x: 0.50, y: 0.50 },
      { x: 0.64, y: 0.55 },
      { x: 0.71, y: 0.64 },
      { x: 0.64, y: 0.73 },
      { x: 0.50, y: 0.77 },
      { x: 0.48, y: 0.89 },
    ],
    3
  ),
  smoothWaypoints(
    [
      { x: 0.84, y: 0.11 },
      { x: 0.74, y: 0.22 },
      { x: 0.50, y: 0.25 },
      { x: 0.67, y: 0.28 },
      { x: 0.74, y: 0.36 },
      { x: 0.66, y: 0.45 },
      { x: 0.50, y: 0.50 },
      { x: 0.36, y: 0.55 },
      { x: 0.29, y: 0.64 },
      { x: 0.36, y: 0.73 },
      { x: 0.50, y: 0.77 },
      { x: 0.48, y: 0.89 },
    ],
    3
  ),
];

export const MAPS_CONFIG: MapConfig[] = [
  {
    id: 'meadow',
    difficultyStars: 1,
    difficultyMultiplier: 1.0,
    victoryXpReward: 20,
    finalBossMultiplier: 1.0,
    finalBossArmorBonus: 0,
    waypoints: MEADOW_PATHS[0],
    paths: MEADOW_PATHS,
    slots: buildSlots(MEADOW_PATHS, [
      { id: 'm1', x: 0.54, y: 0.15 },
      { id: 'm2', x: 0.32, y: 0.15 },
      { id: 'm3', x: 0.33, y: 0.30 },
      { id: 'm4', x: 0.60, y: 0.30 },
      { id: 'm5', x: 0.34, y: 0.465 },
      { id: 'm6', x: 0.61, y: 0.48 },
      { id: 'm7', x: 0.11, y: 0.65 },
      { id: 'm8', x: 0.36, y: 0.67 },
      { id: 'm9', x: 0.62, y: 0.645 },
      { id: 'm10', x: 0.87, y: 0.49 },
      { id: 'm11', x: 0.44, y: 0.84 },
      { id: 'm12', x: 0.62, y: 0.92 },
    ]),
    waterPolygons: [
      [
        { x: 0.0, y: 0.03 },
        { x: 0.14, y: 0.04 },
        { x: 0.22, y: 0.075 },
        { x: 0.23, y: 0.12 },
        { x: 0.18, y: 0.155 },
        { x: 0.08, y: 0.17 },
        { x: 0.0, y: 0.175 },
      ],
    ],
    props: [
      { kind: 'mountain', x: 0.92, y: 0.10, scale: 1.15, variant: 1 },
      { kind: 'mountain', x: 0.08, y: 0.23, scale: 1.0, variant: 0 },
      { kind: 'mountain', x: 0.92, y: 0.36, scale: 1.05, variant: 1 },
      { kind: 'big_rock', x: 0.47, y: 0.30, scale: 1.05, variant: 0 },
      { kind: 'big_rock', x: 0.90, y: 0.58, scale: 1.1, variant: 1 },
      { kind: 'big_rock', x: 0.09, y: 0.81, scale: 1.1, variant: 0 },
      { kind: 'big_rock', x: 0.86, y: 0.82, scale: 1.05, variant: 1 },
      { kind: 'tree', x: 0.08, y: 0.36, scale: 1.1 },
      { kind: 'tree', x: 0.42, y: 0.14, scale: 0.95 },
      { kind: 'tree', x: 0.91, y: 0.22, scale: 1.1 },
      { kind: 'tree', x: 0.09, y: 0.58, scale: 1.05 },
      { kind: 'tree', x: 0.10, y: 0.90, scale: 1.15 },
      { kind: 'tree', x: 0.90, y: 0.90, scale: 1.05 },
      { kind: 'pine', x: 0.19, y: 0.16, scale: 0.95 },
      { kind: 'pine', x: 0.91, y: 0.74, scale: 1.0 },
      { kind: 'pine', x: 0.08, y: 0.68, scale: 0.95 },
      { kind: 'ruin', x: 0.47, y: 0.48, scale: 0.95 },
      { kind: 'ruin', x: 0.50, y: 0.67, scale: 0.9 },
      { kind: 'stump', x: 0.74, y: 0.48, scale: 0.95 },
      { kind: 'stump', x: 0.26, y: 0.78, scale: 0.95 },
      { kind: 'pond', x: 0.78, y: 0.92, scale: 0.95 },
      { kind: 'bush', x: 0.64, y: 0.15, scale: 0.9 },
      { kind: 'bush', x: 0.21, y: 0.48, scale: 0.9 },
      { kind: 'bush', x: 0.76, y: 0.67, scale: 0.9 },
      { kind: 'rock', x: 0.21, y: 0.30, scale: 0.9 },
      { kind: 'rock', x: 0.73, y: 0.30, scale: 0.85 },
      { kind: 'mushroom', x: 0.10, y: 0.41, scale: 0.9 },
      { kind: 'mushroom', x: 0.90, y: 0.46, scale: 0.9 },
      { kind: 'flower', x: 0.45, y: 0.29, scale: 1.0 },
      { kind: 'flower', x: 0.54, y: 0.48, scale: 1.0 },
      { kind: 'flower', x: 0.28, y: 0.68, scale: 1.0 },
    ],
    palette: {
      grassBg: 0x67b83c,
      grassPatch: 0x5aa632,
      pathOuter: 0xb78846,
      pathInner: 0xe3c37f,
      pathCobble: 0xd0ac66,
      water: 0x38bdf8,
      waterFoam: 0xbae6fd,
      treePrimary: 0x2e8b22,
      treeSecondary: 0x45ad32,
      trunk: 0x6f4324,
      rock: 0x8b95a1,
      portalColor: 0x9333ea,
      accentColor: 0x22c55e,
    },
  },
  {
    id: 'river',
    difficultyStars: 2,
    difficultyMultiplier: 1.176,
    victoryXpReward: 30,
    finalBossMultiplier: 1.35,
    finalBossArmorBonus: 0.05,
    waypoints: RIVER_PATHS[0],
    paths: RIVER_PATHS,
    slots: buildSlots(RIVER_PATHS, [
      { id: 'r1', x: 0.34, y: 0.17 },
      { id: 'r2', x: 0.66, y: 0.17 },
      { id: 'r3', x: 0.33, y: 0.34 },
      { id: 'r4', x: 0.67, y: 0.34 },
      { id: 'r5', x: 0.50, y: 0.31 },
      { id: 'r6', x: 0.08, y: 0.37 },
      { id: 'r7', x: 0.92, y: 0.37 },
      { id: 'r8', x: 0.34, y: 0.57 },
      { id: 'r9', x: 0.66, y: 0.57 },
      { id: 'r10', x: 0.50, y: 0.65 },
      { id: 'r11', x: 0.11, y: 0.66 },
      { id: 'r12', x: 0.34, y: 0.81 },
    ]),
    waterPolygons: [
      [
        { x: 0.0, y: 0.44 },
        { x: 0.36, y: 0.46 },
        { x: 0.64, y: 0.45 },
        { x: 1.0, y: 0.47 },
        { x: 1.0, y: 0.53 },
        { x: 0.64, y: 0.51 },
        { x: 0.36, y: 0.52 },
        { x: 0.0, y: 0.50 },
      ],
    ],
    props: [
      { kind: 'bridge', x: 0.18, y: 0.48, scale: 1.12 },
      { kind: 'bridge', x: 0.82, y: 0.48, scale: 1.12 },
      { kind: 'mountain', x: 0.10, y: 0.09, scale: 1.15, variant: 1 },
      { kind: 'mountain', x: 0.90, y: 0.09, scale: 1.15, variant: 1 },
      { kind: 'big_rock', x: 0.50, y: 0.485, scale: 1.1, variant: 0 },
      { kind: 'big_rock', x: 0.09, y: 0.24, scale: 1.05, variant: 1 },
      { kind: 'big_rock', x: 0.91, y: 0.24, scale: 1.05, variant: 0 },
      { kind: 'big_rock', x: 0.89, y: 0.69, scale: 1.15, variant: 1 },
      { kind: 'big_rock', x: 0.10, y: 0.82, scale: 1.1, variant: 0 },
      { kind: 'tree', x: 0.14, y: 0.17, scale: 1.05 },
      { kind: 'tree', x: 0.86, y: 0.17, scale: 1.05 },
      { kind: 'tree', x: 0.50, y: 0.29, scale: 1.0 },
      { kind: 'tree', x: 0.08, y: 0.57, scale: 1.05 },
      { kind: 'tree', x: 0.91, y: 0.57, scale: 1.05 },
      { kind: 'tree', x: 0.18, y: 0.90, scale: 1.15 },
      { kind: 'tree', x: 0.86, y: 0.81, scale: 1.05 },
      { kind: 'pine', x: 0.24, y: 0.10, scale: 0.95 },
      { kind: 'pine', x: 0.76, y: 0.10, scale: 0.95 },
      { kind: 'pine', x: 0.91, y: 0.77, scale: 1.0 },
      { kind: 'pine', x: 0.09, y: 0.74, scale: 0.95 },
      { kind: 'ruin', x: 0.34, y: 0.48, scale: 0.9 },
      { kind: 'ruin', x: 0.66, y: 0.48, scale: 0.9 },
      { kind: 'stump', x: 0.50, y: 0.57, scale: 0.95 },
      { kind: 'stump', x: 0.66, y: 0.81, scale: 0.95 },
      { kind: 'bush', x: 0.39, y: 0.25, scale: 0.85 },
      { kind: 'bush', x: 0.61, y: 0.25, scale: 0.85 },
      { kind: 'rock', x: 0.39, y: 0.63, scale: 0.85 },
      { kind: 'rock', x: 0.61, y: 0.63, scale: 0.85 },
      { kind: 'flower', x: 0.45, y: 0.34, scale: 1.0 },
      { kind: 'flower', x: 0.55, y: 0.71, scale: 1.0 },
      { kind: 'mushroom', x: 0.10, y: 0.31, scale: 0.85 },
    ],
    palette: {
      grassBg: 0x5bb24a,
      grassPatch: 0x4ca13d,
      pathOuter: 0xa47c48,
      pathInner: 0xdcc088,
      pathCobble: 0xc5a66c,
      water: 0x0ea5e9,
      waterFoam: 0xe0f2fe,
      treePrimary: 0x1f7a38,
      treeSecondary: 0x34a853,
      trunk: 0x6b4226,
      rock: 0x7c8a99,
      portalColor: 0x06b6d4,
      accentColor: 0x0ea5e9,
    },
  },
  {
    id: 'canyon',
    difficultyStars: 3,
    difficultyMultiplier: 1.364,
    victoryXpReward: 40,
    finalBossMultiplier: 1.75,
    finalBossArmorBonus: 0.1,
    waypoints: CANYON_PATHS[0],
    paths: CANYON_PATHS,
    slots: buildSlots(CANYON_PATHS, [
      { id: 'c1', x: 0.34, y: 0.19 },
      { id: 'c2', x: 0.66, y: 0.19 },
      { id: 'c3', x: 0.14, y: 0.28 },
      { id: 'c4', x: 0.86, y: 0.28 },
      { id: 'c5', x: 0.50, y: 0.41 }, // Roundabout North Inner Turret
      { id: 'c6', x: 0.38, y: 0.53 }, // Roundabout SW Inner Turret
      { id: 'c7', x: 0.62, y: 0.53 }, // Roundabout SE Inner Turret
      { id: 'c8', x: 0.12, y: 0.50 },
      { id: 'c9', x: 0.88, y: 0.50 },
      { id: 'c10', x: 0.25, y: 0.69 },
      { id: 'c11', x: 0.75, y: 0.69 },
      { id: 'c12', x: 0.34, y: 0.74 },
      { id: 'c13', x: 0.59, y: 0.78 },
    ]),
    props: [
      { kind: 'mountain', x: 0.50, y: 0.10, scale: 1.2, variant: 2 },
      { kind: 'mountain', x: 0.08, y: 0.60, scale: 1.1, variant: 2 },
      { kind: 'mountain', x: 0.91, y: 0.60, scale: 1.1, variant: 2 },
      { kind: 'mesa', x: 0.33, y: 0.10, scale: 1.0 },
      { kind: 'mesa', x: 0.67, y: 0.10, scale: 1.0 },
      { kind: 'mesa', x: 0.90, y: 0.78, scale: 1.1 },
      { kind: 'big_rock', x: 0.50, y: 0.22, scale: 1.15, variant: 2 },
      { kind: 'big_rock', x: 0.50, y: 0.49, scale: 1.0, variant: 2 },
      { kind: 'big_rock', x: 0.10, y: 0.72, scale: 1.15, variant: 2 },
      { kind: 'big_rock', x: 0.76, y: 0.90, scale: 1.05, variant: 2 },
      { kind: 'cactus', x: 0.08, y: 0.21, scale: 1.05, variant: 0 },
      { kind: 'cactus', x: 0.91, y: 0.21, scale: 1.05, variant: 1 },
      { kind: 'cactus', x: 0.24, y: 0.34, scale: 0.95, variant: 0 },
      { kind: 'cactus', x: 0.76, y: 0.34, scale: 0.95, variant: 1 },
      { kind: 'cactus', x: 0.08, y: 0.40, scale: 1.0, variant: 1 },
      { kind: 'cactus', x: 0.91, y: 0.40, scale: 1.0, variant: 0 },
      { kind: 'cactus', x: 0.16, y: 0.62, scale: 1.0, variant: 0 },
      { kind: 'cactus', x: 0.84, y: 0.62, scale: 1.0, variant: 1 },
      { kind: 'cactus', x: 0.14, y: 0.88, scale: 1.1, variant: 0 },
      { kind: 'cactus', x: 0.66, y: 0.70, scale: 0.95, variant: 1 },
      { kind: 'pond', x: 0.24, y: 0.91, scale: 0.95 },
      { kind: 'ruin', x: 0.44, y: 0.30, scale: 0.85 },
      { kind: 'ruin', x: 0.58, y: 0.45, scale: 0.9 },
      { kind: 'rock', x: 0.41, y: 0.46, scale: 0.85 },
      { kind: 'rock', x: 0.50, y: 0.57, scale: 0.9 },
      { kind: 'rock', x: 0.41, y: 0.69, scale: 0.85 },
      { kind: 'bush', x: 0.21, y: 0.43, scale: 0.85 },
      { kind: 'bush', x: 0.82, y: 0.71, scale: 0.9 },
      { kind: 'bush', x: 0.35, y: 0.88, scale: 0.85 },
      { kind: 'stump', x: 0.58, y: 0.90, scale: 0.9 },
    ],
    palette: {
      grassBg: 0xc98a4b,
      grassPatch: 0xb97a3d,
      pathOuter: 0x7c4a26,
      pathInner: 0xf1c27d,
      pathCobble: 0xdfa65e,
      water: 0x0ea5e9,
      waterFoam: 0xfef3c7,
      treePrimary: 0x4d7c0f,
      treeSecondary: 0x65a30d,
      trunk: 0x5c361a,
      rock: 0x92634a,
      portalColor: 0xea580c,
      accentColor: 0xf59e0b,
    },
  },
  {
    id: 'frost',
    difficultyStars: 4,
    difficultyMultiplier: 1.5525,
    victoryXpReward: 50,
    finalBossMultiplier: 2.25,
    finalBossArmorBonus: 0.15,
    waypoints: FROST_PATHS[0],
    paths: FROST_PATHS,
    slots: buildSlots(FROST_PATHS, [
      { id: 'f1', x: 0.36, y: 0.18 },
      { id: 'f2', x: 0.64, y: 0.18 },
      { id: 'f3', x: 0.10, y: 0.42 },
      { id: 'f4', x: 0.86, y: 0.37 },
      { id: 'f5', x: 0.50, y: 0.41 }, // Glacier Roundabout North Inner Turret
      { id: 'f6', x: 0.38, y: 0.53 }, // Glacier Roundabout SW Inner Turret
      { id: 'f7', x: 0.62, y: 0.53 }, // Glacier Roundabout SE Inner Turret
      { id: 'f8', x: 0.19, y: 0.625 },
      { id: 'f9', x: 0.81, y: 0.625 },
      { id: 'f10', x: 0.34, y: 0.72 },
      { id: 'f11', x: 0.66, y: 0.72 },
      { id: 'f12', x: 0.38, y: 0.84 },
    ]),
    waterPolygons: [
      [
        { x: 0.72, y: 0.78 },
        { x: 0.84, y: 0.74 },
        { x: 1.0, y: 0.74 },
        { x: 1.0, y: 0.95 },
        { x: 0.83, y: 0.945 },
        { x: 0.74, y: 0.91 },
        { x: 0.70, y: 0.845 },
      ],
    ],
    props: [
      { kind: 'mountain', x: 0.13, y: 0.10, scale: 1.2, variant: 1 },
      { kind: 'mountain', x: 0.87, y: 0.10, scale: 1.2, variant: 1 },
      { kind: 'mountain', x: 0.09, y: 0.76, scale: 1.1, variant: 1 },
      { kind: 'mountain', x: 0.91, y: 0.53, scale: 1.05, variant: 1 },
      { kind: 'big_rock', x: 0.25, y: 0.13, scale: 1.1, variant: 1 },
      { kind: 'big_rock', x: 0.75, y: 0.13, scale: 1.1, variant: 1 },
      { kind: 'big_rock', x: 0.50, y: 0.49, scale: 1.0, variant: 1 },
      { kind: 'big_rock', x: 0.12, y: 0.87, scale: 1.15, variant: 1 },
      { kind: 'big_rock', x: 0.64, y: 0.92, scale: 1.0, variant: 1 },
      { kind: 'pine', x: 0.09, y: 0.18, scale: 1.0 },
      { kind: 'pine', x: 0.91, y: 0.18, scale: 1.0 },
      { kind: 'pine', x: 0.20, y: 0.22, scale: 0.95 },
      { kind: 'pine', x: 0.80, y: 0.21, scale: 0.95 },
      { kind: 'pine', x: 0.09, y: 0.53, scale: 1.05 },
      { kind: 'pine', x: 0.22, y: 0.78, scale: 1.05 },
      { kind: 'pine', x: 0.91, y: 0.71, scale: 1.0 },
      { kind: 'pine', x: 0.26, y: 0.92, scale: 1.0 },
      { kind: 'crystal', x: 0.50, y: 0.57, scale: 1.05 },
      { kind: 'crystal', x: 0.41, y: 0.45, scale: 0.95 },
      { kind: 'crystal', x: 0.59, y: 0.45, scale: 0.95 },
      { kind: 'crystal', x: 0.18, y: 0.41, scale: 0.95 },
      { kind: 'crystal', x: 0.84, y: 0.49, scale: 0.95 },
      { kind: 'ruin', x: 0.60, y: 0.26, scale: 0.85 },
      { kind: 'ruin', x: 0.22, y: 0.70, scale: 0.9 },
      { kind: 'stump', x: 0.77, y: 0.69, scale: 0.9 },
      { kind: 'rock', x: 0.40, y: 0.28, scale: 0.85 },
      { kind: 'rock', x: 0.42, y: 0.69, scale: 0.9 },
      { kind: 'rock', x: 0.58, y: 0.69, scale: 0.9 },
      { kind: 'rock', x: 0.30, y: 0.85, scale: 0.9 },
    ],
    palette: {
      grassBg: 0xbfe3f7,
      grassPatch: 0xaad4ed,
      pathOuter: 0x64748b,
      pathInner: 0xe2e8f0,
      pathCobble: 0xcbd5e1,
      water: 0x0284c7,
      waterFoam: 0xe0f2fe,
      treePrimary: 0x1e5f74,
      treeSecondary: 0x3b8296,
      trunk: 0x475569,
      rock: 0x94a3b8,
      portalColor: 0x38bdf8,
      accentColor: 0x38bdf8,
    },
  },
  {
    id: 'citadel',
    difficultyStars: 5,
    difficultyMultiplier: 1.776,
    victoryXpReward: 60,
    finalBossMultiplier: 2.85,
    finalBossArmorBonus: 0.2,
    finalBossTowerStrikeInterval: 4.5,
    waypoints: CITADEL_PATHS[0],
    paths: CITADEL_PATHS,
    slots: buildSlots(CITADEL_PATHS, [
      { id: 'x1', x: 0.34, y: 0.17 },
      { id: 'x2', x: 0.66, y: 0.17 },
      { id: 'x3', x: 0.50, y: 0.36 }, // Upper Figure-8 Center Turret
      { id: 'x4', x: 0.13, y: 0.36 },
      { id: 'x5', x: 0.87, y: 0.36 },
      { id: 'x6', x: 0.33, y: 0.50 },
      { id: 'x7', x: 0.67, y: 0.50 },
      { id: 'x8', x: 0.50, y: 0.64 }, // Lower Figure-8 Center Turret
      { id: 'x9', x: 0.16, y: 0.64 },
      { id: 'x10', x: 0.84, y: 0.64 },
      { id: 'x11', x: 0.36, y: 0.81 },
      { id: 'x12', x: 0.64, y: 0.81 },
      { id: 'x13', x: 0.50, y: 0.16 },
    ]),
    waterPolygons: [
      [
        { x: 0.0, y: 0.19 },
        { x: 0.11, y: 0.195 },
        { x: 0.165, y: 0.225 },
        { x: 0.165, y: 0.275 },
        { x: 0.11, y: 0.305 },
        { x: 0.0, y: 0.31 },
      ],
      [
        { x: 0.85, y: 0.45 },
        { x: 0.92, y: 0.425 },
        { x: 1.0, y: 0.42 },
        { x: 1.0, y: 0.58 },
        { x: 0.92, y: 0.575 },
        { x: 0.855, y: 0.545 },
        { x: 0.835, y: 0.495 },
      ],
    ],
    props: [
      { kind: 'mountain', x: 0.92, y: 0.11, scale: 1.15, variant: 3 },
      { kind: 'mountain', x: 0.08, y: 0.48, scale: 1.1, variant: 3 },
      { kind: 'mountain', x: 0.91, y: 0.80, scale: 1.15, variant: 3 },
      { kind: 'big_rock', x: 0.34, y: 0.08, scale: 1.05, variant: 3 },
      { kind: 'big_rock', x: 0.66, y: 0.08, scale: 1.05, variant: 3 },
      { kind: 'big_rock', x: 0.11, y: 0.82, scale: 1.15, variant: 3 },
      { kind: 'big_rock', x: 0.68, y: 0.91, scale: 1.05, variant: 3 },
      { kind: 'brazier', x: 0.41, y: 0.35, scale: 0.95 },
      { kind: 'brazier', x: 0.59, y: 0.35, scale: 0.95 },
      { kind: 'brazier', x: 0.41, y: 0.64, scale: 0.95 },
      { kind: 'brazier', x: 0.59, y: 0.64, scale: 0.95 },
      { kind: 'brazier', x: 0.24, y: 0.78, scale: 1.0 },
      { kind: 'crystal', x: 0.22, y: 0.50, scale: 0.95 },
      { kind: 'crystal', x: 0.78, y: 0.50, scale: 0.95 },
      { kind: 'crystal', x: 0.50, y: 0.42, scale: 0.9 },
      { kind: 'ruin', x: 0.50, y: 0.20, scale: 0.85 },
      { kind: 'ruin', x: 0.50, y: 0.57, scale: 0.85 },
      { kind: 'ruin', x: 0.22, y: 0.73, scale: 0.9 },
      { kind: 'ruin', x: 0.78, y: 0.73, scale: 0.9 },
      { kind: 'stump', x: 0.11, y: 0.56, scale: 0.95 },
      { kind: 'stump', x: 0.28, y: 0.90, scale: 0.95 },
      { kind: 'pine', x: 0.91, y: 0.25, scale: 0.95 },
      { kind: 'pine', x: 0.09, y: 0.91, scale: 1.0 },
      { kind: 'pine', x: 0.91, y: 0.91, scale: 1.0 },
      { kind: 'rock', x: 0.50, y: 0.30, scale: 0.8 },
      { kind: 'rock', x: 0.50, y: 0.70, scale: 0.85 },
      { kind: 'rock', x: 0.19, y: 0.28, scale: 0.85 },
      { kind: 'rock', x: 0.81, y: 0.28, scale: 0.85 },
    ],
    palette: {
      grassBg: 0x3a324d,
      grassPatch: 0x2f2840,
      pathOuter: 0x572638,
      pathInner: 0x7c4b5d,
      pathCobble: 0x673a4c,
      water: 0xf97316,
      waterFoam: 0xfde047,
      treePrimary: 0x4c1d95,
      treeSecondary: 0x6d28d9,
      trunk: 0x1e1b2e,
      rock: 0x52526b,
      portalColor: 0xef4444,
      accentColor: 0xf43f5e,
    },
  },
];

export function getMapConfig(mapId: MapId): MapConfig {
  return MAPS_CONFIG.find((m) => m.id === mapId) || MAPS_CONFIG[0];
}
