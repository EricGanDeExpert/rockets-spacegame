import * as THREE from 'three';
import { BLOCKS } from './blocks.js';

// ---------- 生物种类 ----------
export const SPECIES = {
  cow: { name: '牛', hp: 10, speed: 1.8, peaceful: true, size: [0.9, 1.4, 1.3], body: '#6b4a2b', head: '#ece4d4', leg: '#4a321d', feat: ['horns', 'tail', 'patches'], drops: [['leather', 1, 3], ['raw_beef', 1, 2]] },
  pig: { name: '猪', hp: 8, speed: 2.0, peaceful: true, size: [0.8, 0.95, 1.1], body: '#f0a2a2', head: '#f4b2b2', leg: '#e08e8e', feat: ['snout', 'tail', 'ears'], drops: [['raw_pork', 1, 3]] },
  sheep: { name: '羊', hp: 8, speed: 1.7, peaceful: true, size: [0.95, 1.15, 1.15], body: '#eeeeee', head: '#3a3028', leg: '#3a3028', feat: ['wool', 'ears'], drops: [['raw_mutton', 1, 2], ['leather', 0, 1]] },
  chicken: { name: '鸡', hp: 4, speed: 2.6, peaceful: true, size: [0.42, 0.62, 0.55], body: '#f6f6f0', head: '#f6f6f0', leg: '#e0a020', feat: ['beak', 'comb', 'tail'], drops: [['raw_chicken', 1, 1]] },
  moon_bug: { name: '月虫', hp: 10, speed: 3.4, dmg: 2, sight: 16, size: [1.0, 0.7, 1.0], body: '#b9bccc', head: '#767a92', leg: '#565a70', eye: '#ff3030', feat: ['spikes'], drops: [['alien_shell', 1, 2]] },
  lunar_crab: { name: '月蟹', hp: 12, speed: 2.8, dmg: 3, sight: 14, size: [1.4, 0.55, 1.1], body: '#8f93a8', head: '#5e6278', leg: '#44485c', eye: '#ffb030', feat: ['claws'], drops: [['alien_shell', 1, 3]] },
  mars_crawler: { name: '火星爬虫', hp: 14, speed: 3.6, dmg: 3, sight: 16, size: [1.1, 0.8, 1.1], body: '#a9482c', head: '#6e2a18', leg: '#4a1c10', eye: '#ffe030', feat: ['spikes'], drops: [['alien_shell', 1, 3]] },
  rust_hound: { name: '锈红猎犬', hp: 12, speed: 4.4, dmg: 3, sight: 20, size: [0.7, 0.85, 1.4], body: '#8a3a22', head: '#5a2414', leg: '#3a180c', eye: '#fff060', feat: ['ears', 'tail'], drops: [['alien_shell', 1, 2]] },
  venus_imp: { name: '金星火魔', hp: 16, speed: 3.8, dmg: 4, sight: 18, size: [0.8, 1.5, 0.8], body: '#d98a1e', head: '#a85a10', leg: '#7a3c08', eye: '#fff', feat: ['horns'], drops: [['alien_shell', 2, 3]] },
  lava_slug: { name: '熔岩蛞蝓', hp: 20, speed: 2.2, dmg: 4, sight: 14, size: [1.0, 0.5, 1.7], body: '#e05a1a', head: '#ffb03a', leg: '#a03a0a', eye: '#300', feat: ['spikes'], drops: [['alien_shell', 2, 3]] },
  guardian: { name: '星渊守卫', hp: 26, speed: 3.2, dmg: 5, sight: 20, size: [1.2, 1.8, 1.2], body: '#4a5aa0', head: '#2a3570', leg: '#1d2550', eye: '#77aaff', feat: ['horns'], drops: [['alien_shell', 2, 4]] },
  ring_golem: { name: '环岩傀儡', hp: 34, speed: 2.4, dmg: 6, sight: 16, size: [1.5, 2.0, 1.2], body: '#c9ae6a', head: '#8a7440', leg: '#6a5830', eye: '#ffe08a', feat: ['spikes'], drops: [['alien_shell', 2, 4]] },
  frost_wisp: { name: '霜灵', hp: 14, speed: 4.6, dmg: 3, sight: 22, size: [0.7, 1.0, 0.7], body: '#bff3f7', head: '#8fe3ea', leg: '#6fcad2', eye: '#0a3a5a', feat: ['horns', 'tail'], drops: [['alien_shell', 1, 2]] },
  deep_lurker: { name: '深海潜伏者', hp: 30, speed: 3.0, dmg: 5, sight: 18, size: [1.1, 0.9, 2.0], body: '#2a3a8a', head: '#1a2460', leg: '#121a48', eye: '#66ffcc', feat: ['spikes', 'tail'], drops: [['alien_shell', 2, 4]] },
};
export const PLANET_SPECIES = { earth: ['cow', 'pig', 'sheep', 'chicken'], moon: ['moon_bug', 'lunar_crab'], mars: ['mars_crawler', 'rust_hound'], venus: ['venus_imp', 'lava_slug'], jupiter: ['guardian'], saturn: ['ring_golem', 'guardian'], uranus: ['frost_wisp', 'guardian'], neptune: ['deep_lurker', 'guardian'] };

