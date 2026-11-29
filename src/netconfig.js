// 在线联机: 浏览器通过 WebSocket 连到"中转服务器" (server/relay.mjs)。
// 默认连"打开游戏的这个网址"本身 (把游戏和中转放在同一台服务器上最省事);
// 也可以在构建时设置 VITE_RELAY_URL,或在联机面板 "高级" 里手填。
export const RELAY_URL = () => (import.meta.env && import.meta.env.VITE_RELAY_URL) || location.origin;
