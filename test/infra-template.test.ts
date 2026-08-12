import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const templatePath = new URL("../infra/workload.yaml", import.meta.url);

async function loadTemplate() {
  return readFile(templatePath, "utf8");
}

describe("AWS workload boundary", () => {
  it("imports the shared network and database instead of duplicating billable foundations", async () => {
    const template = await loadTemplate();

    expect(template).toContain("VpcId:");
    expect(template).toContain("PrivateSubnetIds:");
    expect(template).toContain("DatabaseSecurityGroupId:");
    expect(template).toContain("DatabaseSecretArn:");
    expect(template).not.toContain("AWS::EC2::NatGateway");
    expect(template).not.toContain("AWS::RDS::DBInstance");
    expect(template).not.toContain("AWS::RDS::DBCluster");
  });

  it("keeps database and secret access scoped to project Lambdas", async () => {
    const template = await loadTemplate();

    expect(template).toContain("AWS::EC2::SecurityGroupIngress");
    expect(template).toContain("secretsmanager:GetSecretValue");
    expect(template).toContain("Resource: !Ref DatabaseSecretArn");
    expect(template).not.toMatch(/Action:\s*['\"]?\*['\"]?/);
    expect(template).not.toMatch(/Resource:\s*['\"]?\*['\"]?/);
  });

  it("defines runtime, migration, API access logs and explicit retention", async () => {
    const template = await loadTemplate();

    expect(template).toContain("HonoFunction:");
    expect(template).toContain("MigrationFunction:");
    expect(template).toContain("ApiAccessLogGroup:");
    expect(template).toContain("RetentionInDays: 7");
    expect(template).toContain("AutoPublishAlias: live");
  });
});
