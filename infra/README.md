# 部署配置

当前仅保留 Matcher 的 Tilt / Kubernetes 本地开发配置。旧拼车服务、RabbitMQ、Jaeger 及其 ConfigMap 已移除；本目录尚无 CNB CI/CD 或生产 Compose 配置。

## 保留的文件

| 文件 | 用途 |
| --- | --- |
| `development/docker/matcher-api.Dockerfile` | 打包 Tilt 预先编译的 `build/matcher-api` |
| `development/docker/matcher-api-build.bat` | Windows 下交叉编译 Linux amd64 API |
| `development/docker/web.Dockerfile` | 用锁文件安装前端依赖并执行生产构建 |
| `development/k8s/matcher-api-deployment.yaml` | API Deployment、Service 和扩缩容 RBAC |
| `development/k8s/web-deployment.yaml` | 前端 Deployment 和页面健康检查 |
| `development/k8s/secrets.template.yaml` | MongoDB、内部调用和副本管理的密钥模板 |

入口为项目根目录的 [Tiltfile](../Tiltfile)。

## 本地密钥

首次使用时，从模板创建同目录的 `secrets.yaml`，替换三个占位符。已有真实文件时不要覆盖。实际密钥文件已被 Git 和 Docker 构建上下文排除。

- `mongodb` / `uri`：支持事务的 MongoDB URI，用于异步派单。
- `matcher-internal` / `token`：内部完成订单接口鉴权。
- `matcher-scaling` / `token`：Kubernetes 副本管理接口鉴权。

已有本地密钥文件可能仍包含旧服务条目，本次清理没有修改其中的真实配置。当前 Matcher 只引用上述三个 Secret。

## 开发环境边界

当前 Matcher 清单保留了原有的 2 副本、每副本 2 CPU / 4 GiB 配置；这是开发实验配置，并非面向小内存服务器的生产配置。模拟 Retry Session 和批量实时派单包含进程内状态，多副本运行需要单独验证请求和连接路由。

Tilt 提供前端 3000 和 API 8082 端口转发。WebSocket 地址及独立前端启动说明见 [web/README.md](../web/README.md)。

删除本地 `build/matcher-api` 后，Tilt 会重新编译再构建 API 镜像；直接手动构建该 Dockerfile 时，必须先生成此二进制。

移除部署文件不会自动卸载 Kubernetes 中此前创建的旧资源。本次清理仅修改仓库，不删除集群资源。
