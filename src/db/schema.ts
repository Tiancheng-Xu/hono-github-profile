import { sql } from "drizzle-orm";
import { index, pgSchema, text, timestamp } from "drizzle-orm/pg-core";

export const profileSchema = pgSchema("hono_github_profile");

export const githubProfiles = profileSchema.table(
  "github_profiles",
  {
    login: text("login").primaryKey(),
    displayName: text("display_name"),
    avatarUrl: text("avatar_url").notNull(),
    profileUrl: text("profile_url").notNull(),
    bio: text("bio"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true, mode: "string" })
      .notNull(),
    introduction: text("introduction").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .notNull()
      .default(sql`now()`),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .notNull()
      .default(sql`now()`),
  },
  (table) => [index("github_profiles_fetched_at_idx").on(table.fetchedAt)],
);
