import { shoot } from '../scripts/studio.mjs'
import { writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir = process.env.SHOT_DIR || '.work/suburb'
await mkdir(dir, { recursive: true })
await shoot({ width: 1120, height: 650 }, async (page) => {
  for (const [name, x, z, yaw, pitch, light, baseY = 0, time = 1, off = false] of [
    ['lane', 209, 536, 0.07, -0.044, false],
    ['porch', 205, 522, 0.91, 0.015, false],
    ['inside', 196.22, 516.26, 0.57, -0.11, true],
    ['twin', 32.5, 445, 0, -0.04, false],
    ['dial', 194.5, 515.39, 0.24, -0.29, false],
    ['stairs', 191.1, 519.22, 0, 0.25, true],
    ['upstairs', 194.3, 516.8, 0.12, -0.14, true, 3.18],
    ['clouds', 209, 528, 0, 0.32, false],
    ['alley', 204, 514, -0.92, -0.125, false],
    ['rain', 212, 527, 0.27, -0.19, false],
    ['overcast', 209, 536, 0.07, -0.044, false, 0, 57],
    ['off', 209, 536, 0.07, -0.044, false, 0, 1, true],
    ['hunt', 209, 536, 0.07, -0.044, true],
    ['path', 209, 10, 0.1, -0.04, false],
  ]) {
    const result = await page.evaluate(
      async ({ pos, time, off, hunt }) => {
        if (!window.m) {
          await sceneData(12)
          window.passes = { moon: 0, street: 0 }
          function track(shadow, name) {
            const update = shadow.updateMatrices.bind(shadow)
            shadow.updateMatrices = (...args) => {
              window.passes[name]++
              return update(...args)
            }
          }
          track(w.key.shadow, 'moon')
          for (const light of w.stream.pool) track(light.shadow, 'street')
        }
        window.passes.moon = window.passes.street = 0
        s.open = off
        if (hunt) {
          const { sentries } = await import('/suburb.js')
          state.echoes = sentries
            .slice(1)
            .map(([i, j]) => ({ ...point(i, j), yaw: 0, mode: 'still', active: true }))
          Object.assign(state.enemy, {
            x: 208.3,
            z: 530.8,
            mode: 'hunt',
            active: true,
            yaw: 0,
            intent: 'gallop',
            since: 0,
          })
        } else {
          state.echoes = []
          state.enemy.active = false
        }
        Object.assign(p, pos, { slot: 0, bag: ['lamp'] })
        for (let j = 0; j < 3; j++) {
          await new Promise(requestAnimationFrame)
          draw(time + j / 60)
        }
        return {
          passes: window.passes,
          jpg: expose(),
          sky: w.scene.environment.image.width,
          reflect: w.u.mirrorTex.value?.image.width,
          dogs: w.pack.filter((m) => m?.root.visible).length,
          power: w.stream.pool.reduce((a, l) => a + l.intensity, 0),
          error: w.renderer.getContext().getError(),
          lamps: w.stream.lights.length,
          shadows: w.stream.pool.filter((a) => a.castShadow).length,
        }
      },
      { pos: { x, z, yaw, pitch, light, baseY }, time, off, hunt: name === 'hunt' },
    )
    await writeFile(dir + '/' + name + '.jpg', Buffer.from(result.jpg, 'base64'))
    console.log(name, result.sky, result.reflect, result.lamps, result.shadows)
    if (name === 'hunt') assert.equal(result.dogs, 9)
    assert.equal(result.passes.moon, 3)
    if (off) {
      assert.equal(result.power, 0)
      assert.equal(result.passes.street, 0)
    }
    if (name === 'hunt') assert.ok(result.passes.street > 0)
    if (name === 'lane') assert.ok(result.power > 0)
    assert.equal(result.error, 0)
    assert.equal(result.shadows, 5)
    assert.ok(result.lamps > 100)
    assert.equal(result.sky, 2048)
    assert.ok(result.reflect > 400)
  }
})
