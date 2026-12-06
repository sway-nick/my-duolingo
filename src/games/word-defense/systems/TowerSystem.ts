import { GAME_CONFIG } from '../config/game.config';
import {
  LEVEL2_UPGRADE_MULTIPLIERS,
  TOWERS_CONFIG,
  getEffectiveTowerStats,
} from '../config/towers.config';
import { EventBus } from '../core/EventBus';
import { GameState } from '../core/GameState';
import { createTowerInstance } from '../entities/Tower';
import {
  BaseTowerId,
  EnemyInstance,
  MapConfig,
  MasterTowerId,
  TowerInstance,
} from '../types/game.types';
import { EconomySystem } from './EconomySystem';

export class TowerSystem {
  buildTower(
    state: GameState,
    map: MapConfig,
    slotId: string,
    archetype: BaseTowerId,
    economy: EconomySystem,
    bus: EventBus
  ): TowerInstance | null {
    const slot = map.slots.find((s) => s.id === slotId);
    if (!slot) return null;
    if (state.towers.some((t) => t.slotId === slotId)) return null;

    const def = TOWERS_CONFIG[archetype];
    if (!economy.spendGold(state, def.cost)) return null;

    const tower = createTowerInstance(
      archetype,
      slot,
      GAME_CONFIG.VIRTUAL_WIDTH,
      GAME_CONFIG.VIRTUAL_HEIGHT
    );
    state.towers.push(tower);
    state.selectedSlotId = null;
    state.selectedTowerUid = tower.uid;
    bus.emit('tower:built', { tower });
    return tower;
  }

  upgradeToLevel2(
    state: GameState,
    towerUid: string,
    economy: EconomySystem,
    bus: EventBus
  ): boolean {
    const tower = state.towers.find((t) => t.uid === towerUid);
    if (!tower || tower.level !== 1) return false;

    const cost = LEVEL2_UPGRADE_MULTIPLIERS[tower.archetype].cost;
    if (!economy.spendGold(state, cost)) return false;

    tower.level = 2;
    tower.totalInvestedGold += cost;
    bus.emit('tower:upgraded', { tower });
    return true;
  }

  upgradeToMastery(
    state: GameState,
    towerUid: string,
    masterId: MasterTowerId,
    economy: EconomySystem,
    bus: EventBus
  ): boolean {
    const tower = state.towers.find((t) => t.uid === towerUid);
    if (!tower || tower.level !== 2) return false;

    const baseDef = TOWERS_CONFIG[tower.archetype];
    if (!baseDef.branchChildren?.includes(masterId)) return false;

    const masterDef = TOWERS_CONFIG[masterId];
    if (!economy.spendGold(state, masterDef.cost)) return false;

    tower.level = 3;
    tower.defId = masterId;
    tower.totalInvestedGold += masterDef.cost;
    bus.emit('tower:upgraded', { tower });
    return true;
  }

  sellTower(state: GameState, towerUid: string, economy: EconomySystem, bus: EventBus): number {
    const idx = state.towers.findIndex((t) => t.uid === towerUid);
    if (idx < 0) return 0;
    const tower = state.towers[idx];
    const refund = Math.max(1, Math.round(tower.totalInvestedGold * GAME_CONFIG.SELL_REFUND_RATE));
    state.towers.splice(idx, 1);
    if (state.selectedTowerUid === towerUid) state.selectedTowerUid = null;
    economy.addGold(state, refund);
    bus.emit('tower:sold', { tower, refund });
    return refund;
  }

  getNextUpgradeCost(tower: TowerInstance): number | null {
    if (tower.level === 1) return LEVEL2_UPGRADE_MULTIPLIERS[tower.archetype].cost;
    return null;
  }

  getSellValue(tower: TowerInstance): number {
    return Math.max(1, Math.round(tower.totalInvestedGold * GAME_CONFIG.SELL_REFUND_RATE));
  }

  getFurthestTowerProgress(state: GameState): number {
    let maxProg = 0;
    for (const t of state.towers) {
      if (t.pathProgress > maxProg) maxProg = t.pathProgress;
    }
    return maxProg;
  }

