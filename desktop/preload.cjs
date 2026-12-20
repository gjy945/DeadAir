const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('deadAirDesktop', {
  toggleFullscreen: () => ipcRenderer.send('toggle-fullscreen'),
})
