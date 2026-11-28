// 极简音效 (Web Audio, 无需音频文件)
let ctx = null, master = null, rumble = null, rumbleGain = null, muted = false;
function init() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    // 火箭轰鸣: 低通噪声
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    rumble = ctx.createBufferSource(); rumble.buffer = buf; rumble.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
    rumble.connect(lp); lp.connect(rumbleGain); rumbleGain.connect(master); rumble.start();
  } catch (e) { ctx = null; }
}
function blip(freq, dur, type = 'square', vol = 0.15, slide = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
}
export const sfx = {
  init,
  toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
  break() { blip(140, 0.12, 'square', 0.14, -60); },
  place() { blip(220, 0.08, 'square', 0.1, -80); },
  craft() { blip(520, 0.1, 'triangle', 0.12, 220); },
  hurt() { blip(110, 0.2, 'sawtooth', 0.15, -60); },
  beep() { blip(880, 0.12, 'sine', 0.12); },
  rocket(power) { if (rumbleGain) rumbleGain.gain.value = muted ? 0 : Math.min(0.6, power * 0.5); },
};
