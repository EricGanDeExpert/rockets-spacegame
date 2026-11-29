import * as THREE from 'three';
import { T, UI, R, S, V, Q } from './zh.js';
import { QUESTS } from './quests.js';
import { sfx } from './audio.js';
import { HELP } from './help.js';
import { PLANS, materialsFor } from './rocketplans.js';
import { MobManager } from './mobs.js';
import { Hand } from './fx.js';
import { Net } from './net.js';
import { TouchControls } from './touch.js';
import { Drops } from './drops.js';
import { buildHouse } from './house.js';
import { UNLOCK, KEY_ITEM, ORDER, CHALLENGE } from './progression.js';
import { B, BLOCKS, blockSound, blockColor, SLAB_FULL, FACING } from './blocks.js';
import { PLANETS } from './planets.js';
import { World, WorldRenderer } from './world.js';
import { Player } from './player.js';
import { Inventory } from './inventory.js';
import { ITEMS, itemIcon, itemName } from './items.js';
import { UIManager, Furnace } from './ui.js';
import { PlayerModel, paintSkin, canvasFromImage, loadSkinSettings, loadCustomPng } from './skin.js';
import { Creator } from './creator.js';
import { Space, BODIES } from './space.js';
import { Cinematic } from './flight.js';
import { Sky } from './sky.js';
import { Post, PointFX } from './fx.js';
import { scanRocket, toRelative, FUEL_PER_ITEM, ascentCost, landingCost, ROCKET_KEYS, THRUST_PER_ENGINE, initRocketEnv, buildRocketMesh, setFlames } from './rocket.js';

const $ = (id) => document.getElementById(id);

const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function showFatal(title, detail, tips) {
  const el = $('fatal'); if (!el) return;
  el.innerHTML = `<div class="fbox"><h2>${title}</h2>${detail ? `<pre>${esc(detail)}</pre>` : ''}<ol>${tips.map((t) => `<li>${t}</li>`).join('')}</ol><button class="big" onclick="location.reload()">重新加载</button></div>`;
  el.classList.remove('hidden');
}
// 运行中出现的错误: 在屏幕左下角显示出来 (而不是悄悄卡死)
function showErrorToast(msg) {
  const el = $('errbox'); if (!el) return;
  el.textContent = '⚠ 出错了: ' + msg + '  (可截图发给开发者)'; el.classList.remove('hidden');
}
addEventListener('error', (e) => showErrorToast(e.message || 'unknown'));
addEventListener('unhandledrejection', (e) => { const m = e.reason && (e.reason.message || String(e.reason)); if (m && !/pointer ?lock|user gesture|exited the lock/i.test(m)) showErrorToast(m); });

class Game {
  constructor() {
    this.menuText();             // 菜单文字最先显示,即使后面的 3D 初始化失败也看得到
    try { this.init(); } catch (e) { this.fatal(e); }
  }

  menuText() {
    $('title').textContent = T.title; $('subtitle').textContent = T.subtitle;
    $('btn-start').textContent = T.start; $('btn-quick').textContent = T.quick; $('btn-demo').textContent = T.demo; $('btn-continue').textContent = T.cont;
    $('controls').innerHTML = T.controls.map((c) => `<li>${c}</li>`).join('');
    $('pause-text').textContent = T.resume;
  }

  fatal(e) {
    this.broken = true;
    console.error(e);
    const msg = (e && e.message) || String(e);
    const webgl = /WEBGL|WebGL|webgl|context/.test(msg);
    if (webgl) showFatal('你的浏览器没能启动 3D (WebGL)', msg, [
      '在 Chrome 打开 <b>设置 → 系统</b>,打开 <b>“使用图形加速功能(如果可用)”</b>,然后<b>重新启动 Chrome</b>',
      '地址栏输入 <b>chrome://gpu</b>,看 “WebGL” 是不是 Hardware accelerated (硬件加速)。如果是 Disabled,说明被关掉了',
      '暂时关闭会屏蔽 Canvas / 指纹的<b>隐私或广告类扩展</b>,或者用<b>无痕窗口</b> (Cmd+Shift+N) 打开试试',
      '实在不行,用 Safari 或 Edge 打开同一个网址']);
    else showFatal('游戏启动时出错了', (e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : msg), ['请把上面这段文字截图发给开发者', '可以先试试: 强制刷新 (Cmd+Shift+R),或用无痕窗口打开']);
  }

