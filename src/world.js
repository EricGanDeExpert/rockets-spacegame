import * as THREE from 'three';
import { B, BLOCKS, tileUV, getAtlas } from './blocks.js';
import { fbm, noise2, mulberry32 } from './noise.js';

export const CS = 16;   // 区块宽度
export const H = 64;    // 世界高度

export class World {
  constructor(planet, seed = 20240601) {
    this.planet = planet;
    this.seed = seed;
    this.nc = planet.size;            // 每边区块数
    this.sizeX = this.sizeZ = this.nc * CS;
    this.chunks = new Array(this.nc * this.nc);
    for (let i = 0; i < this.chunks.length; i++) this.chunks[i] = new Uint8Array(CS * H * CS);
    this.heights = new Int16Array(this.sizeX * this.sizeZ);
    this.mods = new Map();        // 玩家对世界的改动 (用于存档)
    this.generating = true;
    this.generate();
    this.generating = false;
  }

  // ---- 方块读写 ----
  get(x, y, z) {
    if (y < 0) return B.bedrock;
    if (y >= H) return B.air;
    if (x < 0 || z < 0 || x >= this.sizeX || z >= this.sizeZ) return B.bedrock; // 世界边界
    const c = this.chunks[(x >> 4) + (z >> 4) * this.nc];
    return c[((y * CS) + (z & 15)) * CS + (x & 15)];
  }
  set(x, y, z, id) {
    if (y < 0 || y >= H || x < 0 || z < 0 || x >= this.sizeX || z >= this.sizeZ) return false;
    const cx = x >> 4, cz = z >> 4;
    this.chunks[cx + cz * this.nc][((y * CS) + (z & 15)) * CS + (x & 15)] = id;
    if (!this.generating) this.mods.set((x * this.sizeZ + z) * H + y, id);
    if (this.onDirty) {
      this.onDirty(cx, cz);
      if ((x & 15) === 0) this.onDirty(cx - 1, cz);
      if ((x & 15) === 15) this.onDirty(cx + 1, cz);
      if ((z & 15) === 0) this.onDirty(cx, cz - 1);
      if ((z & 15) === 15) this.onDirty(cx, cz + 1);
    }
    return true;
  }
  modsToArray() { const a = []; for (const [k, v] of this.mods) a.push(k, v); return a; }
  applyMods(arr) {
    this.generating = true;
    for (let i = 0; i < arr.length; i += 2) {
      const key = arr[i], y = key % H, t = (key - y) / H, z = t % this.sizeZ, x = (t - z) / this.sizeZ;
      this.set(x, y, z, arr[i + 1]);
    }
    this.generating = false;
    for (let i = 0; i < arr.length; i += 2) this.mods.set(arr[i], arr[i + 1]);
  }
  surfaceY(x, z) {
    for (let y = H - 1; y >= 0; y--) { const b = BLOCKS[this.get(x, y, z)]; if (b.solid) return y; }
    return 0;
  }

  // ---- 地形生成 ----
  generate() {
    const g = { earth: this.genEarth, moon: this.genMoon, mars: this.genMars, venus: this.genVenus }[this.planet.id];
    g.call(this);
  }

  fill(x, z, top, layers) {
    // layers: [[block, 厚度], ...] 从上到下, 最后一个用于填满
    let y = top;
    for (const [blk, th] of layers) {
      const end = th === Infinity ? 1 : Math.max(1, y - th + 1);
      for (; y >= end; y--) this.set(x, y, z, blk);
    }
    this.set(x, 0, z, B.bedrock);
    this.heights[x + z * this.sizeX] = top;
  }

  ores(rnd, defs) {
    // defs: [[block, 数量, 最低y, 最高y, 团大小]]
    for (const [blk, count, y0, y1, size] of defs) {
      for (let n = 0; n < count; n++) {
        let x = Math.floor(rnd() * this.sizeX), z = Math.floor(rnd() * this.sizeZ), y = y0 + Math.floor(rnd() * (y1 - y0));
        for (let k = 0; k < size; k++) {
          const cur = this.get(x, y, z);
          if (cur === this.baseStone) this.set(x, y, z, blk);
          x += Math.floor(rnd() * 3) - 1; y += Math.floor(rnd() * 3) - 1; z += Math.floor(rnd() * 3) - 1;
        }
      }
    }
  }

