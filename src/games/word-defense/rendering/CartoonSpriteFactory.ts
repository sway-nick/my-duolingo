import * as PIXI from 'pixi.js';
import { ENEMIES_CONFIG } from '../config/enemies.config';
import { GAME_CONFIG } from '../config/game.config';
import { getEffectiveTowerStats } from '../config/towers.config';
import {
  EnemyInstance,
  MapConfig,
  MapProp,
  TowerInstance,
  Vec2,
} from '../types/game.types';

const OUTLINE = 0x1e1b18;

function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function distToSegmentSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq)) : 0;
  const dx = px - (ax + abx * t);
  const dy = py - (ay + aby * t);
  return dx * dx + dy * dy;
}

function isNearRoadOrSlot(
  px: number,
  py: number,
  allRoadPts: Vec2[][],
  slotPts: Vec2[],
  roadDistPx: number,
  slotDistPx: number
): boolean {
  const rSq = roadDistPx * roadDistPx;
  for (const roadPts of allRoadPts) {
    for (let i = 0; i < roadPts.length - 1; i++) {
      if (distToSegmentSq(px, py, roadPts[i].x, roadPts[i].y, roadPts[i + 1].x, roadPts[i + 1].y) < rSq) {
        return true;
      }
    }
  }
  const sSq = slotDistPx * slotDistPx;
  for (const s of slotPts) {
    const dx = px - s.x;
    const dy = py - s.y;
    if (dx * dx + dy * dy < sSq) return true;
  }
  return false;
}

function generateOverscanProps(
  map: MapConfig,
  W: number,
  H: number,
  bleedX: number,
  bleedY: number
): MapProp[] {
  const extra: MapProp[] = [];
  const pickBiomeKind = (r: number): MapProp['kind'] => {
    if (map.id === 'canyon') {
      if (r < 0.24) return 'mountain';
      if (r < 0.42) return 'mesa';
      if (r < 0.64) return 'big_rock';
      if (r < 0.88) return 'cactus';
      return 'bush';
    }
    if (map.id === 'frost') {
      if (r < 0.28) return 'mountain';
      if (r < 0.52) return 'pine';
      if (r < 0.76) return 'big_rock';
      if (r < 0.90) return 'crystal';
      return 'rock';
    }
    if (map.id === 'citadel') {
      if (r < 0.28) return 'mountain';
      if (r < 0.56) return 'big_rock';
      if (r < 0.74) return 'crystal';
      if (r < 0.88) return 'brazier';
      return 'pine';
    }
    // meadow & river
    if (r < 0.22) return 'mountain';
    if (r < 0.48) return 'tree';
    if (r < 0.68) return 'pine';
    if (r < 0.86) return 'big_rock';
    return 'bush';
  };

  const mapVariantFor = (kind: MapProp['kind'], idx: number): number => {
    if (map.id === 'canyon') return 2;
    if (map.id === 'citadel') return 3;
    if (map.id === 'frost') return 1;
    if (kind === 'mountain') return idx % 2;
    return idx % 2;
  };

  // Left & Right extended flanks
  let seed = map.id.charCodeAt(0) * 131 + 17;
  const sideCols = 4;
  const sideRows = 12;
  for (const side of [-1, 1]) {
    for (let c = 0; c < sideCols; c++) {
      for (let r = 0; r < sideRows; r++) {
        seed++;
        const jx = (hash01(seed * 3 + 1) - 0.5) * 0.14;
        const jy = (hash01(seed * 3 + 2) - 0.5) * 0.09;
        const offsetNormX = (42 + (c + 0.45) * ((bleedX - 70) / sideCols)) / W;
        const x = side < 0 ? -offsetNormX + jx * 0.4 : 1 + offsetNormX + jx * 0.4;
        const y = -0.38 + (r / Math.max(1, sideRows - 1)) * 1.76 + jy;
        const kind = pickBiomeKind(hash01(seed * 7 + 5));
        const baseScale = kind === 'mountain' ? 1.15 : kind === 'big_rock' ? 1.05 : 0.95;
        extra.push({
          kind,
          x,
          y,
          scale: baseScale + hash01(seed * 11) * 0.35,
          variant: mapVariantFor(kind, seed),
        });
      }
    }
  }

  // Top & Bottom extended bands (for ultra-tall screens)
  const bandCols = 6;
  for (const dir of [-1, 1]) {
    for (let c = 0; c < bandCols; c++) {
      for (let row = 0; row < 2; row++) {
        seed++;
        const x = 0.04 + (c / (bandCols - 1)) * 0.92 + (hash01(seed * 5) - 0.5) * 0.08;
        const yOff = (42 + row * 120) / H;
        const y = dir < 0 ? -yOff : 1 + yOff;
        const kind = pickBiomeKind(hash01(seed * 9 + 3));
        extra.push({
          kind,
          x,
          y,
          scale: 0.95 + hash01(seed * 13) * 0.35,
          variant: mapVariantFor(kind, seed),
        });
      }
    }
  }

  return extra;
}