  init() {
    // 先确认浏览器真的能创建 WebGL
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('WebGL is not available (getContext returned null)');
    this.canvas = $('game');
    this.touch = matchMedia('(pointer: coarse)').matches || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false });
    this.renderer.setPixelRatio(this.touch ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 2));   // 手机降低渲染分辨率,更流畅
    initRocketEnv(this.renderer);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.05, 600);
    this.inv = new Inventory(36);
    this.furnaces = new Map(); this.chests = new Map(); this.creative = false; this.newMode = 'survival';
    this.ui = new UIManager(this);
    this._uiT = 0; this._hudT = 0; this._mapT = 0;
    this.worlds = {}; this.pendingMods = {}; this.pendingSizes = {}; this._saveT = 0;
    this.stats = { mined: {}, crafted: {}, smelted: {}, visited: { earth: 1 }, launched: 0, launchedFrom: {}, placedLava: 0, keys: {} };
    this.unlockAll = new URLSearchParams(location.search).has('creative');
    this.armor = [null]; this.attackCd = 0;
    this.health = 20; this.o2 = 100; this.lastHurt = 99; this.hurtFlash = 0; this.grace = 0; this.showQuests = true;
    this.god = new URLSearchParams(location.search).has('god');
    this.rocket = null; this.rocketFuel = 0; this.checkpoint = null; this.pendingTarget = null;
    this.selected = 0;
    this.third = 0; // 0 第一人称 1 背后 2 正面
    this.mode = 'menu'; // menu | loading | play | pause
    this.mining = null;
    this.mouse = { left: false, right: false };
    this.placeCooldown = 0;
    this.planetId = 'earth';
    this.clock = new THREE.Clock();
    this.makeSky();
    this.initSkin();
    this.bindUI();
    this.creator = new Creator(this);
    this.resize();
    addEventListener('resize', () => this.resize());
    this.loadPlanet('earth');
    this.space = new Space(this);
    this.cine = new Cinematic(this);
    if (this.touch) {                                              // 手机: 没有鼠标锁定,用触屏按钮
      document.body.classList.add('touch'); this.noLock = true; this.showQuests = false; this.touchCtl = new TouchControls(this);
      $('controls').innerHTML = T.controlsTouch.map((c) => `<li>${c}</li>`).join('');
    }
    this.mobs = new MobManager(this); this.mobs.populate(); this.drops = new Drops(this);
    this.scene.add(this.camera);                                   // 手持物品挂在相机上,相机要在场景里
    this.hand = new Hand(this);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
    try { const rm = new URLSearchParams(location.search).get('room'); if (rm) setTimeout(() => { this.openMp(); $('mp-room').value = rm.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); $('mp-kind').value = 'online'; }, 120); } catch (e) { /* 忽略 */ }
    try { const au = sessionStorage.getItem('rockets_autostart'); if (au && au.startsWith('slot:')) { sessionStorage.removeItem('rockets_autostart'); this.slot = +au.slice(5) || 1; setTimeout(() => this.start(false), 60); } } catch (e) { /* 忽略 */ }
  }

  // ---------- 角色外观 ----------
  initSkin() {
    this.skinOpts = loadSkinSettings();
    this.model = new PlayerModel(paintSkin(this.skinOpts));
    this.model.root.visible = false;
    this.scene.add(this.model.root);
    const png = loadCustomPng();
    if (png) { const img = new Image(); img.onload = () => this.applySkin(canvasFromImage(img)); img.src = png; }
  }
  applySkin(canvas) { this.model.setCanvas(canvas); }

  // ---------- 场景 ----------
  makeSky() {
    this.sky = new Sky(this.scene);
    this.post = new Post(this.renderer);
    this.fx = {
      fire: new PointFX(this.scene, { max: 1600 }),
      smoke: new PointFX(this.scene, { max: 900, additive: false }),
      debris: new PointFX(this.scene, { max: 600, additive: false, square: true }),
    };
    // 只有火箭 (标准材质) 吃这些灯光; 方块世界自带烘焙光照
    const sd = this.sky.u.uSunDir.value;
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 3.2); this.sunLight.position.copy(sd).multiplyScalar(100); this.scene.add(this.sunLight);
    this.scene.add(new THREE.HemisphereLight(0xbfdfff, 0x6a5a48, 0.9));
    this.time = 0;
    let q = 'high'; try { q = localStorage.getItem('rockets_quality') || 'high'; } catch (e) { /* 忽略 */ }
    this.quality = q; if (q !== 'high') this.post.setQuality(q);
    this._fps = { n: 0, t: 0, low: 0 };
  }
  setQuality(q) {
    this.quality = q; this.post.setQuality(q); this.resize();
    try { localStorage.setItem('rockets_quality', q); } catch (e) { /* 忽略 */ }
    const n = { high: '高', medium: '中', low: '低' }[q]; const b = $('p-quality'); if (b) b.textContent = '🎞 画质: ' + n;
  }
  cycleQuality() { this.setQuality({ high: 'medium', medium: 'low', low: 'high' }[this.quality]); }
  // 自动降画质: 连续几秒帧率太低就降一档
  watchFps(dt) {
    if (this._noAuto === undefined) this._noAuto = new URLSearchParams(location.search).has('noauto');
    if (this._noAuto) return;
    const f = this._fps; f.n++; f.t += dt;
    if (f.t >= 2) {
      const fps = f.n / f.t; f.n = 0; f.t = 0;
      if (fps < 22 && this.quality !== 'low') { if (++f.low >= 2) { f.low = 0; this.setQuality(this.quality === 'high' ? 'medium' : 'low'); this.toast('帧率偏低,已自动降低画质 (暂停菜单里可以改)', 3200); } } else f.low = 0;
    }
  }
  // 黑屏淡入 (切换场景时遮住硬切)
  fadeIn(ms = 900) { const e = $('fade'); e.style.transition = 'none'; e.style.opacity = 1; void e.offsetWidth; e.style.transition = `opacity ${ms}ms ease`; e.style.opacity = 0; }
  fade(v) { const e = $('fade'); e.style.transition = 'opacity .45s ease'; e.style.opacity = v; }
  // 方块碎屑
  breakFX(x, y, z, key, n = 22) {
    const c = blockColor(key), d = this.fx.debris;
    for (let i = 0; i < n; i++) {
      const k = 0.75 + Math.random() * 0.5;
      d.emit(x + 0.2 + Math.random() * 0.6, y + 0.2 + Math.random() * 0.6, z + 0.2 + Math.random() * 0.6, (Math.random() - 0.5) * 5, Math.random() * 4 + 1, (Math.random() - 0.5) * 5, 0.5 + Math.random() * 0.5, 0.16, 0.1, [c[0] * k, c[1] * k, c[2] * k], [c[0] * k * 0.7, c[1] * k * 0.7, c[2] * k * 0.7], 1, 0.4, 22);
    }
  }
  // 每帧: 天空跟随相机、粒子更新、返回后处理渲染
  // (旧注释位置) 每帧: 天空跟随相机、粒子更新、返回后处理渲染
  drawScene(scene, camera, dt) {
    const h = this.renderer.domElement.clientHeight || innerHeight;
    for (const f of Object.values(this.fx)) { f.setView(camera, h); f.update(dt); }
    this.post.render(scene, camera, dt);
  }

  loadPlanet(id) {
    const planet = PLANETS[id];
    this.planetId = id; this.planet = planet; if (this.drops) this.drops.clearPlanetView();
    if (this.worldRenderer) this.worldRenderer.dispose();
    if (!this.worlds[id]) {
      const w = new World(planet);
      w.generating = true; this.ensurePad(w); w.generating = false;
      if (this.pendingMods[id]) { w.applyMods(this.pendingMods[id], this.pendingSizes[id]); delete this.pendingMods[id]; delete this.pendingSizes[id]; }
      this.worlds[id] = w;
    }
    this.world = this.worlds[id];
    this.world.onEdit = (x, y, z, bid) => { if (this.net) this.net.queueBlock(id, x, y, z, bid); };
    this.worldRenderer = new WorldRenderer(this.scene, this.world);
    this.worldRenderer.hooks = { scan: scanRocket, build: (rel) => { const g = buildRocketMesh(rel); for (const e of g.userData.engines) e.outer.visible = e.inner.visible = e.glow.visible = false; return g; }, anim: (g, t) => setFlames(g, 0, t) };
    if (!this.player) this.player = new Player(this.world, this.camera); else this.player.setWorld(this.world);
    this.restoreSky();
    if (this.mobs && !this.demo) this.mobs.populate();
  }
  restoreSky() {
    const planet = this.planet;
    this.scene.background = null;
    this.sky.setPlanet(planet.id);
    this.scene.fog = new THREE.Fog(this.sky.hor.clone(), planet.fogNear, planet.fogFar);
    const day = planet.sun > 0.05 || planet.atmosphere < 0.5;
    this.sunLight.intensity = day ? 3.2 * Math.max(0.4, Math.min(1.4, planet.sun)) : 1.6;
    this.post.bloomBase = planet.id === 'venus' ? 0.6 : 0.4;
    if (this.mode !== 'menu') { sfx.setMood(planet.id); sfx.setAmbience(planet.id); }
  }
  // 非地球星球需要在出生点旁建一个发射台
  ensurePad(world) {
    if (world.pad) return;
    const px = Math.floor(world.spawn.x) + 6, pz = Math.floor(world.spawn.z) - 2;
    let y = 0;
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) y = Math.max(y, world.surfaceY(px + dx, pz + dz));
    const base = world.baseStone || B.stone;
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      for (let yy = world.surfaceY(px + dx, pz + dz) + 1; yy < y; yy++) world.set(px + dx, yy, pz + dz, base);
      for (let yy = y + 1; yy < y + 26; yy++) world.set(px + dx, yy, pz + dz, B.air);
      world.set(px + dx, y, pz + dz, B.pad);
    }
    world.pad = { x: px, y, z: pz };
  }
  placeRocket(world, rel) { const p = world.pad; for (const r of rel) world.set(p.x + r.dx, p.y + r.dy, p.z + r.dz, r.id); }

  // ---------- 界面 ----------
  bindUI() {
    $('title').textContent = T.title; $('subtitle').textContent = T.subtitle;
    $('btn-start').textContent = T.start;
    $('controls').innerHTML = T.controls.map((c) => `<li>${c}</li>`).join('');
    $('pause-text').textContent = T.resume;
    $('btn-start').onclick = () => { this.newMode = 'survival'; this.openWorlds(); };
    $('btn-creative').onclick = () => { this.newMode = 'creative'; this.openWorlds(); };
    $('mode-survival').onclick = () => { this.newMode = 'survival'; this.renderWorlds(); };
    $('mode-creative').onclick = () => { this.newMode = 'creative'; this.renderWorlds(); };
    $('worlds-back').onclick = () => { $('worlds').classList.add('hidden'); $('menu').classList.remove('hidden'); };
    $('btn-mp').onclick = () => this.openMp();
    $('mp-back').onclick = () => { $('mp').classList.add('hidden'); $('menu').classList.remove('hidden'); };
    $('mp-join').onclick = () => this.joinRoom();
    $('mp-rand').onclick = () => { $('mp-room').value = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join(''); };
    $('chatbox').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.closeChat(true); } else if (e.key === 'Escape') { e.preventDefault(); this.closeChat(false); } });
    $('p-pvp').onclick = () => { if (this.net) { this.net.pvp = !this.net.pvp; this.net.hello(false); this.updateMpBadge(); } };
    $('p-invite').onclick = () => {
      if (!this.net) return; const u = `${location.origin}/?room=${this.net.room}`;
      try { navigator.clipboard.writeText(u); this.toast('邀请链接已复制: ' + u, 4000); } catch (e) { this.toast(u, 8000); }
    };
    $('btn-help').onclick = () => this.openHelp('basic');
    $('help-btn').onclick = () => this.openHelp(this.helpTopicFor());
    $('help-x').onclick = () => this.closeHelp();
    document.addEventListener('click', (e) => { const h = e.target.closest('[data-help]'); if (h) this.openHelp(h.dataset.help); });
    $('btn-demo').textContent = T.demo; $('btn-demo').onclick = () => this.startDemo();
    $('demo-exit').onclick = () => location.reload();
    $('btn-quick').textContent = T.quick; $('btn-quick').onclick = () => this.start(false, true);
    $('btn-continue').textContent = T.cont;
    addEventListener('beforeunload', () => { this.save(); if (this.net) this.net.close(); });
    addEventListener('pagehide', () => this.save());
    addEventListener('blur', () => this.save());
    const wake = () => { if (!sfx.ready) { sfx.init(); if (this.mode === 'menu') { sfx.setMood('menu'); sfx.setAmbience('menu'); } } };
    addEventListener('pointerdown', wake); addEventListener('keydown', wake);
    document.addEventListener('click', (e) => { if (e.target.closest('button, .slot, .bk, .dst')) sfx.click(); }, true);
    let lastHover = null;
    document.addEventListener('mouseover', (e) => { const b = e.target.closest('button'); if (b && b !== lastHover) { lastHover = b; sfx.hover(); } else if (!b) lastHover = null; });
    $('p-quality').onclick = () => this.cycleQuality();
    $('map-show').onclick = () => this.toggleMap(false);
    try { if (localStorage.getItem('rockets_hidemap') === '1') $('hud').classList.add('nomap'); } catch (e) { /* 忽略 */ }
    $('p-music').onclick = () => { const on = sfx.toggleMusic(); $('p-music').textContent = '🎵 音乐: ' + (on ? '开' : '关'); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    $('p-resume').addEventListener('mousedown', (e) => { e.preventDefault(); this.resumeFromPause(e.button); });
    $('p-save').onclick = () => {
      const ok = ['play', 'pause', 'ui'].includes(this.mode) && !this.noSave && !this.menuOpen;
      if (ok) this.save();
      $('p-save').textContent = ok ? '✔ 已保存' : '现在不能保存 (太空 / 试玩中),降落后会自动保存';
      setTimeout(() => { $('p-save').textContent = '💾 保存进度'; }, 2200);
    };
    $('p-help').onclick = () => this.openHelp('basic');
    $('p-menu').onclick = () => this.leaveToMenu();
    $('p-new').onclick = () => this.newWorld();
    $('btn-respawn').onclick = () => this.respawn();

    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      if (locked) { this.mode = 'play'; $('pause').classList.add('hidden'); this.applyHeld(); }
      else if (this.mode === 'play' && !this.helpOpen) { this.mode = 'pause'; $('pause').classList.remove('hidden'); this.mouse.left = this.mouse.right = false; }
    });
    addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {      // 在输入框里打字: 不触发游戏快捷键
        if (e.code === 'Escape') { if (this.helpOpen) this.closeHelp(); else if (this.chatOpen) this.closeChat(false); }
        return;
      }
      if (e.code === 'Enter' && this.net && this.mode === 'play') { e.preventDefault(); this.openChat(); return; }
      if (e.code === 'Space' && this.creative && this.mode === 'play' && !e.repeat) { const now = performance.now(); if (now - (this._spT || 0) < 300) { this.player.fly = !this.player.fly; this.toast(this.player.fly ? '🕊 飞行: 开 (空格上升 / Shift 下降,再双击空格关闭)' : '飞行: 关', 1800); } this._spT = now; }
      this.player.keys[e.code] = true;
      if (this.helpOpen) { if (e.code === 'Escape' || e.code === 'KeyH' || e.code === 'F1') { e.preventDefault(); this.closeHelp(); } return; }
      if ((e.code === 'KeyH' || e.code === 'F1') && ['play', 'pause', 'ui', 'space', 'ascent', 'descent'].includes(this.mode)) { e.preventDefault(); this.openHelp(this.helpTopicFor()); return; }
      if (this.mode === 'ui') {
        if (e.code === 'KeyE' || e.code === 'Escape') { e.preventDefault(); this.closeUI(); }
        return;
      }
      if ((e.code === 'F5' || e.code === 'Tab') && ['ascent', 'descent'].includes(this.mode) && !this.demo) { e.preventDefault(); this.cine.toggleView(); return; }
      if (e.code === 'Escape') {
        if (this.demo) { location.reload(); return; }
        if (this.mode === 'pause' && !$('pause').classList.contains('hidden')) { e.preventDefault(); this.resumeFromPause(0); return; }
        if (this.mode === 'play' && this.noLock) { this.mode = 'pause'; this.mouse.left = this.mouse.right = false; $('pause').classList.remove('hidden'); return; }
        if (['space', 'ascent', 'descent'].includes(this.mode)) { e.preventDefault(); if (this.menuOpen) this.resumeFromPause(0); else this.openPauseMenu(); return; }
      }
      if (e.code === 'KeyN' && (this.mode === 'space' || this.mode === 'play')) { this.toggleMap(); return; }
      if (this.mode === 'space') { this.spaceKey(e); return; }
      if (this.mode !== 'play') return;
      if (e.code === 'KeyE') { e.preventDefault(); this.openUI(this.creative ? 'creative' : 'inventory'); return; }
      if (e.code === 'KeyG') { e.preventDefault(); this.dropHeld(e.shiftKey); return; }
      if (e.code === 'KeyM') this.toast(sfx.toggleMute() ? '🔇' : '🔊');
      if (e.code === 'KeyL' && this.hit && BLOCKS[this.hit.id].key === 'pad') { e.preventDefault(); this.openAssembly(); return; }
      if (e.code === 'KeyL' && this.hit && ROCKET_KEYS.has(BLOCKS[this.hit.id].key)) { e.preventDefault(); this.openLaunch(this.hit); return; }
      if (e.code === 'KeyQ') { this.showQuests = !this.showQuests; this.renderQuests(); }
      if (/^Digit[1-9]$/.test(e.code)) this.select(+e.code.slice(5) - 1);
      if (e.code === 'F5') { e.preventDefault(); this.third = (this.third + 1) % 3; }
      if (e.code === 'KeyF' && new URLSearchParams(location.search).has('creative')) this.player.fly = !this.player.fly;
    });
    addEventListener('keyup', (e) => { this.player.keys[e.code] = false; });
    addEventListener('mousemove', (e) => {
      if (this.mode !== 'play' || this.helpOpen) return;
      this.player.yaw -= e.movementX * 0.0024;
      this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch - e.movementY * 0.0024));
    });
    addEventListener('mousedown', (e) => { if (this.mode !== 'play' || this.helpOpen) return; if (e.button === 0) this.mouse.left = true; if (e.button === 2) { this.mouse.right = true; this.placeCooldown = 0; } });
    addEventListener('mouseup', (e) => { this.heldBtn = -1; if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { if (this.mode === 'play' && !this.helpOpen) this.select((this.selected + (e.deltaY > 0 ? 1 : 8)) % 9); });
    this.inv.onChange = () => this.renderHotbar();
    this.renderHotbar();
  }

  lockPointer() {
    if (this.touch) return;
    try { const r = this.canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* 需要用户手势 */ }
  }

  // ---------- 星际路线: 解锁 ----------
  isUnlocked(id) {
    if (this.unlockAll || id === 'earth') return true;
    const need = UNLOCK[id]; if (!need) return false;
    return need.every((p) => this.stats.keys && this.stats.keys[p]);
  }
  lockReason(id) {
    const need = (UNLOCK[id] || []).filter((p) => !(this.stats.keys && this.stats.keys[p]));
    return need.map((p) => PLANETS[p].name).join('、') || '—';
  }
  onKeyItem(planetId, fromNet = false) {
    if (!this.stats.keys) this.stats.keys = {};
    if (this.stats.keys[planetId]) return;
    this.stats.keys[planetId] = true;
    if (this.net && !fromNet) this.net.sendKey(planetId);
    const nxt = ORDER.filter((q) => (UNLOCK[q] || []).includes(planetId));
    const opened = nxt.filter((q) => this.isUnlocked(q)).map((q) => PLANETS[q].name);
    const waiting = nxt.filter((q) => !this.isUnlocked(q)).map((q) => `${PLANETS[q].name} (还需完成 ${this.lockReason(q)})`);
    let msg = `★ ${PLANETS[planetId].name} 完成!`;
    if (opened.length) msg += ` 已解锁: ${opened.join('、')}`;
    if (waiting.length) msg += `  ${waiting.join('、')}`;
    if (!nxt.length) msg += ' 你走到了太阳系的尽头!';
    this.toast(msg, 9000); sfx.quest(); this.save();
    if (ORDER.every((q) => this.stats.keys[q]) && !this.stats.won) { this.stats.won = true; setTimeout(() => this.showVictory(), 2500); }
  }
  // 通关: 7 颗星球的 ★ 都拿到了
  showVictory() {
    const s = this.stats, sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0), mins = Math.round((s.playSec || 0) / 60);
    const box = $('victory');
    box.innerHTML = `<div class="vbox"><div class="vstar">🏆</div><h1>你征服了太阳系!</h1><p>从一块草地出发,拿到了 7 颗星球的 ★ 关键物品</p>
      <div class="vstats"><div><b>${mins}</b><span>分钟</span></div><div><b>${sum(s.mined)}</b><span>挖掉的方块</span></div><div><b>${sum(s.crafted)}</b><span>做出的东西</span></div><div><b>${s.launched || 0}</b><span>次发射</span></div><div><b>${Object.keys(s.visited || {}).length}</b><span>到过的星球</span></div></div>
      ${this.net ? '<p class="vteam">这是全队一起完成的!</p>' : ''}
      <div class="btnrow"><button id="v-share" class="big">📋 复制战绩</button><button id="v-close" class="big alt">继续探索</button></div></div>`;
    box.classList.remove('hidden'); sfx.quest(); this.mouse.left = this.mouse.right = false; document.exitPointerLock && document.exitPointerLock();
    $('v-close').onclick = () => { box.classList.add('hidden'); this.lockPointer(); };
    $('v-share').onclick = () => { const t = `🚀 我在《火箭太空探险》里通关了太阳系! 用时 ${mins} 分钟,挖了 ${sum(s.mined)} 个方块,发射 ${s.launched || 0} 次。`; try { navigator.clipboard.writeText(t); this.toast('已复制!'); } catch (e) { this.toast(t, 6000); } };
  }

  // ---------- 玩法手册 ----------
  helpTopicFor() {
    if (!$('launch').classList.contains('hidden')) return 'launch';
    if (this.mode === 'ui') return this.ui.kind === 'furnace' ? 'furnace' : 'craft';
    if (this.mode === 'space') return 'space';
    return 'basic';
  }
  openHelp(topic = 'basic') {
    this.helpOpen = true; this.mouse.left = this.mouse.right = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const t = HELP.find((h) => h.id === topic) || HELP[0];
    $('help-nav').innerHTML = HELP.map((h) => `<button data-t="${h.id}" class="${h.id === t.id ? 'on' : ''}">${h.title}</button>`).join('');
    $('help-nav').onclick = (e) => { const b = e.target.closest('button'); if (b) this.openHelp(b.dataset.t); };
    $('help-body').innerHTML = `<h2>${t.title}</h2>${t.html}`;
    $('help-body').scrollTop = 0;
    if (t.after) t.after($('help-body'));
    $('help').classList.remove('hidden');
  }
  closeHelp() {
    this.helpOpen = false; $('help').classList.add('hidden');
    if (this.mode === 'play' && !this.noLock) {
      this.mode = 'pause'; this.lockPointer();
      setTimeout(() => { if (this.mode === 'pause' && document.pointerLockElement !== this.canvas) $('pause').classList.remove('hidden'); }, 250);
    }
  }

  // ---------- 联机 ----------
  openMp() {
    let saved = {}; try { saved = JSON.parse(localStorage.getItem('rockets_mp') || '{}'); } catch (e) { /* 忽略 */ }
    $('mp-name').value = saved.name || ('玩家' + Math.floor(Math.random() * 900 + 100));
    $('mp-room').value = saved.room || ''; $('mp-mode').value = saved.mode || 'coop'; $('mp-kind').value = saved.kind || 'online';
    $('mp-url').value = saved.url && !/supabase/.test(saved.url) ? saved.url : ''; $('mp-key').value = saved.key || ''; $('mp-msg').textContent = '';
    $('menu').classList.add('hidden'); $('mp').classList.remove('hidden');
  }
  async joinRoom() {
    const name = $('mp-name').value.trim() || '玩家', kind = $('mp-kind').value, mode = $('mp-mode').value;
    let room = $('mp-room').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!room) { room = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join(''); $('mp-room').value = room; }
    try { localStorage.setItem('rockets_mp', JSON.stringify({ name, room, mode, kind, url: $('mp-url').value.trim(), key: $('mp-key').value.trim() })); } catch (e) { /* 忽略 */ }
    $('mp-msg').textContent = '正在连接…'; $('mp-join').disabled = true;
    try {
      const net = new Net(this, { kind, room, name, pvp: mode === 'pvp', url: $('mp-url').value.trim(), key: $('mp-key').value.trim() });
      await net.connect();
      this.net = net;
    } catch (e) {
      $('mp-msg').textContent = '连不上: ' + (e && e.message ? e.message : e) + (kind === 'online' ? ' — 可以先选“本机测试”试试。' : '');
      $('mp-join').disabled = false; return;
    }
    $('mp-join').disabled = false; $('mp').classList.add('hidden');
    await this.start(false, false, true);
    this.net.announce();
    this.chatLine('', `已加入房间 ${room} (${mode === 'pvp' ? '对战' : '合作'}模式)。把房间号告诉朋友。按 Enter 聊天`, true);
  }
  chatLine(name, text, sys = false) {
    const log = $('chatlog'); if (!log) return;
    const d = document.createElement('div'); if (sys) d.className = 'sys';
    d.textContent = sys ? text : `${name}: ${text}`; log.appendChild(d);
    while (log.children.length > 8) log.removeChild(log.firstChild);
    setTimeout(() => { if (d.parentNode && !this.chatOpen) d.remove(); }, 14500);
  }
  openChat() {
    if (!this.net || this.mode !== 'play') return;
    this.chatOpen = true; this.mode = 'ui'; this.mouse.left = this.mouse.right = false;
    document.exitPointerLock(); $('chat').classList.add('open');
    const box = $('chatbox'); box.classList.remove('hidden'); box.value = ''; setTimeout(() => box.focus(), 30);
  }
  closeChat(send) {
    const box = $('chatbox'), text = box.value.trim();
    if (send && text && this.net) { this.net.sendChat(text); this.chatLine(this.net.name, text); }
    box.classList.add('hidden'); box.blur(); $('chat').classList.remove('open'); this.chatOpen = false;
    if (this.noLock) { this.mode = 'play'; return; }
    this.mode = 'pause'; this.lockPointer();
    setTimeout(() => { if (this.mode === 'pause' && document.pointerLockElement !== this.canvas) $('pause').classList.remove('hidden'); }, 200);
  }
  updateMpBadge() {
    const b = $('mp-badge'); if (!b || !this.net) return;
    const n = this.net.peers.size + 1;
    const txt = `👥 房间 ${this.net.room} · ${n} 人 · ${this.net.pvp ? '⚔ 对战' : '🤝 合作'}`;
    if (b.textContent !== txt) b.textContent = txt; b.classList.remove('hidden');
    const list = [`<b>${this.net.name}</b> (你) — ${PLANETS[this.planetId].name}`, ...[...this.net.peers.values()].map((p) => `${p.name} — ${PLANETS[p.planet] ? PLANETS[p.planet].name : ''}${p.pvp ? ' ⚔' : ''}`)].join('<br>');
    if (this._plist !== list) { this._plist = list; $('p-players').innerHTML = '房间成员:<br>' + list; }
    $('p-invite').classList.remove('hidden'); $('p-pvp').classList.remove('hidden'); $('p-pvp').textContent = this.net.pvp ? '⚔ 对战: 开 (点这里关闭)' : '🤝 合作: 对战已关 (点这里开启对战)';
  }

  // ---------- 驾驶舱第一人称 ----------
  setCockpit(on) {
    this.cockpitOn = !!on; $('cockpit').classList.toggle('hidden', !on);
    if (!on) { $('cockpit').style.transform = ''; $('cp-glow').style.opacity = 0; }
  }
  setCockpitHud(d) {
    if (!this.cockpitOn) return;
    const items = d.items || [['高度', Math.round(d.alt) + ' m'], ['速度', Math.round(d.spd * 3.6) + ' km/h'], ['过载', d.g.toFixed(1) + ' G', d.g > 2.2], [d.t !== null && d.t !== undefined ? '发射倒计时' : '主引擎', d.t !== null && d.t !== undefined ? 'T-' + d.t.toFixed(1) : (d.power > 0.1 ? '点火' : '待机')]];
    const html = items.map(([l, v, w]) => `<div class="gg ${w ? 'warn' : ''}"><small>${l}</small><b>${v}</b></div>`).join('');
    const dash = $('cp-dash'); if (dash.innerHTML !== html) dash.innerHTML = html;
    const sh = d.shake || 0;
    $('cockpit').style.transform = sh > 0.01 ? `translate(${(Math.random() - 0.5) * sh * 14}px, ${(Math.random() - 0.5) * sh * 14}px)` : '';
    $('cp-glow').style.opacity = Math.min(1, (d.power || 0) * (0.55 + Math.random() * 0.45));
  }

  // ---------- 丢东西 (和队友互相给东西) ----------
  dropHeld(all = false) {
    if (this.mode !== 'play') return;
    const i = this.selected, sl = this.inv.slots[i]; if (!sl) return;
    const n = all ? sl.count : 1, dur = sl.dur, item = sl.item;
    this.inv.takeFrom(i, n); this.renderHotbar();
    this.dropStack(item, n, dur);
    this.toast(`丢出 ${n} × ${itemName(item)}`, 900);
  }
  dropStack(item, n, dur) {
    const p = this.player, dir = new THREE.Vector3(-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch));
    this.drops.spawn({ item, count: n, dur, x: p.pos.x + dir.x * 0.6, y: p.pos.y + 1.45 + dir.y * 0.4, z: p.pos.z + dir.z * 0.6, vx: dir.x * 5, vy: dir.y * 4 + 2.5, vz: dir.z * 5 });
    sfx.place('dirt');
  }
  // ---------- 手机按钮 ----------
  touchPause() {
    if (this.mode === 'play') { this.mode = 'pause'; this.mouse.left = this.mouse.right = false; $('pause').classList.remove('hidden'); }
    else if (this.mode === 'pause') this.resumeFromPause(0);
    else if (this.mode === 'ui') this.closeUI();
    else if (['space', 'ascent', 'descent'].includes(this.mode)) { if (this.menuOpen) this.resumeFromPause(0); else this.openPauseMenu(); }
  }
  touchView() {
    if (this.mode === 'play') { this.third = (this.third + 1) % 3; this.toast(['视角: 第一人称', '视角: 背后', '视角: 正面'][this.third], 1200); }
    else if (['ascent', 'descent'].includes(this.mode)) this.cine.toggleView();
    else if (this.mode === 'space') this.spaceKey({ code: 'Tab', preventDefault() {} });
  }
  // ---------- 暂停菜单 (Esc) ----------
  resumeFromPause(btn = 0) {
    if (this.menuOpen) { this.menuOpen = false; $('pause').classList.add('hidden'); return; }   // 太空 / 过场中的暂停
    if (this.noLock) { this.mode = 'play'; $('pause').classList.add('hidden'); return; }
    this.heldBtn = btn;                                  // 记住按下的键: 恢复后直接开始挖
    this.lockPointer();
    setTimeout(() => {
      if (this.mode !== 'pause' || document.pointerLockElement === this.canvas) return;
      this.noLock = true; this.mode = 'play'; $('pause').classList.add('hidden');
      this.applyHeld();
      this.toast('无法锁定鼠标 — 用方向键 ↑↓←→ 转动视角,Esc 暂停');
    }, 350);
  }
  openPauseMenu() {            // 用于太空 / 升空 / 降落: 暂停画面并显示菜单
    this.menuOpen = true; this.mouse.left = this.mouse.right = false;
    if (document.pointerLockElement) document.exitPointerLock();
    $('pause').classList.remove('hidden');
  }
  leaveToMenu() {
    if (this.mode === 'space' || this.mode === 'ascent' || this.mode === 'descent') this.toast('飞行中离开: 会回到上一次的存档');
    this.save();
    location.reload();         // 回到主菜单 (存档里有进度,可以点“继续游戏”)
  }
  newWorld() {
    if (!this._confirmNewW) {
      this._confirmNewW = true; $('p-new').textContent = '⚠ 再点一次: 删除当前存档,重新开始';
      setTimeout(() => { this._confirmNewW = false; $('p-new').textContent = '🌍 新建世界'; }, 4000); return;
    }
    this.noSave = true;        // 关页面时不要再把旧世界存回去
    try { localStorage.removeItem(this.slotKey(this.slot || 1)); localStorage.removeItem('rockets_meta_' + (this.slot || 1)); sessionStorage.setItem('rockets_autostart', 'slot:' + (this.slot || 1)); } catch (e) { /* 忽略 */ }
    location.reload();
  }

  // 恢复游戏时,如果鼠标键还按着,就继续挖/放
  applyHeld() {
    if (this.heldBtn === 0) this.mouse.left = true;
    if (this.heldBtn === 2) { this.mouse.right = true; this.placeCooldown = 0; }
  }

  select(i) {
    this.selected = i; this.renderHotbar();
    const s = this.inv.slots[i]; if (s) this.toast(itemName(s.item));
  }

  openUI(kind, furnaceKey) {
    this.mode = 'ui'; this.mouse.left = this.mouse.right = false; sfx.open();
    document.exitPointerLock();
    this.ui.show(kind, furnaceKey);
  }
  closeUI() {
    sfx.close(); this.ui.hide(); this.renderHotbar();
    $('launch').classList.add('hidden'); $('assembly').classList.add('hidden'); this.scan = null; this.save();
    if (this.noLock) { this.mode = 'play'; return; }
    this.mode = 'pause';
    this.lockPointer();
    setTimeout(() => { if (this.mode === 'pause' && document.pointerLockElement !== this.canvas) $('pause').classList.remove('hidden'); }, 200);
  }

  renderHotbar() {
    const hb = $('hotbar');
    hb.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const s = this.inv.slots[i];
      const d = document.createElement('div');
      d.className = 'slot' + (i === this.selected ? ' sel' : '');
      d.onclick = () => { if (this.mode === 'play') this.select(i); };
      if (s) d.innerHTML = `<img src="${itemIcon(s.item)}" alt=""><span class="n">${s.count > 1 ? s.count : ''}</span>` +
        (s.dur !== undefined ? `<span class="dur"><i style="width:${(s.dur / ITEMS[s.item].dur) * 100}%"></i></span>` : '');
      hb.appendChild(d);
    }
  }

  toast(text, ms = 1600) {
    const t = $('toast'); t.textContent = text; t.style.opacity = 1;
    clearTimeout(this._tt); this._tt = setTimeout(() => (t.style.opacity = 0), ms);
  }

  async start(cont = false, quick = false, mp = false) {
    sfx.init(); this.removeMenuRocket(); sfx.setMood(this.planetId); sfx.setAmbience(this.planetId);
    let loaded = null;
    if (!quick && !mp) {
      this.slot = this.slot || 1;
      try { loaded = JSON.parse(localStorage.getItem(this.slotKey(this.slot))); } catch (e) { loaded = null; }
      cont = !!loaded;
    }
    this.creative = !quick && !mp && (cont && loaded ? !!loaded.creative : this.newMode === 'creative');
    if (cont && loaded) { try { this.applySave(loaded); } catch (e) { console.error(e); cont = false; } }
    if (quick) { this.noSave = true; this.quickGuide = true; this.unlockAll = true; }
    if (mp) this.noSave = true;                // 联机时不覆盖你的单人存档
    $('menu').classList.add('hidden'); $('worlds').classList.add('hidden');
    $('loading').classList.remove('hidden');
    $('loading-text').textContent = T.loading;
    this.mode = 'loading';
    await new Promise((r) => {
      const step = () => {
        this.worldRenderer.update(this.player.pos.x, this.player.pos.z, 6);
        $('loading-bar').style.width = this.worldRenderer.progress * 100 + '%';
        if (this.worldRenderer.dirty.size) requestAnimationFrame(step); else r();
      };
      step();
    });
    $('loading').classList.add('hidden');
    $('hud').classList.remove('hidden');
    if (quick) this.setupQuick();
    if (!cont && !quick && !mp && new URLSearchParams(location.search).has('creative')) {
      for (const k of ['planks', 'table', 'furnace', 'log', 'glass', 'cobble', 'coal', 'iron_ore', 'copper_ore', 'sand']) this.inv.add(k, 64);
      for (const k of ['iron_pickaxe', 'iron_axe', 'iron_shovel']) this.inv.add(k, 1);
    }
    document.body.classList.toggle('creative-on', !!this.creative);
    if (this.creative) this.setupCreative(!cont);
    this.toast(this.creative ? '🎨 创造模式: 方块无限,双击空格飞行,按 E 打开创造背包' : quick ? T.hint.quick : cont ? T.hint.cont : T.hint.start, quick || this.creative ? 7000 : 1600);
    if (this.touch) { this.mode = 'play'; $('pause').classList.add('hidden'); return; }
    this.mode = 'pause';
    $('pause').classList.remove('hidden');
    this.lockPointer();
    this.save();                // 新世界一进来就先存一份
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    if (this.post) this.post.resize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.space) { this.space.camera.aspect = w / h; this.space.camera.updateProjectionMatrix(); }
  }

  // ---------- 交互 ----------
  handleInteraction(dt) {
    const p = this.player;
    const hit = p.raycast(6);
    this.hit = hit;
    // 目标方块线框
    if (!this.outline) {
      this.outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
      this.scene.add(this.outline);
    }
    this.outline.visible = !!hit;
    const tg = $('tgt');
    if (tg) {
      if (hit) {
        const d = BLOCKS[hit.id], tools = { pickaxe: '镐', axe: '斧', shovel: '铲' }, lv = ['', '木', '石', '铁'];
        const tool = d.tool ? `${lv[d.need] || ''}${tools[d.tool]}` : '徒手';
        const txt = `${d.name} · ${d.hardness === Infinity ? '挖不动' : '用 ' + tool + (d.keyFor ? ' · ★关键物品' : '')}`;
        if (tg.textContent !== txt) tg.textContent = txt; tg.style.display = 'block';
      } else tg.style.display = 'none';
    }
    if (hit) this.outline.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);

    // 攻击生物 / 其他玩家 (对着它们按左键)
    this.attackCd = Math.max(0, this.attackCd - dt);
    let attacking = false;
    if (this.mouse.left && ((this.mobs && this.mobs.list.length) || this.net)) {
      const eye = p.eye, dirv = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ'));
      const mt = this.mobs ? this.mobs.pick(eye, dirv, 3.8) : null, pt = this.net ? this.net.pick(eye, dirv, 3.8) : null;
      const bd = hit ? Math.hypot(hit.x + 0.5 - eye.x, hit.y + 0.5 - eye.y, hit.z + 0.5 - eye.z) - 0.5 : 99;
      const held = this.inv.slots[this.selected], hi = held && ITEMS[held.item].dmg ? ITEMS[held.item] : null;
      if (pt && pt.dist < bd && (!mt || pt.dist < mt.dist)) {
        attacking = true;
        if (this.attackCd <= 0) {
          this.attackCd = 0.5; this.hand.hit(); sfx.break();
          if (this.net.pvp && pt.peer.pvp) { this.net.sendHit(pt.peer.id, hi ? hi.dmg : 1.5); if (hi) this.inv.damage(this.selected, 1); }
          else this.toast(this.net.pvp ? '对方没有开对战' : '现在是合作模式,不能攻击队友 (暂停菜单里可以开对战)', 1800);
        }
      } else if (mt && mt.dist < bd) {
        attacking = true;
        if (this.attackCd <= 0) {
          this.attackCd = 0.5;
          this.mobs.hit(mt.mob, hi ? hi.dmg : 1.5, p.pos); sfx.break();
          if (hi) this.inv.damage(this.selected, 1);
        }
      }
    }
    // 挖掘
    const wrap = $('break-wrap'), bar = $('break-bar');
    if (this.mouse.left && hit && !attacking) {
      const same = this.mining && this.mining.x === hit.x && this.mining.y === hit.y && this.mining.z === hit.z;
      if (!same) this.mining = { x: hit.x, y: hit.y, z: hit.z, t: 0 };
      const def = BLOCKS[hit.id];
      const held = this.inv.slots[this.selected];
      const ti = held && ITEMS[held.item].tool ? ITEMS[held.item] : null;
      const match = ti && ti.tool === def.tool;
      const tier = match ? ti.tier : 0;
      const harvest = Math.max(tier, 1) >= def.need;   // 徒手相当于 1 级: 石头、煤矿等不用镐也能拿到
      const mult = match ? [1, 2, 3.5, 6][tier] : 1;
      const slow = !match && def.need >= 1 ? 1.5 : 1;  // 该用工具却徒手: 慢一些
      let need = def.hardness === Infinity ? Infinity : (def.hardness * (harvest ? 0.32 : 0.8) * slow) / mult;   // 挖得快一倍多
      if (this.creative && def.hardness !== Infinity) need = 0.05;                                              // 创造模式: 一下就挖掉
      this.mining.t += dt;
      this._mineT = (this._mineT || 0) - dt;
      if (this._mineT <= 0) { this._mineT = 0.24; sfx.mine(blockSound(def.key)); this.breakFX(hit.x, hit.y, hit.z, def.key, 3); }
      wrap.style.display = 'block'; bar.style.width = Math.min(1, this.mining.t / need) * 100 + '%';
      if (this.mining.t >= need) {
        const fk = hit.x + ',' + hit.y + ',' + hit.z;
        if (def.key === 'furnace' && this.furnaces.has(fk)) {
          const f = this.furnaces.get(fk);
          for (const s of [f.inp, f.fuel, f.out]) if (s) this.inv.add(s.item, s.count);
          this.furnaces.delete(fk);
        }
        this.breakExtras(hit, def);
        this.world.set(hit.x, hit.y, hit.z, B.air);
        if (!this.creative) {
        this.stats.mined[def.key] = (this.stats.mined[def.key] || 0) + (harvest ? 1 : 0);
        if (harvest && def.keyFor) this.onKeyItem(def.keyFor);
        if (harvest && def.drop) { this.inv.add(def.drop, 1); this.toast('+1 ' + itemName(def.drop)); sfx.pickup(); }
        else if (!harvest) this.toast(UI.needTool);
        if (match) this.inv.damage(this.selected, 1);
        }
        this.mining = null; sfx.break(blockSound(def.key)); this.breakFX(hit.x, hit.y, hit.z, def.key, 26);
      }
    } else { this.mining = null; wrap.style.display = 'none'; }
    if (attacking) { this.mining = null; wrap.style.display = 'none'; }
    if (this.mouse.left && (attacking || (hit && this.mining))) { if (this.hand.swing < 0.05) this.hand.hit(); }

    // 使用 / 放置
    this.placeCooldown -= dt;
    // 手持 便携工作台 / 便携熔炉: 右键就能用,不用对着方块
    if (this.mouse.right && this.placeCooldown <= 0) {
      const hs = this.inv.slots[this.selected], sneakP = p.keys.ShiftLeft || p.keys.ShiftRight;
      if (hs && ITEMS[hs.item].food && this.health < 20) {
        this.mouse.right = false; this.placeCooldown = 0.5;
        this.health = Math.min(20, this.health + ITEMS[hs.item].food); this.inv.takeFrom(this.selected, 1); this.toast('🍖 好吃!生命恢复了'); sfx.beep(); return;
      }
      if (hs && ITEMS[hs.item].portable && !sneakP) {
        this.mouse.right = false; this.placeCooldown = 0.3;
        if (ITEMS[hs.item].portable === 'table') this.openUI('table');
        else { if (!this.furnaces.has('portable')) this.furnaces.set('portable', new Furnace()); this.openUI('furnace', 'portable'); }
        return;
      }
    }
    if (this.mouse.right && hit && this.placeCooldown <= 0) {
      this.placeCooldown = 0.22;
      const key = BLOCKS[hit.id].key;
      const sneak = p.keys.ShiftLeft || p.keys.ShiftRight;
      if (!sneak && (key === 'table' || key === 'furnace')) {
        this.mouse.right = false;
        if (key === 'table') this.openUI('table');
        else {
          const fk = hit.x + ',' + hit.y + ',' + hit.z;
          if (!this.furnaces.has(fk)) this.furnaces.set(fk, new Furnace());
          this.openUI('furnace', fk);
        }
        return;
      }
      if (!sneak && this.useShaped(hit)) { this.mouse.right = false; return; }
      if (!sneak && key === 'pad') { this.mouse.right = false; this.openAssembly(); return; }
      if (!sneak && key === 'cockpit') { this.mouse.right = false; this.openLaunch(hit); return; }
      const slot = this.inv.slots[this.selected];
      if (slot && ITEMS[slot.item].block !== undefined) this.placeBlock(hit, slot);
    }
  }

  // ---------- 创造模式 ----------
  setupCreative(isNew) {
    this.god = true; this.unlockAll = true; this.showQuests = false; this.renderQuests(); this.health = 20;
    if (isNew) {
      this.inv.slots.fill(null);
      const kit = [['planks', 64], ['oak_stairs', 64], ['oak_slab', 64], ['glass_pane', 64], ['oak_door', 16], ['torch', 64], ['oak_fence', 64], ['bed', 4], ['chest', 8],
        ['cobble', 64], ['stone_brick', 64], ['bricks', 64], ['log', 64], ['birch_planks', 64], ['spruce_planks', 64], ['ladder', 64], ['table', 4], ['furnace', 4],
        ['wool_white', 64], ['wool_red', 64], ['carpet_red', 64], ['carpet_white', 64], ['bookshelf', 64], ['glowstone', 64], ['sea_lantern', 64], ['poppy', 64], ['dandelion', 64],
        ['quartz_block', 64], ['sandstone', 64], ['glass', 64], ['glass_blue', 64], ['iron_door', 8], ['oak_trapdoor', 16], ['spruce_door', 16], ['tall_grass', 64], ['pumpkin', 64]];
      for (const [k, n] of kit) if (ITEMS[k]) this.inv.add(k, n);
      this.selected = 0;
    }
    this.renderHotbar();
  }
  // 在玩家面前自动盖一座小木屋 (带门、窗、屋顶、床、箱子、熔炉...)
  buildHouseHere() {
    const p = this.player, f = this.facingIdx(), [dx, dz] = FACING[f];
    const cx = Math.floor(p.pos.x + dx * 9), cz = Math.floor(p.pos.z + dz * 9);
    buildHouse(this.world, cx, cz, (f + 2) & 3, this);
    this.toast('🏠 房子盖好了!走进去看看吧 (右键开门)', 4000);
  }

  // ---------- 放置方块 (台阶、半砖、门、梯子...会按朝向和点击位置摆放) ----------
  facingIdx() {
    const fx = -Math.sin(this.player.yaw), fz = -Math.cos(this.player.yaw);
    return Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 1 : 3) : (fz > 0 ? 2 : 0);
  }
  afterPlace(def) {
    this.stats.placedBlocks = (this.stats.placedBlocks || 0) + 1;
    this.hand.place(); if (!this.creative) this.inv.takeFrom(this.selected, 1); sfx.place(blockSound(def.key));
  }
  placeBlock(hit, slot) {
    const p = this.player, w = this.world, def = BLOCKS[ITEMS[slot.item].block], fwd = this.facingIdx();
    const upper = hit.ny === -1 || (hit.ny === 0 && hit.py - Math.floor(hit.py) >= 0.5);
    // 半砖叠半砖 = 完整方块
    if (def.shape === 'slab' && SLAB_FULL[def.key]) {
      const hm = w.getMeta(hit.x, hit.y, hit.z);
      if (hit.id === def.id && ((hit.ny === 1 && !(hm & 1)) || (hit.ny === -1 && (hm & 1)))) { w.set(hit.x, hit.y, hit.z, B[SLAB_FULL[def.key]]); this.afterPlace(def); return; }
      const x0 = hit.x + hit.nx, y0 = hit.y + hit.ny, z0 = hit.z + hit.nz;
      if (w.get(x0, y0, z0) === def.id && ((w.getMeta(x0, y0, z0) & 1) !== (upper ? 1 : 0))) { w.set(x0, y0, z0, B[SLAB_FULL[def.key]]); this.afterPlace(def); return; }
    }
    const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
    const target = BLOCKS[w.get(x, y, z)];
    if (!(target.key === 'air' || target.liquid || target.shape === 'cross')) return;
    if (def.solid && p.intersectsBlock(x, y, z)) return;
    let meta = 0;
    switch (def.shape) {
      case 'stairs': meta = fwd | (upper ? 4 : 0); break;
      case 'slab': meta = upper ? 1 : 0; break;
      case 'trapdoor': meta = fwd | (upper ? 8 : 0); break;
      case 'door':
        if (BLOCKS[w.get(x, y + 1, z)].key !== 'air' && !BLOCKS[w.get(x, y + 1, z)].liquid) return;
        meta = fwd; w.set(x, y + 1, z, def.id | ((meta | 8) << 8)); break;
      case 'ladder': {                                   // 梯子要贴着墙: 墙在哪一侧就朝哪
        let f = hit.ny === 0 ? FACING.findIndex(([dx, dz]) => dx === -hit.nx && dz === -hit.nz) : -1;
        if (f < 0) f = FACING.findIndex(([dx, dz]) => BLOCKS[w.get(x + dx, y, z + dz)].opaque);
        if (f < 0) { this.toast('梯子要贴着墙放', 1400); return; }
        meta = f; break;
      }
      default: break;
    }
    if (target.key === 'lava') this.stats.placedLava++;
    if (target.key === 'nep_sea') this.stats.placedSea = (this.stats.placedSea || 0) + 1;
    w.set(x, y, z, def.id | (meta << 8));
    this.afterPlace(def);
  }
  // 右键: 开关门 / 活板门, 打开箱子
  useShaped(hit) {
    const w = this.world, def = BLOCKS[hit.id], meta = w.getMeta(hit.x, hit.y, hit.z);
    if (def.shape === 'door') {
      w.set(hit.x, hit.y, hit.z, def.id | ((meta ^ 4) << 8));
      const py = meta & 8 ? hit.y - 1 : hit.y + 1;
      if (w.get(hit.x, py, hit.z) === def.id) w.set(hit.x, py, hit.z, def.id | ((w.getMeta(hit.x, py, hit.z) ^ 4) << 8));
      sfx.place(def.key === 'iron_door' ? 'metal' : 'wood'); return true;
    }
    if (def.shape === 'trapdoor') { w.set(hit.x, hit.y, hit.z, def.id | ((meta ^ 4) << 8)); sfx.place('wood'); return true; }
    if (def.shape === 'chest') { this.openChest(hit.x + ',' + hit.y + ',' + hit.z); return true; }
    if (def.shape === 'bed') { this.toast('🛏 好舒服的床!(放在房子里当家具)', 1800); return true; }
    return false;
  }
  breakExtras(hit, def) {
    const w = this.world, meta = w.getMeta(hit.x, hit.y, hit.z);
    if (def.shape === 'door') { const py = meta & 8 ? hit.y - 1 : hit.y + 1; if (w.get(hit.x, py, hit.z) === def.id) w.set(hit.x, py, hit.z, B.air); }
    if (def.shape === 'chest') {
      const k = hit.x + ',' + hit.y + ',' + hit.z, items = this.chests.get(k);
      if (items) { if (!this.creative) for (const s of items) if (s) this.inv.add(s.item, s.count, s.dur); this.chests.delete(k); }
    }
  }
  openChest(key) {
    if (!this.chests.has(key)) this.chests.set(key, new Array(27).fill(null));
    this.openUI('chest', key);
  }

  // ---------- 火箭控制台 ----------
  openLaunch(hit) {
    const scan = scanRocket(this.world, hit.x, hit.y, hit.z);
    this.scan = scan;
    this.rocketFuel = Math.min(this.rocketFuel, scan.stats.capacity);
    this.mode = 'ui'; this.mouse.left = this.mouse.right = false;
    document.exitPointerLock();
    this.renderLaunch();
    $('launch').classList.remove('hidden');
  }
  renderLaunch() {
    const { stats: s } = this.scan, need = ascentCost(this.planet), box = $('launch');
    const gm = Math.max(1, this.planet.gravity), thrustOK = s.engines * THRUST_PER_ENGINE >= s.mass * gm;
    const chk = [
      [R.chk.cockpit, s.cockpits >= 1], [R.chk.engine, s.onPad], [`推力足够 (${this.planet.name}重力 ×${gm}: 这个火箭至少要 ${Math.ceil(s.mass * gm / THRUST_PER_ENGINE)} 台引擎,现在有 ${s.engines} 台${thrustOK ? '' : ' — 在引擎层多加几台引擎'})`, thrustOK],
      [R.chk.tank, s.tanks >= 1], [R.chk.oxy, s.oxy >= 1], [`${R.chk.fuel} (${need})`, this.rocketFuel >= need],
    ];
    // 你自己的装备: 去没有空气的星球必须穿宇航服,不然马上窒息
    const destId = this.pendingTarget && this.pendingTarget !== this.planetId ? this.pendingTarget : (this.planetId === 'earth' ? 'moon' : 'earth');
    const dp = PLANETS[destId], haveCnt = (k) => this.inv.count(k);
    const suitKind = destId === 'venus' ? 'heatsuit' : (dp.cold ? 'coldsuit' : 'spacesuit');
    const hasSuit = !dp.oxygen ? (suitKind === 'spacesuit' ? haveCnt('spacesuit') + haveCnt('heatsuit') + haveCnt('coldsuit') > 0 : haveCnt(suitKind) > 0) : true;
    const cans = haveCnt('canister');
    const gear = [];
    if (!dp.oxygen) {
      gear.push([`带上${itemName(suitKind)} (${dp.name}没有空气,<b>没有就会马上窒息</b>)`, hasSuit]);
      chk.push([`你自己: 有${itemName(suitKind)}`, hasSuit]);
    }
    const ready = chk.every((c) => c[1]);
    const gearHTML = dp.oxygen ? '' : `<div class="gear"><b>🧑‍🚀 出发去${dp.name}前,你自己要准备:</b>
      <div class="${hasSuit ? 'ok' : 'bad'}">${hasSuit ? '✔' : '✘'} ${itemName(suitKind)} ${hasSuit ? '' : `— <b>必须有才能发射</b>。怎么做: 按 E 打开背包 → 配方书 → 点“${itemName(suitKind)}” → 自动放入 (${{ spacesuit: '金属板×4 + 玻璃×1 + 铜线×2,在工作台合成', heatsuit: '陶瓷片×4 + 宇航服 + 金属板,工作台合成', coldsuit: '宇航服 + 硫磺×2 + 金属板×2 + 煤炭,工作台合成' }[suitKind]})`}</div>
      <div class="${cans >= 2 ? 'ok' : 'warn'}">${cans >= 2 ? '✔' : '⚠'} 氧气瓶 ${cans} 个 ${cans >= 2 ? '' : '— 建议至少带 2 个 (宇航服里的氧气大约 2.5 分钟,没了会自动换瓶)。做法: 金属板×2 + 玻璃 → 2 个空瓶;空瓶 + 4 片树叶 → 氧气瓶 (在地球上)'}</div></div>`;
    const dests = Object.values(BODIES).filter((b) => b.planet && b.planet !== this.planetId);
    const done = ORDER.filter((q) => this.stats.keys && this.stats.keys[q]).map((q) => PLANETS[q].name);
    const haveFuel = this.inv.count('rocket_fuel');
    box.innerHTML = `<div class="panel"><h3>${R.console}<button class="hlink" data-help="launch">❓ 怎么用</button></h3>
      <div class="stats"><span>${R.engines}: ${s.engines}</span><span>${R.tanks}: ${s.tanks}</span><span>${R.oxy}: ${s.oxy}</span>
        <span>${R.shields}: ${s.shields}</span><span>${R.mass}: ${s.mass}</span><span>${R.twr}: ${s.twr.toFixed(2)}</span></div>
      <div>${R.fuel}: ${this.rocketFuel.toFixed(0)} / ${s.capacity}</div>
      <div class="fuelbar"><i style="width:${s.capacity ? (this.rocketFuel / s.capacity) * 100 : 0}%"></i></div>
      <div class="btnrow"><button id="lc-load" ${s.tanks && haveFuel && this.rocketFuel < s.capacity ? '' : 'disabled'}>${R.load} (+${FUEL_PER_ITEM})</button>
        <button id="lc-all" ${s.tanks && haveFuel && this.rocketFuel < s.capacity ? '' : 'disabled'}>${R.loadAll}</button><span style="align-self:center">${itemName('rocket_fuel')} ×${haveFuel}</span></div>
      <div class="chk">${chk.map((c) => `<div class="${c[1] ? 'ok' : 'bad'}">${c[1] ? '✔' : '✘'} ${c[0]}</div>`).join('')}</div>${gearHTML}
      <div>${R.dest}:</div><div class="btnrow">${dests.map((b) => { const ok = this.isUnlocked(b.id); return `<button class="dst ${this.pendingTarget === b.id ? 'sel' : ''}" data-id="${b.id}" ${ok ? '' : 'disabled'} title="${ok ? '' : '需要先完成: ' + this.lockReason(b.id)}">${ok ? '' : '🔒 '}${b.name}${this.stats.keys && this.stats.keys[b.id] ? ' ✔' : ''}</button>`; }).join('')}</div>
      <div class="chk" style="font-size:13px;color:#444">已完成 (拿到★关键物品): ${done.join('、') || '无'} · 🔒 = 先完成前面的星球才能去 (按 H 看路线)</div>
      <div class="btnrow"><button id="lc-go" class="go" ${ready ? '' : 'disabled'}>${R.launch}</button><button id="lc-close">${R.close}</button></div></div>`;
    const load = (all) => {
      const cap = this.scan.stats.capacity;
      do {
        if (!this.inv.count('rocket_fuel') || this.rocketFuel >= cap) break;
        this.inv.remove('rocket_fuel', 1); this.rocketFuel = Math.min(cap, this.rocketFuel + FUEL_PER_ITEM);
      } while (all);
      this.renderLaunch(); this.renderHotbar();
    };
    $('lc-load').onclick = () => load(false); $('lc-all').onclick = () => load(true);
    $('lc-close').onclick = () => this.closeUI();
    $('lc-go').onclick = () => this.doLaunch();
    box.querySelectorAll('.dst').forEach((b) => (b.onclick = () => { this.pendingTarget = b.dataset.id; this.renderLaunch(); }));
  }
  doLaunch() {
    const { blocks, stats } = this.scan, pad = this.world.pad;
    const rel = toRelative(blocks, pad);
    sfx.beep(); this.stats.launched++; this.stats.launchedFrom[this.planetId] = true;
    this.checkpoint = { planet: this.planetId, rel, fuel: this.rocketFuel };
    this.rocket = { rel, capacity: stats.capacity, stats, fuel: this.rocketFuel - ascentCost(this.planet) };
    for (const b of blocks) this.world.set(b.x, b.y, b.z, B.air);
    $('launch').classList.add('hidden'); this.scan = null;
    this.mode = 'ascent'; this.model.root.visible = false;
    this.save();                // 立刻存: 飞行中退出也会回到发射台、火箭还在
    $('hud').classList.add('cinema');
    this.cine.start('ascent', rel, pad);
  }

  // ---------- 太空 ----------
  enterSpace() {
    const r = this.rocket;
    this.cine.stop();
    this.fadeIn(1100); sfx.setMood('space'); sfx.setAmbience('space'); this.post.bloomBase = 0.5;
    this.mode = 'space';
    $('hud').classList.remove('cinema'); $('hud').classList.add('space');
    $('space-hud').classList.remove('hidden');
    document.exitPointerLock();
    this.space.enter({ rel: r.rel, fuel: r.fuel, capacity: r.capacity, oxySeconds: r.stats.oxySeconds, shields: r.stats.shields, fromBody: this.planetId });
    if (this.pendingTarget) this.space.setTarget(this.pendingTarget);
    if (this.demo) this.demoEnterSpace();
  }
  spaceKey(e) {
    if (this.demo) return;
    const sp = this.space, sh = sp.ship; if (!sh || !sh.alive) return;
    if (e.code === 'Tab' || e.code === 'F5') { e.preventDefault(); sp.camMode = (sp.camMode + 1) % 3; this.toast(['视角: 驾驶舱 (第一人称)', '视角: 第三人称', '视角: 俯视'][sp.camMode], 1500); }
    else if (e.code === 'KeyT') {
      if (!sp.target) { this.toast(S.target + ': ' + S.none); return; }
      if (sh.fuel <= 0) { this.toast(S.noFuel); return; }
      sp.ap = !sp.ap;
    }
    else if (e.code === 'BracketRight') sp.warp = Math.min(4, sp.warp * 2);
    else if (e.code === 'BracketLeft') sp.warp = Math.max(1, sp.warp / 2);
    else if (e.code === 'KeyR') { if (sh.fuel <= 0) this.onShipDeath('fuel'); else this.toast(S.noFuel + '? ' + S.keys.split('  ')[0]); }
    else if (e.code === 'KeyL') this.tryLand();
  }
  tryLand() {
    const sp = this.space, sh = sp.ship, b = sp.canLand;
    if (!b) return;
    if (sh.vel.length() > 6) { this.toast(S.tooFast); return; }
    if (!this.isUnlocked(b.planet)) { this.toast(`🔒 ${b.name}还没解锁 — 需要先完成: ${this.lockReason(b.planet)}`, 4000); return; }
    const planet = PLANETS[b.planet], cost = landingCost(planet);
    if (sh.fuel < cost) { this.toast(`${S.noFuelLand} (${cost})`); return; }
    // 重力大的星球: 引擎不够的话降落后就飞不起来了,先警告 (再按一次 L 才降落)
    { const gm = Math.max(1, planet.gravity), r = this.rocket && this.rocket.stats, need = r ? Math.ceil(r.mass * gm / THRUST_PER_ENGINE) : 0;
      if (r && r.engines < need && this._landWarn !== b.planet) {
        this._landWarn = b.planet; setTimeout(() => { this._landWarn = null; }, 8000);
        this.toast(`⚠ ${planet.name}重力是地球的 ${gm} 倍:你的火箭有 ${r.engines} 台引擎,至少要 ${need} 台才飞得起来。降落后会被困住! 想继续降落就再按一次 L`, 9000); return;
      } }
    this.fadeIn(1000); sfx.whoosh();
    sh.fuel -= cost; this.rocket.fuel = sh.fuel;
    this.rocket.oxyLeft = sh.oxy;
    sp.ap = false;
    this.loadPlanet(b.planet);
    this.mode = 'descent';
    $('hud').classList.remove('space'); $('hud').classList.add('cinema'); $('space-hud').classList.add('hidden');
    this.cine.start('descent', this.rocket.rel, this.world.pad);
  }
  finishLanding() {
    const rel = this.rocket.rel;
    this.cine.stop();
    this.placeRocket(this.world, rel);
    if (this.demo) {
      this.restoreSky(); this.rocketFuel = this.rocket.capacity;
      const d = this.demo, nxt = BODIES[d.route[(d.i + 1) % d.route.length]];
      this.mode = 'demowait'; d.t = 0; d.wait = 'next';
      $('hud').classList.remove('cinema', 'space'); $('space-hud').classList.add('hidden');
      this.capt(`着陆成功!${this.planet.name}`, `稍后飞往${nxt.name}`);
      return;
    }
    this.rocketFuel = this.rocket.fuel;
    this.stats.visited[this.planetId] = 1;
    this.checkpoint = { planet: this.planetId, rel, fuel: this.rocketFuel };
    this.afterArrive();
    this.toast(`${S.checkpointSaved}: ${this.planet.name}`);
  }
  afterArrive() {
    this.setCockpit(false);
    $('hud').classList.remove('cinema', 'space'); $('space-hud').classList.add('hidden');
    this.restoreSky();
    this.player.setWorld(this.world);
    this.player.keys = {};
    this.health = 20; this.o2 = 100; this.grace = 2;
    if (this.noLock) { this.mode = 'play'; $('pause').classList.add('hidden'); return; }
    this.mode = 'pause'; $('pause').classList.remove('hidden');
    this.lockPointer();
  }
  onShipDeath(reason) { this.setCockpit(false);  this.showDeath(S.dead[reason] || S.dead.hurt); }
  showDeath(text) {
    sfx.die(); this.post.hurt = 0;
    this.mode = 'dead'; document.exitPointerLock(); this.mouse.left = this.mouse.right = false;
    $('death-title').textContent = text;
    $('death-sub').textContent = `${S.checkpoint}: ${PLANETS[this.checkpoint?.planet || 'earth'].name}`;
    $('btn-respawn').textContent = S.respawn;
    $('death').classList.remove('hidden');
  }
  respawn() {
    $('death').classList.add('hidden');
    this.cine.stop();
    const cp = this.checkpoint || { planet: 'earth', rel: null, fuel: 0 };
    this.loadPlanet(cp.planet);
    if (cp.rel) {
      const k = cp.rel.find((r) => BLOCKS[r.id].key === 'cockpit'), p = this.world.pad;
      if (!k || this.world.get(p.x + k.dx, p.y + k.dy, p.z + k.dz) !== k.id) this.placeRocket(this.world, cp.rel);
    }
    this.rocketFuel = cp.fuel;
    this.afterArrive();
  }
  updateSpaceHUD() {
    const sp = this.space, sh = sp.ship; if (!sh) return;
    const info = sp.info(), tb = info.tb;
    const clock = (sec) => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
    const bar = (label, v, max, cls, txt) => `<div class="sh-bar ${cls}"><div class="sh-bl"><span>${label}</span><b>${txt}</b></div><div class="sh-track"><i style="width:${Math.max(0, Math.min(1, v / max)) * 100}%"></i></div></div>`;
    const warp = sp.warp > 1 ? `<span class="sh-warp">×${sp.warp}</span>` : '';
    const speed = `<div class="sh-speed"><span class="sh-l">${S.speed}</span><b>${sh.vel.length().toFixed(1)}</b>${warp}</div>`;
    const dist = tb ? Math.max(0, info.dist) : 0;
    const tcard = tb
      ? `<div class="sh-target"><div><span class="sh-l">${S.target}</span><b>${tb.name}</b></div><div class="sh-tr"><span>${S.dist} <b>${dist.toFixed(0)}</b></span><span>${S.eta} <b>${info.eta < 90 ? info.eta.toFixed(0) + ' 秒' : clock(info.eta)}</b></span></div></div>`
      : `<div class="sh-target none"><span class="sh-l">${S.target}</span><b>${S.none}</b><small>点击地图上的星球来选择</small></div>`;
    if (this.demo) { $('space-hud').innerHTML = speed + tcard; return; }
    let h = speed + bar(S.fuel, sh.fuel, sh.capacity, 'fuel', sh.fuel.toFixed(0)) + bar(S.oxygen, sh.oxy, sh.oxyMax, 'oxy', clock(sh.oxy)) + bar(S.heat, sh.heat, 100, sh.heat > 60 ? 'heat hot' : 'heat', Math.round(sh.heat) + '%');
    h += tcard + `<div class="sh-mode ${sp.ap ? 'auto' : ''}"><i></i>${sp.ap ? S.autopilot : S.manual}</div>`;
    if (info.tb && !sp.ap && !sp.canLand) h += `<div class="sh-pill tip">按 <kbd>T</kbd> 自动飞往${info.tb.name} · 或按住 <kbd>W</kbd> 加速</div>`;
    if (sp.burn) h += `<div class="sh-pill bad">⚠ ${S.burn}</div>`;
    if (sp.canLand) h += `<div class="sh-pill good">${S.land} ${sp.canLand.name}</div>`;
    if (sh.fuel <= 0) h += `<div class="sh-pill bad">${S.noFuel} · 按 <kbd>R</kbd> 回到检查点</div>`;
    const K = (k, t) => `<span><kbd>${k}</kbd>${t}</span>`;
    h += `<div class="keys">${K('W', '加速')}${K('S', '减速')}${K('A D', '转向')}${K('X', '刹车')}${K('T', '自动航行')}${K('L', '降落')}${K('Tab', '视角')}${K('[ ]', '时间')}${K('N', '地图')}${K('H', '手册')}</div>`;
    $('space-hud').innerHTML = h;
  }
  // 小地图显示 / 隐藏 (N 键)
  toggleMap(force) {
    const hide = force !== undefined ? force : !$('hud').classList.contains('nomap');
    $('hud').classList.toggle('nomap', hide);
    try { localStorage.setItem('rockets_hidemap', hide ? '1' : '0'); } catch (e) { /* 忽略 */ }
  }

  // ---------- 自动演示: 火箭自己飞 ----------
  capt(main, sub = '') { $('caption').innerHTML = main ? main + (sub ? `<small>${sub}</small>` : '') : ''; }
  async startDemo() {
    sfx.init(); this.removeMenuRocket(); sfx.setMood('earth'); sfx.setAmbience('earth');
    this.noSave = true; this.noLock = true; this.unlockAll = true;
    this.demo = { route: ['moon', 'mars', 'venus', 'earth'], i: 0, t: 0, landing: false };
    this.space.demo = true;
    $('menu').classList.add('hidden'); $('loading').classList.remove('hidden'); $('loading-text').textContent = T.loading;
    this.mode = 'loading';
    this.buildQuickRocket();
    await new Promise((r) => {
      const step = () => {
        this.worldRenderer.update(this.player.pos.x, this.player.pos.z, 6);
        $('loading-bar').style.width = this.worldRenderer.progress * 100 + '%';
        if (this.worldRenderer.dirty.size) requestAnimationFrame(step); else r();
      };
      step();
    });
    $('loading').classList.add('hidden'); $('hud').classList.remove('hidden'); $('hud').classList.add('demo');
    $('demo-exit').classList.remove('hidden');
    this.capt('火箭太空探险', '自动演示 — 不用操作,看火箭自己飞');
    this.mode = 'demowait'; this.demo.t = -1.5; this.demo.wait = 'launch';
  }
  demoLaunch() {
    const pd = this.world.pad, d = this.demo;
    this.scan = scanRocket(this.world, pd.x, pd.y + 7, pd.z);
    this.rocketFuel = this.scan.stats.capacity;
    this.pendingTarget = d.route[d.i];
    this.doLaunch();
    this.capt(`起飞!`, `目的地:${BODIES[this.pendingTarget].name}`);
  }
  demoEnterSpace() {
    const sp = this.space, d = this.demo, tb = BODIES[d.route[d.i]], sh = sp.ship;
    sh.fuel = sh.capacity; sh.oxy = sh.oxyMax;
    sp.setTarget(tb.id); sp.ap = true;
    const info = sp.info();
    sp.warp = info.dist < 150 ? 1 : info.dist < 450 ? 3 : 4;
    d.landing = false;
    this.capt(`飞向${tb.name}`, '自动航行中 (右上角地图显示航线)');
  }
  demoSpaceTick(dt) {
    const sp = this.space, d = this.demo, sh = sp.ship; if (!sh || !sh.alive) return;
    sh.fuel = Math.max(sh.fuel, 20); sh.oxy = Math.max(sh.oxy, 60);
    const tb = BODIES[d.route[d.i]];
    if (!sp.ap && sp.canLand && sp.canLand.id === tb.id && !d.landing) {
      d.landing = true; sp.warp = 1;
      this.capt(`到达${tb.name}`, '准备降落…');
      setTimeout(() => { if (this.mode === 'space') { sh.vel.set(0, 0); this.tryLand(); } }, 1800);
    }
  }
  demoWait(dt) {
    const d = this.demo; d.t += dt;
    const pd = this.world.pad, a = performance.now() / 4000;
    this.camera.position.set(pd.x + Math.cos(a) * 20, pd.y + 7, pd.z + Math.sin(a) * 20);
    this.camera.lookAt(pd.x, pd.y + 5, pd.z);
    if (d.wait === 'launch' && d.t > 2.5) { d.wait = null; this.demoLaunch(); }
    else if (d.wait === 'next' && d.t > 5) {
      d.wait = null; d.i = (d.i + 1) % d.route.length; this.demoLaunch();
    }
  }

  // ---------- 自动组装: 收集齐材料,火箭自己造好 ----------
  openAssembly() {
    this.planSel = this.planSel || 'basic';
    this.mode = 'ui'; this.mouse.left = this.mouse.right = false;
    document.exitPointerLock();
    this.renderAssembly();
    $('assembly').classList.remove('hidden');
  }
  // 还缺什么: 去挖什么 / 去熔炉烧什么 (把铁锭等折算成要挖的原料,并考虑背包里已有的)
  assemblyTodo(mats) {
    const inv = (k) => this.inv.count(k);
    const sandHere = { mars: 'mars_sand', moon: 'moon_dust', saturn: 'sat_sand' }[this.planetId] || 'sand';   // 这颗星球上能找到的沙
    const out = { dig: [], smelt: [], done: [] }, SM = { iron_ingot: 'iron_ore', copper_ingot: 'copper_ore', glass: sandHere, ceramic: 'dirt' };
    let smelts = 0;
    for (const [k, n] of Object.entries(mats)) {
      const lack = Math.max(0, n - inv(k));
      if (!lack) { out.done.push(k); continue; }
      if (SM[k]) {
        const raw = SM[k], haveRaw = inv(raw), toSmelt = Math.min(haveRaw, lack), toDig = lack - toSmelt;
        if (toSmelt) out.smelt.push([raw, k, toSmelt]);
        if (toDig) out.dig.push([raw, toDig]);
        smelts += lack;
      } else out.dig.push([k, lack]);
    }
    if (smelts > 0) { const lackCoal = Math.max(0, Math.ceil(smelts / 8) - inv('coal')); if (lackCoal) out.dig.push(['coal', lackCoal]); }
    return out;
  }
  digHint(k) {
    if ((k === 'iron_ore' || k === 'copper_ore' || k === 'dirt') && this.planetId !== 'earth') return `⚠ <b>${this.planet.name}上没有${k === 'dirt' ? '泥土' : '铁和铜'}</b>,只有地球有 — 要回地球去找 (先在地球囤够再出发)`;
    return { iron_ore: '铁矿石: 要<b>石镐</b>。在<b>地面下 3–4 格</b>的矿脉里 (一大片一大片,离出生点 17–23 格一定有一片。往下挖 3–4 格,没有就换个地方)',
      copper_ore: '铜矿石: 要<b>石镐</b>。<b>地面下 3–4 格</b>的矿脉里 (同上)', cobble: '圆石: 挖任何<b>石头</b> (地面下第 3 格开始全是石头)',
      sand: '沙子: 出生点周围 9–24 格有几片<b>浅黄色沙地</b> (地球上水边也有),铲子挖',
      mars_sand: '红沙: <b>火星的整个地面就是红沙</b>,出生点脚下就是,铲子挖 (熔炉能烧成玻璃)',
      moon_dust: '月尘: <b>月球的整个地面</b>,铲子挖 (熔炉能烧成玻璃)', sat_sand: '金沙: <b>土星的整个地面</b>,铲子挖 (熔炉能烧成玻璃)', dirt: '泥土: 地表的棕色方块,铲子或徒手 (只有地球有)',
      coal: '煤炭: 挖<b>煤矿石</b> (黑点),在<b>地面下 3–4 格</b>的矿脉里;也可以用木头当燃料'}[k] || '';
  }
  rocketOnPad() {
    const pd = this.world.pad;
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let dy = 1; dy <= 14; dy++) if (ROCKET_KEYS.has(BLOCKS[this.world.get(pd.x + dx, pd.y + dy, pd.z + dz)].key)) return true;
    return false;
  }
  renderAssembly() {
    const plan = PLANS.find((q) => q.id === this.planSel) || PLANS[0], mats = materialsFor(plan);
    const have = (k) => this.inv.count(k);
    const ready = Object.entries(mats).every(([k, n]) => have(k) >= n);
    const busy = !!this.assembly, onPad = this.rocketOnPad();
    const gm = Math.max(1, this.planet.gravity);
    const sandName = { mars: '红沙', moon: '月尘', saturn: '金沙' }[this.planetId] || '沙子';
    const HOW = { iron_ingot: '熔炉烧 铁矿石', copper_ingot: '熔炉烧 铜矿石', cobble: '挖石头', glass: '熔炉烧 ' + sandName, ceramic: '熔炉烧 泥土' };
    const rows = Object.entries(mats).map(([k, n]) => `<div class="ing ${have(k) >= n ? 'ok' : 'bad'}" data-hk="${k}"><img src="${itemIcon(k)}" alt=""> ${itemName(k)} <small style="opacity:.7">(${HOW[k]})</small> <span>${Math.min(have(k), 9999)} / ${n}</span></div>`).join('');
    const todo = this.assemblyTodo(mats);
    const todoHTML = ready ? '<div class="todo ok">✔ 材料都齐了!点下面的按钮。</div>' : `<div class="todo"><b>📋 你还要做这些:</b>
      ${todo.dig.length ? `<div class="tg">⛏ <b>去挖 / 去找:</b></div>${todo.dig.map(([k, n]) => `<div class="tl">• <b>${itemName(k === 'iron_ore' ? 'iron_ore' : k)} ×${n}</b><br><span>${this.digHint(k)}</span></div>`).join('')}` : ''}
      ${todo.smelt.length ? `<div class="tg">🔥 <b>去熔炉烧 (背包里已经有原料了):</b></div>${todo.smelt.map(([a, b2, n]) => `<div class="tl">• ${itemName(a)} ×${n} → ${itemName(b2)}</div>`).join('')}<div class="tl"><span>熔炉:8 块圆石围一圈。上格放原料,下格放煤炭/木头当燃料,约 4 秒烧好一个</span></div>` : ''}
      ${todo.dig.length ? '<div class="tl"><span>挖到原料后,回来在这里再看一次清单。</span></div>' : ''}</div>`;
    const missing = Object.entries(mats).filter(([k, n]) => have(k) < n).map(([k, n]) => `${itemName(k)} 还差 ${n - have(k)}`).join('、');
    $('assembly').innerHTML = `<div class="panel"><h3>🚀 火箭自动组装<button class="hlink" data-help="build">❓ 怎么用</button></h3>
      <p style="margin:0 0 8px;font-size:14px;color:#333">选一种火箭,<b>收集齐下面的材料</b>,点按钮,火箭就会<b>自己在发射台上造好</b> — 不用自己搭。</p>
      <div class="btnrow">${PLANS.map((q) => `<button class="plan ${q.id === plan.id ? 'sel' : ''}" data-plan="${q.id}">${q.name}</button>`).join('')}</div>
      <div style="margin:8px 0;font-size:14px"><b>${plan.name}</b> · ${plan.goes}<br><span style="color:#444">${plan.desc}</span></div>
      <div class="stats"><span>引擎 ${plan.layout.filter((c) => c[3] === 'engine').length}</span><span>燃料箱 ${plan.layout.filter((c) => c[3] === 'fuel_tank').length}</span><span>氧气罐 ${plan.layout.filter((c) => c[3] === 'oxy_tank').length}</span><span>总块数 ${plan.layout.length}</span></div>
      <div style="font-size:13px;color:#555;margin:2px 0 6px">最后要在背包里凑齐这些 (红色 = 还不够):</div><div class="matlist">${rows}</div>
      <div class="btnrow"><button id="as-go" class="go" ${ready && !onPad && !busy ? '' : 'disabled'}>🔧 自动组装!</button><button id="as-close">关闭</button></div>
      ${todoHTML}
      <div class="todo" style="background:#e8f0ff;border-color:#5b7fcf">💡 <b>别忘了给自己准备装备:</b> 去月球、火星、金星这些<b>没有空气</b>的星球,必须有<b>宇航服</b> (金属板×4 + 玻璃×1 + 铜线×2) 和几个<b>氧气瓶</b>,不然一到就窒息。发射前控制台会检查。</div>
      ${onPad ? '<div style="font-size:13px;color:#a02020;margin-top:6px">发射台上已经有一艘火箭了 (看着它按 L 打开控制台)。</div>' : ''}
      ${busy ? '<div style="font-size:13px;color:#1c7a1c;margin-top:6px">正在组装中…</div>' : ''}
      ${plan.layout.filter((c) => c[3] === 'engine').length * 6 < plan.layout.length * gm ? `<div style="font-size:13px;color:#a02020;margin-top:6px">⚠ 这艘火箭在${this.planet.name} (重力 ×${gm}) 上飞不起来,要选引擎更多的。</div>` : ''}
      </div>`;
    $('assembly').querySelectorAll('.plan').forEach((b) => (b.onclick = () => { this.planSel = b.dataset.plan; this.renderAssembly(); }));
    $('assembly').querySelectorAll('[data-hk]').forEach((e) => (e.onclick = () => this.openHelp('blocks')));
    $('as-close').onclick = () => this.closeUI();
    $('as-go').onclick = () => this.doAssemble(plan, mats);
  }
  doAssemble(plan, mats) {
    if (!Object.entries(mats).every(([k, n]) => this.inv.count(k) >= n) || this.rocketOnPad() || this.assembly) return;
    for (const [k, n] of Object.entries(mats)) this.inv.remove(k, n);
    const cells = [...plan.layout].sort((a, b) => a[1] - b[1] || a[0] - b[0] || a[2] - b[2]);
    this.assembly = { cells, i: 0, t: 0 };
    this.stats.assembled = (this.stats.assembled || 0) + 1;
    this.closeUI(); this.renderHotbar();
    this.toast('🔧 开始组装火箭…', 3000);
  }
  tickAssembly(dt) {
    const a = this.assembly; if (!a) return;
    a.t += dt;
    const pd = this.world.pad;
    while (a.t > 0.16 && a.i < a.cells.length) {
      a.t -= 0.16;
      const [dx, dy, dz, key] = a.cells[a.i++];
      this.world.set(pd.x + dx, pd.y + dy, pd.z + dz, B[key]); sfx.place();
    }
    if (a.i >= a.cells.length) { this.assembly = null; this.toast('✅ 火箭组装完成! 看着火箭按 L 打开控制台,加燃料后就能发射', 7000); sfx.beep(); this.save(); }
  }

  // ---------- 快速试飞: 现成的火箭 ----------
  buildQuickRocket() {
    const w = this.world, pd = w.pad;
    const put = (dx, dy, dz, key) => w.set(pd.x + dx, pd.y + dy, pd.z + dz, B[key]);
    for (const dx of [-1, 0, 1]) put(dx, 1, 0, 'engine');
    put(0, 2, 0, 'fuel_tank'); put(0, 3, 0, 'fuel_tank'); put(0, 4, 0, 'oxy_tank'); put(0, 5, 0, 'oxy_tank');
    put(0, 6, 0, 'heat_shield'); put(1, 6, 0, 'heat_shield'); put(-1, 6, 0, 'heat_shield'); put(0, 7, 0, 'cockpit');
    put(1, 2, 0, 'fin'); put(-1, 2, 0, 'fin');
  }
  setupQuick() {
    const w = this.world, pd = w.pad;
    const put = (dx, dy, dz, key) => w.set(pd.x + dx, pd.y + dy, pd.z + dz, B[key]);
    for (const dx of [-1, 0, 1]) { put(dx, 1, 0, 'engine'); put(dx, 1, 1, 'engine'); }
    put(0, 2, 0, 'fuel_tank'); put(0, 3, 0, 'fuel_tank'); put(0, 4, 0, 'oxy_tank'); put(0, 5, 0, 'oxy_tank');
    put(0, 6, 0, 'heat_shield'); put(1, 6, 0, 'heat_shield'); put(-1, 6, 0, 'heat_shield'); put(0, 7, 0, 'cockpit');
    put(1, 2, 0, 'fin'); put(-1, 2, 0, 'fin');
    this.rocketFuel = 80; this.pendingTarget = 'mars';
    const give = [['iron_pickaxe', 1], ['iron_axe', 1], ['iron_shovel', 1], ['spacesuit', 1], ['heatsuit', 1], ['coldsuit', 1], ['canister', 6], ['iron_sword', 1], ['steak', 4], ['rocket_fuel', 10],
      ['cobble', 64], ['planks', 64], ['table', 1], ['furnace', 1], ['coal', 16], ['iron_ingot', 16], ['glass', 16]];
    for (const [k, n] of give) this.inv.add(k, n);
    const p = this.player;
    p.pos.set(pd.x + 0.5 - 4, pd.y + 1.01, pd.z + 0.5); p.yaw = -Math.PI / 2; p.pitch = 0.3; p.vel.set(0, 0, 0);
    this.grace = 3; this.armor[0] = { item: 'iron_armor', count: 1, dur: 220 };
  }

  // ---------- 存档 ----------
  // ---- 多世界存档: 4 个独立的世界位 (rockets_world_1..4), 随时自动保存 ----
  slotKey(n) { return 'rockets_world_' + n; }
  migrateLegacy() {      // 旧版单存档 -> 世界 1
    try {
      const old = localStorage.getItem('rockets_save_v1');
      if (old && !localStorage.getItem(this.slotKey(1))) { localStorage.setItem(this.slotKey(1), old); try { const d = JSON.parse(old); localStorage.setItem('rockets_meta_1', JSON.stringify({ planet: d.planet, t: Date.now(), play: (d.stats && d.stats.playSec) || 0, keys: d.stats && d.stats.keys ? Object.keys(d.stats.keys).length : 0 })); } catch (e) { /* 忽略 */ } }
      if (old) localStorage.removeItem('rockets_save_v1');
    } catch (e) { /* 忽略 */ }
  }
  slotMeta(n) { try { const m = localStorage.getItem('rockets_meta_' + n); if (m) return JSON.parse(m); return localStorage.getItem(this.slotKey(n)) ? { planet: 'earth', t: 0, play: 0, keys: 0 } : null; } catch (e) { return null; } }
  hasSave() { return [1, 2, 3, 4].some((n) => this.slotMeta(n)); }
  openWorlds() {
    this.migrateLegacy(); this.renderWorlds();
    $('menu').classList.add('hidden'); $('worlds').classList.remove('hidden');
  }
  renderWorlds() {
    $('mode-survival').classList.toggle('on', this.newMode !== 'creative'); $('mode-creative').classList.toggle('on', this.newMode === 'creative');
    const ago = (t) => { if (!t) return ''; const s = (Date.now() - t) / 1000; return s < 60 ? '刚刚' : s < 3600 ? Math.floor(s / 60) + ' 分钟前' : s < 86400 ? Math.floor(s / 3600) + ' 小时前' : Math.floor(s / 86400) + ' 天前'; };
    const box = $('world-list'); box.innerHTML = '';
    for (let n = 1; n <= 4; n++) {
      const meta = this.slotMeta(n), card = document.createElement('div');
      card.className = 'wcard' + (meta ? '' : ' empty');
      const planet = meta && PLANETS[meta.planet] ? PLANETS[meta.planet].name : '地球';
      card.innerHTML = `<div class="wn">${n}</div><div class="wi"><b>世界 ${n}${meta && meta.creative ? ' 🎨' : ''}</b><span>${meta ? `${planet}${meta.creative ? ' · 创造模式' : ''} · 已完成 ${meta.keys || 0}/8 · 游玩 ${Math.max(1, Math.round((meta.play || 0) / 60))} 分钟${meta.t ? ' · ' + ago(meta.t) + '保存' : ''}` : '空世界 · 点击创建新的冒险'}</span></div><div class="wa"><button class="go">${meta ? '进入' : '创建'}</button>${meta ? '<button class="del" title="删除这个世界">删除</button>' : ''}</div>`;
      card.querySelector('.go').onclick = () => { this.slot = n; this.start(false); };
      const del = card.querySelector('.del');
      if (del) del.onclick = () => {
        if (del.dataset.sure) { try { localStorage.removeItem(this.slotKey(n)); localStorage.removeItem('rockets_meta_' + n); } catch (e) { /* 忽略 */ } this.renderWorlds(); return; }
        del.dataset.sure = 1; del.textContent = '再点一次删除'; setTimeout(() => { if (del.isConnected) { delete del.dataset.sure; del.textContent = '删除'; } }, 3000);
      };
      box.appendChild(card);
    }
  }
  // 每 10 秒 + 方块改动后 1.5 秒自动存档 (飞行中也存)
  autosave(dt) {
    if (this.noSave || !this.slot || this.mode === 'menu' || this.mode === 'loading') return;
    if (this.mode === 'play') this.stats.playSec = (this.stats.playSec || 0) + dt;
    this._saveT += dt; if (this._saveT > 10) { this._saveT = 0; this.save(); }
    if (this.world) { const ed = this.world.edits || 0; if (ed !== this._edits) { this._edits = ed; this._editT = 1.5; } if (this._editT > 0 && (this._editT -= dt) <= 0) this.save(); }
  }
  // 在地面 / 菜单 / 飞行中都能存: 飞行时记成"在发射台旁、火箭还在",重新进入不会丢火箭
  save() {
    if (this.noSave || !this.player || !this.slot) return;
    const flying = ['space', 'ascent', 'descent'].includes(this.mode) || this.mode === 'dead';
    if (!flying && !['play', 'pause', 'ui'].includes(this.mode)) return;
    try {
      const worlds = { ...this.pendingMods };
      const sizes = { ...this.pendingSizes };
      for (const [id, w] of Object.entries(this.worlds)) { worlds[id] = w.modsToArray(); sizes[id] = w.sizeX; }
      const f = [...this.furnaces.entries()].map(([k, v]) => [k, { inp: v.inp, fuel: v.fuel, out: v.out, burn: v.burn, burnMax: v.burnMax, prog: v.prog }]);
      const p = this.player, cp = this.checkpoint;
      // 背包打开时,鼠标上拿着的、合成格里放着的物品也要算进去 (否则此时刷新会丢)
      let slots = this.inv.slots;
      if (this.ui && this.ui.open) {
        const tmp = new Inventory(this.inv.slots.length); tmp.load(this.inv.slots);
        for (const sl of [...(this.ui.grid || []), this.ui.cursor]) if (sl) tmp.add(sl.item, sl.count, sl.dur);
        slots = tmp.slots;
      }
      const fly = flying && cp && cp.rel;
      const data = {
        v: 2, planet: fly ? cp.planet : this.planetId, pos: [p.pos.x, p.pos.y, p.pos.z], yaw: p.yaw, pitch: p.pitch,
        inv: slots, selected: this.selected, stats: this.stats, rocketFuel: fly ? cp.fuel : this.rocketFuel, checkpoint: cp,
        pendingTarget: this.pendingTarget, furnaces: f, worlds, sizes, health: this.health, armor: this.armor[0], inFlight: !!fly, creative: this.creative, chests: [...this.chests.entries()],
      };
      localStorage.setItem(this.slotKey(this.slot), JSON.stringify(data));
      localStorage.setItem('rockets_meta_' + this.slot, JSON.stringify({ creative: this.creative, planet: data.planet, t: Date.now(), play: this.stats.playSec || 0, keys: this.stats.keys ? Object.keys(this.stats.keys).length : 0 }));
      this._saveFail = false;
    } catch (e) {
      if (!this._saveFail) { this._saveFail = true; this.toast('⚠ 浏览器存储已满,无法保存 — 请在主菜单删除不用的世界', 6000); }
    }
  }
  applySave(d) {
    this.pendingMods = d.worlds || {}; this.pendingSizes = d.sizes || Object.fromEntries(Object.keys(this.pendingMods).map((id) => [id, id === 'earth' ? 160 : 128]));   // 旧存档 (没记录尺寸): 当年地球 160、其他 128
    this.worlds = {}; // 丢弃已生成的世界,按存档重新生成
    this.inv.load(d.inv || []); this.selected = d.selected || 0;
    this.stats = { ...this.stats, ...(d.stats || {}) };
    this.rocketFuel = d.rocketFuel || 0; this.checkpoint = d.checkpoint || null; this.pendingTarget = d.pendingTarget || null;
    this.furnaces = new Map(); this.chests = new Map(d.chests || []);
    for (const [k, v] of d.furnaces || []) { const f = new Furnace(); Object.assign(f, v); this.furnaces.set(k, f); }
    this.loadPlanet(d.planet || 'earth');
    if (d.pos) { this.player.pos.set(...d.pos); this.player.yaw = d.yaw || 0; this.player.pitch = d.pitch || 0; }
    if (d.inFlight && d.checkpoint && d.checkpoint.rel) {      // 飞到一半退出: 回到发射台,火箭放回原处
      const cp = d.checkpoint, pd = this.world.pad;
      const k = cp.rel.find((r) => BLOCKS[r.id].key === 'cockpit');
      if (!k || this.world.get(pd.x + k.dx, pd.y + k.dy, pd.z + k.dz) !== k.id) this.placeRocket(this.world, cp.rel);
      this.rocketFuel = cp.fuel; this.player.pos.set(pd.x + 0.5 - 4, pd.y + 1.01, pd.z + 0.5); this.player.vel.set(0, 0, 0);
    }
    this.health = Math.max(4, d.health || 20); this.grace = 3; this.armor[0] = d.armor || null;
    this.renderHotbar();
  }

  itemName(k) { return itemName(k); }
  armorPoints() { const a = this.armor[0]; return a ? (ITEMS[a.item].armor || 0) : 0; }
  // 受到攻击 (怪物 / 其他玩家): 盔甲会减伤并磨损
  damagePlayer(dmg, src = '怪物') {
    if (this.god || this.grace > 0 || this.mode !== 'play') return;
    const pts = this.armorPoints(), final = dmg * (1 - Math.min(0.6, pts * 0.045));
    this.health -= final; this.lastHurt = 0; this.hurtFlash = Math.min(0.6, this.hurtFlash + 0.35); sfx.hurt();
    const a = this.armor[0]; if (a && a.dur !== undefined && --a.dur <= 0) { this.armor[0] = null; this.toast('盔甲坏了!'); }
    if (this.health <= 0) { this.health = 0; if (this.net) this.net.onDeath(); this.showDeath(`你被${src}杀死了…`); }
  }
  // ---------- 生命值与环境危险 ----------
  updateVitals(dt) {
    if (this.creative) { this.health = 20; this.o2 = 100; this.hurtFlash = 0; this.warn = ''; return; }
    const p = this.player, pl = this.planet, inv = this.inv;
    this.grace = Math.max(0, this.grace - dt);
    this.lastHurt += dt; this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.5);
    const hasSuit = inv.count('spacesuit') > 0 || inv.count('heatsuit') > 0 || inv.count('coldsuit') > 0;
    const hasHeat = inv.count('heatsuit') > 0, hasCold = inv.count('coldsuit') > 0;
    let dmg = 0, cause = null; this.warn = '';
    const hurt = (v, c) => { dmg += v; cause = cause || c; };
    // 呼吸
    if (p.headInWater) { this.o2 -= 14 * dt; this.warn = V.drown; if (this.o2 <= 0) hurt(2 * dt, 'deadDrown'); }
    else if (!pl.oxygen) {
      if (!hasSuit) { this.warn = V.needSuit; hurt(2 * dt, 'deadSuffocate'); }
      else {
        this.o2 -= 0.6 * dt;
        if (this.o2 < 20 && inv.count('canister') > 0) { inv.remove('canister', 1); this.o2 = 100; this.toast(V.canister); }
        if (this.o2 <= 0) { this.warn = V.lowO2; hurt(2 * dt, 'deadSuffocate'); } else if (this.o2 < 25) this.warn = V.lowO2;
      }
    } else this.o2 = Math.min(100, this.o2 + 30 * dt);
    this.o2 = Math.max(0, this.o2);
    // 金星高温
    if (pl.id === 'venus' && !hasHeat) { this.warn = V.needHeat; hurt(1.5 * dt, 'deadHeat'); }
    // 天王星 / 海王星: 严寒
    if (pl.cold && !hasCold) { this.warn = V.needCold; hurt(1.5 * dt, 'deadCold'); }
    if (p.inSea) { this.warn = V.sea; hurt(4 * dt, 'deadCold'); }
    // 岩浆
    if (p.inLava) { this.warn = V.lava; hurt(6 * dt, 'deadLava'); }
    // 摔伤
    if (p.landSpeed) { const v = -p.landSpeed; p.landSpeed = 0; if (!p.inWater && !p.inLava && !p.inSea && v > 13 && !p.fly) hurt((v - 13) * 0.9, 'deadFall'); }
    if (this.god || this.grace > 0) dmg = 0;
    if (dmg > 0) { if (this.lastHurt > 0.5) sfx.hurt(); this.health -= dmg; this.lastHurt = 0; this.hurtFlash = Math.min(0.6, this.hurtFlash + dmg * 0.25 + 0.05); }
    else if (this.lastHurt > 6 && this.health < 20) this.health = Math.min(20, this.health + dt * 0.5);
    if (this.health <= 0) { this.health = 0; this.showDeath(V[cause] || V.dead); }
    $('hurt').style.opacity = this.hurtFlash;
  }
  renderGuide() {
    const g = $('guide');
    let t = '';
    const hit = this.hit, onRocket = hit && ROCKET_KEYS.has(BLOCKS[hit.id].key);
    if (this.mode === 'play') {
      if (onRocket) t = '🚀 按 <b>L</b> 打开火箭控制台,然后点 <b>发射!</b>';
      else if (this.quickGuide && this.stats.launched < 1) t = '<b>怎么起飞:</b><br>① 走近火箭,准星对准它 (向前走几步)<br>② 按 <b>L</b> 键打开控制台  ③ 点 <b>发射!</b>';
    }
    if (g.innerHTML !== t) g.innerHTML = t;
  }
  renderVitals() {
    let h = `<span>${V.health} `;
    for (let i = 0; i < 10; i++) { const v = this.health - i * 2; h += `<span style="color:${v >= 1.5 ? '#ff4a4a' : v > 0 ? '#ff9a9a' : '#553'}">♥</span>`; }
    h += '</span>';
    const needO2 = !this.planet.oxygen || this.player.headInWater || this.o2 < 99;
    if (needO2) {
      h += `<span>${V.oxygen} `;
      for (let i = 0; i < 10; i++) h += `<span style="color:${this.o2 > i * 10 + 5 ? '#5ac0ff' : '#335'}">●</span>`;
      h += '</span>';
    }
    const hasSuit = this.inv.count('spacesuit') > 0 || this.inv.count('heatsuit') > 0 || this.inv.count('coldsuit') > 0;
    if (!this.planet.oxygen) h += `<span style="color:${hasSuit ? '#9f9' : '#f88'}">${V.suit} ${hasSuit ? '✔' : '✘'}</span>`;
    if (this.warn) h += `<span class="warn" style="color:#ff6a4a;font-weight:bold">${this.warn}</span>`;
    $('vitals').innerHTML = h;
  }
  renderQuests() {
    const box = $('quests'); if (!this.showQuests) { box.innerHTML = ''; return; }
    const list = QUESTS[this.planetId] || [];
    let first = true;
    let todoLine = '';
    try {
      if (this.world && this.world.pad && !this.demo && this.stats.launched < 1 && !this.rocketOnPad() && (this.planetId === 'earth' || this.stats.assembled !== undefined)) {
        const plan = PLANS.find((q) => q.id === (this.planSel || 'basic')) || PLANS[0], td = this.assemblyTodo(materialsFor(plan));
        todoLine = td.dig.length || td.smelt.length
          ? `<div class="qtodo">🚀 <b>自动组装${plan.name}还差:</b> ${[...td.dig.map(([k, n]) => itemName(k) + '×' + n), ...td.smelt.map(([a, b2, n]) => '烧' + itemName(b2) + '×' + n)].join('、')}<br><span style="opacity:.7">(对发射台右键 查看详细清单)</span></div>`
          : `<div class="qtodo">🚀 材料齐了!对发射台右键 → 自动组装</div>`;
      }
    } catch (e) { /* 忽略 */ }
    const doneN = list.filter((q) => q.done(this.stats)).length;
    const todo = list.filter((q) => !q.done(this.stats)).slice(0, 4);     // 只显示接下来的 4 个任务,不会占满屏幕
    box.innerHTML = `<b>${Q.title} — ${this.planet.name}</b><span class=\"qk\"> (Q) 已完成 ${doneN}/${list.length}</span>` + todo.map((q, i) => `<div class=\"${i === 0 ? 'cur' : ''}\">☐ ${q.text}</div>`).join('') + (doneN === list.length ? '<div class=\"done\">☑ 这颗星球的任务都完成了!</div>' : '') + todoLine;
  }

  // 脚步声、起跳 / 落地 / 入水声,水下滤波
  playFeel(dt, p, wasGround, wasWater) {
    const sp = Math.hypot(p.vel.x, p.vel.z), under = (x, y, z) => BLOCKS[this.world.get(Math.floor(x), Math.floor(y), Math.floor(z))];
    const below = under(p.pos.x, p.pos.y - 0.2, p.pos.z), mat = blockSound(below.key);
    if (p.onGround && !p.fly && sp > 0.6) {
      const run = !!(p.keys.ControlLeft || p.keys.ControlRight);
      this._stepD = (this._stepD || 0) + sp * dt;
      if (this._stepD > (run ? 3.0 : 2.15)) { this._stepD = 0; sfx.step(mat, run); }
    }
    if (wasGround && !p.onGround && p.vel.y > 1) sfx.jump();
    if (!wasGround && p.onGround && p.landSpeed && -p.landSpeed > 5) sfx.land(-p.landSpeed, mat);
    if (!wasWater && p.inWater) sfx.splash(Math.min(1.5, 0.5 + Math.abs(p.vel.y) * 0.08));
    if (!!p.headInWater !== !!this._under) { this._under = !!p.headInWater; sfx.setUnderwater(this._under); }
  }
  // 主菜单: 镜头绕着发射台上的火箭缓缓转圈
  menuFrame(dt) {
    this.time += dt;
    const pd = this.world.pad;
    if (!this.menuRocket && pd) {
      const rel = [];
      for (const dx of [-1, 0, 1]) rel.push({ dx, dy: 1, dz: 0, id: B.engine });
      for (const [dy, k] of [[2, 'fuel_tank'], [3, 'fuel_tank'], [4, 'oxy_tank'], [5, 'oxy_tank'], [6, 'heat_shield'], [7, 'cockpit']]) rel.push({ dx: 0, dy, dz: 0, id: B[k] });
      rel.push({ dx: 1, dy: 6, dz: 0, id: B.heat_shield }, { dx: -1, dy: 6, dz: 0, id: B.heat_shield }, { dx: 1, dy: 2, dz: 0, id: B.fin }, { dx: -1, dy: 2, dz: 0, id: B.fin });
      this.menuRocket = buildRocketMesh(rel); this.menuRocket.position.set(pd.x, pd.y, pd.z); this.scene.add(this.menuRocket);
      for (const e of this.menuRocket.userData.engines) { e.outer.visible = e.inner.visible = e.glow.visible = false; }
    }
    const a = this.time * 0.07 + 0.6;
    const cx = pd ? pd.x + 0.5 : this.player.pos.x, cz = pd ? pd.z + 0.5 : this.player.pos.z, cy = pd ? pd.y : this.player.pos.y;
    this.camera.fov = 48; this.camera.updateProjectionMatrix();
    const solid = (x, y, z) => { const d = BLOCKS[this.world.get(Math.floor(x), Math.floor(y), Math.floor(z))]; return d.opaque || d.key === 'leaves'; };
    const tgt = new THREE.Vector3(cx, cy + 4.2, cz);
    let best = null;
    for (let k = 0; k < 64 && !best; k++) {            // 找一个视线不被树挡住的角度
      const ang = a + k * 0.1, ox = cx + Math.cos(ang) * 27, oz = cz + Math.sin(ang) * 27;
      let oy = cy + 7 + Math.sin(this.time * 0.15) * 1.0;
      for (let j = 0; j < 20 && solid(ox, oy, oz); j++) oy += 1;
      let clear = true;
      for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2], [2, -2], [-2, 2]]) if (solid(ox + dx, oy, oz + dz) || solid(ox + dx, oy - 2, oz + dz)) clear = false;
      for (let i = 1; i < 9 && clear; i++) { const t = i / 9; if (solid(ox + (tgt.x - ox) * t, oy + (tgt.y - oy) * t, oz + (tgt.z - oz) * t)) clear = false; }
      if (clear) best = new THREE.Vector3(ox, oy, oz);
    }
    if (!best) best = new THREE.Vector3(cx + 27, cy + 14, cz);
    if (!this._menuP) this._menuP = best.clone(); else this._menuP.lerp(best, Math.min(1, dt * 1.5));
    this.camera.position.copy(this._menuP);
    const dir = tgt.clone().sub(this._menuP).normalize(), right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    this.camera.lookAt(tgt.clone().addScaledVector(right, -10));   // 火箭放在画面右侧,给菜单留位置
    this.worldRenderer.update(cx, cz, 6);
    this.sky.update(this.camera, this.time);
    if (this.menuRocket) this.menuRocket.userData.navLights.forEach((sp) => { const t = (this.time * 1.1 + sp.userData.ph) % 1.5; sp.material.opacity = t < 0.16 ? 1 : 0; sp.scale.setScalar(0.5); });
    this.drawScene(this.scene, this.camera, dt);
  }
  removeMenuRocket() { if (this.menuRocket) { this.scene.remove(this.menuRocket); this.menuRocket = null; } this.camera.fov = 75; this.camera.updateProjectionMatrix(); }

  // ---------- 主循环 ----------
  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    this.tickAssembly(dt);
    this.autosave(dt);
    if (this.net) this.net.update(dt);
    if (this.touchCtl) this.touchCtl.update();
    if (['space', 'ascent', 'descent', 'demowait'].includes(this.mode) && this.hand) this.hand.root.visible = false;
    if (this.helpOpen || this.menuOpen) {
      const sp = this.mode === 'space';
      this.drawScene(sp ? this.space.scene : this.scene, sp ? this.space.camera : this.camera, 0.016);
      return;
    }
    if (this.mode === 'space') {
      if (this.demo) this.demoSpaceTick(dt);
      this.space.update(dt, this.demo ? {} : this.player.keys);
      sfx.rocketMix({ power: this.space.ship ? this.space.ship.thrust * 0.7 : 0, vac: 1 });
      this.post.blur = 0; this.post.hurt = 0;
      this._hudT += dt; if (this._hudT > 0.1) { this._hudT = 0; this.updateSpaceHUD(); }
      this.space.drawMap();
      { const sp = this.space, sh = sp.ship, cp = !this.demo && sp.camMode === 0 && sh && sh.alive;
        if (cp !== !!this.cockpitOn) this.setCockpit(cp);
        if (cp) { const info = sp.info(); this.setCockpitHud({ items: [['速度', (sh.vel.length() * 36).toFixed(0) + ' km/h'], ['燃料', sh.fuel.toFixed(0) + ' / ' + sh.capacity, sh.fuel < 6], ['机体温度', sh.heat.toFixed(0) + ' %', sh.heat > 60], [info.tb ? info.tb.name : '目标', info.tb ? Math.max(0, info.dist).toFixed(0) + ' m' : '未选择']], power: sh.thrust, shake: sh.thrust * 0.4 }); } }
      this.drawScene(this.space.scene, this.space.camera, dt);
      return;
    }
    this.space.updateBodies(dt);
    if (this.mode === 'menu') { this.menuFrame(dt); return; }
    if (this.mode === 'demowait') {
      this.demoWait(dt);
      this.worldRenderer.update(this.player.pos.x, this.player.pos.z, 6);
      this.time += dt; this.sky.update(this.camera, this.time);
      this.drawScene(this.scene, this.camera, dt);
      return;
    }
    if (this.mode === 'ascent' || this.mode === 'descent') {
      this.cine.update(dt);
      this.worldRenderer.update(this.player.pos.x, this.player.pos.z, 6);
      this.time += dt; this.sky.update(this.camera, this.time);
      this.drawScene(this.scene, this.camera, dt);
      return;
    }
    if (this.mode === 'play') {
      if (this.noLock) {
        const k = this.player.keys, p = this.player;
        p.yaw += ((k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0)) * 2.2 * dt;
        p.pitch = Math.max(-1.55, Math.min(1.55, p.pitch + ((k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0)) * 1.6 * dt));
      }
      const pl0 = this.player, wasGround = pl0.onGround, wasWater = pl0.inWater;
      pl0.update(dt, this.planet.gravity);
      this.playFeel(dt, pl0, wasGround, wasWater);
      this.updateVitals(dt);
      this.handleInteraction(dt);
      this.post.hurt = Math.min(1, this.hurtFlash * 1.6);
      if (this.mobs && !this.demo) this.mobs.update(dt);
      if (this.drops) this.drops.update(dt);
      this._liqT = (this._liqT || 0) + dt; if (this._liqT > 0.14) { this._liqT = 0; this.world.tickLiquids(70); }
    }
    this.watchFps(dt);
    this._vT = (this._vT || 0) + dt;
    if (this._vT > 0.15) { this._vT = 0; this.renderVitals(); this.renderGuide(); this._qT = (this._qT || 0) + 1; if (this._qT % 3 === 0) this.renderQuests(); }
    for (const f of this.furnaces.values()) f.tick(dt);
    this._uiT += dt; if (this._uiT > 0.1) { this._uiT = 0; this.ui.tick(); }

    sfx.rocket(0);
    this._mapT += dt; if (this._mapT > 0.1 && !$('hud').classList.contains('hidden')) { this._mapT = 0; this.space.drawMap(this.planetId); }
    this.worldRenderer.update(this.player.pos.x, this.player.pos.z, 2);
    this.player.applyCamera(this.third);
    { const hs = this.inv.slots[this.selected]; this.hand.update(dt, hs ? hs.item : null, this.third === 0 && ['play', 'pause', 'ui'].includes(this.mode) && !this.cockpitOn, Math.hypot(this.player.vel.x, this.player.vel.z) > 1 && this.player.onGround); }
    this.model.root.visible = this.third > 0;
    if (this.third > 0) {
      const pl = this.player;
      this.model.root.position.copy(pl.pos);
      this.model.root.rotation.y = pl.yaw;
      this.model.animate(dt, Math.hypot(pl.vel.x, pl.vel.z), pl.pitch);
    }
    this.time += dt; this.sky.update(this.camera, this.time);
    const p = this.player.pos;
    const gy = this.world.surfaceY(Math.floor(p.x), Math.floor(p.z)), dep = gy - Math.floor(p.y);
    const depthTxt = dep >= 1 ? `<br><b style="color:#ffd34a">⛏ 地面下 ${dep} 格</b>` : (p.y - gy > 2 ? `<br>高出地面 ${Math.floor(p.y - gy - 1)} 格` : '');
    $('info').innerHTML = `${this.planet.name}${depthTxt}<br><span style="opacity:.7">X ${p.x.toFixed(0)}  Y ${p.y.toFixed(0)}  Z ${p.z.toFixed(0)}</span>`;
    this.drawScene(this.scene, this.camera, dt);
  }
}

window.__game = new Game();
window.__dbg = { B, BLOCKS, BODIES };
