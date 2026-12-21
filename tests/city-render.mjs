import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = '.work/city'
mkdirSync(dir, { recursive: true })
const scenes = {
  station: [150, 1556, 0, -0.04],
  road: [149, 1550, -1.69, 0.11],
  bus: [1547, 1021, -2.54, 0],
  passenger: [1552.61, 1029.2, 0, 0, 0.35],
  tower: [1220, 840, -0.34, 0.11, 9],
  lights: [826, 845, -1.23, 0.046],
  bridge: [1104, 840, -1.57, 0.21, 7.3],
  hound: [130, 1086, 3.1, -0.12],
  tunnel: [150, 116, 0, -0.15, -2.8],
  kiosk: [1034, 1553, 0.32, -0.085],
}
await shoot({ width: 1280, height: 720 }, async (page) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 980))
  })
  await page.evaluate(async () => {
    await sceneData(17)
    s.city = { clock: 12, z: 1032, dog: { x: 130, z: 1090, yaw: Math.PI }, line: 2, brake: 0 }
    m.cityState = s.city
  })
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(scenes)) {
    const photo = await page.evaluate(([x, z, yaw, pitch, baseY = 0]) => {
      const t = 12
      Object.assign(p, { x, z, yaw, pitch, baseY })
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
