import * as THREE from 'three';
import { B, BLOCKS, getAtlas } from './blocks.js';
import { FACES, UVC, uvOf } from './world.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeFlameMesh, glowTexture } from './fx.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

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

// ---------- 火箭外观 ----------
let ENV = null;
export function initRocketEnv(renderer) {
  if (ENV) return;
  const pm = new THREE.PMREMGenerator(renderer);
  ENV = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
}
let rocketMat = null;
function getRocketMat() {
  if (!rocketMat) rocketMat = new THREE.MeshStandardMaterial({ map: getAtlas().tex, vertexColors: true, alphaTest: 0.1, metalness: 0.5, roughness: 0.42, envMap: ENV, envMapIntensity: 1.05 });
  else if (ENV && !rocketMat.envMap) { rocketMat.envMap = ENV; rocketMat.needsUpdate = true; }
  return rocketMat;
}
const NO_AO = new Set(['glass']);
let glowTex = null;
const getGlow = () => glowTex || (glowTex = glowTexture([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]));

// ---------- 圆润的火箭外壳: 每种零件换成真正的曲面 (圆柱 / 旋转体 / 后掠尾翼) ----------
let RTEX = null;
function rocketTextures() {
  if (RTEX) return RTEX;
  const mk = (draw, w = 256, h = 256) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t; };
  const base = (x, w, h, a = '#f4f6fa', b = '#c9d0da') => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, b); g.addColorStop(0.5, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); };
  const seams = (x, w, h, n = 4) => { x.fillStyle = 'rgba(40,50,70,.35)'; for (let i = 0; i < n; i++) x.fillRect(i * w / n, 0, 2, h); x.fillRect(0, 0, w, 3); x.fillRect(0, h - 3, w, 3); x.fillStyle = 'rgba(40,50,70,.5)'; for (let i = 0; i < n * 3; i++) for (const yy of [10, h - 10]) { x.beginPath(); x.arc(i * w / (n * 3) + 6, yy, 1.8, 0, 7); x.fill(); } };
  RTEX = {
    fuel: mk((x, w, h) => { base(x, w, h); x.fillStyle = '#d8442b'; x.fillRect(0, h * 0.4, w, h * 0.2); x.fillStyle = '#ff8a64'; x.fillRect(0, h * 0.4, w, 4); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, h * 0.6 - 4, w, 4); seams(x, w, h); x.fillStyle = '#2b3140'; x.font = 'bold 22px sans-serif'; x.fillText('FUEL', 14, h * 0.2); x.fillText('FUEL', w * 0.5 + 14, h * 0.2); }),
    oxy: mk((x, w, h) => { base(x, w, h); x.fillStyle = '#2f86e0'; x.fillRect(0, h * 0.4, w, h * 0.2); x.fillStyle = '#7ec0ff'; x.fillRect(0, h * 0.4, w, 4); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, h * 0.6 - 4, w, 4); seams(x, w, h); x.fillStyle = '#2b3140'; x.font = 'bold 22px sans-serif'; x.fillText('O2', 14, h * 0.2); x.fillText('O2', w * 0.5 + 14, h * 0.2); }),
    cockpit: mk((x, w, h) => { base(x, w, h, '#f6f8fb', '#cfd6e0'); seams(x, w, h, 4); x.fillStyle = '#d8442b'; x.fillRect(0, h * 0.78, w, h * 0.06); }),
    shield: mk((x, w, h) => { x.fillStyle = '#4a3a30'; x.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = 0; i < 16; i++) { const v = 0.82 + Math.random() * 0.25; x.fillStyle = `rgb(${176 * v | 0},${138 * v | 0},${104 * v | 0})`; x.fillRect(i * w / 16 + 1, j * h / 8 + 1, w / 16 - 2, h / 8 - 2); } }),
    engine: mk((x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a3f4b'); g.addColorStop(0.55, '#6b7280'); g.addColorStop(0.62, '#b08a3c'); g.addColorStop(0.7, '#6b7280'); g.addColorStop(1, '#2a2d35'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.3)'; for (let i = 0; i < 24; i++) x.fillRect(i * w / 24, 0, 2, h); }),
    metal: mk((x, w, h) => { base(x, w, h, '#c4cad4', '#8f97a4'); for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; x.fillRect(Math.random() * w, Math.random() * h, 40, 1); } seams(x, w, h, 2); }),
    fin: mk((x, w, h) => { x.fillStyle = '#e8ecf2'; x.fillRect(0, 0, w, h); x.fillStyle = '#d8442b'; x.fillRect(0, 0, w, h * 0.22); x.fillStyle = 'rgba(40,50,70,.35)'; x.fillRect(0, h * 0.22, w, 3); }),
  };
  return RTEX;
}
const PM = {};
function pmat(key, o = {}) { // 共用的标准材质
  const id = key + (o.tag || '');
  if (!PM[id] || (ENV && !PM[id].envMap)) {
    const t = rocketTextures();
    PM[id] = new THREE.MeshStandardMaterial({ map: t[key] || null, color: 0xffffff, metalness: 0.45, roughness: 0.34, envMap: ENV, envMapIntensity: 1.15, ...o.mat });
  }
  return PM[id];
}
function latheGeo(pts, seg = 40) { return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); }
let FINSHAPE = null;
function finGeo() {
  if (!FINSHAPE) {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.95, -0.55); sh.quadraticCurveTo(1.0, -0.4, 0.86, -0.1); sh.lineTo(0.18, 1.05); sh.lineTo(0, 1.05); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.09, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 12 }); g.translate(0, 0, -0.045);
    FINSHAPE = g;
  }
  return FINSHAPE.clone();
}

