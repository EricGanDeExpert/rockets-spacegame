import React from 'react';
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import { C, Card, Counter, FONT, Fade, Footage, H1, Lower, P, Rocket, Stars, Still, Tag, useIn } from './ui';

const Center: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'flex-start', paddingTop: 34, ...style }}>{children}</AbsoluteFill>;
const Bg: React.FC<{ children: React.ReactNode; dur: number; speed?: number }> = ({ children, dur, speed }) => <Fade dur={dur}><Stars speed={speed} />{children}</Fade>;
// 按时间切换的字幕条
const Lowers: React.FC<{ items: { at: number; title: string; sub?: string; step?: string }[] }> = ({ items }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const cur = [...items].reverse().find((i) => f >= i.at * fps) || items[0];
  return <Sequence from={Math.round(cur.at * fps)} name={cur.title}><Lower title={cur.title} sub={cur.sub} step={cur.step} delay={2} /></Sequence>;
};

// ===== 1 标题 =====
export const Title: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const ry = interpolate(f, [30, dur], [900, -700], { easing: Easing.in(Easing.quad), extrapolateRight: 'clamp', extrapolateLeft: 'clamp' });
  const rx = Math.sin(f / 18) * 6;
  return (
    <Bg dur={dur} speed={0.6}>
      <div style={{ position: 'absolute', left: 1330 + rx, top: ry }}><Rocket size={130} /></div>
      <div style={{ position: 'absolute', left: 130, top: 270 }}>
        <P size={34} color={C.accent} delay={4} style={{ letterSpacing: 8, fontWeight: 700 }}>HACKATHON DEMO · 2026</P>
        <H1 size={170} delay={10} style={{ marginTop: 10, lineHeight: 1.0 }}>ROCKETS</H1>
        <H1 size={110} delay={20} color={C.accent}>火箭太空探险</H1>
        <P size={44} delay={34} color={C.text} style={{ marginTop: 34, maxWidth: 1000 }}>Build a rocket. Fly the solar system.<br />A Minecraft-style voxel game that runs in your browser — and on your phone.</P>
      </div>
    </Bg>
  );
};

// ===== 2 想法 =====
export const Pitch: React.FC<{ dur: number }> = ({ dur }) => (
  <Bg dur={dur}>
    <div style={{ position: 'absolute', left: 120, top: 90 }}><P size={30} color={C.accent} style={{ letterSpacing: 6, fontWeight: 700 }}>THE IDEA</P><H1 size={74} delay={6}>Survive. Craft. Launch.</H1></div>
    <div style={{ position: 'absolute', left: 120, right: 120, top: 330, display: 'flex', gap: 40, justifyContent: 'center' }}>
      <Card icon="⛏️" title="Sandbox on Earth" text="Mine ores 3–4 blocks underground, craft tools, smelt metal, then build your rocket." delay={30} />
      <Card icon="🚀" title="Real-ish space flight" text="Gravity, fuel, oxygen, sun heat. Fly a 2–3 minute route across the solar system map." delay={48} />
      <Card icon="🪐" title="8 different worlds" text="Moon, Mars, Venus, Jupiter, Saturn, Uranus, Neptune — each with its own look and danger." delay={66} />
    </div>
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 70, display: 'flex', justifyContent: 'center', gap: 160 }}>
      <Counter to={8} label="worlds to explore" delay={120} /><Counter to={5000} suffix="+" label="lines of game code" delay={135} /><Counter to={4} suffix="+" label="players per room, live" delay={150} />
    </div>
  </Bg>
);

// ===== 3 菜单 / 角色 =====
export const Menu: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const half = dur / 2;
  return (
    <Bg dur={dur}>
      <Center>
        <Sequence from={0} durationInFrames={half}><Still src="menu" w={1500} h={844} /></Sequence>
        <Sequence from={half}><Still src="creator" w={1500} h={844} /></Sequence>
      </Center>
      {f < half ? <Lower title="Full Chinese UI" sub="Start, continue, auto-demo, manual, multiplayer, quick-fly" /> : <Lower title="Customize your character" sub="Minecraft-style skins — colours, hair, clothes, or upload your own PNG" />}
    </Bg>
  );
};

