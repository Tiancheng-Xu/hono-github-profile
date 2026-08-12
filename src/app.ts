import { Hono } from "hono";
import { z } from "zod";

import {
  GitHubClientError,
  type GitHubClient,
  type GitHubProfile,
  type ProfileRepository,
} from "./contracts.js";

export interface AppDependencies {
  enabled: boolean;
  clock?: () => Date;
  githubClient: GitHubClient;
  repository: ProfileRepository;
}

const requestSchema = z.object({ token: z.string().trim().min(1) }).strict();

const upstreamProfileSchema = z
  .object({
    login: z.string().min(1).max(39),
    name: z.string().nullable(),
    avatar_url: z.url().startsWith("https://avatars.githubusercontent.com/"),
    html_url: z.url().startsWith("https://github.com/"),
    bio: z.string().nullable(),
  })
  .strict();

function safeText(value: string | null, fallback: string) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : fallback;
}

function toProfile(
  input: z.infer<typeof upstreamProfileSchema>,
  fetchedAt: string,
): GitHubProfile {
  const displayName = input.name?.trim() || null;
  const bio = input.bio?.trim() || null;
  const name = safeText(displayName, input.login);
  const summary = safeText(bio, "GitHub 开发者");
  return {
    login: input.login,
    displayName,
    avatarUrl: input.avatar_url,
    profileUrl: input.html_url,
    bio,
    fetchedAt,
    introduction: `${name}（@${input.login}）— ${summary}`,
  };
}

function errorBody(code: string, message: string, retryAfter?: number) {
  return retryAfter === undefined
    ? { error: { code, message } }
    : { error: { code, message, retryAfter } };
}

