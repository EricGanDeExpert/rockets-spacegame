// 每个星球的任务 (自动检测完成)。stats 由主程序统计
export const QUESTS = {
  earth: [
    { text: '收集 5 块原木', done: (s) => (s.mined.log || 0) >= 5 },
    { text: '制作工作台 (4 块木板)', done: (s) => (s.crafted.table || 0) >= 1 },
    { text: '制作石镐 (圆石 + 木棍)', done: (s) => (s.crafted.stone_pickaxe || 0) >= 1 },
    { text: '挖到铁矿和铜矿', done: (s) => (s.mined.iron_ore || 0) >= 3 && (s.mined.copper_ore || 0) >= 2 },
    { text: '用熔炉炼出 6 个铁锭', done: (s) => (s.smelted.iron_ingot || 0) >= 6 },
    { text: '制作火箭引擎和燃料箱', done: (s) => (s.crafted.engine || 0) >= 1 && (s.crafted.fuel_tank || 0) >= 1 },
    { text: '炼制火箭燃料', done: (s) => (s.smelted.rocket_fuel || 0) >= 2 },
    { text: '在发射台搭好火箭并发射', done: (s) => s.launched >= 1 },
  ],
  moon: [
    { text: '登陆月球 (低重力,没有空气!)', done: (s) => !!s.visited.moon },
    { text: '穿上宇航服并带够氧气瓶', done: (s) => (s.crafted.spacesuit || 0) >= 1 },
    { text: '找到冰 (陨石坑底部的浅蓝色方块) 并挖 3 块', done: (s) => (s.mined.ice || 0) >= 3 },
    { text: '用冰电解出氧气瓶', done: (s) => (s.crafted.canister || 0) >= 1 },
    { text: '收集 8 块月岩', done: (s) => (s.mined.moon_rock || 0) >= 8 },
  ],
  mars: [
    { text: '登陆火星', done: (s) => !!s.visited.mars },
    { text: '在冰层下挖到 6 块冰', done: (s) => (s.mined.ice || 0) >= 6 },
    { text: '找到煤矿并炼出火箭燃料', done: (s) => (s.smelted.rocket_fuel || 0) >= 4 },
    { text: '用冰制作 2 个氧气瓶', done: (s) => (s.crafted.canister || 0) >= 2 },
    { text: '给火箭加满燃料后离开火星', done: (s) => s.launchedFrom.mars },
  ],
  venus: [
    { text: '登陆金星 (酷热、岩浆湖!)', done: (s) => !!s.visited.venus },
    { text: '制作隔热宇航服 (陶瓷片 + 宇航服)', done: (s) => (s.crafted.heatsuit || 0) >= 1 },
    { text: '收集 6 块硫磺', done: (s) => (s.mined.sulfur || 0) >= 6 },
    { text: '用方块搭桥,穿过岩浆湖', done: (s) => (s.placedLava || 0) >= 1 },
    { text: '挖到 4 块玄武岩 (需要铁镐)', done: (s) => (s.mined.basalt || 0) >= 4 },
  ],
};