// ===== 4 地球探索 =====
export const Explore: React.FC<{ dur: number }> = ({ dur }) => (
  <Bg dur={dur}>
    <Center><Footage name="earth" from={0} to={339} w={1500} h={844} /></Center>
    <Lowers items={[
      { at: 0, step: 'STEP 1', title: 'Walk & look around', sub: 'Smooth voxel terrain, sand patches, trees, clouds, ambient occlusion' },
      { at: 5.2, step: 'STEP 2', title: 'Mine by holding the button', sub: 'Break particles + a hit-box outline on whatever you aim at' },
      { at: 8.6, step: 'STEP 3', title: 'Place blocks', sub: 'Build bridges, stairs and shelters' },
      { at: 11.2, step: 'BONUS', title: 'First / third person view (F5)', sub: 'Also works inside the rocket cockpit' },
    ]} />
  </Bg>
);

// ===== 5 合成 / 手册 =====
export const Craft: React.FC<{ dur: number }> = ({ dur }) => {
  const a = Math.round(dur / 3);
  return (
    <Bg dur={dur}>
      <Center>
        <Sequence from={0} durationInFrames={a}><Still src="inventory" w={1500} h={844} /></Sequence>
        <Sequence from={a} durationInFrames={a}><Still src="table" w={1500} h={844} /></Sequence>
        <Sequence from={2 * a}><Still src="manual" w={1500} h={844} /></Sequence>
      </Center>
      <Sequence from={0} durationInFrames={a}><Lower title="Inventory + recipe book" sub="Shows what you are missing for every recipe · drag to split stacks" /></Sequence>
      <Sequence from={a} durationInFrames={a}><Lower title="Crafting table & furnace" sub="3×3 crafting, smelting, portable table + furnace you can carry" /></Sequence>
      <Sequence from={2 * a}><Lower title="Built-in manual (H)" sub="Searchable block finder with exact depths — never get lost" /></Sequence>
    </Bg>
  );
};

// ===== 6 自动组装 =====
export const Assemble: React.FC<{ dur: number }> = ({ dur }) => {
  const q = Math.round(dur * 0.18), a = Math.round(dur * 0.2);
  return (
    <Bg dur={dur}>
      <Center>
        <Sequence from={0} durationInFrames={q}><Still src="quests" w={1500} h={844} /></Sequence>
        <Sequence from={q} durationInFrames={a}><Still src="assembly" w={1500} h={844} /></Sequence>
        <Sequence from={q + a}><Footage name="assemble" from={0} to={199} w={1500} h={844} rate={0.8} /></Sequence>
      </Center>
      <Sequence from={0} durationInFrames={q}><Lower step="QUESTS" title="A guided path" sub="Next 4 tasks always on screen" /></Sequence>
      <Sequence from={q} durationInFrames={a}><Lower step="NEW" title="Collect materials → rocket builds itself" sub="A to-do list tells you exactly what to mine and smelt" /></Sequence>
      <Sequence from={q + a}><Lower title="Auto-assembly" sub="Basic · Standard · Expedition rocket plans" /></Sequence>
    </Bg>
  );
};

// ===== 7 发射 + 驾驶舱 =====
export const Launch: React.FC<{ dur: number }> = ({ dur }) => {
  const a = Math.round(dur * 0.2);
  return (
    <Bg dur={dur}>
      <Center>
        <Sequence from={0} durationInFrames={a}><Still src="launch" w={1500} h={844} /></Sequence>
        <Sequence from={a} durationInFrames={Math.round(dur * 0.2)}><Footage name="demo" from={0} to={119} w={1500} h={844} /></Sequence>
        <Sequence from={a + Math.round(dur * 0.2)}><Footage name="demo" from={120} to={299} w={1500} h={844} /></Sequence>
      </Center>
      <Sequence from={0} durationInFrames={a}><Lower title="Launch console" sub="Pre-flight checks: engines, thrust vs. gravity, fuel, suit & oxygen" /></Sequence>
      <Sequence from={a}><Lower step="FIRST-PERSON" title="Countdown, ignition, ascent" sub="Cockpit windows, smoke, sky fading to black" /></Sequence>
    </Bg>
  );
};