export function drawStaticMapToContainer(
  map: MapConfig,
  bleedX: number = GAME_CONFIG.MAP_BLEED_X,
  bleedY: number = GAME_CONFIG.MAP_BLEED_Y
): PIXI.Container {
  const container = new PIXI.Container();
  const W = GAME_CONFIG.VIRTUAL_WIDTH;
  const H = GAME_CONFIG.VIRTUAL_HEIGHT;
  const pal = map.palette;

  const rawPaths = map.paths?.length ? map.paths : [map.waypoints];
  const allRoadPts = rawPaths.map((path) => path.map((p) => ({ x: p.x * W, y: p.y * H })));
  const slotPts = map.slots.map((s) => ({ x: s.x * W, y: s.y * H }));

  // 1. Full-bleed biome ground + organic terrain hills & patches
  const bg = new PIXI.Graphics();
  bg.rect(-bleedX, -bleedY, W + bleedX * 2, H + bleedY * 2).fill(pal.grassBg);

  const totalW = W + bleedX * 2;
  const totalH = H + bleedY * 2;
  for (let i = 0; i < 44; i++) {
    const px = -bleedX + hash01(i * 19 + 3) * totalW;
    const py = -bleedY + hash01(i * 23 + 7) * totalH;
    const rx = 44 + (i % 5) * 24;
    const ry = 26 + (i % 4) * 14;
    bg.ellipse(px, py, rx, ry).fill({ color: pal.grassPatch, alpha: 0.44 });
  }

  // Ground micro-details: grass blade tufts & tiny terrain pebbles inside playfield (clear of road & slots)
  for (let i = 0; i < 65; i++) {
    const gx = 16 + hash01(i * 31 + 11) * (W - 32);
    const gy = 18 + hash01(i * 37 + 17) * (H - 36);
    if (isNearRoadOrSlot(gx, gy, allRoadPts, slotPts, 34, 28)) continue;
    if (i % 3 === 0) {
      bg.circle(gx, gy, 2.2).fill({ color: pal.rock, alpha: 0.45 });
      bg.circle(gx + 4, gy + 1.5, 1.5).fill({ color: pal.rock, alpha: 0.35 });
    } else {
      bg.moveTo(gx - 3, gy + 2)
        .lineTo(gx - 4, gy - 4)
        .moveTo(gx, gy + 2)
        .lineTo(gx, gy - 5)
        .moveTo(gx + 3, gy + 2)
        .lineTo(gx + 5, gy - 3)
        .stroke({ width: 1.4, color: pal.treePrimary, alpha: 0.45, cap: 'round' });
    }
  }
  container.addChild(bg);

  // 2. Water / lava polygons with organic rounded shores, foam border & inner ripples
  const smoothClosedPolygon = (points: Array<{ x: number; y: number }>, iterations = 3): number[] => {
    if (points.length < 3) return points.flatMap((p) => [p.x, p.y]);
    let cur = points;
    for (let it = 0; it < iterations; it++) {
      const next: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < cur.length; i++) {
        const a = cur[i];
        const b = cur[(i + 1) % cur.length];
        next.push(
          { x: 0.75 * a.x + 0.25 * b.x, y: 0.75 * a.y + 0.25 * b.y },
          { x: 0.25 * a.x + 0.75 * b.x, y: 0.25 * a.y + 0.75 * b.y }
        );
      }
      cur = next;
    }
    const flat: number[] = [];
    for (const p of cur) flat.push(p.x, p.y);
    return flat;
  };

  if (map.waterPolygons) {
    const waterG = new PIXI.Graphics();
    for (const poly of map.waterPolygons) {
      const pts: Array<{ x: number; y: number }> = [];
      let cx = 0;
      let cy = 0;
      for (const p of poly) {
        const rawX = p.x * W;
        const rawY = p.y * H;
        const px = p.x <= 0.005 ? -bleedX : p.x >= 0.995 ? W + bleedX : rawX;
        const py = p.y <= 0.005 ? -bleedY : p.y >= 0.995 ? H + bleedY : rawY;
        pts.push({ x: px, y: py });
        cx += rawX;
        cy += rawY;
      }
      cx /= Math.max(1, poly.length);
      cy /= Math.max(1, poly.length);
      const flat = smoothClosedPolygon(pts, 3);
      waterG.poly(flat).fill(pal.water).stroke({ width: 5, color: pal.waterFoam, alpha: 0.72 });
      // Subtle highlight ripples inside water body
      waterG
        .moveTo(cx - 22, cy - 4)
        .lineTo(cx + 12, cy - 4)
        .moveTo(cx - 10, cy + 7)
        .lineTo(cx + 26, cy + 7)
        .stroke({ width: 2, color: pal.waterFoam, alpha: 0.45, cap: 'round' });
    }
    container.addChild(waterG);
  }

  // 3. Smooth winding Cartoon Fantasy multi-path roads (layered across all paths so forks/roundabouts blend seamlessly)
  const validRoadPaths = allRoadPts.filter((pts) => pts.length >= 2);
  if (validRoadPaths.length > 0) {
    const roadG = new PIXI.Graphics();

    const strokeAllRoads = (width: number, color: number, alpha = 1) => {
      for (const pts of validRoadPaths) {
        roadG.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          roadG.lineTo(pts[i].x, pts[i].y);
        }
      }
      roadG.stroke({ width, color, alpha, cap: 'round', join: 'round' });
    };

    strokeAllRoads(52, OUTLINE, 0.28);
    strokeAllRoads(46, pal.pathOuter, 1);
    strokeAllRoads(36, pal.pathInner, 1);

    // Subtle cobblestone / worn wagon-track speckles sampled cleanly along arc length across all paths
    for (let pIdx = 0; pIdx < validRoadPaths.length; pIdx++) {
      const pts = validRoadPaths[pIdx];
      let accumDist = 0;
      let nextSpeckDist = 18;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        while (accumDist + segLen >= nextSpeckDist && segLen > 0.01) {
          const t = (nextSpeckDist - accumDist) / segLen;
          const side = Math.floor(nextSpeckDist / 26) % 2 === 0 ? 1 : -1;
          const cx = a.x + (b.x - a.x) * t + side * 4.5;
          const cy = a.y + (b.y - a.y) * t + ((pIdx + i) % 2 === 0 ? -1 : 1) * 2.5;
          roadG.ellipse(cx, cy, 4.0, 2.4).fill({ color: pal.pathCobble, alpha: 0.52 });
          nextSpeckDist += 26;
        }
        accumDist += segLen;
      }
    }
    container.addChild(roadG);
  }

  // 4. Bridges (drawn directly over road/water crossings before elevated 2.5D props)
  const bridgeG = new PIXI.Graphics();
  for (const prop of map.props) {
    if (prop.kind === 'bridge') {
      drawMapProp(bridgeG, prop, W, H, map);
    }
  }
  container.addChild(bridgeG);

  // 5. Elevated & decorative environment props (in-bounds + full-bleed perimeter), depth-sorted by Y
  const overscanProps = generateOverscanProps(map, W, H, bleedX, bleedY);
  const elevatedProps = [...map.props.filter((p) => p.kind !== 'bridge'), ...overscanProps].sort(
    (a, b) => a.y - b.y
  );

  const propsG = new PIXI.Graphics();
  for (const prop of elevatedProps) {
    drawMapProp(propsG, prop, W, H, map);
  }
  container.addChild(propsG);

  return container;
}

