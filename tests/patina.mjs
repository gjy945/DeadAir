import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { remnantSite } from '../public/remnants.js'
import { layout, point } from '../public/levels.js'

const dir = process.env.SHOT_DIR || '.work/patina'
mkdirSync(dir, { recursive: true })
const selected = process.argv.slice(2).map(Number)
process.env.QUALITY = '1.5'
const old = process.env.COMPARE_BASE
await shoot(
  { width: 1280, height: 720 },
  async (page) => {
    for (const idx of selected.length ? selected : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      const m = layout(idx)
      const p = m.spawn
      const offset = idx === 2 ? null : remnantSite(m, p.i, p.j - 1, 0)
      const target =
        idx === 2
          ? { ...point(11, 17), z: point(11, 17).z + 0.695 }
          : { x: p.x + offset[0], z: p.z - 2.6 + offset[1] }
      const { image, entry, gl } = await page.evaluate(
        async ({ idx, target }) => {
          const { sceneData, draw, expose, w } = window
          await sceneData(idx)
          const { p, options, m } = window
          Object.assign(options, { bright: 0.94, fov: 70, motion: false })
          Object.assign(p, { bag: idx === 9 ? [] : ['lamp'], taken: 1, slot: 0, light: false })
          for (let i = 0; i < 16; i++) draw(5, 1 / 60)
          draw(7)
          const entry = expose(0.95)
          const water = idx === 2
          Object.assign(p, {
            x: target.x + (water ? 0.82 : 0.22),
            z: target.z + (water ? 2.17 : 1.12),
            low: !water,
            light: idx !== 9,
          })
          if (!window.walkable(m, p.x, p.z, 0.29, p.low)) throw Error('不可落脚的机位 ' + idx)
          p.yaw = window.face(p, target)
          p.pitch = water ? 0.021 : -0.74
          options.fov = water ? 55 : 47
          w.stream.update(p, 0, -1, true)
          await w.stream.warm(p)
          for (let k = 0; k < 21; k++) draw(8 + k / 30)
          return { image: expose(0.96), entry, gl: w.renderer.getContext().getError() }
        },
        { idx, target },
      )
      assert.equal(gl, 0)
      for (const [name, jpeg] of [
        ['entry', entry],
        ['close', image],
      ])
        writeFileSync(dir + '/' + name + idx + '.jpg', Buffer.from(jpeg, 'base64'))
      console.log(idx, gl)
    }
  },
  old
    ? async (page) => {
        for (const f of ['world', 'props', 'baths', 'surfaces', 'imprints', 'stock']) {
          const body = execFileSync('git', ['show', old + ':public/' + f + '.js'], { encoding: 'utf8' })
          await page.route('**/' + f + '.js', (route) =>
            route.fulfill({ contentType: 'text/javascript', body }),
          )
        }
      }
    : undefined,
)