// ===== 8 太空 =====
export const Space: React.FC<{ dur: number }> = ({ dur }) => (
  <Bg dur={dur}>
    <Center><Footage name="demo" from={300} to={449} w={1500} h={844} rate={0.5} /></Center>
    <Tag x={1180} y={130} delay={20}>Solar-system map</Tag>
    <Tag x={150} y={170} delay={60} color={C.accent}>Autopilot avoids the Sun</Tag>
    <Tag x={640} y={690} delay={100} color={C.ok}>Time-warp the long legs</Tag>
    <Lower step="SPACE" title="Fly the solar system" sub="Orbits, gravity, fuel and oxygen — about 2–3 minutes per trip" />
  </Bg>
);

// ===== 9 降落 =====
export const Land: React.FC<{ dur: number }> = ({ dur }) => {
  const a = Math.round(dur * 0.7);
  return (
    <Bg dur={dur}>
      <Center>
        <Sequence from={0} durationInFrames={a}><Footage name="demo" from={450} to={659} w={1500} h={844} rate={0.8} /></Sequence>
        <Sequence from={a}><Footage name="demo" from={660} to={733} w={1500} h={844} rate={0.8} /></Sequence>
      </Center>
      <Sequence from={0} durationInFrames={a}><Lower step="LANDING" title="Powered descent onto the Moon" sub="Landing sets a checkpoint — die in the Sun's heat and you respawn here" /></Sequence>
      <Sequence from={a}><Lower title="Touchdown!" sub="Your rocket becomes a base you can leave and return to" /></Sequence>
    </Bg>
  );
};

// ===== 10 解锁路线 =====
const NODES = [
  { id: 'Earth', x: 170, y: 520, c: '#4aa3ff', k: 'Start' }, { id: 'Moon', x: 520, y: 520, c: '#cfd3dc', k: '★ Helium-3' },
  { id: 'Mars', x: 900, y: 360, c: '#e0674a', k: '★ Relic core' }, { id: 'Venus', x: 900, y: 690, c: '#e8c36a', k: '★ Volcano crystal' },
  { id: 'Jupiter', x: 1280, y: 520, c: '#d9a066', k: '★ Metallic hydrogen' }, { id: 'Saturn', x: 1560, y: 360, c: '#e9d48a', k: '★ Ring crystal' },
  { id: 'Uranus', x: 1560, y: 690, c: '#8fe3ea', k: '★ Diamond' }, { id: 'Neptune', x: 1790, y: 520, c: '#4a6cf0', k: '★ Abyss crystal' },
];
const EDGES = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5], [5, 6], [6, 7]];
export const Route: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  return (
    <Bg dur={dur}>
      <div style={{ position: 'absolute', left: 120, top: 90 }}><P size={30} color={C.accent} style={{ letterSpacing: 6, fontWeight: 700 }}>PROGRESSION</P><H1 size={70} delay={4}>Earn every planet</H1><P size={32} delay={14}>Each world hides a ★ key item. Bring it back to unlock the next.</P></div>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {EDGES.map(([a, b], i) => {
          const A = NODES[a], B = NODES[b], t = interpolate(f, [40 + i * 28, 70 + i * 28], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return <line key={i} x1={A.x} y1={A.y} x2={A.x + (B.x - A.x) * t} y2={A.y + (B.y - A.y) * t} stroke={C.accent} strokeWidth={5} strokeDasharray="14 10" opacity={0.8} />;
        })}
        {NODES.map((n, i) => {
          const s = Math.max(0, Math.min(1, (f - (20 + i * 26)) / 18)), r = 62 * (0.6 + 0.4 * s);
          return <g key={n.id} opacity={s}><circle cx={n.x} cy={n.y} r={r + 10} fill={n.c} opacity={0.18} /><circle cx={n.x} cy={n.y} r={r} fill={n.c} /><text x={n.x} y={n.y + 8} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={26} fill="#0a1020">{n.id}</text><text x={n.x} y={n.y + r + 46} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={27} fill={C.accent}>{n.k}</text></g>;
        })}
      </svg>
      <P size={28} delay={170} style={{ position: 'absolute', left: 120, bottom: 80 }}>Jupiter needs both Mars and Venus. Mars and Venus are your choice of order.</P>
    </Bg>
  );
};

