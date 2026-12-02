const assert = require("node:assert/strict");
const test = require("node:test");
const { coins, fetchPrices, demoFetch } = require("../market");

test("requests only the supported USDT pairs and returns numeric quotes", async () => {
  const quotes = await fetchPrices((url, options) => {
    assert.deepEqual(JSON.parse(url.searchParams.get("symbols")), coins.map((coin) => `${coin}USDT`));
    assert.ok(options.signal instanceof AbortSignal);
    return demoFetch(false)();
  });

  assert.deepEqual(Object.keys(quotes), coins);
  assert.deepEqual(quotes.BTC, { price: 67254.21, change: 1.42 });
  assert.deepEqual(quotes.ETH, { price: 3524.08, change: -0.83 });
  assert.deepEqual(quotes.ADA, { price: 0.4127, change: 0 });
});

test("rejects rate limits, simulated outages and network errors", async () => {
  await assert.rejects(fetchPrices(async () => new Response(null, { status: 429 })), /HTTP 429/);
  await assert.rejects(fetchPrices(demoFetch(true)), /HTTP 503/);
  await assert.rejects(fetchPrices(async () => { throw new Error("Network down"); }), /Network down/);
});

test("rejects a non-JSON body even when the server returns HTTP 200", async () => {
  await assert.rejects(fetchPrices(async () => new Response("<html>Service unavailable</html>", {
    status: 200,
    headers: { "Content-Type": "text/html" },
  })), SyntaxError);
});

test("rejects missing, duplicate or malformed quotes before replacing the snapshot", async () => {
  const response = await demoFetch(false)();
  const [first, ...rest] = await response.json();

  await assert.rejects(fetchPrices(async () => Response.json(rest)), /missing quotes/);
  await assert.rejects(fetchPrices(async () => Response.json([first, first, ...rest])), /Invalid quote for BTCUSDT/);
  for (const malformed of [
    { ...first, lastPrice: "0" },
    { ...first, lastPrice: "100oops" },
    { ...first, priceChangePercent: " " },
  ]) {
    await assert.rejects(fetchPrices(async () => Response.json([malformed, ...rest])), /Invalid quote for BTCUSDT/);
  }
  await assert.rejects(fetchPrices(async () => Response.json({ tickers: rest })), /Invalid market response/);
});

test("aborts a slow request using the real five-second timeout", async () => {
  const { setTimeout: sleep } = require("node:timers/promises");
  await assert.rejects(fetchPrices(async (_url, { signal }) => {
    await sleep(30_000, null, { signal });
    throw new Error("Request should have been aborted");
  }), { name: "AbortError" });
});
