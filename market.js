const coins = ["BTC", "ETH", "SOL", "XRP", "ADA", "DOGE"];
const symbols = coins.map((coin) => `${coin}USDT`);
const endpoint = new URL("https://data-api.binance.vision/api/v3/ticker/24hr");
endpoint.searchParams.set("symbols", JSON.stringify(symbols));

async function fetchPrices(request = fetch) {
  const response = await request(endpoint, { signal: AbortSignal.timeout(5_000) });
  if (!response.ok) throw new Error(`Market data returned HTTP ${response.status}`);

  const tickers = await response.json();
  if (!Array.isArray(tickers)) throw new Error("Invalid market response");

  const bySymbol = new Map();
  for (const ticker of tickers) {
    if (!symbols.includes(ticker?.symbol)) continue;

    const price = readDecimal(ticker.lastPrice);
    const change = readDecimal(ticker.priceChangePercent);
    if (!(price > 0) || !Number.isFinite(price) || !Number.isFinite(change) || bySymbol.has(ticker.symbol)) {
      throw new Error(`Invalid quote for ${ticker.symbol}`);
    }
    bySymbol.set(ticker.symbol, { price, change });
  }

  if (bySymbol.size !== symbols.length) throw new Error("Market response is missing quotes");
  return Object.fromEntries(coins.map((coin, index) => [coin, bySymbol.get(symbols[index])]));
}

function readDecimal(value) {
  return typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : NaN;
}

const demoQuotes = {
  BTC: ["67254.21", "1.42"],
  ETH: ["3524.08", "-0.83"],
  SOL: ["146.28", "3.18"],
  XRP: ["0.5134", "-1.07"],
  ADA: ["0.4127", "0"],
  DOGE: ["0.1382", "2.30"],
};

function demoFetch(simulateOutage) {
  return async () => {
    if (simulateOutage) return new Response(null, { status: 503 });

    const tickers = coins.map((coin) => {
      const [lastPrice, priceChangePercent] = demoQuotes[coin];
      return { symbol: `${coin}USDT`, lastPrice, priceChangePercent };
    });
    return Response.json(tickers);
  };
}

module.exports = { coins, fetchPrices, demoFetch };
