const { once } = require("node:events");
const { mkdir, readFile, rmdir, writeFile } = require("node:fs/promises");
const path = require("node:path");
const { _electron: electron, expect, test } = require("@playwright/test");

async function launchTicker(profile, extraArgs = []) {
  return electron.launch({
    executablePath: require("electron"),
    args: [path.join(__dirname, ".."), "--demo", `--user-data-dir=${profile}`, ...extraArgs],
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
  // Allow for three Electron launches on slower Windows hosts.
  test.setTimeout(120_000);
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

test("opens with the default pairs when the saved watchlist is corrupt", async ({}, testInfo) => {
  const profile = testInfo.outputPath("profile");
  await mkdir(profile, { recursive: true });
  await writeFile(path.join(profile, "demo-watchlist.json"), '["SOL",', "utf8");

  const app = await launchTicker(profile);
  try {
    const page = await app.firstWindow();
    await expect(page.getByRole("rowheader")).toHaveText(["BTC", "ETH"]);
    await expect(page.getByRole("checkbox", { name: "BTC" })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "ETH" })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "SOL" })).not.toBeChecked();
    await expect(page.getByRole("status")).toHaveText("Prices up to date");
  } finally {
    await stopTicker(app);
  }
});

test("shows a watchlist save error and clears it after the next successful edit", async ({}, testInfo) => {
  const profile = testInfo.outputPath("profile");
  const watchlistFile = path.join(profile, "demo-watchlist.json");
  // A directory at the destination prevents the store from replacing it with a file.
  await mkdir(watchlistFile, { recursive: true });

  const app = await launchTicker(profile);
  try {
    const page = await app.firstWindow();
    const watchlist = page.getByRole("group", { name: "Watchlist" });
    const error = watchlist.getByRole("status");

    await watchlist.getByRole("checkbox", { name: "SOL" }).check();
    await expect(error).toHaveText("Couldn’t save your watchlist.");
    await expect(error).toBeVisible();
    await expect(page.getByRole("rowheader", { name: "SOL" })).toBeVisible();

    await rmdir(watchlistFile);
    await watchlist.getByRole("checkbox", { name: "ETH" }).uncheck();
    await expect(watchlist).toHaveAttribute("aria-busy", "false");
    await expect(error).toBeHidden();
    expect(JSON.parse(await readFile(watchlistFile, "utf8"))).toEqual(["BTC", "SOL"]);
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

test("starts offline without showing fabricated prices and recovers", async ({}, testInfo) => {
  const app = await launchTicker(testInfo.outputPath("profile"), ["--demo-start-offline"]);
  try {
    const page = await app.firstWindow();
    const status = page.locator("#status");
    await expect(status).toHaveText("Prices unavailable · retrying");
    await expect(page.getByRole("row", { name: /^BTC/ }).getByRole("cell")).toHaveText(["—", "—"]);
    await expect(page.getByRole("row", { name: /^ETH/ }).getByRole("cell")).toHaveText(["—", "—"]);
    await expect(page.locator("#last-updated")).toBeHidden();
    await page.getByRole("checkbox", { name: "Simulate outage" }).uncheck();
    await expect(status).toHaveText("Prices up to date");
    await expect(page.locator("#last-updated")).toBeVisible();
  } finally {
    await stopTicker(app);
  }
});

test("formats positive, negative, zero and fractional quotes", async ({}, testInfo) => {
  const app = await launchTicker(testInfo.outputPath("profile"));
  try {
    const page = await app.firstWindow();
    await expect(page.locator("#status")).toHaveText("Prices up to date");
    for (const coin of ["ADA", "XRP", "DOGE"]) {
      await page.getByRole("checkbox", { name: coin }).check();
    }
    const expected = await page.evaluate(() => {
      const price = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 8 });
      const percent = new Intl.NumberFormat(undefined, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "exceptZero" });
      return [
        ["BTC", price.format(67254.21), percent.format(0.0142), "up"],
        ["ETH", price.format(3524.08), percent.format(-0.0083), "down"],
        ["ADA", price.format(0.4127), percent.format(0), ""],
        ["XRP", price.format(0.5134), percent.format(-0.0107), "down"],
        ["DOGE", price.format(0.1382), percent.format(0.023), "up"],
      ];
    });
    for (const [coin, price, change, direction] of expected) {
      const cells = page.getByRole("row", { name: new RegExp("^" + coin) }).getByRole("cell");
      await expect(cells).toHaveText([price, change]);
      await expect(cells.nth(1)).toHaveClass(direction);
    }
  } finally {
    await stopTicker(app);
  }
});

test("refreshes automatically and retries after an outage without a manual refresh", async ({}, testInfo) => {
  test.setTimeout(90_000);
  const app = await launchTicker(testInfo.outputPath("profile"));
  try {
    const page = await app.firstWindow();
    const status = page.locator("#status");
    const timestamp = page.locator("time");
    const outage = page.getByRole("checkbox", { name: "Simulate outage" });
    await expect(status).toHaveText("Prices up to date");
    const first = await timestamp.getAttribute("datetime");
    await expect(timestamp).not.toHaveAttribute("datetime", first, { timeout: 12_000 });
    const second = await timestamp.getAttribute("datetime");
    expect(Date.parse(second) - Date.parse(first)).toBeGreaterThanOrEqual(4_900);

    await outage.check();
    await expect(status).toHaveText("Prices stale · refresh failed");
    const failedAt = Date.now();
    const lastGood = await timestamp.getAttribute("datetime");
    // Model an upstream service recovering without dispatching the UI change event.
    // Only the scheduled retry should now discover that the service is available.
    await outage.evaluate(input => { input.checked = false; });
    await expect(status).toHaveText("Prices up to date", { timeout: 25_000 });
    await expect(timestamp).not.toHaveAttribute("datetime", lastGood);
    expect(Date.now() - failedAt).toBeGreaterThanOrEqual(13_000);
  } finally {
    await stopTicker(app);
  }
});
