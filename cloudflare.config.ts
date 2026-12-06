import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "mtsfernando-portfolio",
    compatibilityDate: "2026-12-06",
    domains: ["mtsfernando.com", "www.mtsfernando.com"],
    assets: {
      notFoundHandling: "single-page-application",
    },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
});
