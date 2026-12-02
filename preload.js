const { ipcRenderer, contextBridge } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  getConfig: () => ipcRenderer.invoke("ticker:config"),
  saveWatchlist: (selected) => ipcRenderer.invoke("ticker:watchlist", selected),
  fetchPrices: (simulateOutage) => ipcRenderer.invoke("ticker:prices", simulateOutage),
  close: () => ipcRenderer.send("ticker:close"),
});