export function renderProfilePage() {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="dark" />
  <title>GitHub Profile Lab</title>
  <style>
    :root{font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#eff6ff;background:#06111f;line-height:1.5}
    *{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(circle at 12% 5%,#153c5a 0,transparent 34%),#06111f}
    a{color:inherit}.shell{width:min(1120px,calc(100% - 32px));margin:auto;padding:24px 0 56px}.nav{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:56px}
    .nav a{padding:10px 14px;border:1px solid #2c4b64;border-radius:999px;text-decoration:none}.nav a[aria-current=page]{background:#d9f99d;color:#14220b;border-color:#d9f99d}
    .hero{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(320px,.85fr);gap:28px;align-items:start}.eyebrow{color:#bef264;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
    h1{font-size:clamp(42px,8vw,82px);line-height:.96;margin:14px 0 22px;letter-spacing:-.055em}.lede{color:#a9bed1;font-size:18px;max-width:680px}
    .card{background:rgba(12,31,49,.88);border:1px solid #294961;border-radius:28px;padding:24px;box-shadow:0 22px 70px #0007;backdrop-filter:blur(16px)}
    label{display:block;font-weight:800;margin-bottom:10px}input{width:100%;min-height:48px;border:1px solid #35556d;border-radius:14px;background:#06111f;color:#fff;padding:12px 14px;font:inherit}
    button{width:100%;min-height:48px;border:0;border-radius:14px;background:#bef264;color:#13210b;font-weight:900;font:inherit;margin-top:12px;cursor:pointer}button:disabled{opacity:.55;cursor:wait}
    .hint,.status{color:#93abc0;font-size:14px}.status{min-height:24px;margin:14px 2px 0}.profile{display:none;margin-top:22px;padding-top:22px;border-top:1px solid #294961}.profile.visible{display:grid;grid-template-columns:76px 1fr;gap:16px}
    .avatar{width:76px;height:76px;border-radius:22px}.profile h2{margin:0}.profile p{margin:6px 0;color:#b8cad8}.proof{margin-top:52px;display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.proof article{border-top:1px solid #35556d;padding:18px 4px;color:#a9bed1}.proof strong{display:block;color:#fff;margin-bottom:6px}
    footer{margin-top:60px;padding-top:24px;border-top:1px solid #294961;display:flex;gap:18px;flex-wrap:wrap;color:#a9bed1}
    @media(max-width:760px){.hero{grid-template-columns:1fr}.proof{grid-template-columns:1fr}.nav{margin-bottom:32px}.shell{width:min(100% - 24px,1120px)}}
  </style>
</head>
<body>
  <main class="shell">
    <nav class="nav" aria-label="项目导航">
      <a href="/">作品集首页</a><a href="/labs/github-profile" aria-current="page">项目主页</a><a href="/evidence/">工作证明</a>
    </nav>
    <section class="hero">
      <div><div class="eyebrow">Private input · Public output</div><h1>GitHub<br/>Profile Lab</h1><p class="lede">使用一次性的 Fine-grained Token 读取当前账号公开资料，只保存白名单字段。Token 不落库、不进日志、不进入 URL，也不保存在浏览器。</p></div>
      <section class="card" aria-labelledby="form-title">
        <h2 id="form-title">生成个人介绍</h2>
        <form id="profileForm">
          <label for="token">Fine-grained Token</label>
          <input id="token" name="token" type="password" autocomplete="off" spellcheck="false" required aria-describedby="tokenHint" />
          <p class="hint" id="tokenHint">建议只授予读取个人公开资料所需的最小权限。</p>
          <button id="submitButton" type="submit">读取并保存公开资料</button>
        </form>
        <p id="status" class="status" role="status" aria-live="polite"></p>
        <article id="profile" class="profile">
          <img id="avatar" class="avatar" alt="" />
          <div><h2 id="displayName"></h2><p id="introduction"></p><a id="profileLink" target="_blank" rel="noreferrer">查看 GitHub 主页</a></div>
        </article>
      </section>
    </section>
    <section class="proof" aria-label="安全设计">
      <article><strong>一次性凭证</strong>请求完成立即清空输入框，服务端不持久化 Token。</article>
      <article><strong>白名单字段</strong>仅保存 login、公开昵称、头像、简介和资料链接。</article>
      <article><strong>私网数据层</strong>Lambda 与 PostgreSQL 位于私有子网，数据库不暴露公网。</article>
    </section>
    <footer><a href="/evidence/">查看完整工作证明</a><a href="/">返回作品集</a></footer>
  </main>
  <script>
    const form = document.querySelector('#profileForm');
    const tokenInput = document.querySelector('#token');
    const button = document.querySelector('#submitButton');
    const status = document.querySelector('#status');
    const profile = document.querySelector('#profile');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      button.disabled = true; status.textContent = '正在安全读取…'; profile.classList.remove('visible');
      try {
        const response = await fetch('/api/labs/github-profile/fetch', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({token:tokenInput.value}) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message || '请求失败');
        document.querySelector('#avatar').src = result.avatarUrl;
        document.querySelector('#displayName').textContent = result.displayName || result.login;
        document.querySelector('#introduction').textContent = result.introduction;
        document.querySelector('#profileLink').href = result.profileUrl;
        profile.classList.add('visible'); status.textContent = '公开资料已安全保存。';
      } catch (error) { status.textContent = error instanceof Error ? error.message : '请求失败'; }
      finally { tokenInput.value = ""; button.disabled = false; }
    });
  </script>
</body>
</html>`;
}

export function createApp({
  enabled,
  clock = () => new Date(),
  githubClient,
  repository,
}: AppDependencies) {
  const app = new Hono();

  app.use("*", async (context, next) => {
    await next();
    context.header("Cache-Control", "no-store");
    context.header("Pragma", "no-cache");
    context.header("Referrer-Policy", "no-referrer");
    context.header("X-Content-Type-Options", "nosniff");
  });

  app.get("/api/labs/health", (context) =>
    context.json({ ok: true, service: "github-profile-lab" }),
  );

  if (!enabled) return app;

  app.get("/labs/github-profile", (context) => context.html(renderProfilePage()));

  app.post("/api/labs/github-profile/fetch", async (context) => {
    const input = requestSchema.safeParse(
      await context.req.json().catch(() => undefined),
    );
    if (!input.success) {
      return context.json(
        errorBody(
          "VALIDATION_ERROR",
          "A fine-grained GitHub token is required.",
        ),
        400,
      );
    }

    try {
      const upstream = upstreamProfileSchema.parse(
        await githubClient.fetchCurrentProfile(input.data.token),
      );
      const saved = await repository.upsert(
        toProfile(upstream, clock().toISOString()),
      );
      return context.json(saved);
    } catch (error) {
      if (error instanceof GitHubClientError) {
        if (error.retryAfter !== undefined) {
          context.header("Retry-After", String(error.retryAfter));
        }
        return context.json(
          errorBody(error.code, error.message, error.retryAfter),
          error.status,
        );
      }
      return context.json(
        errorBody("GITHUB_UPSTREAM_ERROR", "GitHub returned an invalid response."),
        502,
      );
    }
  });

  app.get("/api/labs/github-profile/:login", async (context) => {
    const login = context.req.param("login");
    const saved = await repository.findByLogin(login);
    return saved
      ? context.json(saved)
      : context.json(
          errorBody("PROFILE_NOT_FOUND", "No saved profile was found."),
          404,
        );
  });

  return app;
}
