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
        <P size={34} color={C.accent} delay={4} style={{ letterSpacing: 8, fontWeight: 700 }}>黑客松项目演示 · 2026</P>
        <H1 size={170} delay={10} style={{ marginTop: 10, lineHeight: 1.0 }}>ROCKETS</H1>
        <H1 size={110} delay={20} color={C.accent}>火箭太空探险</H1>
        <P size={44} delay={34} color={C.text} style={{ marginTop: 34, maxWidth: 1000 }}>亲手造火箭,飞遍太阳系。<br />一款像《我的世界》的 3D 方块游戏 —— 浏览器能玩,手机也能玩。</P>
      </div>
    </Bg>
  );
};

// ===== 2 想法 =====
export const Pitch: React.FC<{ dur: number }> = ({ dur }) => (
  <Bg dur={dur}>
    <div style={{ position: 'absolute', left: 120, top: 90 }}><P size={30} color={C.accent} style={{ letterSpacing: 6, fontWeight: 700 }}>创意</P><H1 size={74} delay={6}>生存 · 合成 · 发射</H1></div>
    <div style={{ position: 'absolute', left: 120, right: 120, top: 330, display: 'flex', gap: 40, justifyContent: 'center' }}>
      <Card icon="⛏️" title="地球上的沙盒" text="地下 3–4 格挖矿,做工具、炼金属,然后造出火箭。" delay={30} />
      <Card icon="🚀" title="拟真的太空飞行" text="重力、燃料、氧气、太阳高温。看着太阳系地图,飞一趟 2–3 分钟的航线。" delay={48} />
      <Card icon="🪐" title="8 个不同的世界" text="月球、火星、金星、木星、土星、天王星、海王星 —— 各有各的样子和危险。" delay={66} />
    </div>
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 70, display: 'flex', justifyContent: 'center', gap: 160 }}>
      <Counter to={8} label="个世界可以探索" delay={120} /><Counter to={5000} suffix="+" label="行游戏代码" delay={135} /><Counter to={4} suffix="+" label="位玩家同房间实时联机" delay={150} />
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
      {f < half ? <Lower title="完整中文界面" sub="开始、继续、自动演示、玩法手册、联机、快速试飞" /> : <Lower title="自定义你的角色" sub="方块风格皮肤 —— 肤色、发型、衣服,也可以上传自己的 PNG" />}
    </Bg>
  );
};

