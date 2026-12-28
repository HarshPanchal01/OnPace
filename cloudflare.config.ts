import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

// The local database's ID, made up so that `npm run migrate:local` can point at it.
const LOCAL_DATABASE_ID = "00000000-0000-4000-8000-000000000000";

export default defineConfig(({ mode }) => ({
  worker: {
    name: "onpace",
    entrypoint,
    compatibilityDate: "2026-12-17",
    env: {
      // The live database is found by name, so that each copy of OnPace has its own.
      DB: bindings.d1({ name: "onpace", id: mode === "development" ? LOCAL_DATABASE_ID : undefined }),
      // Who may sign in. The values are set in Cloudflare, so they stay out of the code.
      ACCESS_TEAM_DOMAIN: bindings.secret(),
      ACCESS_AUD: bindings.secret(),
      ALLOWED_EMAIL: bindings.secret(),
    },
    assets: {
      // Any address that isn't a file gets the React page.
      notFoundHandling: "single-page-application",
      // Except /api, which always goes to the API, even when opened in a browser.
      runWorkerFirst: ["/api/*"],
    },
    workersDev: true,
    // Without this, every upload also gets its own public address.
    previewUrls: false,
  },
}));