function drawMapProp(g: PIXI.Graphics, prop: MapProp, W: number, H: number, map: MapConfig): void {
  const x = prop.x * W;
  const y = prop.y * H;
  const s = prop.scale ?? 1;
  const variant = prop.variant ?? 0;
  const pal = map.palette;

  switch (prop.kind) {
    case 'mountain': {
      // Multi-peak Kingdom-Rush-style mountain ridge with shadow & biome cap
      g.ellipse(x, y + 10 * s, 34 * s, 11 * s).fill({ color: 0x000000, alpha: 0.24 });

      const baseRock = variant === 2 ? 0x9a5035 : variant === 3 ? 0x3b354f : pal.rock;
      const litFace = variant === 2 ? 0xc26d47 : variant === 3 ? 0x524a6e : 0xa3b1bf;
      const darkFace = variant === 2 ? 0x6b321e : variant === 3 ? 0x252033 : 0x5c6775;

      // Left secondary peak
      g.poly([
        x - 32 * s, y + 8 * s,
        x - 16 * s, y - 22 * s,
        x - 2 * s, y + 8 * s,
      ])
        .fill(litFace)
        .stroke({ width: 2, color: OUTLINE });
      g.poly([
        x - 16 * s, y - 22 * s,
        x - 2 * s, y + 8 * s,
        x - 13 * s, y + 8 * s,
      ]).fill(darkFace);

      // Right shoulder peak
      g.poly([
        x + 2 * s, y + 8 * s,
        x + 17 * s, y - 19 * s,
        x + 33 * s, y + 8 * s,
      ])
        .fill(darkFace)
        .stroke({ width: 2, color: OUTLINE });

      // Main center tall peak (sunlit left half + shaded right half)
      g.poly([
        x - 24 * s, y + 10 * s,
        x, y - 38 * s,
        x + 24 * s, y + 10 * s,
      ])
        .fill(baseRock)
        .stroke({ width: 2.2, color: OUTLINE });
      g.poly([
        x - 23 * s, y + 9 * s,
        x, y - 37 * s,
        x + 1 * s, y + 9 * s,
      ]).fill(litFace);
      g.poly([
        x, y - 37 * s,
        x + 23 * s, y + 9 * s,
        x + 1 * s, y + 9 * s,
      ]).fill(darkFace);

      if (variant === 1) {
        // Snow-capped peak
        g.poly([
          x, y - 38 * s,
          x - 10 * s, y - 20 * s,
          x - 3 * s, y - 17 * s,
          x + 3 * s, y - 21 * s,
          x + 10 * s, y - 19 * s,
        ])
          .fill(0xf8fafc)
          .stroke({ width: 1.5, color: OUTLINE });
      } else if (variant === 3) {
        // Volcanic glowing lava fissure
        g.moveTo(x - 1 * s, y - 24 * s)
          .lineTo(x + 4 * s, y - 10 * s)
          .lineTo(x - 2 * s, y + 4 * s)
          .stroke({ width: 2.5, color: 0xf97316, cap: 'round' });
        g.circle(x, y - 37 * s, 4 * s).fill(0xef4444);
      } else {
        // Crag ridge detail lines
        g.moveTo(x - 6 * s, y - 24 * s)
          .lineTo(x - 11 * s, y - 6 * s)
          .moveTo(x + 5 * s, y - 20 * s)
          .lineTo(x + 10 * s, y - 3 * s)
          .stroke({ width: 1.5, color: OUTLINE, alpha: 0.45 });
      }
      break;
    }

    case 'mesa': {
      // Flat-topped canyon butte with horizontal desert strata
      g.ellipse(x, y + 9 * s, 28 * s, 10 * s).fill({ color: 0x000000, alpha: 0.24 });
      g.poly([
        x - 26 * s, y + 7 * s,
        x - 17 * s, y - 22 * s,
        x + 16 * s, y - 22 * s,
        x + 26 * s, y + 7 * s,
      ])
        .fill(0xb45309)
        .stroke({ width: 2.2, color: OUTLINE });
      // Mid sandstone stripe
      g.poly([
        x - 22 * s, y - 4 * s,
        x - 19 * s, y - 12 * s,
        x + 19 * s, y - 12 * s,
        x + 22 * s, y - 4 * s,
      ]).fill(0xd97706);
      // Sunlit flat plateau rim
      g.ellipse(x, y - 22 * s, 16.5 * s, 5 * s).fill(0xf59e0b).stroke({ width: 1.8, color: OUTLINE });
      break;
    }

    case 'big_rock': {
      // Multi-boulder heavy rock formation
      g.ellipse(x, y + 8 * s, 24 * s, 9 * s).fill({ color: 0x000000, alpha: 0.24 });
      const rockMain = variant === 2 ? 0xa16244 : variant === 3 ? 0x474561 : pal.rock;
      const rockLit = variant === 2 ? 0xc67d57 : variant === 3 ? 0x625f82 : 0xb0bac5;
      const rockDark = variant === 2 ? 0x734029 : variant === 3 ? 0x2d2b3d : 0x5f6b78;

      // Left side boulder
      g.poly([
        x - 22 * s, y + 6 * s,
        x - 18 * s, y - 7 * s,
        x - 6 * s, y - 9 * s,
        x - 4 * s, y + 6 * s,
      ])
        .fill(rockDark)
        .stroke({ width: 2, color: OUTLINE });

      // Main center boulder
      g.poly([
        x - 14 * s, y + 7 * s,
        x - 11 * s, y - 14 * s,
        x + 3 * s, y - 17 * s,
        x + 16 * s, y - 7 * s,
        x + 19 * s, y + 7 * s,
      ])
        .fill(rockMain)
        .stroke({ width: 2.2, color: OUTLINE });

      // Top-left bevel highlight
      g.poly([
        x - 10 * s, y - 12 * s,
        x + 2 * s, y - 15 * s,
        x + 5 * s, y - 6 * s,
        x - 8 * s, y - 3 * s,
      ]).fill(rockLit);

      // Right accent boulder
      g.poly([
        x + 8 * s, y + 8 * s,
        x + 11 * s, y - 3 * s,
        x + 22 * s, y - 2 * s,
        x + 24 * s, y + 7 * s,
      ])
        .fill(rockDark)
        .stroke({ width: 2, color: OUTLINE });

      // Biome detail: moss / snow / glowing crack
      if (variant === 0) {
        g.ellipse(x - 3 * s, y + 6 * s, 9 * s, 3 * s).fill(pal.treeSecondary);
      } else if (variant === 1) {
        g.poly([x - 9 * s, y - 12 * s, x + 3 * s, y - 16 * s, x + 11 * s, y - 9 * s, x - 3 * s, y - 8 * s]).fill(0xf8fafc);
      } else if (variant === 3) {
        g.moveTo(x - 2 * s, y - 10 * s).lineTo(x + 4 * s, y + 2 * s).stroke({ width: 2, color: pal.accentColor });
      }
      break;
    }

    case 'tree': {
      g.ellipse(x, y + 11 * s, 20 * s, 9 * s).fill({ color: 0x000000, alpha: 0.24 });
      // Trunk + roots
      g.poly([x - 6 * s, y + 10 * s, x - 3 * s, y - 6 * s, x + 3 * s, y - 6 * s, x + 7 * s, y + 10 * s])
        .fill(pal.trunk)
        .stroke({ width: 2, color: OUTLINE });
      // Lower shadow foliage lobes
      g.circle(x - 11 * s, y - 9 * s, 12 * s).fill(pal.treePrimary).stroke({ width: 2, color: OUTLINE });
      g.circle(x + 11 * s, y - 9 * s, 12 * s).fill(pal.treePrimary).stroke({ width: 2, color: OUTLINE });
      g.circle(x, y - 5 * s, 11 * s).fill(pal.treePrimary).stroke({ width: 2, color: OUTLINE });
      // Bright upper crown
      g.circle(x - 5 * s, y - 17 * s, 12 * s).fill(pal.treeSecondary).stroke({ width: 2, color: OUTLINE });
      g.circle(x + 6 * s, y - 16 * s, 11 * s).fill(pal.treeSecondary).stroke({ width: 2, color: OUTLINE });
      g.circle(x, y - 22 * s, 11 * s).fill(pal.treeSecondary).stroke({ width: 2, color: OUTLINE });
      // Sunlit leaf shine & little blossoms
      g.circle(x - 3 * s, y - 25 * s, 4.5 * s).fill({ color: 0xffffff, alpha: 0.2 });
      if (variant === 1) {
        g.circle(x - 7 * s, y - 13 * s, 2.2 * s).fill(0xfef08a);
        g.circle(x + 6 * s, y - 19 * s, 2.2 * s).fill(0xfbbf24);
      }
      break;
    }

    case 'pine': {
      g.ellipse(x, y + 11 * s, 17 * s, 7.5 * s).fill({ color: 0x000000, alpha: 0.24 });
      g.rect(x - 4 * s, y - 2 * s, 8 * s, 12 * s).fill(pal.trunk).stroke({ width: 2, color: OUTLINE });
      // 3 evergreen tiers
      g.poly([x, y - 26 * s, x - 18 * s, y - 3 * s, x + 18 * s, y - 3 * s])
        .fill(pal.treePrimary)
        .stroke({ width: 2, color: OUTLINE });
      g.poly([x, y - 37 * s, x - 15 * s, y - 14 * s, x + 15 * s, y - 14 * s])
        .fill(pal.treePrimary)
        .stroke({ width: 2, color: OUTLINE });
      g.poly([x, y - 47 * s, x - 11 * s, y - 25 * s, x + 11 * s, y - 25 * s])
        .fill(pal.treeSecondary)
        .stroke({ width: 2, color: OUTLINE });
      if (map.id === 'frost') {
        g.poly([x, y - 47 * s, x - 6 * s, y - 35 * s, x + 6 * s, y - 35 * s]).fill(0xf8fafc);
      }
      break;
    }

    case 'cactus': {
      // Shadow + classic cartoon saguaro with asymmetric arms + flower blossom
      g.ellipse(x, y + 7 * s, 14 * s, 6 * s).fill({ color: 0x000000, alpha: 0.22 });
      const armLeftY = variant % 2 === 0 ? -15 : -19;
      const armRightY = variant % 2 === 0 ? -20 : -14;

      // Left arm (elbow + vertical tip)
      g.roundRect(x - 15 * s, y + armLeftY * s, 11 * s, 6 * s, 3).fill(0x4d7c0f).stroke({ width: 2, color: OUTLINE });
      g.roundRect(x - 15 * s, y + (armLeftY - 10) * s, 6.5 * s, 14 * s, 3.2).fill(0x65a30d).stroke({ width: 2, color: OUTLINE });

      // Right arm
      g.roundRect(x + 4 * s, y + armRightY * s, 11 * s, 6 * s, 3).fill(0x4d7c0f).stroke({ width: 2, color: OUTLINE });
      g.roundRect(x + 8.5 * s, y + (armRightY - 11) * s, 6.5 * s, 15 * s, 3.2).fill(0x65a30d).stroke({ width: 2, color: OUTLINE });

      // Main ribbed trunk
      g.roundRect(x - 5.5 * s, y - 28 * s, 11 * s, 34 * s, 5.5).fill(0x65a30d).stroke({ width: 2, color: OUTLINE });
      g.moveTo(x - 1.5 * s, y - 23 * s)
        .lineTo(x - 1.5 * s, y + 3 * s)
        .moveTo(x + 2 * s, y - 23 * s)
        .lineTo(x + 2 * s, y + 3 * s)
        .stroke({ width: 1.2, color: 0x365314, alpha: 0.65 });
      // Desert flower on crown
      g.circle(x, y - 30 * s, 3.2 * s).fill(variant % 2 === 0 ? 0xf43f5e : 0xfacc15).stroke({ width: 1.2, color: OUTLINE });
      break;
    }

    case 'ruin': {
      // Ancient stone pillar / ruined archway blocks
      g.ellipse(x, y + 7 * s, 18 * s, 7 * s).fill({ color: 0x000000, alpha: 0.22 });
      g.roundRect(x - 13 * s, y - 16 * s, 9 * s, 21 * s, 2).fill(pal.rock).stroke({ width: 2, color: OUTLINE });
      g.roundRect(x + 3 * s, y - 9 * s, 9 * s, 14 * s, 2).fill(pal.rock).stroke({ width: 2, color: OUTLINE });
      g.roundRect(x - 15 * s, y - 19 * s, 13 * s, 5 * s, 1.5).fill(0xcbd5e1).stroke({ width: 1.8, color: OUTLINE });
      g.circle(x - 3 * s, y + 4 * s, 4 * s).fill(0x64748b).stroke({ width: 1.5, color: OUTLINE });
      break;
    }

    case 'stump': {
      // Weathered cut tree stump with bark & growth rings
      g.ellipse(x, y + 6 * s, 13 * s, 5.5 * s).fill({ color: 0x000000, alpha: 0.22 });
      g.poly([x - 10 * s, y + 6 * s, x - 7 * s, y - 6 * s, x + 7 * s, y - 6 * s, x + 11 * s, y + 6 * s])
        .fill(pal.trunk)
        .stroke({ width: 2, color: OUTLINE });
      g.ellipse(x, y - 6 * s, 7.5 * s, 3.6 * s).fill(0xd6b078).stroke({ width: 1.8, color: OUTLINE });
      g.ellipse(x, y - 6 * s, 3.5 * s, 1.6 * s).stroke({ width: 1.2, color: 0x92400e });
      break;
    }

    case 'pond': {
      // Decorative oasis/pond with foam rim & lily pads
      g.ellipse(x, y, 22 * s, 12 * s).fill(pal.water).stroke({ width: 3.5, color: pal.waterFoam });
      g.moveTo(x - 10 * s, y - 2 * s).lineTo(x + 6 * s, y - 2 * s).stroke({ width: 1.8, color: pal.waterFoam, alpha: 0.7 });
      g.circle(x - 7 * s, y + 3 * s, 3.5 * s).fill(0x22c55e).stroke({ width: 1.2, color: OUTLINE });
      g.circle(x + 9 * s, y - 3 * s, 3 * s).fill(0x16a34a).stroke({ width: 1.2, color: OUTLINE });
      break;
    }

    case 'bush': {
      g.ellipse(x, y + 5 * s, 14 * s, 5 * s).fill({ color: 0x000000, alpha: 0.18 });
      g.circle(x - 7 * s, y, 8 * s).fill(pal.treePrimary).stroke({ width: 2, color: OUTLINE });
      g.circle(x + 7 * s, y, 8 * s).fill(pal.treePrimary).stroke({ width: 2, color: OUTLINE });
      g.circle(x, y - 4 * s, 9 * s).fill(pal.treeSecondary).stroke({ width: 2, color: OUTLINE });
      break;
    }

    case 'rock': {
      g.ellipse(x, y + 5 * s, 14 * s, 6 * s).fill({ color: 0x000000, alpha: 0.2 });
      g.poly([x - 13 * s, y + 4 * s, x - 9 * s, y - 9 * s, x + 4 * s, y - 11 * s, x + 13 * s, y + 3 * s])
        .fill(pal.rock)
        .stroke({ width: 2, color: OUTLINE });
      g.poly([x - 8 * s, y - 7 * s, x + 2 * s, y - 9 * s, x + 4 * s, y - 3 * s, x - 6 * s, y - 2 * s])
        .fill({ color: 0xffffff, alpha: 0.16 });
      break;
    }

    case 'flower': {
      g.circle(x, y, 3 * s).fill(0xfef08a);
      g.circle(x - 4 * s, y - 2 * s, 2.5 * s).fill(0xf472b6);
      g.circle(x + 4 * s, y + 2 * s, 2.5 * s).fill(0xfb7185);
      break;
    }

    case 'mushroom': {
      g.rect(x - 2.5 * s, y - 2 * s, 5 * s, 7 * s).fill(0xfef3c7).stroke({ width: 1.5, color: OUTLINE });
      g.circle(x, y - 4 * s, 7 * s).fill(0xef4444).stroke({ width: 1.5, color: OUTLINE });
      g.circle(x - 2 * s, y - 6 * s, 1.5 * s).fill(0xffffff);
      g.circle(x + 2.5 * s, y - 4 * s, 1.5 * s).fill(0xffffff);
      break;
    }

    case 'crystal': {
      g.ellipse(x, y + 5 * s, 12 * s, 5 * s).fill({ color: 0x000000, alpha: 0.2 });
      g.poly([x - 10 * s, y + 3 * s, x - 6 * s, y - 11 * s, x - 1 * s, y + 4 * s])
        .fill(pal.accentColor)
        .stroke({ width: 1.8, color: OUTLINE });
      g.poly([x, y - 22 * s, x - 8 * s, y + 2 * s, x, y + 6 * s, x + 9 * s, y + 2 * s])
        .fill(pal.accentColor)
        .stroke({ width: 2, color: OUTLINE });
      g.poly([x, y - 19 * s, x - 3 * s, y - 1 * s, x, y + 2 * s]).fill({ color: 0xffffff, alpha: 0.35 });
      break;
    }

    case 'brazier': {
      g.ellipse(x, y + 6 * s, 12 * s, 5 * s).fill({ color: 0x000000, alpha: 0.25 });
      g.roundRect(x - 9 * s, y - 4 * s, 18 * s, 10 * s, 3).fill(0x3f3f46).stroke({ width: 2, color: OUTLINE });
      g.circle(x, y - 9 * s, 7 * s).fill(0xf97316);
      g.circle(x, y - 11 * s, 4 * s).fill(0xfde047);
      break;
    }

    case 'bridge': {
      // Wooden river bridge with planks & side guard rails
      g.roundRect(x - 25 * s, y - 21 * s, 50 * s, 42 * s, 4).fill(0x8b5a2b).stroke({ width: 2.5, color: OUTLINE });
      for (let py = -14; py <= 14; py += 7) {
        g.moveTo(x - 22 * s, y + py * s).lineTo(x + 22 * s, y + py * s).stroke({ width: 1.5, color: 0x5c361a });
      }
      // Left & right side railings
      g.roundRect(x - 26 * s, y - 21 * s, 5 * s, 42 * s, 2).fill(0xb45309).stroke({ width: 1.8, color: OUTLINE });
      g.roundRect(x + 21 * s, y - 21 * s, 5 * s, 42 * s, 2).fill(0xb45309).stroke({ width: 1.8, color: OUTLINE });
      break;
    }
  }
}

