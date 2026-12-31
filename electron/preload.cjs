// Secure preload bridge exposing the typed window.bydDesktop contract
// consumed by src/services/platformBridge.ts.

const { contextBridge, ipcRenderer } = require('electron');

const platformMap = {
  win32: 'windows',
  darwin: 'macos',
  linux: 'linux',
};

contextBridge.exposeInMainWorld('bydDesktop', {
  platform: platformMap[process.platform] || 'linux',
  syncBlockRules: (payload) => ipcRenderer.invoke('byd:sync-rules', payload),
  getStatus: () => ipcRenderer.invoke('byd:get-status'),
  setAutoLaunch: (enabled) => ipcRenderer.invoke('byd:set-auto-launch', Boolean(enabled)),
  showMainWindow: () => ipcRenderer.send('byd:show-window'),
});
