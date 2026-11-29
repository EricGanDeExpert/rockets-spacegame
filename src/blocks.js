import * as THREE from 'three';
import { mulberry32 } from './noise.js';

// ---------- 方块定义 ----------
// tiles: [顶面, 侧面, 底面]
const DEFS = [
  { key: 'air', name: '空气', opaque: false, solid: false },
  { key: 'grass', name: '草方块', tiles: ['grass_top', 'grass_side', 'dirt'], hardness: 0.6, drop: 'dirt' },
  { key: 'dirt', name: '泥土', tiles: ['dirt'], hardness: 0.5 },
  { key: 'stone', name: '石头', tiles: ['stone'], hardness: 1.5, drop: 'cobble' },
  { key: 'cobble', name: '圆石', tiles: ['cobble'], hardness: 1.5 },
  { key: 'sand', name: '沙子', tiles: ['sand'], hardness: 0.5 },
  { key: 'log', name: '原木', tiles: ['log_top', 'log_side', 'log_top'], hardness: 1.2 },
  { key: 'leaves', name: '树叶', tiles: ['leaves'], hardness: 0.2, opaque: false },
  { key: 'planks', name: '木板', tiles: ['planks'], hardness: 1.0 },
  { key: 'table', name: '工作台', tiles: ['table_top', 'table_side', 'planks'], hardness: 1.2 },
  { key: 'furnace', name: '熔炉', tiles: ['furnace_top', 'furnace_front', 'furnace_top'], hardness: 1.5 },
  { key: 'coal_ore', name: '煤矿石', tiles: ['coal_ore'], hardness: 2.0, drop: 'coal' },
  { key: 'iron_ore', name: '铁矿石', tiles: ['iron_ore'], hardness: 2.5 },
  { key: 'copper_ore', name: '铜矿石', tiles: ['copper_ore'], hardness: 2.2 },
  { key: 'bedrock', name: '基岩', tiles: ['bedrock'], hardness: Infinity },
  { key: 'water', name: '水', tiles: ['water'], opaque: false, solid: false, liquid: true, hardness: Infinity },
  { key: 'glass', name: '玻璃', tiles: ['glass'], hardness: 0.4, opaque: false, drop: null },
  { key: 'metal', name: '金属块', tiles: ['metal'], hardness: 3.0 },
  // 火星
  { key: 'mars_sand', name: '红沙', tiles: ['mars_sand'], hardness: 0.5 },
  { key: 'mars_rock', name: '火星岩', tiles: ['mars_rock'], hardness: 1.8 },
  { key: 'ice', name: '冰', tiles: ['ice'], hardness: 0.6 },
  // 金星
  { key: 'venus_rock', name: '金星岩', tiles: ['venus_rock'], hardness: 2.0 },
  { key: 'basalt', name: '玄武岩', tiles: ['basalt'], hardness: 2.5 },
  { key: 'sulfur', name: '硫磺块', tiles: ['sulfur'], hardness: 1.0 },
  { key: 'lava', name: '岩浆', tiles: ['lava'], opaque: false, solid: false, liquid: true, hardness: Infinity },
  // 月球
  { key: 'moon_dust', name: '月尘', tiles: ['moon_dust'], hardness: 0.5 },
  { key: 'moon_rock', name: '月岩', tiles: ['moon_rock'], hardness: 1.6 },
  // 发射台与火箭
  { key: 'pad', name: '发射台', tiles: ['pad'], hardness: 2.0 },
  // 关键矿 (每个星球一个,收集它才能前往下一站)
  { key: 'he3_ore', name: '氦-3矿', tiles: ['he3_ore'], hardness: 2.5, drop: 'he3', keyFor: 'moon' },
  { key: 'relic_block', name: '古迹核心', tiles: ['relic_block'], hardness: 3.0, drop: 'mars_relic', keyFor: 'mars' },
  { key: 'core_crystal', name: '火山晶核', tiles: ['core_crystal'], hardness: 3.5, drop: 'venus_core', keyFor: 'venus' },
  { key: 'hydro_ore', name: '金属氢矿', tiles: ['hydro_ore'], hardness: 3.5, drop: 'metal_hydrogen', keyFor: 'jupiter' },
  { key: 'ring_ore', name: '环晶矿', tiles: ['ring_ore'], hardness: 3.5, drop: 'ring_crystal', keyFor: 'saturn' },
  { key: 'diamond_ore', name: '钻石矿', tiles: ['diamond_ore'], hardness: 3.5, drop: 'ura_diamond', keyFor: 'uranus' },
  { key: 'abyss_ore', name: '深渊晶矿', tiles: ['abyss_ore'], hardness: 3.5, drop: 'abyss_core', keyFor: 'neptune' },
  { key: 'beacon', name: '信标', tiles: ['beacon'], hardness: 0.6, drop: null },
  // 木星
  { key: 'jup_a', name: '风暴岩 (橙)', tiles: ['jup_a'], hardness: 2.0 },
  { key: 'jup_b', name: '风暴岩 (白)', tiles: ['jup_b'], hardness: 2.0 },
  // 土星
  { key: 'sat_sand', name: '金沙', tiles: ['sat_sand'], hardness: 0.6 },
  { key: 'ring_ice', name: '环冰', tiles: ['ring_ice'], hardness: 2.2 },
  // 天王星
  { key: 'ura_ice', name: '青冰', tiles: ['ura_ice'], hardness: 1.8 },
  // 海王星
  { key: 'nep_rock', name: '深蓝岩', tiles: ['nep_rock'], hardness: 2.2 },
  { key: 'nep_sea', name: '冰冷深海', tiles: ['nep_sea'], opaque: false, solid: false, liquid: true, hardness: Infinity },
  { key: 'ceramic_block', name: '陶瓷砖', tiles: ['ceramic_block'], hardness: 1.5 },
  { key: 'stone_brick', name: '石砖', tiles: ['stone_brick'], hardness: 1.5 },
  // 火箭零件
  { key: 'cockpit', name: '驾驶舱', tiles: ['cockpit_top', 'cockpit_side', 'metal'], hardness: 2.0 },
  { key: 'fuel_tank', name: '燃料箱', tiles: ['tank_end', 'tank_side', 'tank_end'], hardness: 2.0 },
  { key: 'oxy_tank', name: '氧气罐', tiles: ['oxy_end', 'oxy_side', 'oxy_end'], hardness: 2.0 },
  { key: 'engine', name: '火箭引擎', tiles: ['engine_top', 'engine_side', 'engine_bottom'], hardness: 2.5 },
  { key: 'heat_shield', name: '隔热板', tiles: ['shield'], hardness: 2.5 },
  { key: 'fin', name: '尾翼', tiles: ['fin'], hardness: 2.0 },
];

