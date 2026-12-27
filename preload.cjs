const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('retroVault', {
  readLocalDatabase: () => ipcRenderer.invoke('retrovault:read-local-database'),
  openLocalDatabase: () => ipcRenderer.invoke('retrovault:open-local-database')
});
