import { describe, expect, it, vi } from "vitest";

import { createApp } from "../src/app.js";
import {
  GitHubClientError,
  type GitHubProfile,
  type ProfileRepository,
} from "../src/contracts.js";

const profile: GitHubProfile = {
  login: "octocat",
  displayName: "The Octocat",
  avatarUrl: "https://avatars.githubusercontent.com/u/583231",
  profileUrl: "https://github.com/octocat",
  bio: "A short public bio",
  fetchedAt: "2026-07-31T12:00:00.000Z",
  introduction: "The Octocat（@octocat）— A short public bio",
};

function setup(options?: { enabled?: boolean }) {
  const saved: GitHubProfile[] = [];
  const repository: ProfileRepository = {
    async upsert(value) {
      saved.push(structuredClone(value));
      return value;
    },
    async findByLogin(login) {
      return saved.find((item) => item.login === login) ?? null;
    },
  };
  const fetchCurrentProfile = vi.fn(async () => ({
    login: "octocat",
    name: "The Octocat",
    avatar_url: "https://avatars.githubusercontent.com/u/583231",
    html_url: "https://github.com/octocat",
    bio: "A short public bio",
  }));
  const app = createApp({
    enabled: options?.enabled ?? true,
    clock: () => new Date("2026-07-31T12:00:00.000Z"),
    githubClient: { fetchCurrentProfile },
    repository,
  });
  return { app, fetchCurrentProfile, saved };
}

describe("Hono GitHub profile lab", () => {
  it("serves the health contract without caching", async () => {
    const { app } = setup();
    const response = await app.request("/api/labs/health");

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true, service: "github-profile-lab" });
  });

  it("serves a page that clears the token and never uses browser persistence", async () => {
    const { app } = setup();
    const response = await app.request("/labs/github-profile");
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("GitHub Profile Lab");
    expect(html).toContain('tokenInput.value = ""');
    expect(html).not.toMatch(/localStorage|sessionStorage|document\.cookie/);
  });

  it("returns a structured validation error when the token is missing", async () => {
    const { app, fetchCurrentProfile } = setup();
    const response = await app.request("/api/labs/github-profile/fetch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: "" }),
    });

    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      error: { code: "VALIDATION_ERROR", message: "A fine-grained GitHub token is required." },
    });
    expect(fetchCurrentProfile).not.toHaveBeenCalled();
  });

  it("persists and returns only the allowlisted public profile", async () => {
    const token = "github_pat_sensitive_value";
    const { app, fetchCurrentProfile, saved } = setup();
    const response = await app.request("/api/labs/github-profile/fetch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual(profile);
    expect(JSON.stringify(body)).not.toContain(token);
    expect(JSON.stringify(saved)).not.toContain(token);
    expect(fetchCurrentProfile).toHaveBeenCalledWith(token);
  });

  it.each([
    [401, "GITHUB_AUTH_FAILED"],
    [403, "GITHUB_SCOPE_INSUFFICIENT"],
    [404, "GITHUB_PROFILE_NOT_FOUND"],
    [429, "GITHUB_RATE_LIMITED"],
    [502, "GITHUB_UPSTREAM_ERROR"],
    [504, "GITHUB_TIMEOUT"],
  ] as const)("maps a GitHub failure to %i %s", async (status, code) => {
    const { app, fetchCurrentProfile } = setup();
    fetchCurrentProfile.mockRejectedValueOnce(
      new GitHubClientError(status, code, "safe upstream failure", status === 429 ? 60 : undefined),
    );
    const response = await app.request("/api/labs/github-profile/fetch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: "github_pat_example" }),
    });
    const body = await response.json();

    expect(response.status).toBe(status);
    expect(body.error.code).toBe(code);
    expect(JSON.stringify(body)).not.toContain("github_pat_example");
    if (status === 429) expect(body.error.retryAfter).toBe(60);
  });

  it("reads a previously persisted profile without exposing credentials", async () => {
    const { app } = setup();
    await app.request("/api/labs/github-profile/fetch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: "github_pat_example" }),
    });
    const response = await app.request("/api/labs/github-profile/octocat");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(profile);
  });

  it("keeps the lab routes unavailable when the feature is disabled", async () => {
    const { app } = setup({ enabled: false });

    expect((await app.request("/labs/github-profile")).status).toBe(404);
    expect((await app.request("/api/labs/github-profile/octocat")).status).toBe(404);
  });
});
