import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { layout, CELL } from '../public/levels.js'
import { lighting, batches, random } from '../public/surfaces.js'
import { breach, ceilingLoss } from '../public/collapse.js'
import { damagedWall } from '../public/plaster.js'
import { oldBaths } from '../public/natatorium.js'
import { traces } from '../public/daylight.js'

const env = (idx) => ({ idx, bake: () => [1, 1, 1], atlas: { rows: 1, lookup: () => 0 } })

test('十层受损部位避开交互点、门和灯具，垂线保留足够净高', () => {
  for (let idx = 0; idx < 10; idx++) {
    const e = lighting(layout(idx))
    const { map } = e
    let holes = 0,
      walls = 0
    for (const { i, j } of map.paths) {
      const seed = random(i, j, 41)
      const side = breach(e, i, j, seed)
      if (side) {
        holes++
        assert.ok(map.blank(i, j))
        assert.ok(!e.lamps.some((l) => l.i === i && l.j === j))
        const b = batches(env(idx))
        ceilingLoss(b, idx, 0, 0, e.h, side, seed)
        const { position } = b.pack()[3]
        for (let k = 1; k < position.length; k += 3)
          assert.ok(position[k] < 0.027 || position[k] > 2.24, '悬垂高度 ' + position[k])
      }
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (map.at(i + dx, j + dz) !== '#') continue
        const seed = random(i, j, 111 + dx + dz * 5)
        assert.equal(damagedWall(e, i, j, dx, dz, seed, true), false)
        if (damagedWall(e, i, j, dx, dz, seed, false)) {
          assert.ok(map.blank(i, j))
          walls++
        }
      }
    }
    assert.ok(walls > 0)
    if (idx === 2) assert.equal(holes, 0)
    else assert.ok(holes > 0 && holes < map.paths.length * 0.05)
  }
})
test('吊顶破口的实际三角形面积、方向与二次光照图匹配', () => {
  for (const side of [-1, 1]) {
    const b = batches(env(0))
    b.surface(2, 0, 3, 0, 0, -1, 0, CELL, CELL, [1, 1, 1], 2.6, side)
    const { position, condition, idx, radianceUV } = b.pack()[2]
    assert.equal(idx.length, 56 * 6)
    assert.equal(position.length, 81 * 3)
    assert.equal(condition.length, 81 * 4)
    assert.equal(radianceUV.length, 81 * 2)
    for (let i = 0; i < idx.length; i += 3) {
      const at = (axis) => [0, 1, 2].reduce((s, n) => s + position[3 * idx[i + n] + axis] / 3, 0)
      assert.ok(Math.abs(at(0) - side * 0.325) > 0.65 || Math.abs(at(2)) > 0.325)
      assert.equal(condition[4 * idx[i]], side)
    }
  }
})
test('双鲤壁画使用三比一贴图，单据和拱券在同一批次内保留各自的材质坐标', () => {
  const bytes = readFileSync(new URL('../public/tex/carp.png', import.meta.url))
  assert.equal(bytes.readUInt32BE(16), 3 * bytes.readUInt32BE(20))
  const b = batches(env(2))
  oldBaths(b)
  traces({ coords: (x, z) => [x, z] }, 0, 0.7, null, b, 0)
  const { uv, position, idx } = b.pack()[3]
  assert.ok(position.every(Number.isFinite))
  assert.ok(idx.every((i) => i < position.length / 3))
  const codes = uv.filter((v, i) => i % 2)
  assert.equal(codes.filter((v) => v >= 2 && v <= 3).length, 33 * 11)
  assert.ok(codes.some((v) => v >= 8 && v <= 9))
  assert.ok(codes.every((v) => v === 0 || (v >= 2 && v <= 3) || (v >= 8 && v <= 9)))
})
