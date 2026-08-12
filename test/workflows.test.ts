import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

async function workflow(name: string) {
  return readFile(new URL(`../.github/workflows/${name}`, import.meta.url), "utf8");
}

describe("delivery workflows", () => {
  it("uses the canonical central repository policy caller", async () => {
    const contents = await workflow("repository-policy.yml");
    expect(contents).toContain("Tiancheng-Xu/.github/.github/workflows/verify-repository-policy.yml@main");
  });

  it("runs application and SAM verification before release", async () => {
    const contents = await workflow("ci.yml");
    expect(contents).toContain("pnpm check");
    expect(contents).toContain("sam validate --template-file infra/workload.yaml --lint");
    expect(contents).toContain("sam build --template-file infra/workload.yaml");
  });

  it("deploys AWS with OIDC, runs migration, then publishes Cloudflare Pages", async () => {
    const contents = await workflow("release.yml");
    expect(contents).toContain("id-token: write");
    expect(contents).toContain("aws-actions/configure-aws-credentials");
    expect(contents).toContain("sam deploy");
    expect(contents).toContain("aws lambda invoke");
    expect(contents).toContain("wrangler pages deploy");
    expect(contents).not.toContain("AWS_ACCESS_KEY_ID");
    expect(contents).not.toContain("AWS_SECRET_ACCESS_KEY");
  });

  it("uses the lockfile-pinned Wrangler instead of downloading the latest CLI", async () => {
    const release = await workflow("release.yml");
    const preview = await workflow("pages-preview.yml");
    const packageJson = JSON.parse(
      await readFile(new URL("../package.json", import.meta.url), "utf8"),
    ) as { devDependencies?: Record<string, string> };

    expect(packageJson.devDependencies?.wrangler).toBe("4.115.0");
    expect(release).toContain("pnpm exec wrangler pages deploy");
    expect(preview).toContain("pnpm exec wrangler pages deploy");
    expect(release).not.toContain("npx wrangler");
    expect(preview).not.toContain("npx wrangler");
  });
});
