// 用正式渲染通路检查 12 具骨架的蒙皮、追击动画、多人实例及世界尺度。
import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = process.env.SHOT_DIR || '.work/cast'
mkdirSync(dir, { recursive: true })
await shoot({ width: 1152, height: 648 }, async (page) => {
  for (const index of [8, 0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11]) {
    const result = await page.evaluate(async (i) => {
      const T = await import('/vendor/three.module.min.js')
      const title = await window.sceneData(i)
      const { w, p, m, s, state, draw, options, expose } = window
      if (i === 11) s.opaque = [1, 3]
      const dir = [
        [0, -1],
        [1, 0],
        [-1, 0],
        [0, 1],
      ].find(([x, z]) => [1, 2, 3, 4].every((k) => window.walkable(m, p.x + x * k, p.z + z * k))) || [0, -1]
      const [x, z] = dir
      Object.assign(p, {
        yaw: Math.atan2(-x, -z),
        pitch: [1, 2, 3].includes(i) ? -0.25 : -0.11,
        light: true,
        bag: ['lamp'],
        slot: 0,
      })
      Object.assign(options, { fov: 54, bright: 1.04, motion: false })
      const q = state.enemy
      Object.assign(q, {
        yaw: Math.atan2(-x, -z),
        active: true,
        mode: 'hunt',
        intent: 'chase',
        since: 0,
        pursuing: 1,
      })
      for (let k = 0; k < 22; k++) {
        q.x = p.x + x * (5.1 - 0.068 * k)
        q.z = p.z + z * (5.1 - 0.068 * k)
        draw(2 + k / 30)
      }
      if (i === 8) {
        let spectators = 0,
          cast = 0
        w.scene.traverse((m) => {
          if (m.userData.externalRole === 'audience' && m.morphTexture) spectators = m.count
          if (m.userData.externalRole === 'ensemble') cast++
        })
        if (spectators !== 479 || cast !== 14) throw Error('礼堂人数异常')
      }
      const root = w.enemy.root
      const jpg = expose(0.94)
      const bounds = new T.Box3().setFromObject(root.children[0], true),
        size = bounds.getSize(new T.Vector3()),
        center = bounds.getCenter(new T.Vector3())
      const delta = window.len(center, root.position)
      const role = root.children[0].children[0].children[0].userData.externalRole
      const other = { ...p, id: 2, name: '老魏', yaw: q.yaw + Math.PI, x: q.x, z: q.z }
      state.players.push(other)
      q.active = false
      draw(3)
      const a = w.actors.get(2)
      const bones = (actor) => {
        let b
        actor.root.traverse((n) => {
          if (n.isSkinnedMesh) b = n.skeleton.bones[0]
        })
        return b
      }
      const separate = !!bones(a) && bones(a) !== bones(w.own.suit)
      return { title, role, separate, size: size.toArray(), delta, jpg, peer: i === 0 ? expose(0.94) : null }
    }, index)
    const { jpg, peer, ...data } = result
    writeFileSync(dir + '/' + index + '.jpg', Buffer.from(jpg, 'base64'))
    if (peer) writeFileSync(dir + '/peer.jpg', Buffer.from(peer, 'base64'))
    console.log(
      data.title,
      data.role,
      data.size.map((v) => v.toFixed(2)),
      data.delta.toFixed(2),
    )
    assert.ok(data.role && data.separate)
    assert.ok(data.delta < 1.05 && data.size[1] > 0.5 && Math.max(...data.size) < 4.8)
  }
})
