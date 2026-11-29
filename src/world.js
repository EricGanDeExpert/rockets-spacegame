import * as THREE from 'three';
import { B, BLOCKS, tileUV, getAtlas, atlasGrid, blockBoxes } from './blocks.js';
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
    this.metas = new Array(this.nc * this.nc);          // 方块附加数据: 朝向 / 开关 / 上下
    for (let i = 0; i < this.chunks.length; i++) { this.chunks[i] = new Uint8Array(CS * H * CS); this.metas[i] = new Uint8Array(CS * H * CS); }
    this.heights = new Int16Array(this.sizeX * this.sizeZ);
    this.topS = new Int16Array(this.sizeX * this.sizeZ).fill(-2);   // 最高的不透光方块 (-2 = 还没算)
    this.topL = new Int16Array(this.sizeX * this.sizeZ).fill(-2);   // 含树叶的最高点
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
  getMeta(x, y, z) {
    if (y < 0 || y >= H || x < 0 || z < 0 || x >= this.sizeX || z >= this.sizeZ) return 0;
    return this.metas[(x >> 4) + (z >> 4) * this.nc][((y * CS) + (z & 15)) * CS + (x & 15)];
  }
  // v = 方块 id + 附加数据 * 256 (只有异形方块 / 门 / 台阶才有附加数据)
  set(x, y, z, v, silent = false) {
    if (y < 0 || y >= H || x < 0 || z < 0 || x >= this.sizeX || z >= this.sizeZ) return false;
    const cx = x >> 4, cz = z >> 4, id = v & 255, ci = ((y * CS) + (z & 15)) * CS + (x & 15);
    this.chunks[cx + cz * this.nc][ci] = id; this.metas[cx + cz * this.nc][ci] = v >> 8;
    this.topS[x * this.sizeZ + z] = -2; this.topL[x * this.sizeZ + z] = -2;
    if (!this.generating) { this.mods.set((x * this.sizeZ + z) * H + y, v); this.edits = (this.edits || 0) + 1; if (!silent && this.onEdit) this.onEdit(x, y, z, v); this.lqPush(x, y, z); }
    if (this.onDirty) {
      this.onDirty(cx, cz);
      if ((x & 15) === 0) this.onDirty(cx - 1, cz);
      if ((x & 15) === 15) this.onDirty(cx + 1, cz);
      if ((z & 15) === 0) this.onDirty(cx, cz - 1);
      if ((z & 15) === 15) this.onDirty(cx, cz + 1);
    }
    return true;
  }
  // ---- 液体流动: 水 / 岩浆会流进你挖开的洞里,并且会往下流、往旁边流,直到和原来的水面一样高 ----
  lqPush(x, y, z) {
    if (!this.lq) this.lq = new Set();
    const k = (a, b, c) => { if (b >= 0 && b < H && a >= 0 && c >= 0 && a < this.sizeX && c < this.sizeZ) this.lq.add((a * this.sizeZ + c) * H + b); };
    k(x, y, z); k(x + 1, y, z); k(x - 1, y, z); k(x, y, z + 1); k(x, y, z - 1); k(x, y + 1, z); k(x, y - 1, z);
  }
  tickLiquids(max = 60) {
    if (!this.lq || !this.lq.size) return 0;
    let n = 0; const batch = [];
    for (const k of this.lq) { batch.push(k); if (batch.length >= max) break; }
    for (const k of batch) this.lq.delete(k);
    for (const key of batch) {
      const y = key % H, t = (key - y) / H, z = t % this.sizeZ, x = (t - z) / this.sizeZ;
      if (this.get(x, y, z) !== B.air) continue;
      let fill = 0;
      const up = this.get(x, y + 1, z); if (BLOCKS[up].liquid) fill = up;
      if (!fill) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nb = this.get(x + dx, y, z + dz); if (BLOCKS[nb].liquid) { fill = nb; break; } }
      if (fill) { this.set(x, y, z, fill, true); n++; }
    }
    return n;
  }
  modsToArray() { const a = []; for (const [k, v] of this.mods) a.push(k, v); return a; }
  // oldSize: 存档时这个世界的边长 (旧版世界更小; 按旧尺寸解码并平移到新的出生点/发射台)
  applyMods(arr, oldSize) {
    const os = oldSize || this.sizeX, shift = Math.floor((this.sizeX - os) / 2);
    this.generating = true;
    for (let i = 0; i < arr.length; i += 2) {
      const key = arr[i], y = key % H, t = (key - y) / H, oz = t % os, ox = (t - oz) / os;
      const x = ox + shift, z = oz + shift;
      if (this.set(x, y, z, arr[i + 1])) this.mods.set((x * this.sizeZ + z) * H + y, arr[i + 1]);
    }
    this.generating = false;
  }
  // 光照用的列高度: topS = 最高不透光方块, topL = 含树叶
  colTops(x, z) {
    if (x < 0 || z < 0 || x >= this.sizeX || z >= this.sizeZ) return -1;
    const i = x * this.sizeZ + z;
    if (this.topS[i] === -2) {
      let ts = -1, tl = -1;
      for (let y = H - 1; y >= 0; y--) {
        const id = this.chunks[(x >> 4) + (z >> 4) * this.nc][((y * CS) + (z & 15)) * CS + (x & 15)];
        if (!id) continue;
        const b = BLOCKS[id];
        if (b.opaque) { ts = y; if (tl < 0) tl = y; break; }
        if (b.key === 'leaves' && tl < 0) tl = y;
      }
      this.topS[i] = ts; this.topL[i] = tl;
    }
    return i;
  }
  surfaceY(x, z) {
    for (let y = H - 1; y >= 0; y--) { const b = BLOCKS[this.get(x, y, z)]; if (b.solid) return y; }
    return 0;
  }

  // ---- 地形生成 ----
  generate() {
    const g = { earth: this.genEarth, moon: this.genMoon, mars: this.genMars, venus: this.genVenus, jupiter: this.genJupiter, saturn: this.genSaturn, uranus: this.genUranus, neptune: this.genNeptune }[this.planet.id];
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

  // 矿脉: 在地面下 3~4 格,成片出现 (约占 1/3 的面积)。站在一个地方往下挖 3-4 格,没有就换个地方
  richLayer(blk, salt, frac = 0.34, scale = 13, over = []) {
    // 先算出每一列的噪声值,取前 frac (约 1/3) 的区域作为矿脉,这样每种矿的多少是稳定的
    const vals = new Float32Array(this.sizeX * this.sizeZ);
    for (let x = 0; x < this.sizeX; x++) for (let z = 0; z < this.sizeZ; z++) vals[x + z * this.sizeX] = fbm(x / scale, z / scale, this.seed + salt * 131, 2);
    const sorted = Float32Array.from(vals).sort();
    const thr = sorted[Math.floor(sorted.length * (1 - frac))];
    for (let x = 1; x < this.sizeX - 1; x++) for (let z = 1; z < this.sizeZ - 1; z++) {
      if (vals[x + z * this.sizeX] < thr) continue;
      const top = this.heights[x + z * this.sizeX];
      for (const d of [3, 4]) {
        const y = top - d; if (y < 2) continue;
        { const cur = this.get(x, y, z); if (cur !== this.baseStone && !over.includes(cur)) continue; }
        if (noise2(x * 3.7 + d * 11, z * 3.1 + salt, this.seed + 7) < 0.08) continue;    // 偶尔留一个空,看起来自然
        this.set(x, y, z, blk);
      }
    }
    this.nearVein(blk, salt, over);
  }
  // 保证出生点附近 (17~23 格) 一定有一片这种矿脉,新手不用跑远
  nearVein(blk, salt, over = []) {
    const cx = this.sizeX / 2, cz = this.sizeZ / 2;
    const a = (salt * 2.399) % 6.2832, d = 17 + (salt % 3) * 3;
    const vx = Math.floor(cx + Math.cos(a) * d), vz = Math.floor(cz + Math.sin(a) * d);
    this.disk(vx, vz, 7, (x, z) => {
      if (Math.abs(x - (cx + 6)) < 6 && Math.abs(z - (cz - 2)) < 6) return;      // 别压到发射台
      const top = this.heights[x + z * this.sizeX];
      for (const dd of [3, 4]) {
        const y = top - dd; if (y < 2) continue; { const cur = this.get(x, y, z); if (cur !== this.baseStone && !over.includes(cur)) continue; }
        if (noise2(x * 3.7 + dd * 11, z * 3.1 + salt, this.seed + 9) < 0.06) continue;
        this.set(x, y, z, blk);
      }
    });
  }

  // (旧) 地表露头: 出生点周围露在地面上的矿 (一小块 2x2,地表和下面一层)
  outcrops(rnd, defs) {
    const cx = this.sizeX / 2, cz = this.sizeZ / 2;
    for (const [blk, count] of defs) {
      let placed = 0, tries = 0;
      while (placed < count && tries++ < 200) {
        const a = rnd() * 6.2832, d = 14 + rnd() * 22;
        const x = Math.floor(cx + Math.cos(a) * d), z = Math.floor(cz + Math.sin(a) * d);
        if (x < 4 || z < 4 || x >= this.sizeX - 5 || z >= this.sizeZ - 5) continue;
        if (Math.abs(x - (cx + 6)) < 6 && Math.abs(z - (cz - 2)) < 6) continue;           // 别压到发射台
        const top = this.heights[x + z * this.sizeX];
        if (BLOCKS[this.get(x, top + 1, z)].liquid || !BLOCKS[this.get(x, top, z)].solid) continue;
        // 3x3 的小土包: 中间凸起 2 格,上下左右凸起 1 格,远远就能看到
        for (let dx = 0; dx < 3; dx++) for (let dz = 0; dz < 3; dz++) {
          const yy = this.heights[(x + dx) + (z + dz) * this.sizeX];
          if (BLOCKS[this.get(x + dx, yy + 1, z + dz)].liquid) continue;
          const bump = dx === 1 && dz === 1 ? 2 : (dx === 1 || dz === 1 ? 1 : 0);
          for (let k = -1; k <= bump; k++) this.set(x + dx, yy + k, z + dz, blk);
        }
        placed++;
      }
    }
  }

  // 出生点周围的沙地 (做玻璃要用沙子): 4 片,离出生点 9~24 格
  sandPatches(rnd, n = 4) {
    const cx = this.sizeX / 2, cz = this.sizeZ / 2, sea = this.planet.seaLevel || 0;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + rnd() * 1.2, d = 9 + rnd() * 15;
      const px = Math.floor(cx + Math.cos(a) * d), pz = Math.floor(cz + Math.sin(a) * d);
      this.disk(px, pz, 3.2, (x, z) => {
        if (Math.abs(x - (cx + 6)) < 6 && Math.abs(z - (cz - 2)) < 6) return;            // 别压到发射台
        const top = this.heights[x + z * this.sizeX];
        if ((sea && top <= sea + 1) || BLOCKS[this.get(x, top + 1, z)].liquid || !BLOCKS[this.get(x, top, z)].solid) return;
        this.set(x, top, z, B.sand); this.set(x, top - 1, z, B.sand);
      });
    }
  }

  // 关键矿: 在 (x,y,z) 放矿,上面立一根信标柱 (远处就能看到)
  keySite(x, y, z, oreKey, pillar = 14) {
    this.set(x, y, z, B[oreKey]);
    for (let k = 1; k <= pillar && y + k < H - 1; k++) this.set(x, y + k, z, B.beacon);
    this.keyPos = { x, y, z };
  }
  // 离出生点一定距离、随机方向的位置
  keySpot(rnd, dist = 30) {
    const cx = this.sizeX / 2, cz = this.sizeZ / 2, a = rnd() * 6.2832;
    return [Math.max(14, Math.min(this.sizeX - 15, Math.floor(cx + Math.cos(a) * dist))), Math.max(14, Math.min(this.sizeZ - 15, Math.floor(cz + Math.sin(a) * dist)))];
  }
  disk(cx, cz, r, fn) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) for (let z = Math.floor(cz - r); z <= cz + r; z++) {
      if (x < 1 || z < 1 || x >= this.sizeX - 1 || z >= this.sizeZ - 1) continue;
      const d = Math.hypot(x - cx, z - cz); if (d <= r) fn(x, z, d);
    }
  }
  // 孤岛: 一圈液体包围的小岛,钥匙放在岛上
  island(cx, cz, { liquid, seaY, top, rock, ore }) {
    this.disk(cx, cz, 11, (x, z, d) => {
      if (d > 5.5) { // 护城河: 地面压低,灌满液体
        const floor = seaY - 3;
        for (let y = floor + 1; y < H; y++) this.set(x, y, z, y <= seaY ? liquid : B.air);
        for (let y = 1; y <= floor; y++) this.set(x, y, z, rock);
        this.heights[x + z * this.sizeX] = floor;
      } else { // 岛
        const top_y = seaY + 3;
        for (let y = 1; y <= top_y; y++) this.set(x, y, z, y === top_y ? top : rock);
        for (let y = top_y + 1; y < top_y + 20; y++) this.set(x, y, z, B.air);
        this.heights[x + z * this.sizeX] = top_y;
      }
    });
    this.keySite(Math.floor(cx), seaY + 3, Math.floor(cz), ore, 12);
  }
  // 高塔: 钥匙在塔顶,要自己搭路爬上去
  spire(cx, cz, { block, ore, height }) {
    const base = this.heights[Math.floor(cx) + Math.floor(cz) * this.sizeX];
    for (let yy = 1; yy <= height; yy++) {
      const r = Math.max(1.6, 4.2 - yy * 0.075);
      this.disk(cx, cz, r, (x, z) => this.set(x, base + yy, z, block));
    }
    this.keySite(Math.floor(cx), base + height + 1, Math.floor(cz), ore, 8);
  }

  ores(rnd, defs) {
    // defs: [[block, 数量, 最低y, 最高y, 团大小]]
    for (const [blk, count0, y0, y1, size] of defs) {
      const count = Math.round(count0 * 10);   // 矿太少会让人挖半天一无所获,所以多放一些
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
      else this.fill(x, z, h, [[B.grass, 1], [B.dirt, 2], [B.stone, Infinity]]);
      for (let y = h + 1; y <= sea; y++) this.set(x, y, z, B.water);
    }
    this.richLayer(B.coal_ore, 1); this.richLayer(B.iron_ore, 2); this.richLayer(B.copper_ore, 3, 0.34, 13, [B.coal_ore]);   // 铜可以盖掉煤,保证到处都找得到
    this.richLayer(B.ice, 10, 0.2);      // 地球上也有冰 (永冻层),不用专门跑去月球
    this.sandPatches(rnd);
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
    this.richLayer(B.ice, 4);
    // 钥匙: 氦-3 矿在最大的陨石坑中心 (跳下去)
    const big = craters.reduce((a, b) => (b[2] > a[2] ? b : a));
    const kx = Math.max(4, Math.min(this.sizeX - 5, Math.floor(big[0]))), kz = Math.max(4, Math.min(this.sizeZ - 5, Math.floor(big[1])));
    this.keySite(kx, this.heights[kx + kz * this.sizeX], kz, 'he3_ore', 14);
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
    this.richLayer(B.ice, 5); this.richLayer(B.coal_ore, 6);
    {
      const [kx, kz] = this.keySpot(rnd, 30), sy = this.heights[kx + kz * this.sizeX], oy = sy - 8;
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { // 古迹密室 5x5, 高 3
        for (let y = oy; y <= oy + 3; y++) this.set(kx + dx, y, kz + dz, B.air);
        this.set(kx + dx, oy - 1, kz + dz, B.relic_block === undefined ? B.mars_rock : B.mars_rock);
      }
      for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) for (let y = oy; y <= oy + 3; y++) this.set(kx + dx, y, kz + dz, B.mars_rock);
      this.set(kx, oy, kz, B.relic_block);
      for (let k = 1; k <= 14; k++) this.set(kx, sy + k, kz, B.beacon);
      this.keyPos = { x: kx, y: oy, z: kz };
    }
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
      this.fill(x, z, h, [[B.venus_rock, 2], [B.basalt, Infinity]]);
      for (let y = h + 1; y <= sea; y++) this.set(x, y, z, B.lava);
    }
    this.richLayer(B.sulfur, 7); this.richLayer(B.coal_ore, 8);
    this.sandPatches(rnd);
    { const [kx, kz] = this.keySpot(rnd, 30); this.island(kx, kz, { liquid: B.lava, seaY: sea, top: B.venus_rock, rock: B.basalt, ore: 'core_crystal' }); }
    this.spawn = { x: this.sizeX / 2 + 0.5, z: this.sizeZ / 2 + 0.5 };
    // 找一块干燥的出生点
    for (let r = 0; r < 60; r++) {
      const x = Math.floor(this.spawn.x + (rnd() - 0.5) * r), z = Math.floor(this.spawn.z + (rnd() - 0.5) * r);
      if (this.heights[x + z * this.sizeX] > sea + 1) { this.spawn = { x: x + 0.5, z: z + 0.5 }; break; }
    }
  }
}