export function drawBuildSlot(g: PIXI.Graphics, selected: boolean): void {
  g.clear();
  // Grassy pad with wooden signpost like Kingdom Rush
  g.ellipse(0, 4, 21, 13).fill({ color: 0x000000, alpha: 0.2 });
  g.ellipse(0, 0, 20, 12).fill(selected ? 0xfef08a : 0xd6b575).stroke({
    width: selected ? 3 : 2,
    color: selected ? 0xf59e0b : 0x7c5328,
  });
  g.ellipse(0, 0, 13, 7).fill(0xc49c59);
  // Little wooden sign
  g.rect(-1.5, -13, 3, 11).fill(0x78350f);
  g.roundRect(-6.5, -18, 13, 8.5, 2).fill(0xfef3c7).stroke({ width: 1.5, color: OUTLINE });
  // Hammer / "+" mark
  g.moveTo(-2.5, -13.8).lineTo(2.5, -13.8).moveTo(0, -16.3).lineTo(0, -11.3).stroke({ width: 1.5, color: 0x92400e });
}

export function drawHouseBase(g: PIXI.Graphics, hp: number, maxHp: number): void {
  g.clear();
  const ratio = maxHp > 0 ? hp / maxHp : 0;
  // Shadow
  g.ellipse(0, 14, 36, 14).fill({ color: 0x000000, alpha: 0.28 });

  // Stone foundation
  g.roundRect(-28, -14, 56, 30, 5).fill(0xe2e8f0).stroke({ width: 2.5, color: OUTLINE });
  // Wooden door
  g.roundRect(-8, -2, 16, 18, 4).fill(0x78350f).stroke({ width: 2, color: OUTLINE });
  g.circle(4, 7, 1.8).fill(0xfacc15);

  // Warm glowing windows (dim when damaged)
  const winColor = ratio > 0.4 ? 0xfde047 : 0x64748b;
  g.roundRect(-22, -6, 9, 9, 2).fill(winColor).stroke({ width: 1.5, color: OUTLINE });
  g.roundRect(13, -6, 9, 9, 2).fill(winColor).stroke({ width: 1.5, color: OUTLINE });

  // Roof (warm fantasy red/orange)
  const roofColor = ratio > 0.35 ? 0xdc2626 : 0x7f1d1d;
  g.poly([0, -40, -34, -12, 34, -12]).fill(roofColor).stroke({ width: 2.5, color: OUTLINE });
  // Chimney
  g.rect(14, -34, 8, 14).fill(0x94a3b8).stroke({ width: 2, color: OUTLINE });

  // Damage cracks on low HP
  if (ratio < 0.85) {
    g.moveTo(-20, -10).lineTo(-14, -2).lineTo(-18, 6).stroke({ width: 2, color: 0x334155 });
  }
  if (ratio < 0.55) {
    g.moveTo(18, -12).lineTo(12, 0).lineTo(19, 8).stroke({ width: 2.2, color: 0x1e293b });
  }
  if (ratio < 0.3) {
    // Warning ember glow
    g.circle(-14, -20, 6).fill({ color: 0xf97316, alpha: 0.75 });
  }
}

