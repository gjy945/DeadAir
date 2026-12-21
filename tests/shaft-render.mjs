// 在同一 WebGL 上下文切层，确保井筒的雾、反射与手电阴影不带入下一关。
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { shoot } from '../scripts/studio.mjs'
const dir = process.env.SHOT_DIR || '.work/shaft'
await mkdir(dir, { recursive: true })
await shoot({ width: 1440, height: 810 }, async (page) => {
  await page.evaluate(async () => {
    await sceneData(13)
    Object.assign(s, { nonce: 0, flow: 4, beam: 0, open: false })
  })
  for (const [name, x, z, level, yaw, pitch] of [
    ['walk', 25.4, 38.5, 7, -0.42, -0.13],
    ['well', 27.48, 35.15, 0, -1.15, -0.76],
    ['sea', 8.8, 35.05, 2, 0.16, -0.08],
    ['valves', 7.4, 34, 8, -0.09, -0.1],
    ['clock', 7.9, 33, 5, 0, -0.08],
    ['tide', 8.6, 35.92, 20, 0.2, -0.11],
    ['exit', 9, 39, 22, 1.57, -0.065],
  ]) {
    const b = await page.evaluate(
      async ([x, z, level, yaw, pitch]) => {
        const { deckY } = await import('/spiral.js')
        Object.assign(p, { x, z, baseY: deckY(level), yaw, pitch })
        w.optics.reset()
        for (let i = 0; i < 4; i++) draw(6 + i / 30, 0.064)
        return {
          shot: expose(0.94),
          err: w.renderer.getContext().getError(),
          mist: w.optics.u.stairwell.value,
          ceiling: w.camera.far > m.space.ceiling,
        }
      },
      [x, z, level, yaw, pitch],
    )
    assert.equal(b.err, 0)
    assert.ok(b.mist && b.ceiling)
    assert.ok(b.shot.length > 20000, name)
    await writeFile(dir + '/' + name + '.jpg', Buffer.from(b.shot, 'base64'))
  }
  const result = await page.evaluate(async () => {
    await sceneData(4)
    draw(8)
    return [w.renderer.getContext().getError(), w.optics.u.stairwell.value, !!w.optics.u.hazeNoise.value]
  })
  assert.deepEqual(result, [0, false, false])
  console.log('楼梯间七个机位与急诊切换通过')
})
