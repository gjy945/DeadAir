/* global sceneData, w, p, state, m, draw, options, expose, clear, walkable */
// 用游戏中的机位实拍快照室证据。每张照片都由同一个 3D 实体在不同位置独立渲染。
import { mkdir, writeFile } from 'node:fs/promises'
import { shoot } from './studio.mjs'
const out = process.env.ROLL_DIR || 'public/roll'
await mkdir(out, { recursive: true })
await shoot({ width: 720, height: 432 }, async (page) => {
  await page.evaluate(async () => {
    window.photographing = true
    await sceneData(0, 2)
    Object.assign(options, { motion: false, bright: 1.18, recording: false, fov: 57 })
    Object.assign(p, { pitch: -0.085, light: false, ready: false })
  })
  for (let slot = 0; slot < 4; slot++) {
    const where = await page.evaluate(async (slot) => {
      const pool =
        slot === 0 ? m.paths.filter((pt) => pt.i < m.core.w - 1 && pt.j < m.core.h) : m.zones[slot - 1].paths
      const straight = []
      for (const a of pool) {
        for (const dir of [0, 1, 2, 3]) {
          const yaw = (dir * Math.PI) / 2
          const at = (d, dx) => ({
            x: a.x - d * Math.sin(yaw) + dx * Math.cos(yaw),
            z: a.z - d * Math.cos(yaw) - dx * Math.sin(yaw),
          })
          if (
            [-0.52, 0.52].every((h) => clear(m, a, at(14, h))) &&
            [3.1, 5.8, 10].every((d) => {
              const q = at(d, 0)
              return walkable(m, q.x, q.z, 0.37, false)
            })
          ) {
            const score = [-1, 1].reduce(
              (acc, k) => acc + Number(clear(m, a, at(10, k * 3))) + Number(clear(m, a, at(5, k * 2))),
              0,
            )
            straight.push({ ...a, yaw, score })
          }
        }
      }
      straight.sort((a, b) => b.score - a.score)
      const q = straight[[5, 17, 38, 12][slot] % straight.length]
      Object.assign(p, { x: q.x, z: q.z, yaw: q.yaw + [0, 0.118, -0.145, 0.06][slot] })
      window.heading = q.yaw
      w.stream.update(p, 0.03, 2, true)
      await w.stream.warm(p)
      return q
    }, slot)
    console.log(slot, where)
    for (let step = 0; step < 3; step++) {
      const data = await page.evaluate(async (step) => {
        const d = [10, 5.8, 3.1][step],
          yaw = window.heading
        Object.assign(state.enemy, {
          active: true,
          mode: 'walk',
          intent: 'wire',
          x: p.x - Math.sin(yaw) * d,
          z: p.z - Math.cos(yaw) * d,
          yaw,
          foot: step,
        })
        for (let n = 0; n < 14; n++) draw(5 + n / 30 + step * 0.4)
        return expose(0.92)
      }, step)
      await writeFile(out + '/' + slot + '-' + step + '.jpg', Buffer.from(data, 'base64'))
    }
  }
})
