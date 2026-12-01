import { TOWERS_CONFIG } from '../config/towers.config';
import { BaseTowerId, TowerInstance, TowerSlotConfig } from '../types/game.types';

let _towerUidSeq = 1;

export function createTowerInstance(
  archetype: BaseTowerId,
  slot: TowerSlotConfig,
  mapWidth: number,
  mapHeight: number
): TowerInstance {
  const def = TOWERS_CONFIG[archetype];
  return {
    uid: `t_${_towerUidSeq++}`,
    slotId: slot.id,
    defId: archetype,
    archetype,
    level: 1,
    x: slot.x * mapWidth,
    y: slot.y * mapHeight,
    pathProgress: slot.pathProgress,
    totalInvestedGold: def.cost,
    cooldown: 0,
    targetUid: null,
    aimAngle: -Math.PI / 2,
    beamTargetUid: null,
    beamRampTime: 0,
    buffSpeedMultiplier: 1,
    fireFlash: 0,
  };
}