// ======================================================================
// 创造模式 / 盖房子用的方块 (大量新方块 + 异形方块: 台阶、半砖、栅栏、门、窗、火把、梯子、床、箱子...)
// shape: 异形方块类型; meta (方块附加数据, 朝向/开关/上下) 存在世界里
// ======================================================================
const WOODS = [['spruce', '云杉', [102, 78, 48]], ['birch', '白桦', [196, 179, 121]], ['jungle', '丛林', [160, 115, 80]], ['acacia', '金合欢', [168, 90, 50]], ['dark_oak', '深色橡木', [66, 43, 20]]];
const DYES = [['white', '白', [233, 236, 236]], ['orange', '橙', [240, 118, 19]], ['magenta', '品红', [189, 68, 179]], ['light_blue', '淡蓝', [58, 175, 217]], ['yellow', '黄', [248, 197, 39]], ['lime', '黄绿', [112, 185, 25]], ['pink', '粉', [237, 141, 172]], ['gray', '灰', [62, 68, 71]], ['light_gray', '淡灰', [142, 142, 134]], ['cyan', '青', [21, 137, 145]], ['purple', '紫', [121, 42, 172]], ['blue', '蓝', [53, 57, 157]], ['brown', '棕', [114, 71, 40]], ['green', '绿', [84, 109, 27]], ['red', '红', [160, 39, 34]], ['black', '黑', [20, 21, 25]]];
const EXT_COLORS = {};
const cube = (key, name, tiles, hardness = 1.5, more = {}) => DEFS.push({ key, name, tiles, hardness, cat: 'build', ...more });
for (const [k, n, col] of WOODS) { EXT_COLORS[k + '_planks'] = col; cube(k + '_planks', n + '木板', [k + '_planks'], 1.0, { tool: 'axe', need: 0, sound: 'wood' }); }
cube('birch_log', '白桦原木', ['birch_log_top', 'birch_log_side', 'birch_log_top'], 1.2, { tool: 'axe', need: 0, sound: 'wood' });
cube('spruce_log', '云杉原木', ['spruce_log_top', 'spruce_log_side', 'spruce_log_top'], 1.2, { tool: 'axe', need: 0, sound: 'wood' });
cube('smooth_stone', '平滑石头', ['smooth_stone'], 1.5); cube('bricks', '红砖', ['bricks'], 1.5); cube('mossy_cobble', '苔石', ['mossy_cobble'], 1.5);
cube('sandstone', '砂岩', ['sandstone_top', 'sandstone_side', 'sandstone_bottom'], 1.0); cube('quartz_block', '石英块', ['quartz_top', 'quartz_side', 'quartz_top'], 1.2);
cube('gravel', '沙砾', ['gravel'], 0.6, { sound: 'dirt' }); cube('clay', '黏土', ['clay'], 0.6, { sound: 'dirt' }); cube('terracotta', '陶瓦', ['terracotta'], 1.2); cube('snow_block', '雪块', ['snow_block'], 0.3, { sound: 'sand' });
cube('obsidian', '黑曜石', ['obsidian'], 6); cube('gold_block', '金块', ['gold_block'], 3, { sound: 'metal' }); cube('diamond_block', '钻石块', ['diamond_block'], 3, { sound: 'metal' }); cube('emerald_block', '绿宝石块', ['emerald_block'], 3, { sound: 'metal' });
cube('coal_block', '煤炭块', ['coal_block'], 2); cube('hay_block', '干草块', ['hay_top', 'hay_side', 'hay_top'], 0.5, { sound: 'grass' }); cube('pumpkin', '南瓜', ['pumpkin_top', 'pumpkin_side', 'pumpkin_top'], 1, { sound: 'wood', cat: 'deco' });
cube('glowstone', '萤石', ['glowstone'], 0.5, { sound: 'glass', cat: 'deco', emit: 1.35 }); cube('sea_lantern', '海晶灯', ['sea_lantern'], 0.5, { sound: 'glass', cat: 'deco', emit: 1.35 });
cube('bookshelf', '书架', ['planks', 'bookshelf_side', 'planks'], 1.0, { tool: 'axe', need: 0, sound: 'wood', cat: 'deco' });
for (const [k, n, col] of DYES) { EXT_COLORS['wool_' + k] = col; cube('wool_' + k, n + '色羊毛', ['wool_' + k], 0.4, { sound: 'grass', cat: 'dye' }); }
for (const [k, n] of [['red', '红'], ['blue', '蓝'], ['green', '绿'], ['yellow', '黄']]) cube('glass_' + k, n + '色玻璃', ['glass_' + k], 0.4, { opaque: false, drop: undefined, sound: 'glass', cat: 'dye' });
// ---- 异形方块 ----
const shaped = (key, name, tiles, shape, hardness, more = {}) => DEFS.push({ key, name, tiles, shape, hardness, opaque: false, cat: 'build', ...more });
const SLABS = [['oak', '橡木', 'planks', 'wood'], ['spruce', '云杉木', 'spruce_planks', 'wood'], ['birch', '白桦木', 'birch_planks', 'wood'], ['stone', '石头', 'smooth_stone'], ['cobble', '圆石', 'cobble'], ['stone_brick', '石砖', 'stone_brick'], ['brick', '红砖', 'bricks'], ['sandstone', '砂岩', 'sandstone_side'], ['quartz', '石英', 'quartz_side']];
for (const [k, n, full] of SLABS) shaped(k + '_slab', n + '半砖', full === 'sandstone_side' ? ['sandstone_top', 'sandstone_side', 'sandstone_bottom'] : full === 'quartz_side' ? ['quartz_top', 'quartz_side', 'quartz_top'] : [full], 'slab', 1.2, { full });
const STAIRS = [['oak', '橡木', 'planks'], ['spruce', '云杉木', 'spruce_planks'], ['birch', '白桦木', 'birch_planks'], ['dark_oak', '深色橡木', 'dark_oak_planks'], ['cobble', '圆石', 'cobble'], ['stone_brick', '石砖', 'stone_brick'], ['brick', '红砖', 'bricks'], ['sandstone', '砂岩', 'sandstone_side'], ['quartz', '石英', 'quartz_side']];
for (const [k, n, t] of STAIRS) shaped(k + '_stairs', n + '楼梯', t === 'sandstone_side' ? ['sandstone_top', 'sandstone_side', 'sandstone_bottom'] : t === 'quartz_side' ? ['quartz_top', 'quartz_side', 'quartz_top'] : [t], 'stairs', 1.2);
shaped('oak_fence', '橡木栅栏', ['planks'], 'fence', 1.0, { cat: 'deco' }); shaped('spruce_fence', '云杉木栅栏', ['spruce_planks'], 'fence', 1.0, { cat: 'deco' }); shaped('dark_oak_fence', '深色橡木栅栏', ['dark_oak_planks'], 'fence', 1.0, { cat: 'deco' });
shaped('cobble_wall', '圆石墙', ['cobble'], 'wall', 1.5, { cat: 'deco' });
shaped('oak_door', '橡木门', ['door_oak_top', 'door_oak_bottom'], 'door', 1.0, { cat: 'func', icon: 'flat', iconTile: 'door_oak_item', sound: 'wood' });
shaped('spruce_door', '云杉木门', ['door_spruce_top', 'door_spruce_bottom'], 'door', 1.0, { cat: 'func', icon: 'flat', iconTile: 'door_spruce_item', sound: 'wood' });
shaped('iron_door', '铁门', ['door_iron_top', 'door_iron_bottom'], 'door', 2.5, { cat: 'func', icon: 'flat', iconTile: 'door_iron_item', sound: 'metal' });
shaped('oak_trapdoor', '橡木活板门', ['trapdoor_oak'], 'trapdoor', 1.0, { cat: 'func', sound: 'wood' });
shaped('glass_pane', '玻璃板', ['glass'], 'pane', 0.4, { cat: 'build', sound: 'glass', icon: 'flat', iconTile: 'glass' });
shaped('torch', '火把', ['torch'], 'torch', 0.1, { cat: 'func', icon: 'flat', iconTile: 'torch', solid: false, emit: 1.4, sound: 'wood' });
shaped('ladder', '梯子', ['ladder'], 'ladder', 0.5, { cat: 'func', icon: 'flat', iconTile: 'ladder', solid: false, sound: 'wood' });
shaped('chest', '箱子', ['chest_top', 'chest_side', 'chest_top'], 'chest', 1.2, { cat: 'func', sound: 'wood' });
shaped('bed', '床', ['bed_top', 'bed_side', 'planks'], 'bed', 0.5, { cat: 'func', sound: 'wood' });
for (const [k, n] of [['white', '白'], ['red', '红'], ['blue', '蓝'], ['green', '绿'], ['yellow', '黄'], ['black', '黑']]) shaped('carpet_' + k, n + '色地毯', ['wool_' + k], 'carpet', 0.2, { cat: 'dye', sound: 'grass' });
shaped('poppy', '虞美人', ['poppy'], 'cross', 0.1, { cat: 'deco', solid: false, icon: 'flat', iconTile: 'poppy', sound: 'grass' });
shaped('dandelion', '蒲公英', ['dandelion'], 'cross', 0.1, { cat: 'deco', solid: false, icon: 'flat', iconTile: 'dandelion', sound: 'grass' });
shaped('tall_grass', '高草', ['tall_grass'], 'cross', 0.1, { cat: 'deco', solid: false, icon: 'flat', iconTile: 'tall_grass', sound: 'grass' });


