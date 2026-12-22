import { stations } from '../public/deep.js'
import { Game } from '../src/game.mjs'
import { shoot } from '../scripts/studio.mjs'
import { readFileSync } from 'node:fs'
const vram = () =>
  [...['vram', 'gtt']].map((k) =>
    Math.round(+readFileSync('/sys/class/drm/card1/device/mem_info_' + k + '_used') / 1048576),
  )
console.log('MiB driver baseline VRAM/GTT', vram())
await shoot({ width: 1280, height: 720 }, async (page) => {
  await page.evaluate(
    async (q) => {
      await sceneData(25)
      w.renderer.info.autoReset = false
      s.nonce = 16
      s.deep = q
    },
    new Game({ level: 25, continuous: true, solo: true }).state.deep,
  )
  for (const [i, dx, dz, yaw] of [
    [0, 1.47, 2.7, 0],
    [4, 9, 13, 0.5],
    [8, -11, 16, -0.41],
    [15, 0, 10, 0],
  ]) {
    const a = stations[i],
      q = { ...a, x: a.x + dx, z: a.z + dz }
    const pose = [q.x, q.z, yaw, q.baseY, 120 * i + 0.15]
    const result = await page.evaluate(async ([x, z, yaw, baseY, t]) => {
      const gl = w.renderer.getContext(),
        wait = () => new Promise((resolve) => requestAnimationFrame(resolve))
      const flush = () => gl.readPixels(20, 20, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      s.deep.time = t
      s.open = t > 1700
      p.skiff = baseY === 0
      Object.assign(p, { x, z, yaw, baseY, pitch: -0.06 })
      const deltas = []
      let start, last
      for (let i = -7; i < 24; i++) {
        if (i === 0) {
          flush()
          last = start = performance.now()
        }
        await wait()
        w.renderer.info.reset()
        p.yaw = yaw + 0.09 * Math.sin(i * 0.1)
        state.t = t + i / 30
        draw(state.t)
        if (i >= 0) {
          const time = performance.now()
          deltas.push(time - last)
          last = time
        }
      }
      flush()
      const elapsed = performance.now() - start
      deltas.sort((a, b) => a - b)
      return {
        fps: 24000 / elapsed,
        median: deltas[12],
        p95: deltas[22],
        triangles: w.renderer.info.render.triangles,
        calls: w.renderer.info.render.calls,
        textures: w.renderer.info.memory.textures,
        gl: gl.getError(),
      }
    }, pose)
    console.log(pose, result, 'MiB VRAM/GTT', vram())
  }
})
