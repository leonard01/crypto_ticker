# Crypto Ticker — risk-based test strategy

## Scope and risks

The Electron widget displays Binance spot market data and stores a local watchlist. It does not execute trades, hold funds or validate on-chain transactions. Prioritise incorrect or misleading financial data, stale prices, lost preferences, and recoverability over visual polish.

| Risk | Coverage | Evidence |
| --- | --- | --- |
| Missing, duplicate, malformed or non-positive quotes | Unit: market response validation | Node test output / JUnit |
| Rate limits, HTTP 503, network error, invalid JSON, timeout | Unit: injected transport failures | Node test output / JUnit |
| Stale data shown as live, no initial data | Electron E2E: outage, startup outage, recovery | Playwright HTML / JUnit |
| Polling stops after failure or fails to update | Electron E2E: scheduled refresh and retry | Playwright HTML / JUnit |
| Incorrect displayed price/change or trend class | Electron E2E: locale-aware known sample values | Playwright HTML / JUnit |
| Lost or corrupt watchlist | Unit and Electron E2E: invalid inputs, restart, malformed file, save error | Playwright HTML / JUnit |

## Approach

Use dependency injection to replace HTTP transport at the market boundary; the demo implementation returns standard Response objects through the same validation path as production. Use real filesystem operations in isolated temporary profiles for persistence tests. Use semantic UI locators and condition-based assertions. Electron tests run serially because multiple always-on-top windows can compete for focus. The retry test uses real timing with tolerance and models upstream recovery without dispatching a manual refresh event.

## Execution and reporting

Run npm test before release. CI runs unit and Electron E2E suites on Windows for pushes and pull requests, with HTML, JUnit and failure traces retained as artifacts. Review failures by test, distinguish product issues from environment problems, investigate flaky tests rather than masking them with retries. Gate release on both suites passing; a green offline suite is not proof of live Binance availability. Report pass/fail counts, failures by risk and time to feedback; track trends only after multiple comparable runs.

## Manual checks and remaining risks

- Start in live mode; confirm supported pairs, plausible values, recovery from actual disconnect and clear data status.
- Check locale, high-DPI display, window layout, keyboard access and accessibility.
- Consider a separate scheduled live API contract check, response source timestamps, Retry-After handling, exponential backoff, explicit overlapping request checks, and decimal arithmetic for any future financial calculations.
- Commit the npm-generated lockfile for repeatable installs; CI publishes it with reports if missing.
