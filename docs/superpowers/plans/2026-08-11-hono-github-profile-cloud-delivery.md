# Hono GitHub Profile Cloud Delivery Plan

> Scope: extract the GitHub profile product into a standalone repository, retain a complete user interface, and deliver a verifiable Cloudflare + AWS implementation.

## Delivery contract

- A visitor enters a fine-grained GitHub token in the browser.
- The token is sent once to the Hono API, used only for `GET https://api.github.com/user`, then discarded.
- Only allowlisted public profile fields are stored in PostgreSQL.
- The UI and Evidence site are published on Cloudflare Pages.
- The API runs as a private AWS Lambda behind API Gateway and reaches GitHub through one shared NAT Gateway.
- GitHub Actions uses OIDC for AWS and a scoped Cloudflare token for Pages.
- Infrastructure and cleanup are reproducible; shared resources are protected from project cleanup.

## Implementation sequence

1. Make the package install deterministic and capture the expected failing contract tests.
2. Implement domain contracts, GitHub client, Hono routes, secure headers, and in-memory test repository.
3. Add PostgreSQL/Drizzle storage, Secrets Manager loading, Lambda adapter, and migration entry point.
4. Build the responsive Cloudflare Pages UI and a project-only Evidence page with architecture and flow diagrams.
5. Add SAM templates, shared-foundation import parameters, least-privilege IAM, and exact cleanup commands.
6. Add GitHub Actions for policy, test/build, AWS OIDC deployment, migration, and Cloudflare Pages deployment.
7. Run unit tests, type checks, builds, IaC validation, budget scanner, public-content scan, and link checks.
8. Create the standalone GitHub repository, publish a preview, create the approved AWS resources, deploy, and capture real evidence.

## Cloud boundaries

### Project-owned resources

- HTTP API and stage
- Hono Lambda and migration Lambda
- Lambda security group, log groups, IAM roles
- project database schema/role inside the shared PostgreSQL service
- Cloudflare Pages project

### Shared and protected resources

- GitHub OIDC provider
- VPC, internet gateway, one NAT Gateway, route tables, private subnets
- shared PostgreSQL instance/cluster and database security group
- optional shared artifact bucket

Project cleanup must never delete the shared/protected set.

## Verification gates

- token absent from response bodies, persistence, URLs, browser storage, and application logs
- GitHub upstream failures mapped to safe stable error contracts
- CORS restricted to configured origins
- Lambda/RDS remain private; RDS permits 5432 only from the Lambda security group
- no long-lived AWS keys in GitHub
- whole-project architecture matches the deployed resources
- evidence maps requirement -> implementation -> code -> proof -> status
