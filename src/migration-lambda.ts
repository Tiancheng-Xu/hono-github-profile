import type { Handler } from "aws-lambda";

import { migrate } from "./db/migration.js";
import { loadDatabaseUrl } from "./db/secret-loader.js";

export const handler: Handler = async () => {
  const secretArn = process.env.DATABASE_SECRET_ARN;
  if (!secretArn) throw new Error("DATABASE_SECRET_ARN is required");
  const databaseUrl = await loadDatabaseUrl({ secretArn });
  await migrate(databaseUrl);
  return { ok: true, schema: "hono_github_profile" };
};
