// 创造模式: 一键盖一座小木屋 (门、窗、屋顶、床、箱子、熔炉、工作台、书架、花园...)
// 本地坐标: x 向东, z 向南, 大门在 z=0 那一面 (朝北); rot 把整座房子转到面朝玩家
import { B } from './blocks.js';

export function buildHouse(world, cx, cz, rot, game) {
  const y0 = world.surfaceY(cx, cz) + 1;                       // 地面 (人站的高度)
  const T = (lx, lz) => {                                      // 本地 → 世界 (绕房子中心 (4,3) 旋转)
    const dx = lx - 4, dz = lz - 3;
    const [rx, rz] = [[dx, dz], [-dz, dx], [-dx, -dz], [dz, -dx]][rot & 3];
    return [cx + rx, cz + rz];
  };
  const rotMeta = (m) => (m & ~3) | (((m & 3) + rot) & 3);      // 朝向跟着旋转
  const put = (lx, ly, lz, key, meta = 0) => { const [x, z] = T(lx, lz); world.set(x, y0 + ly, z, B[key] | (rotMeta(meta) << 8)); };
  const plain = (lx, ly, lz, key) => { const [x, z] = T(lx, lz); world.set(x, y0 + ly, z, B[key]); };
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

  // 1. 整理地基: 清空上方、填平下方、铺草地
  for (let lx = -4; lx <= 12; lx++) for (let lz = -7; lz <= 10; lz++) {
    for (let ly = 0; ly <= 11; ly++) plain(lx, ly, lz, 'air');
    for (let ly = -9; ly <= -2; ly++) { const [x, z] = T(lx, lz); const id = world.get(x, y0 + ly, z); if (id === B.air || id === B.leaves || id === B.water || id === B.log) world.set(x, y0 + ly, z, ly === -2 ? B.dirt : B.stone); }
    plain(lx, -1, lz, 'grass');
  }
  // 2. 地板 + 小路
  for (let lx = 0; lx <= 8; lx++) for (let lz = 0; lz <= 6; lz++) plain(lx, -1, lz, 'spruce_planks');
  for (let lz = -6; lz <= -1; lz++) { plain(4, -1, lz, 'gravel'); plain(3, -1, lz, 'cobble'); plain(5, -1, lz, 'cobble'); }
  plain(4, -1, -1, 'stone_brick');
  // 3. 墙 (底下一圈圆石, 上面橡木板), 四角原木
  for (let lx = 0; lx <= 8; lx++) for (let lz = 0; lz <= 6; lz++) {
    if (lx !== 0 && lx !== 8 && lz !== 0 && lz !== 6) continue;
    const corner = (lx === 0 || lx === 8) && (lz === 0 || lz === 6);
    for (let ly = 0; ly <= 3; ly++) plain(lx, ly, lz, corner ? 'log' : ly === 0 ? 'cobble' : 'planks');
  }
  // 4. 窗户 (玻璃板) 和大门
  for (const [lx, lz] of [[2, 0], [6, 0], [2, 6], [4, 6], [6, 6], [0, 2], [0, 4], [8, 2], [8, 4]]) { put(lx, 1, lz, 'glass_pane'); put(lx, 2, lz, 'glass_pane'); }
  put(4, 0, 0, 'oak_door', 0); put(4, 1, 0, 'oak_door', 8);
  // 5. 屋顶: 红砖楼梯 (北坡朝南升高, 南坡朝北升高), 屋脊用红砖块
  for (let lx = -1; lx <= 9; lx++) {
    const rows = [[-1, 3, 2], [0, 4, 2], [1, 5, 2], [2, 6, 2], [7, 3, 0], [6, 4, 0], [5, 5, 0], [4, 6, 0]];
    for (const [lz, ly, f] of rows) put(lx, ly, lz, 'brick_stairs', f);
    plain(lx, 6, 3, 'bricks');
  }
  // 山墙 (屋顶两头的三角形)
  for (const lx of [0, 8]) for (const [lz, top] of [[1, 4], [2, 5], [3, 5], [4, 5], [5, 4]]) for (let ly = 4; ly <= top; ly++) plain(lx, ly, lz, ly === 5 && lz === 3 ? 'glowstone' : 'planks');
  // 6. 室内: 红地毯、床、书架、箱子、熔炉、工作台、吊灯
  for (let lx = 3; lx <= 5; lx++) for (let lz = 2; lz <= 4; lz++) plain(lx, 0, lz, lx === 4 && lz === 3 ? 'carpet_white' : 'carpet_red');
  put(1, 0, 5, 'bed'); put(2, 0, 5, 'bed');
  for (const lx of [4, 5, 6]) { plain(lx, 0, 5, 'bookshelf'); plain(lx, 1, 5, 'bookshelf'); }
  put(4, 2, 5, 'torch'); put(6, 2, 5, 'torch');
  plain(7, 0, 1, 'furnace'); plain(7, 0, 2, 'table'); put(7, 0, 3, 'chest'); put(7, 0, 4, 'chest'); put(7, 1, 3, 'torch');
  put(1, 0, 1, 'oak_trapdoor', 0); plain(1, 0, 2, 'pumpkin');
  for (const lx of [2, 6]) { put(lx, 5, 3, 'oak_fence'); plain(lx, 4, 3, 'sea_lantern'); }
  // 7. 门口两盏灯 + 花园
  for (const lx of [2, 6]) { put(lx, 0, -1, 'oak_fence'); put(lx, 1, -1, 'oak_fence'); put(lx, 2, -1, 'torch'); }
  for (let lx = -3; lx <= 11; lx++) for (let lz = -6; lz <= -2; lz++) {
    if (lx >= 3 && lx <= 5) continue;
    const h = hash(lx, lz);
    if (h < 0.18) put(lx, 0, lz, 'poppy'); else if (h < 0.34) put(lx, 0, lz, 'dandelion'); else if (h < 0.55) put(lx, 0, lz, 'tall_grass');
  }
  for (let lx = -3; lx <= 11; lx++) { if (lx >= 3 && lx <= 5) continue; put(lx, 0, -7, 'oak_fence'); }
  for (let lz = -7; lz <= -1; lz++) { put(-3, 0, lz, 'oak_fence'); put(11, 0, lz, 'oak_fence'); }
  // 8. 窗台花盆 (小花箱) 和后院
  for (const lx of [2, 6]) { put(lx, 0, -1, 'oak_fence'); }
  for (const lx of [1, 7]) put(lx, 0, 8, 'tall_grass');
  if (game) game.lastHouse = { cx, cz, y0, rot };
  if (game && game.player) { const [px, pz] = T(4, -3); game.player.pos.set(px + 0.5, y0 + 0.01, pz + 0.5); game.player.vel.set(0, 0, 0); }
}
