import { ProjectileInstance } from '../types/game.types';

let _projUidSeq = 1;

export function createEmptyProjectile(): ProjectileInstance {
  return {
    uid: `p_${_projUidSeq++}`,
    active: false,
    sourceTowerUid: '',
    targetUid: '',
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    speed: 320,
    damage: 10,
    attackKind: 'projectile',
    splashRadius: 0,
    slowFactor: 1,
    slowDuration: 0,
    burnDps: 0,
    burnDuration: 0,
    armorShred: 0,
    armorShredDuration: 0,
    stunDuration: 0,
    color: 0xffffff,
    radius: 4,
  };
}

export function resetProjectile(p: ProjectileInstance): void {
  p.active = false;
  p.sourceTowerUid = '';
  p.targetUid = '';
  p.x = 0;
  p.y = 0;
  p.targetX = 0;
  p.targetY = 0;
  p.splashRadius = 0;
  p.slowFactor = 1;
  p.slowDuration = 0;
  p.burnDps = 0;
  p.burnDuration = 0;
  p.armorShred = 0;
  p.armorShredDuration = 0;
  p.stunDuration = 0;
}
