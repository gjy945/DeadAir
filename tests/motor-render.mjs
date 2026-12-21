import assert from 'node:assert/strict'
import { shoot } from '../scripts/studio.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
mkdirSync('.work/motor', { recursive: true })
await shoot({ width: 1120, height: 630 }, async (page) => {
  await page.evaluate(async () => {
    await sceneData(3, 3)
    s.nonce = 42
    s.fleet = m.garage.safeSpawn([], 0)
    m.garage.setFleet(s.fleet)
  })
  const result = await page.evaluate(async () => {
    const { showMap } = await import('/plan.js')
    draw(8)
    const fleet = w.scene.getObjectByName('garage-fleet')
    const canvas = document.createElement('canvas')
    const charts = []
    for (let f = 0; f < 6; f++) {
      const actor = { ...p, x: 126, z: 186, baseY: f * 4 }
      charts.push(showMap(canvas, m, actor, { ...state, players: [actor] }))
    }
    return { count: fleet.visible ? fleet.children[0].count : 0, charts }
  })
  assert.equal(result.count, 94)
  assert.ok(result.charts[0].includes('B2 回转道') && result.charts[5].includes('RF 回转道'))
  for (const [id, x, z, baseY, yaw, pitch] of [
    ['mouth', 172, 194.4, 0, 1.56, -0.04],
    ['slope', 158.7, 176, 0, 1.505, 0.09],
    ['cart', 126, 186.6, 4, 2.17, -0.18],
    ['donor', 127, 189.5, 12, 0.855, -0.12],
    ['lane', 154, 213.6, 8, 1.42, -0.036],
    ['roof', 157, 200, 20, -0.13, -0.095],
  ]) {
    const image = await page.evaluate(
      ({ id, x, z, baseY, yaw, pitch }) => {
        Object.assign(p, { x, z, baseY, yaw, pitch })
        s.rush = id === 'lane' ? { at: 9.7, baseY, sign: 1 } : null
        for (let i = 0; i < 3; i++) draw(10.23 + i * 0.02)
        return expose(0.94)
      },
      { id, x, z, baseY, yaw, pitch },
    )
    writeFileSync('.work/motor/' + id + '.jpg', Buffer.from(image, 'base64'))
  }
})