// ===== 4 地球探索 =====
export const Explore: React.FC<{ dur: number }> = ({ dur }) => (
  <Bg dur={dur}>
    <Center><Footage name="earth" from={0} to={339} w={1500} h={844} /></Center>
    <Lowers items={[
      { at: 0, step: '第 1 步', title: '走路、四处看看', sub: '方块地形、沙地、树木、云朵,还有环境光遮蔽' },
      { at: 5.2, step: '第 2 步', title: '按住鼠标挖方块', sub: '挖掉时有碎片粒子,准星对着的方块会有黑色边框' },
      { at: 8.6, step: '第 3 步', title: '放置方块', sub: '搭桥、搭台阶、盖房子' },
      { at: 11.2, step: '附加', title: '第一 / 第三人称视角 (F5)', sub: '在火箭驾驶舱里也能切换' },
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
      <Sequence from={0} durationInFrames={a}><Lower title="背包 + 配方书" sub="每个配方还缺什么一目了然 · 可拖动平分一组物品" /></Sequence>
      <Sequence from={a} durationInFrames={a}><Lower title="工作台和熔炉" sub="3×3 合成、烧炼,还有可随身携带的工作台和熔炉" /></Sequence>
      <Sequence from={2 * a}><Lower title="内置玩法手册 (H)" sub="可搜索的方块位置指南,写明具体深度 —— 不会再迷路" /></Sequence>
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
      <Sequence from={0} durationInFrames={q}><Lower step="任务" title="一步一步带你玩" sub="屏幕上始终显示接下来的 4 个任务" /></Sequence>
      <Sequence from={q} durationInFrames={a}><Lower step="新" title="收集材料 → 火箭自己造好" sub="清单告诉你具体要挖什么、烧什么" /></Sequence>
      <Sequence from={q + a}><Lower title="自动组装" sub="基础 · 标准 · 远征 三种火箭蓝图" /></Sequence>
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
      <Sequence from={0} durationInFrames={a}><Lower title="发射控制台" sub="起飞前检查:引擎、推力和重力、燃料、宇航服和氧气" /></Sequence>
      <Sequence from={a}><Lower step="第一人称" title="倒计时、点火、升空" sub="驾驶舱舷窗、尾焰烟雾、天空渐渐变黑" /></Sequence>
    </Bg>
  );
};

// ===== 8 太空 =====
export const Space: React.FC<{ dur: number }> = ({ dur }) => (
  <Bg dur={dur}>
    <Center><Footage name="demo" from={300} to={449} w={1500} h={844} rate={0.5} /></Center>
    <Tag x={1180} y={130} delay={20}>太阳系地图</Tag>
    <Tag x={150} y={170} delay={60} color={C.accent}>自动航行会避开太阳</Tag>
    <Tag x={640} y={690} delay={100} color={C.ok}>长途可以加速时间</Tag>
    <Lower step="太空" title="飞越太阳系" sub="轨道、重力、燃料和氧气 —— 每趟约 2–3 分钟" />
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
      <Sequence from={0} durationInFrames={a}><Lower step="降落" title="动力下降,登陆月球" sub="降落会存下检查点 —— 被太阳烤死就在这里重生" /></Sequence>
      <Sequence from={a}><Lower title="着陆成功!" sub="火箭就是你的基地,可以离开也可以回来" /></Sequence>
    </Bg>
  );
};

// ===== 10 解锁路线 =====
const NODES = [
  { id: '地球', x: 170, y: 520, c: '#4aa3ff', k: '起点' }, { id: '月球', x: 520, y: 520, c: '#cfd3dc', k: '★ 氦-3' },
  { id: '火星', x: 900, y: 360, c: '#e0674a', k: '★ 古迹核心' }, { id: '金星', x: 900, y: 690, c: '#e8c36a', k: '★ 火山晶核' },
  { id: '木星', x: 1280, y: 520, c: '#d9a066', k: '★ 金属氢' }, { id: '土星', x: 1560, y: 360, c: '#e9d48a', k: '★ 环晶矿' },
  { id: '天王星', x: 1560, y: 690, c: '#8fe3ea', k: '★ 钻石' }, { id: '海王星', x: 1790, y: 520, c: '#4a6cf0', k: '★ 深渊晶矿' },
];
const EDGES = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5], [5, 6], [6, 7]];
export const Route: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  return (
    <Bg dur={dur}>
      <div style={{ position: 'absolute', left: 120, top: 90 }}><P size={30} color={C.accent} style={{ letterSpacing: 6, fontWeight: 700 }}>进度</P><H1 size={70} delay={4}>一颗一颗解锁星球</H1><P size={32} delay={14}>每个世界都藏着一个 ★ 关键物品,拿到它才能解锁下一个。</P></div>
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
      <P size={28} delay={170} style={{ position: 'absolute', left: 120, bottom: 80 }}>木星需要同时完成火星和金星;火星和金星先去哪个都可以。</P>
    </Bg>
  );
};

