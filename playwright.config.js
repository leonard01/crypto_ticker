const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./test",
  testMatch: "**/*.spec.js",
  timeout: 60_000,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }], ["junit", { outputFile: "reports/e2e.xml" }]],
  use: { trace: "retain-on-failure" },
});