// 根据相对方块生成网格 (用于升空 / 太空飞行)
export function buildRocketMesh(rel) {
  const set = new Map(rel.map((b) => [b.dx + ',' + b.dy + ',' + b.dz, b.id]));
  const keyAt = (x, y, z) => { const n = set.get(x + ',' + y + ',' + z); return n === undefined ? null : BLOCKS[n].key; };
  const parts = {}; // 材质 key -> [geometry]
  const add = (mk, geo0, x, y, z, ry = 0, rz = 0) => { const geo = geo0.index ? geo0.toNonIndexed() : geo0; geo.rotateY(ry); if (rz) geo.rotateZ(rz); geo.translate(x, y, z); (parts[mk] = parts[mk] || []).push(geo); };
  for (const b of rel) {
    const key = BLOCKS[b.id].key, cx = b.dx + 0.5, cy = b.dy + 0.5, cz = b.dz + 0.5;
    const above = keyAt(b.dx, b.dy + 1, b.dz), below = keyAt(b.dx, b.dy - 1, b.dz);
    if (key === 'fuel_tank' || key === 'oxy_tank') {
      const t = key === 'fuel_tank' ? 'fuel' : 'oxy';
      add(t, new THREE.CylinderGeometry(0.47, 0.47, 1, 40, 1), cx, cy, cz);
      add('metal', new THREE.CylinderGeometry(0.495, 0.495, 0.07, 40), cx, b.dy + 0.035, cz);
      if (!above || above === 'engine') add('metal', new THREE.CylinderGeometry(0.495, 0.495, 0.07, 40), cx, b.dy + 0.965, cz);
    } else if (key === 'cockpit') {
      if (!above) { // 顶部: 流线型整流罩 + 舷窗
        const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14, y = t * 1.5, r = 0.48 * Math.sqrt(Math.max(0, 1 - Math.pow(t, 1.7))) ; pts.push([Math.max(0.012, r), y]); }
        add('cockpit', latheGeo(pts), cx, b.dy, cz);
        add('glass', new THREE.SphereGeometry(0.31, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.62).scale(1, 0.85, 1.35), cx, b.dy + 0.62, cz + 0.2, 0);
      } else add('cockpit', new THREE.CylinderGeometry(0.47, 0.47, 1, 40), cx, cy, cz);
      add('metal', new THREE.CylinderGeometry(0.495, 0.495, 0.07, 40), cx, b.dy + 0.035, cz);
    } else if (key === 'engine') {
      add('engine', latheGeo([[0.0, 1], [0.34, 1], [0.34, 0.8], [0.22, 0.72], [0.2, 0.55], [0.26, 0.3], [0.38, 0.1], [0.45, -0.02], [0.4, -0.02], [0.33, 0.08], [0.22, 0.3], [0.17, 0.55], [0.0, 0.62]], 40), cx, b.dy, cz);
      add('metal', new THREE.CylinderGeometry(0.5, 0.5, 0.12, 40), cx, b.dy + 0.94, cz);
    } else if (key === 'heat_shield') {
      add('shield', new THREE.CylinderGeometry(0.49, 0.49, 1, 40), cx, cy, cz);
      add('metal', new THREE.CylinderGeometry(0.5, 0.5, 0.06, 40), cx, b.dy + 0.03, cz);
    } else if (key === 'fin') {
      const sides = [];
      for (const [ox, oz, ry] of [[1, 0, 0], [-1, 0, Math.PI], [0, 1, -Math.PI / 2], [0, -1, Math.PI / 2]]) if (!keyAt(b.dx + ox, b.dy, b.dz + oz)) sides.push([ox, oz, ry]);
      for (const [ox, oz, ry] of sides.length ? sides.slice(0, 2) : [[1, 0, 0]]) add('fin', finGeo(), cx + ox * 0.46, b.dy + 0.45, cz + oz * 0.46, ry);
      add('metal', new THREE.CylinderGeometry(0.47, 0.47, 1, 40), cx, cy, cz);
    } else if (key === 'glass') {
      add('glass', new RoundedBoxGeometry(0.96, 0.96, 0.96, 4, 0.18), cx, cy, cz);
    } else {
      add('metal', new RoundedBoxGeometry(0.98, 0.98, 0.98, 5, 0.2), cx, cy, cz);
    }
  }
  const group = new THREE.Group();
  const matOf = (k) => k === 'glass' ? pmat('glass', { mat: { color: 0x2a6fb8, metalness: 0.9, roughness: 0.05, emissive: 0x0b2a55, emissiveIntensity: 0.6, envMapIntensity: 1.8 } })
    : k === 'engine' ? pmat('engine', { mat: { metalness: 0.85, roughness: 0.38, emissive: 0x22150a, emissiveIntensity: 0.25 } })
    : k === 'shield' ? pmat('shield', { mat: { metalness: 0.1, roughness: 0.75, envMapIntensity: 0.4 } })
    : k === 'fin' ? pmat('fin', { mat: { metalness: 0.35, roughness: 0.4 } }) : pmat(k);
  for (const [k, geos] of Object.entries(parts)) {
    const g = mergeGeometries(geos, false) || geos[0];
    const m = new THREE.Mesh(g, matOf(k)); m.userData.keep = true; group.add(m);
  }
  group.userData.hull = group;
  const bb = new THREE.Box3(new THREE.Vector3(1e9, 1e9, 1e9), new THREE.Vector3(-1e9, -1e9, -1e9));
  for (const b of rel) { bb.min.min(new THREE.Vector3(b.dx, b.dy, b.dz)); bb.max.max(new THREE.Vector3(b.dx + 1, b.dy + 1, b.dz + 1)); }
  // 引擎: 外焰 + 内焰 + 喷口光晕
  const engines = [];
  for (const b of rel) if (BLOCKS[b.id].key === 'engine') {
    const x = b.dx + 0.5, y = b.dy, z = b.dz + 0.5;
    const outer = makeFlameMesh(0.38, 1, 0), inner = makeFlameMesh(0.2, 1, 1);
    outer.position.set(x, y + 0.02, z); inner.position.set(x, y + 0.02, z);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlow(), color: new THREE.Color(2.2, 0.9, 0.28), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    glow.position.set(x, y - 0.1, z); glow.scale.setScalar(2.6);
    group.add(outer, inner, glow);
    engines.push({ outer, inner, glow, x, y, z });
  }
  group.userData.engines = engines;
  // 航行灯: 驾驶舱 / 尾翼闪烁
  const lights = [];
  const mk = (x, y, z, c, ph) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlow(), color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    sp.position.set(x, y, z); sp.scale.setScalar(0.3); sp.userData.ph = ph; group.add(sp); lights.push(sp);
  };
  for (const b of rel) {
    const k = BLOCKS[b.id].key;
    if (k === 'cockpit' && !set.has(b.dx + ',' + (b.dy + 1) + ',' + b.dz)) mk(b.dx + 0.5, b.dy + 1.08, b.dz + 0.5, new THREE.Color(3, 0.4, 0.3), 0);
    if (k === 'fin') { const side = !set.has((b.dx + 1) + ',' + b.dy + ',' + b.dz) ? 1 : !set.has((b.dx - 1) + ',' + b.dy + ',' + b.dz) ? -1 : 0; if (side) mk(b.dx + 0.5 + side * 0.48, b.dy + 0.5, b.dz + 0.5, side > 0 ? new THREE.Color(0.3, 3, 0.5) : new THREE.Color(3, 0.4, 0.3), side > 0 ? 1.3 : 2.4); }
  }
  group.userData.navLights = lights;
  // 包围盒中心,用于相机与飞船姿态
  group.userData.box = bb;
  return group;
}

