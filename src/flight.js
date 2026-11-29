import * as THREE from 'three';
import { buildRocketMesh, setFlames, engineWorld } from './rocket.js';
import { R } from './zh.js';
import { sfx } from './audio.js';
import { glowTexture, rand } from './fx.js';
import { BLOCKS } from './blocks.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sstep = (a, b, t) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t); };

const FIRE0 = [2.6, 1.0, 0.28], FIRE1 = [0.7, 0.12, 0.03];
const SMOKE_HOT = [0.95, 0.72, 0.5], SMOKE = [0.78, 0.78, 0.8], SMOKE_DARK = [0.5, 0.5, 0.54];
const T_COUNT = [0.3, 1.3, 2.3, 3.3];   // 倒计时数字出现的时间
const T_IGN = 2.9, T_LIFT = 4.7;        // 点火 / 离开发射台
const ALT_SPACE = 300;                  // 升到这个高度就进入太空

// 升空与降落的过场 (在星球场景里进行)
export class Cinematic {
  constructor(game) { this.game = game; this.group = null; this.kind = null; this._glow = null; }
  start(kind, rel, pad) {
    this.stop();
    const g = this.game;
    this.kind = kind; this.t = 0; this.pad = pad; this.vy = 0; this.shown = -1; this.power = 0; this.acc = { smoke: 0, fire: 0, cloud: 0, trail: 0, steam: 0 };
    this.group = buildRocketMesh(rel);
    g.scene.add(this.group);
    const box = this.group.userData.box;
    this.h = box.max.y - 1; this.cx = pad.x + (box.min.x + box.max.x) / 2; this.cz = pad.z + (box.min.z + box.max.z) / 2;
    const ck = rel.find((r) => BLOCKS[r.id].key === 'cockpit') || rel.reduce((a, b) => (b.dy > a.dy ? b : a));
    this.cockpit = { x: ck.dx + 0.5, y: ck.dy + 0.55, z: ck.dz + 0.5 };
    this.yaw = g.player ? g.player.yaw : 0;
    this.view = 1;                      // 1 = 第三人称电影镜头 (默认), 0 = 驾驶舱第一人称 (F5 / Tab 切换)
    g.setCockpit(false);
    this.alt = kind === 'ascent' ? 0 : 130;
    this.group.position.set(pad.x, pad.y + this.alt, pad.z);
    this.theta = 0.9 + Math.random() * 0.3;
    // 发射台上的火光 (贴地的发光精灵)
    this._glowTex = this._glowTex || glowTexture([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]);
    this._glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._glowTex, color: new THREE.Color(2.0, 0.8, 0.25), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    this._glow.position.set(this.cx, pad.y + 1.4, this.cz); this._glow.scale.setScalar(1); this._glow.material.opacity = 0;
    g.scene.add(this._glow);
    g.camera.fov = 52; g.camera.updateProjectionMatrix();
    this.camPos = new THREE.Vector3(); this.camInit = false;
    this.touched = false; this.fading = false; this.landT = 0; this.ignited = false; this.lifted = false; this.shakeKick = 0;
    $('telemetry').classList.remove('hidden');
    if (kind === 'ascent') sfx.launchStart();
    else { sfx.whoosh(); this.big(''); }
  }
  stop() {
    const g = this.game, kindWas = !!this.kind;
    if (this.group) { g.scene.remove(this.group); this.group = null; }
    if (this._glow) { g.scene.remove(this._glow); this._glow.material.dispose(); this._glow = null; }
    this.kind = null; this.big(''); $('telemetry').classList.add('hidden');
    if (kindWas) g.setCockpit(false);
    g.camera.rotation.z = 0;
    if (g.camera.fov !== 75) { g.camera.fov = 75; g.camera.updateProjectionMatrix(); }
    if (g.post) { g.post.blur = 0; }
    g.sky.setSpace(0);
  }
  toggleView() {
    this.view = 1 - this.view;
    const g = this.game; g.setCockpit(this.view === 0);
    g.camera.fov = 75; g.camera.rotation.z = 0; g.camera.updateProjectionMatrix();
    g.toast(this.view === 0 ? '视角: 驾驶舱 (第一人称)' : '视角: 第三人称', 1500);
  }
  big(text) { const e = $('big-msg'); if (e.textContent !== text) { e.textContent = text; e.classList.remove('pop'); void e.offsetWidth; if (text) e.classList.add('pop'); } e.style.opacity = text ? 1 : 0; }

