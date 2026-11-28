// 星际路线: 完成一颗星球 = 拿到它的关键物品 (★)。完成后才能解锁后面的星球。
//   月球 → (火星 / 金星 任选) → 两个都完成 → 木星 → 土星 → 天王星 → 海王星
export const UNLOCK = {
  moon: [], mars: ['moon'], venus: ['moon'], jupiter: ['mars', 'venus'], saturn: ['jupiter'], uranus: ['saturn'], neptune: ['uranus'],
};
export const KEY_ITEM = {
  moon: 'he3', mars: 'mars_relic', venus: 'venus_core', jupiter: 'metal_hydrogen', saturn: 'ring_crystal', uranus: 'ura_diamond', neptune: 'abyss_core',
};
export const ORDER = ['moon', 'mars', 'venus', 'jupiter', 'saturn', 'uranus', 'neptune'];
// 每颗星球关键物品所在的"关卡"
export const CHALLENGE = {
  moon: '最大的陨石坑中心 (跳下去,找信标)',
  mars: '信标正下方 8 格深的古迹密室 (往下挖)',
  venus: '岩浆湖中间的小岛 (用方块搭桥过去)',
  jupiter: '一座 32 格高的风暴岩塔顶 (重力是地球 2 倍,一格一格垒上去)',
  saturn: '埋在环冰大土丘里 (挖穿约 9 格环冰,铁镐更快)',
  uranus: '34 格高的青冰塔顶 (很冷,要防寒宇航服)',
  neptune: '冰冷深海中的孤岛 (海水会冻伤人,搭桥过去)',
};
