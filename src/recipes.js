// 合成配方。shaped: 按形状 (行优先, '' 为空), shapeless: 无序
// 3x3 工作台可用全部; 2x2 背包只能用 w<=2 且 h<=2 的配方
const S = (rows, out, n = 1) => ({ type: 'shaped', rows, out, n });
const L = (items, out, n = 1) => ({ type: 'shapeless', items, out, n });

const tools = (mat, head) => [
  S([[head, head, head], ['', 'stick', ''], ['', 'stick', '']], `${mat}_pickaxe`),
  S([[head, head], [head, 'stick'], ['', 'stick']], `${mat}_axe`),
  S([[head], ['stick'], ['stick']], `${mat}_shovel`),
];

export const RECIPES = [
  L(['log'], 'planks', 4),
  // 盖房子用的 (生存模式也能做)
  S([['planks', 'planks', 'planks']], 'oak_slab', 6), S([['planks', '', ''], ['planks', 'planks', ''], ['planks', 'planks', 'planks']], 'oak_stairs', 4),
  S([['planks', 'stick', 'planks'], ['planks', 'stick', 'planks']], 'oak_fence', 3), S([['planks', 'planks'], ['planks', 'planks'], ['planks', 'planks']], 'oak_door', 3),
  S([['planks', 'planks', 'planks'], ['planks', 'planks', 'planks']], 'oak_trapdoor', 2), S([['stick', '', 'stick'], ['stick', 'stick', 'stick'], ['stick', '', 'stick']], 'ladder', 3),
  S([['coal'], ['stick']], 'torch', 4), S([['planks', 'planks', 'planks'], ['planks', '', 'planks'], ['planks', 'planks', 'planks']], 'chest'),
  S([['glass', 'glass', 'glass'], ['glass', 'glass', 'glass']], 'glass_pane', 16), S([['cobble', 'cobble', 'cobble'], ['cobble', 'cobble', 'cobble']], 'cobble_wall', 6),
  S([['cobble', 'cobble'], ['cobble', 'cobble']], 'smooth_stone', 4), S([['sand', 'sand'], ['sand', 'sand']], 'sandstone'), S([['clay', 'clay'], ['clay', 'clay']], 'bricks'),
  S([['planks', 'planks', 'planks'], ['planks', 'planks', 'planks'], ['planks', 'planks', 'planks']], 'bookshelf'), S([['cobble', 'cobble', 'cobble']], 'cobble_slab', 6),
  S([['sand', 'gravel'], ['gravel', 'sand']], 'gravel', 4),
  S([['planks'], ['planks'], ['stick']], 'wood_sword'), S([['cobble'], ['cobble'], ['stick']], 'stone_sword'), S([['iron_ingot'], ['iron_ingot'], ['stick']], 'iron_sword'),
  S([['he3'], ['iron_ingot'], ['stick']], 'he3_sword'), S([['venus_core'], ['iron_ingot'], ['stick']], 'venus_sword'), S([['abyss_core'], ['iron_ingot'], ['stick']], 'abyss_sword'),
  S([['he3', 'venus_core', 'abyss_core'], ['metal_hydrogen', 'iron_ingot', 'ura_diamond'], ['ring_crystal', 'stick', 'mars_relic']], 'star_sword'),
  S([['leather', '', 'leather'], ['leather', 'leather', 'leather']], 'leather_armor'),
  S([['alien_shell', '', 'alien_shell'], ['alien_shell', 'alien_shell', 'alien_shell']], 'alien_armor'),
  S([['iron_ingot', '', 'iron_ingot'], ['iron_ingot', 'iron_ingot', 'iron_ingot'], ['iron_ingot', 'iron_ingot', 'iron_ingot']], 'iron_armor'),
  S([['metal_plate', 'circuit', 'metal_plate'], ['metal_plate', 'metal_plate', 'metal_plate'], ['metal_plate', '', 'metal_plate']], 'alloy_armor'),
  S([['he3', 'mars_relic', 'venus_core'], ['metal_hydrogen', 'alloy_armor', 'ring_crystal'], ['ura_diamond', 'abyss_core', 'iron_ingot']], 'star_armor'),
  S([['planks', 'planks'], ['planks', 'stick']], 'portable_table'),
  S([['cobble', 'cobble', 'cobble'], ['cobble', 'coal', 'cobble'], ['cobble', 'cobble', 'cobble']], 'portable_furnace'),
  S([['planks'], ['planks']], 'stick', 4),
  S([['planks', 'planks'], ['planks', 'planks']], 'table'),
  S([['cobble', 'cobble', 'cobble'], ['cobble', '', 'cobble'], ['cobble', 'cobble', 'cobble']], 'furnace'),
  ...tools('wood', 'planks'), ...tools('stone', 'cobble'), ...tools('iron', 'iron_ingot'),
  L(['iron_ingot', 'iron_ingot'], 'metal_plate', 3),
  S([['metal_plate', 'metal_plate'], ['metal_plate', 'metal_plate']], 'metal'),
  L(['copper_ingot'], 'copper_wire', 3),
  L(['copper_wire', 'copper_wire', 'iron_ingot'], 'circuit'),
  S([['metal_plate', 'metal_plate', 'metal_plate'], ['metal_plate', '', 'metal_plate'], ['metal_plate', 'metal_plate', 'metal_plate']], 'fuel_tank'),
  S([['metal_plate', 'metal_plate', 'metal_plate'], ['metal_plate', 'glass', 'metal_plate'], ['metal_plate', 'metal_plate', 'metal_plate']], 'oxy_tank'),
  S([['metal_plate', 'glass', 'metal_plate'], ['metal_plate', 'circuit', 'metal_plate'], ['metal_plate', 'metal_plate', 'metal_plate']], 'cockpit'),
  S([['metal_plate', 'circuit', 'metal_plate'], ['metal_plate', 'furnace', 'metal_plate'], ['metal_plate', '', 'metal_plate']], 'engine'),
  S([['ceramic', 'ceramic', 'ceramic'], ['metal_plate', 'metal_plate', 'metal_plate']], 'heat_shield', 2),
  S([['', 'metal_plate'], ['metal_plate', 'metal_plate']], 'fin', 2),
  S([['metal_plate'], ['glass'], ['metal_plate']], 'canister_empty', 2),
  // 氧气: 地球上用树叶光合作用; 其他星球用冰电解
  L(['canister_empty', 'leaves', 'leaves', 'leaves', 'leaves'], 'canister'),
  L(['canister_empty', 'ice', 'circuit'], 'canister'),
  S([['metal_plate', 'glass', 'metal_plate'], ['metal_plate', '', 'metal_plate'], ['copper_wire', '', 'copper_wire']], 'spacesuit'),
  S([['ceramic', 'spacesuit', 'ceramic'], ['ceramic', 'metal_plate', 'ceramic']], 'heatsuit'),
  S([['sulfur', 'spacesuit', 'sulfur'], ['metal_plate', 'coal', 'metal_plate']], 'coldsuit'),
  S([['ceramic', 'ceramic'], ['ceramic', 'ceramic']], 'ceramic_block', 4),
  S([['stone', 'stone'], ['stone', 'stone']], 'stone_brick', 4),
];

