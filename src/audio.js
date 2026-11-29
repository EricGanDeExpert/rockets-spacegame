// 程序化音频 (Web Audio, 不需要任何音频文件):
// 总线 -> 混响 -> 压缩器; 方块音效按材质合成; 火箭引擎多层噪声; 每个星球有环境声; 自动生成的氛围音乐。
let ctx = null, master = null, lp = null, comp = null, sfxBus = null, musBus = null, ambBus = null, revIn = null, white = null, pinkB = null;
let muted = false, musicOn = true, sfxVol = 1, started = false;
const rnd = (a, b) => a + Math.random() * (b - a);
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// 无缝循环的噪声: 多生成一小段,把结尾淡入到开头,这样循环播放时接缝处不会有"啪、啪"的咔嗒声
function makeNoise(pink) {
  const len = ctx.sampleRate * 4, X = Math.floor(ctx.sampleRate * 0.5), b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const raw = new Float32Array(len + X); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len + X; i++) {
      const w = Math.random() * 2 - 1;
      if (!pink) raw[i] = w; else { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; raw[i] = (b0 + b1 + b2 + w * 0.1848) * 0.3; }
    }
    const d = b.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = raw[i];
    for (let j = 0; j < X; j++) { const t = j / X; d[j] = raw[j] * Math.sin(t * Math.PI / 2) + raw[len + j] * Math.cos(t * Math.PI / 2); }
  }
  return b;
}
function makeImpulse(sec, decay) {
  const len = ctx.sampleRate * sec, b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let y = 0;
    for (let i = 0; i < len; i++) { const w = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); y += (w - y) * (0.2 + 0.8 * (1 - i / len)); d[i] = y; }
  }
  return b;
}

function init() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.8;
    lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.5;
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    master.connect(lp); lp.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    musBus = ctx.createGain(); musBus.gain.value = 0.34; musBus.connect(master);
    ambBus = ctx.createGain(); ambBus.gain.value = 0.7; ambBus.connect(master);
    const conv = ctx.createConvolver(); conv.buffer = makeImpulse(2.6, 2.6);
    revIn = ctx.createGain(); revIn.gain.value = 1;
    const revOut = ctx.createGain(); revOut.gain.value = 0.55;
    revIn.connect(conv); conv.connect(revOut); revOut.connect(master);
    white = makeNoise(false); pinkB = makeNoise(true);
    buildEngine();
    setInterval(tick, 110);
    started = true;
    applyMood(); applyAmbience();
  } catch (e) { ctx = null; }
}
const send = (node, amt) => { if (!amt) return; const g = ctx.createGain(); g.gain.value = amt; node.connect(g); g.connect(revIn); };

