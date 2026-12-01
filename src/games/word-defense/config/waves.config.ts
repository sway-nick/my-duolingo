import { WaveDef, WaveGroup } from '../types/game.types';

function g(enemyType: WaveGroup['enemyType'], count: number, interval: number, delayBefore = 0): WaveGroup {
  return { enemyType, count, interval, delayBefore };
}

export const WAVES_CONFIG: WaveDef[] = [
  // Waves 1-4: Introductory simple enemies
  { waveNumber: 1, isBossWave: false, clearBonusGold: 10, groups: [g('basic', 6, 1.25)] },
  { waveNumber: 2, isBossWave: false, clearBonusGold: 12, groups: [g('basic', 6, 1.05), g('fast', 3, 0.9, 1.2)] },
  { waveNumber: 3, isBossWave: false, clearBonusGold: 12, groups: [g('swarm', 10, 0.48), g('basic', 5, 1.0, 1.0)] },
  { waveNumber: 4, isBossWave: false, clearBonusGold: 14, groups: [g('fast', 7, 0.78), g('tank', 2, 2.0, 1.2)] },

  // Waves 5-9: Multi-type combinations (flying, healer, shield)
  { waveNumber: 5, isBossWave: false, clearBonusGold: 15, groups: [g('basic', 6, 0.9), g('flying', 5, 0.95, 1.0)] },
  { waveNumber: 6, isBossWave: false, clearBonusGold: 15, groups: [g('tank', 3, 1.8), g('healer', 2, 1.6, 0.8), g('swarm', 8, 0.45, 1.0)] },
  { waveNumber: 7, isBossWave: false, clearBonusGold: 16, groups: [g('shield', 5, 1.2), g('fast', 6, 0.72, 1.2)] },
  { waveNumber: 8, isBossWave: false, clearBonusGold: 16, groups: [g('flying', 7, 0.82), g('tank', 4, 1.65, 1.0), g('healer', 2, 1.8, 0.5)] },
  { waveNumber: 9, isBossWave: false, clearBonusGold: 18, groups: [g('swarm', 14, 0.38), g('shield', 6, 1.05, 1.0), g('fast', 6, 0.65, 1.0)] },

  // Wave 10: Mini Boss #1
  { waveNumber: 10, isBossWave: true, clearBonusGold: 35, groups: [g('shield', 4, 1.0), g('miniboss', 1, 1.0, 1.5), g('healer', 2, 1.4, 0.8)] },

  // Waves 11-14: Armored, fast & elite mixes
  { waveNumber: 11, isBossWave: false, clearBonusGold: 18, groups: [g('tank', 6, 1.35), g('flying', 8, 0.75, 1.0)] },
  { waveNumber: 12, isBossWave: false, clearBonusGold: 18, groups: [g('elite', 3, 1.9), g('fast', 10, 0.55, 0.8), g('healer', 2, 1.5, 0.5)] },
  { waveNumber: 13, isBossWave: false, clearBonusGold: 20, groups: [g('shield', 8, 0.95), g('swarm', 16, 0.34, 1.0), g('flying', 6, 0.75, 1.0)] },
  { waveNumber: 14, isBossWave: false, clearBonusGold: 20, groups: [g('elite', 4, 1.65), g('tank', 6, 1.25, 1.0), g('healer', 3, 1.3, 0.6)] },

  // Wave 15: Mini Boss #2
  { waveNumber: 15, isBossWave: true, clearBonusGold: 40, groups: [g('elite', 4, 1.4), g('miniboss', 1, 1.0, 1.2), g('flying', 8, 0.65, 1.0)] },

  // Waves 16-19: High-intensity combinations
  { waveNumber: 16, isBossWave: false, clearBonusGold: 22, groups: [g('fast', 14, 0.48), g('shield', 9, 0.88, 0.8), g('healer', 3, 1.3, 0.8)] },
  { waveNumber: 17, isBossWave: false, clearBonusGold: 22, groups: [g('tank', 8, 1.15), g('elite', 5, 1.35, 1.0), g('flying', 10, 0.62, 0.8)] },
  { waveNumber: 18, isBossWave: false, clearBonusGold: 24, groups: [g('swarm', 24, 0.28), g('shield', 10, 0.8, 0.8), g('healer', 4, 1.15, 0.8)] },
  { waveNumber: 19, isBossWave: false, clearBonusGold: 25, groups: [g('elite', 7, 1.15), g('tank', 7, 1.1, 1.0), g('flying', 10, 0.58, 0.8), g('healer', 4, 1.2, 0.5)] },

  // Wave 20: Final Boss
  {
    waveNumber: 20,
    isBossWave: true,
    clearBonusGold: 60,
    groups: [
      g('shield', 6, 0.9),
      g('elite', 5, 1.2, 1.0),
      g('finalboss', 1, 1.0, 2.0),
      g('healer', 4, 1.2, 1.0),
      g('flying', 8, 0.65, 1.2),
    ],
  },
];
