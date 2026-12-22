import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Game } from '../src/game.mjs'
import { sites, place } from '../public/coast.js'
const g = new Game({ level: 23, continuous: true, solo: true })
const views = {
  start: [0, 0, 3.4, 0, -0.09],
  shore: [0, -5, -11, -1.13, -0.062],
  sand: [0, 2, -10, -0.34, -0.52],
  sun: [0, 10, -8, 0.44, 0.055],
  canopy: [0, 2, -1, -2.4, 0.21],
  pillars: [1, 4, 3, 0.06, 0.067],
  villa: [2, -8, -22, -2.69, 0.02],
  interior: [2, 0, -2, Math.PI, -0.09],
  bed: [2, 5.7, 3.7, -0.48, -0.1],
  bay: [3, 1.6, 2, 0.48, -0.29],
  net: [4, 0, 3.1, 0, -0.37],
  escape: [4, 0, -6, 0, -0.36, 9],
  swim: [4, 0, -25.5, 0, -0.43, 28.2],
  yacht: [5, 0, 2, -0.49, 0.02],
  hotel: [6, 8, -17, 2.62, 0.073],
  forest: [7, 0, -6, Math.PI, 0.05],
  relay: [8, 2, -6, 2.82, 0.1],
  orchard: [9, 0, 3, 0, -0.35],
  tape: [10, 1, -1, 2.9, -0.15],
  mast: [11, 0, 5, 0, -0.083],
  exit: [12, 0, 8, 0, 0.045],
}
const lossless = process.env.LOSSLESS === '1'
const dir = process.env.SHOT_DIR || '.work/coast'
mkdirSync(dir, { recursive: true })
await shoot({ width: 1280, height: 720 }, async (page) => {
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(m.text().slice(0, 1800))
    }
  })
  await page.evaluate(async (q) => {
    await sceneData(23)
    s.coast = q
    s.nonce = 88
  }, g.state.coast)
  for (const key of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(views)) {
    const [n, x, z, yaw, pitch, swim = 0] = views[key],
      a = sites[n]
    const data = await page.evaluate(
      ([pos, n, swim, png]) => {
        Object.assign(p, pos)
        Object.assign(s.coast, { time: n * 120 + 0.15, doors: 1 << n })
        s.coast.freed = swim ? s.coast.time - swim / 0.88 : -1
        if (swim) n++
        s.open = n >= 12
        s.done = Array.from({ length: n }, (_, i) => i + 1)
        state.t = s.coast.time
        draw(state.t, 1)
        draw(state.t + 0.033)
        if (w.renderer.getContext().getError()) throw Error('渲染错误')
        return {
          photo: png ? gameView.toDataURL('image/png').split(',')[1] : expose(0.94),
          dir: w.stream.sun.toArray(),
          calls: w.renderer.info.render.calls,
        }
      },
      [{ ...place(a.x + x, a.z + z), yaw, pitch }, n, swim, lossless],
    )
    writeFileSync(dir + '/' + key + (lossless ? '.png' : '.jpg'), Buffer.from(data.photo, 'base64'))
    console.log(key, data.dir, data.calls)
  }
  if (errors.length) throw Error(errors[0].slice(0, 500))
})
