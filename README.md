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

## 本地使用 Docker 和 Kubernetes 启动及分布式实例

以下步骤面向本地开发集群，示例使用 `default` 命名空间。命令以 Windows PowerShell 7 为主；Docker Desktop 可作为 Docker 引擎和本地 Kubernetes 集群。Go 版本以 `go.mod` 为准，当前至少为 1.25；Tilt 会在宿主机编译 Go，因此本机也需要安装 Go。前端由 Dockerfile 在 Node 20 容器内构建。

### 1. 确认 Docker、Kubernetes 与资源配置

在 Docker Desktop 中启动 Docker 引擎并启用 Kubernetes，等待集群就绪，然后检查：

```powershell
docker info
kubectl config get-contexts
kubectl config current-context
kubectl get nodes -o wide
go version
tilt version
```

确认当前 context 是准备使用的本地集群，节点状态为 `Ready`。如果使用 Docker Desktop，可以执行 `kubectl config use-context docker-desktop`；其他本地集群使用各自的 context 名称。

当前 API 清单默认启动 **2 个副本，每个副本请求 2 CPU / 4 GiB 内存**；前端另需资源，滚动更新也可能临时增加 Pod。首次完整体验模拟 Retry 或多笔订单流时，先在 `infra/development/k8s/matcher-api-deployment.yaml` 中把 `spec.replicas` 改为 `1`；测试分布式单笔订单时再改回 `2`。资源不足时还需要按实验规模调整 `requests` 和 `limits`。当前 Tilt 编译目标固定为 `linux/amd64`，此说明以 x86_64 本地节点为前提。

### 2. 准备可共享的 MongoDB 与密钥

