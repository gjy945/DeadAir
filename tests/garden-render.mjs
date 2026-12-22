import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Game } from '../src/game.mjs'
import { at, goals, stations, skyYaw, swingTime, ride } from '../public/garden.js'
const g = new Game({ level: 27, continuous: true, solo: true })
const shots = {
  camp: [0, 9, -0.08],
  cave: [1, 11],
  mushroom: [2, 11],
  tape: [3, 6, -0.13],
  temple: [4, 16],
  dew: [5, 15, 0.15],
  hound: [6, 10, -0.085, g.state.garden.hound.m],
  bridge: [6, 76, 0.09],
  sky: [7, 6, 0.23],
  lift: [8, 7, 0.05],
  basket: [9, 0, -0.21],
  log: [9, 7, -0.26],
  roots: [10, 13],
  pump: [11, 10],
  barrier: [12, 7],
  heart: [13, 21, 0.22],
  spring: [14, 9],
}
const png = process.env.LOSSLESS === '1',
  dir = process.env.SHOT_DIR || '.work/garden/first'
mkdirSync(dir, { recursive: true })
await shoot({ width: png ? 1920 : 1280, height: png ? 1080 : 720 }, async (page) => {
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 400))
  })
  await page.evaluate(async (q) => {
    await sceneData(27)
    s.garden = q
    s.nonce = 1638
  }, g.state.garden)
  for (const key of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(shots)) {
    const [n, back, pitch = -0.06, m = goals[n].m] = shots[key]
    const pos = at(m - back),
      target = at(m)
    pos.yaw = Math.atan2(pos.x - target.x, pos.z - target.z)
    pos.pitch = pitch
    if (key === 'sky') pos.yaw = skyYaw
    if (key === 'basket') {
      const a = stations[19]
      Object.assign(pos, { basket: swingTime, takeX: a.x, takeZ: a.z, yaw: -3.01 })
      ride(pos, { side: -1 }, 0.21 * swingTime)
    } else pos.basket = 0
    const frame = await page.evaluate(
      ([pos, n, png]) => {
        Object.assign(p, { lean: 0, sway: 0 }, pos)
        s.done = Array.from({ length: n }, (_, i) => i + 1)
        s.open = n === 14
        state.t = s.garden.time = n * 121 + 0.63
        draw(state.t, 1)
        draw(state.t + 0.033, 0.033)
        if (w.renderer.getContext().getError()) throw Error('WebGL 错误')
        return png ? gameView.toDataURL().split(',')[1] : expose(0.95)
      },
      [pos, n, png],
    )
    writeFileSync(dir + '/' + key + (png ? '.png' : '.jpg'), Buffer.from(frame, 'base64'))
    console.log(key)
  }
})