function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
  m.position.set(x, y, z); return m;
}

class Mob {
  constructor(kind, x, y, z) {
    this.kind = kind; this.sp = SPECIES[kind]; this.hp = this.sp.hp;
    this.pos = new THREE.Vector3(x, y, z); this.vel = new THREE.Vector3();
    this.yaw = Math.random() * 6.283; this.wander = 0; this.hurt = 0; this.atk = 0; this.phase = Math.random() * 6; this.onGround = false;
    const sc = 0.82 + Math.random() * 0.4;                                  // 每只大小不一样
    const [w, h, d] = this.sp.size.map((v) => v * sc); this.w = w; this.h = h; this.d = d; this.sc = sc;
    const jit = (hex, a = 0.14) => { const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h + (Math.random() - 0.5) * a * 0.5, Math.min(1, hsl.s * (0.85 + Math.random() * 0.3)), Math.max(0.05, Math.min(0.95, hsl.l * (0.8 + Math.random() * 0.4)))); return '#' + c.getHexString(); };
    let bodyC = this.sp.body, headC = this.sp.head; const sp0 = this.sp, F = new Set(sp0.feat || []);
    if (F.has('wool')) { bodyC = ['#eeeeee', '#d8c8a8', '#6b5a48', '#2e2a28', '#f2d9d0'][Math.floor(Math.random() * 5)]; } else { bodyC = jit(bodyC); }
    if (!F.has('wool')) headC = jit(headC, 0.08);
    const legC = jit(this.sp.leg, 0.1);
    this.root = new THREE.Group();
    const legH = h * 0.35, bodyH = h * 0.5;
    this.mats = [];
    const body = box(w, bodyH, d, bodyC, 0, legH + bodyH / 2, 0);
    const hs = F.has('beak') ? w * 0.7 : w * 0.62;
    const head = box(hs, hs, hs, headC, 0, legH + bodyH * 0.9, d * 0.55);
    this.root.add(body, head);
    const hy = legH + bodyH * 0.9, hz = d * 0.55;
    if (F.has('horns')) this.root.add(box(w * 0.1, w * 0.3, w * 0.1, '#e8e0c8', -hs * 0.4, hy + hs * 0.65, hz), box(w * 0.1, w * 0.3, w * 0.1, '#e8e0c8', hs * 0.4, hy + hs * 0.65, hz));
    if (F.has('ears')) this.root.add(box(w * 0.14, w * 0.22, w * 0.06, headC, -hs * 0.55, hy + hs * 0.5, hz - hs * 0.1), box(w * 0.14, w * 0.22, w * 0.06, headC, hs * 0.55, hy + hs * 0.5, hz - hs * 0.1));
    if (F.has('snout')) this.root.add(box(hs * 0.55, hs * 0.4, hs * 0.3, '#f7c0c0', 0, hy - hs * 0.15, hz + hs * 0.55));
    if (F.has('beak')) this.root.add(box(hs * 0.3, hs * 0.2, hs * 0.35, '#f0b020', 0, hy - hs * 0.05, hz + hs * 0.6));
    if (F.has('comb')) this.root.add(box(hs * 0.14, hs * 0.3, hs * 0.5, '#d02020', 0, hy + hs * 0.6, hz));
    if (F.has('tail')) this.tail = box(w * 0.12, w * 0.12, d * 0.4, F.has('beak') ? '#f6f6f0' : bodyC, 0, legH + bodyH * 0.85, -d * 0.55), this.root.add(this.tail);
    if (F.has('wool')) this.root.add(box(w * 1.12, bodyH * 1.12, d * 1.08, bodyC, 0, legH + bodyH / 2, 0), box(w * 0.7, w * 0.35, w * 0.7, bodyC, 0, hy + hs * 0.45, hz - hs * 0.2));
    if (F.has('patches')) for (let k = 0; k < 4; k++) this.root.add(box(w * (0.25 + Math.random() * 0.25), bodyH * 0.45, d * (0.2 + Math.random() * 0.25), Math.random() < 0.5 ? '#f2f0e8' : '#2a1c10', (Math.random() - 0.5) * w * 0.7, legH + bodyH * (0.5 + Math.random() * 0.3), (Math.random() - 0.5) * d * 0.7).translateX(w * 0.51 * (Math.random() < 0.5 ? 1 : -1)));
    if (F.has('claws')) this.root.add(box(w * 0.2, w * 0.2, d * 0.5, legC, -w * 0.55, legH + bodyH * 0.5, d * 0.7), box(w * 0.2, w * 0.2, d * 0.5, legC, w * 0.55, legH + bodyH * 0.5, d * 0.7));
    if (F.has('spikes')) for (let k = 0; k < 5; k++) this.root.add(box(w * 0.12, bodyH * 0.55, w * 0.12, legC, (k % 2 ? 1 : -1) * w * 0.2, legH + bodyH + bodyH * 0.2, (k - 2) * d * 0.2));
    if (this.sp.eye) { this.root.add(box(0.12, 0.12, 0.05, this.sp.eye, -w * 0.15, legH + bodyH * 0.95, d * 0.55 + w * 0.32), box(0.12, 0.12, 0.05, this.sp.eye, w * 0.15, legH + bodyH * 0.95, d * 0.55 + w * 0.32)); }
    this.legs = [];
    for (const [lx, lz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const lg = new THREE.Group(); lg.position.set(lx * w * 0.34, legH, lz * d * 0.34);
      const m = box(w * 0.22, legH, w * 0.22, legC, 0, -legH / 2, 0); lg.add(m); this.root.add(lg); this.legs.push(lg);
    }
    this.root.traverse((o) => { if (o.material) this.mats.push(o.material); });
    this.base = this.mats.map((m) => m.color.clone());
  }
}

