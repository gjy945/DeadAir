import test from 'node:test'
import assert from 'node:assert/strict'
import { horizon, sightChunks } from '../public/horizon.js'
import { layout, episodes, point, keyOf, CELL } from '../public/levels.js'

test('每关远裁面覆盖对角线。室内从格边斜看、转身或隔着敞门观察，沿线分块与尽头墙体都保留', () => {
  for (const i of episodes.keys()) {
    const m = layout(i)
    assert.ok(horizon(m) > Math.hypot(m.w, m.h) * CELL)
    if (m.l.outdoor) continue
    for (let k = 0; k < m.paths.length; k += 47) {
      const site = m.paths[k],
        view = sightChunks(m, site)
      for (let a = 0; a < 96; a++) {
        const x = site.i + (a % 2 ? 0.06 : 0.94),
          z = site.j + (a % 4 < 2 ? 0.05 : 0.95)
        const dx = Math.cos((a * Math.PI) / 48),
          dz = Math.sin((a * Math.PI) / 48)
        for (let d = 0.03; d < m.w + m.h; d += 0.09) {
          const u = Math.floor(x + d * dx),
            v = Math.floor(z + d * dz),
            key = keyOf(Math.floor(u / m.stride), Math.floor(v / m.stride))
          if (m.chunks.has(key)) assert.ok(view.has(key), [i, k, u, v, key])
          if (!m.at(u, v) || m.at(u, v) === '#') break
        }
      }
    }
  }
})
test('超过旧裁面的 400 米窄廊也保留尽头，实墙后可见组允许剔除', () => {
  const m = { stride: 8, w: 160, h: 16, chunks: new Map(), at: (i, j) => (j === 7 ? '.' : '#') }
  for (let i = 0; i < 20; i++) for (let j = 0; j < 2; j++) m.chunks.set(keyOf(i, j), true)
  const visible = sightChunks(m, point(1, 7))
  for (let i = 0; i < 20; i++) assert.ok(visible.has(keyOf(i, 0)))
})
