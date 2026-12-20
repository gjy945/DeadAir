const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('deadAirDesktop', {
  quit: () => ipcRenderer.send('quit-game'),
  toggleFullscreen: () => ipcRenderer.send('toggle-fullscreen'),
})