export function _noop() {}

Object.assign(World.prototype, {
  genJupiter() {
    const rnd = mulberry32(this.seed + 4);
    this.baseStone = B.jup_b;
    for (let x = 0; x < this.sizeX; x++) for (let z = 0; z < this.sizeZ; z++) {
      let h = 16 + (fbm(x / 30, z / 30, this.seed + 4, 3) - 0.5) * 8;
      const edge = Math.min(x, z, this.sizeX - 1 - x, this.sizeZ - 1 - z);
      if (edge < 6) h += (6 - edge) * 2;
      h = Math.floor(h);
      const band = ((z >> 3) & 1) === 0 ? B.jup_a : B.jup_b;   // 横向风暴条带
      this.fill(x, z, h, [[band, 3], [B.jup_b, Infinity]]);
    }
    this.richLayer(B.coal_ore, 9);
    this.sandPatches(rnd);
    const [kx, kz] = this.keySpot(rnd, 28);
    this.spire(kx, kz, { block: B.jup_a, ore: 'hydro_ore', height: 32 });
    this.spawn = { x: this.sizeX / 2 + 0.5, z: this.sizeZ / 2 + 0.5 };
  },
  genSaturn() {
    const rnd = mulberry32(this.seed + 5);
    this.baseStone = B.ring_ice;
    for (let x = 0; x < this.sizeX; x++) for (let z = 0; z < this.sizeZ; z++) {
      let h = 22 + (fbm(x / 26, z / 26, this.seed + 5, 3) - 0.5) * 9 + Math.sin(x / 5 + z / 9) * 1.5;
      const edge = Math.min(x, z, this.sizeX - 1 - x, this.sizeZ - 1 - z);
      if (edge < 6) h += (6 - edge) * 2;
      h = Math.floor(h);
      this.fill(x, z, h, [[B.sat_sand, 3], [B.ring_ice, Infinity]]);
    }
    this.richLayer(B.coal_ore, 9);
    // 钥匙: 埋在环冰大土丘中心 (要挖穿 9 格环冰)
    const [kx, kz] = this.keySpot(rnd, 28), base = this.heights[kx + kz * this.sizeX];
    this.disk(kx, kz, 8, (x, z, d) => { const hh = Math.floor(10 * Math.sqrt(Math.max(0, 1 - (d / 8) ** 2))); for (let y = 1; y <= hh; y++) this.set(x, base + y, z, B.ring_ice); });
    this.set(kx, base + 1, kz, B.ring_ore);
    for (let k = 1; k <= 12; k++) this.set(kx, base + 10 + k, kz, B.beacon);
    this.keyPos = { x: kx, y: base + 1, z: kz };
    this.spawn = { x: this.sizeX / 2 + 0.5, z: this.sizeZ / 2 + 0.5 };
  },
  genUranus() {
    const rnd = mulberry32(this.seed + 6);
    this.baseStone = B.ura_ice;
    for (let x = 0; x < this.sizeX; x++) for (let z = 0; z < this.sizeZ; z++) {
      let h = 18 + (fbm(x / 22, z / 22, this.seed + 6, 4) - 0.5) * 16;
      const edge = Math.min(x, z, this.sizeX - 1 - x, this.sizeZ - 1 - z);
      if (edge < 6) h += (6 - edge) * 2;
      h = Math.floor(h);
      this.fill(x, z, h, [[B.ura_ice, Infinity]]);
    }
    this.richLayer(B.coal_ore, 9);
    this.sandPatches(rnd);
    const [kx, kz] = this.keySpot(rnd, 28);
    this.spire(kx, kz, { block: B.ura_ice, ore: 'diamond_ore', height: 34 });
    this.spawn = { x: this.sizeX / 2 + 0.5, z: this.sizeZ / 2 + 0.5 };
  },
  genNeptune() {
    const rnd = mulberry32(this.seed + 7);
    this.baseStone = B.nep_rock;
    const sea = this.planet.seaLevel, cx = this.sizeX / 2, cz = this.sizeZ / 2;
    for (let x = 0; x < this.sizeX; x++) for (let z = 0; z < this.sizeZ; z++) {
      const d = Math.hypot(x - cx, z - cz);
      let h = 15 + (fbm(x / 20, z / 20, this.seed + 7, 3) - 0.5) * 8;
      if (d < 16) h = Math.max(h, sea + 3 + (16 - d) * 0.05);     // 出生岛
      const edge = Math.min(x, z, this.sizeX - 1 - x, this.sizeZ - 1 - z);
      if (edge < 5) h += (5 - edge) * 3;
      h = Math.floor(h);
      this.fill(x, z, h, [[B.nep_rock, Infinity]]);
      for (let y = h + 1; y <= sea; y++) this.set(x, y, z, B.nep_sea);
    }
    this.richLayer(B.coal_ore, 9);
    this.sandPatches(rnd);
    const [kx, kz] = this.keySpot(rnd, 32);
    this.island(kx, kz, { liquid: B.nep_sea, seaY: sea, top: B.nep_rock, rock: B.nep_rock, ore: 'abyss_ore' });
    this.spawn = { x: cx + 0.5, z: cz + 0.5 };
  },
});

