import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = process.env.SHOT_DIR || '.work/encounters'
mkdirSync(dir, { recursive: true })
process.env.QUALITY = '1.5'
await shoot({ width: 1280, height: 720 }, async (page) => {
  for (const idx of [3, 6, 8, 2]) {
    const result = await page.evaluate(async (idx) => {
      await window.sceneData(idx, 3)
      const { m, s, state, p, w, draw, expose, walkable, clear } = window
      const { bodyFits } = await import('/pursuit-space.js')
      const stations = []
      s.doors = m.features.doors.map((d) => d.number)
      m.features.setDoors(s.doors)
      const post = idx === 3 || idx === 2
      const objects = post
        ? m.obstacles.filter((o) => o.s === (idx === 2 ? 'O' : 'P'))
        : m.features.doors.filter((d) => d.room)
      for (const d of objects) {
        for (const [dx, dz] of post
          ? [
              [0, -1],
              [0, 1],
              [1, 0],
              [-1, 0],
            ]
          : [[d.dx, d.dz]]) {
          for (const side of [-1, 1]) {
            const at = (a, b) => ({ x: d.x + a * dx - b * dz * side, z: d.z + a * dz + b * dx * side })
            const rad = idx === 3 ? 0.525 : idx === 2 ? 1.23 : 0.72
            const start = at(post ? -2.4 : -2.06, post ? rad + 0.24 : 0.58)
            const goal = at(post ? 2.06 : 1.92, post ? rad - 0.24 : 0.77)
            if (!walkable(m, start.x, start.z) || !bodyFits(m, goal.x, goal.z)) continue
            const left = clear(m, start, { x: goal.x - 0.33 * dz, z: goal.z + 0.33 * dx })
            const right = clear(m, start, { x: goal.x + 0.33 * dz, z: goal.z - 0.33 * dx })
            if (left === right) continue
            stations.push({ start, goal, dx, dz, side, tag: d.room?.name || [d.i, d.j].join(',') })
          }
        }
      }
      if (!stations.length) throw Error('没有半遮挡机位 ' + idx)
      const { start, goal, dx, dz, side, tag } = stations[0]
      const yaw = Math.atan2(start.x - goal.x, start.z - goal.z)
      Object.assign(p, start, {
        yaw: yaw + 0.064 * side,
        pitch: idx === 2 ? -0.195 : -0.082,
        bag: ['lamp'],
        slot: 0,
        light: idx !== 2,
      })
      Object.assign(window.options, { bright: 0.97, fov: 53, motion: false })
      const actor = state.enemy
      Object.assign(actor, goal, {
        yaw: yaw + Math.PI + 0.37 * side,
        active: true,
        mode: 'walk',
        intent: 'wander',
      })
      w.stream.update(p, 0, s.stage, true)
      await w.stream.warm(p)
      for (let j = 0; j < 18; j++) draw(5 + j / 30, 1 / 30)
      const image = expose(0.96)
      // 检查捕获时仍位于原来的门墙一侧，不会被渲染器挪到正前方。
      window.options.motion = true
      w.caughtUntil = 6.5
      draw(6)
      const gap = window.len(w.lead.root.position, goal)
      return {
        image,
        tag,
        gap,
        angle: Math.abs(w.camera.rotation.x - p.pitch),
        error: w.renderer.getContext().getError(),
      }
    }, idx)
    assert.equal(result.error, 0)
    assert.ok(result.gap < 0.001 && result.angle < 0.025)
    writeFileSync(dir + '/cover' + idx + '.jpg', Buffer.from(result.image, 'base64'))
    console.log(idx, result.tag, result.gap, result.angle)
  }
})
