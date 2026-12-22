import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decodeEmbedded, releaseTextures } from '../public/bitmaps.js'

test('内嵌贴图按原尺寸解码，失败后让出队列', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'createImageBitmap')
  t.after(() =>
    original
      ? Object.defineProperty(globalThis, 'createImageBitmap', original)
      : delete globalThis.createImageBitmap,
  )
  let live = 0,
    max = 0
  globalThis.createImageBitmap = async (blob, options) => {
    assert.deepEqual(options, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
    assert.equal(blob.type, 'image/jpeg')
    max = Math.max(max, ++live)
    await new Promise((resolve) => setImmediate(resolve))
    live--
    const value = await blob.text()
    if (value === 'bad') throw new Error('invalid')
    return value
  }
  const run = (x) => decodeEmbedded(x, 'image/jpeg', { premultiplyAlpha: 'none' })
  const attempts = await Promise.allSettled(
    Array.from({ length: 48 }, (_, i) => run(i % 3 ? String(i) : 'bad')),
  )
  assert.equal(max, 4)
  assert.equal(attempts.filter((x) => x.status === 'rejected').length, 16)
  assert.equal(await run('ok'), 'ok')
})
test('切关只关闭自己的位图，同图多材质只关闭一次', () => {
  let closed = 0,
    disposed = 0
  const image = {
    close() {
      closed++
    },
  }
  const tex = (image) => ({
    image,
    dispose() {
      disposed++
    },
  })
  const owned = new Set([tex(image), tex(image), tex({}), tex(null)])
  releaseTextures(owned)
  releaseTextures(owned)
  assert.equal(disposed, 4)
  assert.equal(closed, 1)
  assert.equal(owned.size, 0)
})