// ===== 11 行星巡礼 =====
const PL = [
  { n: 'Moon', t: 'No air. Ice hides 3–4 blocks down.', s: 0, c: '#cfd3dc' }, { n: 'Mars', t: 'Red sand everywhere. Hostile critters at night.', s: 84, c: '#e0674a' },
  { n: 'Venus', t: 'Scorching heat and lava lakes — bring a heat suit.', s: 168, c: '#e8c36a' }, { n: 'Jupiter', t: '2× gravity. Climb a 32-block tower.', s: 252, c: '#d9a066' },
  { n: 'Saturn', d: 'planets2', t: 'Golden sand, a giant ice mound and ring crystals.', s: 0, c: '#e9d48a' }, { n: 'Uranus', d: 'planets2', t: 'A frozen world — wear a cold suit.', s: 84, c: '#8fe3ea' },
  { n: 'Neptune', d: 'planets2', t: 'Deep freezing sea. Build bridges to islands.', s: 168, c: '#6a8cff' },
];
export const Planets: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(), per = dur / PL.length, i = Math.min(PL.length - 1, Math.floor(f / per)), p = PL[i];
  return (
    <Bg dur={dur}>
      <Center>
        {PL.map((q, k) => <Sequence key={q.n} from={Math.round(k * per)} durationInFrames={Math.round(per) + 1}><Footage name={(q as any).d || 'planets'} from={q.s} to={q.s + 83} w={1500} h={844} rate={83 / per} /></Sequence>)}
      </Center>
      <Sequence from={Math.round(i * per)} name={p.n}><Lower title={p.n} sub={p.t} step={`WORLD ${i + 2} / 8`} delay={3} /></Sequence>
      <div style={{ position: 'absolute', right: 90, top: 70, display: 'flex', gap: 14 }}>{PL.map((q, k) => <div key={q.n} style={{ width: 28, height: 28, borderRadius: '50%', background: q.c, opacity: k === i ? 1 : 0.3, border: k === i ? '3px solid #fff' : 'none' }} />)}</div>
    </Bg>
  );
};

// ===== 12 战斗 =====
export const Combat: React.FC<{ dur: number }> = ({ dur }) => (
  <Bg dur={dur}>
    <Center><Footage name="planets2" from={252} to={371} w={1500} h={844} rate={0.6} /></Center>
    <Tag x={150} y={150} delay={20} color={C.red}>Swords & armor</Tag>
    <Tag x={150} y={240} delay={50}>Planet-specific mobs</Tag>
    <Tag x={150} y={330} delay={80} color={C.ok}>Hearts · oxygen · armor</Tag>
    <Lower step="SURVIVAL" title="Fight, survive, respawn" sub="Hostile creatures, fall damage, lava, suffocation and heat" />
  </Bg>
);

