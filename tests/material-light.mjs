/* global w,p,s,sceneData,draw,expose */
// 同一入口机位分别开关手电，检查运行时真的绑定了该关的光照图。熄灯层禁止手电。
import { shoot } from '../scripts/studio.mjs'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
process.env.QUALITY ??= '1.5'
const dir = process.env.SHOT_DIR || '.work/material-light'
await mkdir(dir, { recursive: true })
const selected = process.argv.slice(2).map(Number)
await shoot({ width: 960, height: 540 }, async (page) => {
  for (let episode = 0; episode < 12; episode++) {
    if (selected.length && !selected.includes(episode)) continue
    const out = await page.evaluate(async (episode) => {
      const title = await sceneData(episode)
      if (episode === 11) s.opaque = [1, 3]
      Object.assign(p, { bag: ['lamp'], slot: 0, taken: 1, light: false, pitch: -0.12, yaw: 0.28 })
      const frames = []
      for (const light of [false, true]) {
        p.light = light
        for (let i = 0; i < 5; i++) {
          await new Promise(requestAnimationFrame)
          draw(2 + i / 30)
        }
        const gl = w.renderer.getContext()
        frames.push({
          jpg: expose(0.965),
          error: gl.getError(),
          lost: gl.isContextLost(),
          flash: w.u.flash.value,
          key: w.u.keyPower.value,
        })
      }
      return {
        title,
        frames,
        atlas: w.tex.irradiance.image.src.split('/').pop(),
        height: w.tex.irradiance.image.height,
        expected: w.env.atlas.rows * 32,
      }
    }, episode)
    assert.equal(out.atlas, episode + '.jpg')
    assert.equal(out.height, out.expected)
    assert.equal(out.frames[0].flash, 0)
    assert.equal(out.frames[1].flash, episode === 9 ? 0 : 1)
    console.log(out.title, ...out.frames.map((f) => [f.flash, f.key, f.error]))
    for (const [i, f] of out.frames.entries()) {
      assert.equal(f.lost, false)
      assert.equal(f.error, 0)
      assert.ok(f.jpg.length > 8000)
      await writeFile(dir + '/' + episode + '-' + i + '.jpg', Buffer.from(f.jpg, 'base64'))
    }
    if (episode !== 9) assert.notEqual(out.frames[0].jpg, out.frames[1].jpg)
  }
})
