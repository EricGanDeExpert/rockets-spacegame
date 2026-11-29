import * as THREE from 'three';

// 标准 Minecraft 64x64 皮肤布局: 玩家可以上传自己的皮肤 PNG
export const DEFAULT_SKIN = {
  skin: '#e0ac8a', hair: '#4a2f1b', eyes: '#3b6fd4', shirt: '#2fa6d6', pants: '#3a3f8f', shoes: '#555555',
  hairStyle: 'short', glasses: false, cap: false,
};
export const HAIR_STYLES = { short: '短发', long: '长发', spiky: '刺猬头', bald: '光头' };

const STORE = 'rockets_skin_v1';
export function loadSkinSettings() {
  try { return { ...DEFAULT_SKIN, ...(JSON.parse(localStorage.getItem(STORE) || '{}').opts || {}) }; } catch (e) { return { ...DEFAULT_SKIN }; }
}
export function loadCustomPng() { try { return JSON.parse(localStorage.getItem(STORE) || '{}').png || null; } catch (e) { return null; } }
export function saveSkin(opts, png) { try { localStorage.setItem(STORE, JSON.stringify({ opts, png })); } catch (e) { /* 存储已满或被禁用 */ } }

// 各部位 [u, v, 宽, 高, 深]
const PARTS = {
  head: [0, 0, 8, 8, 8], body: [16, 16, 8, 12, 4], armR: [40, 16, 4, 12, 4], legR: [0, 16, 4, 12, 4], armL: [32, 48, 4, 12, 4], legL: [16, 48, 4, 12, 4],
};
function faces([u, v, w, h, d]) {
  return {
    top: [u + d, v, w, d], bottom: [u + d + w, v, w, d], right: [u, v + d, d, h], front: [u + d, v + d, w, h],
    left: [u + d + w, v + d, d, h], back: [u + 2 * d + w, v + d, w, h],
  };
}
const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
  return `rgb(${c})`;
};

// 根据选项绘制皮肤贴图
export function paintSkin(o) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  const rnd = (x, y) => 0.96 + ((x * 31 + y * 17) % 7) * 0.012; // 轻微噪点,更像像素画
  const paint = (part, fn) => {
    const fc = faces(PARTS[part]);
    for (const [name, [fx, fy, fw, fh]] of Object.entries(fc)) {
      for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
        const col = fn(name, x, y, fw, fh);
        if (!col) continue;
        c.fillStyle = col; c.fillRect(fx + x, fy + y, 1, 1);
      }
    }
  };
  const skinC = (x, y) => shade(o.skin, rnd(x, y));
  // 头
  paint('head', (f, x, y, w, h) => {
    let col = skinC(x, y);
    const hair = shade(o.hair, rnd(x, y));
    if (o.hairStyle !== 'bald') {
      if (f === 'top') col = hair;
      else if (f === 'back') col = o.hairStyle === 'long' || o.hairStyle === 'short' ? hair : (y < 5 ? hair : col);
      else if (f === 'front') { if (y < 2 || (o.hairStyle === 'spiky' && y < 3 && x % 2 === 0)) col = hair; if (o.hairStyle === 'long' && (x === 0 || x === 7) && y < 8) col = hair; }
      else { if (y < 3) col = hair; if (o.hairStyle === 'long' && x > 3) col = hair; }
    }
    if (f === 'front') {
      if (y === 4 && (x === 1 || x === 2 || x === 5 || x === 6)) col = x === 2 || x === 5 ? shade(o.eyes, 1) : '#ffffff';
      if (y === 5 && (x === 2 || x === 5)) col = shade(o.eyes, 0.6);
      if (y === 6 && (x === 3 || x === 4)) col = shade(o.skin, 0.8);
      if (y === 7 && (x === 3 || x === 4)) col = '#a34a4a';
      if (o.glasses && (((y === 3 || y === 6) && ((x >= 1 && x <= 2) || (x >= 5 && x <= 6))) || ((x === 0 || x === 3 || x === 4 || x === 7) && (y === 4 || y === 5)) || ((x === 1 || x === 6) && (y === 4 || y === 5)) || ((x === 2 || x === 5) && y !== 4 && y !== 5 && false))) col = '#1c1c1c';
    }
    if (o.cap && (f === 'top' || (f !== 'bottom' && y < 2))) col = f === 'front' && y === 1 ? shade('#c93a3a', 0.8) : '#c93a3a';
    return col;
  });
  // 身体
  paint('body', (f, x, y) => (f === 'bottom' ? shade(o.pants, 1) : f === 'top' ? skinC(x, y) : shade(o.shirt, rnd(x, y))));
  // 手臂 (袖子长度 4 格)
  const arm = (f, x, y) => (f === 'bottom' ? skinC(x, y) : f === 'top' ? shade(o.shirt, 1) : y < 4 ? shade(o.shirt, rnd(x, y)) : skinC(x, y));
  paint('armR', arm); paint('armL', arm);
  // 腿
  const leg = (f, x, y, w, h) => (f === 'top' ? shade(o.pants, 1) : f === 'bottom' ? shade(o.shoes, 1) : y >= h - 3 ? shade(o.shoes, rnd(x, y)) : shade(o.pants, rnd(x, y)));
  paint('legR', leg); paint('legL', leg);
  return cv;
}

