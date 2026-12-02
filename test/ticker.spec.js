const { once } = require("node:events");
const path = require("node:path");
const { _electron: electron, expect, test } = require("@playwright/test");

async function launchTicker(profile) {
  return electron.launch({
    executablePath: require("electron"),
    args: [path.join(__dirname, ".."), "--demo", `--user-data-dir=${profile}`],
  });
}

async function stopTicker(application) {
  const child = application.process();
  if (child.exitCode !== null || child.signalCode !== null || child.killed) return;

  // Playwright's inspector can hold a graceful quit open on Windows.
  const exited = once(child, "exit", { signal: AbortSignal.timeout(10_000) });
  child.kill("SIGKILL");
  await exited;
}

test("watchlist edits, including an empty selection, survive a restart", async ({}, testInfo) => {
  const profile = testInfo.outputPath("profile");
  let app = await launchTicker(profile);
  try {
    let page = await app.firstWindow();
    await expect(page.getByRole("rowheader", { name: "BTC" })).toBeVisible();
    await expect(page.getByRole("rowheader", { name: "ETH" })).toBeVisible();

    await page.getByRole("checkbox", { name: "SOL" }).check();
    await expect(page.getByRole("rowheader", { name: "SOL" })).toBeVisible();
    for (const coin of ["BTC", "ETH", "SOL"]) {
      await page.getByRole("checkbox", { name: coin }).uncheck();
    }
    await expect(page.getByText("Select coins to add them to your watchlist.")).toBeVisible();
    await expect(page.getByRole("group", { name: "Watchlist" })).toHaveAttribute("aria-busy", "false");

    await stopTicker(app);
    app = await launchTicker(profile);
    page = await app.firstWindow();
    await expect(page.getByText("Select coins to add them to your watchlist.")).toBeVisible();
    await expect(page.getByRole("rowheader")).toHaveCount(0);

    await page.getByRole("checkbox", { name: "SOL" }).check();
    await expect(page.getByRole("group", { name: "Watchlist" })).toHaveAttribute("aria-busy", "false");
    await stopTicker(app);
    app = await launchTicker(profile);
    page = await app.firstWindow();
    await expect(page.getByRole("rowheader")).toHaveText(["SOL"]);
  } finally {
    await stopTicker(app);
  }
});

test("keeps the same prices and timestamp during an outage and recovers", async ({}, testInfo) => {
  const app = await launchTicker(testInfo.outputPath("profile"));
  try {
    const page = await app.firstWindow();
    const status = page.getByRole("status");
    const outage = page.getByRole("checkbox", { name: "Simulate outage" });
    const table = page.getByRole("table");
    const timestamp = page.locator("time");

    await expect(page.getByText("Demo · sample prices")).toBeVisible();
    await expect(status).toHaveText("Prices up to date");
    const bitcoinPrice = await page.evaluate(() => (67254.21).toLocaleString());
    await expect(table.getByRole("cell", { name: bitcoinPrice })).toBeVisible();
    for (const coin of ["SOL", "XRP", "ADA", "DOGE"]) {
      await page.getByRole("checkbox", { name: coin }).check();
    }
    await expect(table.getByRole("rowheader")).toHaveCount(6);
    await expect(outage).toBeInViewport({ ratio: 1 });
    const rows = await table.getByRole("row").allTextContents();
    const lastSuccess = await timestamp.getAttribute("datetime");

    await outage.check();
    await expect(status).toHaveText("Prices stale · refresh failed");
    expect(await table.getByRole("row").allTextContents()).toEqual(rows);
    await expect(timestamp).toHaveAttribute("datetime", lastSuccess);

    await page.getByRole("button", { name: "Refresh" }).click();
    await expect(outage).toBeEnabled();
    await expect(status).toHaveText("Prices stale · refresh failed");
    await expect(timestamp).toHaveAttribute("datetime", lastSuccess);

    await outage.uncheck();
    await expect(status).toHaveText("Prices up to date");
    await expect(timestamp).not.toHaveAttribute("datetime", lastSuccess);
  } finally {
    await stopTicker(app);
  }
});
