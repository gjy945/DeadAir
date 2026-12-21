import { shoot } from '../scripts/studio.mjs'
import assert from 'node:assert/strict'
await shoot({ width: 780, height: 440 }, async (page) => {
  for (let level = 0; level < 12; level++) {
    const trace = await page.evaluate(async (n) => {
      const title = await sceneData(n, layout(n).zones.length)
      if (n === 11) s.opaque = [1, 3]
      const stream = w.stream
      const gl = w.renderer.getContext()
      for (const at of [m.spawn, m.paths.at(-1), m.exit, m.spawn]) {
        Object.assign(p, { x: at.x, z: at.z, yaw: p.yaw + Math.PI })
        draw(2)
        if ([...stream.view].some((k) => !stream.units.get(k)?.group.visible)) throw Error('分块丢失')
      }
      return {
        title,
        far: w.camera.far,
        chunks: m.chunks.size,
        resident: stream.units.size,
        bytes: stream.bytes,
        queue: stream.queue.length,
        error: gl.getError(),
      }
    }, level)
    console.log(trace.title, trace.far, trace.resident, Math.round(trace.bytes / 1048576) + ' MiB')
    assert.equal(trace.error, 0)
    assert.equal(trace.queue, 0)
    assert.equal(trace.resident, trace.chunks)
  }
})