  genEarth() {
    const rnd = mulberry32(this.seed);
    this.baseStone = B.stone;
    const cx = this.sizeX / 2, cz = this.sizeZ / 2;
    const sea = this.planet.seaLevel;
    for (let x = 0; x < this.sizeX; x++) for (let z = 0; z < this.sizeZ; z++) {
      let h = 24 + (fbm(x / 40, z / 40, this.seed, 4) - 0.5) * 26 + (fbm(x / 12, z / 12, this.seed + 9, 2) - 0.5) * 4;
      // 出生点附近压平,形成发射场
      const d = Math.hypot(x - cx, z - cz);
      const flat = Math.min(1, Math.max(0, (d - 14) / 14));
      h = 25 * (1 - flat) + h * flat;
      // 世界边缘抬高成山脉屏障
      const edge = Math.min(x, z, this.sizeX - 1 - x, this.sizeZ - 1 - z);
      if (edge < 8) h += (8 - edge) * 1.6;
      h = Math.floor(Math.min(h, H - 12));
      if (h <= sea + 1) this.fill(x, z, h, [[B.sand, 3], [B.stone, Infinity]]);
      else this.fill(x, z, h, [[B.grass, 1], [B.dirt, 3], [B.stone, Infinity]]);
      for (let y = h + 1; y <= sea; y++) this.set(x, y, z, B.water);
    }
    this.ores(rnd, [
      [B.coal_ore, 220, 6, 40, 9], [B.iron_ore, 160, 4, 32, 7], [B.copper_ore, 110, 4, 28, 6],
    ]);
    // 树
    for (let i = 0; i < 260; i++) {
      const x = 4 + Math.floor(rnd() * (this.sizeX - 8)), z = 4 + Math.floor(rnd() * (this.sizeZ - 8));
      if (Math.hypot(x - cx, z - cz) < 13) continue;
      const y = this.heights[x + z * this.sizeX];
      if (this.get(x, y, z) !== B.grass) continue;
      const th = 4 + Math.floor(rnd() * 3);
      for (let k = 1; k <= th; k++) this.set(x, y + k, z, B.log);
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = th - 2; dy <= th + 1; dy++) {
        const r = dy >= th ? 1 : 2;
        if (Math.abs(dx) + Math.abs(dz) > r + 1 || (Math.abs(dx) === r && Math.abs(dz) === r && rnd() > 0.5)) continue;
        if (this.get(x + dx, y + dy, z + dz) === B.air) this.set(x + dx, y + dy, z + dz, B.leaves);
      }
    }
    // 发射台 (出生点旁)
    this.padX = Math.floor(cx) + 6; this.padZ = Math.floor(cz) - 2;
    this.pad = { x: this.padX, y: 25, z: this.padZ };
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const x = this.padX + dx, z = this.padZ + dz;
      for (let y = 26; y < 40; y++) this.set(x, y, z, B.air);
      this.set(x, 25, z, B.pad);
    }
    this.spawn = { x: cx + 0.5, z: cz + 0.5 };
  }

  genMoon() {
    const rnd = mulberry32(this.seed + 1);
    this.baseStone = B.moon_rock;
    const craters = [];
    for (let i = 0; i < 14; i++) craters.push([rnd() * this.sizeX, rnd() * this.sizeZ, 5 + rnd() * 10]);
    for (let x = 0; x < this.sizeX; x++) for (let z = 0; z < this.sizeZ; z++) {
      let h = 24 + (fbm(x / 30, z / 30, this.seed + 1, 3) - 0.5) * 8;
      for (const [cx, cz, r] of craters) {
        const d = Math.hypot(x - cx, z - cz);
        if (d < r) h -= Math.cos((d / r) * Math.PI / 2) * (r * 0.45);
        else if (d < r + 2) h += 1.5;
      }
      const edge = Math.min(x, z, this.sizeX - 1 - x, this.sizeZ - 1 - z);
      if (edge < 6) h += (6 - edge) * 2;
      h = Math.floor(Math.min(h, H - 10));
      this.fill(x, z, h, [[B.moon_dust, 3], [B.moon_rock, Infinity]]);
    }
    this.ores(rnd, [[B.iron_ore, 140, 4, 30, 8], [B.copper_ore, 90, 4, 28, 6], [B.ice, 40, 6, 22, 8]]);
    // 陨石坑底部的冰 (露在地表,一眼就能找到)
    for (const [cx, cz, r] of craters) {
      if (r < 7) continue;
      for (let x = Math.floor(cx - r * 0.45); x <= cx + r * 0.45; x++) for (let z = Math.floor(cz - r * 0.45); z <= cz + r * 0.45; z++) {
        if (x < 1 || z < 1 || x >= this.sizeX - 1 || z >= this.sizeZ - 1 || Math.hypot(x - cx, z - cz) > r * 0.45) continue;
        const y = this.heights[x + z * this.sizeX];
        this.set(x, y, z, B.ice); this.set(x, y - 1, z, B.ice);
      }
    }
    this.spawn = { x: this.sizeX / 2 + 0.5, z: this.sizeZ / 2 + 0.5 };
  }

  genMars() {
    const rnd = mulberry32(this.seed + 2);
    this.baseStone = B.mars_rock;
    for (let x = 0; x < this.sizeX; x++) for (let z = 0; z < this.sizeZ; z++) {
      let h = 24 + (fbm(x / 36, z / 36, this.seed + 2, 4) - 0.5) * 22;
      const edge = Math.min(x, z, this.sizeX - 1 - x, this.sizeZ - 1 - z);
      if (edge < 6) h += (6 - edge) * 2;
      h = Math.floor(Math.min(h, H - 10));
      this.fill(x, z, h, [[B.mars_sand, 3], [B.mars_rock, Infinity]]);
    }
    this.ores(rnd, [[B.ice, 170, 6, 28, 10], [B.iron_ore, 150, 4, 30, 7], [B.copper_ore, 100, 4, 28, 6], [B.coal_ore, 60, 4, 24, 6]]);
    this.spawn = { x: this.sizeX / 2 + 0.5, z: this.sizeZ / 2 + 0.5 };
  }

  genVenus() {
    const rnd = mulberry32(this.seed + 3);
    this.baseStone = B.basalt;
    const sea = this.planet.seaLevel;
    for (let x = 0; x < this.sizeX; x++) for (let z = 0; z < this.sizeZ; z++) {
      let h = 22 + (fbm(x / 28, z / 28, this.seed + 3, 4) - 0.5) * 24;
      const edge = Math.min(x, z, this.sizeX - 1 - x, this.sizeZ - 1 - z);
      if (edge < 6) h += (6 - edge) * 2;
      h = Math.floor(Math.min(h, H - 10));
      const sulf = noise2(x / 9, z / 9, this.seed + 5) > 0.72;
      this.fill(x, z, h, [[sulf ? B.sulfur : B.venus_rock, 2], [B.basalt, Infinity]]);
      for (let y = h + 1; y <= sea; y++) this.set(x, y, z, B.lava);
    }
    this.ores(rnd, [[B.iron_ore, 140, 4, 28, 7], [B.copper_ore, 120, 4, 26, 7], [B.coal_ore, 40, 4, 22, 6]]);
    this.spawn = { x: this.sizeX / 2 + 0.5, z: this.sizeZ / 2 + 0.5 };
    // 找一块干燥的出生点
    for (let r = 0; r < 60; r++) {
      const x = Math.floor(this.spawn.x + (rnd() - 0.5) * r), z = Math.floor(this.spawn.z + (rnd() - 0.5) * r);
      if (this.heights[x + z * this.sizeX] > sea + 1) { this.spawn = { x: x + 0.5, z: z + 0.5 }; break; }
    }
  }
}

