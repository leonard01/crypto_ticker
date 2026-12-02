const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./test",
  testMatch: "**/*.spec.js",
  timeout: 60_000,
  workers: 1,
  use: { trace: "retain-on-failure" },
});
