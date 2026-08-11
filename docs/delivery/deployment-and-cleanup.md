# 部署、验证与清理手册

## 一、部署前置 Gate

1. 使用非 root 的 IAM/SSO 管理身份完成一次性 Foundation bootstrap；root 会话只允许只读盘点。
2. 重新运行 AWS 只读盘点和 Budget Guard，确认共享资源输出未变化。
3. `pnpm check`、`sam validate --lint`、`sam build` 全部通过。
4. GitHub Environment `aws-production` 配置人工审批；`cloudflare-production` 同理。

## 二、GitHub 变量与 Secret

Repository variables：

- `AWS_DEPLOY_ROLE_ARN`
- `AWS_ARTIFACT_BUCKET`
- `SHARED_VPC_ID`
- `SHARED_PRIVATE_SUBNET_IDS`（逗号分隔）
- `SHARED_DATABASE_SECURITY_GROUP_ID`
- `SHARED_DATABASE_SECRET_ARN`
- `CLOUDFLARE_ACCOUNT_ID`

Repository secret：

- `CLOUDFLARE_API_TOKEN`（仅 Pages 项目编辑权限，不使用 Global API Key）

AWS 数据库凭证只存在 Secrets Manager，不复制到 GitHub 或 Cloudflare。

## 三、自动发布流程

1. `main` push 触发 `.github/workflows/release.yml`。
2. Action 通过 OIDC 换取短期 AWS 身份，运行本地 Gate、SAM build/deploy。
3. 调用迁移 Lambda；只有返回 `migration-complete` 才继续。
4. 访问 `/api/labs/health`；只有 HTTP 200 才发布 Pages。
5. Pages Function 的 `AWS_API_BASE_URL` 绑定更新为 Stack 输出，然后发布 UI/Evidence。

PR Preview 只构建和发布 Cloudflare Preview，不创建临时 NAT/RDS/AWS Stack，也不会碰共享底座。

## 四、部署后验证

```bash
curl --fail "$API_BASE_URL/api/labs/health"
curl --fail "$PAGES_URL/evidence/"
curl --fail "$PAGES_URL/evidence/architecture.svg"
```

随后人工完成一次一次性 Token 获取并核对：页面清空 Token；数据库只出现公开字段；CloudWatch 日志中没有 Authorization/Token/请求体。

## 五、项目级清理边界

以下命令是操作说明，不会自动执行；生产删除需要再次明确授权。

```bash
sam delete --stack-name hono-github-profile-prod --region us-east-1
npx wrangler pages project delete hono-github-profile
```

删除前先记录 Stack 输出、部署 URL、Action Run 与脱敏证据。数据库中的项目 schema/role 需通过受控迁移单独删除；不能执行 `DROP DATABASE`，不能删除共享 Secret 或共享 DB 实例。

## 六、故障与回滚

- AWS deploy 或 migration 失败：不执行 Pages 发布，保留上一版本。
- Pages 发布失败：AWS API 可单独健康检查，旧 Pages 部署继续服务。
- GitHub API 超时/限流：返回稳定错误码，不重试写数据库。
- 费用异常：先停止新发布，盘点项目 Lambda/API/Logs；不得顺手删除共享 Foundation。
