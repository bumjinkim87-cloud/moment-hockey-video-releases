const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const tools = require('./tools');

let win;
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function loadSettings() { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return {}; } }
function saveSettings(s) { try { fs.writeFileSync(settingsFile(), JSON.stringify(s)); } catch {} }

function createWindow() {
  win = new BrowserWindow({
    width: 760, height: 900, minWidth: 620, minHeight: 640,
    title: 'MOMENT HOCKEY DOWNLOADER', backgroundColor: '#f7fafc',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

ipcMain.handle('settings', () => {
  const s = loadSettings();
  if (!s.dir || !fs.existsSync(s.dir)) s.dir = app.getPath('downloads');
  return s;
});
ipcMain.handle('choose-dir', async (_e, current) => {
  const r = await dialog.showOpenDialog(win, { title: '영상을 저장할 폴더', defaultPath: current, properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null;
  saveSettings({ ...loadSettings(), dir: r.filePaths[0] });
  return r.filePaths[0];
});
ipcMain.handle('save-settings', (_e, patch) => saveSettings({ ...loadSettings(), ...patch }));

const wrap = fn => async (...a) => {
  try { return { ok: true, value: await fn(...a) }; } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
};
ipcMain.handle('info', wrap((_e, url) => tools.info(url)));
ipcMain.handle('download', wrap(async (e, opts) => {
  try {
    return await tools.download(opts, p => {
      if (p.pct != null) win.setProgressBar(p.pct / 100);
      e.sender.send('progress', p);
    });
  } finally { win.setProgressBar(-1); }
}));
ipcMain.handle('cancel', () => tools.cancel());
ipcMain.handle('update-ytdlp', wrap(() => tools.update()));
ipcMain.handle('ytdlp-version', wrap(() => tools.version()));
ipcMain.handle('reveal', (_e, file) => { if (file && fs.existsSync(file)) shell.showItemInFolder(file); });
ipcMain.handle('open-file', (_e, file) => { if (file && fs.existsSync(file)) shell.openPath(file); });
ipcMain.handle('app-version', () => app.getVersion());

// YouTube changes often, so keep yt-dlp current: quietly update at most once a day.
function dailyUpdate() {
  const s = loadSettings();
  if (s.lastUpdate && Date.now() - s.lastUpdate < 24 * 3600 * 1000) return;
  tools.update().then(r => { if (r.ok) saveSettings({ ...loadSettings(), lastUpdate: Date.now() }); }).catch(() => {});
}

app.whenReady().then(() => {
  createWindow();
  tools.prepare().then(dailyUpdate).catch(() => {});
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { tools.cancel(); app.quit(); });