// 熔炉配方: 输入 -> [输出, 数量]
export const SMELT = {
  iron_ore: ['iron_ingot', 1], copper_ore: ['copper_ingot', 1], sand: ['glass', 1], moon_dust: ['glass', 1], sat_sand: ['glass', 1], cobble: ['stone', 1],
  dirt: ['ceramic', 1], raw_beef: ['steak', 1], raw_pork: ['cooked_pork', 1], raw_mutton: ['cooked_mutton', 1], raw_chicken: ['cooked_chicken', 1], mars_sand: ['glass', 1], log: ['coal', 1], coal: ['rocket_fuel', 1],
};
export const SMELT_TIME = 4; // 秒 (缩短以便游玩)

// 在 grid (数组, 每项物品key或null, 宽 w) 中查找配方
export function matchRecipe(grid, w, h) {
  const cells = grid.map((c) => c || '');
  const filled = cells.filter(Boolean);
  if (!filled.length) return null;
  // 裁剪到最小包围盒
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cells[y * w + x]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const bw = maxX - minX + 1, bh = maxY - minY + 1;
  for (const r of RECIPES) {
    if (r.type === 'shapeless') {
      if (r.items.length !== filled.length) continue;
      const rest = [...filled]; let ok = true;
      for (const it of r.items) { const i = rest.indexOf(it); if (i < 0) { ok = false; break; } rest.splice(i, 1); }
      if (ok) return r;
    } else {
      if (r.rows.length !== bh || r.rows[0].length !== bw) continue;
      let ok = true;
      for (let y = 0; y < bh && ok; y++) for (let x = 0; x < bw; x++) if ((r.rows[y][x] || '') !== cells[(y + minY) * w + (x + minX)]) { ok = false; break; }
      if (ok) return r;
    }
  }
  return null;
}
