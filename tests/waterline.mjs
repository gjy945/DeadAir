/* global sceneData,point,p,s,w,options,draw,expose,state */
import { shoot } from '../scripts/studio.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = process.env.SHOT_DIR || '.work/waterline'
mkdirSync(dir, { recursive: true })
process.env.QUALITY = '1.5'
const poses = [
  ['shallow', 12, 8, -0.48, 0, 2.51],
  ['knee', 12, 10, -0.25, 0, 2.01],
  ['deep', 12, 11, -0.33, 0, 1.67],
  ['boots', 12, 8, -1.427, 0, 0],
  ['lean', 12, 10, -1.22, 0.4, 0],
  ['jump', 12, 8, -1.284, 0.22, 0],
  ['run', 12, 14, -0.55, 0.16, 2.65],
  ['glass', 12, 7, -0.22, 0.7, 2.94],
  ['flood', 12, 8, -0.48, 0, 2.51],
  ['watch', 12, 11, -0.22, 0, 0],
]
await shoot({ width: 1280, height: 720 }, async (page) => {
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 1700))
  })
  await page.evaluate(async () => {
    await sceneData(2)
    Object.assign(options, { bright: 0.94, fov: 70 })
  })
  for (const [name, i, j, pitch, yaw, dist] of poses) {
    const report = await page.evaluate(
      async ({ name, i, j, pitch, yaw, dist }) => {
        const { waterDepth } = await import('/features.js')
        const q = point(i, j)
        s.poolFlow = { from: 0, to: name === 'flood' ? 0.3 : 0, at: 0, seconds: 6 }

        Object.assign(p, q, {
          name: '值班员',
          slot: 0,
          bag: ['lamp'],
          light: false,
          pitch,
          yaw,
          gait: 0,
          low: name === 'knee',
          lift: name === 'jump' ? 0.44 : 0,
          lean: name === 'lean' ? 0.94 : 0,
          spectating: name === 'watch',
        })
        state.players = [p]
        const other = {
          ...p,
          id: 2,
          name: '检修员',
          yaw: yaw + Math.PI,
          pitch: 0,
          low: false,
          light: false,
          lean: 0,
          x: q.x - dist * Math.sin(yaw),
          z: q.z - dist * Math.cos(yaw),
        }
        if (dist) state.players.push(other)
        w.stream.update(p, 0, s.stage, true)
        await w.stream.warm(p)
        const t = 10 + j + posesIndex(name)
        function posesIndex(n) {
          return n.length * 2
        }
        for (let k = 0; k < 29; k++) {
          if (name === 'run') {
            other.gait = 3
            other.x = q.x + (k - 14) * 0.083
            other.yaw = -Math.PI / 2
          }
          draw(t + k / 30, 1 / 30)
        }
        const peer = w.actors.get(2)
        if (
          !w.pool.target ||
          w.u.submerged.value !== w.pool.target.texture ||
          w.u.waterPass.value !== 0 ||
          w.renderer.getRenderTarget()
        )
          throw Error('水下折射通道未恢复')
        if (dist && name !== 'run' && Math.abs(peer.root.position.y + waterDepth(other.x, other.z)) > 0.001)
          throw Error('水下队友脚底错位')
        const plane = (w.mirror.position.y + w.camera.position.y) * 0.5
        if (
          Math.abs(plane - s.poolFlow.to) > 0.0001 ||
          w.pool.material.uniforms.surfaceY.value !== s.poolFlow.to
        )
          throw Error('反射平面与折射水线不同步')
        if (w.own.equipment.visible === (name === 'watch')) throw Error('观战手持物显隐异常')
        return {
          jpg: expose(0.963),
          depth: waterDepth(p.x, p.z) + plane,
          other: dist ? waterDepth(other.x, other.z) + plane : 0,
          peerY: peer?.root.position.y,
          error: w.renderer.getContext().getError(),
        }
      },
      { name, i, j, pitch, yaw, dist },
    )
    const { jpg, ...record } = report
    writeFileSync(dir + '/' + name + '.jpg', Buffer.from(jpg, 'base64'))
    console.log(name, JSON.stringify(record))
    assert.equal(report.error, 0)
  }
})
