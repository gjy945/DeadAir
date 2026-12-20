import { execFileSync } from 'node:child_process'
import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = process.env.SHOT_DIR || '.work/portraits'
mkdirSync(dir, { recursive: true })
const old = process.env.COMPARE_BASE
const wanted = process.argv.slice(2).map(Number)
process.env.QUALITY = '1.5'
await shoot(
  { width: 1280, height: 720 },
  async (page) => {
    for (const i of wanted.length ? wanted : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
      const result = await page.evaluate(async (i) => {
        const { sceneData, w, draw, expose } = window
        const idx = i === 10 ? 0 : i === 11 ? 4 : i
        await sceneData(idx)
        const { p, state, options, walkable, m } = window
        const dist = [2.21, 2.34, 2.18, 2.87, 2.46, 2.38, 2.32, 1.74, 2.68, 1.89, 2.04, 1.25][i]
        const height = [1.47, 0.84, 0.42, 1.036, 0.94, 1.18, 1.24, 1.55, 1.22, 1.23, 1.09, 1.19][i]
        const angles = [0, 0.45, -0.45, 0.88, -0.88, 1.57, -1.57, Math.PI]
        const yaw =
          angles.find((a) =>
            [0.4, 0.75, 1].every((k) =>
              walkable(m, p.x - k * dist * Math.sin(a), p.z - k * dist * Math.cos(a), 0.38),
            ),
          ) ?? 0
        Object.assign(options, { bright: 0.97, motion: false, fov: 55 })
        Object.assign(p, {
          bag: ['lamp'],
          slot: 0,
          taken: 1,
          light: i !== 9,
          pitch: Math.atan2(height - (i === 2 ? 1.07 : 1.6), dist),
          yaw,
        })
        const a = {
          x: p.x - dist * Math.sin(yaw),
          z: p.z - dist * Math.cos(yaw),
          yaw: yaw + (i === 3 ? 0.613 : i === 11 ? 2.7 : 0.28),
          active: true,
          mode: 'hunt',
          intent: 'chase',
        }
        if (i < 10) Object.assign(state.enemy, a)
        else
          state.players.push({ ...p, ...a, id: 2, pitch: 0, name: '程林', light: false, yaw: a.yaw + Math.PI })
        for (let j = 0; j < 18; j++) draw(5 + j / 30, 1 / 30)
        return { jpg: expose(0.96), error: w.renderer.getContext().getError(), yaw }
      }, i)
      assert.equal(result.error, 0)
      writeFileSync(dir + '/frame' + i + '.jpg', Buffer.from(result.jpg, 'base64'))
      console.log(i, result.yaw)
    }
  },
  old
    ? async (page) => {
        const js = execFileSync('git', ['show', old + ':public/fauna.js'], { encoding: 'utf8' })
        await page.route('**/fauna.js', (route) => route.fulfill({ contentType: 'text/javascript', body: js }))
      }
    : undefined,
)
