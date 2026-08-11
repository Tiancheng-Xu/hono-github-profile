import { serve } from "@hono/node-server";

import { createApp } from "./app.js";
import type { GitHubProfile, ProfileRepository } from "./contracts.js";
import { createGitHubClient } from "./github-client.js";

const saved = new Map<string, GitHubProfile>();
const repository: ProfileRepository = {
  async upsert(profile) {
    saved.set(profile.login, structuredClone(profile));
    return profile;
  },
  async findByLogin(login) {
    return saved.get(login) ?? null;
  },
};

const app = createApp({
  enabled: true,
  githubClient: createGitHubClient(),
  repository,
});

serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 3000) }, (info) => {
  console.log(`Hono GitHub Profile listening on http://localhost:${info.port}`);
});
