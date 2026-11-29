import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import manifest from './manifest.json';

export const FONT = "'Inter','Helvetica Neue','WenQuanYi Zen Hei','Noto Sans CJK SC',sans-serif";
export const C = { bg: '#070b1a', bg2: '#10183a', accent: '#ffb347', accent2: '#5ad1ff', ok: '#6fe06f', red: '#ff6a5a', text: '#f2f5ff', dim: '#9fb0d8' };
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export const Stars: React.FC<{ speed?: number; n?: number; tint?: string }> = ({ speed = 0.2, n = 150, tint = '#fff' }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 30% 20%, ${C.bg2}, ${C.bg} 70%)` }}>
      {Array.from({ length: n }).map((_, i) => {
        const z = 0.3 + rnd(i * 3) * 1.4, x = (rnd(i) * 2100 - f * speed * z * 6 + 2100) % 2100 - 90, y = rnd(i + 99) * 1080;
        const tw = 0.5 + 0.5 * Math.sin(f / 15 + i);
        return <div key={i} style={{ position: 'absolute', left: x, top: y, width: 2 * z, height: 2 * z, borderRadius: '50%', background: tint, opacity: 0.35 + 0.65 * tw * z / 1.7 }} />;
      })}
    </AbsoluteFill>
  );
};

// 淡入淡出 (整个场景)
export const Fade: React.FC<{ dur: number; children: React.ReactNode; fin?: number; fout?: number }> = ({ dur, children, fin = 12, fout = 12 }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, fin, dur - fout, dur], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

export const useIn = (delay = 0, damping = 18) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config: { damping, stiffness: 110 } });
};

export const H1: React.FC<{ children: React.ReactNode; delay?: number; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, delay = 0, size = 84, color = C.text, style }) => {
  const s = useIn(delay);
  return <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: size, color, letterSpacing: -1, opacity: s, transform: `translateY(${(1 - s) * 40}px)`, textShadow: '0 4px 30px #0008', ...style }}>{children}</div>;
};
export const P: React.FC<{ children: React.ReactNode; delay?: number; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, delay = 0, size = 34, color = C.dim, style }) => {
  const s = useIn(delay);
  return <div style={{ fontFamily: FONT, fontSize: size, color, lineHeight: 1.4, opacity: s, transform: `translateY(${(1 - s) * 24}px)`, ...style }}>{children}</div>;
};

export const Card: React.FC<{ icon: string; title: string; text: string; delay: number; w?: number }> = ({ icon, title, text, delay, w = 520 }) => {
  const s = useIn(delay);
  return (
    <div style={{ width: w, padding: '34px 36px', borderRadius: 28, background: 'linear-gradient(160deg,#1a2550cc,#0d1430cc)', border: '2px solid #ffffff22', boxShadow: '0 20px 60px #0009', fontFamily: FONT, opacity: s, transform: `translateY(${(1 - s) * 60}px) scale(${0.92 + 0.08 * s})` }}>
      <div style={{ fontSize: 76 }}>{icon}</div>
      <div style={{ fontSize: 40, fontWeight: 800, color: C.text, margin: '10px 0 8px' }}>{title}</div>
      <div style={{ fontSize: 28, color: C.dim, lineHeight: 1.4 }}>{text}</div>
    </div>
  );
};

// 游戏录像 (逐帧图片, 24fps 录制 → 30fps 播放)
export const m: Record<string, number> = manifest as any;
export const Footage: React.FC<{ name: string; from: number; to: number; w?: number; h?: number; zoom?: number; style?: React.CSSProperties; rate?: number }> = ({ name, from, to, w = 1600, h = 900, zoom = 0.06, style, rate = 0.8 }) => {
  const f = useCurrentFrame(), { durationInFrames } = useVideoConfig();
  const idx = Math.max(from, Math.min(to, Math.floor(from + f * rate)));
  const sc = 1 + zoom * (f / durationInFrames);
  return (
    <div style={{ width: w, height: h, borderRadius: 22, overflow: 'hidden', boxShadow: '0 30px 90px #000c, 0 0 0 3px #ffffff30', background: '#000', ...style }}>
      <Img src={staticFile(`frames/${name}/f${String(idx).padStart(5, '0')}.jpg`)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${sc})` }} />
    </div>
  );
};
export const Still: React.FC<{ src: string; w?: number; h?: number; zoom?: number; style?: React.CSSProperties; from?: number }> = ({ src, w = 1600, h = 900, zoom = 0.07, style }) => {
  const f = useCurrentFrame(), { durationInFrames } = useVideoConfig();
  return (
    <div style={{ width: w, height: h, borderRadius: 22, overflow: 'hidden', boxShadow: '0 30px 90px #000c, 0 0 0 3px #ffffff30', background: '#000', ...style }}>
      <Img src={staticFile(`stills/${src}.png`)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1 + zoom * (f / durationInFrames)})` }} />
    </div>
  );
};

export const Lower: React.FC<{ title: string; sub?: string; delay?: number; step?: string }> = ({ title, sub, delay = 6, step }) => {
  const s = useIn(delay, 16);
  return (
    <div style={{ position: 'absolute', left: 150, bottom: 30, fontFamily: FONT, opacity: s, transform: `translateX(${(1 - s) * -80}px)`, display: 'flex', alignItems: 'stretch', gap: 22 }}>
      <div style={{ width: 8, borderRadius: 4, background: C.accent }} />
      <div style={{ background: '#050914d9', padding: '10px 28px', borderRadius: 14, backdropFilter: 'blur(6px)' }}>
        <div style={{ fontSize: 42, fontWeight: 800, color: '#fff', display: 'flex', alignItems: 'center', gap: 18 }}>{step && <span style={{ fontSize: 20, color: '#1a1000', background: C.accent, padding: '4px 14px', borderRadius: 8, letterSpacing: 2 }}>{step}</span>}{title}</div>
        {sub && <div style={{ fontSize: 26, color: C.dim, marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  );
};

export const Tag: React.FC<{ children: React.ReactNode; x: number; y: number; delay: number; color?: string }> = ({ children, x, y, delay, color = C.accent2 }) => {
  const s = useIn(delay, 14);
  return <div style={{ position: 'absolute', left: x, top: y, fontFamily: FONT, fontSize: 30, fontWeight: 700, color: '#061025', background: color, padding: '8px 20px', borderRadius: 40, opacity: s, transform: `scale(${0.6 + 0.4 * s})`, boxShadow: '0 8px 30px #0008' }}>{children}</div>;
};

export const Counter: React.FC<{ to: number; label: string; delay: number; suffix?: string }> = ({ to, label, delay, suffix = '' }) => {
  const f = useCurrentFrame();
  const v = Math.round(interpolate(f, [delay, delay + 45], [0, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) }));
  const s = useIn(delay);
  return <div style={{ textAlign: 'center', fontFamily: FONT, opacity: s }}><div style={{ fontSize: 110, fontWeight: 900, color: C.accent }}>{v.toLocaleString()}{suffix}</div><div style={{ fontSize: 30, color: C.dim }}>{label}</div></div>;
};

export const Rocket: React.FC<{ size?: number; flame?: boolean }> = ({ size = 200, flame = true }) => {
  const f = useCurrentFrame();
  const fl = 0.8 + 0.2 * Math.sin(f * 1.3) + 0.1 * Math.sin(f * 2.9);
  return (
    <svg width={size} height={size * 2} viewBox="0 0 100 200">
      {flame && <g transform={`translate(50 150) scale(1 ${fl})`}><path d="M-14 0 Q0 70 14 0Z" fill="#ff8a2a" /><path d="M-8 0 Q0 42 8 0Z" fill="#ffe27a" /></g>}
      <path d="M50 8 Q78 50 74 120 L26 120 Q22 50 50 8Z" fill="#e9edf8" /><path d="M50 8 Q64 30 66 60 L34 60 Q36 30 50 8Z" fill="#e0533a" />
      <circle cx="50" cy="80" r="11" fill="#5ad1ff" stroke="#22304f" strokeWidth="4" />
      <path d="M26 100 L6 140 L28 128Z M74 100 L94 140 L72 128Z" fill="#e0533a" /><rect x="38" y="120" width="24" height="14" fill="#556" />
    </svg>
  );
};
