# AWS 复用、费用与保护矩阵

盘点基线：AWS 账号 `782086108248`，区域 `us-east-1`，只读盘点时间 `2026-08-11T11:02:39Z`。账号预算上限为 40 USD；盘点时实际费用约 0.006 USD。金额会变化，部署前必须重新只读盘点。

## 复用矩阵

| 能力 | 当前结论 | 本项目使用方式 | 计费/配额影响 | 清理所有者 |
|---|---|---|---|---|
| GitHub OIDC Provider | 已有，受保护 | 复用，不重复创建 | 无增量 | 账号管理员 |
| Artifact Bucket | 已有，受保护 | SAM 构建产物复用 | 少量 S3 请求/存储 | 账号管理员 |
| BabySteps VPC/RDS | 明确禁止复用或删除 | 不引用、不修改 | 无 | BabySteps |
| 通用 VPC/NAT/私网子网 | 尚无可安全复用底座 | 需单独受保护 Foundation | NAT/EIP 持续计费、占配额 | Foundation |
| 通用私有 PostgreSQL | 尚无可安全复用底座 | 需单独受保护 Foundation | 实例/存储/Secret 持续计费 | Foundation |
| 本项目 HTTP API/Lambda/SG/Logs | 不复用 | `infra/workload.yaml` 创建 | 按请求/日志，低流量可控 | 本项目 |
| Cloudflare Pages | 新项目 | Pages + Function 同源代理 | 免费额度优先 | 本项目 |

## 拟建共享底座（未获精确批准前不得创建）

- 1 个 VPC、1 个 Internet Gateway。
- 1 个公有子网、2 个私有应用子网、2 个私有数据库子网。
- 1 个 EIP、1 个 NAT Gateway、所需 Route Table/Route。
- 1 个私有、Single-AZ、最低可用规格 PostgreSQL（建议 `db.t4g.micro`、20 GiB）。
- 1 个 DB Subnet Group、1 个 DB Security Group、1 个托管 Secret。
- 1 个仅限本仓库/工作流的 GitHub OIDC Deploy Role。

NAT Gateway、RDS 与 Secret 会持续计费，即使无请求也可能产生费用。创建前需要：重新盘点、估算月度成本/配额、验证没有兼容的共享资源，并取得用户对上述精确资源集合的明确批准。

## 项目增量资源

本项目 SAM Stack 只创建 HTTP API、两个 Lambda、项目 Lambda Security Group、对共享 DB SG 的一条 5432 ingress、三个日志组及函数角色。它不创建 NAT、EIP、VPC、Subnet 或数据库。

## 受保护清单

项目级清理不得删除：GitHub OIDC Provider、共享 Artifact Bucket、共享 Foundation VPC/NAT/Subnet/Route、共享 PostgreSQL/DB Subnet Group/DB SG/Secret，以及任何 BabySteps 资源。
