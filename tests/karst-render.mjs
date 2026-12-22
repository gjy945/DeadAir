import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Game } from '../src/game.mjs'
import { place, axis, end } from '../public/karst.js'
const g = new Game({ level: 26, continuous: true, solo: true })
const shots = {
  shore: [0, 0],
  kit: [6, 0, 0, -0.19],
  fork: [535, 2],
  pit: [777, 3, -2, -0.53],
  camp: [1371, 4],
  tar: [1470, 5],
  forest: [1832, 6],
  river: [2992, 8],
  roots: [end - 12, 10],
}
const png = process.env.LOSSLESS === '1',
  dir = process.env.SHOT_DIR || '.work/karst/first'
mkdirSync(dir, { recursive: true })
await shoot({ width: png ? 1920 : 1280, height: png ? 1080 : 720 }, async (page) => {
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 400))
  })
  await page.evaluate(async (q) => {
    await sceneData(26)
    s.karst = q
    s.nonce = 1638
  }, g.state.karst)
  for (const key of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(shots)) {
    const [d, n, x = 0, pitch = -0.06] = shots[key],
      pos = place(d, x)
    const frame = await page.evaluate(
      ([pos, n, png]) => {
        Object.assign(p, pos)
        s.done = Array.from({ length: n }, (_, i) => i + 1)
        s.open = n === 10
        state.t = s.karst.time = n * 121 + 0.63
        draw(state.t, 1)
        draw(state.t + 0.033, 0.033)
        if (w.renderer.getContext().getError()) throw Error('WebGL 错误')
        return png ? gameView.toDataURL().split(',')[1] : expose(0.95)
      },
      [{ ...pos, yaw: Math.atan2(pos.x - axis(d + 9), 9), pitch }, n, png],
    )
    writeFileSync(dir + '/' + key + (png ? '.png' : '.jpg'), Buffer.from(frame, 'base64'))
    console.log(key)
  }
})
