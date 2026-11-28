import * as THREE from 'three';
import { buildRocketMesh, setFlames } from './rocket.js';
import { R } from './zh.js';
import { BLOCKS } from './blocks.js';

const $ = (id) => document.getElementById(id);

// 升空与降落的过场 (在星球场景里进行)
export class Cinematic {
  constructor(game) { this.game = game; this.group = null; this.kind = null; }
  start(kind, rel, pad) {
    this.stop();
    this.kind = kind; this.t = 0; this.pad = pad; this.vy = 0; this.shown = -1;
    this.group = buildRocketMesh(rel);
    this.game.scene.add(this.group);
    const ck = rel.find((r) => BLOCKS[r.id].key === 'cockpit') || rel.reduce((a, b) => (b.dy > a.dy ? b : a));
    this.cockpit = { x: ck.dx + 0.5, y: ck.dy + 0.55, z: ck.dz + 0.5 };
    this.engines = rel.filter((r) => BLOCKS[r.id].key === 'engine');
    this.yaw = this.game.player ? this.game.player.yaw : 0;
    this.makeSmoke();
    this.view = 0;                      // 0 = 驾驶舱第一人称, 1 = 第三人称 (F5 / Tab 切换)
    this.game.setCockpit(true);
    this.alt = kind === 'ascent' ? 0 : 130;
    this.group.position.set(pad.x, pad.y + this.alt, pad.z);
  }
  stop() {
    if (this.group) { this.game.scene.remove(this.group); this.group = null; }
    this.clearSmoke();
    if (this.kind) { this.game.camera.fov = 75; this.game.camera.rotation.z = 0; this.game.camera.updateProjectionMatrix(); this.game.setCockpit(false); }
    this.kind = null; this.big('');
  }

  toggleView() {
    this.view = 1 - this.view;
    const g = this.game; g.setCockpit(this.view === 0);
    g.camera.fov = 75; g.camera.rotation.z = 0; g.camera.updateProjectionMatrix();
    g.toast(this.view === 0 ? '视角: 驾驶舱 (第一人称)' : '视角: 第三人称', 1500);
  }