// ===== 11 行星巡礼 =====
const PL = [
  { n: '月球', t: '没有空气,冰藏在地下 3–4 格。', s: 0, c: '#cfd3dc' }, { n: '火星', t: '到处是红沙,还有敌对的爬虫。', s: 84, c: '#e0674a' },
  { n: '金星', t: '酷热和岩浆湖 —— 要穿隔热宇航服。', s: 168, c: '#e8c36a' }, { n: '木星', t: '重力是地球 2 倍,要爬上 32 格高的塔。', s: 252, c: '#d9a066' },
  { n: '土星', d: 'planets2', t: '金沙、巨大的冰丘和环晶矿。', s: 0, c: '#e9d48a' }, { n: '天王星', d: 'planets2', t: '冰封的世界 —— 要穿防寒宇航服。', s: 84, c: '#8fe3ea' },
  { n: '海王星', d: 'planets2', t: '冰冷的深海,要搭桥去孤岛。', s: 168, c: '#6a8cff' },
];
export const Planets: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(), per = dur / PL.length, i = Math.min(PL.length - 1, Math.floor(f / per)), p = PL[i];
  return (
    <Bg dur={dur}>
      <Center>
        {PL.map((q, k) => <Sequence key={q.n} from={Math.round(k * per)} durationInFrames={Math.round(per) + 1}><Footage name={(q as any).d || 'planets'} from={q.s} to={q.s + 83} w={1500} h={844} rate={83 / per} /></Sequence>)}
      </Center>
      <Sequence from={Math.round(i * per)} name={p.n}><Lower title={p.n} sub={p.t} step={`第 ${i + 2} / 8 个世界`} delay={3} /></Sequence>
      <div style={{ position: 'absolute', right: 90, top: 70, display: 'flex', gap: 14 }}>{PL.map((q, k) => <div key={q.n} style={{ width: 28, height: 28, borderRadius: '50%', background: q.c, opacity: k === i ? 1 : 0.3, border: k === i ? '3px solid #fff' : 'none' }} />)}</div>
    </Bg>
  );
};

// ===== 12 战斗 =====
export const Combat: React.FC<{ dur: number }> = ({ dur }) => (
  <Bg dur={dur}>
    <Center><Footage name="planets2" from={252} to={371} w={1500} h={844} rate={0.6} /></Center>
    <Tag x={150} y={150} delay={20} color={C.red}>剑和盔甲</Tag>
    <Tag x={150} y={240} delay={50}>每个星球有自己的生物</Tag>
    <Tag x={150} y={330} delay={80} color={C.ok}>生命 · 氧气 · 防御</Tag>
    <Lower step="生存" title="战斗、求生、重生" sub="敌对生物、摔伤、岩浆、窒息和高温" />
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
        <div style={{ position: 'absolute', left: 120, top: 90 }}><P size={30} color={C.accent} style={{ letterSpacing: 6, fontWeight: 700 }}>多人联机</P><H1 size={70} delay={4}>一个房间号,一个共享世界</H1></div>
        <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
          {[[360, 560], [360, 800], [1560, 560], [1560, 800]].map(([x, y], i) => <g key={i}><line x1={x} y1={y} x2={960} y2={680} stroke={C.accent2} strokeWidth={4} strokeDasharray="10 10" opacity={0.7} /><circle cx={x + (960 - x) * pulse(i * 8)} cy={y + (680 - y) * pulse(i * 8)} r={10} fill={C.accent} /><rect x={x - 130} y={y - 50} width={260} height={100} rx={20} fill="#16204a" stroke="#ffffff33" strokeWidth={2} /><text x={x} y={y + 12} textAnchor="middle" fontFamily={FONT} fontSize={34} fontWeight={800} fill="#fff">玩家 {i + 1}</text></g>)}
          <rect x={740} y={600} width={440} height={160} rx={26} fill="#1b2b66" stroke={C.accent} strokeWidth={4} /><text x={960} y={662} textAnchor="middle" fontFamily={FONT} fontSize={40} fontWeight={800} fill="#fff">中转服务器</text><text x={960} y={714} textAnchor="middle" fontFamily={FONT} fontSize={28} fill={C.dim}>WebSocket 房间 · 不存任何数据</text>
        </svg>
        <P size={30} delay={60} style={{ position: 'absolute', left: 120, bottom: 70, maxWidth: 1500 }}>合作或对战 · 共同建造 · 实时聊天 · 全队共享任务进度 · 还能互相丢东西 · 队友可以在不同星球</P>
      </Sequence>
      <Sequence from={half}>
        <Center><Footage name="multi" from={0} to={m_multi} w={1500} h={844} rate={0.8} /></Center>
        <Lower step="实机" title="两个真实浏览器,同一个世界" sub="角色、名字、聊天和方块修改都实时同步" />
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
        <P size={30} color={C.accent} style={{ letterSpacing: 6, fontWeight: 700 }}>手机也能玩</P>
        <H1 size={70} delay={4}>内置触屏操作</H1>
        {['左边虚拟摇杆走路,右边拖动转视角', '⛏ 挖 · ✋ 放 · ⤒ 跳 按钮', '太空按钮:转向、加速、自动航行', '自动识别触屏,不用装 App'].map((t, i) => <P key={t} size={32} delay={26 + i * 14} color={C.text} style={{ marginTop: 22 }}>✔ {t}</P>)}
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
      <div style={{ position: 'absolute', left: 120, top: 90 }}><P size={30} color={C.accent} style={{ letterSpacing: 6, fontWeight: 700 }}>部署</P><H1 size={70} delay={4}>在中国也能访问</H1></div>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {box(130, 450, 480, '浏览器 / 手机', '游戏完全在本地运行', C.accent2, 20)}
        {box(720, 450, 480, '一个 Node 服务器', '提供游戏网页 + 联机中转', C.accent, 50)}
        {box(1310, 450, 480, '亚洲机房', '新加坡 · 香港 · 东京', C.ok, 80)}
        <line x1={610} y1={525} x2={720} y2={525} stroke="#fff" strokeWidth={4} /><line x1={1200} y1={525} x2={1310} y2={525} stroke="#fff" strokeWidth={4} />
      </svg>
      <P size={32} delay={110} color={C.text} style={{ position: 'absolute', left: 130, top: 700, maxWidth: 1600 }}>没有数据库。用大约 60 行 WebSocket 代码替换了托管的实时服务,同一个服务器放在哪里都行 —— 免费套餐也能跑。</P>
    </Bg>
  );
};