// 挖掘信息: [工具类型, 需要的最低等级]  等级: 0=手 1=木 2=石 3=铁
const MINING = {
  stone: ['pickaxe', 1], cobble: ['pickaxe', 1], coal_ore: ['pickaxe', 1], iron_ore: ['pickaxe', 2], copper_ore: ['pickaxe', 2],
  mars_rock: ['pickaxe', 1], venus_rock: ['pickaxe', 2], basalt: ['pickaxe', 3], moon_rock: ['pickaxe', 1], sulfur: ['pickaxe', 1],
  he3_ore: ['pickaxe', 1], relic_block: ['pickaxe', 2], core_crystal: ['pickaxe', 3], hydro_ore: ['pickaxe', 3], ring_ore: ['pickaxe', 3], diamond_ore: ['pickaxe', 3], abyss_ore: ['pickaxe', 3],
  beacon: ['pickaxe', 0], jup_a: ['pickaxe', 1], jup_b: ['pickaxe', 1], sat_sand: ['shovel', 0], ring_ice: ['pickaxe', 1], ura_ice: ['pickaxe', 1], nep_rock: ['pickaxe', 2],
  metal: ['pickaxe', 2], ceramic_block: ['pickaxe', 1], stone_brick: ['pickaxe', 1], ice: ['pickaxe', 0], furnace: ['pickaxe', 1], pad: ['pickaxe', 2],
  cockpit: ['pickaxe', 2], fuel_tank: ['pickaxe', 2], oxy_tank: ['pickaxe', 2], engine: ['pickaxe', 2], heat_shield: ['pickaxe', 2], fin: ['pickaxe', 2],
  log: ['axe', 0], planks: ['axe', 0], table: ['axe', 0], leaves: ['axe', 0],
  dirt: ['shovel', 0], grass: ['shovel', 0], sand: ['shovel', 0], mars_sand: ['shovel', 0], moon_dust: ['shovel', 0],
};
DEFS.forEach((d) => { const m = MINING[d.key]; if (m) { d.tool = m[0]; d.need = m[1]; } });

export const BLOCKS = DEFS.map((d, i) => ({
  opaque: true, solid: true, liquid: false, hardness: 1, drop: undefined, tool: null, need: 0, keyFor: null, ...d, id: i,
}));
export const B = {};
BLOCKS.forEach((b) => { B[b.key] = b.id; if (b.drop === undefined) b.drop = b.key; });
export const BY_KEY = Object.fromEntries(BLOCKS.map((b) => [b.key, b]));

// ---------- 像素纹理 ----------
const TS = 16;
const tileKeys = [...new Set(BLOCKS.flatMap((b) => b.tiles || []))];
export const TILE_INDEX = Object.fromEntries(tileKeys.map((k, i) => [k, i]));
const COLS = 8;
const ROWS = Math.ceil(tileKeys.length / COLS);

const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
function shade(c, f) { return [c[0] * f, c[1] * f, c[2] * f]; }

// 画一个带噪点的底色
function fillNoise(ctx, base, amt, rnd) {
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const f = 1 + (rnd() - 0.5) * amt;
    ctx.fillStyle = rgb(...shade(base, f));
    ctx.fillRect(x, y, 1, 1);
  }
}
function specks(ctx, color, n, rnd, size = 2) {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rnd() * (TS - 1)), y = Math.floor(rnd() * (TS - 1));
    ctx.fillStyle = rgb(...color);
    ctx.fillRect(x, y, size, size > 1 && rnd() > 0.5 ? 1 : size);
  }
}

