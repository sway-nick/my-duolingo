import { GAME_CONFIG } from '../config/game.config';

export class BaseEntity {
  hp: number;
  maxHp: number;
  x: number;
  y: number;

  constructor(x: number, y: number, maxHp = GAME_CONFIG.BASE_MAX_HP) {
    this.x = x;
    this.y = y;
    this.maxHp = maxHp;
    this.hp = maxHp;
  }

  getDamageStage(): 0 | 1 | 2 | 3 {
    const ratio = this.maxHp > 0 ? this.hp / this.maxHp : 0;
    if (ratio >= 0.85) return 0; // pristine
    if (ratio >= 0.55) return 1; // minor cracks
    if (ratio >= 0.25) return 2; // damaged + smoke
    return 3; // critical
  }
}
