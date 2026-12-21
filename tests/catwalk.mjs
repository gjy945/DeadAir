import { shoot } from '../scripts/studio.mjs'
import { writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const folder = '.work/catwalk'
await mkdir(folder, { recursive: true })
await shoot({ width: 1200, height: 700 }, async (page) => {
  for (const [name, x, z, baseY, yaw, pitch] of [
    ['stairs', 16.89, 35.04, 0, -Math.PI / 2, -0.011],
    ['deck', 25.24, 35.23, 2.12, -1.45, -0.22],
    ['trip', 32.58, 35.49, 2.12, 0.08, -0.34],
    ['close', 32.52, 34.77, 2.12, 0.013, -0.37],
    ['beneath', 27.25, 39.5, 0, 0.06, 0.048],
  ]) {
    const result = await page.evaluate(
      async (pos) => {
        if (!window.m) await sceneData(10, -1, pos)
        Object.assign(p, pos, { bag: ['lamp'], slot: 0, light: false })
        w.stream.update(p, 0, -1, true)
        await w.stream.warm(p)
        for (let i = 0; i < 6; i++) {
          await new Promise(requestAnimationFrame)
          draw(3.3 + i / 30)
        }
        let plates = 0
        w.scene.traverse((o) => {
          if (o.material?.map === w.tex.metal_grate_rusty && o.isMesh) plates++
        })
        return { jpg: expose(), plates, y: w.camera?.position.y }
      },
      { x, z, baseY, yaw, pitch },
    )
    console.log(name, result.plates, result.y)
    assert.equal(result.plates, 1)
    assert.ok(Math.abs(result.y - baseY - 1.6) < 0.025)
    await writeFile(folder + '/' + name + '.jpg', Buffer.from(result.jpg, 'base64'))
  }
})
