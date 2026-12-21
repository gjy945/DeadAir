// 走正式 WebGL 渲染路径，检查近看时的表面纹理与开关材质绑定，留同机位照片供复核。
import { shoot } from '../scripts/studio.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir = '.work/trim-check'
await mkdir(dir, { recursive: true })
await shoot({ width: 1120, height: 672 }, async (page) => {
  for (const id of [0, 7, 1]) {
    const result = await page.evaluate(async (id) => {
      await sceneData(id)
      const o = m.items.find((o) => o.n && o.kind !== 'field')
      Object.assign(p, point(o.i, o.j), { bag: ['lamp'], slot: 0, light: false, pitch: -0.31 })
      p.yaw = face(p, o)
      w.stream.update(p, 0, -1, true)
      await w.stream.warm(p)
      for (let j = 0; j < 4; j++) {
        await new Promise(requestAnimationFrame)
        draw(4 + j / 30)
      }
      const samples = new Set(),
        tags = new Set()
      w.scene.traverse((obj) => {
        const u = obj.material?.uniforms
        if (!u?.colorTex) return
        samples.add(u.colorTex.value?.image?.src?.split('/').pop())
        if (u.stock?.value) tags.add(u.stock.value)
      })
      return { jpg: expose(), samples: [...samples].filter(Boolean), stock: [...tags] }
    }, id)
    await writeFile(dir + '/' + id + '.jpg', Buffer.from(result.jpg, 'base64'))
    console.log(id, result.samples, result.stock)
    if (id === 0) {
      for (const asset of [
        'Carpet016_2K-JPG_Color.jpg',
        'Wallpaper6_2K-JPG_diffuse.jpg',
        'OfficeCeiling001_4K-JPG_Color.jpg',
      ])
        assert.ok(result.samples.includes(asset), asset)
    }
    if (id === 7) assert.ok(result.samples.includes('Wallpaper10_2K-JPG_diffuse.jpg'))
    if (id === 7) assert.ok(result.samples.includes('Carpet015_2K-JPG_Color.jpg'))
    if (id === 0 || id === 1) assert.ok(result.stock.includes(5) && result.stock.includes(6))
  }
})
