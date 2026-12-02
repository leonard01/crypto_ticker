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
npm test
```

1. In demo mode, add SOL and remove ETH. Close and reopen the widget to show that the watchlist persists.
2. Turn on **Simulate outage**. The cached prices and last-updated time stay visible. Click **Refresh** to retry, then turn off the simulation to recover.
3. Explain where the tests run. The Node tests check request parameters and reject incomplete or malformed data. The Playwright tests launch Electron and verify watchlist persistence and the visible outage and recovery states. Both suites use fixed data and run without reaching Binance. [Playwright Electron support](https://playwright.dev/docs/api/class-electron)

Demo mode uses sample prices and its own saved watchlist. The outage control returns a simulated HTTP 503 through the same response handling used for live prices.
