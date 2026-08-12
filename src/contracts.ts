export interface GitHubProfile {
  login: string;
  displayName: string | null;
  avatarUrl: string;
  profileUrl: string;
  bio: string | null;
  fetchedAt: string;
  introduction: string;
}

export interface ProfileRepository {
  upsert(profile: GitHubProfile): Promise<GitHubProfile>;
  findByLogin(login: string): Promise<GitHubProfile | null>;
}

export interface GitHubProfileResponse {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  bio: string | null;
}

export interface GitHubClient {
  fetchCurrentProfile(token: string): Promise<GitHubProfileResponse>;
}

export class GitHubClientError extends Error {
  constructor(
    public readonly status: 401 | 403 | 404 | 429 | 502 | 504,
    public readonly code:
      | "GITHUB_AUTH_FAILED"
      | "GITHUB_SCOPE_INSUFFICIENT"
      | "GITHUB_PROFILE_NOT_FOUND"
      | "GITHUB_RATE_LIMITED"
      | "GITHUB_UPSTREAM_ERROR"
      | "GITHUB_TIMEOUT",
    message: string,
    public readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "GitHubClientError";
  }
}
