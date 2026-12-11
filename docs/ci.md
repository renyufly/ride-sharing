# CNB 自动检查与镜像发布

目标仓库：[labelwall-2025/paperplane](https://cnb.cool/labelwall-2025/paperplane)。本阶段完成 CI 和 Docker 制品发布，不连接 Linux 服务器、不需要部署 SSH 密钥，也不运行生产 CD。

## 触发规则

| 操作 | 自动执行 |
| --- | --- |
| 推送 `deployment` | 检查、构建、冒烟测试，成功后发布两个镜像 |
| 推送其他分支 | 相同检查、构建和冒烟测试，跳过镜像发布 |
| 创建 PR 或更新 PR 源分支 | 相同检查、构建和冒烟测试，跳过镜像发布 |

根目录 `.cnb.yml` 使用共享流水线，Runner 为 Linux amd64、4 CPU。Docker service 注入 Docker CLI，Go 和 Node 工具链由 Dockerfile 提供。

1. API：Go 1.25 容器内执行 `go vet ./...`、`go test -count=1 ./...`，然后编译 API；运行镜像只复制二进制和 CA 证书，以普通 UID 启动。
2. Web：Node 20 容器内执行 `npm ci`、ESLint 和 Next.js 生产构建；运行镜像使用 standalone 产物，以普通用户启动。
3. 冒烟测试：创建独立 Docker 网络，启动两个生产镜像，验证首页、模拟匹配入口和 Web → API 转发的一次小规模匹配实验；结束后删除本次容器和网络，不映射宿主机端口。
4. 发布：仅 `deployment` 分支的 `push` 事件发布，两个镜像都使用完整 commit SHA 作为 tag。

阶段顺序执行，检查或冒烟测试失败时不会发布。两个镜像的 push 不是原子操作；如果其中一个失败，应修复后重新运行，确认两个同 SHA 镜像均存在，才作为可部署版本。

## 手动提交与推送

在项目根目录执行，先检查分支和所有变更：

```powershell
git branch --show-current
git status --short
git diff
```

当前发布分支应为 `deployment`。确认变更内容后提交：

```powershell
git add .cnb.yml .gitattributes infra/ci infra/production/docker web/next.config.ts docs/ci.md docs/README.md infra/README.md README.md
git commit -m "ci: add CNB checks and release images"
```

首次添加 CNB remote，保留原 GitHub `origin`：

```powershell
git remote add cnb https://cnb.cool/labelwall-2025/paperplane.git
git remote -v
git push -u cnb deployment
```

已有 `cnb` remote 时先检查地址，正确则直接 push。Git 凭据按 CNB 页面指引在本机认证，不写入 remote URL、源码或流水线文件。

## 查看第一次运行

1. 打开仓库的“云原生构建”，找到这次 `deployment` 推送触发的任务。
2. 确认 `Check and build Matcher API`、`Check and build Web`、`Smoke test release containers`、`Publish commit images` 全部成功。
3. 在仓库“制品”页面确认两个镜像均出现，tag 与本地 `git rev-parse HEAD` 一致：

```text
docker.cnb.cool/labelwall-2025/paperplane/matcher-api:<完整commit-sha>
docker.cnb.cool/labelwall-2025/paperplane/web:<完整commit-sha>
```

Docker service 使用 CNB 临时凭据登录当前仓库的制品库，正常情况下无需为 CI 额外保存个人推送 token。触发者仍需要对应的构建和制品权限。

首次构建需要下载基础镜像、Go 模块和 npm 包，可能比后续运行更慢。任一阶段失败时查看该阶段的首个实际错误；服务器是否有磁盘空间不影响此流水线。

## 本地复现

本机需运行 Docker Linux 引擎。在项目根目录执行：

```powershell
docker build --platform linux/amd64 --progress=plain -f infra/production/docker/matcher-api.Dockerfile -t matcher-api:ci .
docker build --platform linux/amd64 --progress=plain -f infra/production/docker/web.Dockerfile -t matcher-web:ci .
```

Linux / macOS 或可访问同一个 Docker 引擎的 Git Bash 中运行完整冒烟脚本：

```bash
sh infra/ci/smoke.sh
```

冒烟测试使用临时 token，关闭 MongoDB 异步模式和 Kubernetes 扩缩容，仅验证镜像启动、页面和模拟 HTTP 调用；不验证 MongoDB 事务、实时 WebSocket 派单或多副本协作，无需真实 `secrets.yaml`。

## 后续接入 CD 前

- 确定服务器使用 Compose 还是 Kubernetes，添加对应部署配置、健康检查和回滚步骤。
- 配置域名、WebSocket 代理和允许的 Origin。当前 WebSocket 默认使用页面主机的 `8082` 端口，Origin 仍仅允许本地开发地址，不能把镜像发布成功等同于公网实时派单已可用。
- Web 生产镜像的 HTTP 转发目标固定为 `http://matcher-api:8082`，部署时必须提供这个内网服务名。公开环境变量在构建时生效，变更配置时需区分构建与运行阶段。
- 设置服务器的私有镜像只读拉取凭据，它与 CI 中临时的发布凭据用途不同。

仅生产 Web Dockerfile 启用 `NEXT_OUTPUT=standalone`；现有 Tilt 和 `npm start` 使用原有构建方式。

参考：[配置语法](https://docs.cnb.cool/zh/build/grammar.html)、[锚点复用](https://docs.cnb.cool/zh/build/simplify-configuration.html)、[Docker 制品库](https://docs.cnb.cool/zh/artifact/docker.html)。
