/* global draw, m, p, s, sceneData, layout, w */
// 连续移动渲染压力测试。沿真实导航路径加速穿过每个分区，使用正式的地图、Worker 和 WebGL。
// 为了复现同一条路线直接控制摄像机，提前开门，不作为通关计时。
import { shoot } from '../scripts/studio.mjs'
import assert from 'node:assert/strict'
const segments = Number(process.env.SUBSTEPS || 3)
const ordered = process.argv.slice(2).map(Number)
const wanted = ordered.length ? ordered : Array.from({ length: 10 }, (_, i) => i)
await shoot({ width: 1280, height: 720 }, async (page) => {
  for (const idx of wanted) {
    const name = await page.evaluate((i) => sceneData(i, layout(i).zones.length), idx)
    const result = await page.evaluate(
      async ({ segments, idx, trace, limit }) => {
        const { path, point, tile, keyOf, CELL } = await import('/levels.js')
        s.doors = m.features.doors.map((g) => g.number)
        m.features.setDoors(s.doors)
        const goals = [m.hub, ...m.zones.flatMap((z) => z.sites), m.exit]
        const route = [point(tile(p.x), tile(p.z))]
        for (const target of goals) {
          const segment = path(m, route.at(-1), target)
          if (!segment) throw Error('失去路线 ' + idx + ' → ' + target.id)
          route.push(...segment)
        }
        if (limit > 0) route.length = Math.min(route.length, limit)
        const gl = w.renderer.getContext()
        const tick = () => new Promise((resolve) => requestAnimationFrame(resolve))
        const block = m.stride * CELL,
          hd = new Uint8Array(4),
          seen = new Set()
        const readings = [],
          late = [],
          flaws = [],
          samples = [],
          stream = w.stream
        let pos = 0,
          walk = 0,
          photo = 0,
          memory = 0,
          peak = 0,
          missing = 0,
          noWorker = 0
        let timings = {},
          last = {}
        if (trace) {
          const wrap = (obj, name, label = name) => {
            if (!obj) return
            const original = obj[name]
            obj[name] = function (...args) {
              const start = performance.now(),
                result = original.apply(this, args)
              const k =
                label === 'render'
                  ? args[1] === w.circuit?.camera
                    ? 'CCTV'
                    : args[1] === w.camera
                      ? 'main'
                      : 'other'
                  : label
              timings[k] = (timings[k] || 0) + Math.round((performance.now() - start) * 100) / 100
              return result
            }
          }
          for (const method of [
            'compileShader',
            'linkProgram',
            'getProgramParameter',
            'getShaderParameter',
            'getActiveUniform',
            'getProgramInfoLog',
            'useProgram',
            'bufferData',
            'texSubImage2D',
            'texImage2D',
            'texStorage2D',
            'generateMipmap',
          ]) {
            const original = gl[method]
            gl[method] = function (...args) {
              const a = performance.now(),
                value = original.apply(gl, args),
                b = performance.now() - a
              if (b >= 1) timings[method] = +(b + (timings[method] || 0)).toFixed(1)
              return value
            }
          }
          wrap(stream, 'install')
          wrap(stream, 'evict')
          wrap(stream, 'update', 'terrain')
          wrap(w.renderer, 'render')
          wrap(w.rig, 'update', 'rig')
          wrap(w.circuit, 'update', 'security')
          wrap(w.furniture, 'update', 'furniture')
          wrap(w, 'draw')
        }
        const near = Math.floor(12 / CELL)
        const key = (x, z) => keyOf(Math.floor(x / block), Math.floor(z / block))
        const measure = () => {
          const ref = key(p.x, p.z)
          seen.add(ref)
          if (m.chunks.has(ref) && !stream.units.has(ref)) throw Error('角色所在区域未装入 ' + ref)
          for (const [dx, dz] of [
            [1, 0],
            [0, 1],
            [-1, 0],
            [0, -1],
            [0.75, 0.75],
            [-0.75, -0.75],
            [0.75, -0.75],
            [-0.75, 0.75],
          ]) {
            const t = key(p.x + dx * near * CELL, p.z + dz * near * CELL)
            if (m.chunks.has(t) && !stream.units.has(t)) {
              missing++
              if (flaws.length < 3) flaws.push([pos, Math.round(p.x), Math.round(p.z), t])
            }
          }
          if (!stream.workers.length) noWorker++
          memory = Math.max(memory, stream.bytes)
          peak = Math.max(peak, stream.units.size)
          if (pos % 80 === 0) {
            gl.readPixels(640, 360, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, hd)
            if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('WebGL context lost at ' + pos)
            samples.push({ ...w.renderer.info.memory })
          }
        }
        const take = () => Object.assign({}, w.renderer.info.memory)
        const startMemory = take()
        p.gait = 2
        s.signal = 0
        p.light = ![0, 2, 9].includes(idx)
        for (let i = 0; i < 12; i++) {
          await tick()
          draw(i / 30)
        }
        let first = performance.now(),
          now = first
        for (let i = 1; i < route.length; i++) {
          const a = route[i - 1],
            b = route[i]
          walk += Math.hypot(b.x - a.x, b.z - a.z)
          for (let k = 1; k <= segments; k++) {
            await tick()
            p.x = a.x + ((b.x - a.x) * k) / segments
            p.z = a.z + ((b.z - a.z) * k) / segments
            const dir = route[Math.min(i + 1, route.length - 1)]
            const diff = Math.atan2(a.x - dir.x, a.z - dir.z) - p.yaw
            p.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * 0.53
            p.pitch = -0.016 + 0.064 * Math.sin(i * 0.18)
            if (trace)
              timings = {
                at: pos,
                x: Math.round(p.x),
                z: Math.round(p.z),
                programs: w.renderer.info.programs.length,
                views: w.circuit?.views,
              }
            draw(1 + pos / 30)
            if (w.notes.length && w.notes.some((q) => q.print && q.node.visible)) photo++
            measure()
            const end = performance.now()
            const ms = end - now
            if (trace)
              timings.newPrograms = w.renderer.info.programs
                .slice(timings.programs)
                .map((q) => [q.id, q.name, q.cacheKey?.slice(0, 61)])
            if (ms > (trace ? 50 : 110) && late.length < 10)
              late.push(trace ? [pos, Math.round(ms), timings, last] : [pos, Math.round(ms)])
            if (trace) last = timings
            readings.push(ms)
            now = end
            pos++
          }
        }
        const lastMemory = take(),
          seconds = (now - first) / 1000
        readings.sort((a, b) => a - b)
        const q = (x) => +readings[Math.min(readings.length - 1, Math.floor(readings.length * x))].toFixed(2)
        const max = (key) => Math.max(...samples.map((v) => v[key]))
        return {
          meters: Math.round(walk),
          count: pos,
          t: +seconds.toFixed(1),
          fps: +(pos / seconds).toFixed(1),
          p50: q(0.5),
          p95: q(0.95),
          p99: q(0.99),
          max: q(1),
          above50: readings.filter((ms) => ms > 50).length,
          late,
          sections: seen.size,
          drawnSheets: photo,
          missing,
          flaws,
          noWorker,
          peak,
          terrainMB: +(memory / 1048576).toFixed(1),
          startMemory,
          lastMemory,
          peakGeo: max('geometries'),
          peakTex: max('textures'),
        }
      },
      { idx, segments, trace: !!process.env.STREAM_TRACE, limit: Number(process.env.LIMIT || 0) },
    )
    console.log(JSON.stringify({ name, idx, segments, ...result }))
    assert.equal(result.noWorker, 0)
    if (!process.env.LIMIT) assert.ok(result.meters > 450)
    assert.ok(result.drawnSheets > 0)
    assert.equal(result.missing, 0)
  }
})
