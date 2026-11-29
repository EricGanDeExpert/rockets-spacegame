import * as THREE from 'three';
import { PlayerModel, paintSkin, canvasFromImage } from './skin.js';
import { PLANETS } from './planets.js';
import { RELAY_URL } from './netconfig.js';

const H = 64;
const rid = () => Math.random().toString(36).slice(2, 8);

// ---------- 其他玩家的形象 ----------
class Remote {
  constructor(net, id) {
    this.net = net; this.id = id; this.name = '玩家'; this.planet = 'earth'; this.hp = 20; this.pvp = false; this.last = performance.now();
    this.pos = new THREE.Vector3(); this.target = new THREE.Vector3(); this.yaw = 0; this.tyaw = 0; this.pitch = 0; this.init = false; this.swing = 0;
    this.model = new PlayerModel(paintSkin({ skin: '#e0ac8a', hair: '#4a2f1b', eyes: '#3b6fd4', shirt: '#888', pants: '#444', shoes: '#333', hairStyle: 'short', glasses: false, cap: false }));
    this.root = new THREE.Group(); this.root.add(this.model.root); this.root.visible = false;
    net.game.scene.add(this.root);
    this.tag = null; this.setName('玩家');
  }
  setName(n) {
    this.name = n;
    if (this.tag) { this.root.remove(this.tag); this.tag.material.map.dispose(); this.tag.material.dispose(); }
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(128 - x.measureText(n).width / 2 - 8, 8, x.measureText(n).width + 16, 44);
    x.fillStyle = '#fff'; x.fillText(n, 128, 42);
    const t = new THREE.CanvasTexture(c); this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false }));
    this.tag.scale.set(1.6, 0.4, 1); this.tag.position.y = 2.25; this.tag.renderOrder = 998; this.root.add(this.tag);
  }
  setSkin(opts, png) {
    if (png) { const img = new Image(); img.onload = () => this.model.setCanvas(canvasFromImage(img)); img.src = png; }
    else if (opts) this.model.setCanvas(paintSkin(opts));
  }
  update(dt, show) {
    this.root.visible = show && this.planet === this.net.game.planetId;
    if (!this.root.visible) return;
    if (!this.init) { this.pos.copy(this.target); this.yaw = this.tyaw; this.init = true; }
    const k = Math.min(1, 12 * dt), before = this.pos.clone();
    this.pos.lerp(this.target, k);
    let da = this.tyaw - this.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); this.yaw += da * k;
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
    const sp = before.distanceTo(this.pos) / Math.max(dt, 1e-3);
    this.model.animate(dt, Math.min(8, sp), this.pitch);
    this.swing = Math.max(0, this.swing - dt * 3);
    if (this.swing > 0) this.model.armR.rotation.x = -Math.sin(this.swing * Math.PI) * 1.6;
  }
  dispose() { this.net.game.scene.remove(this.root); }
}

