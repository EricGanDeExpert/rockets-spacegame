import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// ============================================================
// 后期处理: MSAA + HDR 泛光 + 色调映射 + 调色 / 暗角 / 色散 / 速度模糊 / 闪光
// ============================================================
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.32 }, uAb: { value: 0.0009 }, uSat: { value: 1.14 }, uCon: { value: 1.07 },
    uGrain: { value: 0.028 }, uFlash: { value: 0 }, uBlur: { value: 0 }, uHurt: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uVig, uAb, uSat, uCon, uGrain, uFlash, uBlur, uHurt; uniform vec3 uTint;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c, c);
      vec2 dir = c * (uAb + uBlur * 0.02) * (1.0 + r2 * 6.0);
      vec3 col;
      if (uBlur > 0.001) {            // 径向速度模糊
        vec3 acc = vec3(0.0); float wsum = 0.0;
        for (int i = 0; i < 8; i++) {
          float t = float(i) / 7.0; float w = 1.0 - t * 0.6;
          vec2 uv = vUv - c * uBlur * t;
          acc += vec3(texture2D(tDiffuse, uv + dir).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - dir).b) * w; wsum += w;
        }
        col = acc / wsum;
      } else {
        col = vec3(texture2D(tDiffuse, vUv + dir).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - dir).b);
      }
      // 调色: 阴影偏冷青、高光偏暖,轻微提高饱和与对比
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, uSat);
      col = (col - 0.5) * uCon + 0.5;
      col += vec3(-0.012, 0.004, 0.022) * (1.0 - smoothstep(0.0, 0.5, l));
      col *= mix(vec3(1.0), vec3(1.04, 1.0, 0.95), smoothstep(0.5, 1.0, l));
      col *= uTint;
      // 暗角
      col *= 1.0 - smoothstep(0.18, 0.62, r2) * uVig * 2.2;
      // 受伤红边
      col = mix(col, vec3(0.8, 0.02, 0.02), smoothstep(0.1, 0.5, r2) * uHurt * 0.7);
      // 胶片颗粒
      col += (hash(vUv * 1500.0) - 0.5) * uGrain;
      col += uFlash;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

export class Post {
  constructor(renderer) {
    this.r = renderer; this.quality = 'high'; this.enabled = true;
    this.w = 1; this.h = 1;
    this.build();
  }
  build() {
    const r = this.r;
    const size = r.getSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: this.quality === 'high' ? 4 : 0 });
    this.composer = new EffectComposer(r, rt);
    this.rp = new RenderPass(null, null);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.4, 0.5, 1.05);
    this.out = new OutputPass();
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.rp); this.composer.addPass(this.bloom); this.composer.addPass(this.out); this.composer.addPass(this.grade);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    this.u = this.grade.uniforms;
    this.flash = 0; this.blur = 0; this.hurt = 0; this.bloomBase = 0.4;
  }
  setQuality(q) {
    if (q === this.quality) return;
    this.quality = q;
    this.enabled = q !== 'low';
    this.composer.dispose && this.composer.dispose();
    this.build(); this.resize(this.w, this.h);
    this.r.setPixelRatio(q === 'high' ? Math.min(devicePixelRatio, 2) : q === 'medium' ? Math.min(devicePixelRatio, 1.25) : 1);
    this.r.setSize(this.w, this.h, false);
    this.composer.setSize(this.w, this.h);
  }
  resize(w, h) { this.w = w; this.h = h; this.composer.setPixelRatio(this.r.getPixelRatio()); this.composer.setSize(w, h); }
  render(scene, camera, dt = 0.016) {
    if (!this.enabled) { this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.render(scene, camera); return; }
    this.rp.scene = scene; this.rp.camera = camera;
    this.u.uTime.value = (this.u.uTime.value + dt) % 100;
    this.flash = Math.max(0, this.flash - dt * 1.6);
    this.u.uFlash.value = this.flash; this.u.uBlur.value = this.blur; this.u.uHurt.value = this.hurt;
    this.u.uAb.value = 0.0009 + this.blur * 0.003;
    this.bloom.strength = this.bloomBase;
    this.composer.render(dt);
  }
}

