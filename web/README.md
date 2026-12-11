# Matcher 前端

独立的 Matcher 首页和工作台，使用 Next.js、React、Tailwind CSS 与 Leaflet。

## 启动

在 `web/` 下执行：

```bash
npm ci
npm run dev
```

- `/`：Matcher 首页。
- `/matcher?mode=live`：实时派单。
- `/matcher?mode=simulation`：模拟匹配与性能分析。
- `/matcher`：默认进入实时派单。

独立启动前端时，使用 `MATCHER_API_URL=http://localhost:8082` 指向本地后端。Tilt 环境默认使用 `http://matcher-api:8082`。HTTP 请求通过 `/matcher-api/*` 转发。

实时派单还需要可连接的 Matcher WebSocket；目前默认地址为页面主机的 `8082` 端口，可通过构建前设置 `NEXT_PUBLIC_MATCHER_WS_URL` 覆盖。单订单异步派单需要后端启用 MongoDB 调度模式；页面内的副本管理功能需要 Kubernetes 和后端管理 token。

## 验证与生产构建

```bash
npm run lint
npm run build
npm start
```

首页本身不依赖后端或在线字体服务。匹配实验和实时派单需要后端运行，地图瓦片需要网络访问。
