const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('retroVault', {
  readLocalDatabase: () => ipcRenderer.invoke('retrovault:read-local-database'),
  onOpenBrowser: (callback) => ipcRenderer.on('retrovault:open-browser', (_event, url) => callback(url)),
  getDatabaseIndex: () => ipcRenderer.invoke('retrovault:database-index'),
  readDatabaseImage: (args) => ipcRenderer.invoke('retrovault:database-image', args),
  readWikiArticle: (filename) => ipcRenderer.invoke('retrovault:wiki-article', filename),
  saveWikiPdf: (args) => ipcRenderer.invoke('retrovault:save-wiki-pdf', args),
  getStorageInfo: () => ipcRenderer.invoke('retrovault:storage-info'),
  chooseStoragePath: (kind) => ipcRenderer.invoke('retrovault:choose-storage-path', kind),
  openDatabaseFolder: () => ipcRenderer.invoke('retrovault:open-database-folder'),
  openDatabaseConfig: () => ipcRenderer.invoke('retrovault:open-database-config'),
  openLocalDatabase: () => ipcRenderer.invoke('retrovault:open-local-database')
});