// ---------- 网格生成 ----------
export const FACES = [
  { d: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], s: 0.8, t: 1 },
  { d: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], s: 0.8, t: 1 },
  { d: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: 1.0, t: 0 },
  { d: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: 0.5, t: 2 },
  { d: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], s: 0.9, t: 1 },
  { d: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], s: 0.7, t: 1 },
];
export const UVC = [[0, 0], [1, 0], [1, 1], [0, 1]];
const uvCache = {};
export function uvOf(key) { return uvCache[key] || (uvCache[key] = tileUV(key)); }

export function buildChunk(world, cx, cz) {
  const pos = [], uv = [], col = [], idx = [];
  const wpos = [], wuv = [], wcol = [], widx = [];
  const bx0 = cx * CS, bz0 = cz * CS;
  for (let y = 0; y < H; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const wx = bx0 + x, wz = bz0 + z;
    const id = world.chunks[cx + cz * world.nc][((y * CS) + z) * CS + x];
    if (id === 0) continue;
    const def = BLOCKS[id];
    for (const f of FACES) {
      const n = world.get(wx + f.d[0], y + f.d[1], wz + f.d[2]);
      const nd = BLOCKS[n];
      if (nd.opaque) continue;
      if (def.liquid && n === id) continue;
      if (def.liquid && f.d[1] !== 1 && nd.liquid) continue;
      const tile = def.tiles[f.t] || def.tiles[def.tiles.length > 1 ? 1 : 0];
      const [u0, v0, u1, v1] = uvOf(tile);
      const P = def.liquid ? wpos : pos, U = def.liquid ? wuv : uv, C = def.liquid ? wcol : col, I = def.liquid ? widx : idx;
      const base = P.length / 3;
      for (let k = 0; k < 4; k++) {
        const vv = f.v[k];
        const top = def.liquid && vv[1] === 1 && f.d[1] !== -1 ? 0.88 : vv[1];
        P.push(wx + vv[0], y + top, wz + vv[2]);
        U.push(UVC[k][0] ? u1 : u0, UVC[k][1] ? v1 : v0);
        C.push(f.s, f.s, f.s);
      }
      I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const mk = (p, u, c, i) => {
    if (!i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(i);
    g.computeBoundingSphere();
    return g;
  };
  return { solid: mk(pos, uv, col, idx), water: mk(wpos, wuv, wcol, widx) };
}

// 管理场景中的区块网格
export class WorldRenderer {
  constructor(scene, world) {
    this.scene = scene; this.world = world;
    const atlas = getAtlas();
    this.matSolid = new THREE.MeshBasicMaterial({ map: atlas.tex, vertexColors: true, alphaTest: 0.1 });
    this.matLiquid = new THREE.MeshBasicMaterial({ map: atlas.tex, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false });
    this.meshes = new Map();
    this.dirty = new Set();
    this.group = new THREE.Group();
    scene.add(this.group);
    world.onDirty = (cx, cz) => {
      if (cx < 0 || cz < 0 || cx >= world.nc || cz >= world.nc) return;
      this.dirty.add(cx + cz * world.nc);
    };
    for (let i = 0; i < world.nc * world.nc; i++) this.dirty.add(i);
    this.total = this.dirty.size;
  }
  update(px, pz, budget = 3) {
    if (!this.dirty.size) return;
    const list = [...this.dirty].map((i) => {
      const cx = i % this.world.nc, cz = Math.floor(i / this.world.nc);
      return { i, cx, cz, d: Math.hypot(cx * CS + 8 - px, cz * CS + 8 - pz) };
    }).sort((a, b) => a.d - b.d).slice(0, budget);
    for (const { i, cx, cz } of list) {
      this.dirty.delete(i);
      this.remove(i);
      const { solid, water } = buildChunk(this.world, cx, cz);
      const entry = [];
      if (solid) { const m = new THREE.Mesh(solid, this.matSolid); this.group.add(m); entry.push(m); }
      if (water) { const m = new THREE.Mesh(water, this.matLiquid); m.renderOrder = 1; this.group.add(m); entry.push(m); }
      this.meshes.set(i, entry);
    }
  }
  remove(i) {
    const e = this.meshes.get(i);
    if (!e) return;
    for (const m of e) { this.group.remove(m); m.geometry.dispose(); }
    this.meshes.delete(i);
  }
  get progress() { return 1 - this.dirty.size / this.total; }
  dispose() { for (const i of [...this.meshes.keys()]) this.remove(i); this.scene.remove(this.group); }
}
