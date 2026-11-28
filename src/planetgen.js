// 程序化行星贴图 (等距圆柱投影, 用 3D 噪声采样所以左右无缝、两极不拉伸)
// 生成过程是一个 generator: 每画几行就 yield 一次,主线程可以分帧完成,不会卡住菜单。
function h3(x, y, z, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(s, 982451653);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function noise3(x, y, z, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let xf = x - xi, yf = y - yi, zf = z - zi;
  xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf); zf = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h3(xi, yi, zi, s), h3(xi + 1, yi, zi, s), xf), l(h3(xi, yi + 1, zi, s), h3(xi + 1, yi + 1, zi, s), xf), yf),
    l(l(h3(xi, yi, zi + 1, s), h3(xi + 1, yi, zi + 1, s), xf), l(h3(xi, yi + 1, zi + 1, s), h3(xi + 1, yi + 1, zi + 1, s), xf), yf), zf);
}
export function fbm3(x, y, z, s = 0, oct = 5) {
  let a = 0.5, f = 1, sum = 0, n = 0;
  for (let i = 0; i < oct; i++) { sum += noise3(x * f, y * f, z * f, s + i * 31) * a; n += a; a *= 0.5; f *= 2.03; }
  return sum / n;
}
const ridged = (x, y, z, s, o = 4) => { let a = 0.5, f = 1, sum = 0, n = 0; for (let i = 0; i < o; i++) { sum += (1 - Math.abs(noise3(x * f, y * f, z * f, s + i * 17) * 2 - 1)) * a; n += a; a *= 0.5; f *= 2.1; } return sum / n; };
// Worley 噪声 (最近特征点距离) —— 用来画陨石坑
function worley(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let d1 = 9, d2 = 9;
  for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, cz = zi + k;
    const px = cx + h3(cx, cy, cz, s), py = cy + h3(cx, cy, cz, s + 5), pz = cz + h3(cx, cy, cz, s + 9);
    const d = Math.hypot(px - x, py - y, pz - z);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return [d1, d2];
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// 各星球的像素函数: (x, y, z 单位球面坐标, lat -1..1, ctx) => [r, g, b] (0..255)
function craterTerrain(base, dark, rim, scale, seed, maria) {
  return (x, y, z) => {
    let c = mix(dark, base, fbm3(x * 3, y * 3, z * 3, seed, 5));
    if (maria) c = mix(c, maria, sm(0.52, 0.62, fbm3(x * 1.4 + 9, y * 1.4, z * 1.4, seed + 3, 3)) * 0.8);
    let shade = 0;
    for (let L = 0; L < 3; L++) {
      const sc = scale * Math.pow(2.1, L);
      const [d1, d2] = worley(x * sc, y * sc, z * sc, seed + 11 * L);
      const rad = 0.3 - L * 0.04;
      const bowl = sm(rad, 0, d1) * (0.5 - L * 0.1), ring = Math.exp(-Math.pow((d1 - rad) / 0.05, 2)) * 0.6;
      shade += ring * 0.35 - bowl * 0.45;
      if (L === 0) shade += (d2 - d1) * 0.05;
    }
    const f = 1 + shade;
    const rr = mix(c, rim, clamp01(shade * 0.8));
    return [rr[0] * f, rr[1] * f, rr[2] * f];
  };
}

const GEN = {
  earth: (x, y, z, lat) => {
    const e = fbm3(x * 2.2 + 3, y * 2.2, z * 2.2, 4, 6) + (fbm3(x * 6, y * 6, z * 6, 9, 3) - 0.5) * 0.12;
    const sea = 0.52;
    const ice = sm(0.8, 0.93, Math.abs(lat) + (fbm3(x * 8, y * 8, z * 8, 2, 3) - 0.5) * 0.18);
    let c;
    if (e < sea) {
      const d = (sea - e) / sea;
      c = mix([34, 112, 176], [6, 28, 92], sm(0, 0.5, d));
      c = mix(c, [84, 172, 190], sm(0.06, 0, d) * 0.9);        // 浅海
    } else {
      const h = (e - sea) / (1 - sea), m = fbm3(x * 3.5 + 20, y * 3.5, z * 3.5, 7, 4);
      const desert = sm(0.46, 0.62, m) * (1 - Math.abs(lat) * 1.3);
      c = mix([42, 120, 38], [24, 78, 30], sm(0.1, 0.5, h));                     // 森林
      c = mix(c, [168, 150, 96], clamp01(desert));                                // 沙漠
      c = mix(c, [120, 104, 88], sm(0.5, 0.75, h));                               // 山
      c = mix(c, [236, 238, 242], sm(0.72, 0.9, h) * 0.9);                        // 雪顶
      c = mix(c, [214, 196, 150], sm(0.04, 0, e - sea) * 0.8);                    // 海滩
    }
    return mix(c, [240, 244, 250], ice);
  },
  moon: craterTerrain([150, 150, 148], [96, 96, 98], [200, 200, 196], 5.5, 21, [74, 76, 82]),
  mercury: craterTerrain([140, 128, 116], [84, 76, 70], [190, 176, 160], 7, 33, null),
  mars: (x, y, z, lat) => {
    const e = fbm3(x * 2.4, y * 2.4, z * 2.4, 13, 6);
    let c = mix([176, 88, 52], [120, 56, 36], sm(0.35, 0.7, e));
    c = mix(c, [214, 150, 100], sm(0.55, 0.8, fbm3(x * 5 + 4, y * 5, z * 5, 14, 4)) * 0.6);
    // 水手号峡谷
    const cn = ridged(x * 3.1 + 1, y * 3.1, z * 3.1, 19, 3);
    c = mix(c, [78, 36, 26], sm(0.86, 0.95, cn) * sm(-0.35, 0.05, lat) * sm(0.3, -0.05, lat) * 0.9);
    const [d1] = worley(x * 8, y * 8, z * 8, 25); c = mix(c, [96, 46, 30], sm(0.22, 0.12, d1) * 0.45);
    return mix(c, [244, 240, 236], sm(0.84, 0.94, Math.abs(lat) + (fbm3(x * 9, y * 9, z * 9, 3, 3) - 0.5) * 0.12));
  },
  venus: (x, y, z) => {
    // 被扭曲的厚云层
    const wx = fbm3(x * 2 + 5, y * 2, z * 2, 31, 4) - 0.5, wy = fbm3(x * 2, y * 2 + 5, z * 2, 32, 4) - 0.5;
    const f = fbm3(x * 2.6 + wx * 2.2, y * 5 + wy * 2.2, z * 2.6, 33, 6);
    let c = mix([222, 170, 82], [246, 224, 156], sm(0.3, 0.75, f));
    return mix(c, [176, 120, 54], sm(0.62, 0.8, fbm3(x * 4, y * 8, z * 4, 34, 3)) * 0.4);
  },
  jupiter: (x, y, z, lat) => {
    const w = fbm3(x * 3, y * 3, z * 3, 41, 4) - 0.5;
    const lt = lat + w * 0.16 + (fbm3(x * 6, y * 14, z * 6, 42, 3) - 0.5) * 0.07;
    const band = Math.sin(lt * 18) * 0.5 + Math.sin(lt * 7.3 + 1.2) * 0.35 + 0.5;
    let c = mix([224, 196, 160], [168, 98, 56], sm(0.25, 0.85, band));
    c = mix(c, [236, 224, 204], sm(0.7, 1.1, band) * 0.5);
    c = mix(c, [126, 70, 46], sm(0.7, 0.9, fbm3(x * 5, y * 18, z * 5, 43, 4)) * 0.3);
    // 大红斑
    const lon = Math.atan2(z, x), dx = Math.atan2(Math.sin(lon - 1.9), Math.cos(lon - 1.9)) / 0.3, dy = (lat + 0.3) / 0.11;
    const d = Math.hypot(dx, dy);
    if (d < 1.4) { const t = sm(1.25, 0.6, d); const sw = fbm3(x * 14, y * 14, z * 14, 44, 3); c = mix(c, mix([172, 64, 42], [214, 120, 80], sw), t); c = mix(c, [236, 214, 190], sm(1.4, 1.2, d) * sm(1.0, 1.4, d) * 0.5); }
    return c;
  },
  saturn: (x, y, z, lat) => {
    const w = fbm3(x * 2.5, y * 2.5, z * 2.5, 51, 3) - 0.5;
    const lt = lat + w * 0.08;
    const band = Math.sin(lt * 22) * 0.4 + Math.sin(lt * 9 + 0.7) * 0.4 + 0.5;
    let c = mix([210, 184, 128], [240, 224, 176], sm(0.1, 0.9, band));
    c = mix(c, [178, 146, 96], sm(0.75, 1, fbm3(x * 4, y * 16, z * 4, 52, 3)) * 0.35);
    return mix(c, [150, 160, 150], sm(0.78, 0.95, Math.abs(lat)) * 0.3);
  },
  uranus: (x, y, z, lat) => {
    let c = mix([120, 212, 222], [160, 232, 236], fbm3(x * 2, y * 8, z * 2, 61, 3));
    c = mix(c, [96, 188, 204], sm(0.45, 0.6, Math.sin(lat * 14) * 0.5 + 0.5) * 0.25);
    return mix(c, [190, 244, 246], sm(0.55, 0.95, Math.abs(lat)) * 0.4);
  },
  neptune: (x, y, z, lat) => {
    const w = fbm3(x * 3, y * 3, z * 3, 71, 4) - 0.5;
    let c = mix([34, 62, 190], [58, 100, 224], fbm3(x * 2.2 + w, y * 6, z * 2.2, 72, 4));
    c = mix(c, [190, 214, 255], sm(0.72, 0.86, ridged(x * 3 + w, y * 8, z * 3, 73, 3)) * sm(0.8, 0.3, Math.abs(lat)) * 0.7);
    const lon = Math.atan2(z, x), dx = Math.atan2(Math.sin(lon + 0.6), Math.cos(lon + 0.6)) / 0.22, dy = (lat + 0.32) / 0.1;
    const d = Math.hypot(dx, dy); c = mix(c, [14, 26, 120], sm(1.2, 0.4, d) * 0.85);
    return c;
  },
};

// 云层 (地球): 返回 alpha 0..255 的白色
function earthClouds(x, y, z, lat) {
  const wx = fbm3(x * 3 + 2, y * 3, z * 3, 81, 3) - 0.5;
  const c = fbm3(x * 3.4 + wx * 1.5, y * 4.2, z * 3.4, 82, 6);
  const band = 0.8 + 0.2 * Math.sin(lat * 12);
  return sm(0.48, 0.74, c * band) * 235;
}

// 纯数据版本 (可以在 Web Worker 里跑,不依赖 canvas)
export function renderPlanetData(id, W = 1024, H = 512) {
  const px = new Uint8ClampedArray(W * H * 4), fn = GEN[id] || GEN.moon;
  for (let j = 0; j < H; j++) {
    const lat = 1 - (j + 0.5) / H * 2, la = lat * Math.PI / 2, cy = Math.sin(la), cr = Math.cos(la);
    for (let i = 0; i < W; i++) {
      const lon = (i + 0.5) / W * Math.PI * 2, c = fn(Math.cos(lon) * cr, cy, Math.sin(lon) * cr, lat), n = ((H - 1 - j) * W + i) * 4;
      px[n] = c[0]; px[n + 1] = c[1]; px[n + 2] = c[2]; px[n + 3] = 255;
    }
  }
  return px;
}
export function renderCloudData(W = 1024, H = 512) {
  const px = new Uint8ClampedArray(W * H * 4);
  for (let j = 0; j < H; j++) {
    const lat = 1 - (j + 0.5) / H * 2, la = lat * Math.PI / 2, cy = Math.sin(la), cr = Math.cos(la);
    for (let i = 0; i < W; i++) {
      const lon = (i + 0.5) / W * Math.PI * 2, a = earthClouds(Math.cos(lon) * cr, cy, Math.sin(lon) * cr, lat), n = ((H - 1 - j) * W + i) * 4;
      px[n] = 255; px[n + 1] = 255; px[n + 2] = 255; px[n + 3] = a;
    }
  }
  return px;
}