所有 Matcher Pod 必须连接同一个 MongoDB 数据库。邀请、接单和完成订单涉及多文档事务，不能使用普通 standalone MongoDB；需要副本集或支持事务的托管数据库。MongoDB 副本集初始化方式见 [官方说明](https://www.mongodb.com/docs/manual/tutorial/convert-standalone-to-replica-set/)。

如果已有可供 Pod 访问的副本集，直接填写其 URI。注意：Pod 中的 `localhost` 指向该 Pod 自身，不能用 `mongodb://localhost:27017` 连接宿主机数据库；副本集公布的成员地址也必须能从 Pod 内访问。

如果还没有数据库，可在**专用本地开发集群**创建一个临时单成员副本集。以下名称需尚未被占用；示例没有配置鉴权或持久化卷，删除或重建数据库 Pod 会丢失数据，仅用于本地体验：

```powershell
kubectl -n default run matcher-mongo --image=mongo:8 --port=27017 --command -- mongod --replSet rs0 --bind_ip_all
kubectl -n default expose pod matcher-mongo --name=matcher-mongo --port=27017 --target-port=27017
kubectl -n default wait --for=condition=Ready pod/matcher-mongo --timeout=120s
kubectl -n default exec matcher-mongo -- mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"matcher-mongo:27017"}]})'
kubectl -n default exec matcher-mongo -- mongosh --quiet --eval 'db.hello().isWritablePrimary'
```

最后一条应返回 `true`；选主尚未完成时稍后重试。若初始化命令执行时数据库仍在启动，等待后重试；`rs.initiate()` 只需成功执行一次。此示例对应 URI：

```text
mongodb://matcher-mongo:27017/ride-sharing?replicaSet=rs0
```

在项目根目录创建本地密钥文件，已有文件时保留：

```powershell
if (-not (Test-Path infra/development/k8s/secrets.yaml)) {
    Copy-Item infra/development/k8s/secrets.template.yaml infra/development/k8s/secrets.yaml
}
```

编辑 `secrets.yaml`，替换三个占位符：

| Secret / 字段 | 填写内容 |
| --- | --- |
| `mongodb` / `uri` | 共享 MongoDB 副本集 URI |
| `matcher-internal` / `token` | 自定义随机 token，供内部完成订单接口使用 |
| `matcher-scaling` / `token` | 另一个随机 token，供页面副本管理功能使用 |

后两个 token 应分别设置，并在所有 Matcher 副本间保持一致。真实 `secrets.yaml` 已被 Git 和 Docker 构建上下文排除。

### 3. 用 Tilt 构建 Docker 镜像并启动前后端

在项目根目录执行并保持终端运行：

```powershell
tilt up --namespace default
```

Tilt 自动完成以下过程：

1. 在本机交叉编译 `cmd/matcherapi`，生成 `build/matcher-api`；Windows 使用仓库中的 `.bat` 脚本。
2. 使用 `infra/development/docker/` 中的 Dockerfile 构建 API 和 Web 镜像；Web 镜像执行 `npm ci`、`npm run build`，启动时运行 `npm start`。
3. 把构建的镜像交给开发集群，并应用 Secret、Deployment、Service 和 Matcher 扩缩容 RBAC。
4. 将前端和 API 分别转发到本地 `3000`、`8082` 端口。[Tilt 端口转发说明](https://docs.tilt.dev/accessing_resource_endpoints.html)

```text
浏览器 localhost:3000 → Web Pod
                         └─ /matcher-api/* → matcher-api Service:8082 → Matcher Pod
浏览器 localhost:8082 ── WebSocket 端口转发 ────────────────────────────→ Matcher Pod
                                                                       ↓
                                                                  共享 MongoDB
```

浏览器使用上方入口表中的 `http://localhost:3000` 地址。当前 WebSocket Origin 校验允许本地 `localhost:3000` 和 `localhost:13000`；不要直接改用局域网 IP、`127.0.0.1` 或其他端口体验实时派单，否则需要先调整后端 Origin 配置。

另开终端检查启动状态：

```powershell
kubectl -n default get deployments,pods,services
kubectl -n default rollout status deployment/matcher-api --timeout=180s
kubectl -n default rollout status deployment/web --timeout=180s
kubectl -n default logs -l app=matcher-api --all-containers=true --prefix=true --tail=80
```

API 日志应包含 MongoDB 连接成功、`starting async dispatch` 和 HTTP 监听信息。若 Pod 一直 `Pending`，用 `kubectl -n default describe pod <Pod名称>` 检查资源是否不足；若 `CrashLoopBackOff`，检查日志中的 MongoDB URI、事务支持和 token 配置。

页面体验步骤：

1. 打开首页，进入“实时派单”。页面默认的“多笔订单流”和分布式调度使用不同路径，测试分布式时先切换到 **“单笔异步订单”**。
2. 在地图上放置骑手并连接，确认骑手上线；选择订单位置并提交单笔订单。
3. 对邀请执行接单或拒单，查看订单调度记录、状态和事件中的 Pod 名称。
4. 模拟匹配与 Deferred Retry 可通过首页的另一个入口体验；多副本下有状态请求的限制见下文。

`Ctrl+C` 退出 Tilt 会停止端口转发，但集群资源继续运行；需要移除 Tilt 管理的本地应用资源时执行 `tilt down --namespace default`。可选步骤创建的临时 MongoDB 不在 Tilt 管理范围内。[Tilt 退出行为说明](https://docs.tilt.dev/cli/tilt_up.html)

### 4. 启动多个 Matcher 实例

默认清单已有两个 Matcher Pod。可以通过命令调整副本数：

```powershell
kubectl -n default scale deployment/matcher-api --replicas=2
kubectl -n default rollout status deployment/matcher-api --timeout=180s
kubectl -n default get pods -l app=matcher-api -o wide
```

也可以在实时派单页面的“Matcher 调度实例”区域输入 `matcher-scaling` Secret 中的 token，查询并调整实例数；当前管理接口允许 `1–4` 个副本。它通过 ServiceAccount 和限定到 `matcher-api` Deployment 的 RBAC 更新 Kubernetes scale 子资源。`kubectl scale` 的权限和数量不受该 HTTP 接口的上限校验控制。

希望下次从清单启动时也保持目标数量，应同步修改 `matcher-api-deployment.yaml` 的 `spec.replicas`；运行时扩缩容不会回写本地文件，后续重新应用清单可能恢复其中的数量。

每个 Pod 都运行 HTTP、WebSocket 网关、调度 worker 和投递 worker。单笔异步订单的跨实例协作过程为：

```text
Pod A 接收单笔订单 → MongoDB 保存订单
                           ↓
任意 Pod 的调度 worker 原子领取任务（claimToken + 租约）
                           ↓
查询共享在线骑手 → 事务创建邀请与容量预占
                           ↓
持有目标骑手连接的 Pod 按 gatewayId 领取投递任务
                           ↓
WebSocket 发出邀请 → 骑手回复 → MongoDB 事务提交接单或释放预占
```

接收请求、调度计算和 WebSocket 投递可以发生在不同 Pod，同一笔订单不保证一定跨 Pod。代码通过每进程唯一的 `gatewayId`、每次连接的 `sessionId`、网关心跳和任务租约区分所有者并检查状态；扩容增加的是竞争领取任务的 worker 和连接网关，不会把同一个内存匹配实验自动拆成跨 Pod 计算。

| 配置 | 当前清单值 | 作用 |
| --- | --- | --- |
| `MATCHER_ASYNC_ORDERS` | `1` | 启用 MongoDB 异步订单接口及后台任务 |
| `MONGODB_URI` | 来自共享 Secret | 各 Pod 读写相同数据库 |
| `POD_NAME` / `POD_NAMESPACE` | Kubernetes 自动注入 | 标记处理实例和定位扩缩容对象 |
| `MATCHER_SCHEDULER_WORKERS` | `3` / Pod | 每个 Pod 的调度 worker 数 |
| `MATCHER_DELIVERY_WORKERS` | `1` / Pod | 每个 Pod 的邀请投递 worker 数 |
| `MATCHER_MAX_REPLICAS` | `4` | 管理 HTTP 接口允许的最大副本数 |

在单节点本地集群运行多个 Pod，可以体验多进程之间的共享调度；它不会形成多台服务器的高可用集群，也不会保证处理能力随 Pod 数线性增长。

### 5. 验证跨实例状态与投递

先查看 `kubectl -n default get pods -l app=matcher-api` 输出，取两个运行中的 Matcher Pod 名称。分别在两个独立终端执行，把 `POD_A`、`POD_B` 替换为实际名称：

```powershell
kubectl -n default port-forward pod/POD_A 18082:8082
```

```powershell
kubectl -n default port-forward pod/POD_B 28082:8082
```

第三个 PowerShell 终端向 A 提交订单，再从 B 查询：

```powershell
$orderId = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$body = @{
    orderId = $orderId
    pickup = @{ latitude = 37.7749; longitude = -122.4194 }
    topK = 1
    maxExtraDistanceMeters = 2000
} | ConvertTo-Json -Depth 3

Invoke-RestMethod -Uri http://localhost:18082/matcher/v2/live/orders -Method Post -ContentType 'application/json' -Body $body
Invoke-RestMethod -Uri "http://localhost:28082/matcher/v2/live/orders/$orderId" | ConvertTo-Json -Depth 8
```

提交返回 `queued` 或其他已存在状态，查询返回相同 `orderId`、`receivedPod` 和 `trace`，即可确认跨 Pod 读写同一订单。没有在线骑手时订单可能暂时处于匹配中，不代表共享存储失效；在订单调度时限内，连接位于订单附近的骑手并接单后再查询。每次新实验使用新的订单 ID。

`trace` 中的 `claimed`、`offer_created`、`offer_sent` 和回复事件记录各步骤的 Pod。若 `offer_created` 和 `offer_sent` 的 Pod 不同，说明此次邀请跨实例投递；相同也属于正常结果。A 提交、B 查询本身只验证共享订单状态，不能单独证明骑手长连接分布在不同 Pod。

Tilt 和 `kubectl port-forward` 为一次转发选择一个 Pod，即使指定 Service 或 Deployment，也不会对每个浏览器请求重新负载均衡。需要验证多个网关的骑手连接时，应把 WebSocket 客户端分别连接到不同 Pod 的独立转发端口；当前页面默认连接的 `8082` 转发仅覆盖其中一个 Pod。参见 [Kubernetes 端口转发说明](https://kubernetes.io/docs/tasks/access-application-cluster/port-forward-access-application-cluster/)。

### 6. 当前分布式支持边界

| 功能 | 当前状态 |
| --- | --- |
| 单笔异步订单 `/matcher/v2/live/orders` 与 `/matcher/v2/ws/rider` | 通过共享 MongoDB 协调订单、骑手会话和投递，可跨 Pod 协作 |
| 模拟匹配 `/matcher/run` | 每次实验在接收请求的进程内计算，不会自动分拆到其他 Pod |
| Deferred `/matcher/retry` | Session 保存在进程内，必须回到原 Pod；重启会丢失 Session |
| 多笔订单流 `/matcher/live/demo` 与 `/matcher/ws/rider` | 连接和账本保存在进程内，请求必须与骑手连接到同一 Pod |
| 扩缩容 | 调整实例数；缩容会断开被终止 Pod 上的 WebSocket，需要客户端重新连接 |

因此首次完整体验模拟 Retry 或多笔订单流时，建议把 API 清单设为单副本后启动。切到多副本测试时，使用“单笔异步订单”路径。仅配置粘性会话不能把已有的进程内状态变成共享状态，生产部署前仍需分别处理各路径的路由、重连和恢复。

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
