import { products } from '../public/supplies.js'
import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = process.env.SHOT_DIR || '.work/frames'
mkdirSync(dir, { recursive: true })
await shoot(
  { width: Number(process.env.WIDTH || 1280), height: Number(process.env.HEIGHT || 720) },
  async (page) => {
    let last = -1
    for (const spec of process.argv.slice(2)) {
      const [n, place = 'entry', pitch = '-.044', yaw = '0', light = '0', held = 'lamp'] = spec.split(',')
      if (
        !/^[0-9]$/.test(n) ||
        !/^(entry|[rd][0-7]|[0-9]+:[0-9]+)$/.test(place) ||
        !Object.hasOwn(products, held)
      )
        throw Error('取景参数无效 ' + spec)
      const index = Number(n)
      if (index !== last) await page.evaluate((i) => window.sceneData(i), index)
      last = index
      const jpg = await page.evaluate(
        async ({ index, place, pitch, yaw, light, held }) => {
          const { m, w, p, options, s, draw } = window
          Object.assign(options, { bright: 0.94, fov: 70 })
          Object.assign(p, m.spawn, {
            slot: 0,
            bag: index === 9 ? [] : [held],
            taken: 1,
            light: light === '1',
            pitch: Number(pitch),
            yaw: Number(yaw),
          })
          s.doors = m.features.initialDoors.slice()
          s.stage = -1
          if (/^r|^d/.test(place)) {
            const d = m.features.doors.find((a) => a.room?.index === Number(place.slice(1)))
            const step = place[0] === 'r' ? 1.81 : -3.6
            Object.assign(p, {
              x: d.x + step * d.dx,
              z: d.z + step * d.dz,
              yaw: Math.atan2(-d.dx, -d.dz) + Number(yaw),
            })
            s.stage = d.sector
            if (step > 0 && !s.doors.includes(d.number)) s.doors.push(d.number)
          } else if (place !== 'entry') {
            const [i, j] = place.split(':').map(Number)
            Object.assign(p, window.point(i, j))
          }
          m.setStage(s.stage)
          m.features.setDoors(s.doors)
          w.stream.update(p, 0, s.stage, true)
          await w.stream.warm(p)
          for (let j = 0; j < 20; j++) {
            await new Promise(requestAnimationFrame)
            draw(6 + j / 30, 1 / 30)
          }
          return window.expose(0.957)
        },
        { index, place, pitch, yaw, light, held },
      )
      writeFileSync(
        dir + '/' + index + '-' + place.replace(':', '-') + (held === 'lamp' ? '' : '-' + held) + '.jpg',
        Buffer.from(jpg, 'base64'),
      )
      console.log(spec)
    }
  },
)
