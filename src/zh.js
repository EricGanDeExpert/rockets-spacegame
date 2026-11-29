// 所有游戏文字(中文)
export const T = {
  title: '火箭太空探险',
  subtitle: '从地球出发,探索太阳系',
  start: '开始游戏',
  cont: '继续游戏',
  quick: '⚡ 直接试飞火箭',
  demo: '🎬 观看火箭飞行演示 (自动)',
  loading: '正在生成世界…',
  resume: '游戏暂停',
  controls: [
    'W A S D — 移动',
    '空格 — 跳跃',
    'Ctrl — 疾跑',
    '鼠标左键 — 挖掘',
    '鼠标右键 — 放置 / 使用',
    '1–9 或 滚轮 — 切换物品',
    'E — 背包',
    'Q — 任务列表',
    'L — 看着火箭,打开控制台',
    '右键点击工作台 / 熔炉 / 驾驶舱 — 使用',
    'F5 — 切换第一 / 第三人称视角 (走路、火箭里、太空里都可以)',
    'H — 玩法手册 (随时可按)',
    'M — 静音',
    'Esc — 暂停菜单 (保存 / 回主菜单 / 新建世界)',
  ],
  planets: { earth: '地球', moon: '月球', mars: '火星', venus: '金星', jupiter: '木星', saturn: '土星', uranus: '天王星', neptune: '海王星' },
  hint: {
    start: '先收集木头,做一个工作台,再造你的火箭!(按 Q 查看任务)',
    cont: '欢迎回来!',
    quick: '火箭已经造好、加满燃料了!看着火箭按 L 打开控制台,点“发射!”。(想去别处:控制台里选目的地,太空中按 T 自动航行)。这是试玩模式:所有星球都已解锁、不存档;正式玩法要一颗一颗解锁。',
  },
};

export const T_TOUCH_NOTE = '';
T.controlsTouch = [
  '左边拖动 — 走路 (推到底会跑)',
  '右边拖动 — 转视角',
  '⛏ 按住 — 挖 / 攻击 · ✋ — 放置 / 使用 · ⤒ — 跳',
  '点下面的物品栏格子换东西 · 🎒 背包 · 📋 任务 · ❓ 手册',
  '👁 切换第一 / 第三人称视角 · ☰ 暂停菜单',
  '建议把手机横过来玩',
];
export const UI = {
  inventory: '背包', crafting: '合成', table: '工作台', furnace: '熔炉', fuel: '燃料', input: '原料', output: '产物',
  durability: '耐久', needTool: '需要更好的工具', character: '自定义角色', back: '返回', save: '保存',
};

export const R = {
  console: '火箭控制台', engines: '引擎', tanks: '燃料箱', oxy: '氧气罐', shields: '隔热板', mass: '总质量', twr: '推重比',
  fuel: '燃料', load: '加注燃料', loadAll: '加满', launch: '发射!', close: '关闭', dest: '目的地',
  chk: {
    cockpit: '有驾驶舱', engine: '引擎在发射台上', thrust: '推力足够 (每台引擎推动 6 个方块)', tank: '至少 1 个燃料箱', oxy: '至少 1 个氧气罐',
    fuel: '燃料足够起飞',
  },
  notRocket: '这不是完整的火箭 —— 先在发射台上用零件搭一艘!',
  countdown: ['3', '2', '1', '点火!'],
  needFuelItems: '背包里没有火箭燃料 (煤炭放进熔炉可以炼成)',
};
export const S = {
  speed: '速度', fuel: '燃料', oxygen: '氧气', heat: '舱温', target: '目标', dist: '距离', eta: '预计', none: '未选择',
  autopilot: '自动航行中', manual: '手动驾驶', burn: '温度过高,请远离太阳', land: '按 L 降落到', tooFast: '速度太快,先减速 (X 刹车)',
  noFuel: '燃料不足', noFuelLand: '燃料不足,无法降落', arrived: '已到达', locked: '尚未开放',
  keys: 'W 加速  S 减速  A/D 转向  X 刹车  T 自动航行  L 降落  Tab 视角  [ ] 时间加速',
  dead: { sun: '火箭被太阳烧毁了…', oxy: '氧气耗尽…', fuel: '燃料耗尽,漂流在太空中…', crash: '着陆失败…', hurt: '你死了…' },
  respawn: '回到检查点', checkpoint: '检查点',
  checkpointSaved: '检查点已保存',
};

export const V = {
  health: '生命', oxygen: '氧气', suit: '宇航服', needSuit: '没有宇航服,无法呼吸!', needHeat: '金星酷热,需要隔热宇航服!',
  needCold: '这里冰冷刺骨,需要防寒宇航服!', deadCold: '你被冻僵了…', sea: '冰冷深海!',
  lowO2: '氧气不足!', lava: '岩浆!', drown: '快上岸换气!', canister: '自动更换了一个氧气瓶', fall: '摔伤了',
  deadSuffocate: '你窒息了…', deadHeat: '你被高温烤焦了…', deadLava: '你掉进了岩浆…', deadFall: '你摔死了…', deadDrown: '你淹死了…', dead: '你死了…',
};
export const Q = { title: '任务', done: '完成' };