const PAINT = {
  dirt: (c, r) => { fillNoise(c, [134, 96, 67], 0.28, r); specks(c, [100, 70, 48], 8, r, 1); },
  grass_top: (c, r) => { fillNoise(c, [95, 159, 53], 0.3, r); specks(c, [120, 190, 70], 10, r, 1); },
  grass_side: (c, r) => {
    PAINT.dirt(c, r);
    for (let x = 0; x < TS; x++) {
      const h = 3 + (r() > 0.6 ? 2 : 0);
      for (let y = 0; y < h; y++) { c.fillStyle = rgb(...shade([95, 159, 53], 1 + (r() - 0.5) * 0.3)); c.fillRect(x, y, 1, 1); }
    }
  },
  stone: (c, r) => { fillNoise(c, [125, 125, 125], 0.22, r); specks(c, [100, 100, 100], 10, r); },
  cobble: (c, r) => {
    fillNoise(c, [115, 115, 115], 0.3, r);
    c.fillStyle = 'rgba(40,40,40,0.55)';
    for (const [x, y, w, h] of [[0, 5, 16, 1], [0, 11, 16, 1], [5, 0, 1, 5], [11, 5, 1, 6], [4, 11, 1, 5], [12, 11, 1, 5], [9, 0, 1, 5]]) c.fillRect(x, y, w, h);
  },
  sand: (c, r) => { fillNoise(c, [219, 207, 142], 0.16, r); specks(c, [200, 188, 120], 8, r, 1); },
  log_side: (c, r) => {
    for (let x = 0; x < TS; x++) {
      const f = 0.82 + ((x * 7) % 5) * 0.06 + (r() - 0.5) * 0.08;
      for (let y = 0; y < TS; y++) { c.fillStyle = rgb(...shade([102, 81, 50], f)); c.fillRect(x, y, 1, 1); }
    }
  },
  log_top: (c, r) => {
    fillNoise(c, [168, 134, 82], 0.12, r);
    c.strokeStyle = 'rgba(95,70,35,0.8)'; c.lineWidth = 1;
    for (const rad of [2.5, 5.5]) { c.beginPath(); c.arc(8, 8, rad, 0, 7); c.stroke(); }
    c.fillStyle = rgb(102, 81, 50); c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16);
  },
  leaves: (c, r) => { fillNoise(c, [58, 124, 40], 0.5, r); specks(c, [30, 90, 25], 22, r, 2); },
  planks: (c, r) => {
    fillNoise(c, [168, 133, 79], 0.14, r);
    c.fillStyle = 'rgba(70,50,25,0.6)';
    for (const y of [3, 7, 11, 15]) c.fillRect(0, y, 16, 1);
    for (const [x, y] of [[4, 0], [11, 4], [6, 8], [13, 12]]) c.fillRect(x, y, 1, 3);
  },
  table_top: (c, r) => {
    PAINT.planks(c, r);
    c.fillStyle = 'rgba(30,20,10,0.7)';
    for (const p of [4, 8, 12]) { c.fillRect(p, 2, 1, 12); c.fillRect(2, p, 12, 1); }
  },
  table_side: (c, r) => {
    PAINT.planks(c, r);
    c.fillStyle = rgb(120, 82, 40); c.fillRect(0, 0, 16, 4);
    c.fillStyle = rgb(70,70,70); c.fillRect(3, 6, 4, 2); c.fillRect(9, 5, 3, 5);
  },
  furnace_top: (c, r) => { fillNoise(c, [110, 110, 110], 0.2, r); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16); },
  furnace_front: (c, r) => {
    PAINT.furnace_top(c, r);
    c.fillStyle = rgb(30, 30, 30); c.fillRect(3, 6, 10, 7);
    c.fillStyle = rgb(230, 120, 30); c.fillRect(4, 10, 8, 2);
    c.fillStyle = rgb(255, 200, 60); c.fillRect(6, 11, 4, 1);
  },
  coal_ore: (c, r) => { PAINT.stone(c, r); specks(c, [30, 30, 30], 9, r, 2); },
  iron_ore: (c, r) => { PAINT.stone(c, r); specks(c, [212, 168, 134], 9, r, 2); },
  copper_ore: (c, r) => { PAINT.stone(c, r); specks(c, [200, 110, 60], 9, r, 2); specks(c, [90, 190, 150], 3, r, 1); },
  bedrock: (c, r) => { fillNoise(c, [55, 55, 55], 0.7, r); },
  water: (c, r) => { fillNoise(c, [50, 100, 220], 0.15, r); },
  glass: (c, r) => {
    c.clearRect(0, 0, 16, 16);
    c.fillStyle = 'rgba(190,225,255,0.25)'; c.fillRect(0, 0, 16, 16);
    c.fillStyle = 'rgba(220,240,255,0.9)'; c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16);
    c.fillRect(3, 3, 3, 1); c.fillRect(3, 3, 1, 3);
  },
  metal: (c, r) => {
    fillNoise(c, [190, 195, 205], 0.1, r);
    c.fillStyle = 'rgba(60,65,80,0.7)'; c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16);
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) c.fillRect(x, y, 1, 1);
  },
  mars_sand: (c, r) => { fillNoise(c, [181, 90, 52], 0.25, r); specks(c, [150, 70, 40], 10, r, 1); },
  mars_rock: (c, r) => { fillNoise(c, [140, 72, 50], 0.3, r); specks(c, [100, 50, 35], 12, r); },
  ice: (c, r) => { fillNoise(c, [170, 215, 245], 0.12, r); specks(c, [235, 248, 255], 8, r, 1); },
  venus_rock: (c, r) => { fillNoise(c, [196, 156, 70], 0.3, r); specks(c, [150, 110, 45], 12, r); },
  basalt: (c, r) => { fillNoise(c, [58, 54, 62], 0.35, r); specks(c, [30, 28, 34], 10, r); },
  sulfur: (c, r) => { fillNoise(c, [225, 215, 60], 0.25, r); specks(c, [190, 175, 30], 10, r, 1); },
  lava: (c, r) => { fillNoise(c, [235, 100, 20], 0.5, r); specks(c, [255, 210, 70], 14, r, 2); },
  moon_dust: (c, r) => { fillNoise(c, [168, 168, 165], 0.2, r); specks(c, [140, 140, 138], 10, r, 1); },
  moon_rock: (c, r) => { fillNoise(c, [118, 118, 120], 0.3, r); specks(c, [90, 90, 92], 12, r); },
  pad: (c, r) => {
    fillNoise(c, [80, 85, 95], 0.1, r);
    c.fillStyle = rgb(240, 200, 40);
    for (let i = -16; i < 16; i += 8) for (let k = 0; k < 16; k++) { const x = i + k; if (x >= 0 && x < 16 && k < 4) c.fillRect(x, k, 2, 1); }
    c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1);
  },
};

