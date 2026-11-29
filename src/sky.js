import * as THREE from 'three';

// 每颗星球的天空配色: top 天顶, hor 地平线 (与雾同色), clouds 云量, stars 星星亮度 (白天为 0)
const PAL = {
  earth:   { top: 0x2c78d6, hor: 0xbfe2f6, clouds: 0.62, stars: 0,    sun: [1.0, 0.93, 0.78], sunSize: 1.0 },
  moon:    { top: 0x000000, hor: 0x000000, clouds: 0,    stars: 1,    sun: [1.0, 0.98, 0.94], sunSize: 0.9, earth: 1 },
  mars:    { top: 0xb9805c, hor: 0xe6b48c, clouds: 0.22, stars: 0.25, sun: [0.75, 0.85, 1.0],  sunSize: 0.62 },
  venus:   { top: 0xa87a22, hor: 0xe9c677, clouds: 0.95, stars: 0,    sun: [1.0, 0.8, 0.45],   sunSize: 1.6 },
  jupiter: { top: 0x8e5f3c, hor: 0xd3a579, clouds: 0.8,  stars: 0,    sun: [1.0, 0.9, 0.8],    sunSize: 0.28 },
  saturn:  { top: 0xb9a56a, hor: 0xeee3b6, clouds: 0.55, stars: 0,    sun: [1.0, 0.95, 0.85],  sunSize: 0.18 },
  uranus:  { top: 0x4fb1be, hor: 0xb8f0f1, clouds: 0.4,  stars: 0,    sun: [0.9, 1.0, 1.0],    sunSize: 0.12 },
  neptune: { top: 0x101a5a, hor: 0x3c5cd0, clouds: 0.5,  stars: 0.08, sun: [0.8, 0.9, 1.0],    sunSize: 0.09 },
};

const VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;       // 永远在最远处
}`;

const FRAG = /* glsl */`
precision highp float;
varying vec3 vDir;
uniform vec3 uTop, uHor, uSunDir, uSunCol, uEarthDir;
uniform float uTime, uCloud, uStars, uSunSize, uSpace, uEarth, uDay;
float h12(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float h13(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  float a = mix(mix(h13(i), h13(i+vec3(1,0,0)), f.x), mix(h13(i+vec3(0,1,0)), h13(i+vec3(1,1,0)), f.x), f.y);
  float b = mix(mix(h13(i+vec3(0,0,1)), h13(i+vec3(1,0,1)), f.x), mix(h13(i+vec3(0,1,1)), h13(i+vec3(1,1,1)), f.x), f.y);
  return mix(a, b, f.z); }

void main() {
  vec3 d = normalize(vDir);
  float up = d.y;
  vec3 hor = uHor, top = uTop;
  // 渐变: 地平线 -> 天顶; 地平线以下接雾色
  float g = pow(clamp(up, 0.0, 1.0), 0.55);
  vec3 col = mix(hor, top, g);
  if (up < 0.0) col = mix(hor, hor * 0.7, clamp(-up * 4.0, 0.0, 1.0));
  // 太阳附近天空泛光 (暖色)
  float sd = max(dot(d, uSunDir), 0.0);
  float halo = pow(sd, 5.0) * 0.16 + pow(sd, 24.0) * 0.22;
  col += uSunCol * halo * uDay;
  // 地平线辉光 (太阳一侧更亮)
  float hg = exp(-abs(up) * 7.0);
  col += uSunCol * hg * (0.06 + 0.22 * pow(sd, 3.0)) * uDay;

  // 银河与星星
  float night = max(uStars, uSpace);
  if (night > 0.001) {
    vec3 gn = normalize(vec3(0.35, 0.8, 0.45));
    float band = exp(-pow(dot(d, gn) * 3.4, 2.0));
    float cl = fbm(d.xz * 5.0 + d.y * 3.0) * fbm(d.zy * 9.0 + 4.0);
    vec3 mw = mix(vec3(0.018, 0.026, 0.05), vec3(0.11, 0.09, 0.13), cl) * band * (0.3 + cl * 0.9);
    col += mw * night * 0.8;
    vec3 p = d * 150.0; vec3 ip = floor(p), fp = fract(p);
    float hs = h13(ip);
    if (hs > 0.972) {
      vec3 rp = vec3(h13(ip + 1.3), h13(ip + 2.7), h13(ip + 4.1));
      float dist = length(fp - rp);
      float size = 0.11 + 0.1 * h13(ip + 9.0);
      float s = smoothstep(size, 0.0, dist);
      float tw = 0.75 + 0.25 * sin(uTime * (1.5 + 3.0 * hs) + hs * 80.0);
      vec3 sc = mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.86, 0.7), h13(ip + 6.0));
      col += sc * s * tw * (0.9 + 3.2 * h13(ip + 3.0)) * night;
    }
  }
  // 月球天空里的地球
  if (uEarth > 0.5) {
    float ang = acos(clamp(dot(d, uEarthDir), -1.0, 1.0));
    float R = 0.062;
    if (ang < R * 1.4) {
      float disc = smoothstep(R, R * 0.94, ang);
      vec3 l = uEarthDir; vec3 side = normalize(cross(uEarthDir, vec3(0.0, 1.0, 0.0)));
      vec3 upv = cross(side, uEarthDir);
      vec2 q = vec2(dot(d - uEarthDir, side), dot(d - uEarthDir, upv)) / R;
      float z = sqrt(max(0.0, 1.0 - dot(q, q)));
      float cl2 = fbm(q * 3.0 + 3.0);
      float land = smoothstep(0.5, 0.56, fbm(q * 2.4 + 7.0));
      vec3 ec = mix(vec3(0.05, 0.22, 0.62), vec3(0.2, 0.45, 0.2), land);
      ec = mix(ec, vec3(0.95), smoothstep(0.52, 0.8, cl2) * 0.85);
      float lit = clamp(dot(vec3(q, z), normalize(vec3(-0.6, 0.35, 0.7))) * 0.8 + 0.25, 0.0, 1.0);
      float rim = pow(1.0 - z, 3.0);
      col = mix(col, ec * (0.15 + lit * 1.2) + vec3(0.35, 0.6, 1.0) * rim * 0.9, disc);
      col += vec3(0.25, 0.5, 1.0) * smoothstep(R * 1.4, R * 0.95, ang) * 0.16;
    }
  }
  // 云
  if (uCloud > 0.01 && uSpace < 0.99) {
    float h = max(up, 0.0);
    vec2 cuv = d.xz / (h + 0.14) * 0.85 + uTime * vec2(0.010, 0.004);
    float c = fbm(cuv * 1.5);
    float th = 1.0 - uCloud * 0.7;
    float cov = smoothstep(th, th + 0.22, c);
    float c2 = fbm(cuv * 1.5 + uSunDir.xz * 0.12);
    float shade = clamp(0.62 + (c - c2) * 3.2, 0.42, 1.08);
    vec3 cc = mix(vec3(0.55, 0.6, 0.74), vec3(1.0), shade);
    cc = mix(cc, hor * 1.25 + 0.15, 0.22) * (0.8 + 0.2 * uDay);
    cc += uSunCol * pow(sd, 9.0) * 0.35 * (1.0 - cov * 0.4);
    float fade = smoothstep(0.0, 0.2, up) * (1.0 - uSpace);
    col = mix(col, cc, cov * fade * 0.96);
  }
  // 太阳圆盘 (HDR, 会被泛光处理成光晕)
  float cs = cos(0.0205 * uSunSize);
  float disc = smoothstep(cs - 0.00004 * uSunSize, cs + 0.00012 * uSunSize, dot(d, uSunDir));
  col += uSunCol * disc * 4.5 * (1.0 - uCloud * 0.12);
  gl_FragColor = vec4(col, 1.0);
}`;

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.u = {
      uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0.5, 0.6, -0.5).normalize() },
      uSunCol: { value: new THREE.Color(1, 0.93, 0.78) }, uEarthDir: { value: new THREE.Vector3(-0.55, 0.42, 0.72).normalize() },
      uTime: { value: 0 }, uCloud: { value: 0.5 }, uStars: { value: 0 }, uSunSize: { value: 1 }, uSpace: { value: 0 }, uEarth: { value: 0 }, uDay: { value: 1 },
    };
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(300, 32, 20),
      new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }),
    );
    this.mesh.renderOrder = -1000; this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.pal = PAL.earth; this.space = 0;
    this.hor = new THREE.Color(); this.top = new THREE.Color();
    this.setPlanet('earth');
  }
  setPlanet(id) {
    const p = PAL[id] || PAL.earth; this.pal = p;
    this.hor.set(p.hor); this.top.set(p.top);
    this.u.uSunCol.value.setRGB(...p.sun); this.u.uSunSize.value = p.sunSize;
    this.u.uCloud.value = p.clouds; this.u.uEarth.value = p.earth || 0;
    this.space = 0; this.apply();
  }
  // f: 0 = 地面, 1 = 太空 (火箭升空时渐变)
  setSpace(f) { this.space = f; this.apply(); }
  apply() {
    const f = this.space, p = this.pal;
    this.u.uTop.value.copy(this.top).lerp(new THREE.Color(0x000004), Math.min(1, f * 1.15));
    this.u.uHor.value.copy(this.hor).lerp(new THREE.Color(0x000006), Math.min(1, Math.max(0, f * 1.3 - 0.15)));
    this.u.uSpace.value = f; this.u.uStars.value = Math.max(p.stars, Math.max(0, (f - 0.25) / 0.6));
    this.u.uDay.value = 1 - f * 0.9;
  }
  get fogColor() { return this.u.uHor.value; }
  update(camera, time) {
    this.mesh.position.copy(camera.position);
    this.u.uTime.value = time;
  }
}