export function drawPortal(g: PIXI.Graphics, color: number, phase: number): void {
  g.clear();
  const glow = 0.72 + Math.sin(phase * 3.4) * 0.28;
  const flicker = 0.5 + 0.5 * Math.sin(phase * 4.5);

  // Heavy ground drop shadow beneath skull cave
  g.ellipse(0, 10, 32, 11).fill({ color: 0x000000, alpha: 0.34 });

  // Flanking dark jagged cave rocks & curved horns behind the skull
  g.poly([-30, 8, -26, -10, -14, -18, 14, -18, 26, -10, 30, 8])
    .fill(0x334155)
    .stroke({ width: 2.2, color: OUTLINE });
  // Menacing dark horns curving up from temples
  g.poly([-18, -14, -27, -26, -21, -31, -13, -19])
    .fill(0x475569)
    .stroke({ width: 2, color: OUTLINE });
  g.poly([18, -14, 27, -26, 21, -31, 13, -19])
    .fill(0x475569)
    .stroke({ width: 2, color: OUTLINE });

  // Bone-stone skull cranium & heavy cheekbones
  g.poly([
    -20, 6,
    -22, -6,
    -17, -22,
    -8, -28,
    8, -28,
    17, -22,
    22, -6,
    20, 6,
  ])
    .fill(0xe7e5e4)
    .stroke({ width: 2.4, color: OUTLINE });
  // Shaded lower temple / jaw flanks
  g.poly([-20, 6, -22, -6, -14, -4, -14, 6]).fill(0xa8a29e);
  g.poly([20, 6, 22, -6, 14, -4, 14, 6]).fill(0xa8a29e);

  // Weathering forehead crack
  g.moveTo(-4, -27)
    .lineTo(-1, -21)
    .lineTo(-5, -18)
    .stroke({ width: 1.6, color: 0x57534e });

  // Gaping pitch-black fanged cave mouth where enemies crawl out
  g.poly([-15, 9, -14, -2, -7, -6, 7, -6, 14, -2, 15, 9])
    .fill(0x09090b)
    .stroke({ width: 2.2, color: OUTLINE });
  // Inner sinister portal aura pulsing inside the dark cave maw
  g.ellipse(0, 4, 10, 5.5).fill({ color, alpha: 0.3 + glow * 0.35 });

  // Jagged upper bone fangs hanging over the cave entrance
  const fangXs = [-10, -5, 0, 5, 10];
  for (let i = 0; i < fangXs.length; i++) {
    const fx = fangXs[i];
    const fangH = i % 2 === 0 ? -0.5 : -2.2;
    g.poly([fx - 2.3, -5.5, fx, fangH, fx + 2.3, -5.5])
      .fill(0xf5f5f4)
      .stroke({ width: 1.2, color: OUTLINE });
  }

  // Hollow angular nose cavity
  g.poly([0, -14, -3.5, -8, 3.5, -8]).fill(0x09090b);

  // Angry slanted hollow eye sockets + pulsing fiery crimson eyes
  g.poly([-14, -16, -4, -13, -6, -8, -14, -10]).fill(0x09090b);
  g.poly([14, -16, 4, -13, 6, -8, 14, -10]).fill(0x09090b);
  g.circle(-9, -11.8, 2.7).fill({ color: 0xef4444, alpha: 0.7 + flicker * 0.3 });
  g.circle(9, -11.8, 2.7).fill({ color: 0xef4444, alpha: 0.7 + flicker * 0.3 });
  g.circle(-9, -11.8, 1.3).fill({ color: 0xfde047, alpha: 0.75 + flicker * 0.25 });
  g.circle(9, -11.8, 1.3).fill({ color: 0xfde047, alpha: 0.75 + flicker * 0.25 });

  // Angry furrowed brow ridge overhang
  g.moveTo(-16, -18)
    .lineTo(-3, -14.5)
    .moveTo(16, -18)
    .lineTo(3, -14.5)
    .stroke({ width: 2.2, color: OUTLINE, cap: 'round' });
}

