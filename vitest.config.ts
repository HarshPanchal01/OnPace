import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Kept apart from vite.config.ts, so that testing the rules doesn't start Cloudflare's tools.
export default defineConfig({
  test: {
    projects: [
      { test: { name: "rules", include: ["rules/**/*.test.ts"] } },
      { test: { name: "page", include: ["src/**/*.test.ts"] } },
      {
        // The API runs in Cloudflare's own runtime, with an empty database that is thrown away.
        plugins: [
          cloudflareTest(async () => ({
            config: true,
            miniflare: { bindings: { TEST_MIGRATIONS: await readD1Migrations("migrations") } },
          })),
        ],
        test: { name: "api", include: ["worker/**/*.test.ts"] },
      },
    ],
  },
});
