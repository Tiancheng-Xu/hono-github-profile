import { z } from "zod";

import {
  GitHubClientError,
  type GitHubClient,
  type GitHubProfileResponse,
} from "./contracts.js";

const responseSchema = z
  .object({
    login: z.string().min(1).max(39),
    name: z.string().nullable(),
    avatar_url: z.url().startsWith("https://avatars.githubusercontent.com/"),
    html_url: z.url().startsWith("https://github.com/"),
    bio: z.string().nullable(),
  })
  .strip();

export interface GitHubClientOptions {
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

function retryAfter(response: Response) {
  const value = Number(response.headers.get("retry-after"));
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

function upstreamError(response: Response) {
  if (response.status === 401) {
    return new GitHubClientError(
      401,
      "GITHUB_AUTH_FAILED",
      "GitHub rejected this token.",
    );
  }
  if (response.status === 403) {
    return new GitHubClientError(
      403,
      "GITHUB_SCOPE_INSUFFICIENT",
      "The token does not have permission to read this profile.",
    );
  }
  if (response.status === 404) {
    return new GitHubClientError(
      404,
      "GITHUB_PROFILE_NOT_FOUND",
      "GitHub did not return a profile for this token.",
    );
  }
  if (response.status === 429) {
    return new GitHubClientError(
      429,
      "GITHUB_RATE_LIMITED",
      "GitHub rate limit reached. Try again later.",
      retryAfter(response),
    );
  }
  return new GitHubClientError(
    502,
    "GITHUB_UPSTREAM_ERROR",
    "GitHub is temporarily unavailable.",
  );
}

export function createGitHubClient({
  fetchFn = fetch,
  timeoutMs = 5_000,
}: GitHubClientOptions = {}): GitHubClient {
  return {
    async fetchCurrentProfile(token): Promise<GitHubProfileResponse> {
      const signal = AbortSignal.timeout(timeoutMs);
      let response: Response;
      try {
        response = await fetchFn("https://api.github.com/user", {
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${token}`,
            "User-Agent": "hono-github-profile",
            "X-GitHub-Api-Version": "2022-11-28",
          },
          signal,
        });
      } catch (error) {
        if (signal.aborted) {
          throw new GitHubClientError(
            504,
            "GITHUB_TIMEOUT",
            "GitHub did not respond before the timeout.",
          );
        }
        throw new GitHubClientError(
          502,
          "GITHUB_UPSTREAM_ERROR",
          "GitHub is temporarily unavailable.",
        );
      }

      if (!response.ok) throw upstreamError(response);
      try {
        return responseSchema.parse(await response.json());
      } catch {
        throw new GitHubClientError(
          502,
          "GITHUB_UPSTREAM_ERROR",
          "GitHub returned an invalid response.",
        );
      }
    },
  };
}