// ===== 13 联机 =====
export const Multi: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const half = Math.round(dur * 0.42);
  const pulse = (d: number) => ((f - d) % 40) / 40;
  return (
    <Bg dur={dur}>
      <Sequence from={0} durationInFrames={half}>
        <div style={{ position: 'absolute', left: 120, top: 90 }}><P size={30} color={C.accent} style={{ letterSpacing: 6, fontWeight: 700 }}>MULTIPLAYER</P><H1 size={70} delay={4}>One room code. One shared world.</H1></div>
        <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
          {[[360, 560], [360, 800], [1560, 560], [1560, 800]].map(([x, y], i) => <g key={i}><line x1={x} y1={y} x2={960} y2={680} stroke={C.accent2} strokeWidth={4} strokeDasharray="10 10" opacity={0.7} /><circle cx={x + (960 - x) * pulse(i * 8)} cy={y + (680 - y) * pulse(i * 8)} r={10} fill={C.accent} /><rect x={x - 130} y={y - 50} width={260} height={100} rx={20} fill="#16204a" stroke="#ffffff33" strokeWidth={2} /><text x={x} y={y + 12} textAnchor="middle" fontFamily={FONT} fontSize={34} fontWeight={800} fill="#fff">Player {i + 1}</text></g>)}
          <rect x={740} y={600} width={440} height={160} rx={26} fill="#1b2b66" stroke={C.accent} strokeWidth={4} /><text x={960} y={662} textAnchor="middle" fontFamily={FONT} fontSize={40} fontWeight={800} fill="#fff">Relay server</text><text x={960} y={714} textAnchor="middle" fontFamily={FONT} fontSize={28} fill={C.dim}>WebSocket rooms · no data stored</text>
        </svg>
        <P size={30} delay={60} style={{ position: 'absolute', left: 120, bottom: 70, maxWidth: 1500 }}>Co-op or PVP · shared building · live chat · shared team progress · different players can be on different planets</P>
      </Sequence>
      <Sequence from={half}>
        <Center><Footage name="multi" from={0} to={m_multi} w={1500} h={844} rate={0.8} /></Center>
        <Lower step="LIVE" title="Two real browsers, one world" sub="Avatars, name tags, chat and block edits sync instantly" />
      </Sequence>
    </Bg>
  );
};
const m_multi = 149;

// ===== 14 手机 =====
export const Mobile: React.FC<{ dur: number }> = ({ dur }) => {
  const s = useIn(6);
  return (
    <Bg dur={dur}>
      <div style={{ position: 'absolute', left: 110, top: 150, width: 640 }}>
        <P size={30} color={C.accent} style={{ letterSpacing: 6, fontWeight: 700 }}>PLAY ON YOUR PHONE</P>
        <H1 size={70} delay={4}>Touch controls built in</H1>
        {['Floating joystick to walk, drag to look', 'Mine ⛏ · place ✋ · jump ⤒ buttons', 'Space-flight buttons: steer, thrust, autopilot', 'Auto-detects touch — no app install'].map((t, i) => <P key={t} size={32} delay={26 + i * 14} color={C.text} style={{ marginTop: 22 }}>✔ {t}</P>)}
      </div>
      <div style={{ position: 'absolute', left: 820, top: 170, transform: `scale(${0.9 + 0.1 * s})`, opacity: s }}>
        <div style={{ padding: 26, borderRadius: 70, background: '#05070f', boxShadow: '0 40px 100px #000c, 0 0 0 4px #333c4f' }}>
          <Footage name="mobile" from={0} to={m_mobile} w={1000} h={462} rate={0.8} zoom={0.02} style={{ borderRadius: 40, boxShadow: 'none' }} />
        </div>
      </div>
    </Bg>
  );
};
const m_mobile = 99;

