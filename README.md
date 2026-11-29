# 🚀 火箭太空探险 / Rockets

A Minecraft-style 3D voxel game in the browser (desktop + phone): mine, craft, build a rocket, fly the solar system, unlock 8 worlds, and play with friends in real time.

**Play:** https://rockets-spacegame.vercel.app · **Presenting it?** see [`PRESENTING.md`](PRESENTING.md) · **Demo video / slides:** [`presentation/`](presentation)

**Highlights:** sandbox crafting · auto-assembled rockets · first-person launch & landing · solar-system map with autopilot · 8 worlds with unique hazards · swords/armor/creatures · flowing water · real-time co-op/PVP rooms with shared quest progress and item dropping · touch controls · full Chinese UI · zero image/audio assets (everything generated in code).

---

# 🚀 火箭太空探险 (Rockets Spacegame)

类似《我的世界》的 3D 方块太空游戏。从地球出发,挖矿、合成、**亲手造一艘火箭**,飞向月球、火星和金星。
游戏界面全部为中文。

## 运行
需要 [Node.js](https://nodejs.org) 18 以上。
```bash
git clone -b claude/loving-heisenberg-4wcak3 https://github.com/EricGanDeExpert/rockets-spacegame.git
cd rockets-spacegame
npm install
npm run dev      # 浏览器打开终端里显示的地址
```
打包成静态网页: `npm run build` (输出在 `dist/`)。

## 怎么玩
| 按键 | 作用 |
|---|---|
| W A S D / 空格 / Ctrl | 移动 / 跳跃 / 疾跑 |
| 鼠标左键 / 右键 | 挖掘 / 放置、使用 (工作台、熔炉、驾驶舱) |
| 1–9 / 滚轮 | 切换物品 |
| E / Q / H / F5 / M | 背包 / 任务 / **玩法手册** / 视角 / 静音 |

**流程:** 砍树 → 木板 → 工作台 → 镐 → 挖煤、铁、铜 → 熔炉炼铁 → 合成金属板 →
造 **引擎 + 燃料箱 + 氧气罐 + 驾驶舱** → 在发射台上堆成火箭 → 右键驾驶舱打开控制台 → 加燃料 → 发射!

**太空:** W 加速 · S 减速 · A/D 转向 · X 刹车 · **T 自动航行** (需先点右上角地图选目标) · L 降落 · Tab 切换视角 · `[` `]` 时间加速。
- 靠近太阳会过热,**隔热板**能让你飞得更近;温度满了火箭就会烧毁。
- 燃料和氧气有限。燃料耗尽或死亡后,回到**最近一次降落的星球**(检查点)。

**星际路线 (必须按顺序解锁):** 地球 → **月球** → **火星 / 金星 (任选先后)** → 两个都完成 → **木星** → **土星** → **天王星** → **海王星**。
每颗星球藏着一个关键物品 ★ (头顶有高高的信标柱),拿到它才算完成并解锁后面的星球。每颗星球的关卡不同: 陨石坑 / 地下密室 / 岩浆孤岛 / 高塔 / 冰丘 / 冰海孤岛。

**各星球:**
| 星球 | 特点 |
|---|---|
| 地球 | 起点。树木、矿石,发射台 |
| 月球 | 低重力、没有空气 (需要宇航服 + 氧气瓶),陨石坑 |
| 火星 | 红沙漠,地下有冰 (可电解成氧气) |
| 金星 | 酷热 (需要隔热宇航服),岩浆湖,硫磺 |
| 木星 | 重力 2 倍 (需要更多引擎),风暴岩条带,高塔 |
| 土星 | 金沙与环冰,埋在冰丘里的关键物品 |
| 天王星 | 严寒 (防寒宇航服 = 宇航服 + 硫磺 + 金属板 + 煤),青冰高塔 |
| 海王星 | 严寒,冰冷深海会冻伤人,要搭桥去孤岛 |

**角色:** 主菜单 → "自定义角色":颜色、发型、眼镜、帽子,或上传标准 Minecraft 64×64 皮肤 PNG。

## 画面与音效 (2026 升级)
- **渲染**: HDR 泛光 + ACES 色调映射 + MSAA + 调色/暗角/景深式速度模糊; 方块有平滑环境光遮蔽 (AO)、洞穴天光衰减、太阳投影; 水面起伏、岩浆自发光。画质在暂停菜单里可调 (高/中/低),帧率太低会自动降档。
- **天空**: 着色器天穹 (渐变、太阳、流动的云、星空与银河), 每颗星球有自己的配色。
- **火箭**: 放在发射台上的火箭用圆润的曲面模型显示 (流线型整流罩、圆柱箱体、喷口、后掠尾翼),金属质感反射环境光; 方块仍用于挖掘与搭建。
- **发射**: 倒计时、蒸汽、点火闪光、地面冲击云、遥测面板、伴飞镜头、速度模糊、云层掠过、渐入太空。降落有反推火焰与着地扬尘。
- **太空**: 程序生成的行星贴图 (大陆/云/陨石坑/气态条带/大红斑, 在 Web Worker 里生成), 大气辉光、土星环阴影、等离子太阳、小行星带、尾焰轨迹。
- **音效**: 全部程序合成 (无音频文件): 按材质区分的挖掘/脚步声、多层火箭引擎、每颗星球的环境声、随场景变化的自动氛围音乐 (M 静音, 暂停菜单可关音乐)。

## 联机 (和朋友一起)
主菜单 → 🌐 联机游戏 → 输入昵称和房间号。合作 / 对战两种模式,共享建造、聊天、队伍进度。
- 在线联机: 浏览器 → WebSocket → `server/relay.mjs` (中转站,只转发消息、不存数据;同时托管游戏网页)。部署到中国可访问的服务器见 `DEPLOY-CN.md`。
- “本机测试”模式用浏览器的 BroadcastChannel,同一个浏览器开多个窗口就能试。

## 代码结构 (方便协作)
- `src/fx.js` — 后期处理、GPU 粒子、引擎火焰着色器
- `src/sky.js` — 天空着色器
- `src/audio.js` — 程序化音效与音乐
- `src/planetgen.js` / `src/planetworker.js` — 行星贴图生成
- `src/zh.js` — 所有中文文字
- `src/blocks.js` — 方块定义与像素纹理
- `src/items.js` / `src/recipes.js` — 物品、合成与熔炉配方
- `src/world.js` / `src/planets.js` — 地形生成、各星球参数
- `src/player.js` — 玩家物理与射线
- `src/ui.js` — 背包、工作台、熔炉界面
- `src/rocket.js` / `src/flight.js` / `src/space.js` — 火箭检测、升空/降落、太空飞行与地图
- `src/quests.js` — 每个星球的任务
- `src/progression.js` — 星际路线与解锁规则、关键物品
- `src/skin.js` / `src/creator.js` — 角色外观
- `src/net.js` / `src/netconfig.js` — 联机 (房间、同步、聊天、对战)
- `src/mobs.js` — 牛和各星球的怪物
- `src/fx.js` — 手持物品、方块碎屑、云
- `src/main.js` — 主循环、生命值、存档

## 协作方式
请在自己的分支上开发,再发起 Pull Request。想加新星球?在 `planets.js`、`world.js` (地形生成)、`space.js` (轨道) 各加一项即可。

调试: 网址后加 `?creative` 获得材料和工具 (F 键飞行),加 `?god` 不会受伤。