// ---------- 基本发声单元 ----------
function tone({ f = 440, d = 0.2, type = 'sine', v = 0.2, a = 0.004, slide = 0, to = 0, bus = sfxBus, rv = 0, delay = 0, det = 0 }) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det;
  const end = to || (slide ? Math.max(25, f + slide) : 0);
  if (end) o.frequency.exponentialRampToValueAtTime(end, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * sfxVol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(bus); send(g, rv); o.start(t); o.stop(t + d + 0.05);
}
function noise({ d = 0.15, v = 0.2, type = 'bandpass', f = 1000, f2 = 0, q = 1, a = 0.002, bus = sfxBus, rv = 0, delay = 0, pink = false }) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = pink ? pinkB : white; s.loop = true; s.playbackRate.value = rnd(0.9, 1.1);
  fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * sfxVol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(fl); fl.connect(g); g.connect(bus); send(g, rv);
  s.start(t, rnd(0, 2)); s.stop(t + d + 0.05);
}
// 材质 -> 声音
const MAT = {
  stone: (big) => { noise({ d: 0.13, v: 0.32, f: 2400, f2: 700, q: 1.2 }); tone({ f: 150, d: 0.12, type: 'triangle', v: 0.22, slide: -70 }); if (big) { noise({ d: 0.1, v: 0.18, type: 'highpass', f: 3500, delay: 0.03 }); tone({ f: 90, d: 0.2, v: 0.25, slide: -40 }); } },
  wood: (big) => { tone({ f: 210, d: 0.1, type: 'triangle', v: 0.3, slide: -110 }); noise({ d: 0.09, v: 0.22, f: 1100, f2: 500, q: 2 }); if (big) tone({ f: 120, d: 0.16, v: 0.22, slide: -50, delay: 0.01 }); },
  dirt: (big) => { noise({ d: 0.12, v: 0.3, type: 'lowpass', f: 900, f2: 260, pink: true }); tone({ f: 110, d: 0.1, v: 0.2, slide: -50 }); if (big) noise({ d: 0.1, v: 0.1, f: 1800, q: 0.7, delay: 0.02 }); },
  grass: (big) => { noise({ d: 0.14, v: 0.24, type: 'lowpass', f: 1200, f2: 400, pink: true }); noise({ d: 0.09, v: 0.1, type: 'highpass', f: 4500, a: 0.01 }); tone({ f: 120, d: 0.1, v: 0.14, slide: -50 }); },
  sand: (big) => { noise({ d: big ? 0.26 : 0.18, v: 0.26, type: 'bandpass', f: 3200, f2: 1100, q: 0.6, a: 0.02 }); tone({ f: 100, d: 0.1, v: 0.1, slide: -40 }); },
  glass: (big) => { for (let i = 0; i < (big ? 6 : 3); i++) tone({ f: rnd(2200, 5600), d: rnd(0.1, 0.32), type: 'triangle', v: 0.14, delay: i * 0.012, rv: 0.4 }); noise({ d: 0.1, v: 0.22, type: 'highpass', f: 5000 }); },
  metal: (big) => { for (const r of [1, 2.76, 5.4, 8.9]) tone({ f: 420 * r * rnd(0.97, 1.03), d: big ? 0.5 : 0.28, v: 0.14 / r ** 0.5, rv: 0.25 }); noise({ d: 0.04, v: 0.2, type: 'highpass', f: 4000 }); },
  water: () => { for (let i = 0; i < 4; i++) tone({ f: rnd(300, 700), d: rnd(0.08, 0.16), v: 0.13, slide: rnd(200, 500), delay: i * 0.03 }); noise({ d: 0.3, v: 0.2, type: 'bandpass', f: 1500, f2: 500, q: 0.5, pink: true }); },
};
const mat = (m) => MAT[m] || MAT.stone;

