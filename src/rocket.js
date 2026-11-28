import * as THREE from 'three';
import { B, BLOCKS, getAtlas } from './blocks.js';
import { FACES, UVC, uvOf } from './world.js';

// 属于火箭的方块
export const ROCKET_KEYS = new Set(['cockpit', 'fuel_tank', 'oxy_tank', 'engine', 'heat_shield', 'fin', 'metal', 'glass']);
export const FUEL_PER_TANK = 40;     // 每个燃料箱容量
export const FUEL_PER_ITEM = 10;     // 每个"火箭燃料"物品
export const OXY_PER_TANK = 90;      // 每个氧气罐可维持的飞行秒数
export const THRUST_PER_ENGINE = 6;  // 每台引擎能推动的方块数

const isRocket = (id) => ROCKET_KEYS.has(BLOCKS[id].key);

// 从驾驶舱出发,洪水填充找出整艘火箭
export function scanRocket(world, sx, sy, sz) {
  const pad = world.pad;
  const seen = new Set(), stack = [[sx, sy, sz]], blocks = [];
  while (stack.length && blocks.length < 400) {
    const [x, y, z] = stack.pop();
    const k = x + ',' + y + ',' + z;
    if (seen.has(k)) continue;
    seen.add(k);
    const id = world.get(x, y, z);
    if (!id || !isRocket(id)) continue;
    blocks.push({ x, y, z, id });
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) stack.push([x + dx, y + dy, z + dz]);
  }
  const count = (key) => blocks.filter((b) => BLOCKS[b.id].key === key).length;
  const st = {
    engines: count('engine'), tanks: count('fuel_tank'), oxy: count('oxy_tank'), shields: count('heat_shield'),
    cockpits: count('cockpit'), mass: blocks.length,
  };
  st.capacity = st.tanks * FUEL_PER_TANK;
  st.thrustOK = st.engines * THRUST_PER_ENGINE >= st.mass;
  st.twr = st.mass ? (st.engines * THRUST_PER_ENGINE) / st.mass : 0;
  st.onPad = !!pad && blocks.some((b) => BLOCKS[b.id].key === 'engine' && world.get(b.x, b.y - 1, b.z) === B.pad);
  st.oxySeconds = st.oxy * OXY_PER_TANK;
  return { blocks, stats: st };
}

// 把方块列表转成相对发射台中心的偏移
export function toRelative(blocks, pad) {
  return blocks.map((b) => ({ dx: b.x - pad.x, dy: b.y - pad.y, dz: b.z - pad.z, id: b.id }));
}

// 根据相对方块生成网格 (用于升空 / 太空飞行)
export function buildRocketMesh(rel) {
  const set = new Map(rel.map((b) => [b.dx + ',' + b.dy + ',' + b.dz, b.id]));
  const pos = [], uv = [], col = [], idx = [];
  for (const b of rel) {
    const def = BLOCKS[b.id];
    for (const f of FACES) {
      const n = set.get((b.dx + f.d[0]) + ',' + (b.dy + f.d[1]) + ',' + (b.dz + f.d[2]));
      if (n !== undefined && BLOCKS[n].opaque) continue;
      const tile = def.tiles[f.t] || def.tiles[def.tiles.length > 1 ? 1 : 0];
      const [u0, v0, u1, v1] = uvOf(tile);
      const base = pos.length / 3;
      for (let k = 0; k < 4; k++) {
        const vv = f.v[k];
        pos.push(b.dx + vv[0], b.dy + vv[1], b.dz + vv[2]);
        uv.push(UVC[k][0] ? u1 : u0, UVC[k][1] ? v1 : v0);
        col.push(f.s, f.s, f.s);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: getAtlas().tex, vertexColors: true, alphaTest: 0.1 }));
  const group = new THREE.Group();
  group.add(mesh);
  // 引擎火焰
  const flames = [];
  const fm = new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
  const fm2 = new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.95, depthWrite: false, fog: false });
  for (const b of rel) if (BLOCKS[b.id].key === 'engine') {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1, 0.7).translate(0, -0.5, 0), fm);
    f.position.set(b.dx + 0.5, b.dy, b.dz + 0.5);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1, 0.35).translate(0, -0.5, 0), fm2);
    f2.position.copy(f.position);
    group.add(f, f2); flames.push(f, f2);
  }
  group.userData.flames = flames;
  // 包围盒中心,用于相机与飞船姿态
  g.computeBoundingBox();
  group.userData.box = g.boundingBox.clone();
  return group;
}

export function setFlames(group, power, time) {
  const fl = group.userData.flames || [];
  fl.forEach((f, i) => {
    f.visible = power > 0.01;
    const s = power * (0.8 + 0.5 * Math.abs(Math.sin(time * 30 + i * 1.7)));
    f.scale.set(1, Math.max(0.01, s * (i % 2 ? 1.6 : 2.6)), 1);
  });
}

// 起飞前所需的燃料 (随星球重力变化)
export const ascentCost = (planet) => Math.round(12 * planet.gravity * 10) / 10;
export const landingCost = (planet) => Math.round(6 * planet.gravity * 10) / 10;
