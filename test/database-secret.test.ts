import { describe, expect, it } from "vitest";

import { databaseUrlFromSecret } from "../src/db/secret.js";

describe("database secret", () => {
  it("encodes credentials and requires TLS", () => {
    const url = databaseUrlFromSecret({
      host: "db.internal",
      port: 5432,
      username: "profile_user",
      password: "p@ss:/word",
      dbname: "shared_app",
    });

    expect(url).toBe(
      "postgres://profile_user:p%40ss%3A%2Fword@db.internal:5432/shared_app?sslmode=require",
    );
  });

  it("rejects an incomplete secret", () => {
    expect(() => databaseUrlFromSecret({ host: "db.internal" })).toThrow(
      "Database secret is incomplete",
    );
  });
});
