const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dl', {
  settings: () => ipcRenderer.invoke('settings'),
  saveSettings: patch => ipcRenderer.invoke('save-settings', patch),
  chooseDir: current => ipcRenderer.invoke('choose-dir', current),
  info: url => ipcRenderer.invoke('info', url),
  download: opts => ipcRenderer.invoke('download', opts),
  cancel: () => ipcRenderer.invoke('cancel'),
  updateYtdlp: () => ipcRenderer.invoke('update-ytdlp'),
  ytdlpVersion: () => ipcRenderer.invoke('ytdlp-version'),
  reveal: file => ipcRenderer.invoke('reveal', file),
  openFile: file => ipcRenderer.invoke('open-file', file),
  version: () => ipcRenderer.invoke('app-version'),
  onProgress: fn => { ipcRenderer.removeAllListeners('progress'); ipcRenderer.on('progress', (_e, p) => fn(p)); }
});
