import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60000,
  use: { baseURL: "http://localhost:3000" },
  webServer: [
    {
      command: "node --import ./tests/meta.mjs .output/server/index.mjs",
      url: "http://localhost:3000/api/health",
    },
    {
      command: "node --import tsx --import ./tests/meta.mjs worker/index.ts",
      stdout: "pipe",
      wait: { stdout: /Worker ready/ },
    },
  ],
});
