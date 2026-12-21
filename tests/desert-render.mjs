import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = '.work/desert'
mkdirSync(dir, { recursive: true })
const scenes = {
  camp: [920, 1767, 0, -0.091, 22, 0],
  campNoon: [920, 1767, 0, -0.091, 137, 0],
  campNight: [920, 1767, 0, -0.091, 315, 0],
  dune: [782, 1695, 1.43, -0.08, 32, 1],
  compass: [268, 1493, 0, 0.025, 70, 1],
  sun: [360, 760, 0.93, -0.11, 32, 2],
  oasis: [354, 750, 1.02, -0.16, 141, 2],
  jars: [360, 754, 0, -0.24, 36, 2],
  dial: [1010, 1100, 0, 0.04, 123, 3],
  east: [1520, 1516, 0, -0.14, 23, 4],
  wind: [1670, 706, 0, -0.18, 265, 5],
  stars: [1240, 224, 0, 0.12, 310, 6],
  shrine: [447, 269, 0, -0.13, 130, 7],
  portal: [400, 135, 0, 0.12, 51, 8],
  storm: [920, 1767, 0, -0.091, 110, 1],
  spirit: [920, 1767, 0, -0.06, 108, 2],
}
await shoot({ width: 1280, height: 720 }, async (page) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 980))
  })
  await page.evaluate(async () => {
    await sceneData(19)
    window.sands = await import('/desert.js')
    s.nonce = 16
    s.desert = { time: 30, spirits: [], water: 3 }
  })
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(scenes)) {
    const photo = await page.evaluate(([x, z, yaw, pitch, t, n = 0]) => {
      const baseY = sands.ground(x, z)
      s.desert.time = t
      s.desert.spirits =
        t === 108
          ? [
              {
                id: 0,
                x: 920,
                z: 1761.5,
                baseY: sands.ground(920, 1761.5),
                mode: 'hunt',
                yaw: Math.PI,
                live: true,
              },
            ]
          : []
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
