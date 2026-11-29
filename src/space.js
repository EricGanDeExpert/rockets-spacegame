import * as THREE from 'three';
import { buildRocketMesh, setFlames, engineWorld } from './rocket.js';
import { Sky } from './sky.js';
import { PointFX, glowTexture } from './fx.js';
import { sfx } from './audio.js';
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

// ---------- 着色器 ----------
const PLANET_V = `
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PLANET_F = `
precision highp float;
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
uniform sampler2D uMap; uniform vec3 uAtmo; uniform float uAtmoAmt, uSunI, uSpec, uAmb, uCloud;
uniform vec3 uSun;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec3 N = normalize(vN), L = normalize(uSun - vW), V = normalize(cameraPosition - vW);
  float ndl = dot(N, L);
  vec4 tex = texture2D(uMap, vUv);
  vec3 alb = tex.rgb;
  float diff = smoothstep(-0.06, 0.55, ndl);
  vec3 col = alb * (diff * uSunI * 1.55 + uAmb);
  // 晨昏线暖色
  float twi = exp(-pow(ndl / 0.16, 2.0));
  col += uAtmo * twi * uAtmoAmt * 0.22 * alb * uSunI;
  // 海面高光 (蓝色区域)
  float ocean = clamp((alb.b - alb.r * 1.4) * 6.0, 0.0, 1.0);
  vec3 H = normalize(L + V);
  col += vec3(1.0, 0.95, 0.85) * pow(max(dot(N, H), 0.0), 120.0) * uSpec * ocean * uSunI * 1.6;
  // 夜面城市灯光 (地球)
  if (uSpec > 0.0) { float land = 1.0 - ocean; float cl = step(0.62, h(floor(vUv * vec2(70.0, 35.0)))); float city = step(0.9, h(floor(vUv * vec2(1100.0, 550.0)))) * land * smoothstep(0.15, -0.2, ndl) * cl; col += vec3(1.0, 0.72, 0.38) * city * 1.1; }
  // 大气边缘光
  float fr = pow(1.0 - max(dot(N, V), 0.0), 2.6);
  col += uAtmo * fr * uAtmoAmt * (0.1 + 0.9 * smoothstep(-0.25, 0.5, ndl)) * uSunI;
  gl_FragColor = vec4(col, 1.0);
}`;
const CLOUD_F = `
precision highp float;
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
uniform sampler2D uMap; uniform vec3 uSun;
void main(){
  vec3 N = normalize(vN), L = normalize(uSun - vW);
  float a = texture2D(uMap, vUv).a;
  float ndl = smoothstep(-0.1, 0.5, dot(N, L));
  gl_FragColor = vec4(vec3(1.0) * (ndl * 1.5 + 0.015), a * 0.92);
}`;
const ATMO_F = `
precision highp float;
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
uniform vec3 uAtmo, uSun; uniform float uAmt, uPow;
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(uSun - vW);
  float ndv = max(dot(N, V), 0.0);
  float fr = pow(1.0 - ndv, uPow) * smoothstep(0.0, 0.28, ndv);
  float lit = 0.12 + 0.88 * smoothstep(-0.35, 0.45, dot(N, L));
  gl_FragColor = vec4(uAtmo * fr * lit * uAmt, fr * lit);
}`;
const RING_F = `
precision highp float;
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
uniform sampler2D uMap; uniform vec3 uSun, uC; uniform float uR;
void main(){
  vec4 t = texture2D(uMap, vec2(vUv.x, 0.5));
  vec3 L = normalize(uSun - vW);
  float tt = dot(uC - vW, L); float shadow = 0.0;
  if (tt > 0.0) { float d = length(vW + L * tt - uC); shadow = smoothstep(uR * 1.02, uR * 0.92, d); }
  vec3 V = normalize(cameraPosition - vW);
  float lit = 0.5 + 0.5 * abs(dot(normalize(vN), L));
  vec3 col = t.rgb * (1.0 - shadow * 0.93) * lit * 1.5;
  gl_FragColor = vec4(col, t.a * (1.0 - shadow * 0.55));
}`;
const SUN_F = `
precision highp float;
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
uniform float uTime;
float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y), mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.1 + 3.3; a *= 0.5; } return s; }
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  vec3 p = N * 2.4;
  float n = fbm(p + vec3(0.0, uTime * 0.035, 0.0));
  float n2 = fbm(p * 2.6 - uTime * 0.05 + n * 1.5);
  float limb = pow(max(dot(N, V), 0.0), 0.45);
  vec3 c = mix(vec3(1.0, 0.32, 0.04), vec3(1.0, 0.82, 0.3), n2);
  c = mix(c, vec3(1.0, 0.98, 0.8), smoothstep(0.55, 0.9, n2));
  c *= 1.0 - smoothstep(0.66, 0.74, fbm(p * 0.9 + 9.0)) * 0.55;       // 太阳黑子
  c *= (0.5 + 0.5 * limb);
  gl_FragColor = vec4(c * 1.6, 1.0);
}`;
const DUST_V = `
attribute vec3 aPos; uniform vec3 uCam; varying float vA;
void main(){ vec3 p = mod(aPos - uCam + 70.0, 140.0) - 70.0; vA = 1.0 - length(p) / 70.0;
  vec4 mv = viewMatrix * vec4(uCam + p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 1.6 + vA * 1.6; }`;
const DUST_F = `precision highp float; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.4, 1.0, d)) * vA * 0.55; gl_FragColor = vec4(vec3(0.75, 0.85, 1.0), a); }`;

const ATMO = {
  earth: { c: [0.32, 0.6, 1.0], amt: 1.0, pow: 2.4, k: 1.07 }, venus: { c: [1.0, 0.76, 0.36], amt: 1.1, pow: 2.2, k: 1.08 },
  mars: { c: [0.95, 0.58, 0.38], amt: 0.55, pow: 3.0, k: 1.05 }, jupiter: { c: [0.9, 0.7, 0.5], amt: 0.5, pow: 3.0, k: 1.04 },
  saturn: { c: [0.95, 0.85, 0.6], amt: 0.5, pow: 3.0, k: 1.04 }, uranus: { c: [0.45, 0.92, 0.98], amt: 0.9, pow: 2.4, k: 1.06 },
  neptune: { c: [0.3, 0.45, 1.0], amt: 1.0, pow: 2.4, k: 1.06 }, moon: null, mercury: null,
};

function placeholder(color) { const d = new Uint8Array([color[0], color[1], color[2], 255, color[0], color[1], color[2], 255]); const t = new THREE.DataTexture(d, 2, 1, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }
function dataTex(buf, W, H) {
  const t = new THREE.DataTexture(new Uint8Array(buf), W, H, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
function ringTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 4; const x = c.getContext('2d'), img = x.createImageData(1024, 4), rnd = mulberry32(5);
  for (let i = 0; i < 1024; i++) {
    const r = i / 1023; let a = 0, tone = 0.8;
    if (r < 0.14) a = 0.12 + r * 1.2;                                  // C 环 (淡)
    else if (r < 0.52) { a = 0.78 + Math.sin(r * 140) * 0.1; tone = 0.85; } // B 环 (亮)
    else if (r < 0.58) a = 0.02;                                       // 卡西尼缝
    else if (r < 0.9) { a = 0.6 + Math.sin(r * 90) * 0.12; tone = 0.78; }   // A 环
    else if (r < 0.93) a = 0.05; else a = 0.28 * (1 - (r - 0.93) * 12);
    a *= 0.75 + rnd() * 0.25 + Math.sin(r * 400) * 0.05;
    const col = [232 * tone, 210 * tone, 165 * tone];
    for (let y = 0; y < 4; y++) { const n = (y * 1024 + i) * 4; img.data[n] = col[0]; img.data[n + 1] = col[1]; img.data[n + 2] = col[2]; img.data[n + 3] = Math.max(0, Math.min(1, a)) * 255; }
  }
  x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function labelTexture(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.font = '600 30px "PingFang SC","Microsoft YaHei",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 8; x.fillStyle = color; x.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Space {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.3, 9000);
    this.time = 0;
    this.camMode = 0;
    this.warp = 1;
    this.ship = null;
    this.target = null; this.ap = false;
    this.meshes = {}; this.parts = {}; this.labels = {};
    this.camPos = new THREE.Vector3(); this.roll = 0; this.intro = 1; this.turnIn = 0;
    this.build();
    this.mini = document.getElementById('minimap');
    this.mctx = this.mini.getContext('2d');
    this.mini.addEventListener('mousedown', (e) => this.mapClick(e));
  }

  build() {
    const sc = this.scene;
    // 星空 + 银河 (着色器天穹)
    this.sky = new Sky(sc); this.sky.setSpace(1); this.sky.u.uSunCol.value.setRGB(0, 0, 0); this.sky.u.uDay.value = 0; this.sky.u.uCloud.value = 0;
    // 光源: 太阳在原点 (不衰减), 加一点环境光让背光面不至于全黑
    sc.add(new THREE.PointLight(0xfff0dd, 5.0, 0, 0)); sc.add(new THREE.AmbientLight(0x3a4a70, 0.55));
    // 太阳: 等离子着色器 + 多层光晕
    this.sunU = { uTime: { value: 0 } };
    const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 64, 48), new THREE.ShaderMaterial({ uniforms: this.sunU, vertexShader: PLANET_V, fragmentShader: SUN_F }));
    sc.add(sun); this.sun = sun;
    const mkGlow = (stops, scale, color) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(stops, 256), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); sp.scale.setScalar(scale); sc.add(sp); return sp; };
    this.glows = [
      mkGlow([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,255,255,.55)'], [0.45, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']], SUN_R * 3.6, new THREE.Color(1.5, 0.85, 0.32)),
      mkGlow([[0, 'rgba(255,255,255,.5)'], [0.4, 'rgba(255,255,255,.1)'], [1, 'rgba(255,255,255,0)']], SUN_R * 8, new THREE.Color(0.45, 0.22, 0.08)),
    ];
    // 行星 (含大气、云、环), 轨道
    const sunPos = new THREE.Vector3(0, 0, 0);
    const texJobs = [];
    for (const b of Object.values(BODIES)) {
      const grp = new THREE.Group(); sc.add(grp); this.meshes[b.id] = grp;
      const dist = b.parent ? 400 : b.r, sunI = Math.max(0.5, Math.min(1.7, Math.pow(400 / dist, 0.55)));
      const atmo = ATMO[b.id];
      const mat = new THREE.ShaderMaterial({
        vertexShader: PLANET_V, fragmentShader: PLANET_F,
        uniforms: { uMap: { value: placeholder(b.color) }, uSun: { value: sunPos }, uAtmo: { value: new THREE.Vector3(...(atmo ? atmo.c : [0, 0, 0])) }, uAtmoAmt: { value: atmo ? atmo.amt : 0 }, uSunI: { value: sunI }, uSpec: { value: b.id === 'earth' ? 1 : 0 }, uAmb: { value: 0.012 }, uCloud: { value: 0 } },
      });
      const body = new THREE.Mesh(new THREE.SphereGeometry(b.R, 96, 64), mat); grp.add(body); grp.userData.body = body; grp.userData.mat = mat;
      grp.rotation.z = { earth: 0.41, mars: 0.44, saturn: 0.47, uranus: 1.7, neptune: 0.5, jupiter: 0.05 }[b.id] || 0.1;
      texJobs.push({ id: b.id, mat });
      if (atmo) {
        const sh = new THREE.Mesh(new THREE.SphereGeometry(b.R * atmo.k, 64, 48), new THREE.ShaderMaterial({
          vertexShader: PLANET_V, fragmentShader: ATMO_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
          uniforms: { uAtmo: { value: new THREE.Vector3(...atmo.c) }, uSun: { value: sunPos }, uAmt: { value: atmo.amt * 1.6 }, uPow: { value: atmo.pow } },
        }));
        grp.add(sh);
      }
      if (b.id === 'earth') {
        const cm = new THREE.ShaderMaterial({ vertexShader: PLANET_V, fragmentShader: CLOUD_F, transparent: true, depthWrite: false, uniforms: { uMap: { value: placeholder([255, 255, 255]) }, uSun: { value: sunPos } } });
        const cl = new THREE.Mesh(new THREE.SphereGeometry(b.R * 1.012, 96, 64), cm); grp.add(cl); grp.userData.clouds = cl; texJobs.push({ id: 'earth', clouds: true, mat: cm });
      }
      if (b.id === 'saturn') {
        const rg = new THREE.RingGeometry(b.R * 1.3, b.R * 2.45, 160, 4), uv = rg.attributes.uv, pos = rg.attributes.position;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - b.R * 1.3) / (b.R * 1.15), 0.5);
        const ring = new THREE.Mesh(rg, new THREE.ShaderMaterial({ vertexShader: PLANET_V, fragmentShader: RING_F, transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uMap: { value: ringTexture() }, uSun: { value: sunPos }, uC: { value: new THREE.Vector3() }, uR: { value: b.R } } }));
        ring.rotation.x = -Math.PI / 2; grp.add(ring); grp.userData.ring = ring;
      }
      if (!b.parent) {
        const pts = []; for (let i = 0; i <= 256; i++) pts.push(new THREE.Vector3(Math.cos(i / 256 * 6.2832) * b.r, 0, Math.sin(i / 256 * 6.2832) * b.r));
        sc.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x4a6a9a, transparent: true, opacity: 0.22, depthWrite: false })));
      }
      // 名字标签
      const lab = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(b.name, '#ffffff'), transparent: true, depthTest: false, depthWrite: false, opacity: 0.85, fog: false }));
      lab.renderOrder = 20; sc.add(lab); this.labels[b.id] = { sp: lab, key: 'w' };
    }
    // 目标圈
    const rc = document.createElement('canvas'); rc.width = rc.height = 128; const rx = rc.getContext('2d'); rx.strokeStyle = '#7dff7d'; rx.lineWidth = 5; rx.shadowColor = '#7dff7d'; rx.shadowBlur = 12;
    for (let i = 0; i < 4; i++) { rx.beginPath(); rx.arc(64, 64, 52, i * 1.5708 + 0.25, i * 1.5708 + 1.3); rx.stroke(); }
    this.reticle = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(rc), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.6, 1.6, 1.6) }));
    this.reticle.renderOrder = 19; this.reticle.visible = false; sc.add(this.reticle);
    // 小行星带 (火星与木星之间)
    const N = 2200, rock = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0x8a8278, roughness: 0.95, metalness: 0.05, flatShading: true }), N);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), rr = mulberry32(77);
    for (let i = 0; i < N; i++) {
      const a = rr() * 6.2832, d = 700 + (rr() + rr() - 1) * 55, sc2 = 0.25 + Math.pow(rr(), 3) * 1.8;
      v3.set(Math.cos(a) * d, (rr() - 0.5) * 12, Math.sin(a) * d); e.set(rr() * 6, rr() * 6, rr() * 6); q.setFromEuler(e); s3.set(sc2 * (0.7 + rr() * 0.6), sc2 * (0.7 + rr() * 0.6), sc2 * (0.7 + rr() * 0.6));
      m4.compose(v3, q, s3); rock.setMatrixAt(i, m4);
    }
    this.belt = rock; sc.add(rock);
    // 飞行尘埃 (让速度看得见)
    const dn = 700, dp = new Float32Array(dn * 3), dr = mulberry32(5);
    for (let i = 0; i < dn * 3; i++) dp[i] = dr() * 140;
    const dg = new THREE.BufferGeometry(); dg.setAttribute('aPos', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dn * 3), 3));
    this.dustU = { uCam: { value: new THREE.Vector3() } };
    this.dust = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: this.dustU, vertexShader: DUST_V, fragmentShader: DUST_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.dust.frustumCulled = false; sc.add(this.dust);
    // 尾焰粒子
    this.fire = new PointFX(sc, { max: 1200 }); this.glint = new PointFX(sc, { max: 500 });
    this.startTextures(texJobs);
    this.updateBodies(0);
  }
  // 行星贴图在 Web Worker 里生成 (不卡界面); 不支持时退回主线程分批生成
  startTextures(jobs) {
    const W = 1024, H = 512;
    let worker = null;
    try { worker = new Worker(new URL('./planetworker.js', import.meta.url), { type: 'module' }); } catch (e) { worker = null; }
    const apply = (job, buf) => { const t = dataTex(buf, W, H); job.mat.uniforms.uMap.value = t; };
    if (worker) {
      const order = ['earth', 'moon', 'mars', 'venus', 'jupiter', 'saturn', 'uranus', 'neptune', 'mercury'];
      jobs.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id) || (a.clouds ? 1 : -1));
      worker.onmessage = (e) => { const { id, clouds, buf } = e.data; const job = jobs.find((j) => j.id === id && !!j.clouds === !!clouds); if (job) apply(job, buf); };
      worker.onerror = () => { worker = null; this.fallbackTextures(jobs, apply, W, H); };
      for (const j of jobs) worker.postMessage({ id: j.id, clouds: !!j.clouds, W, H });
    } else this.fallbackTextures(jobs, apply, W, H);
  }
  fallbackTextures(jobs, apply, W, H) {
    let i = 0;
    const next = () => { if (i >= jobs.length) return; const j = jobs[i++]; import('./planetgen.js').then((m) => { const px = j.clouds ? m.renderCloudData(W / 2, H / 2) : m.renderPlanetData(j.id, W / 2, H / 2); apply(j, px.buffer); setTimeout(next, 30); }); };
    setTimeout(next, 1500);
  }
  bodyPos(b, t = this.time) {
    const a = b.ang + b.w * t;
    const base = b.parent ? this.bodyPos(BODIES[b.parent], t) : { x: 0, z: 0 };
    return { x: base.x + Math.cos(a) * b.r, z: base.z + Math.sin(a) * b.r };
  }
  updateBodies(dt) {
    this.time += dt;
    for (const b of Object.values(BODIES)) {
      const p = this.bodyPos(b), g = this.meshes[b.id]; g.position.set(p.x, 0, p.z);
      g.userData.body.rotation.y += dt * 0.12 * (b.id === 'jupiter' || b.id === 'saturn' ? 3 : 1);
      if (g.userData.clouds) g.userData.clouds.rotation.y += dt * 0.15;
      if (g.userData.ring) g.userData.ring.material.uniforms.uC.value.set(p.x, 0, p.z);
    }
    this.sun.rotation.y += dt * 0.02; this.sunU.uTime.value = this.time;
    this.belt.rotation.y += dt * 0.0006;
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
      heading: 0.4, fuel, capacity, oxy: oxySeconds, oxyMax: oxySeconds, shields, heat: 0, thrust: 1, alive: true, fromBody, len: box.max.y - box.min.y,
    };
    this.target = null; this.ap = false; this.warp = 1; this.camMode = 1; this.msg = ''; this.fuelOut = false;
    this.intro = 0; this.camInit = false; this.fire.clear(); this.glint.clear();
    root.position.set(this.ship.pos.x, 0, this.ship.pos.y); root.rotation.y = -this.ship.heading - Math.PI / 2;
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
    const mx = (e.clientX - r.left) * (220 / r.width), my = (e.clientY - r.top) * (220 / r.height);
    if (Math.hypot(mx - 202, my - 17) < 11) { this.game.toggleMap(true); return; }          // 右上角: 隐藏地图
    if (my < 30) {                                                                           // 顶部: 切换 内圈 / 全景
      if (mx >= 10 && mx < 56) { this.zoom = 'inner'; return; }
      if (mx >= 58 && mx < 104) { this.zoom = 'full'; return; }
    }
    let best = null, bd = 16;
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
    this.turnIn = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    const turn = this.turnIn * 1.8 * dt;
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
      if (remain <= 0.5) { this.ap = false; this.game.toast(`${S.arrived}: ${info.tb.name}`); sfx.arrive(); }
    } else {
      // 手动推进
      if (sh.fuel > 0) {
        if (keys.KeyW) { sh.vel.addScaledVector(fwd, 5 * dt); burning.v = BURN_THUSTER; }
        if (keys.KeyS && sh.vel.length() > 0.05) { const d = sh.vel.clone().normalize(); const dv = Math.min(5 * dt, sh.vel.length()); sh.vel.addScaledVector(d, -dv); burning.v = BURN_THUSTER; }
        if (keys.KeyX) { const dv = Math.min(9 * dt, sh.vel.length()); if (dv > 0) { sh.vel.setLength(sh.vel.length() - dv); burning.v = BURN_THUSTER; } }
      }
    }
    if (this.intro < 0.5) burning.v = Math.max(burning.v, 0.001);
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
    sh.root.updateMatrixWorld(true);
    const tNow = performance.now() / 1000;
    setFlames(sh.rocket, sh.thrust * (sh.alive ? 1 : 0), tNow, 1);
    sh.rocket.children.forEach((c) => { /* 保持火焰比例随飞船缩放 */ });
    this.effects(dt, sh);
    this.updateCamera(dt);
    this.updateLabels();
    // 可降落?
    this.canLand = null;
    for (const b of Object.values(BODIES)) {
      const p = this.bodyPos(b), dd = Math.hypot(sh.pos.x - p.x, sh.pos.y - p.z);
      if (b.planet && dd < b.R * 3.4 + 4) this.canLand = b;
    }
  }

  die(reason) { const sh = this.ship; if (!sh.alive) return; sh.alive = false; this.game.onShipDeath(reason); }

  // 尾焰粒子、飞行尘埃
  effects(dt, sh) {
    const es = sh.rocket.userData.engines || [];
    const fwd = new THREE.Vector3(Math.cos(sh.heading), 0, Math.sin(sh.heading));
    if (sh.thrust > 0.05 && es.length) {
      this._acc = (this._acc || 0) + dt * 90 * sh.thrust;
      while (this._acc >= 1) {
        this._acc--;
        const i = (Math.random() * es.length) | 0, p = engineWorld(sh.rocket, i);
        const sp = 7 + Math.random() * 6, j = 0.5;
        this.fire.emit(p.x, p.y, p.z, -fwd.x * sp + sh.vel.x * 0.35 + (Math.random() - 0.5) * j, (Math.random() - 0.5) * j, -fwd.z * sp + sh.vel.y * 0.35 + (Math.random() - 0.5) * j, 0.45 + Math.random() * 0.5, 0.9, 0.12, [4, 1.7, 0.5], [0.6, 0.1, 0.03], 0.8, 0.9, 0);
        if (Math.random() < 0.55) this.glint.emit(p.x, p.y, p.z, -fwd.x * 2 + sh.vel.x * 0.9, 0, -fwd.z * 2 + sh.vel.y * 0.9, 2.4 + Math.random() * 1.2, 0.55, 1.5, [1.0, 0.55, 0.25], [0.25, 0.3, 0.6], 0.28, 0.1, 0);
      }
    }
    const h = this.game.renderer.domElement.clientHeight || innerHeight;
    for (const f of [this.fire, this.glint]) { f.setView(this.camera, h); f.update(dt); }
    this.dustU.uCam.value.copy(this.camera.position);
    this.sky.update(this.camera, this.time * 0.1);
  }
  updateLabels() {
    const cam = this.camera.position;
    for (const b of Object.values(BODIES)) {
      const L = this.labels[b.id], g = this.meshes[b.id], d = cam.distanceTo(g.position);
      const locked = b.planet && !this.game.isUnlocked(b.id), isT = this.target === b.id;
      const key = (isT ? 't' : locked ? 'l' : 'w') + (this.game.stats.keys && this.game.stats.keys[b.id] ? 'd' : '');
      if (key !== L.key) { L.key = key; L.sp.material.map = labelTexture((locked ? '🔒 ' : '') + b.name + (key.endsWith('d') ? ' ✔' : ''), isT ? '#7dff7d' : locked ? '#9aa4b8' : '#ffffff'); L.sp.material.needsUpdate = true; }
      L.sp.position.set(g.position.x, b.R * 1.55 + 1.5 + d * 0.012, g.position.z);
      const s = Math.max(5, d * 0.1); L.sp.scale.set(s * 2, s * 0.5, 1);
      L.sp.material.opacity = d < b.R * 2.5 ? 0 : isT ? 1 : d > 450 ? 0 : 0.8;
    }
    const tb = this.target && BODIES[this.target];
    this.reticle.visible = !!tb;
    if (tb) {
      const g = this.meshes[tb.id], d = cam.distanceTo(g.position);
      this.reticle.position.copy(g.position); const sc = Math.max(tb.R * 3.4, d * 0.07) * (1 + 0.05 * Math.sin(this.time * 4)); this.reticle.scale.setScalar(sc);
      this.reticle.material.rotation = this.time * 0.4;
    }
  }
  updateCamera(dt) {
    const sh = this.ship, cam = this.camera;
    this.intro = Math.min(1, this.intro + dt / 4.2);
    const ik = this.intro * this.intro * (3 - 2 * this.intro);
    const f = new THREE.Vector3(Math.cos(sh.heading), 0, Math.sin(sh.heading));
    const target = new THREE.Vector3(sh.pos.x, 0, sh.pos.y);
    const len = Math.max(3, sh.len * 0.5);
    let want, look = target.clone().addScaledVector(f, len * 0.45);
    if (this.demo) {
      const a = Math.sin(this.time * 0.25) * 1.1, g = new THREE.Vector3(Math.cos(sh.heading + a), 0, Math.sin(sh.heading + a));
      want = target.clone().addScaledVector(g, -(8 + len * 2.6)).add(new THREE.Vector3(0, 3 + len + Math.cos(this.time * 0.2) * 2, 0));
    } else if (this.camMode === 0) {          // 第一人称: 坐在驾驶舱里,朝飞船前进的方向看
      cam.position.copy(target).add(new THREE.Vector3(0, 0.4, 0));
      cam.up.set(0, 1, 0);
      cam.lookAt(target.clone().addScaledVector(f, 200).add(new THREE.Vector3(0, 0.4, 0)));
      this.roll = (this.roll || 0) + (-this.turnIn * 0.18 - (this.roll || 0)) * Math.min(1, 4 * dt);
      cam.rotateZ(this.roll); cam.fov = 70 + Math.min(10, sh.vel.length() * 0.7); cam.updateProjectionMatrix();
      sh.root.visible = false; this.camInit = false; return;
    } else if (this.camMode === 1) {          // 第三人称: 起飞后先贴近机身再慢慢拉开
      const dist = (6 + len * 2.2) * (0.5 + 0.5 * ik), hgt = (2.6 + len * 0.9) * (0.7 + 0.3 * ik);
      const side = new THREE.Vector3(-f.z, 0, f.x).multiplyScalar((1 - ik) * len * 1.4);
      want = target.clone().addScaledVector(f, -dist).add(new THREE.Vector3(0, hgt, 0)).add(side);
    } else { want = target.clone().add(new THREE.Vector3(0, 220, 0.01)); look = target; }
    sh.root.visible = true;
    if (!this.camInit) { this.camPos.copy(want); this.camInit = true; }
    else this.camPos.lerp(want, this.camMode === 1 || this.demo ? 1 - Math.exp(-dt * 4.5) : 1);
    cam.position.copy(this.camPos);
    // 转弯时机身带一点侧倾
    this.roll += (this.turnIn * 0.1 - this.roll) * Math.min(1, dt * 3);
    cam.up.set(Math.sin(this.roll), Math.cos(this.roll), 0);
    cam.lookAt(look);
    const fov = 52 + Math.min(sh.vel.length(), 16) * 0.8 + (1 - ik) * 8;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  // ---------- 小地图 (按屏幕像素密度绘制,保持清晰) ----------
  drawMap(playerBody) {
    const c = this.mctx, W = 220, dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1));
    if (this.mini.width !== Math.round(W * dpr)) { this.mini.width = this.mini.height = Math.round(W * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.updateRange(playerBody);
    const sc = 100 / this.mapRange, T = performance.now() / 1000, far = this.mapRange > 1000, inSpace = this.game.mode === 'space';
    const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    c.clearRect(0, 0, W, W);
    c.save(); rr(0, 0, W, W, 16); c.clip();
    const bg = c.createRadialGradient(110, 110, 10, 110, 110, 160); bg.addColorStop(0, '#0f1c40'); bg.addColorStop(1, '#050a1c');
    c.fillStyle = bg; c.fillRect(0, 0, W, W);
    // 星点
    c.fillStyle = 'rgba(200,220,255,.35)'; for (let i = 0; i < 40; i++) { const x = (i * 53.7) % W, y = (i * 91.3 + 17) % W; c.fillRect(x, y, 1, 1); }
    // 轨道
    c.lineWidth = 1;
    for (const b of Object.values(BODIES)) if (!b.parent) { c.strokeStyle = 'rgba(140,175,245,.2)'; c.beginPath(); c.arc(110, 110, b.r * sc, 0, 6.2832); c.stroke(); }
    // 太阳
    const sg = c.createRadialGradient(110, 110, 0, 110, 110, 22); sg.addColorStop(0, 'rgba(255,220,120,.9)'); sg.addColorStop(0.35, 'rgba(255,160,50,.35)'); sg.addColorStop(1, 'rgba(255,120,20,0)');
    c.fillStyle = sg; c.beginPath(); c.arc(110, 110, 22, 0, 6.2832); c.fill();
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(110, 110, 4.5, 0, 6.2832); c.fill();
    // 星球
    c.font = '600 11px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    const pos = {};
    for (const b of Object.values(BODIES)) {
      const [x, y] = this.toMap(this.bodyPos(b)); pos[b.id] = [x, y];
      const locked = b.planet && !this.game.isUnlocked(b.id), done = this.game.stats.keys && this.game.stats.keys[b.id], dim = locked || !b.planet;
      const r = b.parent ? 2.6 : 4.4 + Math.min(2, b.R / 10), col = b.color;
      c.globalAlpha = dim ? 0.5 : 1;
      const g = c.createRadialGradient(x, y, 0, x, y, r * 3.2); g.addColorStop(0, `rgba(${col},.55)`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3.2, 0, 6.2832); c.fill();
      const pg = c.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r); pg.addColorStop(0, `rgb(${Math.min(255, col[0] + 70)},${Math.min(255, col[1] + 70)},${Math.min(255, col[2] + 70)})`); pg.addColorStop(1, `rgb(${col})`);
      c.fillStyle = pg; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
      if (b.id === 'saturn') { c.strokeStyle = 'rgba(235,215,160,.8)'; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y, r * 1.9, r * 0.6, -0.35, 0, 6.2832); c.stroke(); }
      if (!b.parent || this.target === b.id) {
        const ly = y - r - 5; c.lineWidth = 3; c.strokeStyle = 'rgba(4,8,22,.92)'; c.strokeText(b.name, x, ly); c.fillStyle = dim ? '#8fa0c4' : '#f2f6ff'; c.fillText(b.name, x, ly);
      }
      if (done) { c.fillStyle = '#67e8a0'; c.beginPath(); c.arc(x + r + 2.5, y - r - 1, 3, 0, 6.2832); c.fill(); c.strokeStyle = '#04201a'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + r + 1.2, y - r - 1); c.lineTo(x + r + 2.3, y - r + 0.2); c.lineTo(x + r + 4, y - r - 2.2); c.stroke(); }
      if (locked) { const lx = x + r + 2, ly2 = y + r + 1; c.fillStyle = '#9fb0d4'; rr(lx - 2.6, ly2 - 1, 5.2, 4.2, 1); c.fill(); c.strokeStyle = '#9fb0d4'; c.lineWidth = 1; c.beginPath(); c.arc(lx, ly2 - 1, 1.6, Math.PI, 0); c.stroke(); }
      c.globalAlpha = 1;
    }
    // 目标: 虚线航线 + 脉动圈
    const sh = this.ship;
    if (this.target && pos[this.target]) {
      const [tx, ty] = pos[this.target], pulse = 9 + Math.sin(T * 4) * 1.2;
      c.strokeStyle = '#67e8a0'; c.lineWidth = 1.6; c.beginPath(); c.arc(tx, ty, pulse, 0, 6.2832); c.stroke();
      if (sh && inSpace) { const [x, y] = this.toMap({ x: sh.pos.x, z: sh.pos.y }); c.strokeStyle = 'rgba(103,232,160,.55)'; c.setLineDash([4, 4]); c.lineDashOffset = -T * 8; c.beginPath(); c.moveTo(x, y); c.lineTo(tx, ty); c.stroke(); c.setLineDash([]); }
    }
    // 飞船 / 当前所在星球
    if (sh && inSpace) {
      const [x, y] = this.toMap({ x: sh.pos.x, z: sh.pos.y });
      const g = c.createRadialGradient(x, y, 0, x, y, 12); g.addColorStop(0, 'rgba(255,110,70,.55)'); g.addColorStop(1, 'rgba(255,110,70,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 12, 0, 6.2832); c.fill();
      c.save(); c.translate(x, y); c.rotate(sh.heading); c.fillStyle = '#fff'; c.strokeStyle = '#ff5a3a'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(7, 0); c.lineTo(-4.5, 4.5); c.lineTo(-2, 0); c.lineTo(-4.5, -4.5); c.closePath(); c.fill(); c.stroke(); c.restore();
    } else if (playerBody && BODIES[playerBody]) {
      const [x, y] = pos[playerBody]; c.strokeStyle = '#ff7a4a'; c.lineWidth = 1.8; c.beginPath(); c.arc(x, y, 8 + Math.sin(T * 3) * 1, 0, 6.2832); c.stroke();
    }
    // 顶栏: 内圈 / 全景 + 收起按钮
    c.textAlign = 'center'; c.font = '600 11px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'; c.lineWidth = 1;
    for (const [lab, x0, on] of [['内圈', 10, !far], ['全景', 58, far]]) {
      rr(x0, 8, 46, 19, 9.5); c.fillStyle = on ? 'rgba(95,210,255,.22)' : 'rgba(255,255,255,.06)'; c.fill(); c.strokeStyle = on ? 'rgba(95,210,255,.7)' : 'rgba(255,255,255,.16)'; c.stroke();
      c.fillStyle = on ? '#d8f3ff' : '#9fb0d4'; c.fillText(lab, x0 + 23, 21);
    }
    if (inSpace) {
      c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.arc(202, 17, 9.5, 0, 6.2832); c.fill(); c.strokeStyle = 'rgba(255,255,255,.2)'; c.stroke();
      c.strokeStyle = '#c8d4f0'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(198.5, 13.5); c.lineTo(205.5, 20.5); c.moveTo(205.5, 13.5); c.lineTo(198.5, 20.5); c.stroke();
      if (!this.target) { c.fillStyle = 'rgba(190,205,240,.75)'; c.font = '11px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'; c.fillText('点击星球设为目标', 110, 210); }
    }
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1; rr(0.5, 0.5, W - 1, W - 1, 16); c.stroke();
  }
}
