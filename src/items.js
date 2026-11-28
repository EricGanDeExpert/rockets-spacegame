import { BLOCKS, BY_KEY, blockIcon } from './blocks.js';

// 非方块物品 (在 M2 中继续扩展)
const PLAIN = {
  coal: { name: '煤炭', color: [40, 40, 44], shape: 'lump' },
  stick: { name: '木棍', color: [150, 110, 60], shape: 'stick' },
};

export const ITEMS = {};
for (const b of BLOCKS) if (b.key !== 'air') ITEMS[b.key] = { key: b.key, name: b.name, block: b.id };
for (const [k, v] of Object.entries(PLAIN)) ITEMS[k] = { key: k, ...v };

const cache = {};
export function itemIcon(key) {
  const it = ITEMS[key];
  if (it.block !== undefined) return blockIcon(key);
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const x = c.getContext('2d');
  const [r, g, b] = it.color;
  const px = (cx, cy, f = 1) => { x.fillStyle = `rgb(${r * f | 0},${g * f | 0},${b * f | 0})`; x.fillRect(cx, cy, 1, 1); };
  if (it.shape === 'stick') for (let i = 0; i < 12; i++) { px(2 + i, 13 - i); px(3 + i, 13 - i, 0.8); }
  else for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
    const d = Math.hypot(i - 5.5, j - 5.5);
    if (d < 5 + ((i * 7 + j * 3) % 3) * 0.3) px(2 + i, 2 + j, 0.75 + ((i + j) % 3) * 0.15);
  }
  cache[key] = c.toDataURL();
  return cache[key];
}
export const itemName = (key) => ITEMS[key]?.name || key;