  // ---------- 粒子 ----------
  groundBlast(dt, strength) {
    const fx = this.game.fx, pad = this.pad;
    this.acc.smoke += dt * 90 * strength;
    while (this.acc.smoke >= 1) {
      this.acc.smoke--;
      const a = Math.random() * 6.283, sp = rand(5, 15) * (0.6 + strength * 0.6), r = rand(0.5, 2.5);
      fx.smoke.emit(this.cx + Math.cos(a) * r, pad.y + 1.3 + rand(0, 0.5), this.cz + Math.sin(a) * r, Math.cos(a) * sp, rand(0.5, 3.2), Math.sin(a) * sp,
        rand(3.5, 6.5), rand(2.5, 4), rand(9, 17), SMOKE_HOT, Math.random() > 0.5 ? SMOKE : SMOKE_DARK, 0.28, 1.1, -0.1);
    }
  }
  steamVents(dt) {
    const fx = this.game.fx, pad = this.pad;
    this.acc.steam += dt * 60;
    while (this.acc.steam >= 1) {
      this.acc.steam--;
      const side = Math.random() < 0.5 ? -1 : 1;
      fx.smoke.emit(this.cx + side * rand(3, 4.5), pad.y + 1.2, this.cz + rand(-0.6, 0.6), side * rand(-1, -4), rand(6, 11), rand(-1, 1), rand(1.4, 2.6), 0.7, 3.5, [1, 1, 1], [0.85, 0.88, 0.95], 0.55, 1.2, 0);
    }
  }
  exhaust(dt, power, vac) {
    const fx = this.game.fx, es = this.group.userData.engines;
    this.acc.fire += dt * 110 * power;
    const down = 14 + power * 16;
    while (this.acc.fire >= 1) {
      this.acc.fire--;
      const e = es[(Math.random() * es.length) | 0], i = es.indexOf(e);
      const p = engineWorld(this.group, i);
      fx.fire.emit(p.x + rand(-0.15, 0.15), p.y, p.z + rand(-0.15, 0.15), rand(-1.4, 1.4), -down * rand(0.6, 1), rand(-1.4, 1.4), rand(0.35, 0.8), rand(1, 1.6), 0.25, FIRE0, FIRE1, 0.85, 0.6, 0);
      if (Math.random() < 0.25) fx.fire.emit(p.x, p.y - 1, p.z, rand(-6, 6), rand(-14, -4), rand(-6, 6), rand(0.3, 0.9), 0.35, 0.05, [3.4, 2.4, 1.2], [0.8, 0.22, 0.04], 1, 0.3, 4);
    }
  }
  trail(dt, power) {
    const fx = this.game.fx, es = this.group.userData.engines;
    this.acc.trail += dt * 80 * power;
    while (this.acc.trail >= 1) {
      this.acc.trail--;
      const i = (Math.random() * es.length) | 0, p = engineWorld(this.group, i);
      fx.smoke.emit(p.x + rand(-0.3, 0.3), p.y - 1.5, p.z + rand(-0.3, 0.3), rand(-1.5, 1.5), rand(-3, 0), rand(-1.5, 1.5), rand(3.5, 6.5), 2.4, rand(10, 16), [0.95, 0.85, 0.75], [0.7, 0.7, 0.74], 0.5, 0.6, 0);
    }
  }
  passingClouds(dt, alt, camPos) {
    if (alt < 18 || alt > 110) return;
    const fx = this.game.fx; this.acc.cloud += dt * 7;
    while (this.acc.cloud >= 1) {
      this.acc.cloud--;
      const a = Math.random() * 6.283, d = rand(18, 55);
      fx.smoke.emit(this.cx + Math.cos(a) * d, this.pad.y + alt + rand(-6, 30), this.cz + Math.sin(a) * d, 0, 0, 0, rand(4, 7), rand(14, 22), rand(26, 40), [1, 1, 1], [0.86, 0.9, 0.98], 0.34, 0, 0);
    }
  }
  touchdownBurst() {
    const fx = this.game.fx, pad = this.pad;
    for (let i = 0; i < 160; i++) {
      const a = Math.random() * 6.283, sp = rand(6, 20);
      fx.smoke.emit(this.cx + Math.cos(a) * rand(0.5, 2.5), pad.y + 1.3, this.cz + Math.sin(a) * rand(0.5, 2.5), Math.cos(a) * sp, rand(0.5, 3), Math.sin(a) * sp, rand(2.5, 5), 3, rand(10, 18), SMOKE_HOT, SMOKE, 0.6, 1.5, -0.1);
    }
    for (let i = 0; i < 60; i++) { const a = Math.random() * 6.283, sp = rand(4, 12); fx.fire.emit(this.cx, pad.y + 1.4, this.cz, Math.cos(a) * sp, rand(2, 8), Math.sin(a) * sp, rand(0.4, 0.9), 0.5, 0.05, [5, 3, 1.2], [1, 0.2, 0.05], 1, 0.5, 14); }
    this.game.post.flash = 0.1; this.shakeKick = 1;
    sfx.touchdown();
  }

