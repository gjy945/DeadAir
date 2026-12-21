import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
process.env.QUALITY ??= '1.5'
const dir = process.env.SHOT_DIR || '.work/pool-light'
mkdirSync(dir, { recursive: true })
await shoot({ width: 1334, height: 750 }, async (page) => {
  await page.evaluate(async () => {
    await sceneData(2)
  })
  for (const [name, x, z, yaw, pitch] of [
    ['entry', null, null, 0, -0.12],
    ['water', 12, 10, 0.21, -0.25],
    ['ceiling', 12, 11, 0.42, 0.31],
    ['tiles', 10, 10, 1.22, -0.26],
    ['hall', 12, 14, 0, -0.064],
    ['back', 12, 7, 3.09, 0.03],
  ]) {
    const shot = await page.evaluate(
      async ([x, z, yaw, pitch]) => {
        Object.assign(p, x ? point(x, z) : m.spawn, { yaw, pitch })
        w.stream.update(p, 0, -1, true)
        await w.stream.warm(p)
        w.optics.reset()
        for (let i = 0; i < 6; i++) draw(8 + i / 30)
        return {
          jpg: expose(0.94),
          error: w.renderer.getContext().getError(),
          mirror: w.u.mirrorTex.value === w.rt.texture,
        }
      },
      [x, z, yaw, pitch],
    )
    assert.equal(shot.error, 0, name)
    assert.ok(shot.mirror && shot.jpg.length > 20000, name)
    writeFileSync(dir + '/' + name + '.jpg', Buffer.from(shot.jpg, 'base64'))
  }

  for (const quality of [1, 1.5]) {
    const result = await page.evaluate(async (quality) => {
      options.quality = quality
      w.resize(quality)
      await w.qualityReady
      draw(10 + quality)
      const sizes = ['rounded_square_tiled_wall', 'square_tiles', 'long_white_tiles'].flatMap((name) =>
        ['', '-n', '-arm', '-height'].map((suffix) => w.tex[name + suffix].image.width),
      )
      return {
        sizes,
        error: w.renderer.getContext().getError(),
        mirror: w.u.mirrorTex.value?.image.width,
        hd: w.hdLoaded,
      }
    }, quality)
    assert.deepEqual(result, {
      sizes: Array(12).fill(2048),
      error: 0,
      mirror: quality === 1 ? 768 : 2880,
      hd: quality > 1,
    })
  }
  console.log('泳池六个机位、两档贴图与反射切换通过')
})
