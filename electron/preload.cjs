const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('estudio', {
  get: (k) => ipcRenderer.invoke('get', k),
  set: (k, v) => ipcRenderer.invoke('set', k, v),
  setSync: (k, v) => ipcRenderer.sendSync('setSync', k, v),
  del: (k) => ipcRenderer.invoke('del', k),
  saveFile: (n, c) => ipcRenderer.invoke('saveFile', n, c),
  yt: {
    connect: (id, secret) => ipcRenderer.invoke('yt:connect', id, secret),
    cancel: () => ipcRenderer.invoke('yt:cancel'),
    get: (url) => ipcRenderer.invoke('yt:get', url),
    request: (m, url, type, body) => ipcRenderer.invoke('yt:request', m, url, type, body),
    connectDrive: () => ipcRenderer.invoke('yt:connectDrive'),
    status: () => ipcRenderer.invoke('yt:status'),
    disconnect: (which) => ipcRenderer.invoke('yt:disconnect', which),
  },
  checkUpdate: () => ipcRenderer.invoke('upd:check'),
  installUpdate: () => ipcRenderer.invoke('upd:install'),
  onUpdateProgress: (cb) => { const f = (_, p) => cb(p); ipcRenderer.on('upd:progress', f); return () => ipcRenderer.removeListener('upd:progress', f) },
  notify: (t, b) => ipcRenderer.send('notify', t, b),
})
