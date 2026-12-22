import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Game } from '../src/game.mjs'
import { stations, roomSpawn, rips, shoals } from '../public/deep.js'
const g = new Game({ level: 25, continuous: true, solo: true })
const shots = {
  gas: [8, 2, 11, 0, -0.31],
  shoal: [3, 2, 19, 0.17, 0.01],
  room: [0, 0, 0, 0, -0.08],
  cable: [0, -0.23, -0.66, 0.46, -0.46],
  skiff: [2, 0.33, 3, 0, -0.14],
  fort: [3, 3, 19, 0.13, 0.1],
  radio: [3, 0.7, 3, 0.18, 0.15],
  boat: [4, 9, 13, 0.5, 0.04],
  bell: [5, -4, 10, -0.27, -0.01],
  pipe: [6, 2, 11, 0.21, -0.16],
  tiny: [7, -3, 5, 0, 0],
  line: [7, 0, 1, 0, -1.28],
  bow: [8, -11, 16, -0.41, -0.1],
  air: [9, 1, 5, 0.25, -0.21],
  net: [10, -1, 7, -0.14, 0],
  beast: [11, 3, 9, 0.13, 0.01],
  bones: [12, 3, 8, 0.36, -0.12],
  mountain: [13, 0, 4, 0, -0.06],
  exit: [15, 0, 10, 0, 0.07],
}
const png = process.env.LOSSLESS === '1'
const dir = process.env.SHOT_DIR || '.work/deep/first'
mkdirSync(dir, { recursive: true })
await shoot({ width: png ? 1920 : 1280, height: png ? 1080 : 720 }, async (page) => {
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 960))
  })
  await page.evaluate(async (q) => {
    await sceneData(25)
    s.deep = q
    s.nonce = 1638
  }, g.state.deep)
  for (const key of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(shots)) {
    const [n, x, z, yaw, pitch] = shots[key]
    const a = key === 'gas' ? rips[2] : key === 'shoal' ? shoals[2] : n ? stations[n] : roomSpawn
    const frame = await page.evaluate(
      ([pos, n, key, png]) => {
        Object.assign(p, pos, { skiff: n >= 3 && n < 6, scooter: n >= 6, air: 1480 })
        s.done = Array.from({ length: n }, (_, i) => i + 1)
        s.open = n >= 15
        state.t = s.deep.time = n * 113 + 0.91
        if (key === 'tiny')
          Object.assign(s.deep.tiny, {
            x: p.x - 0.2,
            z: p.z - 4.8,
            yaw: 0,
            pitch: 0,
            baseY: p.baseY,
            mode: 'hunt',
          })
        if (key === 'beast')
          Object.assign(s.deep.beast, {
            x: p.x + 8,
            z: p.z - 20,
            yaw: 1.29,
            pitch: 0,
            baseY: p.baseY + 1.3,
            mode: 'hunt',
          })
        draw(state.t, 1)
        draw(state.t + 0.033, 0.033)
        if (w.renderer.getContext().getError()) throw Error(key + ' 渲染错误')
        return png ? gameView.toDataURL().split(',')[1] : expose(0.94)
      },
      [{ x: a.x + x, z: a.z + z, yaw, pitch, baseY: a.baseY }, n, key, png],
    )
    writeFileSync(dir + '/' + key + (png ? '.png' : '.jpg'), Buffer.from(frame, 'base64'))
    console.log(key)
  }
})
