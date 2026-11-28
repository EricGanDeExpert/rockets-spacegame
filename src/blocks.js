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
  { key: 'leaves', name: '树叶', tiles: ['leaves'], hardness: 0.2, opaque: false, drop: null },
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

// ---------- 高清图集 ----------
// 先用 16×16 的"像素配方"画出每块,再放大到 64×64: 像素边缘柔化 + 细颗粒 + 微弱斜边高光,
// 并在每格四周用环绕像素做出血边,这样开了 mipmap 后远处也不会串色。
const HD = 64, PAD = 8, CELL = HD + PAD * 2;
const ATLAS_W = COLS * CELL, ATLAS_H = ROWS * CELL;
const NO_BEVEL = new Set(['water', 'lava', 'nep_sea', 'glass', 'grass_side', 'leaves', 'pad']);
const hash2 = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 982451653); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const ss = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
function vnoise(x, y, s) { // 平铺的值噪声 (周期 = HD)
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const P = HD; const w = (v) => ((v % P) + P) % P;
  const a = hash2(w(xi), w(yi), s), b = hash2(w(xi + 1), w(yi), s), c = hash2(w(xi), w(yi + 1), s), d = hash2(w(xi + 1), w(yi + 1), s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function upscaleTile(src16, key, seed) {
  const sd = src16.getContext('2d').getImageData(0, 0, TS, TS).data;
  const out = document.createElement('canvas'); out.width = out.height = HD;
  const ox = out.getContext('2d'), img = ox.createImageData(HD, HD), o = img.data;
  const k = HD / TS, bevel = !NO_BEVEL.has(key) && !/^(he3|relic|core|hydro|ring_ore|diamond|abyss|beacon)/.test(key) ? 1 : 0.4;
  const at = (i, j, c) => sd[(((j + TS) % TS) * TS + ((i + TS) % TS)) * 4 + c];
  for (let Y = 0; Y < HD; Y++) for (let X = 0; X < HD; X++) {
    const u = (X + 0.5) / k - 0.5, v = (Y + 0.5) / k - 0.5;
    const i0 = Math.floor(u), j0 = Math.floor(v);
    const tx = ss(0.2, 0.8, u - i0), ty = ss(0.2, 0.8, v - j0);
    const px = [0, 0, 0, 0];
    for (let c = 0; c < 4; c++) {
      const a = at(i0, j0, c), b = at(i0 + 1, j0, c), cc = at(i0, j0 + 1, c), d = at(i0 + 1, j0 + 1, c);
      px[c] = (a + (b - a) * tx) * (1 - ty) + (cc + (d - cc) * tx) * ty;
    }
    // 细颗粒: 两层噪声
    const g = (vnoise(X * 0.5, Y * 0.5, seed) - 0.5) * 0.14 + (vnoise(X * 0.16, Y * 0.16, seed + 9) - 0.5) * 0.12 + (hash2(X, Y, seed + 3) - 0.5) * 0.06;
    // 斜边: 左上亮、右下暗
    const e = Math.min(X, Y), f = Math.min(HD - 1 - X, HD - 1 - Y);
    const hl = Math.max(0, 1 - e / 3) * 0.1 * bevel, sh = Math.max(0, 1 - f / 3) * 0.16 * bevel;
    const m = 1 + g + hl - sh;
    const n = (Y * HD + X) * 4;
    o[n] = Math.min(255, px[0] * m); o[n + 1] = Math.min(255, px[1] * m); o[n + 2] = Math.min(255, px[2] * m); o[n + 3] = px[3];
  }
  ox.putImageData(img, 0, 0);
  return out;
}

let atlas = null;
export function getAtlas() {
  if (atlas) return atlas;
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_W; canvas.height = ATLAS_H;
  const ctx = canvas.getContext('2d');
  const avg = {};
  tileKeys.forEach((key, i) => {
    const tile = document.createElement('canvas'); tile.width = tile.height = TS;
    const tc = tile.getContext('2d', { willReadFrequently: true });
    const rnd = mulberry32(1234 + i * 77);
    (PAINT[key] || PAINT.stone)(tc, rnd);
    const hd = upscaleTile(tile, key, 100 + i * 13);
    const cx = (i % COLS) * CELL, cy = Math.floor(i / COLS) * CELL;
    ctx.save(); ctx.beginPath(); ctx.rect(cx, cy, CELL, CELL); ctx.clip();
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) ctx.drawImage(hd, cx + PAD + dx * HD, cy + PAD + dy * HD);
    ctx.restore();
    const d = tc.getImageData(0, 0, TS, TS).data; let r = 0, g = 0, b = 0, n = 0;
    for (let q = 0; q < d.length; q += 4) if (d[q + 3] > 40) { r += d[q]; g += d[q + 1]; b += d[q + 2]; n++; }
    avg[key] = n ? [r / n / 255, g / n / 255, b / n / 255] : [0.8, 0.9, 1];
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  atlas = { canvas, tex, avg };
  return atlas;
}

// UV 矩形: [u0, v0, u1, v1]
export function tileUV(key) {
  const i = TILE_INDEX[key];
  const col = i % COLS, row = Math.floor(i / COLS);
  const x0 = col * CELL + PAD, y0 = row * CELL + PAD, e = 0.15;
  return [(x0 + e) / ATLAS_W, 1 - (y0 + HD - e) / ATLAS_H, (x0 + HD - e) / ATLAS_W, 1 - (y0 + e) / ATLAS_H];
}

// 方块的平均颜色 (给碎屑粒子用) 与音效材质
export function blockColor(key) {
  const b = BY_KEY[key]; const a = getAtlas().avg;
  const t = b && b.tiles ? (b.tiles[1] || b.tiles[0]) : null;
  return (t && a[t]) || [0.6, 0.6, 0.6];
}
const SOUND = { grass: 'grass', dirt: 'dirt', leaves: 'grass', sand: 'sand', mars_sand: 'sand', sat_sand: 'sand', moon_dust: 'sand', log: 'wood', planks: 'wood', table: 'wood',
  glass: 'glass', ice: 'glass', ura_ice: 'glass', ring_ice: 'glass', metal: 'metal', cockpit: 'metal', fuel_tank: 'metal', oxy_tank: 'metal', engine: 'metal', heat_shield: 'metal', fin: 'metal', pad: 'metal',
  water: 'water', nep_sea: 'water', lava: 'water' };
export const blockSound = (key) => SOUND[key] || 'stone';

// 给界面用的图标 (data URL)
const iconCache = {};
export function blockIcon(key) {
  if (iconCache[key]) return iconCache[key];
  const b = BY_KEY[key];
  const { canvas } = getAtlas();
  const S = 64;
  const out = document.createElement('canvas'); out.width = out.height = S;
  const o = out.getContext('2d'); o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high';
  const tile = (name) => { const i = TILE_INDEX[name]; return [(i % COLS) * CELL + PAD, Math.floor(i / COLS) * CELL + PAD]; };
  const [top, side] = [b.tiles[0], b.tiles[1] || b.tiles[0]];
  const draw = (name, a, bb, c, d, e, f, dim) => {
    const [sx, sy] = tile(name);
    o.save(); o.setTransform(a, bb, c, d, e, f);
    o.drawImage(canvas, sx, sy, HD, HD, 0, 0, 1, 1);
    if (dim) { o.fillStyle = `rgba(0,0,0,${dim})`; o.fillRect(0, 0, 1, 1); }
    o.restore();
  };
  const u = S / 32;
  draw(top, 8 * u, 4 * u, -8 * u, 4 * u, 16 * u, 1 * u, 0);
  draw(side, 8 * u, 4 * u, 0, 12 * u, 8 * u, 5 * u, 0.2);
  draw(side, 8 * u, -4 * u, 0, 12 * u, 16 * u, 9 * u, 0.36);
  iconCache[key] = out.toDataURL();
  return iconCache[key];
}
