// 用发行版 World 渲染。保留一致的镜头、时间、画质和现场物品，便于逐版复核。
import { shoot } from '../scripts/studio.mjs'
import { writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
process.env.QUALITY ??= '1.5'
const folder = process.env.SHOT_DIR || '.work/interior'
await mkdir(folder, { recursive: true })
await shoot({ width: 1440, height: 810 }, async (page) => {
  for (const [name, x, z, yaw, pitch] of [
    ['entrance', 24.7, 35.1, 0, 0],
    ['paper', 22.22, 34.91, 1.13, -0.11],
    ['carpet', 23.73, 34.53, 1.11, -0.84],
    ['ceiling', 24.46, 34.89, -0.37, 0.73],
    ['hall', 25.8, 30.32, 1.89, -0.025],
  ]) {
    const result = await page.evaluate(
      async (pos) => {
        if (!window.m) await sceneData(0, -1, pos)
        Object.assign(p, pos, { light: false })
        w.stream.update(p, 0, -1, true)
        await w.stream.warm(p)
        for (let i = 0; i < 9; i++) {
          await new Promise(requestAnimationFrame)
          draw(3.3 + i / 30)
        }
        const channels = []
        w.scene.traverse((obj) => {
          const u = obj.material?.uniforms
          const k = u?.kind?.value
          if (k >= 0 && k <= 2 && !channels[k])
            channels[k] = ['colorTex', 'normTex', 'armTex', 'heightTex'].map(
              (name) => u[name].value?.image?.width,
            )
        })
        return {
          jpg: expose(0.965),
          camera: w.camera.position.y,
          quality: options.quality,
          channels,
          gl: w.renderer.getContext().getError(),
        }
      },
      { x, z, yaw, pitch },
    )
    console.log(name, result.camera, result.quality)
    assert.equal(result.gl, 0)
    assert.deepEqual(
      result.channels,
      [2048, 2048, 4096].map((n) => Array(4).fill(n)),
    )
    assert.ok(result.jpg.length > 50000)
    await writeFile(folder + '/' + name + '.jpg', Buffer.from(result.jpg, 'base64'))
  }
})