// ---------- 网格生成 ----------
export const FACES = [
  { d: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], s: 0.8, t: 1 },
  { d: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], s: 0.8, t: 1 },
  { d: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: 1.0, t: 0 },
  { d: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: 0.5, t: 2 },
  { d: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], s: 0.9, t: 1 },
  { d: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], s: 0.7, t: 1 },
];
for (const f of FACES) { const ax = f.d.findIndex((v) => v !== 0); f.a1 = (ax + 1) % 3; f.a2 = (ax + 2) % 3; }
export const UVC = [[0, 0], [1, 0], [1, 1], [0, 1]];
// 每个面: 贴图的 u / v 分别对应哪根坐标轴 (以及是否反向) —— 异形方块按几何位置裁剪贴图要用
for (const f of FACES) for (const which of [0, 1]) for (let ax = 0; ax < 3; ax++) for (const flip of [0, 1]) {
  const nm = which ? 'v' : 'u';
  if (f['t' + nm] === undefined && f.v.every((vv, k) => (flip ? 1 - vv[ax] : vv[ax]) === UVC[k][which])) { f['t' + nm] = ax; f['f' + nm] = flip; }
}
const uvCache = {};
export function uvOf(key) { return uvCache[key] || (uvCache[key] = tileUV(key)); }

// 会遮挡环境光的方块 (树叶也算一点)
const OCC = new Float32Array(BLOCKS.length);
BLOCKS.forEach((b) => { OCC[b.id] = b.opaque ? 1 : b.key === 'leaves' ? 0.6 : 0; });
// 自发光倍率 (>1 会被泛光处理成光晕)
const RKEYS = new Set(['cockpit', 'fuel_tank', 'oxy_tank', 'engine', 'heat_shield', 'fin', 'metal', 'glass']);
const EMIT = {};
for (const [k, v] of Object.entries({ beacon: 2.1, lava: 1.9, he3_ore: 1.35, core_crystal: 1.45, relic_block: 1.2, hydro_ore: 1.3, ring_ore: 1.35, diamond_ore: 1.35, abyss_ore: 1.45, sulfur: 1.05, furnace: 1.0 })) EMIT[B[k]] = v;
// 太阳方向 (与天空里的太阳一致): 光从 +x 上方、-z 方向来
const SUN_DX = 1, SUN_DZ = -1, SUN_RISE = 1.15;
const TINT_SUN = [1.0, 0.97, 0.88], TINT_SHADE = [0.82, 0.9, 1.04];

