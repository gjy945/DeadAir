import { test } from 'node:test'
import assert from 'node:assert/strict'
import { elevation, posts } from '../public/island.js'
import { patchSize, shorePatch } from '../public/island-flora.js'

test('灯塔 · 两人反向走过同一片草坡，植被和碎石的位置一致', () => {
  const squares = []
  const path = (x, z) => Math.max(0, 1 - Math.abs(x - z) / 3)
  for (const { x, z } of posts) {
    const i = Math.floor(x / patchSize),
      j = Math.floor(z / patchSize)
    squares.push([i, j], [i + 1, j], [i, j - 1])
  }
  const a = squares.map(([i, j]) => shorePatch(i, j, path))
  const b = squares
    .reverse()
    .map(([i, j]) => shorePatch(i, j, path))
    .reverse()
  assert.deepEqual(a, b)
  assert.equal(new Set(a.flat().map((o) => o.id)).size, 4)
  for (const p of a.flat()) {
    const ground = elevation(p.x, p.z)
    assert.ok(p.h > 0 && p.y <= ground && p.y > ground - 0.12)
    if (posts.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 3)) {
      assert.notEqual(p.id, 'bracken-fern')
      assert.ok(p.h < 0.4 || p.id === 'reef-rock-small')
    }
  }
})
test('灯塔 · 电缆小路中央不长高草，深水不刷草石', () => {
  for (let j = 153; j < 275; j++) {
    const path = shorePatch(144, j, () => 1)
    assert.ok(path.every((p) => p.id === 'reef-rock-small'))
  }
  assert.deepEqual(
    shorePatch(2, 2, () => 0),
    [],
  )
})
