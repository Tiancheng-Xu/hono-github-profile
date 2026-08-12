import { describe, expect, it, vi } from "vitest";

import { GitHubClientError } from "../src/contracts.js";
import { createGitHubClient } from "../src/github-client.js";

const responseBody = {
  login: "octocat",
  name: "The Octocat",
  avatar_url: "https://avatars.githubusercontent.com/u/583231",
  html_url: "https://github.com/octocat",
  bio: "Public profile",
};

describe("GitHub client", () => {
  it("sends the token only in the authorization header", async () => {
    const fetchFn = vi.fn(
      async (..._args: Parameters<typeof fetch>): Promise<Response> =>
        Response.json(responseBody, { status: 200 }),
    );
    const client = createGitHubClient({ fetchFn, timeoutMs: 500 });

    await expect(client.fetchCurrentProfile("github_pat_secret")).resolves.toEqual(
      responseBody,
    );
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toBe("https://api.github.com/user");
    expect(String(url)).not.toContain("github_pat_secret");
    expect(init?.headers).toMatchObject({
      Authorization: "Bearer github_pat_secret",
    });
  });

  it.each([
    [401, "GITHUB_AUTH_FAILED"],
    [403, "GITHUB_SCOPE_INSUFFICIENT"],
    [404, "GITHUB_PROFILE_NOT_FOUND"],
    [429, "GITHUB_RATE_LIMITED"],
    [500, "GITHUB_UPSTREAM_ERROR"],
  ] as const)("maps upstream %i", async (status, code) => {
    const fetchFn = vi.fn(
      async (..._args: Parameters<typeof fetch>): Promise<Response> =>
        new Response("upstream details must not escape", {
          status,
          headers: status === 429 ? { "retry-after": "60" } : undefined,
        }),
    );
    const client = createGitHubClient({ fetchFn });

    const result = client.fetchCurrentProfile("github_pat_secret");
    await expect(result).rejects.toMatchObject({ code });
    await expect(result).rejects.not.toThrow("upstream details");
  });

  it("maps a timed out request without echoing the token", async () => {
    const fetchFn = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) =>
        await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    const client = createGitHubClient({ fetchFn, timeoutMs: 5 });

    const error = await client
      .fetchCurrentProfile("github_pat_secret")
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(GitHubClientError);
    expect(error).toMatchObject({ status: 504, code: "GITHUB_TIMEOUT" });
    expect(String(error)).not.toContain("github_pat_secret");
  });
});