// ---------- 火箭引擎 (多层持续噪声) ----------
let eng = null;
function loopSrc(buf, rate = 1) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0, rnd(0, 2)); return s; }
function buildEngine() {
  const out = ctx.createGain(); out.gain.value = 1; out.connect(sfxBus); send(out, 0.15);
  const layer = (buf, type, f, q) => { const s = loopSrc(buf), fl = ctx.createBiquadFilter(), g = ctx.createGain(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(out); return { fl, g }; };
  const rumble = layer(pinkB, 'lowpass', 160, 0.7), roar = layer(white, 'bandpass', 800, 0.6), hiss = layer(white, 'highpass', 3000, 0.4);
  const sub = ctx.createOscillator(), sg = ctx.createGain(); sub.type = 'sine'; sub.frequency.value = 42; sg.gain.value = 0; sub.connect(sg); sg.connect(out); sub.start();
  const sub2 = ctx.createOscillator(), sg2 = ctx.createGain(); sub2.type = 'sawtooth'; sub2.frequency.value = 56; sg2.gain.value = 0;
  const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 140; sub2.connect(f2); f2.connect(sg2); sg2.connect(out); sub2.start();
  // 嘶嘶声的颤动
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 23; lg.gain.value = 0.35; lfo.connect(lg); lg.connect(hiss.g.gain); lfo.start();
  eng = { rumble, roar, hiss, sg, sg2, sub, f2 };
}
function engineMix({ power = 0, vac = 0, alt = 0, speed = 0 }) {
  if (!ctx || !eng) return;
  const t = ctx.currentTime, k = 0.12;
  const atm = 1 - vac * 0.85, p = muted ? 0 : power;
  eng.rumble.g.gain.setTargetAtTime(p * 0.95, t, k); eng.rumble.fl.frequency.setTargetAtTime(110 + p * 170, t, k);
  eng.roar.g.gain.setTargetAtTime(p * 0.5 * atm, t, k); eng.roar.fl.frequency.setTargetAtTime(500 + p * 700 + speed * 4, t, k);
  eng.hiss.g.gain.setTargetAtTime(p * 0.11 * atm, t, k); eng.hiss.fl.frequency.setTargetAtTime(2600 + p * 1800, t, k);
  eng.sg.gain.setTargetAtTime(p * 0.55, t, k); eng.sub.frequency.setTargetAtTime(36 + p * 16, t, k);
  eng.sg2.gain.setTargetAtTime(p * 0.2, t, k); eng.f2.frequency.setTargetAtTime(90 + p * 120, t, k);
}

// ---------- 环境声 ----------
let amb = null, ambId = 'menu';
function ambLayer(buf, type, f, q, gain, lfoRate = 0.1, lfoDepth = 0.5) {
  const s = loopSrc(buf), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0;
  s.connect(fl); fl.connect(g); g.connect(ambBus);
  g.gain.setTargetAtTime(gain, ctx.currentTime, 1.2);
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = lfoRate; lg.gain.value = gain * lfoDepth; lfo.connect(lg); lg.connect(g.gain); lfo.start();
  const lfo2 = ctx.createOscillator(), lg2 = ctx.createGain(); lfo2.frequency.value = lfoRate * 0.7; lg2.gain.value = f * 0.3; lfo2.connect(lg2); lg2.connect(fl.frequency); lfo2.start();
  return () => { g.gain.setTargetAtTime(0, ctx.currentTime, 0.6); setTimeout(() => { try { s.stop(); lfo.stop(); lfo2.stop(); } catch (e) { /* 已停止 */ } }, 2500); };
}
const AMB = {
  earth: () => [ambLayer(pinkB, 'bandpass', 420, 0.5, 0.05, 0.07, 0.8), ambLayer(white, 'highpass', 5000, 0.3, 0.004, 0.2, 0.9)],
  moon: () => [ambLayer(pinkB, 'lowpass', 70, 0.5, 0.03, 0.03, 0.2)],
  mars: () => [ambLayer(pinkB, 'bandpass', 260, 0.6, 0.075, 0.05, 0.7), ambLayer(white, 'bandpass', 2200, 1.2, 0.01, 0.11, 0.9)],
  venus: () => [ambLayer(pinkB, 'lowpass', 120, 0.7, 0.14, 0.04, 0.4), ambLayer(white, 'bandpass', 900, 0.8, 0.02, 0.2, 0.9)],
  jupiter: () => [ambLayer(pinkB, 'lowpass', 190, 0.6, 0.16, 0.05, 0.6), ambLayer(white, 'bandpass', 700, 0.5, 0.03, 0.08, 0.8)],
  saturn: () => [ambLayer(pinkB, 'bandpass', 360, 0.5, 0.05, 0.06, 0.7)],
  uranus: () => [ambLayer(white, 'bandpass', 1100, 5, 0.012, 0.05, 0.9), ambLayer(pinkB, 'lowpass', 300, 0.5, 0.04, 0.06, 0.6)],
  neptune: () => [ambLayer(white, 'bandpass', 800, 4, 0.016, 0.04, 0.9), ambLayer(pinkB, 'lowpass', 220, 0.5, 0.06, 0.05, 0.6)],
  space: () => [ambLayer(pinkB, 'lowpass', 55, 0.5, 0.05, 0.02, 0.3)],
  menu: () => [ambLayer(pinkB, 'bandpass', 380, 0.5, 0.025, 0.06, 0.8)],
};
function applyAmbience() {
  if (!ctx) return;
  if (amb) amb.forEach((s) => s());
  amb = (AMB[ambId] || AMB.earth)();
}

// ---------- 氛围音乐 (自动生成) ----------
const MODES = {
  major:   { chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 5]], scale: [0, 2, 4, 7, 9] },
  minor:   { chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 8]], scale: [0, 3, 5, 7, 10] },
  lydian:  { chords: [[0, 4, 7, 11], [2, 6, 9, 12], [-1, 2, 6, 9], [0, 4, 7, 14]], scale: [0, 2, 4, 6, 7, 9, 11] },
  phryg:   { chords: [[0, 3, 7, 10], [1, 5, 8, 12], [0, 3, 7, 10], [-2, 2, 5, 8]], scale: [0, 1, 3, 5, 7, 8, 10] },
};
const MOODS = {
  menu:    { root: 60, mode: 'major', len: 10, dens: 0.7, pad: 1.0, sub: 0.0 },
  earth:   { root: 60, mode: 'major', len: 13, dens: 0.45, pad: 0.8, sub: 0.0 },
  moon:    { root: 62, mode: 'minor', len: 17, dens: 0.22, pad: 0.8, sub: 0.5 },
  mars:    { root: 57, mode: 'phryg', len: 15, dens: 0.32, pad: 0.9, sub: 0.5 },
  venus:   { root: 52, mode: 'minor', len: 14, dens: 0.3, pad: 1.0, sub: 0.8 },
  jupiter: { root: 55, mode: 'lydian', len: 16, dens: 0.35, pad: 1.0, sub: 0.8 },
  saturn:  { root: 63, mode: 'lydian', len: 16, dens: 0.4, pad: 0.9, sub: 0.4 },
  uranus:  { root: 66, mode: 'lydian', len: 18, dens: 0.4, pad: 0.8, sub: 0.3 },
  neptune: { root: 59, mode: 'minor', len: 18, dens: 0.3, pad: 1.0, sub: 0.7 },
  space:   { root: 50, mode: 'lydian', len: 20, dens: 0.28, pad: 1.1, sub: 1.0 },
  launch:  { root: 57, mode: 'minor', len: 8, dens: 0.8, pad: 1.2, sub: 1.0 },
};
let mood = 'menu', nextChord = 0, chordIdx = 0, melodyQ = [];
function applyMood() { nextChord = 0; chordIdx = 0; melodyQ = []; }
function padVoice(m, t, dur, v) {
  const f = mtof(m);
  const g = ctx.createGain(), fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(380, t); fl.frequency.linearRampToValueAtTime(1100, t + dur * 0.5); fl.frequency.linearRampToValueAtTime(500, t + dur); fl.Q.value = 0.6;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.35); g.gain.setValueAtTime(v, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const det of [-9, 0, 8]) {
    const o = ctx.createOscillator(); o.type = det === 0 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.detune.value = det;
    const og = ctx.createGain(); og.gain.value = det === 0 ? 0.55 : 0.22; o.connect(og); og.connect(fl); o.start(t); o.stop(t + dur + 0.1);
  }
  fl.connect(g); g.connect(musBus); send(g, 0.6);
}
function bell(m, t, v) {
  const f = mtof(m);
  for (const [r, a, d] of [[1, 1, 3.2], [2.0, 0.28, 1.6], [3.01, 0.12, 0.9], [4.2, 0.05, 0.5]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * r;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * a, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(musBus); send(g, 0.85); o.start(t); o.stop(t + d + 0.05);
  }
}
function subDrone(m, t, dur, v) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = mtof(m);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(musBus); o.start(t); o.stop(t + dur + 0.1);
}
function scheduleMusic() {
  if (!ctx || !musicOn || muted) return;
  const M = MOODS[mood] || MOODS.earth, mode = MODES[M.mode], now = ctx.currentTime;
  if (now >= nextChord - 0.5) {
    const t = Math.max(now + 0.1, nextChord), ch = mode.chords[chordIdx % mode.chords.length]; chordIdx++;
    const dur = M.len * 1.25;
    ch.forEach((off, i) => padVoice(M.root + off + (i % 2 ? 12 : 0), t + i * 0.18, dur, 0.034 * M.pad));
    padVoice(M.root + ch[0] - 12, t, dur, 0.05 * M.pad);
    if (M.sub > 0) subDrone(M.root + ch[0] - 24, t, dur, 0.09 * M.sub);
    // 旋律: 在这个和弦持续期间随机撒几个音
    const n = Math.round(M.len * M.dens * 0.6 * (0.6 + Math.random() * 0.8));
    for (let i = 0; i < n; i++) {
      const st = t + rnd(1.2, M.len - 0.5), oct = [0, 12, 12, 24][(Math.random() * 4) | 0];
      const note = M.root + 12 + mode.scale[(Math.random() * mode.scale.length) | 0] + oct;
      melodyQ.push({ t: st, m: note, v: rnd(0.035, 0.07) });
      if (Math.random() < 0.3) melodyQ.push({ t: st + rnd(0.25, 0.5), m: note + (Math.random() < 0.5 ? 7 : 5), v: rnd(0.025, 0.045) });
    }
    nextChord = t + M.len;
  }
  melodyQ = melodyQ.filter((q) => { if (q.t - now < 0.4) { bell(q.m, Math.max(q.t, now + 0.02), q.v); return false; } return true; });
}
// 鸟叫等随机环境音
let nextBird = 0, nextBoom = 0;
function ambientRandom() {
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  if (ambId === 'earth' && now > nextBird) {
    nextBird = now + rnd(3, 11);
    const base = rnd(2600, 4200), n = 2 + ((Math.random() * 3) | 0);
    for (let i = 0; i < n; i++) tone({ f: base, d: 0.09, v: 0.035, slide: rnd(500, 1400) * (Math.random() < 0.5 ? 1 : -0.4), delay: i * rnd(0.09, 0.14), bus: ambBus, rv: 0.25, type: 'sine' });
  }
  if ((ambId === 'jupiter' || ambId === 'venus' || ambId === 'neptune') && now > nextBoom) {
    nextBoom = now + rnd(7, 18);
    noise({ d: 2.2, v: 0.16, type: 'lowpass', f: 260, f2: 50, q: 0.7, a: 0.15, bus: ambBus, rv: 0.6, pink: true });
  }
  if (ambId === 'mars' && now > nextBoom) { nextBoom = now + rnd(6, 14); noise({ d: 2.4, v: 0.04, type: 'bandpass', f: 1800, f2: 700, q: 0.8, a: 0.6, bus: ambBus, pink: true }); }
}
function tick() { try { scheduleMusic(); ambientRandom(); } catch (e) { /* 音频错误不应影响游戏 */ } }

