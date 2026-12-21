import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = process.env.SHOT_DIR || '.work/summit'
mkdirSync(dir, { recursive: true })
const views = {
  start: [860, 3367, 0, -0.07, 10, 0],
  trail: [835, 3338, 0.82, 0.12, 74, 1],
  probe: [360, 2931, 0, -0.13, 200, 1],
  crossing: [1120, 2512, 0, -0.13, 389, 3],
  chasm: [1120, 2499, 1.43, -0.48, 392, 3],
  anchor: [1120, 2524, 0, -0.26, 404, 2],
  pass: [440, 2128, 0, 0.12, 650, 3],
  wave: [427, 2121, -0.83, 0.06, 700, 3, 8],
  tent: [1160, 1718, 0.53, -0.07, 838, 4],
  dog: [1160, 1714, 0.3, -0.12, 842, 4, -1, true],
  ice: [510, 1275, 0, 0.055, 1088, 5],
  peak: [1110, 864, -0.54, 0.4, 1350, 6],
  radio: [590, 466, 0, 0.07, 1480, 7],
  cloud: [790, 170, 0, -0.11, 1580, 8],
  blizzard: [860, 3367, 0, -0.07, 1900, 1],
}
await shoot({ width: 1280, height: 720 }, async (page) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 1600))
  })
  await page.evaluate(async () => {
    await sceneData(20)
    window.mountain = await import('/summit.js')
    s.nonce = 178
  })
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(views)) {
    const photo = await page
      .evaluate(([x, z, yaw, pitch, t, n, slide = -1, dog = false]) => {
        s.summit = {
          time: t,
          slide,
          dial: 145,
          dog: dog
            ? { x: 1158.3, z: 1709, baseY: mountain.footing(1158.3, 1709), mode: 'hunt', yaw: 3.32 }
            : null,
        }
        Object.assign(p, { x, z, yaw, pitch, baseY: mountain.footing(x, z) })
        s.done = Array.from({ length: n }, (_, i) => i + 1)
        state.t = t
        draw(t, 1.5)
        draw(t + 0.033)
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
