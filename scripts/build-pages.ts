import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { renderProfilePage } from "../src/app.js";

const output = resolve("dist/pages");
await rm(output, { recursive: true, force: true });
await mkdir(resolve(output, "evidence"), { recursive: true });

await Promise.all([
  writeFile(resolve(output, "index.html"), renderProfilePage()),
  copyFile("web/evidence.html", resolve(output, "evidence/index.html")),
  copyFile("web/architecture.svg", resolve(output, "evidence/architecture.svg")),
  writeFile(
    resolve(output, "_redirects"),
    "/labs/github-profile /index.html 200\n/evidence /evidence/index.html 301\n",
  ),
  writeFile(
    resolve(output, "_headers"),
    "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Content-Security-Policy: default-src 'self'; img-src 'self' https://avatars.githubusercontent.com data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'\n",
  ),
]);

console.log(`Cloudflare Pages bundle written to ${output}`);
