const assert = require("node:assert/strict");
const { mkdtempSync, readFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { watchlistStore } = require("../watchlist");

test("rejects invalid selections without overwriting a saved watchlist", (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), "crypto-ticker-watchlist-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const watchlist = watchlistStore(directory, false);
  const saved = ["SOL", "DOGE"];
  watchlist.write(saved);

  for (const invalid of [["BTC", "BTC"], ["SOL", "UNKNOWN"], "BTC", null]) {
    assert.throws(() => watchlist.write(invalid), /Invalid watchlist/);
  }
  const file = path.join(directory, "watchlist.json");
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), saved);
});
