import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Game } from '../src/game.mjs'
import { posts, place } from '../public/island.js'
const g = new Game({ level: 24, continuous: true, solo: true })
const views = {
  start: [0, 0, 4, 0, -0.04],
  moon: [0, 0, 8, -0.17, 0.145],
  wreck: [0, 1, -4, 2.94, 0.15],
  surf: [0, 21, 26, 2.41, 0.12],
  stones: [2, -2, 7, 0.13, 0.08],
  cannon: [1, 6, 5, 0.88, 0.04],
  light: [12, 4, 44, 0.035, 0.28, 2.24],
  fence: [7, -6, 7, -0.47, -0.02],
  tomb: [8, 3, 7, 0.44, 0],
  crew: [9, 0.7, 7, 0.14, -0.1],
  anchor: [4, -2, -6, 3.08, -0.2],
  well: [9, 8, 5, 1.41, 0.04],
  hand: [10, -1, -3, -3, -0.36],
  intercept: [11, -7, 0, -1.53, 0.24],
  out: [13, 0, 8, 0, 0.046],
}
const lossless = process.env.LOSSLESS === '1'
const dir = process.env.SHOT_DIR || '.work/island'
mkdirSync(dir, { recursive: true })
await shoot({ width: lossless ? 1920 : 1280, height: lossless ? 1080 : 720 }, async (page) => {
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(m.text().slice(0, 1800))
    }
  })
  await page.evaluate(async (q) => {
    await sceneData(24)
    s.island = q
    s.nonce = 88
  }, g.state.island)
  for (const key of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(views)) {
    const [n, x, z, yaw, pitch, sweep = 0] = views[key],
      a = posts[n]
    const data = await page.evaluate(
      ([pos, n, sweep, png]) => {
        Object.assign(p, pos)
        Object.assign(s.island, { time: n * 120 + 0.15, angle: sweep || 0.52, ruined: n === 13 })
        if (n === 9) Object.assign(s.island.shades[8], { x: 1015, z: 757, baseY: 7.7, yaw: Math.PI })
        s.open = n >= 13
        s.done = Array.from({ length: n }, (_, i) => i + 1)
        state.t = s.island.time
        draw(state.t, 1)
        draw(state.t + 0.033)
        if (w.renderer.getContext().getError()) throw Error('渲染错误')
        return {
          photo: png ? gameView.toDataURL('image/png').split(',')[1] : expose(0.94),
          dir: w.stream.sun.toArray(),
          calls: w.renderer.info.render.calls,
        }
      },
      [{ ...place(a.x + x, a.z + z), yaw, pitch }, n, sweep, lossless],
    )
    writeFileSync(dir + '/' + key + (lossless ? '.png' : '.jpg'), Buffer.from(data.photo, 'base64'))
    console.log(key, data.dir, data.calls)
  }
  if (errors.length) throw Error(errors[0].slice(0, 500))
})