// ============================================================
// GPU 点精灵粒子 (火焰 / 烟 / 火花 / 方块碎屑)
// ============================================================
const PV = /* glsl */`
attribute vec4 aColor; attribute float aSize;
uniform float uPx;
varying vec4 vColor;
void main(){
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uPx / max(0.1, -mv.z), 0.0, 380.0);
}`;
const PF = /* glsl */`
precision highp float;
varying vec4 vColor; uniform float uSquare;
void main(){
  vec2 p = gl_PointCoord - 0.5;
  float a;
  if (uSquare > 0.5) { a = 1.0; }
  else { float d = length(p) * 2.0; a = exp(-d * d * 3.2) * (1.0 - smoothstep(0.82, 1.0, d)); }
  gl_FragColor = vec4(vColor.rgb, vColor.a * a);
  if (gl_FragColor.a < 0.003) discard;
}`;

export class PointFX {
  constructor(scene, { max = 800, additive = true, square = false, fog = false } = {}) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    // 每个粒子的生命数据
    this.age = new Float32Array(max); this.life = new Float32Array(max);
    this.s0 = new Float32Array(max); this.s1 = new Float32Array(max);
    this.c0 = new Float32Array(max * 3); this.c1 = new Float32Array(max * 3);
    this.a0 = new Float32Array(max); this.drag = new Float32Array(max); this.grav = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    this.gPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.gCol = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    this.gSize = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.gPos); g.setAttribute('aColor', this.gCol); g.setAttribute('aSize', this.gSize);
    g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 800 }, uSquare: { value: square ? 1 : 0 } }, vertexShader: PV, fragmentShader: PF,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = additive ? 5 : 4;
    this.scene = scene; scene.add(this.points);
  }
  setView(camera, heightPx) { this.mat.uniforms.uPx.value = heightPx * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2); }
  // 发射一个粒子
  emit(x, y, z, vx, vy, vz, life, s0, s1, c0, c1, alpha = 1, drag = 0, grav = 0) {
    let i = this.n;
    if (i >= this.max) i = (Math.random() * this.max) | 0; else this.n++;
    const p = i * 3;
    this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z; this.vel[p] = vx; this.vel[p + 1] = vy; this.vel[p + 2] = vz;
    this.age[i] = 0; this.life[i] = life; this.s0[i] = s0; this.s1[i] = s1;
    this.c0[p] = c0[0]; this.c0[p + 1] = c0[1]; this.c0[p + 2] = c0[2]; this.c1[p] = c1[0]; this.c1[p + 1] = c1[1]; this.c1[p + 2] = c1[2];
    this.a0[i] = alpha; this.drag[i] = drag; this.grav[i] = grav;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { // 删除: 用最后一个顶替
        const l = --this.n;
        if (i !== l) this.copy(l, i);
        i--; continue;
      }
      const p = i * 3, t = this.age[i] / this.life[i], dr = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[p] *= dr; this.vel[p + 1] = this.vel[p + 1] * dr - this.grav[i] * dt; this.vel[p + 2] *= dr;
      this.pos[p] += this.vel[p] * dt; this.pos[p + 1] += this.vel[p + 1] * dt; this.pos[p + 2] += this.vel[p + 2] * dt;
      const q = i * 4;
      this.col[q] = this.c0[p] + (this.c1[p] - this.c0[p]) * t; this.col[q + 1] = this.c0[p + 1] + (this.c1[p + 1] - this.c0[p + 1]) * t; this.col[q + 2] = this.c0[p + 2] + (this.c1[p + 2] - this.c0[p + 2]) * t;
      this.col[q + 3] = this.a0[i] * Math.min(1, t * 12) * (1 - t) * (1 - t * 0.2);
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
    }
    this.points.geometry.setDrawRange(0, this.n);
    this.gPos.needsUpdate = this.gCol.needsUpdate = this.gSize.needsUpdate = true;
  }
  copy(a, b) {
    for (let k = 0; k < 3; k++) { this.pos[b * 3 + k] = this.pos[a * 3 + k]; this.vel[b * 3 + k] = this.vel[a * 3 + k]; this.c0[b * 3 + k] = this.c0[a * 3 + k]; this.c1[b * 3 + k] = this.c1[a * 3 + k]; }
    for (let k = 0; k < 4; k++) this.col[b * 4 + k] = this.col[a * 4 + k];
    this.age[b] = this.age[a]; this.life[b] = this.life[a]; this.s0[b] = this.s0[a]; this.s1[b] = this.s1[a]; this.size[b] = this.size[a];
    this.a0[b] = this.a0[a]; this.drag[b] = this.drag[a]; this.grav[b] = this.grav[a];
  }
  clear() { this.n = 0; this.points.geometry.setDrawRange(0, 0); }
  dispose() { this.scene.remove(this.points); this.points.geometry.dispose(); this.mat.dispose(); }
}

