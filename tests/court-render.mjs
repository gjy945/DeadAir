import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Game } from '../src/game.mjs'
const g = new Game({ level: 22, solo: true, crossroads: true, continuous: true })
const views = {
  lure: [-12, -22, 0, 0, 0, 2],
  grasp: [-12, -24.32, 0, 0, -0.03, 2],
  start: [0, 21, 0, 0, 0.16, 0],
  entry: [0, 19, 0, Math.PI, 0, 1],
  wide: [-19, 19, 0, -0.75, 0.25, 2],
  desk: [15, 18, 0, -0.77, -0.25, 2],
  door: [-12, 22, 0, Math.PI, 0, 2],
  corridor: [-28, 27, 0, 0, 0.02, 2],
  dark: [0, -90, 4, 0, -0.02, 8],
  phone: [-3, -87, 1, -0.45, -0.07, 3],
  bridge: [-20, 12, 2, -1.57, -0.04, 4],
  clock: [-3, 12, 2, -0.245, -0.63, 4],
  cart: [-47, 20, 3, Math.PI / 2, 0, 6],
  shade: [-42, 23, 1, 1.45, -0.12, 3],
  upper: [2, -12, 5, Math.PI, -0.2, 9],
  print: [94, 0, 6, -Math.PI / 2, 0, 10],
  stairs: [8, 28, 0, 1.57, 0.17, 3],
  exit: [12, 29.4, 7, 0, 0, 12],
  window: [-20, -21, 0, 0, 0, 2],
}
const dir = process.env.SHOT_DIR || '.work/court'
mkdirSync(dir, { recursive: true })
await shoot({ width: 1280, height: 720 }, async (page) => {
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 1300))
  })
  await page.evaluate(async (q) => {
    await sceneData(22)
    s.court = q
    s.nonce = 88
  }, g.state.court)
  for (const key of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(views)) {
    const photo = await page.evaluate(([x, z, f, yaw, pitch, n]) => {
      Object.assign(p, { x: 160 + x, z: 160 + z, baseY: f * 4, yaw, pitch, grasp: z === -24.32 ? 0.75 : 0 })
      Object.assign(s.court, {
        open: n >= 3,
        time: 10 + n * 115,
        lights: n >= 8 ? 0 : 5,
        cart: n > 6 ? 1 : -1,
        blind: n > 9 ? 1 : 0,
      })
      s.open = n >= 12
      s.done = Array.from({ length: n }, (_, i) => i + 1)
      state.t = s.court.time
      draw(state.t, 1)
      draw(state.t + 0.033)
      if (w.renderer.getContext().getError()) throw Error('渲染错误')
      return expose(0.94)
    }, views[key])
    writeFileSync(dir + '/' + key + '.jpg', Buffer.from(photo, 'base64'))
    console.log(key)
  }
})
