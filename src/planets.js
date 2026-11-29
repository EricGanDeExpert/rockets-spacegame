// 星球配置。gravity 为相对地球的倍数 (地球 = 1)
import { T } from './zh.js';

export const PLANETS = {
  earth: {
    id: 'earth', name: T.planets.earth, gravity: 1.0, size: 14, seaLevel: 22,
    sky: 0x87ceeb, fog: 0x9fd8f0, fogNear: 60, fogFar: 150, atmosphere: 1.0, sun: 1.0,
    oxygen: true, spawn: [0, 0],
  },
  moon: {
    id: 'moon', name: T.planets.moon, gravity: 0.166, size: 11, seaLevel: 0,
    sky: 0x000000, fog: 0x000000, fogNear: 200, fogFar: 400, atmosphere: 0, sun: 1.0,
    oxygen: false, spawn: [0, 0],
  },
  mars: {
    id: 'mars', name: T.planets.mars, gravity: 0.38, size: 11, seaLevel: 0,
    sky: 0xd9a37a, fog: 0xd9a37a, fogNear: 50, fogFar: 130, atmosphere: 0.1, sun: 0.43,
    oxygen: false, spawn: [0, 0],
  },
  venus: {
    id: 'venus', name: T.planets.venus, gravity: 0.9, size: 11, seaLevel: 16,
    sky: 0xd8b25a, fog: 0xcf9f45, fogNear: 25, fogFar: 90, atmosphere: 90, sun: 1.9,
    oxygen: false, spawn: [0, 0],
  },
  jupiter: {
    id: 'jupiter', name: T.planets.jupiter, gravity: 2.0, size: 11, seaLevel: 0,
    sky: 0xc89a6a, fog: 0xc89a6a, fogNear: 30, fogFar: 110, atmosphere: 50, sun: 0.04, sunSize: 0.25,
    oxygen: false, spawn: [0, 0],
  },
  saturn: {
    id: 'saturn', name: T.planets.saturn, gravity: 1.05, size: 11, seaLevel: 0,
    sky: 0xe6d9a8, fog: 0xe6d9a8, fogNear: 40, fogFar: 130, atmosphere: 40, sun: 0.01, sunSize: 0.15,
    oxygen: false, spawn: [0, 0],
  },
  uranus: {
    id: 'uranus', name: T.planets.uranus, gravity: 0.9, size: 11, seaLevel: 0,
    sky: 0x8fd8dc, fog: 0x8fd8dc, fogNear: 35, fogFar: 120, atmosphere: 40, sun: 0.003, sunSize: 0.1, cold: true,
    oxygen: false, spawn: [0, 0],
  },
  neptune: {
    id: 'neptune', name: T.planets.neptune, gravity: 1.1, size: 11, seaLevel: 18,
    sky: 0x2a3f9a, fog: 0x22338a, fogNear: 25, fogFar: 100, atmosphere: 40, sun: 0.001, sunSize: 0.07, cold: true,
    oxygen: false, spawn: [0, 0],
  },
};
