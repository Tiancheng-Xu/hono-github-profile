import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import type { GitHubProfile, ProfileRepository } from "../contracts.js";
import { githubProfiles } from "./schema.js";

function toProfile(row: typeof githubProfiles.$inferSelect): GitHubProfile {
  return {
    login: row.login,
    displayName: row.displayName,
    avatarUrl: row.avatarUrl,
    profileUrl: row.profileUrl,
    bio: row.bio,
    fetchedAt: row.fetchedAt,
    introduction: row.introduction,
  };
}

export interface PostgresRepository {
  profiles: ProfileRepository;
  close(): Promise<void>;
}

export function createPostgresRepository(databaseUrl: string): PostgresRepository {
  const client = postgres(databaseUrl, {
    max: 2,
    idle_timeout: 20,
    connect_timeout: 8,
    prepare: false,
    connection: { application_name: "hono-github-profile" },
  });
  const db = drizzle(client);

  return {
    profiles: {
      async upsert(profile) {
        const [saved] = await db
          .insert(githubProfiles)
          .values(profile)
          .onConflictDoUpdate({
            target: githubProfiles.login,
            set: {
              displayName: profile.displayName,
              avatarUrl: profile.avatarUrl,
              profileUrl: profile.profileUrl,
              bio: profile.bio,
              fetchedAt: profile.fetchedAt,
              introduction: profile.introduction,
              updatedAt: new Date().toISOString(),
            },
          })
          .returning();
        if (!saved) throw new Error("Profile upsert returned no row");
        return toProfile(saved);
      },
      async findByLogin(login) {
        const [saved] = await db
          .select()
          .from(githubProfiles)
          .where(eq(githubProfiles.login, login))
          .limit(1);
        return saved ? toProfile(saved) : null;
      },
    },
    async close() {
      await client.end({ timeout: 3 });
    },
  };
}
