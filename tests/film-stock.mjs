// Compare grading on the *same* loaded world, lens, simulation tick and pose.
// The left image uses the legacy exposure and fog equations, not a previous executable.
import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = process.env.SHOT_DIR || 'dist/film-stock'
mkdirSync(dir, { recursive: true })
const ids = process.argv.slice(2).map(Number)
const results = []
await shoot({ width: 640, height: 360 }, async (page) => {
  for (const level of ids.length ? ids : Array.from({ length: 12 }, (_, i) => i)) {
    const { jpeg, ...sample } = await page.evaluate(async (level) => {
      await window.sceneData(level)
      const { w, m, p, s, state, options, draw, gameView } = window
      if (level === 11) s.opaque = [1, 3]
      Object.assign(p, { taken: 31, bag: [], pitch: -0.09 })
      Object.assign(options, { fov: 68, motion: false })
      state.t = 7
      const stock = w.scene.userData.stock
      const sheet = document.createElement('canvas')
      sheet.width = 1920
      sheet.height = 360
      const ctx = sheet.getContext('2d')
      const gl = w.renderer.getContext()
      const sample = (baseline) => {
        w.scene.userData.stock = baseline ? [1, 0.03, 1, 0, 1, 1, 1] : stock
        w.scene.fog.density = baseline ? (m.idx === 0 ? 0.032 : 0.036) : stock[1]
        w.u.mistDensity.value = baseline
          ? Math.sqrt(m.idx === 2 ? 0.00052 : m.idx === 8 ? 0.00054 : 0.00089)
          : stock[1]
        draw(7)
        gl.finish()
        const start = performance.now()
        draw(7)
        ctx.drawImage(gameView, baseline ? 0 : 640, 0, 640, 360)
        gl.finish()
        return Math.round(performance.now() - start)
      }
      const before = sample(true),
        after = sample(false)
      ctx.filter = 'grayscale(1)'
      ctx.drawImage(gameView, 1280, 0, 640, 360)
      const data = ctx.getImageData(1280, 0, 640, 360).data
      const hist = new Uint32Array(256)
      for (let i = 0; i < data.length; i += 4) hist[data[i]]++
      const quantile = (q) => {
        let n = 0
        return hist.findIndex((x) => (n += x) >= 640 * 360 * q)
      }
      return {
        level: m.l.layer.number,
        title: m.l.title,
        before,
        after,
        gray: [0.05, 0.5, 0.95].map(quantile),
        textures: w.renderer.info.memory.textures,
        geometries: w.renderer.info.memory.geometries,
        jpeg: sheet.toDataURL('image/jpeg', 0.92).split(',')[1],
      }
    }, level)
    console.log(sample.level, sample.title, sample.before, sample.after, sample.gray)
    writeFileSync(dir + '/Level-' + sample.level + '.jpg', Buffer.from(jpeg, 'base64'))
    results.push(sample)
    writeFileSync(dir + '/measurements.json', JSON.stringify(results, null, 2))
  }
})
