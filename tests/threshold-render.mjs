import { shoot } from '../scripts/studio.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { campaign } from '../public/levels.js'
const dir = process.env.SHOT_DIR || '.work/threshold'
mkdirSync(dir, { recursive: true })
const ids = process.argv.slice(2).map(Number)
await shoot({ width: 1152, height: 648 }, async (page) => {
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 520))
  })
  for (const id of ids.length ? ids : campaign.order.slice(0, -1)) {
    const result = await page.evaluate(async (id) => {
      const { Threshold } = await import('/threshold.js')
      await sceneData(id, layout(id).zones.length)
      Object.assign(s, { nonce: 12, done: [], opaque: [], signal: 0, doors: [], flow: 0, open: true })
      if (m.l.desert || m.l.summit || m.l.aerie) s.done = [1,2,3,4,5,6,7,8]
      if (m.l.sewer) s.done = Array.from({ length: 14 }, (_, i) => i + 1)
      state.continuous = true
      const door = m.hatch || m.exit
      const theta = m.hatch ? 0 : door.rot
      const depth = m.hatch ? 1.18 : m.l.outdoor ? 4.1 : id === 0 ? 1.83 : 1.31
      const pose = (side) =>
        Object.assign(p, {
          x: door.x + Math.sin(theta) * depth + Math.cos(theta) * side,
          z: door.z + Math.cos(theta) * depth - Math.sin(theta) * side,
          yaw: theta + Math.atan2(side, depth),
          pitch: m.hatch ? -0.91 : id === 0 ? -0.08 : 0,
          baseY: door.baseY || 0,
        })
      pose(0)
      w.stream.update(p, 0.02, s.stage, true)
      await w.stream.warm(p)
      for (let i = 0; i < 3; i++) draw(9 + i * 0.5)
      const before = expose(0.93)
      const portal = (w.threshold = new Threshold(w, true, 1))
      await portal.prepare()
      if (!portal.loaded) throw Error('预载失败 ' + id)
      const shots = []
      for (const offset of [0, 0.35]) {
        pose(offset)
        for (let j = 0; j < 4; j++) draw(11 + offset + j / 30)
        const target = portal.target
        if (!target) throw Error('没有渲染入口 ' + id)
        const pixels = new Uint8Array(64 * 64 * 4)
        w.renderer.readRenderTargetPixels(
          target,
          Math.floor(target.width / 2) - 32,
          Math.floor(target.height / 2) - 32,
          64,
          64,
          pixels,
        )
        let l = 255,
          h = 0,
          total = 0
        for (let k = 1; k < pixels.length; k += 4) {
          l = Math.min(l, pixels[k])
          h = Math.max(h, pixels[k])
          total += pixels[k]
        }
        shots.push({ image: expose(0.93), contrast: h - l, total, gl: w.renderer.getContext().getError() })
      }
      const stamp = portal.last
      w.camera.rotation.set(0, theta + Math.PI, 0, 'YXZ')
      w.camera.position.set(
        door.x + Math.sin(theta) * 6,
        (door.baseY || 0) + 1.61,
        door.z + Math.cos(theta) * 6,
      )
      portal.frame(s, 15)
      if (portal.last > stamp) throw Error('背对出口仍在绘制 ' + id)
      return { before, shots, next: portal.id }
    }, id)
    writeFileSync(dir + '/' + id + '-before.jpg', Buffer.from(result.before, 'base64'))
    for (const [k, shot] of result.shots.entries()) {
      writeFileSync(dir + '/' + id + '-' + k + '.jpg', Buffer.from(shot.image, 'base64'))
      delete shot.image
      assert.equal(shot.gl, 0)
      assert.ok(shot.contrast > 3)
    }
    console.log(id, result.next, result.shots)
    assert.equal(result.next, campaign.next(id))
    assert.notEqual(result.shots[0].total, result.shots[1].total)
  }
})
