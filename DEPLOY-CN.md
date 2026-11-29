# 部署到中国能访问的服务器 (游戏 + 联机,一个程序搞定)

`server/relay.mjs` 同时做两件事: ① 把打包好的游戏网页发给浏览器 ② 当联机中转站 (WebSocket)。
所以只要它跑在**一台中国能访问的服务器**上,朋友打开 `http://服务器地址:8080` 就能玩、能联机,不再依赖 Vercel / Supabase。

## 方案 A: 一台香港 / 新加坡 / 东京的小服务器 (最稳, 约 ¥25–50 / 月)
任何云都行 (阿里云国际站、腾讯云轻量 香港、Vultr、DigitalOcean 新加坡…)。1 核 1G 足够 10 人以内。
```bash
git clone https://github.com/EricGanDeExpert/rockets-spacegame && cd rockets-spacegame
git checkout claude/loving-heisenberg-4wcak3
npm ci && npm run build
PORT=80 npm start            # 或用 pm2:  npx pm2 start server/relay.mjs --name rockets
```
防火墙放行 80 (或你选的端口)。朋友访问 `http://服务器IP`。
想要 https/域名: 在前面放 Caddy (`caddy reverse-proxy --from 你的域名 --to localhost:8080`, 会自动申请证书, WebSocket 自动支持)。
注意: 香港/海外服务器不需要备案; 放在中国大陆服务器则域名需要 ICP 备案。

## 方案 B: Docker
```bash
docker build -t rockets . && docker run -d -p 80:8080 --restart always rockets
```

## 方案 C: 平台托管 (Fly.io / Render / Railway)
把仓库连上去, 启动命令 `npm start`, 构建命令 `npm ci && npm run build`。
选亚洲区域 (Fly: `hkg` 香港 / `nrt` 东京 / `sin` 新加坡)。这类 `*.fly.dev` 域名在中国有时不稳定, 不如方案 A。

## 游戏网页和中转分开放?
构建时设置中转地址即可: `VITE_RELAY_URL=https://你的中转服务器 npm run build`;
或者玩家在 联机 → 高级 里手填地址。

## 自检
- `http://服务器/health` 返回 `ok`
- 两个浏览器进同一个房间号, 能互相看到