export function buildChunk(world, cx, cz) {
  const P = { s: { pos: [], uv: [], col: [], idx: [] }, w: { pos: [], uv: [], col: [], idx: [] }, l: { pos: [], uv: [], col: [], idx: [] } };
  const bx0 = cx * CS, bz0 = cz * CS;
  const rset = world.rocketSet;
  const pl = world.planet;
  const shadowK = pl.sun < 0.05 ? 0.97 : pl.atmosphere < 0.5 ? 0.5 : 0.74;       // 阴影深浅
  const caveMin = pl.atmosphere < 0.5 ? 0.3 : 0.38;
  const br = [0, 0, 0, 0], cr = [0, 0, 0, 0], cg = [0, 0, 0, 0], cb = [0, 0, 0, 0];
  // 一个格子的天光 (0..1) 与是否在太阳阴影里
  const skyAt = (x, y, z) => {
    const i = world.colTops(x, z); if (i < 0) return 1;
    const ts = world.topS[i], tl = world.topL[i];
    if (y > tl) return 1;
    if (y > ts) return 0.8;                                    // 树叶下面
    return Math.max(caveMin, 1 - (ts - y + 1) * 0.17);          // 洞穴: 越深越暗
  };
  const shadowAt = (x, y, z) => {
    for (let k = 1; k <= 9; k++) {
      const i = world.colTops(x + SUN_DX * k, z + SUN_DZ * k); if (i < 0) return 0;
      if (world.topL[i] > y + SUN_RISE * k + 0.2) return 1;
    }
    return 0;
  };
  // 异形方块 (台阶、半砖、门、栅栏、火把...): 按外形盒生成网格
  const emitShaped = (wx, y, wz, def, meta, emit) => {
    const dst = P.s;
    const push = (corners, uvs, l, warm) => {
      const base = dst.pos.length / 3;
      for (let k = 0; k < 4; k++) {
        dst.pos.push(corners[k][0], corners[k][1], corners[k][2]); dst.uv.push(uvs[k][0], uvs[k][1]);
        dst.col.push((TINT_SHADE[0] + (TINT_SUN[0] - TINT_SHADE[0]) * warm) * l * emit, (TINT_SHADE[1] + (TINT_SUN[1] - TINT_SHADE[1]) * warm) * l * emit, (TINT_SHADE[2] + (TINT_SUN[2] - TINT_SHADE[2]) * warm) * l * emit);
      }
      dst.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    if (def.shape === 'cross') {
      const [u0, v0, u1, v1] = uvOf(def.tiles[0]), l = Math.max(0.6, skyAt(wx, y, wz)) * 0.95;
      const quads = [[[0.1, 0, 0.1], [0.9, 0, 0.9], [0.9, 1, 0.9], [0.1, 1, 0.1]], [[0.1, 0, 0.9], [0.9, 0, 0.1], [0.9, 1, 0.1], [0.1, 1, 0.9]]];
      const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      for (const q of quads) { const c = q.map((p) => [wx + p[0], y + p[1], wz + p[2]]); push(c, uvs, l, 0.8); push([c[3], c[2], c[1], c[0]], [uvs[3], uvs[2], uvs[1], uvs[0]], l, 0.8); }
      return;
    }
    const boxes = blockBoxes(def, meta, world, wx, y, wz);
    for (const bx of boxes) for (const f of FACES) {
      const A = f.d.findIndex((v) => v !== 0);
      if (f.d[A] > 0 ? bx[3 + A] === 1 : bx[A] === 0) { if (BLOCKS[world.get(wx + f.d[0], y + f.d[1], wz + f.d[2])].opaque) continue; }
      const tile = def.shape === 'door' ? def.tiles[(meta >> 3) & 1 ? 0 : 1] : (def.tiles[f.t] || def.tiles[def.tiles.length > 1 ? 1 : 0]);
      const [u0, v0, u1, v1] = uvOf(tile);
      const sk = skyAt(wx + f.d[0], y + f.d[1], wz + f.d[2]), l = f.s * Math.max(0.5, sk) * 0.97, warm = Math.max(0, Math.min(1, (f.s - 0.5) * 2 * sk));
      const corners = [], uvs = [];
      for (let k = 0; k < 4; k++) {
        const vv = f.v[k], lc = [vv[0] ? bx[3] : bx[0], vv[1] ? bx[4] : bx[1], vv[2] ? bx[5] : bx[2]];
        corners.push([wx + lc[0], y + lc[1], wz + lc[2]]);
        const u = f.fu ? 1 - lc[f.tu] : lc[f.tu], v = f.fv ? 1 - lc[f.tv] : lc[f.tv];
        uvs.push([u0 + (u1 - u0) * u, v0 + (v1 - v0) * v]);
      }
      push(corners, uvs, l, warm);
    }
  };
  for (let y = 0; y < H; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const wx = bx0 + x, wz = bz0 + z;
    const id = world.chunks[cx + cz * world.nc][((y * CS) + z) * CS + x];
    if (id === 0) continue;
    const def = BLOCKS[id];
    const emit = EMIT[id] || def.emit || 1;
    if (rset && RKEYS.has(def.key) && rset.has(wx + ',' + y + ',' + wz)) continue;   // 平滑火箭模型代替方块
    if (def.shape) { emitShaped(wx, y, wz, def, world.metas[cx + cz * world.nc][((y * CS) + z) * CS + x], emit); continue; }
    for (const f of FACES) {
      const nx = wx + f.d[0], ny = y + f.d[1], nz = wz + f.d[2];
      const n = world.get(nx, ny, nz);
      const nd = BLOCKS[n];
      if (nd.opaque) continue;
      if (def.liquid && n === id) continue;
      if (def.liquid && f.d[1] !== 1 && nd.liquid) continue;
      const tile = def.tiles[f.t] || def.tiles[def.tiles.length > 1 ? 1 : 0];
      const [u0, v0, u1, v1] = uvOf(tile);
      const dst = def.key === 'lava' ? P.l : def.liquid ? P.w : P.s;
      const base = dst.pos.length / 3;
      const lit = def.key === 'lava' ? 1 : 0;
      const shadowed = !lit && f.d[1] >= 0 && !(f.d[0] === -1 || f.d[2] === 1) ? shadowAt(nx, ny, nz) : 0;
      for (let k = 0; k < 4; k++) {
        const vv = f.v[k];
        const top = def.liquid && vv[1] === 1 && f.d[1] !== -1 ? 0.88 : vv[1];
        dst.pos.push(wx + vv[0], y + top, wz + vv[2]);
        dst.uv.push(UVC[k][0] ? u1 : u0, UVC[k][1] ? v1 : v0);
        let ao = 1, sky = 1;
        if (!lit) {
          const s1 = vv[f.a1] * 2 - 1, s2 = vv[f.a2] * 2 - 1;
          const o1 = [0, 0, 0], o2 = [0, 0, 0]; o1[f.a1] = s1; o2[f.a2] = s2;
          const c1 = OCC[world.get(nx + o1[0], ny + o1[1], nz + o1[2])];
          const c2 = OCC[world.get(nx + o2[0], ny + o2[1], nz + o2[2])];
          const c3 = OCC[world.get(nx + o1[0] + o2[0], ny + o1[1] + o2[1], nz + o1[2] + o2[2])];
          const lv = (c1 >= 1 && c2 >= 1) ? 0 : 3 - (c1 + c2 + c3);
          ao = 0.5 + 0.5 * Math.max(0, Math.min(1, lv / 3)) ** 0.8;
          sky = (skyAt(nx, ny, nz) + skyAt(nx + o1[0], ny + o1[1], nz + o1[2]) + skyAt(nx + o2[0], ny + o2[1], nz + o2[2]) + skyAt(nx + o1[0] + o2[0], ny + o1[1] + o2[1], nz + o1[2] + o2[2])) / 4;
        }
        const sun = shadowed ? shadowK : 1;
        const l = lit ? 1 : f.s * ao * sky * sun;
        // 受光面偏暖,背光/阴影偏冷
        const warm = Math.max(0, Math.min(1, (f.s - 0.5) * 2 * sky * sun));
        const r = (TINT_SHADE[0] + (TINT_SUN[0] - TINT_SHADE[0]) * warm) * l * emit;
        const g = (TINT_SHADE[1] + (TINT_SUN[1] - TINT_SHADE[1]) * warm) * l * emit;
        const b2 = (TINT_SHADE[2] + (TINT_SUN[2] - TINT_SHADE[2]) * warm) * l * emit;
        dst.col.push(r, g, b2); br[k] = l; 
      }
      // 选对角线: 连接较亮的一对顶点,避免 AO 出现斜条纹
      if (br[0] + br[2] >= br[1] + br[3]) dst.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else dst.idx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
    }
  }
  const mk = ({ pos, uv, col, idx }) => {
    if (!idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  };
  return { solid: mk(P.s), water: mk(P.w), lava: mk(P.l) };
}

// 管理场景中的区块网格
export class WorldRenderer {
  constructor(scene, world) {
    this.scene = scene; this.world = world;
    const atlas = getAtlas();
    this.matSolid = new THREE.MeshBasicMaterial({ map: atlas.tex, vertexColors: true, alphaTest: 0.1 });
    this.matLiquid = new THREE.MeshBasicMaterial({ map: atlas.tex, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false });
    this.matLava = new THREE.MeshBasicMaterial({ map: atlas.tex, vertexColors: true });
    this.uTime = { value: 0 };
    const [GC, GR] = atlasGrid();
    // 水 / 岩浆: 水面起伏 + 贴图波纹 + 沿世界坐标流动的亮带 (相邻方块的水纹是连在一起流动的)
    const anim = (mat, wave, shimmer, flow) => {
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = this.uTime;
        sh.vertexShader = 'uniform float uTime;\nvarying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
          vWp = position;
          float topS = step(0.8, fract(position.y)) * step(fract(position.y), 0.95);
          transformed.y += topS * (sin(position.x * 1.7 + uTime * 1.8) * 0.6 + cos(position.z * 1.4 + uTime * 1.4) * 0.5 + sin((position.x + position.z) * 0.9 + uTime * 2.3) * 0.4) * ${wave};`);
        sh.fragmentShader = 'uniform float uTime;\nvarying vec3 vWp;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
          vec2 g = vec2(${GC}.0, ${GR}.0);
          vec2 cell = floor(vMapUv * g);
          vec2 loc = fract(vMapUv * g);
          vec2 d = vec2(sin(vWp.z * 3.1 + uTime * ${flow}) + sin(loc.y * 9.0 + uTime * 2.1), cos(vWp.x * 2.7 - uTime * ${flow}) + cos(loc.x * 9.0 - uTime * 1.7)) * 0.045;
          loc = clamp(loc + d, 0.02, 0.98);
          vec4 sampledDiffuseColor = texture2D(map, (cell + loc) / g);
          float band = sin(vWp.x * 1.3 + vWp.z * 0.9 - uTime * ${flow} * 1.6) * 0.5 + 0.5;
          float tw = 0.5 + 0.5 * sin(vWp.x * 5.0 + vWp.z * 4.0 + uTime * 2.4);
          sampledDiffuseColor.rgb *= 1.0 + (band * 0.7 + tw * 0.3) * ${shimmer};
          diffuseColor *= sampledDiffuseColor;`);
      };
    };
    anim(this.matLiquid, '0.07', '0.28', '1.6'); anim(this.matLava, '0.045', '0.4', '0.7');
    this.meshes = new Map();
    this.dirty = new Set();
    this.group = new THREE.Group();
    scene.add(this.group);
    this.hooks = null; this.rocketGroup = null; this.rocketSig = null; this.rocketDirty = true;
    world.rocketSet = null;
    world.onDirty = (cx, cz) => {
      if (cx < 0 || cz < 0 || cx >= world.nc || cz >= world.nc) return;
      this.dirty.add(cx + cz * world.nc);
      if (world.pad && Math.abs(cx - (world.pad.x >> 4)) <= 1 && Math.abs(cz - (world.pad.z >> 4)) <= 1) this.rocketDirty = true;
    };
    for (let i = 0; i < world.nc * world.nc; i++) this.dirty.add(i);
    this.total = this.dirty.size;
  }
  // 发射台上的火箭: 用平滑模型代替方块显示
  refreshRocket() {
    this.rocketDirty = false;
    const w = this.world, pd = w.pad, h = this.hooks; if (!pd || !h) return;
    const blocks = new Map();
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
      if (BLOCKS[w.get(pd.x + dx, pd.y + 1, pd.z + dz)].key !== 'engine') continue;
      for (const b of h.scan(w, pd.x + dx, pd.y + 1, pd.z + dz).blocks) blocks.set(b.x + ',' + b.y + ',' + b.z, b);
    }
    const sig = [...blocks.keys()].sort().join(';');
    if (sig === this.rocketSig) return;
    this.rocketSig = sig; w.rocketSet = blocks.size ? new Set(blocks.keys()) : null;
    if (this.rocketGroup) { this.scene.remove(this.rocketGroup); this.rocketGroup = null; }
    if (blocks.size) {
      const g = h.build([...blocks.values()].map((b) => ({ dx: b.x - pd.x, dy: b.y - pd.y, dz: b.z - pd.z, id: b.id })));
      g.position.set(pd.x, pd.y, pd.z); this.scene.add(g); this.rocketGroup = g;
    }
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const cx = (pd.x >> 4) + dx, cz = (pd.z >> 4) + dz; if (cx >= 0 && cz >= 0 && cx < w.nc && cz < w.nc) this.dirty.add(cx + cz * w.nc); }
  }
  update(px, pz, budget = 3) {
    this.uTime.value = performance.now() / 1000;
    if (this.rocketDirty && this.hooks) this.refreshRocket();
    if (this.rocketGroup) this.hooks.anim(this.rocketGroup, this.uTime.value);
    if (!this.dirty.size) return;
    const list = [...this.dirty].map((i) => {
      const cx = i % this.world.nc, cz = Math.floor(i / this.world.nc);
      return { i, cx, cz, d: Math.hypot(cx * CS + 8 - px, cz * CS + 8 - pz) };
    }).sort((a, b) => a.d - b.d).slice(0, budget);
    for (const { i, cx, cz } of list) {
      this.dirty.delete(i);
      this.remove(i);
      const { solid, water, lava } = buildChunk(this.world, cx, cz);
      const entry = [];
      if (solid) { const m = new THREE.Mesh(solid, this.matSolid); this.group.add(m); entry.push(m); }
      if (lava) { const m = new THREE.Mesh(lava, this.matLava); this.group.add(m); entry.push(m); }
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
  dispose() { for (const i of [...this.meshes.keys()]) this.remove(i); this.scene.remove(this.group); if (this.rocketGroup) this.scene.remove(this.rocketGroup); this.world.rocketSet = null; }
}
