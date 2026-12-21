import { shoot } from '../scripts/studio.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
const dir = '.work/field'
mkdirSync(dir, { recursive: true })
const scenes = {
  track: [455, 1129, 1.33, -0.18],
  approach: [619, 1206, -0.33, -0.08],
  edge: [598, 1174, -0.83, -0.07],
  barn: [1091, 343, -0.13, -0.035],
  shed: [153.5, 981, -0.14, -0.18],
  inside: [1093.5, 326, -0.07, -0.13],
  rotor: [130, 217, -0.13, 0.26],
  lake: [614, 376, 0.24, -0.16],
  bank: [640, 416, 3.03, -0.21],
  mud: [622, 1198, -0.21, -0.32],
  dock: [610, 370.35, 0.02, -0.64],
  sun: [1083, 340, -0.59, 0.06],
  yard: [611, 1198, -1.15, -0.08],
  silos: [1066, 1054, -0.09, 0.19],
  cinema: [837, 82, 0.05, -0.05],
  audio: [252, 721, -0.24, -0.1],
}
await shoot({ width: 1280, height: 720 }, async (page) => {
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 1600))
  })
  await page.evaluate(async () => {
    await sceneData(15)
    s.nonce = 30255
    s.farm = { vane: 1 }
    m.fieldState = s.farm
  })
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(scenes)) {
    const photo = await page.evaluate(([x, z, yaw, pitch]) => {
      Object.assign(p, { x, z, yaw, pitch })
      s.farm.shed = true
      s.farm.barn = z < 340
      state.t = 29
      draw(29, 1.5)
      draw(29.033)
      if (w.renderer.getContext().getError()) throw Error('WebGL ' + x)
      return expose(0.94)
    }, scenes[id])
    writeFileSync(dir + '/' + id + '.jpg', Buffer.from(photo, 'base64'))
    console.log(id)
  }
})
