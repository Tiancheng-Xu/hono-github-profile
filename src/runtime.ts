import { Hono } from "hono";

import { createApp } from "./app.js";
import { createPostgresRepository } from "./db/repository.js";
import { loadDatabaseUrl } from "./db/secret-loader.js";
import { createGitHubClient } from "./github-client.js";

let runtimePromise: ReturnType<typeof createRuntimeApp> | undefined;

async function createRuntimeApp() {
  const secretArn = process.env.DATABASE_SECRET_ARN;
  if (!secretArn) throw new Error("DATABASE_SECRET_ARN is required");
  const databaseUrl = await loadDatabaseUrl({ secretArn });
  const repository = createPostgresRepository(databaseUrl);
  return createApp({
    enabled: process.env.PROFILE_FEATURE_ENABLED !== "false",
    githubClient: createGitHubClient({ timeoutMs: 5_000 }),
    repository: repository.profiles,
  });
}

export function createLazyRuntime() {
  const runtime = new Hono();
  runtime.all("*", async (context) => {
    runtimePromise ??= createRuntimeApp();
    const app = await runtimePromise;
    return app.fetch(context.req.raw);
  });
  return runtime;
}
