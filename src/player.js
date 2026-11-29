import * as THREE from 'three';
import { BLOCKS, blockBoxes } from './blocks.js';

const W = 0.6, HEIGHT = 1.8, EYE = 1.62;
const G0 = 24; // 地球重力 (方块/秒²),为手感略大于真实值

export class Player {
  constructor(world, camera) {
    this.world = world; this.camera = camera;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.onGround = false; this.inWater = false; this.inLava = false;
    this.keys = {};
    this.fly = false;
    this.setWorld(world);
  }
  setWorld(world) {
    this.world = world;
    const s = world.spawn;
    this.pos.set(s.x, world.surfaceY(Math.floor(s.x), Math.floor(s.z)) + 1.01, s.z);
    this.vel.set(0, 0, 0);
  }
  get eye() { return new THREE.Vector3(this.pos.x, this.pos.y + EYE, this.pos.z); }

  solidAt(x, y, z) { return BLOCKS[this.world.get(Math.floor(x), Math.floor(y), Math.floor(z))].solid; }
  collides(px, py, pz) {
    const r = W / 2, w = this.world;
    for (let x = Math.floor(px - r); x <= Math.floor(px + r); x++)
      for (let z = Math.floor(pz - r); z <= Math.floor(pz + r); z++)
        for (let y = Math.floor(py) - 1; y <= Math.floor(py + HEIGHT - 0.001); y++) {
          const def = BLOCKS[w.get(x, y, z)];
          if (!def.solid) continue;
          if (!def.shape) { if (y >= Math.floor(py)) return true; continue; }
          // 异形方块 (台阶 / 半砖 / 门 / 栅栏...): 按真实外形碰撞
          for (const b of blockBoxes(def, w.getMeta(x, y, z), w, x, y, z, true)) {
            if (px - r < x + b[3] && px + r > x + b[0] && py < y + b[4] && py + HEIGHT > y + b[1] && pz - r < z + b[5] && pz + r > z + b[2]) return true;
          }
        }
    return false;
  }
  onLadder() {
    const p = this.pos, w = this.world;
    return BLOCKS[w.get(Math.floor(p.x), Math.floor(p.y + 0.3), Math.floor(p.z))].shape === 'ladder' || BLOCKS[w.get(Math.floor(p.x), Math.floor(p.y + 1.2), Math.floor(p.z))].shape === 'ladder';
  }

  update(dt, gravityMul = 1) {
    dt = Math.min(dt, 0.05);
    const k = this.keys;
    const feet = BLOCKS[this.world.get(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.2), Math.floor(this.pos.z))];
    const body = BLOCKS[this.world.get(Math.floor(this.pos.x), Math.floor(this.pos.y + 1.0), Math.floor(this.pos.z))];
    const head = BLOCKS[this.world.get(Math.floor(this.pos.x), Math.floor(this.pos.y + 1.62), Math.floor(this.pos.z))];
    this.headInWater = head.key === 'water';
    this.inWater = feet.key === 'water' || body.key === 'water';
    this.inLava = feet.key === 'lava' || body.key === 'lava';
    this.inSea = feet.key === 'nep_sea' || body.key === 'nep_sea';
    const swim = this.inWater || this.inLava || this.inSea;

