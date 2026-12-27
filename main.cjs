const { app, BrowserWindow, Menu, shell, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const crypto = require('crypto');
const { spawn } = require('child_process');

// Keep all browser storage and editable local data in the user's Windows profile.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setName('RetroVault');
const appDataRoot=path.join(app.getPath('appData'),'RetroVault');
const storageConfigPath=path.join(app.getPath('appData'),'RetroVault-StoragePaths.json');
let storagePaths={};
try{storagePaths=JSON.parse(fs.readFileSync(storageConfigPath,'utf8'));}catch{}
app.setPath('userData',storagePaths.userData||appDataRoot);
app.setPath('cache',storagePaths.cache||path.join(appDataRoot,'Cache'));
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
  'WIKI_INDEX.txt':'# Article mapping. Use exact item names.\n[CONSOLES]\n# PlayStation 2 = PlayStation_2.pdf\n# Dreamcast = Dreamcast.html\n\n[GAMES]\n# Grand Theft Auto: San Andreas = GTA_San_Andreas.html\n'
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
function pathsOverlap(a,b){const x=path.resolve(a),y=path.resolve(b);return x===y||x.startsWith(y+path.sep)||y.startsWith(x+path.sep);}
async function copyFolderContents(source,destination){await fs.promises.mkdir(destination,{recursive:true});const entries=await fs.promises.readdir(destination);if(entries.length)throw new Error('Выбранная папка не пуста. Выбери пустую папку, чтобы избежать перезаписи файлов.');for(const entry of await fs.promises.readdir(source))await fs.promises.cp(path.join(source,entry),path.join(destination,entry),{recursive:true,errorOnExist:true,force:false});}
ipcMain.handle('retrovault:storage-info',async()=>{const p=await getDatabasePaths();return {userData:app.getPath('userData'),cache:app.getPath('cache'),database:p.root};});
ipcMain.handle('retrovault:choose-storage-path',async(_event,kind)=>{
 if(!['userData','cache','database'].includes(kind))throw new Error('Неизвестный тип хранилища');
 const result=await dialog.showOpenDialog({title:kind==='userData'?'Папка данных и настроек RetroVault':kind==='cache'?'Папка кэша RetroVault':'Папка базы данных RetroVault',properties:['openDirectory','createDirectory']});
 if(result.canceled||!result.filePaths[0])return {canceled:true};
 const destination=path.resolve(result.filePaths[0]);
 if(kind==='userData'){
  const source=app.getPath('userData');if(path.resolve(source)===destination)return {unchanged:true};
  for(const win of BrowserWindow.getAllWindows())await win.webContents.session.flushStorageData();
  if(pathsOverlap(source,destination))throw new Error('Нельзя размещать папку данных внутри старой папки или наоборот.');
  await copyFolderContents(source,destination);storagePaths={...storagePaths,userData:destination};
 }else if(kind==='cache'){
  const source=app.getPath('cache');if(path.resolve(source)===destination)return {unchanged:true};
  await fs.promises.mkdir(destination,{recursive:true});storagePaths={...storagePaths,cache:destination};
 }else{
  const current=await getDatabasePaths();if(path.resolve(current.root)===destination)return {unchanged:true};
  if(pathsOverlap(current.root,destination))throw new Error('Нельзя размещать новую базу внутри текущей папки или наоборот.');
  await copyFolderContents(current.root,destination);
  let config=await fs.promises.readFile(databaseConfigPath,'utf8');
  if(/^DatabasePath\s*=.*$/im.test(config))config=config.replace(/^DatabasePath\s*=.*$/im,'DatabasePath='+destination.replace(/\\/g,'/'));
  else config=config.replace(/\[DATABASE\]/i,'[DATABASE]\nDatabasePath='+destination.replace(/\\/g,'/'));
  await fs.promises.writeFile(databaseConfigPath,config,'utf8');
 }
 await fs.promises.mkdir(appDataRoot,{recursive:true});
 await fs.promises.writeFile(storageConfigPath,JSON.stringify(storagePaths,null,2),'utf8');
 setTimeout(()=>{app.relaunch();app.exit(0);},350);
 return {restartRequired:true,path:destination};
});
ipcMain.handle('retrovault:save-wiki-pdf',async(_event,{name,kind,filename,data})=>{if(typeof name!=='string'||!name.trim()||typeof data!=='string')throw new Error('Некорректные данные PDF');if(typeof filename!=='string'||filename!==path.basename(filename)||!/\.pdf$/i.test(filename))throw new Error('Недопустимое имя PDF');const p=await getDatabasePaths();await fs.promises.mkdir(p.wiki,{recursive:true});const safeName=name.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/\s+/g,'_').slice(0,90)||'Article';const target=safeName+'.pdf';const bytes=Buffer.from(data,'base64');if(bytes.length>50*1024*1024)throw new Error('PDF превышает 50 МБ');if(bytes.subarray(0,5).toString()!=='%PDF-')throw new Error('Файл не является PDF');await fs.promises.writeFile(path.join(p.wiki,target),bytes);const section=kind==='GAMES'?'GAMES':'CONSOLES';let source=await fs.promises.readFile(p.wikiIndex,'utf8').catch(()=> '# Article mapping.\n');let current='',lines=source.split(/\r?\n/),found=false;for(let i=0;i<lines.length;i++){const line=lines[i].trim();if(/^\[.+\]$/.test(line)){current=line.slice(1,-1).trim().toUpperCase();continue;}if(current===section&&line&&!line.startsWith('#')&&line.includes('=')){const ix=line.indexOf('=');if(line.slice(0,ix).trim().toLowerCase()===name.trim().toLowerCase()){lines[i]=name.trim()+' = '+target;found=true;}}}if(!found){let at=lines.findIndex(x=>x.trim().toUpperCase()==='['+section+']');if(at<0){if(lines.length&&lines[lines.length-1].trim())lines.push('');lines.push('['+section+']');at=lines.length-1;}let end=lines.findIndex((x,i)=>i>at&&/^\s*\[.+\]\s*$/.test(x));if(end<0)end=lines.length;lines.splice(end,0,name.trim()+' = '+target);}await fs.promises.writeFile(p.wikiIndex,lines.join('\n'),'utf8');return {filename:target};});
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


