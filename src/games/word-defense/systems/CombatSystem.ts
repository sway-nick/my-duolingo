import { getEffectiveTowerStats } from '../config/towers.config';
import { EventBus } from '../core/EventBus';
import { GameState } from '../core/GameState';
import { ObjectPool } from '../core/ObjectPool';
import { createEmptyProjectile, resetProjectile } from '../entities/Projectile';
import { EnemyInstance, ProjectileInstance, TowerInstance } from '../types/game.types';
import { EconomySystem } from './EconomySystem';

export const SUPER_BOSS_CC_EFFECTIVENESS = 0.95; // Freeze & Shock are 5% weaker on super-boss (finalboss)
export const SUPER_BOSS_STUN_IMMUNITY_SEC = 0.45; // Brief post-stun immunity prevents infinite shock-cannon permalock

export class CombatSystem {
  private readonly projectilePool = new ObjectPool<ProjectileInstance>(
    createEmptyProjectile,
    resetProjectile,
    24,
    160
  );
  private damageMultiplier = 1;

  setTowerDamageMultiplier(mult: number): void {
    this.damageMultiplier = Math.max(1, mult);
  }

  reset(): void {
    this.projectilePool.releaseAll();
  }

  update(dt: number, state: GameState, economy: EconomySystem, bus: EventBus): void {
    const enemyById = new Map<string, EnemyInstance>();
    for (const e of state.enemies) {
      if (e.hp > 0) enemyById.set(e.uid, e);
    }

    // 1. Tower firing
    for (const tower of state.towers) {
      if (tower.cooldown > 0) {
        tower.cooldown = Math.max(0, tower.cooldown - dt);
      }
      const target = tower.targetUid ? enemyById.get(tower.targetUid) : undefined;
      if (!target) {
        tower.beamTargetUid = null;
        tower.beamRampTime = 0;
        continue;
      }

      const stats = getEffectiveTowerStats(tower.defId, tower.level);
      if (tower.cooldown > 0) continue;

      const interval = 1 / (stats.fireRate * tower.buffSpeedMultiplier);
      tower.cooldown = interval;
      tower.fireFlash = 1;

      const dmg = Math.round(stats.damage * this.damageMultiplier);

      if (stats.attackKind === 'chain') {
        this.fireChainLightning(tower, target, dmg, stats.chainCount || 3, stats.chainRange || 96, state, economy, bus);
      } else if (stats.attackKind === 'aura_pulse') {
        this.fireTeslaPulse(tower, dmg, stats.splashRadius || stats.range, state, economy, bus);
      } else if (stats.attackKind === 'beam_ramp') {
        this.fireArcaneBeam(tower, target, dmg, stats.beamMaxMultiplier || 2.5, interval, state, economy, bus);
      } else {
        this.spawnProjectile(tower, target, dmg, stats, state, bus);
      }
    }

    // 2. Projectile flight and impact
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      if (!p.active) {
        state.projectiles.splice(i, 1);
        this.projectilePool.release(p);
        continue;
      }

      const target = enemyById.get(p.targetUid);
      if (target && target.hp > 0) {
        p.targetX = target.x;
        p.targetY = target.y;
      }

      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;

      if (dist <= step + 6) {
        this.resolveProjectileImpact(p, target, state, economy, bus);
        p.active = false;
        state.projectiles.splice(i, 1);
        this.projectilePool.release(p);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
  }

  private spawnProjectile(
    tower: TowerInstance,
    target: EnemyInstance,
    damage: number,
    stats: ReturnType<typeof getEffectiveTowerStats>,
    state: GameState,
    bus: EventBus
  ): void {
    const p = this.projectilePool.acquire();
    p.active = true;
    p.sourceTowerUid = tower.uid;
    p.targetUid = target.uid;
    p.x = tower.x;
    p.y = tower.y - 10;
    p.targetX = target.x;
    p.targetY = target.y;
    p.speed = stats.projectileSpeed || 340;
    p.damage = damage;
    p.attackKind = stats.attackKind;
    p.splashRadius = stats.splashRadius || 0;
    p.slowFactor = stats.slowFactor || 1;
    p.slowDuration = stats.slowDuration || 0;
    p.burnDps = stats.burnDps || 0;
    p.burnDuration = stats.burnDuration || 0;
    p.armorShred = stats.armorShred || 0;
    p.armorShredDuration = stats.armorShredDuration || 0;
    p.stunDuration = stats.stunDuration || 0;
    p.color = stats.accentColor;
    p.radius = stats.archetype === 'cannon' ? 6 : 4;
    state.projectiles.push(p);

    bus.emit('combat:shoot', { archetype: stats.archetype, x: tower.x, y: tower.y });
  }

  private resolveProjectileImpact(
    p: ProjectileInstance,
    primaryTarget: EnemyInstance | undefined,
    state: GameState,
    economy: EconomySystem,
    bus: EventBus
  ): void {
    if (p.splashRadius > 0) {
      const rSq = p.splashRadius * p.splashRadius;
      for (const e of [...state.enemies]) {
        if (e.hp <= 0) continue;
        // Ground artillery cannot hit flying unless magic/slow splash
        if (e.isFlying && p.attackKind !== 'slow') continue;
        const dx = e.x - p.targetX;
        const dy = e.y - p.targetY;
        const distSq = dx * dx + dy * dy;
        if (distSq <= rSq) {
          const falloff = distSq < rSq * 0.35 ? 1 : 0.72;
          this.applyHitToEnemy(e, p.damage * falloff, p, state, economy, bus);
        }
      }
      bus.emit('combat:explosion', {
        x: p.targetX,
        y: p.targetY,
        radius: p.splashRadius,
        color: p.color,
        kind: p.attackKind,
      });
    } else if (primaryTarget && primaryTarget.hp > 0) {
      this.applyHitToEnemy(primaryTarget, p.damage, p, state, economy, bus);
      bus.emit('combat:hit', { x: primaryTarget.x, y: primaryTarget.y, color: p.color });
    }
  }

  private fireChainLightning(
    tower: TowerInstance,
    firstTarget: EnemyInstance,
    baseDamage: number,
    maxChains: number,
    chainRange: number,
    state: GameState,
    economy: EconomySystem,
    bus: EventBus
  ): void {
    const hitUids = new Set<string>();
    const points: Array<{ x: number; y: number }> = [{ x: tower.x, y: tower.y - 14 }];
    let current: EnemyInstance | null = firstTarget;
    let dmg = baseDamage;

    for (let step = 0; step < maxChains && current; step++) {
      hitUids.add(current.uid);
      points.push({ x: current.x, y: current.y });
      this.applyRawDamage(current, dmg, true, state, economy, bus);

      // Find next nearest enemy
      let next: EnemyInstance | null = null;
      let bestDistSq = chainRange * chainRange;
      for (const candidate of state.enemies) {
        if (candidate.hp <= 0 || hitUids.has(candidate.uid)) continue;
        const dx = candidate.x - current.x;
        const dy = candidate.y - current.y;
        const dSq = dx * dx + dy * dy;
        if (dSq <= bestDistSq) {
          bestDistSq = dSq;
          next = candidate;
        }
      }
      current = next;
      dmg = Math.round(dmg * 0.8);
    }

    bus.emit('combat:lightning', { points, color: 0x7dd3fc });
  }

  private fireTeslaPulse(
    tower: TowerInstance,
    damage: number,
    radius: number,
    state: GameState,
    economy: EconomySystem,
    bus: EventBus
  ): void {
    const rSq = radius * radius;
    for (const e of [...state.enemies]) {
      if (e.hp <= 0) continue;
      const dx = e.x - tower.x;
      const dy = e.y - tower.y;
      if (dx * dx + dy * dy <= rSq) {
        this.applyRawDamage(e, damage, true, state, economy, bus);
      }
    }
    bus.emit('combat:pulse', { x: tower.x, y: tower.y, radius, color: 0x5eead4 });
  }

  private fireArcaneBeam(
    tower: TowerInstance,
    target: EnemyInstance,
    baseDamage: number,
    maxMult: number,
    interval: number,
    state: GameState,
    economy: EconomySystem,
    bus: EventBus
  ): void {
    if (tower.beamTargetUid === target.uid) {
      tower.beamRampTime = Math.min(4.0, tower.beamRampTime + interval);
    } else {
      tower.beamTargetUid = target.uid;
      tower.beamRampTime = 0;
    }
    const rampRatio = Math.max(0, Math.min(1, tower.beamRampTime / 4.0));
    const mult = 1 + (maxMult - 1) * rampRatio;
    const beamWidth = 3 + (mult - 1) * 2.5;
    this.applyRawDamage(target, baseDamage * mult, true, state, economy, bus);
    bus.emit('combat:beam', {
      x1: tower.x,
      y1: tower.y - 44,
      x2: target.x,
      y2: target.y - 6,
      color: 0xe879f9,
      width: beamWidth,
      thickness: beamWidth,
      rampRatio,
    });
  }

  private applyHitToEnemy(
    enemy: EnemyInstance,
    rawDmg: number,
    p: ProjectileInstance,
    state: GameState,
    economy: EconomySystem,
    bus: EventBus
  ): void {
    const isMagicDamage =
      p.attackKind === 'slow' ||
      p.attackKind === 'armor_shred' ||
      p.attackKind === 'buff_ally';
    const isSuperBoss = enemy.typeId === 'finalboss';

    if (p.slowDuration > 0 && p.slowFactor < 1) {
      const effSlowFactor = isSuperBoss
        ? 1 - (1 - p.slowFactor) * SUPER_BOSS_CC_EFFECTIVENESS
        : p.slowFactor;
      const effSlowDuration = isSuperBoss
        ? p.slowDuration * SUPER_BOSS_CC_EFFECTIVENESS
        : p.slowDuration;
      enemy.slowMultiplier = Math.min(enemy.slowMultiplier, effSlowFactor);
      enemy.slowTimer = Math.max(enemy.slowTimer, effSlowDuration);
    }
    if (p.burnDuration > 0 && p.burnDps > 0) {
      enemy.burnDps = Math.max(enemy.burnDps, p.burnDps);
      enemy.burnTimer = Math.max(enemy.burnTimer, p.burnDuration);
    }
    if (p.armorShredDuration > 0 && p.armorShred > 0) {
      enemy.armorShred = Math.max(enemy.armorShred, p.armorShred);
      enemy.armorShredTimer = Math.max(enemy.armorShredTimer, p.armorShredDuration);
    }
    if (p.stunDuration > 0) {
      if (isSuperBoss) {
        if (enemy.stunTimer <= 0 && enemy.stunImmuneTimer <= 0) {
          enemy.stunTimer = p.stunDuration * SUPER_BOSS_CC_EFFECTIVENESS;
        }
      } else {
        enemy.stunTimer = Math.max(enemy.stunTimer, p.stunDuration);
      }
    }

    this.applyRawDamage(enemy, rawDmg, isMagicDamage, state, economy, bus);
  }

  applyRawDamage(
    enemy: EnemyInstance,
    rawDmg: number,
    ignoreHalfArmor: boolean,
    state: GameState,
    economy: EconomySystem,
    bus: EventBus
  ): void {
    if (enemy.hp <= 0) return;

    const effectiveArmor = Math.max(
      0,
      (enemy.baseArmor - enemy.armorShred) * (ignoreHalfArmor ? 0.35 : 1)
    );
    const dmg = Math.max(1, rawDmg * (1 - Math.min(0.75, effectiveArmor)));

    enemy.hitFlash = 1;

    if (enemy.shield > 0) {
      const absorbed = Math.min(enemy.shield, dmg);
      enemy.shield -= absorbed;
      const overflow = dmg - absorbed;
      if (overflow > 0) enemy.hp -= overflow;
    } else {
      enemy.hp -= dmg;
    }

    if (enemy.hp <= 0) {
      this.handleEnemyKilled(enemy, state, economy, bus);
    }
  }

  handleEnemyKilled(
    enemy: EnemyInstance,
    state: GameState,
    economy: EconomySystem,
    bus: EventBus
  ): void {
    const idx = state.enemies.indexOf(enemy);
    if (idx >= 0) state.enemies.splice(idx, 1);

    economy.awardEnemyKillGold(state, enemy);
    state.score += enemy.scoreValue;
    state.stats.enemiesKilled += 1;
    if (enemy.isBoss) state.stats.bossesKilled += 1;

    bus.emit('enemy:killed', { enemy });
  }
}
