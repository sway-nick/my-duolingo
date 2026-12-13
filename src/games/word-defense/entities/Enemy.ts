import { ENEMIES_CONFIG } from '../config/enemies.config';
import { EnemyInstance, EnemyTypeId } from '../types/game.types';

let _enemyUidSeq = 1;

export function createEnemyInstance(
  typeId: EnemyTypeId,
  startX: number,
  startY: number,
  difficultyMultiplier = 1.0,
  pathIndex = 0
): EnemyInstance {
  const def = ENEMIES_CONFIG[typeId];
  const scaledHp = Math.round(def.hp * difficultyMultiplier);
  const scaledShield = Math.round(def.shieldMax * difficultyMultiplier);
  return {
    uid: `e_${_enemyUidSeq++}`,
    typeId,
    pathIndex,
    hp: scaledHp,
    maxHp: scaledHp,
    shield: scaledShield,
    maxShield: scaledShield,
    baseSpeed: def.speed,
    baseArmor: def.armor,
    progress: 0,
    x: startX,
    y: startY,
    vx: 0,
    vy: 1,
    slowMultiplier: 1,
    slowTimer: 0,
    burnDps: 0,
    burnTimer: 0,
    armorShred: 0,
    armorShredTimer: 0,
    stunTimer: 0,
    stunImmuneTimer: 0,
    hitFlash: 0,
    walkPhase: Math.random() * Math.PI * 2,
    healTickAccum: 0,
    towerStrikeTimer: 0,
    rewardClaimed: false,
    isBoss: def.isBoss,
    isFlying: def.isFlying,
    baseDamage: def.baseDamage,
    killGold: def.killGold,
    scoreValue: def.scoreValue,
    radius: def.radius,
  };
}