// 从图片文件生成 64x64 贴图 (兼容 64x32 旧版皮肤)
export function canvasFromImage(img) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  c.drawImage(img, 0, 0);
  if (img.height === 32) { // 旧版: 左半身镜像复制
    const mirror = (sx, sy, w, h, dx, dy) => {
      const t = document.createElement('canvas'); t.width = w; t.height = h;
      const tc = t.getContext('2d'); tc.translate(w, 0); tc.scale(-1, 1); tc.drawImage(cv, sx, sy, w, h, 0, 0, w, h);
      c.drawImage(t, dx, dy);
    };
    mirror(0, 16, 16, 16, 16, 48); mirror(40, 16, 16, 16, 32, 48);
  }
  return cv;
}

// ---------- 3D 人物模型 ----------
const PX = 1.8 / 32;
function boxWithUV(part) {
  const [u, v, w, h, d] = PARTS[part];
  const g = new THREE.BoxGeometry(w, h, d);
  const fc = faces(PARTS[part]);
  // BoxGeometry 面顺序: +x -x +y -y +z -z;  人物面朝 -Z, 人物右手在 +X
  const order = [['right'], ['left'], ['top'], ['bottom'], ['back'], ['front']];
  const uv = g.attributes.uv;
  order.forEach(([name], i) => {
    const [fx, fy, fw, fh] = fc[name];
    const u0 = fx / 64, u1 = (fx + fw) / 64;
    let vt = 1 - fy / 64, vb = 1 - (fy + fh) / 64;
    if (name === 'top' || name === 'bottom') [vt, vb] = [vb, vt];
    uv.setXY(i * 4 + 0, u0, vt); uv.setXY(i * 4 + 1, u1, vt); uv.setXY(i * 4 + 2, u0, vb); uv.setXY(i * 4 + 3, u1, vb);
  });
  uv.needsUpdate = true;
  return g;
}

export class PlayerModel {
  constructor(canvas) {
    this.tex = new THREE.CanvasTexture(canvas);
    this.tex.magFilter = THREE.NearestFilter; this.tex.minFilter = THREE.NearestFilter; this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5 });
    this.root = new THREE.Group();
    const make = (part, px, py, pz, pivotY) => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(boxWithUV(part), this.mat);
      m.position.y = -pivotY; g.add(m); g.position.set(px, py, pz); this.root.add(g);
      return g;
    };
    // 坐标单位: 像素, 最后整体缩放
    this.head = make('head', 0, 24, 0, -4);
    this.body = make('body', 0, 18, 0, 0);
    this.armR = make('armR', 6, 24, 0, 6);
    this.armL = make('armL', -6, 24, 0, 6);
    this.legR = make('legR', 2, 12, 0, 6);
    this.legL = make('legL', -2, 12, 0, 6);
    this.root.scale.setScalar(PX);
    this.phase = 0;
  }
  setCanvas(canvas) { this.tex.image = canvas; this.tex.needsUpdate = true; }
  // speed: 水平速度, 用来摆动四肢
  animate(dt, speed, pitch = 0) {
    this.phase += dt * speed * 2.2;
    const a = Math.sin(this.phase) * Math.min(1, speed / 4) * 0.9;
    this.swing = Math.max(0, (this.swing || 0) - dt * 3);
    this.armR.rotation.x = this.swing > 0 ? -Math.sin(this.swing * Math.PI) * 1.7 : a; this.armL.rotation.x = -a;
    this.legR.rotation.x = -a; this.legL.rotation.x = a;
    this.head.rotation.x = -pitch * 0.6;
  }
}
