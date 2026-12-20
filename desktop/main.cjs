const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron')
const { once } = require('node:events')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
app.setName('DeadAir')
if (process.platform === 'win32') app.setAppUserModelId('DeadAir.Game')
app.commandLine.appendSwitch('force_high_performance_gpu')
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
let game, win
async function main() {
  const mode = process.env.DEADAIR_BENCHMARK
  const short = mode === 'verify'
  const bench = short || mode === '1'
  const { serve } = await import(pathToFileURL(path.join(__dirname, 'server.mjs')).href)
  for (let port = 1717; port <= 1727; port++) {
    game = serve(bench ? 0 : port, bench ? '127.0.0.1' : '0.0.0.0')
    try {
      await once(game.server, 'listening')
      break
    } catch (e) {
      game.server.close()
      if (e.code !== 'EADDRINUSE' || port === 1727) throw e
    }
  }
  Menu.setApplicationMenu(null)
  win = new BrowserWindow({
    icon: path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    width: short ? 800 : 1440,
    height: short ? 450 : 900,
    fullscreen: !short,
    autoHideMenuBar: true,
    backgroundColor: '#0e0e0c',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: !short,
      spellcheck: false,
    },
  })
  ipcMain.on('quit-game', (event) => {
    if (event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame) app.quit()
  })
  ipcMain.on('toggle-fullscreen', (event) => {
    if (event.sender === win.webContents) win.setFullScreen(!win.isFullScreen())
  })
  const gameOrigin = 'http://127.0.0.1:' + game.server.address().port
  win.webContents.session.setPermissionRequestHandler((contents, permission, grant, details) => {
    const trusted =
      contents === win.webContents &&
      contents.getURL().startsWith(gameOrigin + '/') &&
      details.isMainFrame !== false
    const mic = permission === 'media' && details.mediaTypes?.length === 1 && details.mediaTypes[0] === 'audio'
    grant(trusted && (mic || permission === 'pointerLock' || permission === 'fullscreen'))
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.on('before-input-event', (e, k) => {
    if (k.type === 'keyDown' && k.key === 'F11' && !k.isAutoRepeat) {
      e.preventDefault()
      win.setFullScreen(!win.isFullScreen())
    }
  })
  win.once('ready-to-show', () => {
    if (short) return
    win.show()
    win.focus()
  })
  if (bench) return require('./benchmark.cjs')(win, 'http://127.0.0.1:' + game.server.address().port, short)
  await win.loadURL('http://127.0.0.1:' + game.server.address().port + '/?desktop=1')
  if (process.env.DEADAIR_SMOKE === '1') {
    const { ready, renderer } = await win.webContents.executeJavaScript(`(()=>{
const gl=document.createElement('canvas').getContext('webgl2'),info=gl?.getExtension('WEBGL_debug_renderer_info')
return {ready:document.getElementById('buttons').children.length>0&&!!gl&&typeof window.deadAirDesktop?.toggleFullscreen==='function',renderer:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)}
})()`)
    console.log(JSON.stringify({ ready, fullscreen: win.isFullScreen(), renderer }))
    if (!ready || !win.isFullScreen()) return app.exit(1)
    const watchdog = setTimeout(() => app.exit(2), 4000)
    app.once('before-quit', () => {
      clearTimeout(watchdog)
      console.log('quit button verified')
    })
    await win.webContents.executeJavaScript(
      `document.querySelector('[data-a=quit]').click();document.querySelector('[data-a=confirmQuit]').click()`,
    )
  }
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (win) {
      win.restore()
      win.focus()
    }
  })
  app.on('window-all-closed', () => app.quit())
  app.on('before-quit', () => {
    game?.wss.clients.forEach((c) => c.terminate())
    game?.server.close()
  })
  app
    .whenReady()
    .then(main)
    .catch((e) => {
      if (process.env.DEADAIR_BENCHMARK === 'verify') console.error(e)
      else dialog.showErrorBox('失频 · 启动失败', e.message)
      app.exit(1)
    })
}
