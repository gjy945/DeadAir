import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = '.work/airport'
mkdirSync(dir, { recursive: true })
const scenes = {
  claim: [200, 1515, 0, -0.06],
  bags: [199, 1504, 0, -0.19],
  luggage: [209, 1504, 0.96, -0.18],
  ticket: [550, 1502, 0, -0.02],
  flight: [1068, 1497, 0, 0, 0, 2],
  escalator: [1099, 1478, -0.1, 0.14, 0, 3],
  hub: [1100, 912, 0, 0, 5.4, 4],
  counter: [180, 897, 0, 0, 5.4, 4],
  plane: [180, 202, 0, -0.01, 5.4, 5],
  stamp: [2020, 224, 0, -0.35, 5.4, 7],
  lounge: [2020, 220, 3.14, -0.05, 5.4, 7],
  gate: [1100, 215, 0, 0, 5.4, 8],
  bridge: [1100, 192, 0, 0.02, 5.4, 9],
  walk: [702, 1500, -1.57, 0, 0, 2],
}
await shoot({ width: 1280, height: 720 }, async (page) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 980))
  })
  await page.evaluate(async () => {
    await sceneData(18)
    s.airport = (await import('/airport.js')).manifest(33)
    s.airport.time = 13
    s.airport.count = 796
  })
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(scenes)) {
    const photo = await page.evaluate(([x, z, yaw, pitch, baseY = 0, n = 0]) => {
      const t = 12
      Object.assign(p, { x, z, yaw, pitch, baseY })
      s.done = Array.from({ length: n }, (_, i) => i + 1)
      state.t = t
      draw(t, 1.5)
      draw(t + 0.033)
      if (w.renderer.getContext().getError()) throw Error('WebGL ' + x)
      return expose(0.94)
    }, scenes[id])
    writeFileSync(dir + '/' + id + '.jpg', Buffer.from(photo, 'base64'))
    if (errors.length) throw Error(errors.join('\n'))
    console.log(id)
  }
})
