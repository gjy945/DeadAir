import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { chrome } from './graphics.mjs'
import { layout, CELL } from '../public/levels.js'
import { lighting } from '../public/surfaces.js'
import { columns } from '../public/charts.js'
import { pathToFileURL } from 'node:url'
// 检查实际解码的 RGB 数据。相邻地板的公共边在 JPEG 编码前共用同一个辐照度值。
const browser = await chromium.launch({ executablePath: chrome, args: ['--disable-gpu', '--no-sandbox'] })
try {
  const page = await browser.newPage()
  for (let i = 0; i < 10; i++) {
    const {
      atlas: { faces, lookup },
    } = lighting(layout(i))
    const pairs = []
    for (const [k, f] of faces.entries()) {
      if (f.ny !== 1) continue
      const next = lookup(f.x + CELL, f.z, 0, 1, 0)
      if (next !== undefined) pairs.push([k, next])
    }
    await page.goto(pathToFileURL('public/lighting/' + i + '.jpg').href)
    const res = await page.evaluate(
      async ({ pairs, columns }) => {
        const img = document.images[0]
        await img.decode()
        const width = img.naturalWidth,
          h = img.naturalHeight
        const ctx = new OffscreenCanvas(width, h).getContext('2d')
        ctx.drawImage(img, 0, 0)
        const { data } = ctx.getImageData(0, 0, width, h)
        const addr = (k, x, y) => ((Math.floor(k / columns) * 32 + y) * width + (k % columns) * 32 + x) * 4
        let sum = 0,
          high = 0,
          n = 0,
          low = 255,
          peak = 0
        for (const [a, b] of pairs) {
          for (let y = 1; y <= 30; y++) {
            const left = addr(a, 30, y),
              right = addr(b, 1, y)
            for (let c = 0; c < 3; c++) {
              const delta = Math.abs(data[left + c] - data[right + c])
              sum += delta
              high = Math.max(high, delta)
              peak = Math.max(peak, data[left + c])
              low = Math.min(low, data[left + c])
              n++
            }
          }
        }
        return { n, mean: +(sum / n).toFixed(3), high, low, peak }
      },
      { pairs, columns },
    )
    console.log(JSON.stringify({ i, ...res }))
    assert.ok(res.n > 50000 && res.mean < 3 && res.high < 26 && res.peak - res.low > 40)
  }
} finally {
  await browser.close()
}