  update(dt) {
    const g = this.game, pad = this.pad;
    this.t += dt;
    let power = 0, shake = 0, vac = 0;
    const planet = g.planet;
    if (this.kind === 'ascent') {
      for (let i = 0; i < 4; i++) if (this.t >= T_COUNT[i] && i > this.shown) { this.shown = i; this.big(R.countdown[i]); if (i < 3) sfx.tick(i); }
      if (this.t > T_LIFT - 0.4) this.big('');
      if (this.t >= T_IGN && !this.ignited) { this.ignited = true; sfx.ignition(); g.post.flash = 0.12; }
      if (this.t < T_LIFT) {
        power = this.t < T_IGN ? 0 : 0.28 + 0.5 * sstep(T_IGN, T_LIFT, this.t);
        shake = this.t < T_IGN ? 0.004 : 0.05 + 0.1 * sstep(T_IGN, T_LIFT, this.t);
        if (this.t > 0.7 && this.t < T_LIFT) this.steamVents(dt);
        if (this.t > T_IGN) this.groundBlast(dt, 0.45 + 0.5 * sstep(T_IGN, T_LIFT, this.t));
      } else {
        const tl = this.t - T_LIFT;
        if (!this.lifted) { this.lifted = true; sfx.liftoff(); g.post.flash = 0.08; }
        this.vy += (2.0 + 2.4 * tl) * dt;
        this.alt += this.vy * dt; power = 1;
        shake = 0.1 * (1 - sstep(0, 30, this.alt)) + 0.014;
        if (this.alt < 45) this.groundBlast(dt, 1 - sstep(5, 45, this.alt));
      }
    } else {
      this.vy = -Math.max(2.2, this.alt * 0.42);
      this.alt += this.vy * dt;
      power = this.alt > 6 ? 0.85 : 0.5;
      if (this.alt < 40) { this.groundBlast(dt, (1 - this.alt / 40) * 0.8); shake = 0.05 * (1 - this.alt / 40); }
      if (this.alt <= 0) { this.alt = 0; if (!this.touched) { this.touched = true; this.touchdownBurst(); } }
    }
    this.power = power;
    this.speed = Math.abs(this.vy);
    const f = clamp(this.alt / 230);
    vac = this.kind === 'ascent' ? sstep(40, 260, this.alt) : sstep(120, 40, this.alt) * 0;
    if (planet.atmosphere < 0.5) vac = 1;

    // 火箭姿态: 升空后缓缓转弯 (重力转弯)
    const tilt = this.kind === 'ascent' ? sstep(30, 300, this.alt) * 0.26 : 0;
    const sh = this.shakeKick ? (this.shakeKick *= Math.max(0, 1 - dt * 3)) : 0;
    this.group.position.set(pad.x + (Math.random() - 0.5) * shake, pad.y + this.alt, pad.z + (Math.random() - 0.5) * shake);
    this.group.rotation.z = -tilt;
    setFlames(this.group, power, this.t, vac);
    const hasEngines = this.group.userData.engines.length > 0;
    if (hasEngines) { this.exhaust(dt, power, vac); if (this.kind === 'ascent' && this.alt > 3 && this.alt < 260) this.trail(dt, 1 - sstep(150, 260, this.alt)); }
    // 脚下火光
    const gl = this._glow;
    const near = this.kind === 'ascent' ? 1 - sstep(8, 50, this.alt) : 1 - sstep(4, 40, this.alt);
    gl.material.opacity = clamp(power * near * 0.55 * (0.85 + 0.15 * Math.sin(this.t * 40)));
    gl.scale.setScalar(7 + power * 7);
    // 再入大气的火光 (降落时)
    if (this.kind === 'descent' && planet.atmosphere >= 0.5 && this.alt > 45) {
      const k = sstep(45, 120, this.alt) * 0.9;
      for (let i = 0; i < 4; i++) g.fx.fire.emit(this.cx + rand(-1.4, 1.4), pad.y + this.alt + this.h + 0.5, this.cz + rand(-1.4, 1.4), rand(-3, 3), rand(5, 14), rand(-3, 3), rand(0.35, 0.7), rand(1.4, 2.4) * k, 0.3, [3.2, 1.2, 0.35], [0.5, 0.08, 0.03], 0.8 * k, 0.5, 0);
    }

    // 天空: 越高越黑
    g.sky.setSpace(this.kind === 'descent' ? clamp((this.alt - 25) / 105) : f);
    g.scene.fog.color.copy(g.sky.fogColor);
    g.scene.fog.far = planet.fogFar * (1 + f * 8); g.scene.fog.near = planet.fogNear * (1 + f * 4);

    // ---------- 镜头 ----------
    const cam = g.camera;
    if (this.view === 0) {            // 驾驶舱第一人称
      const ck = this.cockpit, ph = this.kind === 'ascent' ? Math.max(0, this.t - T_LIFT) : 0, spd = Math.abs(this.vy);
      const jx = (Math.random() - 0.5) * (shake * 0.7 + (power > 0.8 ? 0.035 : 0)), jy = (Math.random() - 0.5) * (shake * 0.7 + (power > 0.8 ? 0.035 : 0));
      cam.position.set(pad.x + ck.x + jx, pad.y + this.alt + ck.y + jy, pad.z + ck.z);
      let pitch;
      if (this.kind === 'ascent') pitch = this.t < T_LIFT ? -0.16 : Math.min(0.5, -0.16 + ph * 0.1);
      else pitch = Math.max(-0.55, -0.15 - Math.min(1, this.alt / 120) * 0.4);
      cam.rotation.order = 'YXZ';
      cam.rotation.set(pitch + (Math.random() - 0.5) * shake * 0.04, this.yaw, (Math.random() - 0.5) * (shake * 0.05) + Math.sin(this.t * 1.7) * 0.01);
      cam.fov = 75 + Math.min(14, spd * 0.12); cam.updateProjectionMatrix();
      g.post.blur = 0.03 * sstep(30, 190, this.speed);
      const accel = this.kind === 'ascent' && this.t >= T_LIFT ? (2.0 + 2.4 * (this.t - T_LIFT)) / 9.8 + 1 : 1;
      g.setCockpitHud({ alt: this.alt, spd, g: this.kind === 'ascent' ? (this.t < T_LIFT ? 1 : accel) : 1, power, t: this.kind === 'ascent' && this.t < T_LIFT ? T_LIFT - this.t : null, shake: shake + (power > 0.8 ? 0.035 : 0) });
      sfx.rocketMix({ power, vac, alt: this.alt, speed: this.speed });
      this.passingClouds(dt, this.alt, cam.position);
      this.finish(dt);
      return;
    }
    const midY = pad.y + this.alt + 1 + this.h * 0.5;
    let target = new THREE.Vector3(this.cx, midY, this.cz), pos;
    if (this.kind === 'ascent') {
      const lt = Math.max(0, this.t - T_LIFT);
      this.theta += dt * (0.1 + 0.18 * sstep(20, 200, this.alt));
      const R0 = Math.max(18, this.h * 1.5 + 8);
      // 地面机位 (低角度仰拍) -> 伴飞机位
      const ground = new THREE.Vector3(this.cx + Math.cos(this.theta) * R0 * (1 - 0.1 * clamp(this.t / 4)), pad.y + 3.6 + clamp(this.t / 4) * 1.4, this.cz + Math.sin(this.theta) * R0);
      const R1 = Math.max(15, this.h * 1.2 + 8);
      const follow = new THREE.Vector3(this.cx + Math.cos(this.theta + 0.7) * R1, midY + 1.5 + 0.03 * this.alt * 0.2, this.cz + Math.sin(this.theta + 0.7) * R1);
      const k = sstep(10, 70, this.alt);
      pos = ground.lerp(follow, k);
      target.y = pad.y + this.alt + 1 + this.h * (0.45 + 0.1 * k);
      cam.fov = 50 + 22 * sstep(0, 220, this.speed) + 4 * sstep(150, 300, this.alt);
      g.post.blur = 0.045 * sstep(30, 190, this.speed);
    } else {
      const k = sstep(60, 0, this.alt);
      this.theta = 0.9 + 0.3;
      const R0 = Math.max(20, this.h * 1.6 + 10);
      pos = new THREE.Vector3(this.cx + Math.cos(this.theta) * R0, pad.y + 6 + Math.min(this.alt, 70) * 0.45, this.cz + Math.sin(this.theta) * R0);
      target.y = pad.y + this.alt + 1 + this.h * 0.5;
      cam.fov = 58 - 6 * k;
      g.post.blur = 0.02 * sstep(25, 80, this.speed) * sstep(30, 120, this.alt);
    }
    // 手持感 + 地面震动
    const sk = (shake * 0.55 + sh * 0.35);
    pos.x += (Math.random() - 0.5) * sk; pos.y += (Math.random() - 0.5) * sk; pos.z += (Math.random() - 0.5) * sk;
    if (!this.camInit) { this.camPos.copy(pos); this.camInit = true; } else this.camPos.lerp(pos, 1 - Math.exp(-dt * (this.kind === 'ascent' ? 6 : 4)));
    cam.position.copy(this.camPos);
    cam.rotation.order = 'YXZ';
    cam.lookAt(target);
    cam.updateProjectionMatrix();

    // 遥测
    const tm = $('telemetry');
    const altM = Math.max(0, Math.round(this.alt * 9)), v = Math.round(this.speed * 38);
    tm.innerHTML = this.kind === 'ascent'
      ? `<div><span>${this.t < T_LIFT ? 'T-' + Math.max(0, T_LIFT - this.t).toFixed(1) : 'T+' + (this.t - T_LIFT).toFixed(1)}</span><label>${this.t < T_IGN ? '发射前检查' : this.t < T_LIFT ? '主引擎点火' : '正在升空'}</label></div><div><span>${altM.toLocaleString()}<small> 米</small></span><label>高度</label></div><div><span>${v.toLocaleString()}<small> 米/秒</small></span><label>速度</label></div>`
      : `<div><span>${altM.toLocaleString()}<small> 米</small></span><label>高度</label></div><div><span>${v.toLocaleString()}<small> 米/秒</small></span><label>下降速度</label></div><div><span>${Math.round(power * 100)}<small>%</small></span><label>反推功率</label></div>`;

    // 视觉与音频
    g.fx.smoke.points.visible = true;
    sfx.rocketMix({ power, vac, alt: this.alt, speed: this.speed });
    this.passingClouds(dt, this.alt, cam.position);

    this.finish(dt);
  }
  // 结束条件: 升到太空 / 落地
  finish(dt) {
    const g = this.game;
    if (this.kind === 'ascent') {
      if (this.alt > ALT_SPACE - 38 && !this.fading) { this.fading = true; g.fade(1); }
      if (this.alt > ALT_SPACE) g.enterSpace();
    }
    if (this.kind === 'descent' && this.alt <= 0 && this.touched && this.t > 0.2) {
      this.landT = (this.landT || 0) + dt;
      if (this.landT > 1.3) { this.landT = 0; g.finishLanding(); }
    }
  }
}