Object.assign(PAINT, {
  he3_ore: (c, r) => { PAINT.moon_rock(c, r); specks(c, [255, 200, 80], 10, r, 2); specks(c, [255, 240, 160], 4, r, 1); },
  relic_block: (c, r) => { fillNoise(c, [110, 50, 40], 0.25, r); c.fillStyle = rgb(240, 200, 70); c.fillRect(3, 3, 10, 1); c.fillRect(3, 12, 10, 1); c.fillRect(3, 3, 1, 10); c.fillRect(12, 3, 1, 10); c.fillRect(6, 6, 4, 4); },
  core_crystal: (c, r) => { PAINT.basalt(c, r); specks(c, [255, 70, 40], 12, r, 2); specks(c, [255, 190, 90], 6, r, 1); },
  hydro_ore: (c, r) => { PAINT.jup_b(c, r); specks(c, [200, 215, 230], 11, r, 2); specks(c, [255, 255, 255], 4, r, 1); },
  ring_ore: (c, r) => { PAINT.ring_ice(c, r); specks(c, [170, 90, 220], 11, r, 2); specks(c, [230, 190, 255], 4, r, 1); },
  diamond_ore: (c, r) => { PAINT.ura_ice(c, r); specks(c, [235, 250, 255], 11, r, 2); specks(c, [120, 230, 255], 5, r, 1); },
  abyss_ore: (c, r) => { PAINT.nep_rock(c, r); specks(c, [60, 230, 255], 11, r, 2); specks(c, [200, 255, 255], 4, r, 1); },
  beacon: (c, r) => { fillNoise(c, [255, 245, 190], 0.1, r); c.fillStyle = rgb(255, 120, 60); for (let i = 0; i < 16; i += 4) c.fillRect(0, i, 16, 2); },
  jup_a: (c, r) => { fillNoise(c, [196, 120, 62], 0.28, r); specks(c, [150, 80, 40], 12, r); },
  jup_b: (c, r) => { fillNoise(c, [232, 205, 165], 0.22, r); specks(c, [200, 170, 130], 12, r); },
  sat_sand: (c, r) => { fillNoise(c, [228, 205, 130], 0.18, r); specks(c, [200, 175, 100], 9, r, 1); },
  ring_ice: (c, r) => { fillNoise(c, [215, 225, 235], 0.14, r); c.fillStyle = 'rgba(180,170,140,.5)'; for (const y of [3, 9, 13]) c.fillRect(0, y, 16, 1); },
  ura_ice: (c, r) => { fillNoise(c, [140, 225, 230], 0.16, r); specks(c, [200, 250, 255], 9, r, 1); },
  nep_rock: (c, r) => { fillNoise(c, [40, 60, 130], 0.3, r); specks(c, [25, 35, 90], 12, r); },
  nep_sea: (c, r) => { fillNoise(c, [25, 40, 120], 0.25, r); specks(c, [70, 110, 200], 8, r, 1); },
  ceramic_block: (c, r) => { fillNoise(c, [226, 190, 150], 0.1, r); c.fillStyle = 'rgba(110,70,40,.55)'; for (const p of [0, 8]) { c.fillRect(0, p, 16, 1); } for (const [x, y] of [[4, 0], [12, 0], [0, 8], [8, 8]]) c.fillRect(x, y, 1, 8); },
  stone_brick: (c, r) => { fillNoise(c, [128, 128, 130], 0.14, r); c.fillStyle = 'rgba(30,30,30,.6)'; for (const p of [0, 8]) c.fillRect(0, p, 16, 1); for (const [x, y] of [[8, 0], [0, 8], [8, 8]]) c.fillRect(x === 0 ? 3 : x, y === 0 ? 1 : y, 1, 7); },
  cockpit_top: (c, r) => { PAINT.metal(c, r); c.fillStyle = rgb(70, 120, 190); c.fillRect(4, 4, 8, 8); c.fillStyle = rgb(150, 200, 240); c.fillRect(5, 5, 3, 2); },
  cockpit_side: (c, r) => { PAINT.metal(c, r); c.fillStyle = rgb(40, 80, 150); c.fillRect(3, 4, 10, 6); c.fillStyle = rgb(130, 190, 240); c.fillRect(4, 5, 4, 2); c.fillRect(4, 5, 2, 4); },
  tank_end: (c, r) => { PAINT.metal(c, r); c.fillStyle = rgb(210, 70, 40); c.fillRect(3, 3, 10, 10); c.fillStyle = rgb(240, 110, 70); c.fillRect(4, 4, 8, 2); },
  tank_side: (c, r) => { fillNoise(c, [225, 225, 230], 0.08, r); c.fillStyle = rgb(210, 70, 40); c.fillRect(0, 6, 16, 4); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16); },
  oxy_end: (c, r) => { PAINT.metal(c, r); c.fillStyle = rgb(60, 150, 230); c.fillRect(3, 3, 10, 10); c.fillStyle = rgb(130, 200, 250); c.fillRect(4, 4, 8, 2); },
  oxy_side: (c, r) => { fillNoise(c, [225, 225, 230], 0.08, r); c.fillStyle = rgb(60, 150, 230); c.fillRect(0, 6, 16, 4); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16); },
  engine_top: (c, r) => { PAINT.metal(c, r); c.fillStyle = rgb(50, 50, 55); c.fillRect(4, 4, 8, 8); },
  engine_side: (c, r) => { fillNoise(c, [70, 72, 80], 0.15, r); c.fillStyle = rgb(190, 195, 205); c.fillRect(0, 0, 16, 4); c.fillStyle = rgb(30, 30, 35); c.fillRect(0, 4, 16, 1); c.fillRect(3, 6, 2, 10); c.fillRect(11, 6, 2, 10); },
  engine_bottom: (c, r) => { fillNoise(c, [40, 40, 45], 0.2, r); c.fillStyle = rgb(255, 140, 40); c.fillRect(3, 3, 10, 10); c.fillStyle = rgb(255, 230, 120); c.fillRect(5, 5, 6, 6); },
  shield: (c, r) => { fillNoise(c, [230, 200, 160], 0.12, r); c.fillStyle = 'rgba(80,50,30,.55)'; for (const p of [0, 8]) { c.fillRect(0, p, 16, 1); c.fillRect(p, 0, 1, 16); } },
  fin: (c, r) => { PAINT.metal(c, r); c.fillStyle = rgb(200, 60, 40); c.fillRect(0, 0, 16, 3); },
});

