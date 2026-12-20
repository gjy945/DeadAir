// 从引擎直接导出的同机位 JPEG 读取中央区域。只衡量亮度变化，不替代逐关看图。
import { chromium } from 'playwright-core'
import { chrome } from './graphics.mjs'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'

const [before = 'docs/v2121/cinema', after = 'docs/v213/cinema'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox', '--disable-gpu'] })
try {
  const p = await b.newPage()
  const samples = []
  for (let id = 0; id < 10; id++) {
    const pair = []
    for (const dir of [before, after]) {
      await p.goto(pathToFileURL(join(dir, 'frame' + id + '.jpg')).href)
      pair.push(
        await p.evaluate(async () => {
          const image = document.images[0]
          await image.decode()
          const { naturalWidth: w, naturalHeight: h } = image
          const ctx = new OffscreenCanvas(w, h).getContext('2d')
          ctx.drawImage(image, 0, 0)
          const { data } = ctx.getImageData(
            Math.round(0.1 * w),
            Math.round(0.1 * h),
            Math.round(0.8 * w),
            Math.round(0.8 * h),
          )
          const hist = new Uint32Array(256)
          for (let i = 0; i < data.length; i += 4) {
            const y = Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2])
            hist[y]++
          }
          const pixels = data.length / 4
          const percentile = (k) => {
            let n = 0
            return hist.findIndex((v) => (n += v) >= pixels * k)
          }
          return {
            w,
            h,
            p05: percentile(0.05),
            p50: percentile(0.5),
            p95: percentile(0.95),
            black: +((hist[0] * 100) / pixels).toFixed(3),
            white: +((hist[255] * 100) / pixels).toFixed(3),
          }
        }),
      )
    }
    const [a, c] = pair
    assert.ok(a.w === c.w && a.h === c.h, '相机输出分辨率改变 ' + id)
    assert.ok(c.p95 > c.p05 + 5, '画面没有明暗层次 ' + id)
    assert.ok(Math.abs(c.p50 - a.p50) < 22, '同一场景的中位亮度漂移过大 ' + id)
    samples.push({ index: id, before: a, after: c })
  }
  console.log(JSON.stringify(samples, null, 2))
} finally {
  await b.close()
}
