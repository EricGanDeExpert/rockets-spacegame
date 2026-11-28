import * as THREE from 'three';
import { BLOCKS } from './blocks.js';

// ---------- 生物种类 ----------
export const SPECIES = {
  cow: { name: '牛', hp: 10, speed: 1.8, peaceful: true, size: [0.9, 1.4, 1.3], body: '#6b4a2b', head: '#ece4d4', leg: '#4a321d', drops: [['leather', 1, 3], ['raw_beef', 1, 2]] },
  moon_bug: { name: '月虫', hp: 10, speed: 3.4, dmg: 2, sight: 16, size: [1.0, 0.7, 1.0], body: '#b9bccc', head: '#767a92', leg: '#565a70', eye: '#ff3030', drops: [['alien_shell', 1, 2]] },
  mars_crawler: { name: '火星爬虫', hp: 14, speed: 3.6, dmg: 3, sight: 16, size: [1.1, 0.8, 1.1], body: '#a9482c', head: '#6e2a18', leg: '#4a1c10', eye: '#ffe030', drops: [['alien_shell', 1, 3]] },
  venus_imp: { name: '金星火魔', hp: 16, speed: 3.8, dmg: 4, sight: 18, size: [0.8, 1.5, 0.8], body: '#d98a1e', head: '#a85a10', leg: '#7a3c08', eye: '#fff', drops: [['alien_shell', 2, 3]] },
  guardian: { name: '星渊守卫', hp: 26, speed: 3.2, dmg: 5, sight: 20, size: [1.2, 1.8, 1.2], body: '#4a5aa0', head: '#2a3570', leg: '#1d2550', eye: '#7af', drops: [['alien_shell', 2, 4]] },
};
export const PLANET_SPECIES = { earth: 'cow', moon: 'moon_bug', mars: 'mars_crawler', venus: 'venus_imp', jupiter: 'guardian', saturn: 'guardian', uranus: 'guardian', neptune: 'guardian' };

function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
  m.position.set(x, y, z); return m;
}

class Mob {
  constructor(kind, x, y, z) {
    this.kind = kind; this.sp = SPECIES[kind]; this.hp = this.sp.hp;
    this.pos = new THREE.Vector3(x, y, z); this.vel = new THREE.Vector3();
    this.yaw = Math.random() * 6.283; this.wander = 0; this.hurt = 0; this.atk = 0; this.phase = Math.random() * 6; this.onGround = false;
    const [w, h, d] = this.sp.size; this.w = w; this.h = h; this.d = d;
    this.root = new THREE.Group();
    const legH = h * 0.35, bodyH = h * 0.5;
    this.mats = [];
    const body = box(w, bodyH, d, this.sp.body, 0, legH + bodyH / 2, 0);
    const head = box(w * 0.62, w * 0.62, w * 0.62, this.sp.head, 0, legH + bodyH * 0.9, d * 0.55);
    this.root.add(body, head);
    if (this.sp.eye) { this.root.add(box(0.12, 0.12, 0.05, this.sp.eye, -w * 0.15, legH + bodyH * 0.95, d * 0.55 + w * 0.32), box(0.12, 0.12, 0.05, this.sp.eye, w * 0.15, legH + bodyH * 0.95, d * 0.55 + w * 0.32)); }
    this.legs = [];
    for (const [lx, lz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const lg = new THREE.Group(); lg.position.set(lx * w * 0.34, legH, lz * d * 0.34);
      const m = box(w * 0.22, legH, w * 0.22, this.sp.leg, 0, -legH / 2, 0); lg.add(m); this.root.add(lg); this.legs.push(lg);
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
    const g = this.game, w = g.world, kind = PLANET_SPECIES[g.planetId]; if (!kind) return;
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
      m.hurt = Math.max(0, m.hurt - dt); m.atk = Math.max(0, m.atk - dt);
      const dx = p.pos.x - m.pos.x, dz = p.pos.z - m.pos.z, dist = Math.hypot(dx, dz);
      let mx = 0, mz = 0, speed = 0;
      if (!sp.peaceful && dist < sp.sight && Math.abs(p.pos.y - m.pos.y) < 6 && g.mode === 'play') {
        m.yaw = Math.atan2(dx, dz); speed = sp.speed;
        if (dist < 1.3 && m.atk <= 0 && Math.abs(p.pos.y - m.pos.y) < 2) { m.atk = 1.0; g.damagePlayer(sp.dmg, sp.name); }
        if (dist < 1.1) speed = 0;
      } else {
        m.wander -= dt;
        if (m.wander <= 0) { m.wander = 2 + Math.random() * 4; m.moving = Math.random() < 0.6; m.yaw += (Math.random() - 0.5) * 2.5; }
        speed = m.moving ? sp.speed * 0.45 : 0;
      }
      mx = Math.sin(m.yaw) * speed; mz = Math.cos(m.yaw) * speed;
      m.vel.x += (mx - m.vel.x) * Math.min(1, 8 * dt); m.vel.z += (mz - m.vel.z) * Math.min(1, 8 * dt);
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
      m.root.position.copy(m.pos); m.root.rotation.y = m.yaw;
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
    m.vel.x += (kx / l) * 6; m.vel.z += (kz / l) * 6; m.vel.y = 5;
    if (!m.sp.peaceful) m.atk = Math.max(m.atk, 0.4);
    if (m.hp <= 0) {
      this.game.scene.remove(m.root); this.list.splice(this.list.indexOf(m), 1);
      for (const [item, a, b] of m.sp.drops) { const n = a + Math.floor(Math.random() * (b - a + 1)); this.game.inv.add(item, n); this.game.toast(`+${n} ${this.game.itemName(item)}`); }
      return true;
    }
    return false;
  }
}
