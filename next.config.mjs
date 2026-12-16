import path from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Docker image entrypoint: .next/standalone/server.js
  output: "standalone",
  // Keep the dev overlay badge off the case-file footer.
  devIndicators: false,
  // Pin the tracing root: there is a stray lockfile higher up the tree.
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
};

export default nextConfig;
