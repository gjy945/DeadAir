import { mkdir, writeFile } from 'node:fs/promises'
import { shoot } from './studio.mjs'
const dir = process.env.PRINTS || 'public/prints'
await mkdir(dir, { recursive: true })
const list = process.argv.slice(2).map(Number)
if (!list.length) list.push(0, 1, 2, 3, 4, 5, 6, 7, 8, 9)
await shoot({ width: 624, height: 410 }, async (page) => {
  await page.evaluate(() => {
    window.photographing = true
  })
  for (const i of list) {
    const title = await page.evaluate((i) => sceneData(i, 0), i)
    console.log(title)
    for (let k = 0; k < 8; k++) {
      const data = await page.evaluate(async (k) => {
        const z = m.zones[k],
          idx = m.idx
        const r = rng(62167 + idx * 173 + k * 2639)
        const aim = z.markers?.[0] || z.sites[(k + 1) % z.sites.length]
        m.setStage(k)
        s.stage = k
        s.field = fieldState(z)
        const target = z.paths[Math.floor(z.paths.length * r())]
        const sample = z.paths.filter((o) => m.at(o.i, o.j) === '.' && !m.features.cellAt(o.x, o.z))
        const decor = m.features.list.filter((a) => a.sector === k && a.kind !== 'breach')
        const x0 = z.x + z.span / 2,
          y0 = z.y + z.span / 2
        const sort = (a, b) => Math.hypot(a.i - x0, a.j - y0) - Math.hypot(b.i - x0, b.j - y0)
        let object = k % 4 === 0 ? sample.sort(sort)[21] : k % 4 === 1 ? decor[0] || aim : k % 4 === 2 ? target : aim
        if (k === 7 && idx === 0) object = m.exit
        let far = 0,
          from
        for (const v of sample) {
          const d = len(object, v)
          if (d < (k % 4 === 3 ? 3.4 : 4.3) || d > 18.3 || !clear(m, v, object)) continue
          if (object.rot != null && Math.cos(face(v, object) - object.rot) < 0.05) continue
          const f = face(v, object)
          const horizon = [-0.47, 0.43, -0.35, 0.3].reduce(
            (score, a) => score + (clear(m, v, { x: v.x - 8 * Math.sin(f + a), z: v.z - 8 * Math.cos(f + a) }) ? 1 : 0),
            0,
          )
          const score = 17 - Math.abs(d - (k % 4 === 3 ? 5.3 : 10.74)) + r() * 3.5 + horizon * 0.53
          if (score > far) {
            from = v
            far = score
          }
        }
        if (!from) {
          from = sample.sort((a, b) => len(a, aim) - len(b, aim))[2]
          object = aim
        }
        Object.assign(p, {
          x: from.x,
          z: from.z,
          yaw: face(from, object) + (r() - 0.5) * 0.18,
          pitch: k % 4 === 3 ? -0.079 : (r() - 0.62) * 0.209,
          low: k === 2 || k === 6,
          light: ![0, 2, 9].includes(idx) && k % 3 !== 0,
          gait: 0,
        })
        if (idx === 9) p.sonar = true
        options.fov = 57 + Math.floor(r() * 13)
        const e = state.enemy
        e.active = k === 2 && ![0, 2, 5, 8, 9].includes(idx)
        Object.assign(e, {
          x: object.x,
          z: object.z,
          yaw: face(object, from) + Math.PI * (idx === 4 ? 1.78 : 1.07),
          mode: 'search',
        })
        state.players = [p]
        if (k === 6 && ![0, 2, 9].includes(idx)) {
          state.players.push({
            id: 2,
            name: '夜班',
            x: object.x,
            z: object.z,
            yaw: face(object, from),
            pitch: -0.1,
            low: true,
            gait: 0,
            ready: true,
            light: true,
          })
        }
        if (idx === 3 && k === 7) {
          p.x = 315.9
          p.z = 206.7
          p.yaw = 0
          p.pitch = -0.074
          p.light = false
          s.fleet = m.garage.safeSpawn([p], 0)
          m.garage.setFleet(s.fleet)
        }
        if (idx === 8 && k === 0) Object.assign(p, { x: 30.1, z: 21.76, yaw: 0.114, pitch: 0.062 })
        if (idx === 8 && k === 7) Object.assign(p, { x: 32.35, z: 14.31, yaw: -0.21, pitch: -0.45, light: true })
        const t = 14 + k * 8.92
        w.handheld = new CameraRig()
        draw(t, 0.062)
        await w.stream.warm(p)
        for (let u = 0; u < 10; u++) draw(t + 0.068 * u, 0.068)
        return expose(0.86)
      }, k)
      await writeFile(dir + '/' + i + '-' + k + '.jpg', Buffer.from(data, 'base64'))
    }
  }
})