    // 水平输入
    let f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0);
    let s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    let mag = 1;
    if (this.axis) { f = -this.axis.y; s = this.axis.x; mag = Math.min(1, Math.hypot(f, s)); }   // 手机摇杆: 推多远走多快
    let speed = k.ControlLeft || k.ControlRight ? 10.0 : 6.8;   // 走得快一些 (原来 4.3 / 6.0)
    if (swim) speed *= 0.55;
    if (this.fly) speed *= 3;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let dx = (-sin * f + cos * s), dz = (-cos * f - sin * s);
    const len = Math.hypot(dx, dz) || 1;
    dx = (dx / len) * speed * mag; dz = (dz / len) * speed * mag;
    // 地面上直接响应,空中保留惯性 (低重力星球会"飘")
    const accel = this.onGround || swim || this.fly ? 18 : 4 + 3 * Math.min(1, gravityMul * 3);
    const t = Math.min(1, accel * dt);
    const moving = f || s;
    this.vel.x += ((moving ? dx : 0) - this.vel.x) * t;
    this.vel.z += ((moving ? dz : 0) - this.vel.z) * t;

    // 垂直
    const g = G0 * gravityMul;
    const ladder = !this.fly && !swim && this.onLadder();
    if (ladder) {                               // 爬梯子: W / 空格 上爬, Shift 抓住不动, 否则慢慢滑下
      this.vel.y = (k.Space || f > 0) ? 4.2 : (k.ShiftLeft ? 0 : -2.2);
      this.vel.x *= 0.6; this.vel.z *= 0.6;
    } else if (this.fly) {
      this.vel.y += (((k.Space ? 1 : 0) - (k.ShiftLeft ? 1 : 0)) * 10 - this.vel.y) * Math.min(1, 10 * dt);
    } else if (swim) {
      this.vel.y -= g * 0.25 * dt;
      this.vel.y *= 1 - Math.min(1, 3 * dt);
      if (k.Space) this.vel.y = Math.min(this.vel.y + 30 * dt, 3.2);
    } else {
      this.vel.y -= g * dt;
      if (k.Space && this.onGround) this.vel.y = Math.sqrt(2 * G0 * 1.25 * Math.max(1, gravityMul)); // 低重力跳得更高; 高重力至少能跳 1.25 格
    }
    this.vel.y = Math.max(this.vel.y, -60);

    this.fallSpeed = this.vel.y;
    this.move(this.vel.x * dt, this.vel.y * dt, this.vel.z * dt);
  }

  // 撞到东西时,如果只是半格高 (半砖 / 台阶) 就自动抬脚走上去
  stepUp(nx, nz) {
    for (let lift = 0.0625; lift <= 0.56; lift += 0.0625) if (!this.collides(nx, this.pos.y + lift, nz)) return lift;
    return 0;
  }
  move(dx, dy, dz) {
    const p = this.pos, was = this.onGround && !this.fly;
    if (!this.collides(p.x + dx, p.y, p.z)) p.x += dx;
    else { const l = was ? this.stepUp(p.x + dx, p.z) : 0; if (l) { p.y += l; p.x += dx; } else this.vel.x = 0; }
    if (!this.collides(p.x, p.y, p.z + dz)) p.z += dz;
    else { const l = was ? this.stepUp(p.x, p.z + dz) : 0; if (l) { p.y += l; p.z += dz; } else this.vel.z = 0; }
    this.onGround = false;
    if (!this.collides(p.x, p.y + dy, p.z)) p.y += dy;
    else {
      if (dy < 0) {                      // 落在方块上: 找到脚下真正的表面 (可能是半格高)
        this.onGround = true; this.landSpeed = this.vel.y;
        let y = p.y + dy; for (let i = 0; i < 17 && this.collides(p.x, y, p.z); i++) y += 0.0625; p.y = y + 0.0001;
      }
      this.vel.y = 0;
    }
    if (p.y < -20) { p.y = 40; this.vel.set(0, 0, 0); }
  }

  applyCamera(third = 0) {
    const e = this.eye;
    this.camera.rotation.order = 'YXZ';
    if (third === 2) { // 正面看自己
      this.camera.rotation.set(-this.pitch, this.yaw + Math.PI, 0);
      const front = new THREE.Vector3(0, 0, -4.2).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
      this.camera.position.copy(e).add(front);
    } else {
      this.camera.rotation.set(this.pitch, this.yaw, 0);
      this.camera.position.copy(e);
      if (third === 1) this.camera.position.add(new THREE.Vector3(0, 0, 4.2).applyEuler(this.camera.rotation));
    }
  }

  // 体素射线 (DDA)。返回 { x,y,z, nx,ny,nz, id } 或 null
  raycast(maxDist = 6) {
    const o = this.eye;
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
    const sx = Math.sign(dir.x), sy = Math.sign(dir.y), sz = Math.sign(dir.z);
    const tdx = sx ? Math.abs(1 / dir.x) : Infinity, tdy = sy ? Math.abs(1 / dir.y) : Infinity, tdz = sz ? Math.abs(1 / dir.z) : Infinity;
    let tx = sx > 0 ? (x + 1 - o.x) * tdx : (o.x - x) * tdx;
    let ty = sy > 0 ? (y + 1 - o.y) * tdy : (o.y - y) * tdy;
    let tz = sz > 0 ? (z + 1 - o.z) * tdz : (o.z - z) * tdz;
    let nx = 0, ny = 0, nz = 0, t = 0;
    while (t <= maxDist) {
      const id = this.world.get(x, y, z);
      if (id && !BLOCKS[id].liquid) return { x, y, z, nx, ny, nz, id, t, px: o.x + dir.x * t, py: o.y + dir.y * t, pz: o.z + dir.z * t };
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; }
      else if (ty < tz) { y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; }
      else { z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }

  intersectsBlock(bx, by, bz) {
    const r = W / 2, p = this.pos;
    return p.x + r > bx && p.x - r < bx + 1 && p.z + r > bz && p.z - r < bz + 1 && p.y + HEIGHT > by && p.y < by + 1;
  }
}
