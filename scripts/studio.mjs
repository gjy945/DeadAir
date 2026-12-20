/* global p,state,options */
// 直接通过生产渲染器拍摄，用于游戏内的现场底片和预览影片。无专用调试接口。
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { serve } from '../server.mjs'
import { chrome, card, rendererFlags } from '../tests/graphics.mjs'
export async function shoot(viewport, callback, setup) {
  const { server, wss } = serve(0, '127.0.0.1')
  await once(server, 'listening')
  let browser
  const errors = []
  try {
    browser = await chromium.launch({ executablePath: chrome, headless: true, args: rendererFlags() })
    const page = await browser.newPage({ viewport })
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text().slice(0, 2000))
    })
    page.on('pageerror', (e) => errors.push(String(e.stack || e)))
    if (setup) await setup(page)
    await page.goto('http://127.0.0.1:' + server.address().port + '/addresses')
    await page.evaluate(
      async (quality) => {
        const { World } = await import('/world.js')
        const { layout, point, clear, len, tile, walkable } = await import('/levels.js')
        const { fieldState, rng } = await import('/districts.js')
        const { CameraRig } = await import('/motion.js')
        Object.assign(window, { layout, point, len, clear, tile, walkable, fieldState, rng, CameraRig })
        document.body.innerHTML =
          '<canvas id="view" style="position:fixed;inset:0;width:100%;height:100%"></canvas>'
        const gameView = document.querySelector('canvas')
        const w = new World(gameView)
        w.resize(quality)
        window.face = (p, o) => Math.atan2(p.x - o.x, p.z - o.z)
        window.sceneData = async (index, stage = -1, pos) => {
          const m = layout(index)
          m.setStage(stage)
          const p = {
            ...(pos || m.spawn),
            id: 1,
            yaw: 0,
            pitch: -0.021,
            ready: true,
            stamina: 0.91,
            gait: 0,
            low: false,
            sonar: true,
            light: false,
          }
          const s = {
            stage,
            open: stage === m.zones.length,
            field: fieldState(m.zones[stage]),
            clocks: [10, 2, 7],
            done: [],
            doors: [],
            power: [0, 1, 1, 0],
          }
          const state = {
            players: [p],
            enemy: { x: p.x, z: p.z - 7, yaw: 0, active: false, mode: 'walk' },
            echoes: [],
            s,
            tapes: 0,
            level: index,
          }
          const options = { motion: true, recording: true, bright: 1, quality, flicker: false, fov: 68 }
          Object.assign(window, { m, p, s, state, options })
          await w.load(m, p)
          await w.stream.warm(p)
          return m.l.title
        }
        window.draw = (t, dt = 1 / 30) => w.draw(p, state, t, dt, options)
        window.expose = (jpeg = 0.91) => gameView.toDataURL('image/jpeg', jpeg).split(',')[1]
        Object.assign(window, { w, gameView })
      },
      Number(process.env.QUALITY || 1),
    )
    console.log('GPU', await page.evaluate(card))
    await callback(page)
    if (errors.length) throw Error(errors.slice(-3).join('\n'))
  } finally {
    await browser?.close()
    wss.close()
    server.closeAllConnections()
    server.close()
  }
}
