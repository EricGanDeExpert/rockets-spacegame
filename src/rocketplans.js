// 火箭蓝图: 收集齐材料,就能在发射台自动组装
// layout: [dx, dy, dz, 方块]  (dx/dz 相对发射台中心, dy=1 是发射台上第一层)
export const PLANS = [
  { id: 'basic', name: '基础火箭', goes: '适合: 月球',
    desc: '最小的火箭: 引擎、燃料箱、氧气罐、驾驶舱各一个叠起来。',
    layout: [[0, 1, 0, 'engine'], [0, 2, 0, 'fuel_tank'], [0, 3, 0, 'oxy_tank'], [0, 4, 0, 'cockpit']] },
  { id: 'standard', name: '标准火箭', goes: '适合: 火星、金星',
    desc: '2 台引擎、2 个燃料箱 (燃料够飞更远)、2 个氧气罐,带尾翼。',
    layout: [[0, 1, 0, 'engine'], [1, 1, 0, 'engine'], [0, 2, 0, 'fuel_tank'], [0, 3, 0, 'fuel_tank'], [0, 4, 0, 'oxy_tank'], [0, 5, 0, 'oxy_tank'],
      [0, 6, 0, 'cockpit'], [1, 2, 0, 'fin'], [-1, 2, 0, 'fin']] },
  { id: 'expedition', name: '远征火箭', goes: '适合: 木星、土星、天王星、海王星',
    desc: '6 台引擎 (木星重力 2 倍也飞得起来)、3 个燃料箱、2 个氧气罐、隔热板、尾翼。',
    layout: [[-1, 1, 0, 'engine'], [0, 1, 0, 'engine'], [1, 1, 0, 'engine'], [-1, 1, 1, 'engine'], [0, 1, 1, 'engine'], [1, 1, 1, 'engine'],
      [0, 2, 0, 'fuel_tank'], [0, 3, 0, 'fuel_tank'], [0, 4, 0, 'fuel_tank'], [0, 5, 0, 'oxy_tank'], [0, 6, 0, 'oxy_tank'],
      [0, 7, 0, 'heat_shield'], [1, 7, 0, 'heat_shield'], [-1, 7, 0, 'heat_shield'], [0, 8, 0, 'cockpit'], [1, 2, 0, 'fin'], [-1, 2, 0, 'fin']] },
];

// 每个零件折合的原料 (金属板 / 电路板 / 玻璃 / 陶瓷片 / 熔炉)
const PER = {
  engine: { plate: 7, circuit: 1, furnace: 1 }, fuel_tank: { plate: 8 }, oxy_tank: { plate: 8, glass: 1 },
  cockpit: { plate: 7, glass: 1, circuit: 1 }, heat_shield: { plate: 1.5, ceramic: 1.5 }, fin: { plate: 1.5 },
};

export function partsOf(plan) { const m = {}; for (const [, , , k] of plan.layout) m[k] = (m[k] || 0) + 1; return m; }

// 折算成背包里能直接收集到的材料: 铁锭、铜锭、圆石、玻璃、陶瓷片
export function materialsFor(plan) {
  const t = { plate: 0, circuit: 0, glass: 0, ceramic: 0, furnace: 0 };
  for (const [k, n] of Object.entries(partsOf(plan))) for (const [m, v] of Object.entries(PER[k])) t[m] += v * n;
  const plates = Math.ceil(t.plate);                 // 2 铁锭 → 3 金属板
  const out = {
    iron_ingot: Math.ceil(plates * 2 / 3) + t.circuit,       // 电路板还要 1 铁锭
    copper_ingot: Math.ceil((t.circuit * 2) / 3),             // 1 铜锭 → 3 铜线, 电路板要 2 铜线
    cobble: t.furnace * 8, glass: t.glass, ceramic: Math.ceil(t.ceramic),
  };
  for (const k of Object.keys(out)) if (!out[k]) delete out[k];
  return out;
}