export function drawTowerSprite(g: PIXI.Graphics, tower: TowerInstance, selected: boolean): void {
  g.clear();
  const stats = getEffectiveTowerStats(tower.defId, tower.level);

  // Selection ring
  if (selected) {
    g.ellipse(0, 4, 28, 16).stroke({ width: 2.5, color: 0xfacc15 });
  }

  // Drop shadow
  g.ellipse(0, 6, 22, 11).fill({ color: 0x000000, alpha: 0.28 });

  // Stone pedestal (grows taller/ornate on L2 and L3)
  const baseW = tower.level === 3 ? 38 : tower.level === 2 ? 34 : 30;
  const baseH = tower.level === 3 ? 22 : tower.level === 2 ? 18 : 15;
  g.roundRect(-baseW / 2, -baseH + 6, baseW, baseH, 5)
    .fill(tower.level === 3 ? 0x64748b : 0x94a3b8)
    .stroke({ width: 2.2, color: OUTLINE });

  // Archetype turret top
  if (tower.archetype === 'archer') {
    g.roundRect(-13, -baseH - 8, 26, 16, 4).fill(stats.color).stroke({ width: 2, color: OUTLINE });
    // Battlements
    g.rect(-13, -baseH - 12, 6, 5).fill(0xcbd5e1).stroke({ width: 1.5, color: OUTLINE });
    g.rect(7, -baseH - 12, 6, 5).fill(0xcbd5e1).stroke({ width: 1.5, color: OUTLINE });
    // Bow/turret indicator pointing along aimAngle
    const bx = Math.cos(tower.aimAngle) * 10;
    const by = Math.sin(tower.aimAngle) * 10 - baseH;
    g.circle(bx, by, 4).fill(stats.accentColor).stroke({ width: 1.5, color: OUTLINE });
  } else if (tower.archetype === 'cannon') {
    g.circle(0, -baseH, 13).fill(stats.color).stroke({ width: 2, color: OUTLINE });
    const dx = Math.cos(tower.aimAngle);
    const dy = Math.sin(tower.aimAngle);
    g.moveTo(0, -baseH).lineTo(dx * 17, -baseH + dy * 17).stroke({ width: 8, color: OUTLINE, cap: 'round' });
    g.moveTo(0, -baseH).lineTo(dx * 16, -baseH + dy * 16).stroke({ width: 5, color: stats.accentColor, cap: 'round' });
  } else if (tower.archetype === 'magic') {
    // Crystal spire like the reference screenshot
    g.poly([0, -baseH - 22, -11, -baseH + 2, 11, -baseH + 2]).fill(stats.color).stroke({ width: 2, color: OUTLINE });
    g.circle(0, -baseH - 22, 6 + (tower.fireFlash > 0 ? 2 : 0)).fill(stats.accentColor).stroke({ width: 1.5, color: OUTLINE });
  } else {
    // Lightning / Chrono coils
    g.roundRect(-11, -baseH - 14, 22, 18, 6).fill(stats.color).stroke({ width: 2, color: OUTLINE });
    g.circle(0, -baseH - 18, 7).fill(stats.accentColor).stroke({ width: 2, color: OUTLINE });
    if (tower.level === 3) {
      g.circle(0, -baseH - 18, 12).stroke({ width: 1.5, color: stats.accentColor, alpha: 0.7 });
    }
  }

  // Level stars/pips at bottom of tower
  for (let i = 0; i < tower.level; i++) {
    const px = (i - (tower.level - 1) / 2) * 8;
    g.circle(px, 8, 2.8).fill(tower.level === 3 ? 0xfacc15 : 0xf8fafc).stroke({ width: 1, color: OUTLINE });
  }
}

