/* global sceneData,w,draw,options */
import { shoot } from '../scripts/studio.mjs'
import assert from 'node:assert/strict'
await shoot({ width: 1280, height: 720 }, async (page) => {
  await page.evaluate(async () => sceneData(4, 3))
  for (const quality of [1.5, 1.25, 1, 0.8, 1.25, 1.5, 0.6]) {
    const sample = await page.evaluate(async (quality) => {
      w.resize(quality)
      await w.qualityReady
      options.quality = quality
      for (let i = 0; i < 4; i++) draw(1 + i / 30)
      return {
        ultra: w.u.ultra.value,
        viewport: w.renderer.domElement.width,
        material: w.tex.painted_plaster_wall.image.width,
        cloth: w.tex['denim_fabric_05-n'].image.width,
        beam: w.rig.beam.image.width,
        cast: w.rig.ceiling.image.width,
        reflect: w.rt.width,
        mip: w.rt.texture.generateMipmaps,
        atlas: w.tex.irradiance.image.width,
        flip: w.tex.irradiance.flipY,
        samples: w.optics.u.taps.value,
        webgl: w.renderer.getContext().getError(),
      }
    }, quality)
    console.log(quality, JSON.stringify(sample))
    const ultra = quality > 1
    assert.equal(sample.ultra, Number(ultra))
    assert.equal(sample.viewport, Math.round(1280 * quality))
    assert.equal(sample.material, ultra ? 2048 : 1024)
    assert.equal(sample.cloth, sample.material)
    assert.equal(sample.beam, quality === 1.5 ? 3072 : ultra ? 1536 : 768)
    assert.equal(sample.cast, quality === 1.5 ? 4096 : ultra ? 2048 : 896)
    assert.equal(sample.reflect, quality === 1.5 ? 2880 : ultra ? 1536 : 480)
    if (quality >= 0.8) assert.equal(sample.samples, quality === 1.5 ? 36 : ultra ? 24 : quality === 1 ? 12 : 7)
    assert.equal(sample.mip, quality === 1.5)
    assert.equal(sample.atlas, 3584)
    assert.equal(sample.flip, false)
    assert.equal(sample.webgl, 0)
  }
  const latest = await page.evaluate(async () => {
    w.resize(1.25)
    const old = w.qualityReady
    w.resize(1)
    await Promise.all([old, w.qualityReady])
    return w.u.ultra.value
  })
  assert.equal(latest, 0)
})
