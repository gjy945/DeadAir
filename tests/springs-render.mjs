import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Game } from '../src/game.mjs'
import { place, angleAt, axis, reef, seam, warmLine, low } from '../public/springs.js'
const g = new Game({ level: 28, continuous: true, solo: true })
const shots = {
  entry: [0, 0, -0.23, 0],
  book: [3.75, 0, -0.47, 0, -1],
  bath: [11, 1, -0.12],
  pool: [14, 2, 0.053, -0.68],
  ropes: [17, 2, 0.18, 0.14, 1.2],
  crawl: [115, 3, -0.084],
  divide: [296, 3, -0.046],
  flask: [334, 3, -0.15, 7, 7],
  river: [623, 4, -0.18, warmLine(623), warmLine(632)],
  lens: [986, 5, 0.035],
  steam: [1344, 6, -0.15],
  cavern: [1580, 7, -0.08],
  reef: [1732, 8, 0.08, reef(1732), reef(1741)],
  ledge: [1916, 8, -0.09, reef(1916), reef(1922)],
  window: [2255, 9, 0.41],
  climb: [2450, 10, 0.27],
  vanished: [2644, 11, -0.12],
  plain: [2691, 11, -0.15],
  fault: [3024, 11, -0.24, seam(3024), seam(3033)],
  cup: [3245, 12, -0.23],
  exit: [3263, 13, -0.085],
}
const png = process.env.LOSSLESS === '1',
  dir = process.env.SHOT_DIR || '.work/springs/first'
mkdirSync(dir, { recursive: true })
await shoot({ width: png ? 1920 : 1280, height: png ? 1080 : 720 }, async (page) => {
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 1100))
  })
  await page.evaluate(async (q) => {
    await sceneData(28)
    s.springs = q
    s.nonce = 613
  }, g.state.springs)
  for (const key of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(shots)) {
    const [d, n, pitch, x = 0, tx = 0] = shots[key],
      a = place(d, x)
    const target =
      key === 'book' ? 6 : key === 'lens' ? 992 : key === 'ledge' ? 1922 : key === 'flask' ? 338 : d + 9
    a.yaw = Math.atan2(a.x - axis(target) - tx, target - d)
    if (key === 'vanished') a.yaw = Math.PI
    a.pitch = pitch
    a.low = low(d) > 0.8
    const frame = await page.evaluate(
      ([a, n, png]) => {
        Object.assign(p, { lean: 0, sway: 0 }, a)
        s.done = Array.from({ length: n }, (_, i) => i + 1)
        s.open = n === 13
        state.t = s.springs.time = n * 98 + 0.83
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