// ---- 新方块的像素贴图 (尽量接近原版风格) ----
const px = (c, x, y, col) => { c.fillStyle = rgb(...col); c.fillRect(x, y, 1, 1); };
const planksPaint = (base) => (c, r) => {
  fillNoise(c, base, 0.1, r);
  c.fillStyle = 'rgba(0,0,0,.28)'; for (const y of [3, 7, 11, 15]) c.fillRect(0, y, 16, 1);
  c.fillStyle = 'rgba(0,0,0,.16)'; for (const [x, y] of [[4, 0], [11, 4], [6, 8], [13, 12]]) c.fillRect(x, y, 1, 3);
  c.fillStyle = 'rgba(255,255,255,.07)'; for (const y of [0, 4, 8, 12]) c.fillRect(0, y, 16, 1);
};
const logSide = (bark, dark) => (c, r) => { for (let x = 0; x < TS; x++) { const f = 0.8 + ((x * 7) % 5) * 0.07 + (r() - 0.5) * 0.1; for (let y = 0; y < TS; y++) px(c, x, y, shade(bark, f)); } if (dark) for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(20,20,20,.75)'; c.fillRect(Math.floor(r() * 15), Math.floor(r() * 15), 2 + (r() > 0.5 ? 1 : 0), 1); } };
const logTop = (ring, bark) => (c, r) => { fillNoise(c, ring, 0.1, r); c.strokeStyle = rgb(...shade(ring, 0.78)); c.lineWidth = 1; c.strokeRect(4.5, 4.5, 7, 7); c.strokeRect(6.5, 6.5, 3, 3); c.fillStyle = rgb(...bark); c.fillRect(0, 0, 16, 2); c.fillRect(0, 14, 16, 2); c.fillRect(0, 0, 2, 16); c.fillRect(14, 0, 2, 16); };
const wool = (col) => (c, r) => { fillNoise(c, col, 0.1, r); c.fillStyle = 'rgba(0,0,0,.06)'; for (let y = 1; y < 16; y += 2) c.fillRect(0, y, 16, 1); c.fillStyle = 'rgba(255,255,255,.05)'; for (let x = 1; x < 16; x += 2) c.fillRect(x, 0, 1, 16); };
const tintGlass = (col) => (c, r) => { c.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},.38)`; c.fillRect(0, 0, 16, 16); c.fillStyle = rgb(...col); c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(2, 2, 3, 1); c.fillRect(2, 2, 1, 3); c.fillRect(6, 3, 1, 1); };
const doorTile = (wood, top, iron) => (c, r) => {
  if (iron) { fillNoise(c, [196, 198, 204], 0.1, r); c.fillStyle = 'rgba(60,60,70,.6)'; c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16); for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12]]) px(c, x, y, [90, 92, 100]); if (top) { c.fillStyle = rgb(150, 190, 220); c.fillRect(3, 3, 10, 4); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(4, 4, 3, 1); } else { c.fillStyle = 'rgba(60,60,70,.45)'; c.fillRect(3, 3, 10, 9); } return; }
  fillNoise(c, wood, 0.1, r); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16); c.fillRect(7, 0, 2, 16);
  if (top) { c.fillStyle = rgb(30, 25, 20); for (const x of [2, 10]) c.fillRect(x, 2, 4, 3); c.fillStyle = rgb(190, 225, 245); for (const x of [2, 10]) c.fillRect(x + 1, 3, 2, 1); }
  else { c.fillStyle = 'rgba(0,0,0,.22)'; for (const x of [2, 10]) { c.fillRect(x, 3, 4, 4); c.fillRect(x, 9, 4, 4); } px(c, 12, 8, [230, 200, 80]); px(c, 13, 8, [230, 200, 80]); }
};
const doorItem = (wood, iron) => (c, r) => { c.save(); doorTile(wood, true, iron)(c, r); c.restore(); c.save(); c.translate(0, 8); c.beginPath(); c.rect(0, 0, 16, 8); c.clip(); c.clearRect(0, 0, 16, 8); c.restore(); };
Object.assign(PAINT, {
  ...Object.fromEntries(WOODS.map(([k, , col]) => [k + '_planks', planksPaint(col)])),
  birch_log_side: logSide([232, 230, 222], true), birch_log_top: logTop([196, 179, 121], [225, 222, 214]),
  spruce_log_side: logSide([60, 42, 24], false), spruce_log_top: logTop([114, 84, 48], [58, 40, 22]),
  smooth_stone: (c, r) => { fillNoise(c, [158, 158, 160], 0.05, r); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, 15, 16, 1); c.fillRect(15, 0, 1, 16); },
  bricks: (c, r) => { fillNoise(c, [150, 80, 66], 0.18, r); c.fillStyle = rgb(190, 186, 178); for (const y of [0, 4, 8, 12]) c.fillRect(0, y, 16, 1); for (const [x, y] of [[4, 1], [12, 1], [0, 5], [8, 5], [4, 9], [12, 9], [0, 13], [8, 13]]) c.fillRect(x, y, 1, 3); },
  mossy_cobble: (c, r) => { PAINT.cobble(c, r); specks(c, [70, 120, 50], 26, r, 2); specks(c, [50, 95, 40], 10, r, 1); },
  sandstone_top: (c, r) => { fillNoise(c, [222, 207, 156], 0.07, r); },
  sandstone_side: (c, r) => { fillNoise(c, [219, 203, 150], 0.08, r); c.fillStyle = 'rgba(160,140,90,.5)'; c.fillRect(0, 3, 16, 1); c.fillRect(0, 12, 16, 1); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, 4, 16, 3); },
  sandstone_bottom: (c, r) => { fillNoise(c, [210, 195, 142], 0.07, r); },
  quartz_top: (c, r) => { fillNoise(c, [236, 232, 224], 0.04, r); c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, 0, 16, 1); c.fillRect(0, 0, 1, 16); },
  quartz_side: (c, r) => { fillNoise(c, [236, 232, 224], 0.04, r); c.fillStyle = 'rgba(170,165,155,.5)'; c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(4, 5, 1, 6); c.fillRect(11, 5, 1, 6); },
  gravel: (c, r) => { fillNoise(c, [136, 128, 126], 0.35, r); specks(c, [96, 92, 90], 22, r, 2); specks(c, [170, 164, 160], 14, r, 1); },
  clay: (c, r) => { fillNoise(c, [160, 166, 179], 0.07, r); },
  terracotta: (c, r) => { fillNoise(c, [152, 94, 67], 0.08, r); },
  snow_block: (c, r) => { fillNoise(c, [248, 252, 252], 0.04, r); specks(c, [225, 235, 240], 6, r, 1); },
  obsidian: (c, r) => { fillNoise(c, [20, 14, 32], 0.25, r); specks(c, [70, 40, 110], 8, r, 1); },
  gold_block: (c, r) => { fillNoise(c, [250, 212, 60], 0.1, r); c.fillStyle = 'rgba(255,255,200,.55)'; c.fillRect(1, 1, 14, 1); c.fillRect(1, 1, 1, 14); c.fillStyle = 'rgba(150,100,10,.5)'; c.fillRect(1, 14, 14, 1); c.fillRect(14, 1, 1, 14); },
  diamond_block: (c, r) => { fillNoise(c, [100, 220, 215], 0.1, r); c.fillStyle = 'rgba(230,255,255,.6)'; c.fillRect(1, 1, 14, 1); c.fillRect(1, 1, 1, 14); c.fillStyle = 'rgba(20,120,130,.5)'; c.fillRect(1, 14, 14, 1); c.fillRect(14, 1, 1, 14); },
  emerald_block: (c, r) => { fillNoise(c, [60, 200, 100], 0.1, r); c.fillStyle = 'rgba(200,255,210,.55)'; c.fillRect(1, 1, 14, 1); c.fillRect(1, 1, 1, 14); c.fillStyle = 'rgba(10,100,40,.5)'; c.fillRect(1, 14, 14, 1); c.fillRect(14, 1, 1, 14); },
  coal_block: (c, r) => { fillNoise(c, [22, 22, 24], 0.3, r); specks(c, [50, 50, 54], 12, r, 1); },
  hay_top: (c, r) => { fillNoise(c, [196, 160, 40], 0.18, r); c.strokeStyle = 'rgba(120,80,10,.55)'; c.strokeRect(2.5, 2.5, 11, 11); },
  hay_side: (c, r) => { fillNoise(c, [206, 172, 50], 0.2, r); c.fillStyle = rgb(150, 100, 30); c.fillRect(0, 3, 16, 2); c.fillRect(0, 11, 16, 2); for (let i = 0; i < 18; i++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), [236, 206, 90]); },
  pumpkin_top: (c, r) => { fillNoise(c, [212, 130, 24], 0.15, r); c.fillStyle = rgb(90, 120, 30); c.fillRect(6, 6, 4, 4); },
  pumpkin_side: (c, r) => { fillNoise(c, [220, 138, 30], 0.12, r); c.fillStyle = 'rgba(120,60,0,.35)'; for (const x of [3, 7, 11]) c.fillRect(x, 0, 1, 16); },
  glowstone: (c, r) => { fillNoise(c, [246, 196, 100], 0.22, r); specks(c, [255, 240, 170], 22, r, 2); specks(c, [200, 120, 40], 14, r, 1); },
  sea_lantern: (c, r) => { fillNoise(c, [200, 232, 226], 0.1, r); c.fillStyle = rgb(80, 150, 160); c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16); c.fillStyle = rgb(240, 255, 250); c.fillRect(4, 4, 8, 8); c.fillStyle = rgb(110, 190, 200); c.fillRect(7, 4, 2, 8); c.fillRect(4, 7, 8, 2); },
  bookshelf_side: (c, r) => { planksPaint([160, 130, 80])(c, r); const cols = [[140, 40, 40], [50, 80, 140], [60, 120, 60], [160, 120, 40], [100, 60, 130], [200, 190, 170]]; for (const y0 of [1, 9]) { c.fillStyle = 'rgba(40,25,10,.8)'; c.fillRect(0, y0, 16, 6); let x = 0; while (x < 16) { const w = 1 + Math.floor(r() * 2); c.fillStyle = rgb(...cols[Math.floor(r() * cols.length)]); c.fillRect(x, y0 + 1, w, 5); x += w + (r() > 0.7 ? 1 : 0); } } },
  ...Object.fromEntries(DYES.map(([k, , col]) => ['wool_' + k, wool(col)])),
  glass_red: tintGlass([220, 60, 50]), glass_blue: tintGlass([60, 90, 220]), glass_green: tintGlass([60, 180, 80]), glass_yellow: tintGlass([235, 200, 50]),
  door_oak_bottom: doorTile([160, 126, 78], false), door_oak_top: doorTile([160, 126, 78], true), door_oak_item: doorItem([160, 126, 78]),
  door_spruce_bottom: doorTile([98, 72, 42], false), door_spruce_top: doorTile([98, 72, 42], true), door_spruce_item: doorItem([98, 72, 42]),
  door_iron_bottom: doorTile(null, false, true), door_iron_top: doorTile(null, true, true), door_iron_item: doorItem(null, true),
  trapdoor_oak: (c, r) => { planksPaint([160, 126, 78])(c, r); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16); c.fillRect(0, 7, 16, 2); c.fillRect(7, 0, 2, 16); },
  torch: (c) => { c.fillStyle = rgb(110, 78, 36); c.fillRect(7, 9, 2, 7); c.fillStyle = rgb(70, 48, 20); c.fillRect(8, 9, 1, 7); c.fillStyle = rgb(255, 200, 40); c.fillRect(7, 6, 2, 3); c.fillStyle = rgb(255, 245, 160); c.fillRect(7, 7, 2, 1); c.fillStyle = rgb(255, 110, 20); c.fillRect(7, 6, 2, 1); },
  ladder: (c) => { c.fillStyle = rgb(120, 86, 40); c.fillRect(2, 0, 2, 16); c.fillRect(12, 0, 2, 16); for (const y of [2, 6, 10, 14]) c.fillRect(3, y, 10, 2); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(3, 0, 1, 16); c.fillRect(13, 0, 1, 16); },
  chest_top: (c, r) => { fillNoise(c, [160, 112, 48], 0.1, r); c.fillStyle = 'rgba(60,30,10,.7)'; c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16); },
  chest_side: (c, r) => { fillNoise(c, [168, 118, 52], 0.1, r); c.fillStyle = 'rgba(60,30,10,.7)'; c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16); c.fillRect(0, 5, 16, 1); c.fillStyle = rgb(200, 200, 205); c.fillRect(7, 4, 2, 3); c.fillStyle = rgb(110, 110, 120); c.fillRect(7, 6, 2, 1); },
  bed_top: (c, r) => { fillNoise(c, [190, 40, 40], 0.1, r); c.fillStyle = rgb(240, 240, 240); c.fillRect(0, 0, 16, 5); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, 5, 16, 1); },
  bed_side: (c, r) => { fillNoise(c, [190, 40, 40], 0.1, r); c.fillStyle = rgb(150, 110, 60); c.fillRect(0, 9, 16, 7); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(0, 9, 16, 1); },
  poppy: (c) => { c.fillStyle = rgb(60, 140, 40); c.fillRect(7, 7, 2, 9); c.fillRect(5, 11, 2, 2); c.fillStyle = rgb(210, 30, 30); c.fillRect(5, 3, 6, 5); c.fillStyle = rgb(120, 10, 10); c.fillRect(7, 5, 2, 2); },
  dandelion: (c) => { c.fillStyle = rgb(60, 140, 40); c.fillRect(7, 8, 2, 8); c.fillStyle = rgb(250, 220, 40); c.fillRect(5, 4, 6, 5); c.fillStyle = rgb(210, 160, 10); c.fillRect(7, 6, 2, 2); },
  tall_grass: (c, r) => { for (const [x, h] of [[2, 9], [5, 12], [8, 8], [10, 13], [13, 9]]) { c.fillStyle = rgb(82 + (r() * 30) | 0, 150 + (r() * 30) | 0, 48); c.fillRect(x, 16 - h, 2, h); c.fillRect(x + (r() > 0.5 ? 1 : -1), 16 - h - 1, 1, 2); } },
});

let atlas = null;
export function atlasGrid() { return [COLS, ROWS]; }
export function getAtlas() {
  if (atlas) return atlas;
  const canvas = document.createElement('canvas');
  canvas.width = COLS * TS; canvas.height = ROWS * TS;
  const ctx = canvas.getContext('2d');
  tileKeys.forEach((key, i) => {
    const tile = document.createElement('canvas'); tile.width = tile.height = TS;
    const tc = tile.getContext('2d');
    const rnd = mulberry32(1234 + i * 77);
    (PAINT[key] || PAINT.stone)(tc, rnd);
    ctx.drawImage(tile, (i % COLS) * TS, Math.floor(i / COLS) * TS);
  });
  const avg = {};
  tileKeys.forEach((key, i) => {
    const d = ctx.getImageData((i % COLS) * TS, Math.floor(i / COLS) * TS, TS, TS).data; let r = 0, g = 0, b = 0, n = 0;
    for (let q = 0; q < d.length; q += 4) if (d[q + 3] > 40) { r += d[q]; g += d[q + 1]; b += d[q + 2]; n++; }
    avg[key] = n ? [r / n / 255, g / n / 255, b / n / 255] : [0.8, 0.9, 1];
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  atlas = { canvas, tex, avg };
  return atlas;
}

// UV 矩形: [u0, v0, u1, v1]
export function tileUV(key) {
  const i = TILE_INDEX[key];
  const col = i % COLS, row = Math.floor(i / COLS);
  const e = 0.0005;
  return [col / COLS + e, 1 - (row + 1) / ROWS + e, (col + 1) / COLS - e, 1 - row / ROWS - e];
}


// 方块的平均颜色 (给碎屑粒子用)
export function blockColor(key) {
  const b = BY_KEY[key]; const a = getAtlas().avg;
  const t = b && b.tiles ? (b.tiles[1] || b.tiles[0]) : null;
  return (t && a[t]) || [0.6, 0.6, 0.6];
}
const SOUND = { grass: 'grass', dirt: 'dirt', leaves: 'grass', sand: 'sand', mars_sand: 'sand', sat_sand: 'sand', moon_dust: 'sand', log: 'wood', planks: 'wood', table: 'wood',
  glass: 'glass', ice: 'glass', ura_ice: 'glass', ring_ice: 'glass', metal: 'metal', cockpit: 'metal', fuel_tank: 'metal', oxy_tank: 'metal', engine: 'metal', heat_shield: 'metal', fin: 'metal', pad: 'metal',
  water: 'water', nep_sea: 'water', lava: 'water' };
export const blockSound = (key) => SOUND[key] || (BY_KEY[key] && BY_KEY[key].sound) || 'stone';

// 给界面用的图标 (data URL)
const iconCache = {};
export function blockIcon(key) {
  if (iconCache[key]) return iconCache[key];
  const b = BY_KEY[key];
  const { canvas } = getAtlas();
  const out = document.createElement('canvas'); out.width = out.height = 32;
  const o = out.getContext('2d'); o.imageSmoothingEnabled = false;
  const tile = (name) => {
    const i = TILE_INDEX[name]; return [(i % COLS) * TS, Math.floor(i / COLS) * TS];
  };
  if (b.icon === 'flat') {       // 门、火把、梯子、花等: 直接画贴图
    const [sx, sy] = tile(b.iconTile || b.tiles[0]);
    o.drawImage(canvas, sx, sy, TS, TS, 2, 2, 28, 28);
    iconCache[key] = out.toDataURL(); return iconCache[key];
  }
  const [top, side] = [b.tiles[0], b.tiles[1] || b.tiles[0]];
  // 简易等距立方体
  const draw = (name, a, bb, c, d, e, f, dim) => {
    const [sx, sy] = tile(name);
    o.save(); o.setTransform(a, bb, c, d, e, f);
    o.drawImage(canvas, sx, sy, TS, TS, 0, 0, 1, 1);
    if (dim) { o.fillStyle = `rgba(0,0,0,${dim})`; o.fillRect(0, 0, 1, 1); }
    o.restore();
  };
  // 顶面
  draw(top, 8, 4, -8, 4, 16, 1, 0);
  // 左面
  draw(side, 8, 4, 0, 12, 8, 5, 0.18);
  // 右面
  draw(side, 8, -4, 0, 12, 16, 9, 0.32);
  iconCache[key] = out.toDataURL();
  return iconCache[key];
}


// ======================================================================
// 异形方块的碰撞盒 / 外形盒 (局部坐标 0..1)。meta: 朝向 / 开关 / 上下
//   朝向 0=北(-z) 1=东(+x) 2=南(+z) 3=西(-x)
// ======================================================================
export const FACING = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const PANEL = (f, t = 3 / 16) => [[0, 0, 0, 1, 1, t], [1 - t, 0, 0, 1, 1, 1], [0, 0, 1 - t, 1, 1, 1], [0, 0, 0, t, 1, 1]][f];
// 栅栏 / 墙 / 玻璃板会和旁边的同类方块或实心方块连起来
export function connects(world, def, x, y, z, dx, dz) {
  const n = BLOCKS[world.get(x + dx, y, z + dz)];
  if (def.shape === 'pane') return n.shape === 'pane' || (n.opaque && n.solid) || n.key === 'glass';
  return n.shape === 'fence' || n.shape === 'wall' || (n.opaque && n.solid && !n.liquid && !n.shape);
}
export function blockBoxes(def, meta, world, x, y, z, phys = false) {
  switch (def.shape) {
    case 'slab': return [(meta & 1) ? [0, 0.5, 0, 1, 1, 1] : [0, 0, 0, 1, 0.5, 1]];
    case 'stairs': {
      const f = meta & 3, top = (meta >> 2) & 1;
      const step = [[0, 0, 0, 1, 1, 0.5], [0.5, 0, 0, 1, 1, 1], [0, 0, 0.5, 1, 1, 1], [0, 0, 0, 0.5, 1, 1]][f];
      return top ? [[0, 0.5, 0, 1, 1, 1], [step[0], 0, step[2], step[3], 0.5, step[5]]] : [[0, 0, 0, 1, 0.5, 1], [step[0], 0.5, step[2], step[3], 1, step[5]]];
    }
    case 'fence': case 'wall': case 'pane': {
      const fence = def.shape === 'fence', wall = def.shape === 'wall', h = phys && !def.shape.startsWith('pane') ? 1.5 : 1;
      const a = fence ? 7 / 16 : wall ? 4 / 16 : 7 / 16, b = 1 - a, boxes = [[a, 0, a, b, h, b]];
      const t0 = fence ? 7 / 16 : wall ? 5 / 16 : 7.5 / 16, t1 = 1 - t0;
      let any = false;
      for (let i = 0; i < 4; i++) {
        const [dx, dz] = FACING[i];
        if (!world || !connects(world, def, x, y, z, dx, dz)) continue;
        any = true;
        const hh = fence ? (phys ? 1.5 : null) : h;
        const L = [[t0, 0, 0, t1, 0, a], [b, 0, t0, 1, 0, t1], [t0, 0, b, t1, 0, 1], [0, 0, t0, a, 0, t1]][i];
        if (fence && !phys) { boxes.push([L[0], 6 / 16, L[2], L[3], 9 / 16, L[5]], [L[0], 12 / 16, L[2], L[3], 15 / 16, L[5]]); }
        else boxes.push([L[0], 0, L[2], L[3], fence ? hh : (wall ? 14 / 16 : 1), L[5]]);
      }
      if (def.shape === 'pane' && !any) boxes.push([0, 0, t0, 1, 1, t1]);
      return boxes;
    }
    case 'door': { const f = (meta >> 2) & 1 ? (meta + 3) & 3 : meta & 3; return [PANEL(f)]; }
    case 'trapdoor': {
      const f = meta & 3, open = (meta >> 2) & 1, top = (meta >> 3) & 1;
      if (open) return [PANEL(f)];
      return [top ? [0, 13 / 16, 0, 1, 1, 1] : [0, 0, 0, 1, 3 / 16, 1]];
    }
    case 'ladder': return [PANEL(meta & 3, 1 / 16)];
    case 'torch': return [[7 / 16, 0, 7 / 16, 9 / 16, 10 / 16, 9 / 16]];
    case 'chest': return [[1 / 16, 0, 1 / 16, 15 / 16, 14 / 16, 15 / 16]];
    case 'bed': return [[0, 0, 0, 1, 9 / 16, 1]];
    case 'carpet': return [[0, 0, 0, 1, 1 / 16, 1]];
    default: return [[0, 0, 0, 1, 1, 1]];
  }
}
// 拼成整块的半砖 (同种半砖上下叠在一起 = 完整方块)
export const SLAB_FULL = {};
BLOCKS.forEach((b) => { if (b.shape === 'slab' && b.full) { const full = { sandstone_side: 'sandstone', quartz_side: 'quartz_block', planks: 'planks', spruce_planks: 'spruce_planks', birch_planks: 'birch_planks', smooth_stone: 'smooth_stone', cobble: 'cobble', stone_brick: 'stone_brick', bricks: 'bricks' }[b.full]; if (full) SLAB_FULL[b.key] = full; } });
