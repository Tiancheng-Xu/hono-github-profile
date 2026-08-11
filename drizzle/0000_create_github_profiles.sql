CREATE SCHEMA IF NOT EXISTS "hono_github_profile";
CREATE TABLE IF NOT EXISTS "hono_github_profile"."github_profiles" (
  "login" text PRIMARY KEY,
  "display_name" text,
  "avatar_url" text NOT NULL,
  "profile_url" text NOT NULL,
  "bio" text,
  "fetched_at" timestamptz NOT NULL,
  "introduction" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "github_profiles_avatar_https" CHECK ("avatar_url" LIKE 'https://avatars.githubusercontent.com/%'),
  CONSTRAINT "github_profiles_url_https" CHECK ("profile_url" LIKE 'https://github.com/%')
);
CREATE INDEX IF NOT EXISTS "github_profiles_fetched_at_idx"
  ON "hono_github_profile"."github_profiles" ("fetched_at");
