import { defineConfig } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "onpace",
    entrypoint,
    compatibilityDate: "2026-12-17",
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
});
