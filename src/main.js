import * as THREE from 'three';
import { T } from './zh.js';
import { B, BLOCKS } from './blocks.js';
import { PLANETS } from './planets.js';
import { World, WorldRenderer } from './world.js';
import { Player } from './player.js';
import { Inventory } from './inventory.js';
import { ITEMS, itemIcon, itemName } from './items.js';

const $ = (id) => document.getElementById(id);

class Game {
  constructor() {
    this.canvas = $('game');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.05, 600);
    this.inv = new Inventory(36);
    this.selected = 0;
    this.third = false;
    this.mode = 'menu'; // menu | loading | play | pause
    this.mining = null;
    this.mouse = { left: false, right: false };
    this.placeCooldown = 0;
    this.planetId = 'earth';
    this.clock = new THREE.Clock();
    this.makeSky();
    this.bindUI();
    this.resize();
    addEventListener('resize', () => this.resize());
    this.loadPlanet('earth');
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------- 场景 ----------
  makeSky() {
    // 星空
    const n = 1500, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(450);
      p.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false }));
    this.scene.add(this.stars);
    // 太阳
    this.sun = new THREE.Mesh(new THREE.BoxGeometry(40, 40, 1), new THREE.MeshBasicMaterial({ color: 0xfff2a0, fog: false }));
    this.sun.position.set(250, 300, -250); this.sun.lookAt(0, 0, 0);
    this.scene.add(this.sun);
  }

  loadPlanet(id) {
    const planet = PLANETS[id];
    this.planetId = id; this.planet = planet;
    if (this.worldRenderer) this.worldRenderer.dispose();
    this.world = new World(planet);
    this.worldRenderer = new WorldRenderer(this.scene, this.world);
    if (!this.player) this.player = new Player(this.world, this.camera); else this.player.setWorld(this.world);
    this.scene.background = new THREE.Color(planet.sky);
    this.scene.fog = new THREE.Fog(planet.fog, planet.fogNear, planet.fogFar);
    this.stars.visible = planet.atmosphere < 0.5;
    this.sun.scale.setScalar(planet.id === 'mars' ? 0.7 : planet.id === 'venus' ? 1.4 : 1);
  }

  // ---------- 界面 ----------
  bindUI() {
    $('title').textContent = T.title; $('subtitle').textContent = T.subtitle;
    $('btn-start').textContent = T.start;
    $('controls').innerHTML = T.controls.map((c) => `<li>${c}</li>`).join('');
    $('pause-text').textContent = T.resume;
    $('btn-start').onclick = () => this.start();
    $('pause').onclick = () => this.canvas.requestPointerLock();

    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      if (locked) { this.mode = 'play'; $('pause').classList.add('hidden'); }
      else if (this.mode === 'play') { this.mode = 'pause'; $('pause').classList.remove('hidden'); this.mouse.left = this.mouse.right = false; }
    });
    addEventListener('keydown', (e) => {
      if (e.repeat && e.code !== 'KeyW') { /* 忽略重复 */ }
      this.player.keys[e.code] = true;
      if (this.mode !== 'play') return;
      if (/^Digit[1-9]$/.test(e.code)) this.select(+e.code.slice(5) - 1);
      if (e.code === 'F5') { e.preventDefault(); this.third = !this.third; }
      if (e.code === 'KeyF' && new URLSearchParams(location.search).has('creative')) this.player.fly = !this.player.fly;
    });
    addEventListener('keyup', (e) => { this.player.keys[e.code] = false; });
    addEventListener('mousemove', (e) => {
      if (this.mode !== 'play') return;
      this.player.yaw -= e.movementX * 0.0024;
      this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch - e.movementY * 0.0024));
    });
    addEventListener('mousedown', (e) => { if (this.mode !== 'play') return; if (e.button === 0) this.mouse.left = true; if (e.button === 2) { this.mouse.right = true; this.placeCooldown = 0; } });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { if (this.mode === 'play') this.select((this.selected + (e.deltaY > 0 ? 1 : 8)) % 9); });
    this.inv.onChange = () => this.renderHotbar();
    this.renderHotbar();
  }

  select(i) { this.selected = i; this.renderHotbar(); }

  renderHotbar() {
    const hb = $('hotbar');
    hb.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const s = this.inv.slots[i];
      const d = document.createElement('div');
      d.className = 'slot' + (i === this.selected ? ' sel' : '');
      if (s) d.innerHTML = `<img src="${itemIcon(s.item)}" alt=""><span class="n">${s.count > 1 ? s.count : ''}</span>`;
      hb.appendChild(d);
    }
  }

  toast(text) {
    const t = $('toast'); t.textContent = text; t.style.opacity = 1;
    clearTimeout(this._tt); this._tt = setTimeout(() => (t.style.opacity = 0), 1600);
  }

  async start() {
    $('menu').classList.add('hidden');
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
    if (new URLSearchParams(location.search).has('creative')) {
      for (const k of ['planks', 'table', 'furnace', 'log', 'glass', 'metal', 'stone', 'dirt', 'sand']) this.inv.add(k, 64);
    }
    this.toast(T.hint.start);
    this.mode = 'pause';
    $('pause').classList.remove('hidden');
    try { this.canvas.requestPointerLock(); } catch (e) { /* 需要用户手势 */ }
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  // ---------- 交互 ----------
  handleInteraction(dt) {
    const p = this.player;
    const hit = p.raycast(6);
    this.hit = hit;
    // 目标方块线框
    if (!this.outline) {
      this.outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)), new THREE.LineBasicMaterial({ color: 0x000000 }));
      this.scene.add(this.outline);
    }
    this.outline.visible = !!hit;
    if (hit) this.outline.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);

    // 挖掘
    const wrap = $('break-wrap'), bar = $('break-bar');
    if (this.mouse.left && hit) {
      const same = this.mining && this.mining.x === hit.x && this.mining.y === hit.y && this.mining.z === hit.z;
      if (!same) this.mining = { x: hit.x, y: hit.y, z: hit.z, t: 0 };
      const def = BLOCKS[hit.id];
      this.mining.t += dt;
      const need = def.hardness === Infinity ? Infinity : def.hardness * 0.7;
      wrap.style.display = 'block'; bar.style.width = Math.min(1, this.mining.t / need) * 100 + '%';
      if (this.mining.t >= need) {
        this.world.set(hit.x, hit.y, hit.z, B.air);
        if (def.drop) { this.inv.add(def.drop, 1); this.toast('+1 ' + itemName(def.drop)); }
        this.mining = null;
      }
    } else { this.mining = null; wrap.style.display = 'none'; }

    // 放置
    this.placeCooldown -= dt;
    if (this.mouse.right && hit && this.placeCooldown <= 0) {
      this.placeCooldown = 0.22;
      const slot = this.inv.slots[this.selected];
      if (slot && ITEMS[slot.item].block !== undefined) {
        const x = hit.x + hit.nx, y = hit.y + hit.nz * 0 + hit.ny, z = hit.z + hit.nz;
        const target = BLOCKS[this.world.get(x, y, z)];
        if ((target.key === 'air' || target.liquid) && !p.intersectsBlock(x, y, z)) {
          this.world.set(x, y, z, ITEMS[slot.item].block);
          this.inv.takeFrom(this.selected, 1);
        }
      }
    }
  }

  // ---------- 主循环 ----------
  frame() {
    const dt = this.clock.getDelta();
    if (this.mode === 'play') {
      this.player.update(dt, this.planet.gravity);
      this.handleInteraction(dt);
    }
    this.worldRenderer.update(this.player.pos.x, this.player.pos.z, 2);
    this.player.applyCamera(this.third);
    // 天空物体跟随相机
    this.stars.position.copy(this.camera.position);
    this.sun.position.copy(this.camera.position).add(new THREE.Vector3(250, 300, -250));
    this.sun.lookAt(this.camera.position);
    const p = this.player.pos;
    $('info').innerHTML = `${this.planet.name}<br>X ${p.x.toFixed(1)}  Y ${p.y.toFixed(1)}  Z ${p.z.toFixed(1)}`;
    this.renderer.render(this.scene, this.camera);
  }
}

window.__game = new Game();
