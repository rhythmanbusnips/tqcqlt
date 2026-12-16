// `next build` with `output: "standalone"` emits a self-contained server at
// .next/standalone/server.js, but it does not copy the static assets or public/
// into that tree. The Dockerfile copies them at image-build time; a local
// `npm start` needs the same step, or the page loads without CSS or JS.
//
// This runs as `postbuild`, so `npm run build && npm start` works on any OS
// without a shell-specific copy command.

import { cp, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";

const standalone = ".next/standalone";

if (!existsSync(`${standalone}/server.js`)) {
  // A build without standalone output (or a failed build) is not an error here.
  process.exit(0);
}

await mkdir(`${standalone}/.next`, { recursive: true });

await cp(".next/static", `${standalone}/.next/static`, { recursive: true });

if (existsSync("public")) {
  await cp("public", `${standalone}/public`, { recursive: true });
}

console.log("prepared .next/standalone for `npm start`");
