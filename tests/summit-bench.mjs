import { shoot } from '../scripts/studio.mjs'
import { readFileSync } from 'node:fs'
const vram = () =>
  [...['vram', 'gtt']].map((k) =>
    Math.round(+readFileSync('/sys/class/drm/card1/device/mem_info_' + k + '_used') / 1048576),
  )
console.log('MiB driver baseline VRAM/GTT', vram())
await shoot({ width: 1280, height: 720 }, async (page) => {
  await page.evaluate(async () => {
    await sceneData(20)
    w.renderer.info.autoReset = false
    window.ice = await import('/summit.js')
    s.nonce = 16
    s.summit = { time: 30, slide: -1 }
  })
  for (const pose of [
    [860, 3367, 0, 0, 10],
    [1120, 2512, 0, 0, 389],
    [1160, 1718, 0.53, 0, 838],
    [590, 466, 0, 0, 1480],
  ]) {
    const result = await page.evaluate(async ([x, z, yaw, baseY, t]) => {
      const gl = w.renderer.getContext(),
        wait = () => new Promise((resolve) => requestAnimationFrame(resolve))
      const flush = () => gl.readPixels(20, 20, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      s.summit.time = t
      Object.assign(p, { x, z, yaw, baseY: ice.footing(x, z), pitch: -0.06 })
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