// power: 0..1 推力; vac: 0..1 真空程度 (真空里火焰更长更细)
export function setFlames(group, power, time, vac = 0) {
  const es = group.userData.engines || [];
  es.forEach((e, i) => {
    const on = power > 0.01;
    e.outer.visible = e.inner.visible = e.glow.visible = on;
    if (!on) return;
    const fl = 0.88 + 0.12 * Math.sin(time * 38 + i * 1.7) + 0.06 * Math.sin(time * 71 + i);
    const len = (1.6 + vac * 1.6) * power * fl;
    e.outer.scale.set(1 + vac * 0.5, Math.max(0.01, len * 2.1), 1 + vac * 0.5);
    e.inner.scale.set(1, Math.max(0.01, len * 1.2), 1);
    for (const m of [e.outer, e.inner]) { m.material.uniforms.uTime.value = time + i * 3.1; m.material.uniforms.uPower.value = Math.min(1.4, 0.5 + power); m.material.uniforms.uVac.value = vac; }
    e.glow.scale.setScalar((1.0 + power * 1.5) * (0.92 + 0.08 * Math.sin(time * 50 + i)));
    e.glow.material.opacity = Math.min(1, power * 1.2);
  });
  for (const sp of group.userData.navLights || []) {
    const ph = sp.userData.ph, t = (time * 1.1 + ph) % 1.5;
    sp.material.opacity = t < 0.16 ? 1 : 0.0; sp.scale.setScalar(0.28 + (t < 0.16 ? 0.12 : 0));
  }
}
// 引擎喷口的世界坐标 (发射粒子用)
const _v = new THREE.Vector3();
export function engineWorld(group, i, out = _v) {
  const e = group.userData.engines[i]; out.set(e.x, e.y, e.z); return group.localToWorld(out);
}

// 起飞前所需的燃料 (随星球重力变化)
export const ascentCost = (planet) => Math.round(12 * planet.gravity * 10) / 10;
export const landingCost = (planet) => Math.round(6 * planet.gravity * 10) / 10;
