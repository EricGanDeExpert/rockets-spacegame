// 星球配置。gravity 为相对地球的倍数 (地球 = 1)
import { T } from './zh.js';

export const PLANETS = {
  earth: {
    id: 'earth', name: T.planets.earth, gravity: 1.0, size: 10, seaLevel: 22,
    sky: 0x87ceeb, fog: 0x9fd8f0, fogNear: 60, fogFar: 150, atmosphere: 1.0, sun: 1.0,
    oxygen: true, spawn: [0, 0],
  },
  moon: {
    id: 'moon', name: T.planets.moon, gravity: 0.166, size: 8, seaLevel: 0,
    sky: 0x000000, fog: 0x000000, fogNear: 200, fogFar: 400, atmosphere: 0, sun: 1.0,
    oxygen: false, spawn: [0, 0],
  },
  mars: {
    id: 'mars', name: T.planets.mars, gravity: 0.38, size: 8, seaLevel: 0,
    sky: 0xd9a37a, fog: 0xd9a37a, fogNear: 50, fogFar: 130, atmosphere: 0.1, sun: 0.43,
    oxygen: false, spawn: [0, 0],
  },
  venus: {
    id: 'venus', name: T.planets.venus, gravity: 0.9, size: 8, seaLevel: 16,
    sky: 0xd8b25a, fog: 0xcf9f45, fogNear: 25, fogFar: 90, atmosphere: 90, sun: 1.9,
    oxygen: false, spawn: [0, 0],
  },
};
