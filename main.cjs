const { app, BrowserWindow, Menu, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// Keep all browser storage and editable local data in the user's Windows profile.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setName('RetroVault');
app.setPath('userData', path.join(app.getPath('appData'), 'RetroVault'));
const localDatabasePath = path.join(app.getPath('userData'), 'RetroVault_локальная_база.txt');

async function ensureLocalDatabase() {
  await fs.promises.mkdir(app.getPath('userData'), { recursive: true });
  try { await fs.promises.access(localDatabasePath); }
  catch { await fs.promises.copyFile(path.join(__dirname, 'RetroVault_локальная_база.txt'), localDatabasePath); }
}

ipcMain.handle('retrovault:read-local-database', async () => {
  await ensureLocalDatabase();
  return fs.promises.readFile(localDatabasePath, 'utf8');
});
ipcMain.handle('retrovault:open-local-database', async () => {
  await ensureLocalDatabase();
  const error = await shell.openPath(localDatabasePath);
  if (error) throw new Error(error);
  return true;
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 650,
    title: 'RetroVault',
    backgroundColor: '#0d1119',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  await ensureLocalDatabase();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
