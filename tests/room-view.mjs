import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = process.env.SHOT_DIR || '.work/rooms'
mkdirSync(dir, { recursive: true })
const levels = process.argv.slice(2).map(Number)
await shoot({ width: 1280, height: 720 }, async (page) => {
  for (const i of levels.length ? levels : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    await page.evaluate(async (i) => {
      await window.sceneData(i)
      Object.assign(window.options, { bright: 0.94, fov: 70 })
      Object.assign(window.p, { taken: 1, bag: i === 9 ? [] : ['lamp'], slot: 0 })
    }, i)
    for (const [room, open, dist, name] of [
      [0, false, 3.35, 'shut'],
      [0, true, 2.11, 'open'],
      [0, true, -1.86, 'inside'],
      [2, true, -1.92, 'work'],
    ]) {
      const image = await page.evaluate(
        async ({ room, open, dist }) => {
          const { p, m, w, draw, s } = window
          const d = m.features.doors.find((o) => o.room?.index === room)
          const r = d.room,
            side = (r.lo + r.hi) * 0.5
          Object.assign(p, {
            x: d.x - dist * d.dx,
            z: d.z - dist * d.dz,
            yaw: Math.atan2(-d.dx, -d.dz) + (dist < 0 ? Math.atan2(side, r.depth - 1) : 0.055),
            pitch: dist < 0 ? -0.09 : -0.035,
          })
          s.doors = open ? [d.number] : []
          s.stage = r.sector
          m.setStage(s.stage)
          m.features.setDoors(s.doors)
          w.stream.update(p, 0, s.stage, true)
          await w.stream.warm(p)
          for (let j = 0; j < 18; j++) {
            await new Promise(requestAnimationFrame)
            draw(3 + j / 30)
          }
          return window.expose(0.95)
        },
        { room, open, dist },
      )
      writeFileSync(dir + '/' + name + i + '.jpg', Buffer.from(image, 'base64'))
    }
    console.log('完成', i)
  }
})
