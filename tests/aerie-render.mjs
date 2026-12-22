import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = process.env.SHOT_DIR || '.work/aerie'
mkdirSync(dir, { recursive: true })
const views = {
  start: [1080, 2906, 100, 0, -0.09, 11, 0],
  over: [1080, 2854, 101.03, 1.2, -0.29, 115, 1],
  fork: [1080, 2695, 101.13, 0.92, -0.13, 206, 1],
  seat: [779, 2550, 100, 1.57, -0.14, 309, 1],
  ladder: [1080, 2383, 100, 0, 0.39, 327, 2],
  cross: [1270, 2145, 99.86, Math.PI, 0.11, 462, 3],
  eye: [1590, 2014, 136, 0, 0.05, 518, 3],
  gaze: [1590, 2011, 136, 0, 0.1, 716, 3],
  echo: [960, 1623, 126, 0, -0.04, 852, 4],
  rope: [320, 1234, 108, 0, -0.16, 1060, 5],
  turn: [320, 1231, 108, 0, -0.14, 1062, 5, 0.54],
  north: [320, 1229, 108, 0, -0.06, 1066, 6],
  bars: [940, 775, 133, 0, 0.02, 1380, 6],
  quiet: [1200, 275, 111, -1.57, -0.13, 1585, 7],
  jump: [1200, 182, 111, 0, -0.53, 1620, 8],
  grip: [1080, 2376.46, 107, 0, 0.07, 330, 2, -1, 2.91],
  swing: [940, 761, 133.24, 0, 0.1, 1390, 6, 1, 3.7],
  reach: [940, 760, 133.18, 0, 0.24, 1391, 6, 1, 4.13],
  cloud: [1200, 179, 81, 0, -1.16, 1622, 8],
}
await shoot({ width: 1280, height: 720 }, async (page) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 2000))
  })
  await page.evaluate(async () => {
    await sceneData(21)
    s.nonce = 64
  })
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(views)) {
    const photo = await page
      .evaluate(([x, z, baseY, yaw, pitch, time, n, turn, age]) => {
        s.aerie = { time, turn: turn ?? (n >= 6 ? 1 : -1), beats: 0 }
        Object.assign(p, {
          x,
          z,
          yaw,
          pitch,
          baseY,
          transit: !!age,
          airRide: age ? { type: n === 2 ? 'climb' : 'traverse', seconds: n === 2 ? 6.2 : 7.8, age } : null,
        })
        s.done = Array.from({ length: n }, (_, i) => i + 1)
        state.t = time
        draw(time, 1.5)
        draw(time + 0.033)
        if (w.renderer.getContext().getError()) throw Error('WebGL ' + x)
        return expose(0.94)
      }, views[id])
      .catch((e) => {
        throw Error(e + ' ' + errors.join('\n'))
      })
    writeFileSync(dir + '/' + id + '.jpg', Buffer.from(photo, 'base64'))
    if (errors.length) throw Error(errors.join('\n'))
    console.log(id)
  }
})
