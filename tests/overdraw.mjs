/* global draw, m, options, p, sceneData, state, w */
// 比较同一帧的护墙板深度预绘，逐像素检测面材质、投影或雾色变化，再测试实际渲染耗时。
import { shoot } from '../scripts/studio.mjs'
import assert from 'node:assert/strict'
const order = process.argv.slice(2).map(Number)
await shoot({ width: 1280, height: 720 }, async (page) => {
  for (const index of order.length ? order : [7]) {
    const label = await page.evaluate((i) => sceneData(i), index)
    const ret = await page.evaluate(async () => {
      p.light = true
      p.pitch = 0.04
      const rt = w.renderer,
        gl = rt.getContext()
      const shot = new Uint8Array(1280 * 720 * 4),
        other = shot.slice(),
        sync = new Uint8Array(4)
      const wait = () => new Promise((resolve) => requestAnimationFrame(resolve))
      const full = (pixels) => gl.readPixels(0, 0, 1280, 720, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      const barrier = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sync)
      const results = [],
        frames = []
      state.enemy.active = true
      state.enemy.z = p.z - 3.7
      state.enemy.mode = 'hunt'
      for (const crowd of [false, true]) {
        if (crowd)
          for (let n = 0; n < 3; n++) {
            state.players.push({
              ...p,
              id: n + 2,
              x: p.x + 0.72 * (n - 1),
              z: p.z - 2.15 - 0.48 * n,
              yaw: Math.PI + 0.25 * n,
              name: '临时工' + n,
              light: n === 0,
            })
            state.echoes.push({ ...state.enemy, x: p.x + 0.89 * (n - 1), z: p.z - 4.72 - 0.74 * n })
          }
        for (let i = 0; i < 14; i++) {
          await wait()
          draw(i / 30)
        }
        for (const yaw of [0, 0.6, 1.7, 3.4, 4.5]) {
          p.yaw = yaw
          draw(1, 0.05)
          const compare = (variant) => {
            w.scene.userData.occlusion = variant
            w.optics.render(rt, w.scene, w.camera, 1, 1, options, {})
            full(variant ? shot : other)
          }
          compare(false)
          compare(true)
          let max = 0,
            d = 0,
            off = 0
          for (let i = 0; i < shot.length; i++) {
            const diff = Math.abs(shot[i] - other[i])
            max = Math.max(diff, max)
            d += diff
            if (diff > 3) off++
          }
          frames.push({ crowd, yaw, max, off, mean: +(d / shot.length).toFixed(5) })
        }
        p.yaw = 0
        for (const mode of [false, true, true, false]) {
          w.scene.userData.occlusion = mode
          const drawOne = (i) => {
            const time = i / 30
            p.yaw = 0.17 * Math.sin(time * 2.3)
            p.z = m.spawn.z + 0.23 * Math.sin(time * 1.7)
            state.enemy.x = p.x + 0.439 * Math.cos(time * 1.919)
            state.enemy.z = p.z - 3.8 + 0.54 * Math.sin(time * 2.19)
            draw(7 + time, 1 / 30)
          }
          for (let k = 0; k < 8; k++) {
            await wait()
            drawOne(k)
          }
          barrier()
          const start = performance.now()
          for (let i = 0; i < 90; i++) {
            await wait()
            drawOne(i)
          }
          barrier()
          results.push({ crowd, mode, fps: +(90000 / (performance.now() - start)).toFixed(2) })
        }
      }
      return { frames, results }
    })
    console.log(JSON.stringify({ label, ...ret }))
    for (const row of ret.frames) assert.equal(row.off, 0, '出现像素差异 ' + JSON.stringify(row))
  }
})
