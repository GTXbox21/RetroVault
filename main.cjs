const { app, BrowserWindow, Menu, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// Keep all browser storage and editable local data in the user's Windows profile.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setName('RetroVault');
app.setPath('userData', path.join(app.getPath('appData'), 'RetroVault'));
const localDatabasePath = path.join(app.getPath('userData'), 'RetroVault_локальная_база.txt');
const databaseConfigPath = path.join(app.getPath('userData'), 'Database', 'CONFIG.txt');
const defaultDatabaseDir = path.join(app.getPath('userData'), 'Database');
const defaultConfig = '# RetroVault Database configuration\n# Paths are relative to this Database folder unless an absolute path is used.\n[DATABASE]\nDatabasePath=.\n\n[PICS]\nConsoles=PICS/Consoles\nGames=PICS/Games\n\n[WIKI]\nArticles=WIKI\nTagsFile=TAGS.txt\nIndexFile=WIKI_INDEX.txt\n';

function parseConfig(text){const out={};let section='';for(const raw of String(text||'').split(/\r?\n/)){const line=raw.trim();if(!line||line.startsWith('#'))continue;if(/^\[.+\]$/.test(line)){section=line.slice(1,-1).trim().toUpperCase();continue;}const i=line.indexOf('=');if(i>0)out[(section?section+'.':'')+line.slice(0,i).trim()]=line.slice(i+1).trim();}return out;}
function safeInside(root,relative){const resolved=path.resolve(root,relative||'.');if(resolved!==root&&!resolved.startsWith(root+path.sep))throw new Error('Database path is outside the configured folder');return resolved;}
async function ensureDatabase(){
 await fs.promises.mkdir(defaultDatabaseDir,{recursive:true});
 const dirs=['PICS/Consoles','PICS/Games','WIKI'];
 for(const dir of dirs)await fs.promises.mkdir(path.join(defaultDatabaseDir,dir),{recursive:true});
 const files={
  'CONFIG.txt':defaultConfig,
  'TAGS.txt':'# Image mapping. Use exact item names.\n[CONSOLES]\n# PlayStation 2 = PlayStation_2.jpg\n# Dreamcast = Dreamcast.jpg\n\n[GAMES]\n# Grand Theft Auto: San Andreas = GTA_San_Andreas.jpg\n',
  'WIKI_INDEX.txt':'# Article mapping. Use exact item names.\n[CONSOLES]\n# PlayStation 2 = PlayStation_2.html\n# Dreamcast = Dreamcast.html\n\n[GAMES]\n# Grand Theft Auto: San Andreas = GTA_San_Andreas.html\n'
 };
 for(const [name,content] of Object.entries(files)){const p=path.join(defaultDatabaseDir,name);try{await fs.promises.access(p);}catch{await fs.promises.writeFile(p,content,'utf8');}}
}
async function getDatabasePaths(){
 await ensureDatabase();
 const raw=await fs.promises.readFile(databaseConfigPath,'utf8'),cfg=parseConfig(raw);
 const configured=cfg['DATABASE.DatabasePath']||'.';
 const root=path.isAbsolute(configured)?path.resolve(configured):path.resolve(path.dirname(databaseConfigPath),configured);
 const resolveConfig=(key,fallback)=>safeInside(root,cfg[key]||fallback);
 return {root,consoles:resolveConfig('PICS.Consoles','PICS/Consoles'),games:resolveConfig('PICS.Games','PICS/Games'),wiki:resolveConfig('WIKI.Articles','WIKI'),tags:resolveConfig('WIKI.TagsFile','TAGS.txt'),wikiIndex:resolveConfig('WIKI.IndexFile','WIKI_INDEX.txt')};
}
ipcMain.handle('retrovault:database-index',async()=>{
 const p=await getDatabasePaths();
 const [tags,wiki]=await Promise.all([fs.promises.readFile(p.tags,'utf8').catch(()=>''),fs.promises.readFile(p.wikiIndex,'utf8').catch(()=>'')]);
 return {tags,wiki,status:'Database подключена · '+p.root,configPath:databaseConfigPath,root:p.root};
});
ipcMain.handle('retrovault:database-image',async(_event,{kind,filename})=>{
 const p=await getDatabasePaths();if(typeof filename!=='string'||filename!==path.basename(filename))return null;
 const folder=kind==='GAMES'?p.games:p.consoles,file=path.join(folder,filename);
 try{const ext=path.extname(file).toLowerCase(),mime=({'.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.gif':'image/gif','.webp':'image/webp','.bmp':'image/bmp'})[ext];if(!mime)return null;const data=await fs.promises.readFile(file);return 'data:'+mime+';base64,'+data.toString('base64');}catch{return null;}
});
ipcMain.handle('retrovault:wiki-article',async(_event,filename)=>{
 const p=await getDatabasePaths();if(typeof filename!=='string'||filename!==path.basename(filename))return null;
 const file=path.join(p.wiki,filename);if(!/\.(html?|xhtml|pdf)$/i.test(filename))return null;
 try{if(path.extname(filename).toLowerCase()==='.pdf'){const data=await fs.promises.readFile(file);return {type:'pdf',dataUrl:'data:application/pdf;base64,'+data.toString('base64')};}return {type:'html',content:await fs.promises.readFile(file,'utf8')};}catch{return null;}
});
ipcMain.handle('retrovault:open-database-folder',async()=>{await ensureDatabase();const p=await getDatabasePaths();const error=await shell.openPath(p.root);if(error)throw new Error(error);return true;});
ipcMain.handle('retrovault:open-database-config',async()=>{await ensureDatabase();const error=await shell.openPath(databaseConfigPath);if(error)throw new Error(error);return true;});
async function ensureLocalDatabase() {
  await fs.promises.mkdir(app.getPath('userData'), { recursive: true });
  await ensureDatabase();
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
