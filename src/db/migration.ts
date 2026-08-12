import postgres from "postgres";

export async function migrate(databaseUrl: string) {
  const client = postgres(databaseUrl, {
    max: 1,
    connect_timeout: 8,
    prepare: false,
    connection: { application_name: "hono-github-profile-migration" },
  });
  try {
    await client.begin(async (transaction) => {
      await transaction.unsafe(
        'create schema if not exists "hono_github_profile"',
      );
      await transaction.unsafe(`
        create table if not exists "hono_github_profile"."github_profiles" (
          "login" text primary key,
          "display_name" text,
          "avatar_url" text not null,
          "profile_url" text not null,
          "bio" text,
          "fetched_at" timestamptz not null,
          "introduction" text not null,
          "created_at" timestamptz not null default now(),
          "updated_at" timestamptz not null default now(),
          constraint "github_profiles_avatar_https" check ("avatar_url" like 'https://avatars.githubusercontent.com/%'),
          constraint "github_profiles_url_https" check ("profile_url" like 'https://github.com/%')
        )
      `);
      await transaction.unsafe(`
        create index if not exists "github_profiles_fetched_at_idx"
        on "hono_github_profile"."github_profiles" ("fetched_at")
      `);
    });
  } finally {
    await client.end({ timeout: 3 });
  }
}