export class MobManager {
  constructor(game) { this.game = game; this.list = []; this.timer = 0; }
  clear() { for (const m of this.list) this.game.scene.remove(m.root); this.list = []; }
  collides(w, x, y, z, mw, mh) {
    const r = mw / 2;
    for (let xx = Math.floor(x - r); xx <= Math.floor(x + r); xx++) for (let zz = Math.floor(z - r); zz <= Math.floor(z + r); zz++) for (let yy = Math.floor(y); yy <= Math.floor(y + mh - 0.01); yy++) if (BLOCKS[w.get(xx, yy, zz)].solid) return true;
    return false;
  }
  target() { return this.game.planetId === 'earth' ? 8 : 6; }
  spawnOne(near = 24, far = 60) {
    const g = this.game, w = g.world; const list = PLANET_SPECIES[g.planetId]; if (!list) return; const kind = list[Math.floor(Math.random() * list.length)];
    const p = g.player.pos;
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * 6.283, d = near + Math.random() * (far - near);
      const x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d);
      if (x < 4 || z < 4 || x >= w.sizeX - 4 || z >= w.sizeZ - 4) continue;
      const y = w.surfaceY(x, z) + 1;
      if (BLOCKS[w.get(x, y - 1, z)].liquid || BLOCKS[w.get(x, y, z)].solid) continue;
      if (w.pad && Math.abs(x - w.pad.x) < 6 && Math.abs(z - w.pad.z) < 6) continue;
      const m = new Mob(kind, x + 0.5, y + 0.1, z + 0.5); g.scene.add(m.root); this.list.push(m); return;
    }
  }
  populate() { this.clear(); const n = this.target(); for (let i = 0; i < n; i++) this.spawnOne(14, 55); }

  update(dt) {
    const g = this.game, w = g.world, p = g.player;
    this.timer += dt;
    if (this.timer > 8 && this.list.length < this.target()) { this.timer = 0; this.spawnOne(26, 60); }
    const grav = 24 * g.planet.gravity;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i], sp = m.sp;
      // 太远的移除,保持附近有东西
      if (Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z) > 90) { g.scene.remove(m.root); this.list.splice(i, 1); continue; }
      m.hurt = Math.max(0, m.hurt - dt); m.atk = Math.max(0, m.atk - dt); m.kb = Math.max(0, (m.kb || 0) - dt); m.flee = Math.max(0, (m.flee || 0) - dt);
      const dx = p.pos.x - m.pos.x, dz = p.pos.z - m.pos.z, dist = Math.hypot(dx, dz);
      let mx = 0, mz = 0, speed = 0;
      if (m.flee > 0 && m.fleeFrom) { m.yaw = Math.atan2(m.pos.x - m.fleeFrom.x, m.pos.z - m.fleeFrom.z); speed = sp.speed * 2.4; }
      else if (!sp.peaceful && dist < sp.sight && Math.abs(p.pos.y - m.pos.y) < 6 && g.mode === 'play') {
        m.yaw = Math.atan2(dx, dz); speed = sp.speed;
        if (dist < 1.3 && m.atk <= 0 && Math.abs(p.pos.y - m.pos.y) < 2) { m.atk = 1.0; g.damagePlayer(sp.dmg, sp.name); }
        if (dist < 1.1) speed = 0;
      } else {
        m.wander -= dt;
        if (m.wander <= 0) { m.wander = 2 + Math.random() * 4; m.moving = Math.random() < 0.6; m.yaw += (Math.random() - 0.5) * 2.5; }
        speed = m.moving ? sp.speed * 0.45 : 0;
      }
      mx = Math.sin(m.yaw) * speed; mz = Math.cos(m.yaw) * speed;
      if (m.kb > 0) { const fr = Math.exp(-3 * dt); m.vel.x *= fr; m.vel.z *= fr; }        // 被打飞时不立刻刹车,会真的被击退
      else { m.vel.x += (mx - m.vel.x) * Math.min(1, 8 * dt); m.vel.z += (mz - m.vel.z) * Math.min(1, 8 * dt); }
      m.vel.y = Math.max(-40, m.vel.y - grav * dt);
      // 移动 + 碰撞 (遇到方块就跳)
      const nx = m.pos.x + m.vel.x * dt, nz = m.pos.z + m.vel.z * dt;
      let blocked = false;
      if (!this.collides(w, nx, m.pos.y, m.pos.z, m.w, m.h)) m.pos.x = nx; else { m.vel.x = 0; blocked = true; }
      if (!this.collides(w, m.pos.x, m.pos.y, nz, m.w, m.h)) m.pos.z = nz; else { m.vel.z = 0; blocked = true; }
      const ny = m.pos.y + m.vel.y * dt; m.onGround = false;
      if (!this.collides(w, m.pos.x, ny, m.pos.z, m.w, m.h)) m.pos.y = ny; else { if (m.vel.y < 0) { m.onGround = true; m.pos.y = Math.floor(ny) + 1.0001; } m.vel.y = 0; }
      if (blocked && m.onGround) m.vel.y = Math.sqrt(2 * grav * 1.3);
      if (m.pos.y < -10) { g.scene.remove(m.root); this.list.splice(i, 1); continue; }
      // 外观
      m.phase += Math.hypot(m.vel.x, m.vel.z) * dt * 3;
      m.legs.forEach((lg, k) => { lg.rotation.x = Math.sin(m.phase + (k % 2 ? Math.PI : 0)) * 0.7 * Math.min(1, Math.hypot(m.vel.x, m.vel.z)); });
      m.root.position.copy(m.pos); m.root.rotation.y = m.yaw; m.root.rotation.x = m.hurt > 0 ? -0.35 * (m.hurt / 0.3) : 0;
      if (m.tail) m.tail.rotation.x = Math.sin(performance.now() / 160 + m.phase) * 0.5;
      m.root.scale.setScalar(1);
      m.mats.forEach((mt, k) => { if (m.hurt > 0) mt.color.setRGB(1, 0.25, 0.25); else mt.color.copy(m.base[k]); });
    }
  }

  // 射线命中 (从玩家眼睛朝视线方向), 返回 {mob, dist}
  pick(origin, dir, reach) {
    let best = null;
    for (const m of this.list) {
      const hw = m.w / 2, min = [m.pos.x - hw, m.pos.y, m.pos.z - hw], max = [m.pos.x + hw, m.pos.y + m.h, m.pos.z + hw];
      let t0 = 0, t1 = reach, ok = true; const o = [origin.x, origin.y, origin.z], d = [dir.x, dir.y, dir.z];
      for (let a = 0; a < 3 && ok; a++) {
        if (Math.abs(d[a]) < 1e-6) { if (o[a] < min[a] || o[a] > max[a]) ok = false; }
        else { let ta = (min[a] - o[a]) / d[a], tb = (max[a] - o[a]) / d[a]; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) ok = false; }
      }
      if (ok && (!best || t0 < best.dist)) best = { mob: m, dist: t0 };
    }
    return best;
  }
  hit(m, dmg, fromPos) {
    m.hp -= dmg; m.hurt = 0.3;
    const kx = m.pos.x - fromPos.x, kz = m.pos.z - fromPos.z, l = Math.hypot(kx, kz) || 1;
    m.vel.x = (kx / l) * 9; m.vel.z = (kz / l) * 9; m.vel.y = 6; m.kb = 0.4;          // 明显的击退
    if (m.sp.peaceful) { m.flee = 3.5; m.fleeFrom = { x: fromPos.x, z: fromPos.z }; }   // 动物挨打会逃跑
    if (!m.sp.peaceful) m.atk = Math.max(m.atk, 0.4);
    if (m.hp <= 0) {
      this.game.scene.remove(m.root); this.list.splice(this.list.indexOf(m), 1);
      for (const [item, a, b] of m.sp.drops) { const n = a + Math.floor(Math.random() * (b - a + 1)); this.game.inv.add(item, n); this.game.toast(`+${n} ${this.game.itemName(item)}`); }
      return true;
    }
    return false;
  }
}
