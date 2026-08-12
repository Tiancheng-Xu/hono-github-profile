# 作业交付与证据矩阵

状态定义：`本地已验证` 只代表代码、测试、构建和 IaC 静态验证通过；`云端待验证` 必须等真实部署证据生成后才能更新。

| 作业要求 | 实现功能 | 代码位置 | 验证证据 | 当前状态 |
|---|---|---|---|---|
| Hono 页面与 REST API | 响应式资料录入、公开资料展示、健康检查、稳定错误契约 | `src/app.ts`、`src/contracts.ts` | `test/app.test.ts`；`pnpm check` | 本地已验证 |
| 一次性 GitHub Token | 仅用于 GitHub `/user`，白名单映射后丢弃 | `src/github-client.ts`、`src/app.ts` | Token 不进入响应/仓储/浏览器存储的契约测试 | 本地已验证 |
| Drizzle + PostgreSQL | schema、upsert 仓储、幂等迁移 | `src/db/*`、`drizzle/0000_create_github_profiles.sql` | Secret 解析测试；SAM migration build | 本地已验证；真实 DB 行待补 |
| Lambda + API Gateway | Hono Lambda、HTTP API、限流、访问日志 | `src/lambda.ts`、`infra/workload.yaml` | `sam validate --lint`、`sam build` | 本地已验证；Stack/Health 待补 |
| 私网与最小权限 | Lambda 私网、RDS 仅开放给 Lambda SG、Secret 精确 ARN | `infra/workload.yaml` | IaC 契约测试、Budget Guard | 本地已验证；真实 SG 待补 |
| 私有 Lambda 访问 GitHub | 443 出站经共享 NAT，不给 Lambda 公网 IP | `infra/workload.yaml`、共享底座参数 | 架构图；真实 CloudWatch/请求证据待补 | 云端待验证 |
| Cloudflare UI 与同源代理 | Pages 静态 UI、Pages Function `/api/*` 代理 | `web/*`、`functions/api/[[path]].ts`、`wrangler.jsonc` | [PR Preview](https://pr-1.hono-github-profile.pages.dev)；[Action Run 31583105489](https://github.com/Tiancheng-Xu/hono-github-profile/actions/runs/31583105489) | 云端 Preview 已验证；生产待发布 |
| 完整工作证明 | 结构化 Evidence、完整架构图、真实/待验证状态分离 | `web/evidence.html`、`web/architecture.svg` | Pages build、链接检查 | 本地已验证 |
| GitHub Actions + OIDC | CI、中央策略、AWS 发布/迁移/健康验证、Pages 发布/PR Preview | `.github/workflows/*` | [PR #1](https://github.com/Tiancheng-Xu/hono-github-profile/pull/1) policy、verify、preview 通过；AWS OIDC Release 待执行 | Cloudflare 已验证；AWS 待验证 |
| 生命周期与清理 | 项目工作负载和共享底座分离，提供精确清理边界 | `docs/delivery/deployment-and-cleanup.md` | 清理命令静态审查 | 本地已验证；不执行破坏操作 |

## 云端部署后必须回填

1. GitHub Release commit SHA 与 AWS Release Run URL；PR #1 和 Preview Run 已回填。
2. CloudFormation Stack ID、API Gateway URL、Lambda 名称、项目 Security Group ID。
3. `/api/labs/health` 的 HTTP 200 证明。
4. 一次真实资料写入对应的脱敏数据库查询结果；绝不记录 Token。
5. Cloudflare Pages 生产 URL；PR Preview URL 已回填。
6. CloudWatch 请求日志的脱敏样本以及保留期证明。
