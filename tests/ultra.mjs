/* global sceneData,w,draw,options */
import { shoot } from '../scripts/studio.mjs'
import assert from 'node:assert/strict'
await shoot({ width: 1280, height: 720 }, async (page) => {
  await page.evaluate(async () => sceneData(4, 3))
  for (const quality of [1.5, 1.25, 1, 0.8, 1.25, 1.5, 0.6]) {
    const sample = await page.evaluate(async (quality) => {
      Object.assign(window.p, { bag: ['lamp'], slot: 0, taken: 1, light: false })
      w.resize(quality)
      await w.qualityReady
      options.quality = quality
      for (let i = 0; i < 4; i++) draw(1 + i / 30)
      return {
        ultra: w.u.ultra.value,
        viewport: w.renderer.domElement.width,
        imprints: w.tex.imprints.image.width,
        wood: w.tex.wood_table_001.image.width,
        material: w.tex.painted_plaster_wall.image.width,
        cloth: w.tex['denim_fabric_05-n'].image.width,
        beam: w.rig.beam.image.width,
        cast: w.rig.ceiling.image.width,
        reflect: w.rt.width,
        mip: w.rt.texture.generateMipmaps,
        hand: w.near.lamp.map.image.width,
        arm: w.near.lamp.roughnessMap.image.width,
        probe: w.near.cube?.width || 0,
        closeShadow: w.near.plate?.width || 0,
        room: w.tex.wallAge.image.width,
        atlas: w.tex.irradiance.image.width,
        flip: w.tex.irradiance.flipY,
        samples: w.optics.u.taps.value,
        webgl: w.renderer.getContext().getError(),
      }
    }, quality)
    console.log(quality, JSON.stringify(sample))
    const ultra = quality > 1
    assert.equal(sample.ultra, Number(ultra))
    assert.equal(sample.imprints, ultra ? 2048 : 1024)
    assert.equal(sample.wood, ultra ? 2048 : 1024)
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
    assert.equal(sample.hand, ultra ? 4096 : 1024)
    assert.equal(sample.arm, sample.hand)
    assert.equal(sample.room, ultra ? 2048 : 1024)
    assert.equal(sample.probe, ultra ? 192 : 0)
    assert.equal(sample.closeShadow, ultra ? 1024 : 0)
    assert.equal(sample.webgl, 0)
  }
  const readback = await page.evaluate(async () => {
    w.resize(1.5)
    await w.qualityReady
    options.quality = 1.5
    const near = w.near,
      r = w.renderer,
      player = window.p
    const sample = () => {
      const bytes = new Uint8Array(192 * 192 * 4)
      return Array.from({ length: 6 }, (_, face) => {
        r.readRenderTargetPixels(near.cube, 0, 0, 192, 192, bytes, face)
        let sum = 0
        for (let k = 0; k < bytes.length; k += 4) sum += bytes[k] + bytes[k + 1] + bytes[k + 2]
        return sum
      })
    }
    draw(3)
    const first = sample()
    player.x += 0.42
    for (let i = 1; i <= 12; i++) draw(3 + i / 30)
    const next = sample()
    const active = near.intensity.value
    player.bag = []
    draw(4)
    return {
      first,
      next,
      active,
      empty: near.intensity.value,
      restored: r.getRenderTarget() === null,
      error: r.getContext().getError(),
    }
  })
  console.log('探针六面回读', readback)
  assert.ok(readback.first.every((n) => n > 0))
  assert.ok(new Set(readback.first).size >= 4)
  assert.notDeepEqual(readback.next, readback.first)
  assert.ok(readback.active > 0.95)
  assert.equal(readback.empty, 0)
  assert.equal(readback.restored, true)
  assert.equal(readback.error, 0)
  const latest = await page.evaluate(async () => {
    w.resize(1.25)
    const old = w.qualityReady
    w.resize(1)
    await Promise.all([old, w.qualityReady])
    return [w.u.ultra.value, w.near.lamp.map.image.width, !!w.near.cube]
  })
  assert.deepEqual(latest, [0, 1024, false])
})
