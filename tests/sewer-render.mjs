import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Game } from '../src/game.mjs'
import { at } from '../public/sewer.js'
const g = new Game({ level: 29, continuous: true, solo: true })
const shots = {
  entry: [20, 104, 0, 0, -0.18, false],
  rope: [20, 95.2, 0, 0, -0.18, true],
  shaft: [20, 104.9, 0, 0, -0.24, true],
  turn: [20, 85.2, 1, -0.22, -0.06, true],
  tool: [34, 73.1, 1, 0.22, -0.19, true],
  grate: [17.32, 62, 2, Math.PI / 2, -0.06, true],
  eyes: [34, 64.79, 2, 0, -0.06, false],
  rush: [25, 42, 3, -Math.PI / 2, -0.16, true],
  float: [62, 29.37, 4, Math.PI + 0.36, -0.27, true],
  rat: [78, 64.57, 6, -0.09, -0.32, true],
  pipes: [58, 84, 7, Math.PI - 0.28, -0.12, true],
  raft: [58, 95, 8, -2.85, -0.24, true],
  bend: [91, 95, 9, 0.18, -0.16, true],
  sieve: [109, 57.85, 10, -0.22, -0.26, true],
  steam: [94, 22.8, 12, -0.08, -0.05, true],
  hook: [94, 17.9, 12, -0.34, 0.1, true],
  dog: [100, 79.25, 9, 0, -0.07, true],
  workshop: [71, 3.31, 13, 0, -0.07, true],
  valve: [71.35, 2.66, 13, -1.29, -0.13, true],
  exit: [71, 2.73, 14, 0, -0.13, true],
}
const png = process.env.LOSSLESS === '1',
  dir = process.env.SHOT_DIR || '.work/sewer/first'
mkdirSync(dir, { recursive: true })
await shoot({ width: png ? 1920 : 1280, height: png ? 1080 : 720 }, async (page) => {
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 1100))
  })
  await page.evaluate(async (q) => {
    await sceneData(29)
    s.sewer = q
    s.nonce = 613
  }, g.state.sewer)
  for (const key of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(shots)) {
    const [x, z, n, yaw, pitch, light] = shots[key],
      a = { ...at(x, z), yaw, pitch, light, low: z >= 3.4 }
    const frame = await page.evaluate(
      ([a, n, png]) => {
        Object.assign(p, { lean: 0, sway: 0 }, a)
        s.done = Array.from({ length: n }, (_, i) => i + 1)
        s.open = n === 14
        state.t = s.sewer.time = n * 96 + 1.13
        draw(state.t, 1)
        draw(state.t + 0.033, 0.033)
        if (w.renderer.getContext().getError()) throw Error('WebGL 错误')
        return png ? gameView.toDataURL().split(',')[1] : expose(0.95)
      },
      [a, n, png],
    )
    writeFileSync(dir + '/' + key + (png ? '.png' : '.jpg'), Buffer.from(frame, 'base64'))
    console.log(key)
  }
})
