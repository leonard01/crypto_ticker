const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const { coins, fetchPrices, demoFetch } = require("./market");
const { watchlistStore } = require("./watchlist");

const demoMode = process.argv.includes("--demo");
const initialOutage = demoMode && process.argv.includes("--demo-start-offline");

function createWindow() {
  const win = new BrowserWindow({
    width: 360,
    height: 464,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    resizable: false,
    focusable: true,
    titleBarStyle: "hidden",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile("index.html");
}

app.setName("Crypto Ticker");
const profile = app.commandLine.getSwitchValue("user-data-dir");
if (profile) app.setPath("userData", path.resolve(profile));

app.whenReady().then(() => {
  const watchlist = watchlistStore(app.getPath("userData"), demoMode);
  ipcMain.handle("ticker:config", () => ({ coins, demoMode, initialOutage, selected: watchlist.read() }));
  ipcMain.handle("ticker:watchlist", (_event, selected) => watchlist.write(selected));
  ipcMain.handle("ticker:prices", (_event, simulateOutage) =>
    demoMode ? fetchPrices(demoFetch(simulateOutage === true)) : fetchPrices()
  );
  ipcMain.on("ticker:close", (event) => BrowserWindow.fromWebContents(event.sender)?.close());
  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
