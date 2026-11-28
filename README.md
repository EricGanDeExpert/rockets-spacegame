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

**各星球:**
| 星球 | 特点 |
|---|---|
| 地球 | 起点。树木、矿石,发射台 |
| 月球 | 低重力、没有空气 (需要宇航服 + 氧气瓶),陨石坑 |
| 火星 | 红沙漠,地下有冰 (可电解成氧气) |
| 金星 | 酷热 (需要隔热宇航服),岩浆湖,硫磺 |

**角色:** 主菜单 → "自定义角色":颜色、发型、眼镜、帽子,或上传标准 Minecraft 64×64 皮肤 PNG。

## 代码结构 (方便协作)
- `src/zh.js` — 所有中文文字
- `src/blocks.js` — 方块定义与像素纹理
- `src/items.js` / `src/recipes.js` — 物品、合成与熔炉配方
- `src/world.js` / `src/planets.js` — 地形生成、各星球参数
- `src/player.js` — 玩家物理与射线
- `src/ui.js` — 背包、工作台、熔炉界面
- `src/rocket.js` / `src/flight.js` / `src/space.js` — 火箭检测、升空/降落、太空飞行与地图
- `src/quests.js` — 每个星球的任务
- `src/skin.js` / `src/creator.js` — 角色外观
- `src/main.js` — 主循环、生命值、存档

## 协作方式
请在自己的分支上开发,再发起 Pull Request。想加新星球?在 `planets.js`、`world.js` (地形生成)、`space.js` (轨道) 各加一项即可。

调试: 网址后加 `?creative` 获得材料和工具 (F 键飞行),加 `?god` 不会受伤。
