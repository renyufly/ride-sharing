# Matcher

骑手与订单匹配实验平台，包含模拟匹配、实时 WebSocket 派单、MongoDB 异步订单调度和匹配结果可视化。

## 本地启动

当前保留的开发环境使用 Docker、Kubernetes、kubectl 和 Tilt。

1. 首次启动时，将 `infra/development/k8s/secrets.template.yaml` 复制为同目录的 `secrets.yaml`。已有文件时直接检查配置，不要覆盖。
2. 填写 MongoDB URI、内部完成订单 token 和扩缩容管理 token。MongoDB 需要支持多文档事务的副本集部署。
3. 确认 Kubernetes 已启动且当前 kubectl context 指向本地开发集群，然后在项目根目录执行：

```bash
tilt up
```

| 入口 | 地址 |
| --- | --- |
| Matcher 首页 | <http://localhost:3000> |
| 实时派单 | <http://localhost:3000/matcher?mode=live> |
| 模拟匹配与性能分析 | <http://localhost:3000/matcher?mode=simulation> |
| Matcher API | <http://localhost:8082> |
| Tilt 控制台 | <http://localhost:10350> |

前端单独开发和配置说明见 [web/README.md](web/README.md)，开发部署文件说明见 [infra/README.md](infra/README.md)。当前没有生产部署配置；后续 CNB 流水线和 Compose 部署需要另行添加。

## 功能与调用链

- **模拟匹配**：配置骑手数、订单数、流量模型、空间索引、并发参数与骑手容量，查看吞吐、延迟、公平性、资源使用和地图结果。
- **实时派单**：通过骑手 WebSocket 连接发送邀请，处理接单、拒单、超时与重新分配。
- **异步单订单调度**：MongoDB 保存订单、骑手会话、网关心跳与邀请状态，后台 worker 完成调度和投递。
- **Deferred 重试**：CLI 使用 JSONL 保存及重放未分配订单；Web 使用进程内 Session 重试。
- **实例管理**：在 Kubernetes 环境中，通过管理 token 查询和调整 Matcher 副本数。

模拟匹配的主要流程：

```text
前端 / CLI → Run 编排 → 生成骑手与订单 → 构建空间索引
                                      ↓
Producer → 有界 Batch Channel → 候选搜索 Worker → Coordinator
                                                  ├─ 分配与统计
                                                  └─ Deferred
```

`nearest` 选择最近骑手；`balanced` 搜索 Top-K 候选，并在距离与容量限制内优先选择负载较低的骑手。Balanced 流水线并行搜索候选，由单个 Coordinator 按订单 Sequence 顺序协调最终分配。

## 代码结构

```text
cmd/
├─ matcher/                    CLI 实验入口
└─ matcherapi/                 HTTP、WebSocket 服务及后台任务装配
internal/
├─ domain/                     骑手、订单、匹配与派单领域模型
├─ app/
│  ├─ dispatch/                实时与异步派单逻辑
│  ├─ matching/                匹配流水线与协调器
│  ├─ report/                  距离及负载公平性统计
│  └─ run/                     实验编排与重放
├─ adapter/
│  ├─ deferred/                文件及内存 Deferred 存储
│  ├─ kubernetes/              副本管理
│  ├─ mongostore/              MongoDB 订单与会话存储
│  ├─ realtime/                骑手连接管理
│  ├─ session/                 实验 Session
│  ├─ simulation/              实验数据生成与组装
│  └─ spatial/                 Brute Force、KD-Tree
├─ platform/                   参数配置与资源指标
└─ transport/                  HTTP、WebSocket 协议和 Handler
shared/
├─ db/                         MongoDB 连接
└─ env/                        环境变量读取
web/src/
├─ app/page.tsx                独立 Matcher 首页
├─ app/matcher/                实时派单与模拟匹配工作台
├─ components/matcher/         地图与 HTTP 数据结构
├─ components/ui/card.tsx      通用 Card
└─ lib/utils.ts                样式工具
infra/development/             当前 Tilt 开发配置
docs/archive/                  旧项目及历史设计资料
```

`useMatcherPage.ts` 管理实验和 Retry 状态，`MatcherView.tsx` 展示模拟结果，`LiveDispatchDemo.tsx` 处理实时派单交互。地图仅在客户端加载。

## 验证

在项目根目录执行 Go 检查：

```bash
go test ./...
go build ./cmd/...
```

在 `web/` 下执行前端检查：

```bash
npm ci
npm run lint
npm run build
```

## 文档

[文档索引](docs/README.md) 列出当前使用说明与历史归档。归档中的旧路径、服务名和部署命令仅用于理解历史实现，不作为当前操作指引。

保留原项目许可：[LICENSE](LICENSE)。
