import * as THREE from 'three';
import { buildRocketMesh, setFlames } from './rocket.js';
import { S } from './zh.js';
import { mulberry32 } from './noise.js';

// 太阳系 (单位: 游戏长度)。r: 轨道半径, R: 星球半径, w: 公转角速度 (rad/秒)
export const BODIES = {
  mercury: { id: 'mercury', name: '水星', r: 200, R: 5, ang: 2.4, w: 0.0012, color: [150, 140, 130], planet: null },
  venus: { id: 'venus', name: '金星', r: 290, R: 8, ang: -1.1, w: 0.001, color: [215, 170, 80], planet: 'venus' },
  earth: { id: 'earth', name: '地球', r: 400, R: 9, ang: 0.2, w: 0.0008, color: [60, 120, 210], planet: 'earth' },
  moon: { id: 'moon', name: '月球', parent: 'earth', r: 60, R: 3, ang: 1.0, w: 0.012, color: [165, 165, 165], planet: 'moon' },
  mars: { id: 'mars', name: '火星', r: 610, R: 6, ang: 1.0, w: 0.0004, color: [200, 90, 50], planet: 'mars' },
  jupiter: { id: 'jupiter', name: '木星', r: 900, R: 16, ang: 0.7, w: 0.0003, color: [200, 150, 100], planet: 'jupiter' },
  saturn: { id: 'saturn', name: '土星', r: 1250, R: 13, ang: -0.5, w: 0.00022, color: [225, 205, 150], planet: 'saturn' },
  uranus: { id: 'uranus', name: '天王星', r: 1620, R: 9, ang: 2.2, w: 0.00016, color: [140, 225, 230], planet: 'uranus' },
  neptune: { id: 'neptune', name: '海王星', r: 1960, R: 9, ang: -2.3, w: 0.00013, color: [50, 80, 200], planet: 'neptune' },
};
export const SUN_R = 45;
export const CRUISE = 7;       // 自动航行巡航速度 (单位/秒)
export const MAX_SPEED = 16;
export const BURN_THUSTER = 0.45;  // 手动推进耗油 (单位/秒)
export const BURN_AUTO = 0.3;      // 自动航行耗油

export const heatFlux = (d) => (400 / Math.max(d, 1)) ** 2; // 地球轨道 = 1

