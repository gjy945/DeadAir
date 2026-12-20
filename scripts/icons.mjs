// 从游戏已有的 SVG 生成桌面资源。PNG、ICO 随源码分发，普通打包无需浏览器。
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { chrome } from '../tests/graphics.mjs'

const logo = 'data:image/svg+xml;base64,' + readFileSync('public/icon.svg').toString('base64')
const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]
const browser = await chromium.launch({ executablePath: chrome, headless: true })
try {
  const page = await browser.newPage()
  const header = Buffer.alloc(6 + 16 * sizes.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  const chunks = [header]
  let offset = header.length
  for (const [index, size] of sizes.entries()) {
    const image = await page.evaluate(
      async ({ logo, size }) => {
        const img = new Image()
        img.src = logo
        await img.decode()
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = size
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, size, size)
        if (size >= 128) return canvas.toDataURL().split(',')[1]
        return Array.from(ctx.getImageData(0, 0, size, size).data)
      },
      { logo, size },
    )
    let bytes
    if (typeof image === 'string') {
      bytes = Buffer.from(image, 'base64')
      if (size === 256) writeFileSync('desktop/icon.png', bytes)
    } else {
      // 小图使用 32 位 DIB 和逐行对齐的 AND 遮罩，兼容 NSIS 及资源管理器。
      const mask = 40 + size * size * 4,
        stride = Math.ceil(size / 32) * 4
      bytes = Buffer.alloc(mask + stride * size)
      bytes.writeUInt32LE(40, 0)
      bytes.writeInt32LE(size, 4)
      bytes.writeInt32LE(size * 2, 8)
      bytes.writeUInt16LE(1, 12)
      bytes.writeUInt16LE(32, 14)
      bytes.writeUInt32LE(size * size * 4, 20)
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const i = ((size - y - 1) * size + x) * 4,
            k = 40 + (y * size + x) * 4
          bytes.set([image[i + 2], image[i + 1], image[i], image[i + 3]], k)
          if (!image[i + 3]) bytes[mask + y * stride + (x >> 3)] |= 128 >> (x & 7)
        }
    }
    const pos = 6 + 16 * index
    header[pos] = header[pos + 1] = size & 255
    header.writeUInt16LE(1, pos + 4)
    header.writeUInt16LE(32, pos + 6)
    header.writeUInt32LE(bytes.length, pos + 8)
    header.writeUInt32LE(offset, pos + 12)
    chunks.push(bytes)
    offset += bytes.length
  }
  writeFileSync('desktop/icon.ico', Buffer.concat(chunks))
} finally {
  await browser.close()
}
