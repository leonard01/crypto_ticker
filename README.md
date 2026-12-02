# Crypto Ticker

A small, always-on-top Electron widget for tracking Binance spot prices in USDT. Choose BTC, ETH, SOL, XRP, ADA or DOGE and see the latest price and rolling 24-hour change. The widget remembers your watchlist when you close it. Drag the title bar to move the window.

## Run locally

Use Node.js 22 or newer. On Windows PowerShell, use `npm.cmd` if your execution policy blocks `npm`.

```sh
npm install
npm start
```

If npm reports that it skipped the Electron install script, run `node node_modules/electron/install.js` to download the desktop binary. The original terminal ticker is available with `npm run dev`.

The desktop widget refreshes every five seconds after a successful request. If a request fails, it keeps the last successful prices and timestamp in the open window, marks the prices stale, and retries after 15 seconds. **Refresh** tries immediately. Before the first successful request, it shows unavailable prices as dashes. [Binance spot ticker API](https://developers.binance.com/en/docs/catalog/core-trading-spot-trading/api/rest-api/market#24hr-ticker-price-change-statistics)

## Interview demo

```sh
npm run demo
```

1. In demo mode, add SOL and remove ETH. Close and reopen the widget to show that the watchlist persists.
2. Turn on **Simulate outage**. The cached prices and last-updated time stay visible. Click **Refresh** to retry, then turn off the simulation to recover.
3. Explain how the app handles failures. The automated tests cover what the widget shows during an outage and how the watchlist recovers from unreadable data or a failed save.

Demo mode uses sample prices and its own saved watchlist. The outage control returns a simulated HTTP 503 through the same response handling used for live prices.

## Automated testing

| Command | Coverage |
| --- | --- |
| `npm test` | Runs both suites. |
| `npm run test:unit` | Checks Binance request parameters and validates the quote response. Covers HTTP and network errors, non-JSON responses, and invalid quotes. Verifies that invalid watchlist inputs leave the previously saved file intact. |
| `npm run test:e2e` | Launches Electron in demo mode with an isolated profile. Checks that watchlists survive restarts, corrupt files fall back to BTC and ETH, failed saves show an error and can recover, and outages preserve the last prices and timestamp. |

Both suites run offline. The Node tests stub the Binance response, and Playwright uses the desktop app’s demo data and real files in test profiles. [Playwright Electron support](https://playwright.dev/docs/api/class-electron)

## QA reports and CI

```sh
npm run test:unit:report
npm run test:e2e
npx playwright show-report
```

The unit JUnit report is written to `reports/unit.xml`; the E2E JUnit report to `reports/e2e.xml`. Playwright creates an interactive HTML report in `playwright-report/` and retains traces on failure. The Windows GitHub Actions regression workflow runs both suites and uploads reports and diagnostics. Until a generated dependency lockfile is committed, CI uses npm install and includes the generated lockfile in the report artifact; subsequent installs use npm ci.

Additional tests cover request timeout, an outage before any successful fetch, positive/negative/zero and fractional quote formatting, and scheduled refresh/retry. Launch the initial outage demo with `npm run demo -- --demo-start-offline`.

See [risk-based test strategy](docs/test-strategy.md) for coverage, release criteria and remaining risks.