// ---------- 联机 ----------
export class Net {
  constructor(game, opts) {
    this.game = game; this.kind = opts.kind; this.room = opts.room.toUpperCase(); this.name = opts.name; this.pvp = !!opts.pvp;
    this.url = opts.url || RELAY_URL();
    this.id = rid(); this.peers = new Map(); this.blockQ = []; this.applying = false; this.status = 'connecting'; this.syncTimers = {}; this.t = 0; this.tPos = 0; this.tBlk = 0; this.tHello = 0; this.lastAttacker = null;
    this.onChat = null; this.onStatus = null;
  }
  async connect() {
    if (this.kind === 'local') {
      this.ch = new BroadcastChannel('rockets-' + this.room); this.ch.onmessage = (e) => this.onMsg(e.data); this.setStatus('online'); return;
    }
    // 在线: WebSocket 连到中转服务器 (server/relay.mjs)
    await this.openWS(false);
    this.setStatus('online');
  }
  openWS(reconnect) {
    const u = this.url.replace(/^http/, 'ws').replace(/\/+$/, '') + '/ws?room=' + encodeURIComponent(this.room);
    return new Promise((res, rej) => {
      let done = false, ws;
      try { ws = new WebSocket(u); } catch (e) { rej(new Error('服务器地址不对: ' + this.url)); return; }
      const to = setTimeout(() => { if (!done) { done = true; try { ws.close(); } catch (e) { /* 忽略 */ } rej(new Error('连接超时 (检查网络或服务器地址)')); } }, 12000);
      ws.onopen = () => { if (done) return; done = true; clearTimeout(to); this.ws = ws; if (reconnect) { this.setStatus('online'); this.announce(); } res(); };
      ws.onmessage = (e) => { try { this.onMsg(JSON.parse(e.data)); } catch (err) { /* 忽略坏消息 */ } };
      ws.onerror = () => { if (!done) { done = true; clearTimeout(to); rej(new Error('连不上服务器')); } };
      ws.onclose = () => {
        if (!done) { done = true; clearTimeout(to); rej(new Error('连不上服务器')); return; }
        if (this.closing || this.ws !== ws) return;
        this.ws = null; this.setStatus('connecting');
        const retry = () => { if (this.closing) return; this.openWS(true).catch(() => setTimeout(retry, 3000)); };
        setTimeout(retry, 1500);
      };
    });
  }
  setStatus(s) { this.status = s; this.onStatus && this.onStatus(s); }
  close() {
    try { this.send({ type: 'leave' }); } catch (e) { /* 忽略 */ }
    this.closing = true; if (this.ch) this.ch.close(); if (this.ws) { try { this.ws.close(); } catch (e) { /* 忽略 */ } }
    for (const p of this.peers.values()) p.dispose(); this.peers.clear();
  }
  send(m) {
    m.id = this.id;
    if (this.kind === 'local') this.ch.postMessage(m);
    else if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m));
  }
  skinInfo() {
    const g = this.game; let png = null; try { const j = JSON.parse(localStorage.getItem('rockets_skin_v1') || '{}'); png = j.png && j.png.length < 24000 ? j.png : null; } catch (e) { /* 忽略 */ }
    return { opts: g.skinOpts || null, png };
  }
  hello(reply = false) {
    const g = this.game, s = this.skinInfo();
    this.send({ type: 'hello', name: this.name, planet: g.planetId, opts: s.opts, png: s.png, pvp: this.pvp, reply });
  }
  announce() { this.hello(false); this.send({ type: 'sync_req', planet: this.game.planetId }); }
  peer(id) {
    let p = this.peers.get(id);
    if (!p) { p = new Remote(this, id); this.peers.set(id, p); }
    p.last = performance.now(); return p;
  }

  // ---- 每帧 ----
  // ---- 全队共享任务进度: 把自己新增的统计 (挖了什么 / 做了什么 / 去过哪) 发给大家,大家加起来 ----
  statSnap() {
    const s = this.game.stats, cp = (o) => ({ ...(o || {}) });
    return { c: { mined: cp(s.mined), crafted: cp(s.crafted), smelted: cp(s.smelted) }, n: { launched: s.launched || 0, placedLava: s.placedLava || 0, placedSea: s.placedSea || 0, placedBlocks: s.placedBlocks || 0, assembled: s.assembled || 0 }, f: { visited: Object.keys(s.visited || {}), keys: Object.keys(s.keys || {}), launchedFrom: Object.keys(s.launchedFrom || {}) } };
  }
  statDelta() {
    const a = this._snap, b = this.statSnap(), d = { c: {}, n: {}, f: {} }; let any = false;
    for (const grp of ['mined', 'crafted', 'smelted']) for (const [k, v] of Object.entries(b.c[grp])) { const dv = v - ((a.c[grp] || {})[k] || 0); if (dv > 0) { (d.c[grp] = d.c[grp] || {})[k] = dv; any = true; } }
    for (const [k, v] of Object.entries(b.n)) { const dv = v - (a.n[k] || 0); if (dv > 0) { d.n[k] = dv; any = true; } }
    for (const [k, arr] of Object.entries(b.f)) { const nw = arr.filter((x) => !(a.f[k] || []).includes(x)); if (nw.length) { d.f[k] = nw; any = true; } }
    this._snap = b; return any ? d : null;
  }
  applyStatDelta(d, full = false) {
    const s = this.game.stats;
    for (const [grp, o] of Object.entries(d.c || {})) { s[grp] = s[grp] || {}; for (const [k, v] of Object.entries(o)) s[grp][k] = full ? Math.max(s[grp][k] || 0, v) : (s[grp][k] || 0) + v; }
    for (const [k, v] of Object.entries(d.n || {})) s[k] = full ? Math.max(s[k] || 0, v) : (s[k] || 0) + v;
    for (const [k, arr] of Object.entries(d.f || {})) { s[k] = s[k] || {}; for (const x of arr) { if (k === 'keys' && !s.keys[x]) this.game.onKeyItem(x, true); s[k][x] = k === 'launchedFrom' ? true : 1; } }
    this._snap = this.statSnap();           // 别人带来的不要再原样发回去
    this.game.renderQuests && this.game.renderQuests();
  }
  update(dt) {
    this.t += dt;
    if (!this._snap) this._snap = this.statSnap();
    this._tStat = (this._tStat || 0) + dt;
    if (this._tStat > 1.2 && this.status === 'online') { this._tStat = 0; const d = this.statDelta(); if (d) this.send({ type: 'stats', d }); } this.tPos += dt; this.tBlk += dt; this.tHello += dt;
    const g = this.game, pl = g.player;
    const show = ['play', 'pause', 'ui'].includes(g.mode) || g.mode === 'ascent' || g.mode === 'descent';
    if (this.tPos > 0.16 && this.status === 'online') {
      this.tPos = 0;
      if (['play', 'pause', 'ui'].includes(g.mode)) this.send({ type: 'pos', planet: g.planetId, x: pl.pos.x, y: pl.pos.y, z: pl.pos.z, yaw: pl.yaw, pitch: pl.pitch, hp: g.health, pvp: this.pvp, sw: g.hand && g.hand.swing > 0.5 ? 1 : 0 });
    }
    if (this.tBlk > 0.15 && this.blockQ.length) { this.tBlk = 0; this.send({ type: 'blocks', list: this.blockQ.splice(0, 400) }); }
    if (this.tHello > 5) { this.tHello = 0; this.hello(false); }
    const now = performance.now();
    for (const [id, p] of this.peers) {
      if (now - p.last > 14000) { p.dispose(); this.peers.delete(id); this.game.chatLine('', `${p.name} 离开了房间`, true); continue; }
      p.update(dt, show);
    }
    this.game.updateMpBadge();
  }

  // ---- 发送 ----
  queueBlock(planet, x, y, z, id) { if (!this.applying) this.blockQ.push([planet, x, y, z, id]); }
  sendChat(text) { this.send({ type: 'chat', name: this.name, text }); }
  sendKey(planet) { this.send({ type: 'key', planet, name: this.name }); }
  sendHit(toId, dmg) { const p = this.game.player.pos; this.send({ type: 'hit', to: toId, dmg, ax: p.x, az: p.z, name: this.name }); }

  // ---- 接收 ----
  onMsg(m) {
    if (!m || m.id === this.id) return;
    const g = this.game;
    switch (m.type) {
      case 'hello': {
        const p = this.peer(m.id); if (!p.announced) { p.announced = true; g.chatLine('', `${m.name || '玩家'} 加入了房间`, true); } p.setName(m.name || '玩家'); p.planet = m.planet; p.pvp = !!m.pvp; if (m.opts || m.png) p.setSkin(m.opts, m.png);
        if (!m.reply && !p.greeted) { p.greeted = true; this.hello(true); const f = this.statSnap(); this.send({ type: 'statfull', d: { c: f.c, n: f.n, f: f.f } }); }
        break;
      }
      case 'pos': {
        const p = this.peer(m.id); p.planet = m.planet; p.target.set(m.x, m.y, m.z); p.tyaw = m.yaw; p.pitch = m.pitch; p.hp = m.hp; p.pvp = !!m.pvp;
        if (m.sw && p.swing <= 0.05) p.swing = 1;
        if (!p.greeted) { p.greeted = true; this.hello(true); }
        break;
      }
      case 'blocks': for (const [planet, x, y, z, id] of m.list) this.applyBlock(planet, x, y, z, id); break;
      case 'sync_req': this.answerSync(m); break;
      case 'sync': {
        if (m.to !== this.id) { if (this.syncTimers[m.planet] && m.to) { /* 别人已经回复了 */ clearTimeout(this.syncTimers[m.planet]); this.syncTimers[m.planet] = null; } break; }
        this.applyMods(m.planet, m.mods); break;
      }
      case 'chat': g.chatLine(m.name, m.text); break;
      case 'stats': this.applyStatDelta(m.d); break;
      case 'statfull': this.applyStatDelta(m.d, true); break;
      case 'drop': if (g.drops) g.drops.spawn(m, true); break;
      case 'pick': if (g.drops) g.drops.remove(m.id, true); break;
      case 'key': if (!g.stats.keys[m.planet]) { g.chatLine('', `★ ${m.name} 完成了 ${PLANETS[m.planet].name}! 全队共享进度`, true); g.onKeyItem(m.planet, true); } break;
      case 'hit': if (m.to === this.id) this.receiveHit(m); break;
      case 'kill': g.chatLine('', `☠ ${m.killer} 击败了 ${m.victim}`, true); break;
      case 'leave': { const p = this.peers.get(m.id); if (p) { g.chatLine('', `${p.name} 离开了房间`, true); p.dispose(); this.peers.delete(m.id); } break; }
    }
  }
  receiveHit(m) {
    const g = this.game, att = this.peers.get(m.id);
    if (!this.pvp || !att || !att.pvp) return;             // 双方都开了对战才会受伤
    this.lastAttacker = { id: m.id, name: m.name, t: performance.now() };
    const dx = g.player.pos.x - m.ax, dz = g.player.pos.z - m.az, l = Math.hypot(dx, dz) || 1;
    g.player.vel.x += (dx / l) * 7; g.player.vel.z += (dz / l) * 7; g.player.vel.y = Math.max(g.player.vel.y, 5);
    g.damagePlayer(m.dmg, m.name);
  }
  onDeath() {
    const a = this.lastAttacker;
    if (a && performance.now() - a.t < 8000) { this.send({ type: 'kill', killer: a.name, victim: this.name }); this.game.chatLine('', `☠ ${a.name} 击败了 ${this.name}`, true); }
    this.lastAttacker = null;
  }
  applyBlock(planet, x, y, z, id) {
    const g = this.game, w = g.worlds[planet];
    if (w) { this.applying = true; w.set(x, y, z, id); this.applying = false; }
    else { const P = PLANETS[planet]; if (!P) return; const sz = P.size * 16; (g.pendingMods[planet] = g.pendingMods[planet] || []).push((x * sz + z) * H + y, id); }
  }
  applyMods(planet, mods) {
    const g = this.game, w = g.worlds[planet];
    if (w) { this.applying = true; w.applyMods(mods); this.applying = false; }
    else (g.pendingMods[planet] = g.pendingMods[planet] || []).push(...mods);
  }
  answerSync(m) {
    const g = this.game, w = g.worlds[m.planet];
    const mods = w ? w.modsToArray() : (g.pendingMods[m.planet] || []);
    if (!mods.length) return;
    clearTimeout(this.syncTimers[m.planet]);
    this.syncTimers[m.planet] = setTimeout(() => {
      this.syncTimers[m.planet] = null;
      for (let i = 0; i < mods.length; i += 6000) this.send({ type: 'sync', to: m.id, planet: m.planet, mods: mods.slice(i, i + 6000) });
    }, 60 + Math.random() * 350);
  }

  // 玩家准星对着其他玩家? 返回 {peer, dist}
  pick(origin, dir, reach) {
    let best = null;
    for (const p of this.peers.values()) {
      if (!p.root.visible) continue;
      const min = [p.pos.x - 0.3, p.pos.y, p.pos.z - 0.3], max = [p.pos.x + 0.3, p.pos.y + 1.8, p.pos.z + 0.3];
      let t0 = 0, t1 = reach, ok = true; const o = [origin.x, origin.y, origin.z], d = [dir.x, dir.y, dir.z];
      for (let a = 0; a < 3 && ok; a++) {
        if (Math.abs(d[a]) < 1e-6) { if (o[a] < min[a] || o[a] > max[a]) ok = false; }
        else { let ta = (min[a] - o[a]) / d[a], tb = (max[a] - o[a]) / d[a]; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) ok = false; }
      }
      if (ok && (!best || t0 < best.dist)) best = { peer: p, dist: t0 };
    }
    return best;
  }
}
