const fs = require("node:fs");
const path = require("node:path");
const { coins } = require("./market");

const defaultWatchlist = ["BTC", "ETH"];

function validWatchlist(selected) {
  return Array.isArray(selected) && selected.length <= coins.length &&
    selected.every((coin) => coins.includes(coin)) && new Set(selected).size === selected.length;
}

function watchlistStore(directory, demoMode) {
  const file = path.join(directory, demoMode ? "demo-watchlist.json" : "watchlist.json");
  const temporary = `${file}.${process.pid}.tmp`;

  return {
    read() {
      try {
        const selected = JSON.parse(fs.readFileSync(file, "utf8"));
        if (validWatchlist(selected)) return selected;
      } catch {
        // The original pairs are the default for a missing or unreadable preference.
      }
      return defaultWatchlist;
    },

    write(selected) {
      if (!validWatchlist(selected)) throw new Error("Invalid watchlist");
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(temporary, JSON.stringify(selected));
      fs.renameSync(temporary, file);
    },
  };
}

module.exports = { watchlistStore };