// ============================================================
// 引擎火焰: 着色器锥体 (白热核心 → 橙 → 红, 带湍流与激波菱形)
// ============================================================
const FLAME_V = `
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const FLAME_F = /* glsl */`
precision highp float;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
uniform float uTime, uPower, uCore, uVac;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  float t = vUv.y;                         // 0 = 喷口, 1 = 火焰尖端
  float side = pow(abs(dot(normalize(vN), normalize(vV))), 1.3);
  float turb = vn(vec2(vUv.x * 14.0, t * 5.0 - uTime * 16.0)) * 0.6 + vn(vec2(vUv.x * 30.0 + 7.0, t * 11.0 - uTime * 26.0)) * 0.4;
  float body = (1.0 - t); body = pow(body, 1.15 + (1.0 - uCore) * 1.2);
  float a = body * side * (0.55 + 0.9 * turb) * uPower;
  // 激波菱形 (真空里更长更明显)
  float dia = pow(max(0.0, sin(t * 26.0 - uTime * 3.0)), 6.0) * (1.0 - t) * side * 0.9 * (0.4 + uVac);
  vec3 hot = vec3(3.4, 2.8, 2.2), mid = vec3(2.6, 0.95, 0.18), cool = vec3(0.9, 0.14, 0.04);
  vec3 blue = mix(vec3(0.45, 0.7, 2.6), vec3(1.0), 0.15);
  vec3 col = mix(hot, mid, smoothstep(0.0, 0.32, t));
  col = mix(col, cool, smoothstep(0.28, 0.95, t));
  col = mix(col, blue * 2.0, uCore * (1.0 - smoothstep(0.0, 0.22, t)) * 0.55 * side);
  col += vec3(0.8, 0.6, 0.35) * dia;
  gl_FragColor = vec4(col, clamp(a + dia * 0.5, 0.0, 1.0));
}`;

export function makeFlameMesh(radius = 0.34, length = 1, core = 0) {
  const g = new THREE.CylinderGeometry(radius, radius * 0.08, length, 20, 10, true).translate(0, -length / 2, 0);
  // UV: v 从喷口 (y=0) 到尖端
  const uv = g.attributes.uv, pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setY(i, -pos.getY(i) / length);
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPower: { value: 1 }, uCore: { value: core }, uVac: { value: 0 } },
    vertexShader: FLAME_V, fragmentShader: FLAME_F, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 6; mesh.frustumCulled = false;
  return mesh;
}

// 径向发光贴图 (给光晕精灵用)
export function glowTexture(stops, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'), gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [p, col] of stops) gr.addColorStop(p, col);
  x.fillStyle = gr; x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const rand = (a, b) => a + Math.random() * (b - a);
