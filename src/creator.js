import * as THREE from 'three';
import { DEFAULT_SKIN, HAIR_STYLES, PlayerModel, paintSkin, canvasFromImage, loadSkinSettings, loadCustomPng, saveSkin } from './skin.js';
import { UI } from './zh.js';

const $ = (id) => document.getElementById(id);
const COLORS = [['skin', '皮肤'], ['hair', '头发'], ['eyes', '眼睛'], ['shirt', '上衣'], ['pants', '裤子'], ['shoes', '鞋子']];

// 角色自定义界面 (带 3D 预览)
export class Creator {
  constructor(game) {
    this.game = game;
    this.opts = loadSkinSettings();
    this.png = loadCustomPng();       // 玩家上传的皮肤 (dataURL)
    this.customCanvas = null;
    try { this.renderer = new THREE.WebGLRenderer({ canvas: $('cr-canvas'), antialias: false, alpha: true }); this.renderer.setSize(300, 380, false); } catch (e) { this.renderer = null; }
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, 300 / 380, 0.1, 50);
    this.cam.position.set(0, 1.0, 4.6); this.cam.lookAt(0, 0.9, 0);
    this.model = new PlayerModel(this.currentCanvas());
    this.model.root.rotation.y = Math.PI * 0.85;
    this.scene.add(this.model.root);
    this.drag = null; this.auto = true;
    const c = $('cr-canvas');
    c.addEventListener('mousedown', (e) => { this.drag = e.clientX; this.auto = false; });
    addEventListener('mouseup', () => (this.drag = null));
    addEventListener('mousemove', (e) => { if (this.drag !== null) { this.model.root.rotation.y += (e.clientX - this.drag) * 0.012; this.drag = e.clientX; } });
    this.buildControls();
    if (this.png) { const img = new Image(); img.onload = () => { this.customCanvas = canvasFromImage(img); this.refresh(); }; img.src = this.png; }
    $('btn-character').onclick = () => this.open();
    $('cr-back').onclick = () => this.close();
    $('cr-save').onclick = () => { saveSkin(this.opts, this.png); this.game.skinOpts = { ...this.opts }; this.game.applySkin(this.currentCanvas()); this.close(); };
    $('cr-random').onclick = () => this.randomize();
    $('cr-default').onclick = () => { this.opts = { ...DEFAULT_SKIN }; this.png = null; this.customCanvas = null; this.buildControls(); this.refresh(); };
    $('cr-file').onchange = (e) => this.upload(e.target.files[0]);
    this.running = false;
  }
  currentCanvas() { return this.customCanvas || paintSkin(this.opts); }
  refresh() { this.model.setCanvas(this.currentCanvas()); }

  buildControls() {
    const o = this.opts, box = $('cr-controls');
    let h = '';
    for (const [k, label] of COLORS) h += `<label>${label}<input type="color" data-k="${k}" value="${o[k]}"></label>`;
    h += `<label>发型<select data-k="hairStyle">${Object.entries(HAIR_STYLES).map(([k, v]) => `<option value="${k}"${o.hairStyle === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>`;
    h += `<label>眼镜<input type="checkbox" data-k="glasses"${o.glasses ? ' checked' : ''}></label>`;
    h += `<label>帽子<input type="checkbox" data-k="cap"${o.cap ? ' checked' : ''}></label>`;
    box.innerHTML = h;
    box.oninput = (e) => {
      const k = e.target.dataset.k; if (!k) return;
      this.opts[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      this.customCanvas = null; this.png = null; this.refresh();
    };
  }
  randomize() {
    const rc = () => '#' + [0, 0, 0].map(() => Math.floor(40 + Math.random() * 200).toString(16).padStart(2, '0')).join('');
    const skins = ['#f1c9a5', '#e0ac8a', '#c68642', '#8d5524', '#ffdbac', '#f4b183'];
    this.opts = { ...this.opts, skin: skins[Math.floor(Math.random() * skins.length)], hair: rc(), eyes: rc(), shirt: rc(), pants: rc(), shoes: rc(),
      hairStyle: Object.keys(HAIR_STYLES)[Math.floor(Math.random() * 4)], glasses: Math.random() < 0.3, cap: Math.random() < 0.25 };
    this.customCanvas = null; this.png = null; this.buildControls(); this.refresh();
  }
  upload(file) {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        if (img.width !== 64 || (img.height !== 64 && img.height !== 32)) { alert('请上传 64×64 的 Minecraft 皮肤 PNG'); return; }
        this.customCanvas = canvasFromImage(img); this.png = r.result; this.refresh();
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  }
  open() { $('menu').classList.add('hidden'); $('creator').classList.remove('hidden'); this.running = true; this.auto = true; this.loop(); }
  close() { $('creator').classList.add('hidden'); $('menu').classList.remove('hidden'); this.running = false; }
  loop() {
    if (!this.running) return;
    if (this.auto) this.model.root.rotation.y += 0.012;
    this.model.animate(0.016, 0.3);
    if (this.renderer) this.renderer.render(this.scene, this.cam);
    requestAnimationFrame(() => this.loop());
  }
}
