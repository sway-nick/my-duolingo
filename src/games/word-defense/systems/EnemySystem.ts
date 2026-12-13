import { ENEMIES_CONFIG } from '../config/enemies.config';
import { GAME_CONFIG } from '../config/game.config';
import { EventBus } from '../core/EventBus';
import { GameState } from '../core/GameState';
import { EnemyInstance, MapConfig, Vec2 } from '../types/game.types';
import { SUPER_BOSS_STUN_IMMUNITY_SEC } from './CombatSystem';
import { TowerSystem } from './TowerSystem';

export interface PathSegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  length: number;
  startDist: number;
}

interface CompiledRoute {
  segments: PathSegment[];
  totalLength: number;
  startPoint: Vec2;
}

export class EnemySystem {
  private routes: CompiledRoute[] = [];

  setMapPath(waypointsNorm: Vec2[], width = GAME_CONFIG.VIRTUAL_WIDTH, height = GAME_CONFIG.VIRTUAL_HEIGHT): void {
    this.setMapPaths([waypointsNorm], width, height);
  }

  setMapPaths(pathsNorm: Vec2[][], width = GAME_CONFIG.VIRTUAL_WIDTH, height = GAME_CONFIG.VIRTUAL_HEIGHT): void {
    this.routes = [];
    for (const wpList of pathsNorm) {
      if (!wpList || wpList.length === 0) continue;
      const pts = wpList.map((p) => ({ x: p.x * width, y: p.y * height }));
      const segments: PathSegment[] = [];
      let totalLength = 0;

      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        segments.push({
          ax: a.x,
          ay: a.y,
          bx: b.x,
          by: b.y,
          length,
          startDist: totalLength,
        });
        totalLength += length;
      }
      if (totalLength <= 0) totalLength = 1;
      this.routes.push({
        segments,
        totalLength,
        startPoint: pts[0],
      });
    }
  }

  private getRoute(pathIndex = 0): CompiledRoute | null {
    if (this.routes.length === 0) return null;
    const idx = Math.abs(Math.floor(pathIndex)) % this.routes.length;
    return this.routes[idx];
  }

  getRouteCount(): number {
    return Math.max(1, this.routes.length);
  }

  getStartPoint(pathIndex = 0): Vec2 {
    return this.getRoute(pathIndex)?.startPoint ?? { x: 0, y: 0 };
  }

  getTotalLength(pathIndex = 0): number {
    return this.getRoute(pathIndex)?.totalLength ?? 1;
  }

  getPositionAtProgress(progress: number, pathIndex = 0): { x: number; y: number; vx: number; vy: number } {
    const route = this.getRoute(pathIndex);
    if (!route) return { x: 0, y: 0, vx: 0, vy: 1 };
    const clamped = Math.max(0, Math.min(1, progress));
    const targetDist = clamped * route.totalLength;
    for (const seg of route.segments) {
      if (targetDist <= seg.startDist + seg.length || seg === route.segments[route.segments.length - 1]) {
        const localT = seg.length > 0 ? Math.max(0, Math.min(1, (targetDist - seg.startDist) / seg.length)) : 0;
        const x = seg.ax + (seg.bx - seg.ax) * localT;
        const y = seg.ay + (seg.by - seg.ay) * localT;
        const vx = seg.length > 0 ? (seg.bx - seg.ax) / seg.length : 0;
        const vy = seg.length > 0 ? (seg.by - seg.ay) / seg.length : 1;
        return { x, y, vx, vy };
      }
    }
    return { x: route.startPoint.x, y: route.startPoint.y, vx: 0, vy: 1 };
  }

  update(dt: number, state: GameState, bus: EventBus, onEnemyKilled: (enemy: EnemyInstance) => void): void {
    const leaked: EnemyInstance[] = [];

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.hp <= 0) continue;

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      // Slow timer
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) {
          e.slowTimer = 0;
          e.slowMultiplier = 1;
        }
      }

      // Armor shred timer
      if (e.armorShredTimer > 0) {
        e.armorShredTimer -= dt;
        if (e.armorShredTimer <= 0) {
          e.armorShredTimer = 0;
          e.armorShred = 0;
        }
      }

      // Burn DoT
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        const burnDmg = e.burnDps * dt;
        if (e.shield > 0) {
          const absorbed = Math.min(e.shield, burnDmg);
          e.shield -= absorbed;
          e.hp -= burnDmg - absorbed;
        } else {
          e.hp -= burnDmg;
        }
        if (e.burnTimer <= 0) {
          e.burnTimer = 0;
          e.burnDps = 0;
        }
        if (e.hp <= 0) {
          onEnemyKilled(e);
          continue;
        }
      }

      // Healer aura
      const def = ENEMIES_CONFIG[e.typeId];
      if (def.healPerSec && def.healRadius) {
        e.healTickAccum += dt;
        if (e.healTickAccum >= 0.5) {
          const healAmt = def.healPerSec * e.healTickAccum;
          e.healTickAccum = 0;
          const rSq = def.healRadius * def.healRadius;
          for (const ally of state.enemies) {
            if (ally.hp <= 0 || ally.hp >= ally.maxHp) continue;
            const dx = ally.x - e.x;
            const dy = ally.y - e.y;
            if (dx * dx + dy * dy <= rSq) {
              ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
            }
          }
        }
      }

      if (e.stunImmuneTimer > 0) {
        e.stunImmuneTimer = Math.max(0, e.stunImmuneTimer - dt);
      }

      // Stun check
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        if (e.stunTimer === 0 && e.typeId === 'finalboss') {
          e.stunImmuneTimer = SUPER_BOSS_STUN_IMMUNITY_SEC;
        }
        continue;
      }

      // Advance along enemy's assigned path
      const effSpeed = e.baseSpeed * e.slowMultiplier;
      const routeLen = this.getTotalLength(e.pathIndex);
      const dProg = (effSpeed * dt) / routeLen;
      e.progress += dProg;
      e.walkPhase += dt * (effSpeed * 0.18);

      const pos = this.getPositionAtProgress(e.progress, e.pathIndex);
      e.x = pos.x;
      e.y = pos.y;
      e.vx = pos.vx;
      e.vy = pos.vy;

      if (e.progress >= 1) {
        leaked.push(e);
      }
    }

    for (const e of leaked) {
      const idx = state.enemies.indexOf(e);
      if (idx >= 0) state.enemies.splice(idx, 1);
      state.baseHp = Math.max(0, state.baseHp - e.baseDamage);
      bus.emit('base:damaged', {
        damage: e.baseDamage,
        baseHp: state.baseHp,
        maxBaseHp: state.maxBaseHp,
        enemy: e,
      });
      if (state.baseHp <= 0 && state.status === 'playing') {
        state.status = 'defeat';
        bus.emit('game:defeat', {});
        break;
      }
    }
  }

  updateBossTowerStrikes(
    dt: number,
    state: GameState,
    map: MapConfig,
    towerSystem: TowerSystem,
    bus: EventBus
  ): void {
    const interval = map.finalBossTowerStrikeInterval;
    if (!interval || interval <= 0 || state.status !== 'playing') return;

    for (const e of state.enemies) {
      if (e.typeId !== 'finalboss' || e.hp <= 0 || e.stunTimer > 0) continue;
      e.towerStrikeTimer += dt;
      while (e.towerStrikeTimer >= interval) {
        e.towerStrikeTimer -= interval;
        const target = towerSystem.findNearestTower(state, e.x, e.y);
        if (!target) break;
        const res = towerSystem.destroyTower(state, target.uid, bus);
        if (res) {
          bus.emit('boss:towerStruck', {
            boss: e,
            tower: res.tower,
            x: res.tower.x,
            y: res.tower.y,
            previousLevel: res.previousLevel,
            newLevel: res.newLevel,
            destroyed: res.destroyed,
          });
        }
      }
    }
  }
}