export function drawEnemySprite(g: PIXI.Graphics, e: EnemyInstance): void {
  g.clear();
  const def = ENEMIES_CONFIG[e.typeId];
  const r = e.radius;
  const bob = e.isFlying ? Math.sin(e.walkPhase * 1.4) * 4 - 10 : Math.abs(Math.sin(e.walkPhase)) * -3;

  // Shadow
  g.ellipse(0, r * 0.65, r * 0.9, r * 0.42).fill({ color: 0x000000, alpha: 0.25 });

  const bodyColor = e.hitFlash > 0.2 ? 0xffffff : e.slowTimer > 0 ? 0x7dd3fc : def.color;

  if (e.isFlying) {
    // Wings
    const wingY = Math.sin(e.walkPhase * 2) * 5;
    g.poly([-r * 0.3, bob, -r * 1.5, bob - 8 + wingY, -r * 0.8, bob + 5]).fill(def.accentColor).stroke({ width: 1.5, color: OUTLINE });
    g.poly([r * 0.3, bob, r * 1.5, bob - 8 + wingY, r * 0.8, bob + 5]).fill(def.accentColor).stroke({ width: 1.5, color: OUTLINE });
  }

  // Body
  g.circle(0, bob, r).fill(bodyColor).stroke({ width: 2, color: OUTLINE });

  // Distinctive features per type
  if (e.typeId === 'tank' || e.typeId === 'shield' || e.typeId === 'elite') {
    // Helmet / shield plate
    g.arc(0, bob, r * 0.82, Math.PI, 0).fill(def.accentColor).stroke({ width: 1.5, color: OUTLINE });
  }
  if (e.isBoss) {
    // Crown / horns
    g.poly([-r * 0.6, bob - r * 0.6, -r * 0.3, bob - r * 1.35, 0, bob - r * 0.8, r * 0.3, bob - r * 1.35, r * 0.6, bob - r * 0.6])
      .fill(0xfacc15)
      .stroke({ width: 1.8, color: OUTLINE });
  }
  if (e.typeId === 'healer') {
    // Green cross emblem
    g.rect(-2, bob - 5, 4, 10).fill(0xffffff);
    g.rect(-5, bob - 2, 10, 4).fill(0xffffff);
  }

  // Eyes
  g.circle(-r * 0.28, bob - r * 0.1, 2).fill(0x0f172a);
  g.circle(r * 0.28, bob - r * 0.1, 2).fill(0x0f172a);

  // Burn indicator
  if (e.burnTimer > 0) {
    g.circle(0, bob - r - 3, 3.5).fill(0xf97316);
  }

  // HP bar (above head)
  const barW = Math.max(22, r * 2.1);
  const barY = bob - r - 10;
  g.roundRect(-barW / 2, barY, barW, 5, 2).fill(0x0f172a);
  const hpRatio = Math.max(0, Math.min(1, e.hp / e.maxHp));
  g.roundRect(-barW / 2 + 1, barY + 1, (barW - 2) * hpRatio, 3, 1.5).fill(e.isBoss ? 0xf59e0b : 0x22c55e);

  // Shield bar if active
  if (e.maxShield > 0 && e.shield > 0) {
    const shRatio = Math.max(0, Math.min(1, e.shield / e.maxShield));
    g.roundRect(-barW / 2 + 1, barY - 3, (barW - 2) * shRatio, 2.5, 1).fill(0x38bdf8);
  }
}
