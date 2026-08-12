# Hono GitHub Profile

一个独立的 Hono 全栈云端实验仓库：用户在浏览器中提交一次性 GitHub Fine-grained Token，后端只调用一次 GitHub `/user`，过滤并保存公开资料；Token 不进入数据库、日志、URL 或浏览器存储。

## 当前状态

- 应用、数据库契约、Cloudflare Pages/Evidence、本项目 AWS SAM 工作负载和 GitHub Actions 已在本地完成并通过验证。
- AWS 共享 VPC/NAT/PostgreSQL 只通过参数引用，不由本项目 Stack 创建或删除。
- Cloudflare Pages PR Preview 及对应 GitHub Actions 已真实验证；AWS Stack、API 健康检查和数据库行证据仍待部署后回填。

## 架构与证据

- 项目主页：`/labs/github-profile`
- 工作证明：`/evidence/`
- 完整架构图：`/evidence/architecture.svg`
- Cloudflare PR Preview：`https://pr-1.hono-github-profile.pages.dev`
- GitHub PR：`https://github.com/Tiancheng-Xu/hono-github-profile/pull/1`
- Preview Action Run：`https://github.com/Tiancheng-Xu/hono-github-profile/actions/runs/31583105489`
- [交付证据矩阵](docs/delivery/evidence-matrix.md)
- [AWS 复用与费用矩阵](docs/delivery/aws-reuse-matrix.md)
- [部署、验证与清理手册](docs/delivery/deployment-and-cleanup.md)

运行主链：

`Browser -> Cloudflare Pages/Function -> API Gateway -> private Hono Lambda -> private PostgreSQL`

外部数据链：

`private Lambda -> shared NAT Gateway -> GitHub /user`

## 本地运行

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm dev
```

本地开发默认使用内存仓储。真实 PostgreSQL 运行时通过 `DATABASE_SECRET_ARN` 从 AWS Secrets Manager 读取连接信息。

## 验证

```bash
pnpm check
sam validate --template-file infra/workload.yaml --lint
sam build --template-file infra/workload.yaml
```

`pnpm check` 包括单元/契约测试、Node 与 Cloudflare Function 类型检查、API 构建和 Pages/Evidence 构建。

## 安全边界

- RDS 无公网入口，5432 仅接受项目 Lambda Security Group。
- Lambda 位于私有子网；访问 GitHub/Secrets Manager 走共享 NAT。
- GitHub Actions 通过 OIDC 换取短期 AWS 凭证，不保存长期 Access Key。
- Cloudflare Pages Function 同源代理 API，不记录请求体，不持久化 Token。
- 项目清理只删除 `hono-github-profile-prod` Stack 和对应 Pages 项目；共享 VPC、NAT、数据库、OIDC Provider 和 Artifact Bucket 均受保护。