const UPDATE_REPO = 'GTXbox21/RetroVault';
const UPDATE_API = 'https://api.github.com/repos/' + UPDATE_REPO + '/releases/latest';
const PORTABLE_HELPER = "param([int]$ProcessId,[string]$Target,[string]$NewFile,[string]$Backup)\n$ErrorActionPreference = 'Stop'\ntry {\n  Wait-Process -Id $ProcessId -ErrorAction SilentlyContinue\n  Start-Sleep -Milliseconds 700\n  if (!(Test-Path -LiteralPath $Target)) { throw 'Original executable was not found.' }\n  if (!(Test-Path -LiteralPath $NewFile)) { throw 'Downloaded update was not found.' }\n  if (Test-Path -LiteralPath $Backup) { Remove-Item -LiteralPath $Backup -Force }\n  Move-Item -LiteralPath $Target -Destination $Backup\n  try { Move-Item -LiteralPath $NewFile -Destination $Target }\n  catch { Move-Item -LiteralPath $Backup -Destination $Target -Force; throw }\n  Start-Process -FilePath $Target\n  Start-Sleep -Seconds 3\n  Remove-Item -LiteralPath $Backup -Force -ErrorAction SilentlyContinue\n} catch {\n  if (!(Test-Path -LiteralPath $Target) -and (Test-Path -LiteralPath $Backup)) {\n    Move-Item -LiteralPath $Backup -Destination $Target -Force\n  }\n  if (Test-Path -LiteralPath $Target) { Start-Process -FilePath $Target }\n  $_ | Out-File -LiteralPath (Join-Path $env:TEMP 'RetroVault-update-error.txt') -Encoding utf8\n}";
function getHttpsBuffer(url, redirects = 5) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'RetroVault-Updater', 'Accept': 'application/vnd.github+json' } }, res => {
      if ([301,302,303,307,308].includes(res.statusCode) && res.headers.location && redirects > 0) {
        res.resume(); getHttpsBuffer(new URL(res.headers.location, url).toString(), redirects - 1).then(resolve, reject); return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('GitHub вернул HTTP ' + res.statusCode)); return; }
      const chunks=[]; res.on('data',c=>chunks.push(c)); res.on('end',()=>resolve(Buffer.concat(chunks))); res.on('error',reject);
    });
    req.setTimeout(30000,()=>req.destroy(new Error('Истекло время ожидания GitHub')));
    req.on('error',reject);
  });
}
function getPortableExePath() {
  const p=process.env.PORTABLE_EXECUTABLE_FILE;
  try { return p && fs.existsSync(p) ? path.resolve(p) : null; } catch { return null; }
}
function compareVersions(a,b) {
  const parse=v=>String(v||'').replace(/^v/i,'').split('.').slice(0,3).map(n=>Number.parseInt(n,10)||0);
  const x=parse(a),y=parse(b);
  for(let i=0;i<3;i++){if(x[i]>y[i])return 1;if(x[i]<y[i])return -1;} return 0;
}
async function getLatestPortableRelease() {
  const release=JSON.parse((await getHttpsBuffer(UPDATE_API)).toString('utf8'));
  if(release.draft||release.prerelease)throw new Error('Последний релиз не является стабильным.');
  const version=String(release.tag_name||'').replace(/^v/i,'');
  if(!/^\\d+\\.\\d+\\.\\d+$/.test(version))throw new Error('Некорректный номер версии релиза.');
  const filename='RetroVault-'+version+'-portable.exe';
  const exe=(release.assets||[]).find(a=>a.name===filename);
  const checksum=(release.assets||[]).find(a=>a.name===filename+'.sha256');
  if(!exe||!checksum)throw new Error('В релизе отсутствует portable EXE или файл SHA-256.');
  for(const asset of [exe,checksum]){
    const u=new URL(asset.browser_download_url);
    if(u.protocol!=='https:'||u.hostname!=='github.com'||!u.pathname.startsWith('/'+UPDATE_REPO+'/releases/download/'))throw new Error('Недопустимый адрес файла обновления.');
  }
  return {version,notes:String(release.body||''),publishedAt:release.published_at||null,exe,checksum};
}
ipcMain.handle('retrovault:check-updates',async()=>{
  const release=await getLatestPortableRelease();
  return {currentVersion:app.getVersion(),latestVersion:release.version,hasUpdate:compareVersions(release.version,app.getVersion())>0,
    portableSupported:!!getPortableExePath(),notes:release.notes,publishedAt:release.publishedAt,size:release.exe.size||0};
});
async function downloadUpdateAsset(url,destination,onProgress,redirects=5) {
  return new Promise((resolve,reject)=>{
    const req=https.get(url,{headers:{'User-Agent':'RetroVault-Updater','Accept':'application/octet-stream'}},res=>{
      if([301,302,303,307,308].includes(res.statusCode)&&res.headers.location&&redirects>0){
        res.resume();downloadUpdateAsset(new URL(res.headers.location,url).toString(),destination,onProgress,redirects-1).then(resolve,reject);return;
      }
      if(res.statusCode!==200){res.resume();reject(new Error('Не удалось скачать обновление: HTTP '+res.statusCode));return;}
      const total=Number(res.headers['content-length'])||0;let received=0;
      const hash=crypto.createHash('sha256');const out=fs.createWriteStream(destination);
      res.on('data',chunk=>{received+=chunk.length;hash.update(chunk);onProgress({received,total,percent:total?Math.min(100,Math.round(received/total*100)):null});});
      res.pipe(out);out.on('finish',()=>out.close(()=>resolve({sha256:hash.digest('hex'),size:received})));
      out.on('error',reject);res.on('error',reject);
    });
    req.setTimeout(120000,()=>req.destroy(new Error('Истекло время ожидания загрузки')));
    req.on('error',reject);
  });
}
ipcMain.handle('retrovault:install-update',async()=>{
  const target=getPortableExePath();
  if(!target)throw new Error('Не удалось определить путь к исходному portable EXE. Обновление отменено.');
  const release=await getLatestPortableRelease();
  if(compareVersions(release.version,app.getVersion())<=0)throw new Error('Новая версия не найдена.');
  const folder=path.dirname(target),tempFile=path.join(folder,'.RetroVault-update-'+release.version+'.exe');
  const backupFile=target+'.backup';
  const checksumText=(await getHttpsBuffer(release.checksum.browser_download_url)).toString('utf8');
  const expected=(checksumText.match(/\\b[a-f0-9]{64}\\b/i)||[])[0];
  if(!expected)throw new Error('Файл контрольной суммы повреждён.');
  try{
    const downloaded=await downloadUpdateAsset(release.exe.browser_download_url,tempFile,p=>{
      for(const win of BrowserWindow.getAllWindows())win.webContents.send('retrovault:update-progress',p);
    });
    if(downloaded.sha256.toLowerCase()!==expected.toLowerCase())throw new Error('Контрольная сумма не совпала. Обновление отклонено.');
  }catch(e){await fs.promises.rm(tempFile,{force:true}).catch(()=>{});throw e;}
  await fs.promises.writeFile(path.join(app.getPath('temp'),'RetroVault-updater-'+process.pid+'.ps1'),PORTABLE_HELPER,'utf8');
  const script=path.join(app.getPath('temp'),'RetroVault-updater-'+process.pid+'.ps1');
  const child=spawn('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',script,String(process.pid),target,tempFile,backupFile],
    {detached:true,stdio:'ignore',windowsHide:true});
  child.unref();
  setTimeout(()=>app.quit(),300);
  return {started:true,version:release.version};
});

function createWindow() {
  const win = new BrowserWindow({
    icon: path.join(__dirname,'assets','retrovault-icon.ico'),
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
      sandbox: true,
      webviewTag: true
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));
  const openInAppBrowser = (url) => { if (/^https?:\/\//i.test(url)) win.webContents.send('retrovault:open-browser', url); };
  win.webContents.setWindowOpenHandler(({ url }) => { openInAppBrowser(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (event, url) => { if (/^https?:\/\//i.test(url)) { event.preventDefault(); openInAppBrowser(url); } });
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
