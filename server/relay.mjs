// 联机中转服务器: 同一个房间号的玩家互相转发消息 (不存任何数据)。
// 同时把打包好的游戏 (dist/) 一起提供,所以只要把这一个程序放在一台能在中国访问的服务器上,
// 朋友打开 http(s)://你的服务器 就能玩,也能联机。
//   运行: npm run build && npm run relay          (默认端口 8080, 用 PORT 修改)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const PORT = +process.env.PORT || 8080;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/health') { res.end('ok'); return; }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, path.normalize(p));
  if (!f.startsWith(root)) { res.statusCode = 403; res.end(); return; }
  fs.readFile(f, (err, buf) => {
    if (err) { res.statusCode = 404; res.end('not found'); return; }
    res.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream');
    res.setHeader('Cache-Control', p.includes('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache');
    res.end(buf);
  });
});

const rooms = new Map();                       // 房间号 -> Set<ws>
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4 * 1024 * 1024, perMessageDeflate: false });
wss.on('connection', (ws, req) => {
  const room = (new URL(req.url, 'http://x').searchParams.get('room') || '').toUpperCase().slice(0, 40);
  if (!room) { ws.close(1008, 'no room'); return; }
  let set = rooms.get(room); if (!set) rooms.set(room, set = new Set());
  if (set.size >= 32) { ws.close(1013, 'room full'); return; }
  set.add(ws); ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (data, isBinary) => {
    if (isBinary) return;
    for (const o of set) if (o !== ws && o.readyState === 1 && o.bufferedAmount < 8e6) o.send(data.toString());
  });
  ws.on('close', () => { set.delete(ws); if (!set.size) rooms.delete(room); });
  ws.on('error', () => {});
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25000);
server.listen(PORT, () => console.log(`rockets relay + game on :${PORT}  (dist: ${root})`));