// ===== 15 部署 =====
export const Deploy: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const box = (x: number, y: number, w: number, t: string, sub: string, col: string, d: number) => {
    const s = Math.max(0, Math.min(1, (f - d) / 16));
    return <g opacity={s}><rect x={x} y={y} width={w} height={150} rx={26} fill="#111a42" stroke={col} strokeWidth={4} /><text x={x + w / 2} y={y + 70} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={38} fill="#fff">{t}</text><text x={x + w / 2} y={y + 116} textAnchor="middle" fontFamily={FONT} fontSize={26} fill={C.dim}>{sub}</text></g>;
  };
  return (
    <Bg dur={dur}>
      <div style={{ position: 'absolute', left: 120, top: 90 }}><P size={30} color={C.accent} style={{ letterSpacing: 6, fontWeight: 700 }}>DEPLOYMENT</P><H1 size={70} delay={4}>Built to be reachable from China</H1></div>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {box(130, 450, 480, 'Browser / Phone', 'game runs 100% client-side', C.accent2, 20)}
        {box(720, 450, 480, 'One Node server', 'serves the game + WebSocket relay', C.accent, 50)}
        {box(1310, 450, 480, 'Asia region host', 'Singapore · Hong Kong · Tokyo', C.ok, 80)}
        <line x1={610} y1={525} x2={720} y2={525} stroke="#fff" strokeWidth={4} /><line x1={1200} y1={525} x2={1310} y2={525} stroke="#fff" strokeWidth={4} />
      </svg>
      <P size={32} delay={110} color={C.text} style={{ position: 'absolute', left: 130, top: 700, maxWidth: 1600 }}>No database. Replaced a hosted realtime service with ~60 lines of WebSocket code so the same server can sit anywhere — free tiers work.</P>
    </Bg>
  );
};

// ===== 16 技术栈 =====
export const Built: React.FC<{ dur: number }> = ({ dur }) => {
  const chips = ['Three.js 0.160', 'Vite', 'Procedural textures', 'Voxel chunk meshing', 'Ambient occlusion', 'WebSocket relay', 'Web Audio sfx', 'Touch controls', 'Remotion (this video!)', 'Claude Code'];
  return (
    <Bg dur={dur}>
      <div style={{ position: 'absolute', left: 120, top: 90 }}><P size={30} color={C.accent} style={{ letterSpacing: 6, fontWeight: 700 }}>HOW IT WAS BUILT</P><H1 size={70} delay={4}>A whole game, built by conversation</H1></div>
      <div style={{ position: 'absolute', left: 120, right: 120, top: 290, display: 'flex', flexWrap: 'wrap', gap: 22 }}>
        {chips.map((c, i) => { const s = useIn(18 + i * 8); return <div key={c} style={{ fontFamily: FONT, fontSize: 36, fontWeight: 700, color: '#0a1020', background: i % 3 === 0 ? C.accent : i % 3 === 1 ? C.accent2 : C.ok, padding: '14px 30px', borderRadius: 60, opacity: s, transform: `scale(${0.6 + 0.4 * s})` }}>{c}</div>; })}
      </div>
      <P size={34} delay={120} color={C.text} style={{ position: 'absolute', left: 120, bottom: 120, maxWidth: 1650 }}>Every texture is generated in code — no image assets. Every sound effect and this soundtrack are synthesized.<br />Chinese UI, 8 worlds, combat, multiplayer and mobile controls — built with Claude Code.</P>
    </Bg>
  );
};

// ===== 17 结尾 =====
export const Outro: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const ry = interpolate(f, [0, dur], [700, -900]);
  return (
    <Bg dur={dur} speed={0.8}>
      <div style={{ position: 'absolute', left: 1480, top: ry }}><Rocket size={110} /></div>
      <div style={{ position: 'absolute', left: 140, top: 300 }}>
        <H1 size={140}>Thank you!</H1>
        <H1 size={80} delay={12} color={C.accent}>火箭太空探险</H1>
        <P size={40} delay={26} color={C.text} style={{ marginTop: 40 }}>Play it now: <b style={{ color: C.accent2 }}>rockets-spacegame.vercel.app</b></P>
        <P size={34} delay={36} style={{ marginTop: 12 }}>Code: github.com/EricGanDeExpert/rockets-spacegame</P>
        <P size={34} delay={46} style={{ marginTop: 12 }}>Questions? Join a room and fly with us.</P>
      </div>
    </Bg>
  );
};