  findNearestTower(state: GameState, x: number, y: number): TowerInstance | null {
    let best: TowerInstance | null = null;
    let bestDistSq = Infinity;
    for (const t of state.towers) {
      const dx = t.x - x;
      const dy = t.y - y;
      const distSq = dx * dx + dy * dy;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        best = t;
      }
    }
    return best;
  }

  destroyTower(
    state: GameState,
    towerUid: string,
    bus: EventBus
  ): { tower: TowerInstance; previousLevel: 1 | 2 | 3; newLevel: 0; destroyed: true } | null {
    const idx = state.towers.findIndex((t) => t.uid === towerUid);
    if (idx < 0) return null;
    const tower = state.towers[idx];
    const previousLevel = tower.level;
    state.towers.splice(idx, 1);
    if (state.selectedTowerUid === towerUid) state.selectedTowerUid = null;
    bus.emit('tower:destroyed', { tower, previousLevel, newLevel: 0 });
    return { tower, previousLevel, newLevel: 0, destroyed: true };
  }

  downgradeOrDestroyTower(
    state: GameState,
    towerUid: string,
    bus: EventBus
  ): { tower: TowerInstance; previousLevel: 1 | 2 | 3; newLevel: 0 | 1 | 2; destroyed: boolean } | null {
    const idx = state.towers.findIndex((t) => t.uid === towerUid);
    if (idx < 0) return null;
    const tower = state.towers[idx];
    const previousLevel = tower.level;

    if (tower.level === 3) {
      tower.level = 2;
      tower.defId = tower.archetype;
      tower.beamTargetUid = null;
      tower.beamRampTime = 0;
      tower.totalInvestedGold =
        TOWERS_CONFIG[tower.archetype].cost + LEVEL2_UPGRADE_MULTIPLIERS[tower.archetype].cost;
      bus.emit('tower:downgraded', { tower, previousLevel, newLevel: 2 });
      return { tower, previousLevel, newLevel: 2, destroyed: false };
    }

    if (tower.level === 2) {
      tower.level = 1;
      tower.defId = tower.archetype;
      tower.beamTargetUid = null;
      tower.beamRampTime = 0;
      tower.totalInvestedGold = TOWERS_CONFIG[tower.archetype].cost;
      bus.emit('tower:downgraded', { tower, previousLevel, newLevel: 1 });
      return { tower, previousLevel, newLevel: 1, destroyed: false };
    }

    return this.destroyTower(state, towerUid, bus);
  }

  updateBuffsAndTargets(dt: number, state: GameState): void {
    // 1. Reset aura buffs, then apply Chrono Beacon buffs
    for (const t of state.towers) {
      t.buffSpeedMultiplier = 1;
      if (t.fireFlash > 0) t.fireFlash = Math.max(0, t.fireFlash - dt * 6);
    }

    for (const src of state.towers) {
      const def = getEffectiveTowerStats(src.defId, src.level);
      if (def.attackKind !== 'buff_ally' || !def.auraBuffRate) continue;
      const rSq = def.range * def.range;
      for (const ally of state.towers) {
        if (ally.uid === src.uid) continue;
        const dx = ally.x - src.x;
        const dy = ally.y - src.y;
        if (dx * dx + dy * dy <= rSq) {
          ally.buffSpeedMultiplier = Math.max(ally.buffSpeedMultiplier, 1 + def.auraBuffRate);
        }
      }
    }

    // 2. Select furthest-along-path valid target in range
    for (const tower of state.towers) {
      const stats = getEffectiveTowerStats(tower.defId, tower.level);
      const rSq = stats.range * stats.range;
      let best: EnemyInstance | null = null;

      for (const enemy of state.enemies) {
        if (enemy.hp <= 0) continue;
        if (enemy.isFlying && !stats.canHitFlying) continue;
        const dx = enemy.x - tower.x;
        const dy = enemy.y - tower.y;
        if (dx * dx + dy * dy <= rSq) {
          if (!best || enemy.progress > best.progress) {
            best = enemy;
          }
        }
      }

      tower.targetUid = best ? best.uid : null;
      if (best) {
        tower.aimAngle = Math.atan2(best.y - tower.y, best.x - tower.x);
      }
    }
  }
}
