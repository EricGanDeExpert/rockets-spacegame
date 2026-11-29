// 掉落物: 按 G 丢一个 (Shift+G 丢整组), 背包里把拿着的东西点到面板外面也能丢。
// 走近就能捡起来。联机时所有人都看得见、都能捡 —— 队友之间就是这样互相给东西。
import * as THREE from 'three';
import { BLOCKS } from './blocks.js';
import { ITEMS, itemIcon } from './items.js';

export class Drops {
  constructor(game) { this.g = game; this.list = []; this.n = 0; this.tex = new Map(); }
  icon(key) {
    if (this.tex.has(key)) return this.tex.get(key);
    const t = new THREE.TextureLoader().load(itemIcon(key)); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    this.tex.set(key, t); return t;
  }
  // fromNet: 别人丢的 (带 id)
  spawn({ item, count = 1, dur, x, y, z, vx = 0, vy = 0, vz = 0, id, planet }, fromNet = false) {
    const g = this.g; if (!ITEMS[item]) return null;
    id = id || `${g.net ? g.net.id : 'L'}-${++this.n}`;
    if (this.list.some((d) => d.id === id)) return null;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.icon(item), transparent: true, alphaTest: 0.1 }));
    sp.scale.setScalar(count > 8 ? 0.55 : 0.42); g.scene.add(sp);
    const d = { id, item, count, dur, planet: planet || g.planetId, pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(vx, vy, vz), age: fromNet ? 0.6 : 0, life: 0, sp, t: Math.random() * 6 };
    d.sp.visible = d.planet === g.planetId; this.list.push(d);
    if (!fromNet && g.net) g.net.send({ type: 'drop', id, planet: d.planet, item, count, dur, x, y, z, vx, vy, vz });
    return d;
  }
  remove(id, fromNet = false) {
    const i = this.list.findIndex((d) => d.id === id); if (i < 0) return;
    this.g.scene.remove(this.list[i].sp); this.list[i].sp.material.dispose(); this.list.splice(i, 1);
    if (!fromNet && this.g.net) this.g.net.send({ type: 'pick', id });
  }
  clearPlanetView() { for (const d of this.list) d.sp.visible = d.planet === this.g.planetId; }
  solid(w, x, y, z) { return BLOCKS[w.get(Math.floor(x), Math.floor(y), Math.floor(z))].solid; }
  update(dt) {
    const g = this.g, w = g.world, p = g.player.pos;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i]; d.sp.visible = d.planet === g.planetId; if (!d.sp.visible) continue;
      d.age += dt; d.life += dt; d.t += dt;
      if (d.life > 300) { this.remove(d.id, true); continue; }
      const gr = 22 * (g.planet.gravity || 1);
      d.vel.y = Math.max(-30, d.vel.y - gr * dt);
      const nx = d.pos.x + d.vel.x * dt, nz = d.pos.z + d.vel.z * dt, ny = d.pos.y + d.vel.y * dt;
      if (!this.solid(w, nx, d.pos.y, d.pos.z)) d.pos.x = nx; else d.vel.x = 0;
      if (!this.solid(w, d.pos.x, d.pos.y, nz)) d.pos.z = nz; else d.vel.z = 0;
      if (this.solid(w, d.pos.x, ny - 0.18, d.pos.z)) { if (d.vel.y < 0) { d.pos.y = Math.floor(ny - 0.18) + 1.18; d.vel.y = 0; const f = Math.exp(-8 * dt); d.vel.x *= f; d.vel.z *= f; } else d.vel.y = 0; } else d.pos.y = ny;
      if (d.pos.y < -10) { this.remove(d.id, true); continue; }
      d.sp.position.set(d.pos.x, d.pos.y + 0.12 + Math.sin(d.t * 2.4) * 0.05, d.pos.z);
      // 捡起
      if (g.mode === 'play' && d.age > 1.1) {
        const dx = p.x - d.pos.x, dy = p.y + 0.9 - d.pos.y, dz = p.z - d.pos.z;
        if (dx * dx + dy * dy + dz * dz < 2.2) {
          const left = g.inv.add(d.item, d.count, d.dur);
          if (left < d.count) { g.toast(`+${d.count - left} ${g.itemName(d.item)}`); g.renderHotbar(); }
          if (left <= 0) this.remove(d.id); else d.count = left;
        }
      }
    }
  }
}
