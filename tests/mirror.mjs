// 在真实的电影档里倾斜、转身和横移。检验取景平面上的同一点能否重新投影回镜中对应位置。
import assert from 'node:assert/strict'
import { shoot } from '../scripts/studio.mjs'
process.env.QUALITY = '1.5'
await shoot({ width: 960, height: 540 }, async (page) => {
  for (const index of [2, 3, 4, 1, 5, 6, 8]) {
    const result = await page.evaluate(async (index) => {
      const { Vector3 } = await import('/vendor/three.module.min.js')
      await window.sceneData(index)
      const { w, p, draw } = window
      if (index === 2) window.s.poolFlow = { from: 0, to: 0.3, at: 2, seconds: 11 / 30 }
      const start = p.x
      let error = 0,
        tilt = 0,
        heights = new Set(),
        brightest = 0,
        contrast = 0
      const side = 96,
        pixels = new Uint8Array(side * side * 4)
      for (let i = 0; i < 12; i++) {
        p.yaw = Math.sin(i * 0.81) * 1.14
        p.lean = Math.cos(i * 0.59)
        p.x = start + 0.18 * Math.sin(i * 0.52)
        p.pitch = -0.21 + 0.14 * Math.sin(i * 0.31)
        draw(2 + i / 30)
        const camera = w.camera,
          mat = w.u.mirrorVP.value,
          plane = w.u.surfaceY.value
        tilt = Math.max(tilt, Math.abs(camera.rotation.z))
        for (const x of [-0.88, 0, 0.88])
          for (const y of [-0.88, -0.54]) {
            const ray = new Vector3(x, y, 0.5).unproject(camera).sub(camera.position)
            const point = camera.position
              .clone()
              .addScaledVector(ray, (plane - camera.position.y) / ray.y)
              .applyMatrix4(mat)
            // 镜面相机多拍 25% 的画幅，水平镜面令右轴反向，上轴随镜头一起翻转。
            error = Math.max(error, Math.abs(point.x + 0.8 * x), Math.abs(point.y - 0.8 * y))
          }
        const { rt, renderer } = w
        renderer.readRenderTargetPixels(
          rt,
          rt.width / 2 - side / 2,
          rt.height / 2 - side / 2,
          side,
          side,
          pixels,
        )
        let low = 255,
          high = 0
        for (let k = 0; k < pixels.length; k += 4) {
          if (pixels[k + 3] > 0 && pixels[k + 3] < 255) heights.add(pixels[k + 3])
          low = Math.min(low, pixels[k + 1])
          high = Math.max(high, pixels[k + 1])
        }
        brightest = Math.max(brightest, high)
        contrast = Math.max(contrast, high - low)
        if (w.u.mirrorTex.value !== rt.texture) throw Error('镜面纹理未绑定')
      }
      return {
        index,
        error,
        tilt,
        heights: heights.size,
        brightest,
        contrast,
        gl: w.renderer.getContext().getError(),
      }
    }, index)
    console.log(JSON.stringify(result))
    assert.ok(result.error < 0.0001 && result.tilt > 0.08)
    assert.ok(result.brightest > 12 && result.contrast > 3)
    assert.ok(result.heights >= 8, '镜面缺少高度信息')
    assert.equal(result.gl, 0)
  }
})
