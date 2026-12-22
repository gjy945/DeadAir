// 固定生产相机、真实初始状态，便于对照同一机位的材质和后处理。
import { shoot } from '../scripts/studio.mjs'
import { Game } from '../src/game.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = process.env.SHOT_DIR || '.work/release30/camera'
mkdirSync(dir, { recursive: true })
const lossless = process.env.PNG === '1'
const chapters = process.argv.slice(2).map(Number)
await shoot({ width: 1280, height: 720 }, async (page) => {
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 1400))
  })
  for (const level of chapters.length ? chapters : [0, 2, 28, 29]) {
    const g = new Game({ level, continuous: true, solo: true })
    g.reseed(1717)
    const p = g.add('摄影')
    g.input(p, { type: 'start' })
    g.input(p, { type: 'ready', level })
    const result = await page.evaluate(
      async ({ f, lossless }) => {
        await sceneData(f.level)
        Object.assign(s, f.s)
        Object.assign(p, f.players[0], { yaw: 0, pitch: -0.12 })
        Object.assign(state, { s, players: [p], enemy: f.enemy, level: f.level, echoes: f.echoes })
        const shots = []
        const views =
          f.level === 29
            ? [
                [80, 416, 0, -0.15, false],
                [284, 13.24, 0, -0.07, true],
              ]
            : [
                [p.x, p.z, 0, -0.11, false],
                [p.x, p.z, 0.54, -0.22, true],
              ]
        for (const [x, z, yaw, pitch, light] of views) {
          Object.assign(p, { x, z, yaw, pitch, light })
          if (f.level === 29) p.low = z >= 13.5
          state.t = 2.4
          draw(state.t, 1)
          draw(state.t + 0.033, 0.033)
          const gl = w.renderer.getContext()
          shots.push({
            gl: gl.getError(),
            jpg: expose(0.97),
            png: lossless ? gameView.toDataURL('image/png').split(',')[1] : null,
          })
        }
        return shots
      },
      { f: g.snapshot(), lossless },
    )
    for (const [j, shot] of result.entries()) {
      assert.equal(shot.gl, 0)
      if (shot.png)
        writeFileSync(dir + '/' + g.map.l.layer.number + '-' + j + '.png', Buffer.from(shot.png, 'base64'))
      writeFileSync(dir + '/' + g.map.l.layer.number + '-' + j + '.jpg', Buffer.from(shot.jpg, 'base64'))
    }
    console.log('Level', g.map.l.layer.number)
  }
})