// ===== 16 技术栈 =====
export const Built: React.FC<{ dur: number }> = ({ dur }) => {
  const chips = ['Three.js 0.160', 'Vite', '程序生成贴图', '方块区块网格', '环境光遮蔽', 'WebSocket 中转', 'Web Audio 音效', '触屏操作', 'Remotion (本视频!)', 'Claude Code'];
  return (
    <Bg dur={dur}>
      <div style={{ position: 'absolute', left: 120, top: 90 }}><P size={30} color={C.accent} style={{ letterSpacing: 6, fontWeight: 700 }}>怎么做出来的</P><H1 size={70} delay={4}>一整个游戏,靠对话做出来</H1></div>
      <div style={{ position: 'absolute', left: 120, right: 120, top: 290, display: 'flex', flexWrap: 'wrap', gap: 22 }}>
        {chips.map((c, i) => { const s = useIn(18 + i * 8); return <div key={c} style={{ fontFamily: FONT, fontSize: 36, fontWeight: 700, color: '#0a1020', background: i % 3 === 0 ? C.accent : i % 3 === 1 ? C.accent2 : C.ok, padding: '14px 30px', borderRadius: 60, opacity: s, transform: `scale(${0.6 + 0.4 * s})` }}>{c}</div>; })}
      </div>
      <P size={34} delay={120} color={C.text} style={{ position: 'absolute', left: 120, bottom: 120, maxWidth: 1650 }}>所有贴图都由代码生成 —— 没有图片素材;音效和这段配乐也都是代码合成的。<br />中文界面、8 个世界、战斗、联机和手机操作 —— 全部用 Claude Code 做出来。</P>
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
        <H1 size={140}>谢谢大家!</H1>
        <H1 size={80} delay={12} color={C.accent}>火箭太空探险</H1>
        <P size={40} delay={26} color={C.text} style={{ marginTop: 40 }}>现在就玩: <b style={{ color: C.accent2 }}>rockets-spacegame.vercel.app</b></P>
        <P size={34} delay={36} style={{ marginTop: 12 }}>代码: github.com/EricGanDeExpert/rockets-spacegame</P>
        <P size={34} delay={46} style={{ marginTop: 12 }}>有问题?进个房间,一起飞吧。</P>
      </div>
    </Bg>
  );
};
