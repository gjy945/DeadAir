// 只在选择独立测试入口后运行。复用正式渲染器，无存档写入，也不启动对局。
const { app, dialog } = require('electron')
const { mkdirSync, writeFileSync, readFileSync, readdirSync } = require('node:fs')
const { join } = require('node:path')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const run = promisify(execFile)

async function memory(pid) {
  if (!pid) return null
  try {
    if (process.platform === 'win32') {
      // 仅查询本游戏 GPU 进程。WDDM 不提供计数器时留空，不把系统共享内存当作独立显存。
      const query =
        "$p=Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory -ErrorAction Stop | Where-Object {$_.Name -like 'pid_" +
        Number(pid) +
        "_*'}; if($p){$d=($p|Measure-Object DedicatedUsage -Sum).Sum;$s=($p|Measure-Object SharedUsage -Sum).Sum;Write-Output (($d -as [long]).ToString()+','+($s -as [long]).ToString())}"
      const { stdout } = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', query], {
        windowsHide: true,
        timeout: 6500,
      })
      if (!/^\d+,\d+$/.test(stdout.trim())) return null
      return stdout
        .trim()
        .split(',')
        .map((n) => Math.round(Number(n) / 1048576))
    }
    if (process.platform === 'linux') {
      const clients = new Map()
      const root = '/proc/' + pid + '/fdinfo'
      for (const file of readdirSync(root)) {
        let data
        try {
          data = readFileSync(join(root, file), 'utf8')
        } catch {
          continue
        }
        const id = data.match(/drm-client-id:\s*(\d+)/)?.[1]
        if (!id) continue
        const kib = (k) =>
          Number(data.match(new RegExp('drm-(?:memory|resident)-' + k + ':\\s*(\\d+)', 'i'))?.[1] || 0)
        clients.set(id, [kib('vram'), kib('gtt')])
      }
      if (clients.size)
        return [0, 1].map((i) => Math.round([...clients.values()].reduce((s, a) => s + a[i], 0) / 1024))
    }
  } catch {}
  return null
}

async function prepare(short) {
  const { World } = await import('/world.js')
  const { layout, campaign } = await import('/levels.js')
  document.body.innerHTML =
    '<canvas style="position:fixed;inset:0;width:100%;height:100%"></canvas><output style="position:fixed;top:20px;left:24px;font:15px monospace;color:#fff2d2;background:#141309cf;padding:11px 14px"></output>'
  const view = document.querySelector('canvas')
  const output = document.querySelector('output')
  const w = new World(view)
  w.resize(1.5)
  const gl = w.renderer.getContext()
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const next = () =>
    new Promise((resolve) =>
      short ? setTimeout(() => resolve(performance.now()), 0) : requestAnimationFrame(resolve),
    )
  const pixel = new Uint8Array(4)
  window.testLevel = async (state, warm, count) => {
    const i = state.level
    const m = layout(i)
    m.setStage(state.s.stage)
    const p = state.players[0]
    const facing = p.yaw
    const options = { motion: true, recording: true, bright: 0.94, quality: 1.5, flicker: false, fov: 70 }
    const title = campaign.position(i) + 1 + '/' + campaign.order.length + '　' + m.l.title
    output.textContent = title + '　载入中'
    const start = performance.now()
    await w.load(m, p)
    await w.stream.warm(p)
    const loadMs = Math.round(performance.now() - start)
    for (let j = 0; j < warm; j++) {
      await next()
      w.draw(p, state, 5 + j / 60, 1 / 60, options)
    }
    output.textContent = title + '　电影 150%　' + view.width + ' × ' + view.height + '　Esc 退出'
    const times = []
    let last = await next()
    for (let j = 1; j <= count; j++) {
      p.yaw = facing + 0.295 * Math.sin((j * 2 * Math.PI) / count)
      w.draw(p, state, 6 + j / 60, 1 / 60, options)
      gl.readPixels(140, 120, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      const now = await next()
      times.push(now - last)
      last = now
    }
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error(title + ' 图形设备异常')
    times.sort((a, b) => a - b)
    const pct = (q) => +times[Math.ceil(q * count) - 1].toFixed(2)
    const fps = +((count * 1000) / times.reduce((s, t) => s + t, 0)).toFixed(1)
    output.textContent = title + '　' + fps + ' FPS　P95 ' + pct(0.95) + ' ms'
    return {
      title: m.l.title,
      fps,
      p50: pct(0.5),
      p95: pct(0.95),
      max: pct(1),
      loadMs,
      width: view.width,
      height: view.height,
    }
  }
  return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
}
module.exports = async function benchmark(win, base, short) {
  const contents = win.webContents
  win.webContents.on('before-input-event', (_, event) => {
    if (event.key === 'Escape') app.quit()
  })
  await win.loadURL(base + '/addresses')
  const gpu = await contents.executeJavaScript('(' + prepare.toString() + ')(' + Boolean(short) + ')')
  const samples = short ? 24 : 180,
    warm = short ? 8 : 42
  const dir = short ? process.cwd() : join(app.getPath('documents'), 'DeadAir')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'DeadAir-' + app.getVersion() + '-' + Date.now() + '.txt')
  const label = process.platform === 'win32' ? '专用 / 共享' : 'VRAM / GTT'
  const lines = [
    '失频 ' + app.getVersion() + '　电影 · 150%　' + new Date().toISOString(),
    short ? '隐藏窗口功能检查，计时不代表正常帧率' : '全屏摇镜测试',
    gpu,
    '每关预热 ' +
      warm +
      ' 帧，摇镜 ' +
      samples +
      ' 帧，每帧同步读取一个像素。显存为每关采样结束时的 GPU 进程读数，单位 MiB。',
    '关卡\t内部分辨率\tFPS\tP50 ms\tP95 ms\t最长帧 ms\t载入 ms\t' + label + ' MiB',
  ]
  // Scene-specific clocks, transit, tide and actors need a real initial state.
  // The benchmark owns its simulation and never touches a player's save.
  const { Game } = await import('./src/game.mjs')
  const { campaign } = await import('./public/levels.js')
  for (const level of campaign.order) {
    const game = new Game({ level, continuous: true, solo: true })
    game.reseed(1717)
    const player = game.add('测绘')
    game.input(player, { type: 'start' })
    game.input(player, { type: 'ready', level })
    const snapshot = JSON.stringify(game.snapshot())
    const row = await contents.executeJavaScript(
      'window.testLevel(' + snapshot + ',' + warm + ',' + samples + ')',
    )
    const mem = await memory(app.getAppMetrics().find((p) => p.type === 'GPU')?.pid)
    const line = [
      row.title,
      row.width + '×' + row.height,
      row.fps,
      row.p50,
      row.p95,
      row.max,
      row.loadMs,
      mem ? mem.join(' / ') : '不可用',
    ].join('\t')
    console.log(line)
    lines.push(line)
    writeFileSync(file, '\uFEFF' + lines.join('\r\n') + '\r\n')
  }
  console.log(file)
  if (!short)
    await dialog.showMessageBox(win, {
      type: 'info',
      title: '失频',
      message: campaign.order.length + ' 关画质测试完成',
      detail: '报告已保存在 ' + file,
      buttons: ['退出'],
    })
  app.quit()
}
