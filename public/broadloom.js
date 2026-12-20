import * as T from './vendor/three.module.min.js'

// 短绒地毯。单次生成一张可平铺的绒面数据图，RG 存纤维偏向，B 存粗糙度，A 存短绒明暗。
export function broadloom(ultra) {
  const width = ultra ? 1024 : 512
  const pixels = new Uint8Array(width * width * 4)
  let seed = 1717
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5
  const row = new Float32Array(width)
  for (let x = 0; x < width; x++) row[x] = rand()
  for (let y = 0; y < width; y++) {
    const binding = rand()
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const pile = rand(),
        turn = rand()
      const nap = 0.7 * pile + 0.14 * row[x] + 0.16 * binding
      pixels[i] = 128 + 42 * turn
      pixels[i + 1] = 128 + 46 * nap
      pixels[i + 2] = 222 + 24 * nap
      pixels[i + 3] = 192 + 66 * nap + 16 * turn
    }
  }
  const t = new T.DataTexture(pixels, width, width)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.generateMipmaps = true
  t.anisotropy = ultra ? 16 : 4
  t.needsUpdate = true
  return t
}