function planetTexture(b) {
  const c = document.createElement('canvas'); c.width = 32; c.height = 16;
  const x = c.getContext('2d'); const rnd = mulberry32(b.id.length * 97 + b.r);
  const [r, g, bl] = b.color;
  for (let j = 0; j < 16; j++) for (let i = 0; i < 32; i++) {
    let f = 0.85 + rnd() * 0.3, col = [r, g, bl];
    if (b.id === 'earth') { const land = Math.sin(i * 0.9 + j * 0.3) + Math.sin(i * 0.37 - j * 0.8) > 0.9; col = land ? [70, 150, 60] : [40, 100, 200]; if (j < 2 || j > 13) col = [235, 240, 250]; }
    if (b.id === 'venus') f *= 0.9 + 0.2 * Math.sin(j * 1.3);
    if (b.id === 'mars' && j < 2) col = [240, 240, 245];
    if (b.id === 'jupiter') { const band = Math.sin(j * 1.4) > 0.2; col = band ? [215, 160, 105] : [235, 215, 185]; if (i > 18 && i < 23 && j > 8 && j < 11) col = [190, 70, 50]; }
    if (b.id === 'saturn') col = Math.sin(j * 1.7) > 0 ? [230, 210, 150] : [205, 180, 125];
    if (b.id === 'uranus') col = [140 + (j % 3) * 6, 225, 230];
    if (b.id === 'neptune') { col = [40, 70, 190]; if ((i * 3 + j * 7) % 23 === 0) col = [150, 180, 250]; }
    x.fillStyle = `rgb(${col[0] * f | 0},${col[1] * f | 0},${col[2] * f | 0})`; x.fillRect(i, j, 1, 1);
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Space {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000005);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.5, 8000);
    this.time = 0;
    this.camMode = 0;
    this.warp = 1;
    this.ship = null;
    this.target = null; this.ap = false;
    this.meshes = {};
    this.build();
    this.mini = document.getElementById('minimap');
    this.mctx = this.mini.getContext('2d');
    this.mini.addEventListener('mousedown', (e) => this.mapClick(e));
  }

  build() {
    const sc = this.scene;
    // 星空
    const n = 2500, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(3500); p.set([v.x, v.y, v.z], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, fog: false }));
    sc.add(this.stars);
    // 太阳
    const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffd34a }));
    sc.add(sun); this.sun = sun;
    const gc = document.createElement('canvas'); gc.width = gc.height = 128;
    const gx = gc.getContext('2d'); const gr = gx.createRadialGradient(64, 64, 8, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,220,120,0.95)'); gr.addColorStop(0.35, 'rgba(255,150,40,0.45)'); gr.addColorStop(1, 'rgba(255,80,0,0)');
    gx.fillStyle = gr; gx.fillRect(0, 0, 128, 128);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.setScalar(SUN_R * 6); sc.add(glow);
    // 行星与轨道
    for (const b of Object.values(BODIES)) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(b.R, 16, 10), new THREE.MeshBasicMaterial({ map: planetTexture(b) }));
      sc.add(m); this.meshes[b.id] = m;
      if (b.id === 'saturn') {
        const ring = new THREE.Mesh(new THREE.RingGeometry(b.R * 1.45, b.R * 2.4, 48), new THREE.MeshBasicMaterial({ color: 0xd8c48a, side: THREE.DoubleSide, transparent: true, opacity: 0.75 }));
        ring.rotation.x = -Math.PI / 2 + 0.4; m.add(ring);
      }
      if (!b.parent) {
        const pts = []; for (let i = 0; i <= 128; i++) pts.push(new THREE.Vector3(Math.cos(i / 128 * 6.2832) * b.r, 0, Math.sin(i / 128 * 6.2832) * b.r));
        sc.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3a4a6a, transparent: true, opacity: 0.45 })));
      }
    }
    this.updateBodies(0);
  }

  bodyPos(b, t = this.time) {
    const a = b.ang + b.w * t;
    const base = b.parent ? this.bodyPos(BODIES[b.parent], t) : { x: 0, z: 0 };
    return { x: base.x + Math.cos(a) * b.r, z: base.z + Math.sin(a) * b.r };
  }
  updateBodies(dt) {
    this.time += dt;
    for (const b of Object.values(BODIES)) { const p = this.bodyPos(b); this.meshes[b.id].position.set(p.x, 0, p.z); this.meshes[b.id].rotation.y += dt * 0.15; }
    this.sun.rotation.y += dt * 0.05;
  }

  // ---------- 进入太空 ----------
  enter({ rel, fuel, capacity, oxySeconds, shields, fromBody }) {
    if (this.ship) this.scene.remove(this.ship.root);
    const rocket = buildRocketMesh(rel);
    const box = rocket.userData.box, c = box.getCenter(new THREE.Vector3());
    rocket.position.set(-c.x, -c.y, -c.z);
    const tilt = new THREE.Group(); tilt.rotation.x = -Math.PI / 2; tilt.add(rocket);
    const root = new THREE.Group(); root.add(tilt); root.scale.setScalar(0.5);
    this.scene.add(root);
    const body = BODIES[fromBody], bp = this.bodyPos(body);
    const dir = { x: Math.cos(0.4), z: Math.sin(0.4) };
    this.ship = {
      root, rocket, pos: new THREE.Vector2(bp.x + dir.x * (body.R + 6), bp.z + dir.z * (body.R + 6)), vel: new THREE.Vector2(dir.x * 2, dir.z * 2),
      heading: 0.4, fuel, capacity, oxy: oxySeconds, oxyMax: oxySeconds, shields, heat: 0, thrust: 0, alive: true, fromBody,
    };
    this.target = null; this.ap = false; this.warp = 1; this.camMode = 0; this.msg = ''; this.fuelOut = false;
  }

  // ---------- 目标选择 ----------
  setTarget(id) {
    const b = BODIES[id];
    if (b && !b.planet) { this.target = id; this.ap = false; this.game.toast(`${b.name}: ${S.locked}`); return; }
    if (b && !this.game.isUnlocked(id)) { this.game.toast(`🔒 ${b.name}还没解锁 — 需要先完成: ${this.game.lockReason(id)}`, 4000); return; }
    this.target = id; this.ap = false;
  }
  mapClick(e) {
    if (this.game.mode !== 'space') return;
    const r = this.mini.getBoundingClientRect();
    const mx = (e.clientX - r.left) * (this.mini.width / r.width), my = (e.clientY - r.top) * (this.mini.height / r.height);
    if (mx < 90 && my < 22) { this.zoom = this.zoom === 'full' ? 'inner' : this.zoom === 'inner' ? null : 'full'; return; }
    let best = null, bd = 18;
    for (const b of Object.values(BODIES)) {
      const [px, py] = this.toMap(this.bodyPos(b));
      const d = Math.hypot(px - mx, py - my);
      if (d < bd) { bd = d; best = b.id; }
    }
    if (best) this.setTarget(best);
  }
  toMap(p) { const s = 100 / (this.mapRange || 740); return [110 + p.x * s, 110 + p.z * s]; }
  updateRange(playerBody) {
    let far = false;
    const sh = this.ship;
    if (this.game.mode === 'space' && sh) { if (Math.hypot(sh.pos.x, sh.pos.y) > 700) far = true; if (this.target && BODIES[this.target].r > 700) far = true; }
    else if (playerBody && BODIES[playerBody] && BODIES[playerBody].r > 700) far = true;
    if (this.zoom === 'full') far = true; else if (this.zoom === 'inner') far = false;
    this.mapRange = far ? 2150 : 740;
  }

  // 目标距离等信息
  info() {
    const sh = this.ship; if (!sh) return null;
    const tb = this.target && BODIES[this.target];
    let dist = 0, eta = 0;
    if (tb) { const tp = this.bodyPos(tb); dist = Math.hypot(tp.x - sh.pos.x, tp.z - sh.pos.y) - tb.R * 3; eta = Math.max(0, dist / CRUISE); }
    return { tb, dist, eta };
  }

  // 自动航行: 计算期望速度方向 (绕开太阳)
  autopilotGoal(tp) {
    const sh = this.ship, from = sh.pos;
    const ax = from.x, az = from.y, bx = tp.x, bz = tp.z;
    const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1;
    let t = -(ax * dx + az * dz) / len2; t = Math.max(0, Math.min(1, t));
    const cx = ax + dx * t, cz = az + dz * t, cd = Math.hypot(cx, cz);
    const SAFE = 170;
    if (cd < SAFE && t > 0 && t < 1) {
      // 取垂直方向绕行
      const l = Math.sqrt(len2), nx = -dz / l, nz = dx / l;
      const side = (cx * nx + cz * nz) >= 0 ? 1 : -1;
      return { x: nx * side * (SAFE + 40), z: nz * side * (SAFE + 40), waypoint: true };
    }
    return { x: bx, z: bz, waypoint: false };
  }

  // ---------- 每帧 ----------
  update(dt, keys) {
    dt *= this.warp;
    this.updateBodies(dt);
    const sh = this.ship; if (!sh || !sh.alive) return;
    const info = this.info();
    const burning = { v: 0 };

    // 转向
    const turn = ((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)) * 1.8 * dt;
    if (turn) { sh.heading += turn; this.ap = false; }
    const fwd = new THREE.Vector2(Math.cos(sh.heading), Math.sin(sh.heading));

    if (this.ap && info.tb) {
      const tp = this.bodyPos(info.tb);
      // 预判目标位置
      const lead = Math.min(60, info.dist / CRUISE);
      const tp2 = this.bodyPos(info.tb, this.time + lead);
      const goal = this.autopilotGoal({ x: tp2.x, z: tp2.z });
      const toG = new THREE.Vector2(goal.x - sh.pos.x, goal.z - sh.pos.y);
      const gd = toG.length();
      const remain = Math.hypot(tp.x - sh.pos.x, tp.z - sh.pos.y) - info.tb.R * 3.2;
      let speed = CRUISE;
      if (!goal.waypoint) speed = Math.min(CRUISE, Math.max(0.8, remain * 0.12));
      if (goal.waypoint && gd < 40) speed = CRUISE;
      const want = toG.normalize().multiplyScalar(speed);
      if (!goal.waypoint) { // 追上正在公转的目标: 叠加目标自身速度
        const a = this.bodyPos(info.tb, this.time), b2 = this.bodyPos(info.tb, this.time + 1);
        want.x += b2.x - a.x; want.y += b2.z - a.z;
      }
      if (sh.fuel > 0) {
        const dv = want.clone().sub(sh.vel); const maxA = 6 * dt;
        if (dv.length() > maxA) dv.setLength(maxA);
        sh.vel.add(dv); burning.v = BURN_AUTO;
        const hd = Math.atan2(want.y, want.x); let da = hd - sh.heading; da = Math.atan2(Math.sin(da), Math.cos(da)); sh.heading += da * Math.min(1, 5 * dt);
      }
      if (remain <= 0.5) { this.ap = false; this.game.toast(`${S.arrived}: ${info.tb.name}`); }
    } else {
      // 手动推进
      if (sh.fuel > 0) {
        if (keys.KeyW) { sh.vel.addScaledVector(fwd, 5 * dt); burning.v = BURN_THUSTER; }
        if (keys.KeyS && sh.vel.length() > 0.05) { const d = sh.vel.clone().normalize(); const dv = Math.min(5 * dt, sh.vel.length()); sh.vel.addScaledVector(d, -dv); burning.v = BURN_THUSTER; }
        if (keys.KeyX) { const dv = Math.min(9 * dt, sh.vel.length()); if (dv > 0) { sh.vel.setLength(sh.vel.length() - dv); burning.v = BURN_THUSTER; } }
      }
    }
    if (sh.vel.length() > MAX_SPEED) sh.vel.setLength(MAX_SPEED);
    sh.pos.addScaledVector(sh.vel, dt);

    // 燃料
    sh.thrust += ((burning.v ? 1 : 0) - sh.thrust) * Math.min(1, 8 * dt);
    sh.fuel = Math.max(0, sh.fuel - burning.v * dt);
    if (sh.fuel <= 0 && !this.fuelOut) { this.fuelOut = true; this.ap = false; this.game.toast(S.noFuel + ' — R'); }
    // 氧气
    sh.oxy = Math.max(0, sh.oxy - dt);
    if (sh.oxy <= 0) { this.die('oxy'); return; }
    // 太阳热量
    const d = Math.hypot(sh.pos.x, sh.pos.y);
    const q = heatFlux(d), safe = 2.2 + 0.6 * sh.shields;
    sh.heat = Math.max(0, Math.min(100, sh.heat + (q > safe ? (q - safe) * 3 : -4) * dt));
    this.burn = q > safe;
    if (d < SUN_R + 4 || sh.heat >= 100) { this.die('sun'); return; }
    // 行星碰撞 (推开)
    for (const b of Object.values(BODIES)) {
      const p = this.bodyPos(b), dd = Math.hypot(sh.pos.x - p.x, sh.pos.y - p.z);
      if (dd < b.R + 2) {
        if (sh.vel.length() > 9) { this.die('crash'); return; }
        const n = new THREE.Vector2(sh.pos.x - p.x, sh.pos.y - p.z).normalize();
        sh.pos.set(p.x + n.x * (b.R + 2), p.z + n.y * (b.R + 2)); sh.vel.set(0, 0);
      }
    }
    // 外观
    sh.root.position.set(sh.pos.x, 0, sh.pos.y);
    sh.root.rotation.y = -sh.heading - Math.PI / 2;
    setFlames(sh.rocket, sh.thrust, performance.now() / 1000);
    this.updateCamera(dt);
    // 可降落?
    this.canLand = null;
    for (const b of Object.values(BODIES)) {
      const p = this.bodyPos(b), dd = Math.hypot(sh.pos.x - p.x, sh.pos.y - p.z);
      if (b.planet && dd < b.R * 3.4 + 4) this.canLand = b;
    }
  }

  die(reason) { const sh = this.ship; if (!sh.alive) return; sh.alive = false; this.game.onShipDeath(reason); }

  updateCamera(dt) {
    const sh = this.ship, cam = this.camera;
    const f = new THREE.Vector3(Math.cos(sh.heading), 0, Math.sin(sh.heading));
    const target = new THREE.Vector3(sh.pos.x, 0, sh.pos.y);
    if (this.demo) {
      const a = Math.sin(this.time * 0.25) * 1.1, g = new THREE.Vector3(Math.cos(sh.heading + a), 0, Math.sin(sh.heading + a));
      cam.position.copy(target).addScaledVector(g, -17).add(new THREE.Vector3(0, 6 + Math.cos(this.time * 0.2) * 3, 0));
    } else if (this.camMode === 0) {          // 第一人称: 坐在驾驶舱里,朝飞船前进的方向看
      cam.position.copy(target).add(new THREE.Vector3(0, 0.4, 0));
      const look = target.clone().addScaledVector(f, 200).add(new THREE.Vector3(0, 0.4, 0));
      cam.lookAt(look);
      const turn = ((this.game.player.keys.KeyD ? 1 : 0) - (this.game.player.keys.KeyA ? 1 : 0));
      this.roll = (this.roll || 0) + (-turn * 0.18 - (this.roll || 0)) * Math.min(1, 4 * dt);
      cam.rotateZ(this.roll); cam.fov = 70 + Math.min(10, sh.vel.length() * 0.7); cam.updateProjectionMatrix();
      sh.root.visible = false; return;
    } else if (this.camMode === 1) cam.position.copy(target).addScaledVector(f, -15).add(new THREE.Vector3(0, 7, 0));
    else cam.position.copy(target).add(new THREE.Vector3(0, 220, 0.01));
    sh.root.visible = true; cam.fov = 60; cam.updateProjectionMatrix();
    cam.lookAt(target);
  }

  // ---------- 小地图 ----------
  drawMap(playerBody) {
    const c = this.mctx, W = 220;
    this.updateRange(playerBody);
    const sc = 100 / this.mapRange;
    c.clearRect(0, 0, W, W);
    c.fillStyle = 'rgba(5,10,30,0.72)'; c.fillRect(0, 0, W, W);
    c.strokeStyle = '#fff6'; c.strokeRect(0.5, 0.5, W - 1, W - 1);
    c.strokeStyle = 'rgba(120,150,220,.35)';
    for (const b of Object.values(BODIES)) if (!b.parent) { c.beginPath(); c.arc(110, 110, b.r * sc, 0, 6.2832); c.stroke(); }
    c.fillStyle = '#ffd34a'; c.beginPath(); c.arc(110, 110, 5, 0, 6.2832); c.fill();
    c.font = '12px sans-serif'; c.textAlign = 'center';
    for (const b of Object.values(BODIES)) {
      const [x, y] = this.toMap(this.bodyPos(b));
      const locked = b.planet && !this.game.isUnlocked(b.id), done = this.game.stats.keys && this.game.stats.keys[b.id];
      c.globalAlpha = locked || !b.planet ? 0.45 : 1;
      c.fillStyle = `rgb(${b.color})`; c.beginPath(); c.arc(x, y, b.parent ? 2.5 : 4.5, 0, 6.2832); c.fill();
      if (!(b.parent && this.mapRange > 1000)) { c.fillStyle = '#fff'; c.fillText((locked ? '🔒' : '') + b.name + (done ? '✔' : ''), x, y - 8); }
      c.globalAlpha = 1;
      if (this.target === b.id) { c.strokeStyle = '#6fe06f'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 9, 0, 6.2832); c.stroke(); c.lineWidth = 1; }
    }
    c.fillStyle = '#9bd'; c.textAlign = 'left'; c.fillText('🔍 ' + (this.mapRange > 1000 ? '全景' : '内圈') + (this.game.mode === 'space' ? ' (点这里切换)' : ''), 6, 15); c.textAlign = 'center';
    const sh = this.ship;
    if (sh && this.game.mode === 'space') {
      const [x, y] = this.toMap({ x: sh.pos.x, z: sh.pos.y });
      c.save(); c.translate(x, y); c.rotate(sh.heading); c.fillStyle = '#ff5a3a';
      c.beginPath(); c.moveTo(7, 0); c.lineTo(-5, 4); c.lineTo(-5, -4); c.closePath(); c.fill(); c.restore();
      if (this.target) { const [tx, ty] = this.toMap(this.bodyPos(BODIES[this.target])); c.strokeStyle = '#6fe06f88'; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(x, y); c.lineTo(tx, ty); c.stroke(); c.setLineDash([]); }
    } else if (playerBody) {
      const [x, y] = this.toMap(this.bodyPos(BODIES[playerBody]));
      c.strokeStyle = '#ff5a3a'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 8, 0, 6.2832); c.stroke(); c.lineWidth = 1;
    }
  }
}
