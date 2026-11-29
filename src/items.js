import { BLOCKS, blockIcon } from './blocks.js';

// 非方块物品。shape 决定像素图标的样子
const PLAIN = {
  coal: { name: '煤炭', color: [40, 40, 44], shape: 'lump', fuel: 8 },
  stick: { name: '木棍', color: [150, 110, 60], shape: 'stick' },
  // 武器
  wood_sword: { name: '木剑', color: [165, 130, 75], shape: 'sword', tool: 'sword', dmg: 4, dur: 60 },
  stone_sword: { name: '石剑', color: [125, 125, 125], shape: 'sword', tool: 'sword', dmg: 5, dur: 130 },
  iron_sword: { name: '铁剑', color: [225, 225, 232], shape: 'sword', tool: 'sword', dmg: 6, dur: 250 },
  he3_sword: { name: '氦光剑', color: [255, 210, 90], shape: 'sword', tool: 'sword', dmg: 8, dur: 300 },
  venus_sword: { name: '火山晶剑', color: [255, 90, 50], shape: 'sword', tool: 'sword', dmg: 9, dur: 320 },
  abyss_sword: { name: '深渊剑', color: [60, 220, 255], shape: 'sword', tool: 'sword', dmg: 11, dur: 360 },
  star_sword: { name: '星辰之剑', color: [255, 255, 255], shape: 'sword', tool: 'sword', dmg: 14, dur: 600 },
  // 盔甲 (放在背包里的“盔甲”格才生效)
  leather_armor: { name: '皮革盔甲', color: [150, 100, 55], shape: 'armor', armor: 3, dur: 80 },
  alien_armor: { name: '外星甲壳盔甲', color: [120, 140, 170], shape: 'armor', armor: 5, dur: 140 },
  iron_armor: { name: '铁盔甲', color: [215, 215, 222], shape: 'armor', armor: 6, dur: 220 },
  alloy_armor: { name: '合金盔甲', color: [150, 170, 215], shape: 'armor', armor: 8, dur: 320 },
  star_armor: { name: '星辰盔甲', color: [255, 235, 160], shape: 'armor', armor: 12, dur: 600 },
  // 材料 / 食物
  leather: { name: '皮革', color: [150, 100, 55], shape: 'leather' },
  raw_beef: { name: '生牛肉', color: [200, 80, 80], shape: 'meat' },
  steak: { name: '牛排', color: [140, 80, 40], shape: 'meat', food: 8 },
  raw_pork: { name: '生猪肉', color: [235, 150, 150], shape: 'meat' }, cooked_pork: { name: '烤猪排', color: [170, 100, 60], shape: 'meat', food: 8 },
  raw_mutton: { name: '生羊肉', color: [190, 90, 90], shape: 'meat' }, cooked_mutton: { name: '烤羊排', color: [150, 85, 45], shape: 'meat', food: 7 },
  raw_chicken: { name: '生鸡肉', color: [240, 200, 190], shape: 'meat' }, cooked_chicken: { name: '烤鸡', color: [200, 140, 60], shape: 'meat', food: 6 },
  alien_shell: { name: '外星甲壳', color: [120, 150, 190], shape: 'shell' },
  portable_table: { name: '便携工作台', color: [168, 133, 79], shape: 'ptable', portable: 'table' },
  portable_furnace: { name: '便携熔炉', color: [130, 130, 135], shape: 'pfurnace', portable: 'furnace' },
  iron_ingot: { name: '铁锭', color: [215, 215, 220], shape: 'ingot' },
  copper_ingot: { name: '铜锭', color: [214, 120, 70], shape: 'ingot' },
  metal_plate: { name: '金属板', color: [170, 178, 195], shape: 'plate' },
  copper_wire: { name: '铜线', color: [220, 130, 70], shape: 'wire' },
  circuit: { name: '电路板', color: [50, 150, 80], shape: 'circuit' },
  ceramic: { name: '陶瓷片', color: [226, 190, 150], shape: 'plate' },
  rocket_fuel: { name: '火箭燃料', color: [255, 150, 40], shape: 'fuel' },
  canister_empty: { name: '空氧气瓶', color: [190, 200, 215], shape: 'canister' },
  canister: { name: '氧气瓶', color: [90, 170, 240], shape: 'canister' },
  spacesuit: { name: '宇航服', color: [240, 240, 245], shape: 'suit' },
  coldsuit: { name: '防寒宇航服', color: [150, 200, 255], shape: 'suit' },
  he3: { name: '氦-3晶体 ★', color: [255, 200, 80], shape: 'gem' },
  mars_relic: { name: '火星古迹芯片 ★', color: [230, 190, 70], shape: 'circuit' },
  venus_core: { name: '火山晶核 ★', color: [255, 90, 50], shape: 'gem' },
  metal_hydrogen: { name: '金属氢 ★', color: [200, 215, 235], shape: 'gem' },
  ring_crystal: { name: '环晶 ★', color: [180, 110, 230], shape: 'gem' },
  ura_diamond: { name: '天王星钻石 ★', color: [140, 235, 255], shape: 'gem' },
  abyss_core: { name: '深渊晶核 ★', color: [60, 220, 255], shape: 'gem' },
  heatsuit: { name: '隔热宇航服', color: [240, 190, 110], shape: 'suit' },
  // 工具
  wood_pickaxe: { name: '木镐', color: [165, 130, 75], shape: 'pickaxe', tool: 'pickaxe', tier: 1, dur: 60 },
  stone_pickaxe: { name: '石镐', color: [125, 125, 125], shape: 'pickaxe', tool: 'pickaxe', tier: 2, dur: 130 },
  iron_pickaxe: { name: '铁镐', color: [220, 220, 225], shape: 'pickaxe', tool: 'pickaxe', tier: 3, dur: 250 },
  wood_axe: { name: '木斧', color: [165, 130, 75], shape: 'axe', tool: 'axe', tier: 1, dur: 60 },
  stone_axe: { name: '石斧', color: [125, 125, 125], shape: 'axe', tool: 'axe', tier: 2, dur: 130 },
  iron_axe: { name: '铁斧', color: [220, 220, 225], shape: 'axe', tool: 'axe', tier: 3, dur: 250 },
  wood_shovel: { name: '木铲', color: [165, 130, 75], shape: 'shovel', tool: 'shovel', tier: 1, dur: 60 },
  stone_shovel: { name: '石铲', color: [125, 125, 125], shape: 'shovel', tool: 'shovel', tier: 2, dur: 130 },
  iron_shovel: { name: '铁铲', color: [220, 220, 225], shape: 'shovel', tool: 'shovel', tier: 3, dur: 250 },
};

