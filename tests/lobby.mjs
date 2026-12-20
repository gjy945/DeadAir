/* global world */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { serve } from '../server.mjs'
import { chrome, card, rendererFlags } from './graphics.mjs'
const dir = process.env.SHOT_DIR || '.work/lobby'
mkdirSync(dir, { recursive: true })
const { server } = serve(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, args: rendererFlags() })
const cameras = [
  ['entry', 24.7, 35.1, 0, -0.025],
  ['floor', 24.5, 31.85, -0.52, -0.75],
  ['light', 24.55, 33.42, -0.32, 0.33],
  ['corner', 24.7, 26.7, 0.31, -0.04],
  ['receiver', 27.92, 30.75, -0.79, -0.11],
]
const errors = []
const result = {
  cameras,
  frames: Number(process.env.FRAMES || 90),
  quality: 1.25,
  viewport: { width: 1440, height: 810 },
}
function memory(pid) {
  const info = '/proc/' + pid + '/fdinfo/'
  const domains = {},
    clients = new Set()
  for (const fd of readdirSync(info)) {
    let text
    try {
      text = readFileSync(info + fd, 'utf8')
    } catch {
      continue
    }
    const id = text.match(/drm-client-id:\s*(\d+)/)?.[1]
    if (!id || clients.has(id)) continue
    clients.add(id)
    for (const [, key, size] of text.matchAll(/drm-(memory-\w+|resident-\w+):\s*(\d+) KiB/g))
      domains[key] = (domains[key] || 0) + Number(size)
  }
  return domains
}
try {
  const page = await browser.newPage({ viewport: result.viewport })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text().slice(0, 650))
  })
  await page.goto('http://127.0.0.1:' + server.address().port + '/addresses')
  const cdp = await browser.newBrowserCDPSession()
  const gpu = (await cdp.send('SystemInfo.getProcessInfo')).processInfo.find((p) => p.type === 'GPU')?.id
  result.idleKiB = gpu ? memory(gpu) : {}
  result.bake = await page.evaluate(async (quality) => {
    const { World } = await import('/world.js'),
      { layout } = await import('/levels.js'),
      { lighting } = await import('/surfaces.js'),
      { terrain } = await import('/terrain.js')
    document.body.innerHTML = '<canvas id="view" style="position:fixed;inset:0"></canvas>'
    const w = (window.world = new World(document.querySelector('canvas')))
    w.resize(quality)
    const map = layout(0)
    const calls = []
    const env = lighting(map)
    terrain(
      map,
      {
        ...env,
        bake: (...args) => {
          calls.push(args)
          return [1, 1, 1]
        },
      },
      map.chunks.get(1025),
    )
    const passes = []
    for (let n = 0; n < 7; n++) {
      const fresh = lighting(map)
      const start = performance.now()
      for (const args of calls) fresh.bake(...args)
      passes.push(+(performance.now() - start).toFixed(2))
    }
    const start = performance.now()
    await w.load(map)
    return { samples: calls.length, passes, loadMs: Math.round(performance.now() - start) }
  }, result.quality)
  result.renderer = await page.evaluate(card)
  result.views = []
  for (const camera of cameras) {
    const data = await page.evaluate(
      async ({ camera, frames, quality }) => {
        const [name, x, z, yaw, pitch] = camera
        const w = world,
          rt = w.renderer,
          gl = rt.getContext()
        const p = {
          id: 1,
          x,
          z,
          yaw,
          pitch,
          low: false,
          gait: 0,
          stamina: 1,
          light: false,
          ready: true,
          bag: Array(12).fill(null),
          slot: 0,
          taken: 0,
        }
        const state = {
          t: 5,
          s: { stage: -1, done: [], clocks: [2, 3, 12], field: { used: [] } },
          enemy: { x: 8, z: 8, active: false, mode: 'walk', yaw: 0 },
          tapes: 0,
          players: [p],
          echoes: [],
        }
        const opt = { quality, motion: true, flicker: false, recording: true, bright: 0.94, fov: 70 }
        const draw = () => w.draw(p, state, 5, 1 / 60, opt)
        const wait = () => new Promise((r) => requestAnimationFrame(r))
        const sync = () => gl.readPixels(100, 100, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
        for (let i = 0; i < 26; i++) {
          await wait()
          draw()
        }
        sync()
        const start = performance.now()
        let prev = start
        const deltas = []
        for (let i = 0; i < frames; i++) {
          await wait()
          draw()
          const now = performance.now()
          deltas.push(now - prev)
          prev = now
        }
        sync()
        return {
          name,
          fps: +((1000 * frames) / (performance.now() - start)).toFixed(1),
          p95: +deltas.sort((a, b) => a - b)[Math.floor(frames * 0.95)].toFixed(1),
          buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
          pos: w.camera.position.toArray(),
          rotation: w.camera.rotation.toArray(),
        }
      },
      { camera, frames: result.frames, quality: result.quality },
    )
    data.gpuKiB = gpu ? memory(gpu) : {}
    result.views.push(data)
    await page.screenshot({ path: dir + '/' + data.name + '.jpg', quality: 96 })
    if (errors.length) throw Error(errors[0])
  }
  writeFileSync(dir + '/profile.json', JSON.stringify(result, null, 2) + '\n')
  console.log(
    result.renderer,
    result.bake,
    result.views.map((v) => [v.name, v.fps, v.p95]),
    result.views[0].gpuKiB,
  )
} finally {
  await browser.close()
  server.close()
}
