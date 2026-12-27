/* global layout */
// 统计实际 WebGL 绘制。开局固定路线与同屏压力场景分开，统计不包含首次编译和角色装载。
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { Game } from '../src/game.mjs'
import { serve } from '../server.mjs'
import { chrome, card, rendererFlags } from './graphics.mjs'

const { server } = serve(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, headless: true, args: rendererFlags() })
const viewport = { width: Number(process.env.WIDTH || 1280), height: Number(process.env.HEIGHT || 720) }
const frames = Number(process.env.FRAMES || 45)
const levels = process.argv.slice(2).map(Number)
if (!levels.length) levels.push(0, 1, 2, 3, 4, 5, 6, 7, 8, 9)
const errors = []
try {
  const page = await browser.newPage({ viewport })
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text().slice(0, 800))
  })
  page.on('pageerror', (m) => errors.push(m.message))
  await page.goto('http://127.0.0.1:' + server.address().port + '/addresses')
  await page.evaluate(async () => {
    const { World } = await import('/world.js')
    window.layout = (await import('/levels.js')).layout
    document.body.innerHTML =
      '<canvas id="view" style="position:fixed;inset:0;width:100%;height:100%"></canvas>'
    window.world = new World(document.querySelector('canvas'))
    window.world.renderer.info.autoReset = false
  })
  console.log(JSON.stringify({ backend: await page.evaluate(card), viewport, frames }))
  for (const index of levels) {
    const game = new Game({ level: index, solo: true })
    game.add('压测')
    game.input(game.players[0], { type: 'start', level: index })
    game.input(game.players[0], { type: 'ready', level: index })
    game.reseed(1717)
    const data = await page.evaluate(
      async ({ index, frames, modes, initial }) => {
        const map = layout(index),
          w = window.world,
          rt = w.renderer
        const begin = performance.now()
        w.resize(Number(modes[0].split('-')[1]))
        await w.load(map)
        const ms = performance.now() - begin
        const p = {
          ...map.spawn,
          id: 1,
          yaw: 0,
          pitch: -0.01,
          low: false,
          light: index !== 2 && index !== 0 && index !== 9,
          ready: true,
          gait: 2,
          stamina: 0.85,
        }
        const state = {
          s: initial,
          enemy: { x: p.x, z: p.z - 4.9, yaw: 0, active: false, mode: 'hunt' },
          tapes: 0,
          players: [p],
          echoes: [],
        }
        const options = { motion: true, flicker: false, bright: 0.94, fov: 70, quality: 1 }
        const gl = rt.getContext()
        const wait = () => new Promise((resolve) => requestAnimationFrame(resolve))
        const flush = () => gl.readPixels(280, 188, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
        const samples = []
        const q = (a, v) => a.slice().sort((a, b) => a - b)[Math.min(a.length - 1, Math.floor(a.length * v))]
        let t = 0
        for (const mode of modes) {
          const stress = mode.includes('crowd')
          options.quality = Number(mode.split('-')[1])
          w.resize(options.quality)
          await w.qualityReady
          state.enemy.active = true
          state.players = [p]
          state.echoes = []
          if (stress) {
            for (let k = 0; k < 3; k++) {
              state.players.push({
                ...p,
                x: p.x + 0.72 * (k - 1),
                z: p.z - 2.15 - k * 0.48,
                yaw: Math.PI + 0.25 * k,
                id: k + 2,
                name: '夜班 ' + k,
                light: k === 0,
              })
              state.echoes.push({ ...state.enemy, x: p.x + (k - 1) * 0.89, z: p.z - 4.72 - k * 0.74 })
            }
          }
          const draw = () => {
            rt.info.reset()
            p.yaw = Math.sin(t * 1.89) * 0.178
            p.z = map.spawn.z + 0.359 * Math.sin(t * 1.16)
            state.enemy.x = p.x + 0.43 * Math.cos(t)
            state.enemy.z = p.z - 4.19 + 0.72 * Math.sin(t * 2.47)
            w.draw(p, state, t, 1 / 30, options)
            t += 1 / 30
          }
          for (let i = 0; i < 10; i++) {
            await wait()
            draw()
          }
          flush()
          const start = performance.now()
          let last = start
          const deltas = []
          for (let k = 0; k < frames; k++) {
            await wait()
            draw()
            const time = performance.now()
            deltas.push(time - last)
            last = time
          }
          flush()
          const fps = (frames * 1000) / (performance.now() - start)
          const { calls, triangles } = rt.info.render
          samples.push({
            mode,
            fps: +fps.toFixed(1),
            median: +q(deltas, 0.5).toFixed(1),
            p95: +q(deltas, 0.95).toFixed(1),
            calls,
            triangles,
          })
          if (gl.isContextLost()) throw Error('WebGL 上下文中断')
        }
        return {
          level: map.l.title,
          load: Math.round(ms),
          samples,
          terrainMB: +(w.stream.bytes / 1e6).toFixed(1),
        }
      },
      { index, frames, initial: game.state, modes: (process.env.MODES || 'solo-1,solo-0.8,crowd-1').split(',') },
    )
    console.log(JSON.stringify(data))
    if (errors.length) throw Error(errors[0])
  }
} finally {
  await browser.close()
  server.close()
}