  // ---- 烟雾 / 尾焰粒子 (精灵池) ----
  makeSmoke() {
    this.clearSmoke();
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    this.smokeTex = new THREE.CanvasTexture(c);
    this.pool = []; this.emit = 0;
    for (let i = 0; i < 110; i++) {
      const m = new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false, opacity: 0, fog: false });
      const sp = new THREE.Sprite(m); sp.visible = false; sp.userData = { life: 0 };
      this.game.scene.add(sp); this.pool.push(sp);
    }
  }
  clearSmoke() {
    if (!this.pool) return;
    for (const sp of this.pool) { this.game.scene.remove(sp); sp.material.dispose(); }
    this.pool = null;
  }
  spawn(x, y, z, vx, vy, vz, life, size, col, op = 0.85) {
    const sp = this.pool.find((q) => q.userData.life <= 0); if (!sp) return;
    Object.assign(sp.userData, { life, max: life, vx, vy, vz, size, op });
    sp.position.set(x, y, z); sp.material.color.setRGB(col[0], col[1], col[2]); sp.visible = true; sp.scale.setScalar(size);
  }
  updateSmoke(dt, power) {
    if (!this.pool) return;
    const pad = this.pad, gy = pad.y + 0.6;
    // 起飞前后: 发射台周围翻滚的烟团 + 火光
    if (power > 0.15 && this.alt < 40) {
      this.emit += dt * 38 * power;
      while (this.emit > 1) {
        this.emit--; const a = Math.random() * 6.283, sp = 2.5 + Math.random() * 4;
        this.spawn(pad.x + 0.5 + Math.cos(a) * 1.2, gy, pad.z + 0.5 + Math.sin(a) * 1.2, Math.cos(a) * sp, 0.8 + Math.random() * 1.6, Math.sin(a) * sp, 3 + Math.random() * 2.5, 3 + Math.random() * 2, [0.92, 0.92, 0.95], 0.8);
        if (Math.random() < 0.5) this.spawn(pad.x + 0.5 + (Math.random() - 0.5), gy + 0.4, pad.z + 0.5 + (Math.random() - 0.5), 0, 0.5, 0, 0.5, 2.6, [1, 0.62, 0.2], 0.9);
      }
    }
    // 升空中: 引擎下方拖出的尾焰烟迹
    if (this.kind === 'ascent' && power > 0.5) {
      this.trail = (this.trail || 0) + dt * 40;
      while (this.trail > 1) {
        this.trail--; const e = this.engines[Math.floor(Math.random() * this.engines.length)] || { dx: 0, dz: 0 };
        this.spawn(pad.x + e.dx + 0.5, pad.y + this.alt - 0.3, pad.z + e.dz + 0.5, (Math.random() - 0.5) * 1.5, -2, (Math.random() - 0.5) * 1.5, 1.4, 2.2, [1, 0.7 + Math.random() * 0.2, 0.3], 0.85);
      }
    }
    for (const sp of this.pool) {
      const u = sp.userData; if (u.life <= 0) { sp.visible = false; continue; }
      u.life -= dt; sp.position.x += u.vx * dt; sp.position.y += u.vy * dt; sp.position.z += u.vz * dt;
      u.vx *= 1 - 1.2 * dt; u.vz *= 1 - 1.2 * dt;
      const f = Math.max(0, u.life / u.max);
      sp.material.opacity = u.op * f; sp.scale.setScalar(u.size * (1.6 - 0.6 * f));
      if (u.life <= 0) sp.visible = false;
    }
  }
  big(text) { const e = $('big-msg'); e.textContent = text; e.style.opacity = text ? 1 : 0; }

  update(dt) {
    const g = this.game, pad = this.pad;
    this.t += dt;
    let power = 0, shake = 0;
    if (this.kind === 'ascent') {
      if (this.t < 3.6) {
        const i = Math.min(3, Math.floor(this.t / 0.9));
        if (i !== this.shown) { this.shown = i; this.big(R.countdown[i]); }
        power = Math.max(0, (this.t - 2.4) / 1.2) * 0.6; shake = (this.t > 1.5 ? 0.05 : 0.015);
      } else {
        this.big('');
        this.vy += (3 + (this.t - 3.6) * 2.6) * dt;
        this.alt += this.vy * dt; power = 1;
      }
    } else {
      this.vy = -Math.max(2.4, this.alt * 0.5);
      this.alt += this.vy * dt; power = this.alt > 4 ? 0.9 : 0.4;
      if (this.alt <= 0) this.alt = 0;
    }
    this.power = power;
    this.group.position.set(pad.x + (Math.random() - 0.5) * shake, pad.y + this.alt, pad.z + (Math.random() - 0.5) * shake);
    setFlames(this.group, power, this.t);
    // 天空渐变: 高度越高越黑
    const f = Math.min(1, Math.max(0, this.alt / 110));
    const sky = new THREE.Color(g.planet.sky).lerp(new THREE.Color(0x000000), f);
    g.scene.background = sky; g.scene.fog.color.copy(sky); g.scene.fog.far = g.planet.fogFar * (1 + f * 8); g.scene.fog.near = g.planet.fogNear * (1 + f * 4);
    g.stars.visible = g.planet.atmosphere < 0.5 || f > 0.35;
    if (this.view === 1) {              // 第三人称: 在火箭旁边看着它
      g.camera.position.set(pad.x + 15, pad.y + this.alt + 5, pad.z + 19);
      g.camera.rotation.order = 'YXZ'; g.camera.lookAt(pad.x, pad.y + this.alt + 4, pad.z);
      this.updateSmoke(dt, power);
      if (this.kind === 'ascent' && this.alt > 140) g.enterSpace();
      if (this.kind === 'descent' && this.alt <= 0) g.finishLanding();
      return;
    }
    // ---- 第一人称驾驶舱相机 ----
    const ck = this.cockpit, ph = this.kind === 'ascent' ? Math.max(0, this.t - 3.6) : 0;
    const spd = Math.abs(this.vy), jx = (Math.random() - 0.5) * (shake * 0.7 + (power > 0.8 ? 0.035 : 0)), jy = (Math.random() - 0.5) * (shake * 0.7 + (power > 0.8 ? 0.035 : 0));
    g.camera.position.set(pad.x + ck.x + jx, pad.y + this.alt + ck.y + jy, pad.z + ck.z);
    // 视线: 起飞前略微向下看发射台和烟雾, 升空时慢慢抬头看天空
    let pitch;
    if (this.kind === 'ascent') pitch = this.t < 3.6 ? -0.16 : Math.min(0.5, -0.16 + ph * 0.1);
    else pitch = Math.max(-0.55, -0.15 - Math.min(1, this.alt / 120) * 0.4);
    g.camera.rotation.order = 'YXZ';
    g.camera.rotation.set(pitch + (Math.random() - 0.5) * shake * 0.04, this.yaw, (Math.random() - 0.5) * (shake * 0.05) + Math.sin(this.t * 1.7) * 0.01);
    g.camera.fov = 75 + Math.min(14, spd * 0.35); g.camera.updateProjectionMatrix();
    this.updateSmoke(dt, power);
    // 仪表盘
    const accel = this.kind === 'ascent' && this.t >= 3.6 ? (3 + (this.t - 3.6) * 2.6) / 9.8 + 1 : 1;
    g.setCockpitHud({ alt: this.alt, spd: spd, g: this.kind === 'ascent' ? (this.t < 3.6 ? 1 : accel) : 1, power, t: this.kind === 'ascent' && this.t < 3.6 ? 3.6 - this.t : null, shake: shake + (power > 0.8 ? 0.05 : 0) });
    if (this.kind === 'ascent' && this.alt > 140) g.enterSpace();
    if (this.kind === 'descent' && this.alt <= 0) g.finishLanding();
  }
}
