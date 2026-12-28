import { defineConfig } from "vitest/config";

// Kept apart from vite.config.ts, so that testing the rules doesn't start Cloudflare's tools.
export default defineConfig({
  test: { include: ["rules/**/*.test.ts"] },
});
