const api = window.electronAPI;
const priceFormat = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 8,
});
const changeFormat = new Intl.NumberFormat(undefined, {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});

const quotes = document.querySelector("#quotes");
const empty = document.querySelector("#empty");
const coinOptions = document.querySelector("#coins");
const watchlist = document.querySelector("#watchlist");
const watchlistError = document.querySelector("#watchlist-error");
const status = document.querySelector("#status");
const lastUpdated = document.querySelector("#last-updated");
const updatedTime = lastUpdated.querySelector("time");
const refreshButton = document.querySelector("#refresh");
const outage = document.querySelector("#outage");

let selected = [];
let snapshot = null;
let refreshing = false;
let timer;
let saveRevision = 0;

function renderQuotes() {
  const rows = selected.map((coin) => {
    const quote = snapshot?.[coin];
    const row = document.createElement("tr");
    const name = document.createElement("th");
    name.scope = "row";
    name.textContent = coin;
    row.append(name);

    const price = row.insertCell();
    const change = row.insertCell();
    price.textContent = quote ? priceFormat.format(quote.price) : "—";
    change.textContent = quote ? changeFormat.format(quote.change / 100) : "—";
    if (quote?.change > 0) change.className = "up";
    if (quote?.change < 0) change.className = "down";
    return row;
  });

  quotes.replaceChildren(...rows);
  empty.hidden = selected.length > 0;
}

function setStatus(state, message) {
  status.dataset.state = state;
  if (status.textContent !== message) status.textContent = message;
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  refreshButton.disabled = true;
  outage.disabled = true;
  clearTimeout(timer);
  let delay = 5_000;

  try {
    snapshot = await api.fetchPrices(outage.checked);
    const now = new Date();
    updatedTime.dateTime = now.toISOString();
    updatedTime.textContent = now.toLocaleTimeString();
    lastUpdated.hidden = false;
    renderQuotes();
    setStatus("current", "Prices up to date");
  } catch {
    delay = 15_000;
    if (snapshot) {
      setStatus("stale", "Prices stale · refresh failed");
    } else {
      setStatus("error", "Prices unavailable · retrying");
    }
  } finally {
    refreshing = false;
    refreshButton.disabled = false;
    outage.disabled = false;
    timer = setTimeout(refresh, delay);
  }
}

async function start() {
  const { coins, demoMode, initialOutage, selected: savedWatchlist } = await api.getConfig();
  selected = savedWatchlist;
  document.querySelector("#demo").hidden = !demoMode;
  outage.checked = initialOutage === true;

  for (const coin of coins) {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = coin;
    checkbox.checked = selected.includes(coin);
    label.append(checkbox, coin);
    coinOptions.append(label);
  }

  coinOptions.addEventListener("change", async () => {
    selected = [...coinOptions.querySelectorAll("input:checked")].map((input) => input.value);
    const revision = ++saveRevision;
    watchlist.setAttribute("aria-busy", "true");
    renderQuotes();
    try {
      await api.saveWatchlist(selected);
      if (revision === saveRevision) watchlistError.hidden = true;
    } catch {
      if (revision === saveRevision) watchlistError.hidden = false;
    } finally {
      if (revision === saveRevision) watchlist.setAttribute("aria-busy", "false");
    }
  });
  refreshButton.addEventListener("click", refresh);
  outage.addEventListener("change", refresh);

  renderQuotes();
  await refresh();
}

document.querySelector("#close").addEventListener("click", () => api.close());
start().catch(() => setStatus("error", "Ticker failed to start · reopen the widget"));
