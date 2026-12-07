import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "mtsfernando-portfolio",
    compatibilityDate: "2026-12-06",
    entrypoint: "./src/worker.js",
    domains: ["mtsfernando.com", "www.mtsfernando.com"],
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
});
