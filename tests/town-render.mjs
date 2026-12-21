import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = '.work/town'
mkdirSync(dir, { recursive: true })
const scenes = {
  piano: [220, 1441.58, 0.78, -0.18, 16],
  mirror: [1132, 807.34, 0, 0.03, 20],
  photo: [702, 1591.94, 0, -0.46, 20],
  radio: [1190, 1416.23, 0, -0.33, 86],
  wheels: [710, 210, -0.54, 0.34, 30],
  alley: [692, 1594, 0.34, -0.085, 203],
  day: [702, 1608, 0, -0.06, 36],
  night: [702, 1608, 0, -0.06, 206],
  door: [689, 1590, 0.31, -0.02, 140],
  inside: [687, 1584.65, 0.32, -0.23, 147],
  bridge: [702, 561, 0, 0.35, 19],
  gate: [702, 241, 0, 0.23, 53],
  ride: [697, 216, 0.43, 0.09, 78],
  king: [702, 138, 0, 0.1, 80],
  close: [702, 1594, 0, -0.33, 30],
  sky: [205, 1016, -0.54, 0.14, 95],
  robot: [694, 205, 0.57, -0.15, 96],
  toy: [682, 1600, 0, -0.06, 190],
}
await shoot({ width: 1280, height: 720 }, async (page) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 980))
  })
  await page.evaluate(async () => {
    await sceneData(16)
    const { ground } = await import('/town.js')
    window.ground = ground
    s.town = {
      doors: [0],
      size: 1,
      bridge: true,
      actors: [
        { x: 682, z: 1596, baseY: 0, yaw: 0, mode: 'walk' },
        null,
        null,
        null,
        null,
        null,
        { x: 690, z: 202, baseY: 132, yaw: 0.8, guard: true, mode: 'walk' },
      ],
    }
    m.townState = s.town
  })
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(scenes)) {
    const photo = await page.evaluate(([x, z, yaw, pitch, t]) => {
      Object.assign(p, { x, z, yaw, pitch, baseY: ground(x, z) })
      s.done = z < 240 ? [1, 2, 3, 4, 5, 6, 7, 8] : []
      s.town.night = t > 180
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
