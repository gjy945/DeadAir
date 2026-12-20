import test from 'node:test'
import assert from 'node:assert/strict'
import { layout, center, solid } from '../public/levels.js'
import { lighting, batches, random } from '../public/surfaces.js'
import { fabricGrid } from '../public/patina.js'
import { remnantSite, remnants, corkBuoy } from '../public/remnants.js'
import { breach } from '../public/collapse.js'

test('通行磨损图保留十张地图灯位与天窗，实墙、方柱和圆柱按不同轮廓记录', () => {
  for (let idx = 0; idx < 10; idx++) {
    const env = lighting(layout(idx))
    const { map, sky, lamps } = env
    const bytes = fabricGrid(env)
    const original = sky?.map((v) => v * 255) ?? new Uint8Array(map.w * map.h)
    if (idx === 0)
      for (const l of lamps) original[l.i + map.w * l.j] = Math.min(255, Math.round(l.energy * 200))
    assert.deepEqual(
      bytes.filter((v, n) => n % 4 === 0),
      original,
    )
    let tracks = 0
    for (let j = 0; j < map.h; j++)
      for (let i = 0; i < map.w; i++) {
        const k = 4 * (j * map.w + i)
        const s = map.at(i, j)
        const [type, x, z] = bytes.subarray(k + 1, k + 4)
        if (s === '#') assert.deepEqual([type, x, z], [1, 130, 130])
        if (s === 'P')
          assert.deepEqual(
            [type, x, z],
            [1, idx === 3 ? 48 : idx === 0 ? 61 : 59, idx === 3 ? 48 : idx === 0 ? 61 : 59],
          )
        if (idx === 2 && s === 'O' && map.district(i, j)) assert.deepEqual([type, x, z], [3, 108, 108])
        if (type === 0 && (x || z)) {
          tracks++
          assert.ok(!solid(s))
          if (x) assert.ok(!solid(map.at(i - 1, j)) && !solid(map.at(i + 1, j)))
          if (z) assert.ok(!solid(map.at(i, j - 1)) && !solid(map.at(i, j + 1)))
        }
      }
    assert.ok(tracks > 0)
    map.setStage(3)
    map.features.setDoors(map.features.doors.map((d) => d.number))
    assert.deepEqual(fabricGrid(env), bytes)
  }
})

const batch = (idx) => batches({ idx, bake: () => [1, 1, 1] })
test('入口小件与掉落顶板错开，断线、票根和卷页不进入行走高度，分块重建后保持一致', () => {
  for (let idx = 0; idx < 10; idx++) {
    const env = lighting(layout(idx))
    const { map } = env
    const i = map.spawn.i,
      j = map.spawn.j - 1
    const site = remnantSite(map, i, j, 0)
    if (idx === 2) {
      assert.equal(site, undefined)
      continue
    }
    assert.ok(site)
    assert.equal(breach(env, i, j, random(i, j, 41)), 0)
    const build = () => {
      const b = batch(idx)
      remnants(b, idx, random(i, j, 9))
      return b.pack()
    }
    const a = build()
    assert.deepEqual(a, build())
    assert.equal(a[4].position.length, 0)
    assert.ok(a[3].position.length > 0)
    for (const { position, normal, idx: indices } of a) {
      assert.ok(position.every(Number.isFinite) && normal.every(Number.isFinite))
      assert.ok(indices.every((k) => k < position.length / 3))
      for (let v = 1; v < position.length; v += 3)
        assert.ok(position[v] >= -0.001 && position[v] < 0.073, idx + ' 高度 ' + position[v])
    }
  }
})
test('救生圈锁在入口实体柱的可见面，绳尾穿过水面，包布与金属分批', () => {
  const m = layout(2)
  assert.equal(m.at(11, 17), 'P')
  const b = batch(2)
  corkBuoy(b)
  const parts = b.pack()
  const { position } = parts[7]
  assert.ok(parts[3].position.length && position.length)
  let low = Infinity,
    high = -Infinity
  for (let k = 0; k < position.length; k += 3) {
    assert.ok(Math.abs(position[k] - center(11)) < 0.59)
    low = Math.min(low, position[k + 1])
    high = Math.max(high, position[k + 1])
    assert.ok(position[k + 2] - center(17) > 0.59)
  }
  assert.ok(low < 0 && high > 1.5)
})
