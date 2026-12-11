const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dryPenNative', {
  isElectron: true,
  saveTextFile: (opts) => ipcRenderer.invoke('drypen:save-text', opts),
  openTextFile: (opts) => ipcRenderer.invoke('drypen:open-text', opts),
  saveBinaryFile: (opts) => ipcRenderer.invoke('drypen:save-binary', opts),
  writeAutosave: (content) => ipcRenderer.invoke('drypen:write-autosave', { content }),
  readAutosave: () => ipcRenderer.invoke('drypen:read-autosave'),
  setFullscreen: (fullscreen) => ipcRenderer.invoke('drypen:set-fullscreen', { fullscreen }),
  onOpenFile: (cb) => {
    const handler = (_event, payload) => cb(payload);
    ipcRenderer.on('drypen:open-file', handler);
    return () => ipcRenderer.removeListener('drypen:open-file', handler);
  },
});
