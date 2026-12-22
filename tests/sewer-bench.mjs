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
      await sceneData(29)
      w.renderer.info.autoReset = false
      s.nonce = 16
      s.sewer = q
    },
    new Game({ level: 29, continuous: true, solo: true }).state.sewer,
  )
  for (const [x, z, yaw, n] of [
    [20, 104, 0, 0],
    [78, 65, 0, 6],
    [58, 84, Math.PI, 7],
    [94, 22.8, 0, 12],
    [71, 3.31, 0, 13],
  ]) {
    const pose = [x * 4, z * 4, yaw, 0, 120 * n + 1.13]
    const result = await page.evaluate(async ([x, z, yaw, baseY, t]) => {
      const gl = w.renderer.getContext(),
        wait = () => new Promise((resolve) => requestAnimationFrame(resolve))
      const flush = () => gl.readPixels(20, 20, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      s.sewer.time = t
      s.open = t > 1679
      s.done = Array.from({ length: Math.floor(t / 120) }, (_, i) => i + 1)
      Object.assign(p, { x, z, yaw, baseY, pitch: -0.06, low: z >= 13.5, light: true })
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