// ============================================================
export const sfxRaw = {
  init,
  get ready() { return started; },
  toggleMute() { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.05); if (muted) engineMix({ power: 0 }); return muted; },
  toggleMusic() { musicOn = !musicOn; if (musBus) musBus.gain.setTargetAtTime(musicOn ? 0.34 : 0, ctx.currentTime, 0.4); return musicOn; },
  get musicOn() { return musicOn; },
  setMood(id) { if (id === mood) return; mood = id; if (ctx) { nextChord = ctx.currentTime + 1.2; chordIdx = 0; } },
  setAmbience(id) { if (id === ambId) return; ambId = id; applyAmbience(); },
  setUnderwater(on) { if (lp) lp.frequency.setTargetAtTime(on ? 420 : 20000, ctx.currentTime, 0.08); },
  // 方块
  break(m = 'stone') { mat(m)(true); },
  place(m = 'stone') { mat(m)(false); tone({ f: 190, d: 0.07, type: 'triangle', v: 0.12, slide: -60 }); },
  mine(m = 'stone') { const t = { stone: [1800, 0.12], wood: [900, 0.12], dirt: [500, 0.09], grass: [700, 0.07], sand: [2600, 0.07], glass: [4200, 0.07], metal: [3200, 0.1], water: [800, 0.05] }[m] || [1500, 0.1]; noise({ d: 0.06, v: t[1], f: t[0] * rnd(0.9, 1.1), q: 1.5 }); tone({ f: t[0] * 0.12, d: 0.05, v: 0.06, slide: -30 }); },
  step(m = 'stone', run = false) {
    const v = run ? 1.25 : 1, p = rnd(0.88, 1.12);
    const S = { grass: () => noise({ d: 0.09, v: 0.1 * v, type: 'lowpass', f: 1400 * p, f2: 500, pink: true }), dirt: () => noise({ d: 0.08, v: 0.12 * v, type: 'lowpass', f: 900 * p, f2: 300, pink: true }),
      sand: () => noise({ d: 0.12, v: 0.09 * v, f: 3000 * p, f2: 1500, q: 0.6, a: 0.015 }), stone: () => { noise({ d: 0.05, v: 0.12 * v, f: 2200 * p, q: 1.4 }); tone({ f: 130 * p, d: 0.06, v: 0.07 * v, slide: -50 }); },
      wood: () => { tone({ f: 190 * p, d: 0.07, type: 'triangle', v: 0.13 * v, slide: -90 }); noise({ d: 0.05, v: 0.07 * v, f: 900, q: 2 }); }, metal: () => { tone({ f: 520 * p, d: 0.14, v: 0.06 * v, rv: 0.2 }); noise({ d: 0.04, v: 0.1 * v, type: 'highpass', f: 3500 }); },
      glass: () => { tone({ f: 2600 * p, d: 0.08, v: 0.05 * v, type: 'triangle' }); noise({ d: 0.04, v: 0.08 * v, type: 'highpass', f: 4000 }); }, water: () => noise({ d: 0.16, v: 0.1 * v, f: 700 * p, f2: 300, q: 0.7, pink: true }) };
    (S[m] || S.stone)();
  },
  jump() { noise({ d: 0.09, v: 0.07, type: 'lowpass', f: 900, f2: 400, pink: true }); },
  land(speed = 8, m = 'stone') { const k = Math.min(1, speed / 18); mat(m)(false); tone({ f: 90, d: 0.16, v: 0.25 * k, slide: -40 }); },
  splash(k = 1) { noise({ d: 0.5, v: 0.3 * k, type: 'bandpass', f: 1600, f2: 400, q: 0.6, pink: true, rv: 0.3 }); tone({ f: 200, d: 0.2, v: 0.14 * k, slide: -120 }); },
  hurt() { tone({ f: 190, d: 0.24, type: 'sawtooth', v: 0.18, slide: -120 }); noise({ d: 0.12, v: 0.18, f: 700, q: 0.8 }); },
  die() { tone({ f: 330, d: 1.1, type: 'sawtooth', v: 0.15, slide: -270, rv: 0.4 }); tone({ f: 165, d: 1.4, type: 'triangle', v: 0.2, slide: -120, rv: 0.4 }); noise({ d: 0.9, v: 0.2, type: 'lowpass', f: 900, f2: 100, pink: true, rv: 0.4 }); },
  // 界面
  click() { tone({ f: 1100, d: 0.04, type: 'triangle', v: 0.09, slide: 500 }); },
  hover() { tone({ f: 1800, d: 0.025, type: 'sine', v: 0.03 }); },
  open() { noise({ d: 0.18, v: 0.1, type: 'bandpass', f: 700, f2: 2400, q: 1, a: 0.03 }); tone({ f: 600, d: 0.12, type: 'triangle', v: 0.06, slide: 400 }); },
  close() { noise({ d: 0.16, v: 0.08, type: 'bandpass', f: 2200, f2: 600, q: 1, a: 0.02 }); tone({ f: 800, d: 0.1, type: 'triangle', v: 0.05, slide: -400 }); },
  pickup() { tone({ f: 740, d: 0.09, type: 'sine', v: 0.1, slide: 440 }); tone({ f: 1480, d: 0.12, type: 'sine', v: 0.06, delay: 0.05 }); },
  craft() { tone({ f: 659, d: 0.35, v: 0.12, rv: 0.4 }); tone({ f: 988, d: 0.5, v: 0.1, delay: 0.09, rv: 0.5 }); tone({ f: 1319, d: 0.6, v: 0.07, delay: 0.18, rv: 0.5 }); },
  beep() { tone({ f: 880, d: 0.14, type: 'sine', v: 0.12, rv: 0.2 }); },
  quest() { [523, 659, 784, 1047].forEach((f, i) => tone({ f, d: 0.5, v: 0.1, delay: i * 0.09, rv: 0.6 })); },
  error() { tone({ f: 200, d: 0.14, type: 'square', v: 0.07, slide: -60 }); },
  // 火箭
  launchStart() { sfxRaw.setMood('launch'); noise({ d: 1.2, v: 0.05, type: 'bandpass', f: 400, f2: 900, q: 1, a: 0.4, pink: true }); },
  tick(i) { tone({ f: 880 + i * 110, d: 0.14, v: 0.16, rv: 0.25 }); tone({ f: 80, d: 0.12, v: 0.2, slide: -30 }); },
  ignition() { noise({ d: 1.6, v: 0.45, type: 'lowpass', f: 3000, f2: 200, q: 0.7, a: 0.25, rv: 0.4, pink: true }); tone({ f: 70, d: 1.4, type: 'sine', v: 0.4, slide: -30 }); noise({ d: 0.5, v: 0.2, type: 'highpass', f: 2500, a: 0.01, rv: 0.2 }); },
  liftoff() { tone({ f: 58, d: 2.4, type: 'sine', v: 0.5, slide: -22, rv: 0.2 }); noise({ d: 2.4, v: 0.35, type: 'lowpass', f: 1800, f2: 120, q: 0.6, a: 0.05, rv: 0.4, pink: true }); },
  whoosh() { noise({ d: 1.4, v: 0.22, type: 'bandpass', f: 300, f2: 2600, q: 0.9, a: 0.4, rv: 0.4, pink: true }); },
  touchdown() { tone({ f: 70, d: 0.6, v: 0.5, slide: -35 }); noise({ d: 0.9, v: 0.3, type: 'lowpass', f: 1500, f2: 150, a: 0.01, pink: true, rv: 0.3 }); noise({ d: 0.2, v: 0.15, type: 'highpass', f: 3000 }); },
  warn() { tone({ f: 740, d: 0.16, type: 'square', v: 0.07 }); tone({ f: 740, d: 0.16, type: 'square', v: 0.07, delay: 0.24 }); },
  arrive() { [392, 523, 659, 784].forEach((f, i) => tone({ f, d: 1.2, v: 0.09, delay: i * 0.14, rv: 0.7 })); },
  rocketMix: engineMix,
  rocket(power) { engineMix({ power: power * 0.8 }); },
};
// 所有声音调用都包一层 try/catch: 音频出错绝不能影响游戏
export const sfx = new Proxy(sfxRaw, {
  get(t, k) {
    const v = t[k];
    if (typeof v !== 'function') return v;
    return (...a) => { try { return v(...a); } catch (e) { return undefined; } };
  },
});