export const ITEMS = {};
for (const b of BLOCKS) if (b.key !== 'air') ITEMS[b.key] = { key: b.key, name: b.name, block: b.id };
for (const [k, v] of Object.entries(PLAIN)) ITEMS[k] = { key: k, ...v };
// 作为燃料的方块
ITEMS.log.fuel = 4; ITEMS.planks.fuel = 2; ITEMS.table.fuel = 2;

export const maxStack = (key) => (ITEMS[key]?.dur ? 1 : 64);
export const itemName = (key) => ITEMS[key]?.name || key;

const cache = {};
export function itemIcon(key) {
  const it = ITEMS[key];
  if (!it) return '';
  if (it.block !== undefined) return blockIcon(key);
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const x = c.getContext('2d');
  const [r, g, b] = it.color;
  const col = (f = 1) => `rgb(${Math.min(255, r * f) | 0},${Math.min(255, g * f) | 0},${Math.min(255, b * f) | 0})`;
  const px = (cx, cy, f = 1, c2) => { x.fillStyle = c2 || col(f); x.fillRect(cx, cy, 1, 1); };
  const rect = (a, b2, w, h, f = 1, c2) => { x.fillStyle = c2 || col(f); x.fillRect(a, b2, w, h); };
  const wood = 'rgb(130,95,50)';
  switch (it.shape) {
    case 'gem': { const pts = [[8, 1], [13, 5], [13, 10], [8, 15], [3, 10], [3, 5]]; x.fillStyle = col(1); x.beginPath(); x.moveTo(...pts[0]); pts.slice(1).forEach((q) => x.lineTo(...q)); x.closePath(); x.fill();
      x.fillStyle = col(1.35); x.fillRect(6, 4, 3, 3); x.fillStyle = col(0.6); x.fillRect(8, 9, 4, 4); break; }
    case 'sword': for (let i = 0; i < 10; i++) { px(3 + i, 12 - i); px(4 + i, 12 - i, 0.8); px(3 + i, 11 - i, 1.2); } rect(2, 11, 5, 2, 1, '#7a5230'); px(1, 14, 1, '#7a5230'); px(2, 13, 1, '#7a5230'); break;
    case 'armor': rect(3, 2, 10, 12, 0.9); rect(1, 2, 3, 5, 0.8); rect(12, 2, 3, 5, 0.8); rect(6, 2, 4, 2, 0.5, '#222'); rect(3, 2, 10, 1, 1.25); rect(4, 8, 8, 1, 0.65); break;
    case 'leather': rect(2, 3, 12, 10, 0.95); rect(3, 4, 4, 3, 1.15); rect(9, 8, 4, 4, 0.8); rect(2, 3, 12, 1, 1.2); break;
    case 'meat': rect(3, 4, 10, 8, 1); rect(4, 5, 8, 3, 1.25); rect(11, 6, 3, 5, 0.8, '#e8e0d0'); break;
    case 'shell': rect(3, 4, 10, 9, 0.9); rect(4, 3, 8, 2, 1.25); rect(6, 6, 4, 4, 0.6); rect(3, 12, 10, 1, 0.6); break;
    case 'ptable': rect(2, 4, 12, 9, 0.9); rect(2, 4, 12, 2, 1.2); rect(3, 13, 2, 2, 0.7); rect(11, 13, 2, 2, 0.7); rect(5, 8, 6, 1, 0.6, '#222'); break;
    case 'pfurnace': rect(2, 3, 12, 11, 0.85); rect(2, 3, 12, 1, 1.2); rect(4, 7, 8, 5, 1, '#1a1a1a'); rect(5, 10, 6, 2, 1, '#e8801e'); rect(6, 11, 4, 1, 1, '#ffd24a'); break;
    case 'stick': for (let i = 0; i < 12; i++) { px(2 + i, 13 - i); px(3 + i, 13 - i, 0.8); } break;
    case 'ingot': rect(2, 6, 12, 6, 0.8); rect(3, 5, 10, 2, 1.15); rect(2, 11, 12, 1, 0.6); break;
    case 'plate': rect(2, 3, 12, 10, 0.9); rect(2, 3, 12, 1, 1.2); rect(2, 12, 12, 1, 0.65); rect(4, 5, 2, 2, 1.15); rect(10, 9, 2, 2, 1.15); break;
    case 'wire': for (let i = 0; i < 12; i++) { px(2 + i, 8 + Math.round(Math.sin(i / 1.5) * 3)); px(2 + i, 9 + Math.round(Math.sin(i / 1.5) * 3), 0.7); } break;
    case 'circuit': rect(2, 2, 12, 12, 0.8); rect(4, 4, 3, 3, 1.4, '#222'); rect(9, 9, 3, 3, 1.4, '#222'); for (let i = 0; i < 6; i++) px(7 + i, 5, 1.6, '#e8c040'); for (let i = 0; i < 5; i++) px(5, 8 + i, 1.6, '#e8c040'); break;
    case 'fuel': rect(4, 3, 8, 11, 0.9); rect(5, 2, 6, 2, 0.6); rect(6, 6, 4, 5, 1.4, '#ffe080'); break;
    case 'canister': rect(5, 3, 6, 11, 0.9); rect(6, 1, 4, 3, 0.6, '#555'); rect(6, 5, 2, 7, 1.25); break;
    case 'suit': rect(4, 1, 8, 5, 1, '#fff'); rect(5, 2, 6, 3, 1, '#4a90d9'); rect(3, 6, 10, 6, 0.95); rect(3, 12, 4, 3, 0.8); rect(9, 12, 4, 3, 0.8); break;
    case 'pickaxe': for (let i = 0; i < 10; i++) { px(4 + i, 14 - i, 1, wood); px(5 + i, 14 - i, 1, 'rgb(105,75,40)'); }
      rect(3, 3, 10, 2); rect(2, 4, 2, 3, 0.9); rect(12, 4, 2, 3, 0.9); rect(4, 2, 8, 1, 1.2); break;
    case 'axe': for (let i = 0; i < 10; i++) { px(4 + i, 14 - i, 1, wood); px(5 + i, 14 - i, 1, 'rgb(105,75,40)'); }
      rect(7, 1, 6, 6); rect(6, 2, 1, 4, 0.9); rect(8, 1, 4, 1, 1.2); break;
    case 'shovel': for (let i = 0; i < 9; i++) { px(5 + i, 14 - i, 1, wood); px(6 + i, 14 - i, 1, 'rgb(105,75,40)'); }
      rect(10, 1, 4, 5); rect(11, 0, 2, 1, 1.2); rect(10, 6, 4, 1, 0.8); break;
    default: for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
      const d = Math.hypot(i - 5.5, j - 5.5);
      if (d < 5 + ((i * 7 + j * 3) % 3) * 0.3) px(2 + i, 2 + j, 0.75 + ((i + j) % 3) * 0.15);
    }
  }
  cache[key] = c.toDataURL();
  return cache[key];
}
