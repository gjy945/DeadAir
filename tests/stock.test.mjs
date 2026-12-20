import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from '../public/vendor/three.module.min.js'
import { batches, random } from '../public/surfaces.js'
import { print } from '../public/imprints.js'
import { switchboard, drawers, cot, reservoir } from '../public/workshop-props.js'
import { pennants } from '../public/natatorium.js'
import { substrates, stockIndex } from '../public/stock.js'
import { filingCabinet } from '../public/interiors.js'

const build = () => batches({ idx: 4, bake: () => [1, 1, 1] })
function bounds(parts) {
  const all = new T.Box3()
  for (const { position, idx, condition, normal } of parts) {
    if (!position.length) continue
    assert.ok(position.every(Number.isFinite) && normal.every(Number.isFinite))
    assert.ok(idx.every((i) => i < position.length / 3))
    if (condition) assert.equal(condition.length, (position.length * 4) / 3)
    all.union(new T.Box3().setFromArray(position))
  }
  return all
}
test('纸、木、布、皮按材质合批，印刷品保留独立 UV，普通设备不混入灯具', () => {
  const b = build()
  for (const [name, k] of stockIndex) {
    assert.ok(substrates[k - 6])
    b.box(0, 1, 0, 0.2, 0.1, 0.4, 0xd2c6a2, 0.27, 0, 0, name)
  }
  for (let j = 0; j < 16; j++) print(b, j, 0, 1, 0, 0.3, 0.2)
  b.box(0, 3, 0, 1.2, 0.036, 0.16, 0xfff9e0, 0, 0, 0, 'prism')
  const parts = b.pack()
  assert.equal(parts.length, 6 + substrates.length)
  assert.equal(parts[4].idx.length, 36)
  assert.equal(parts[3].idx.length, 16 * 6)
  for (const k of stockIndex.values()) {
    const { idx, condition } = parts[k]
    assert.equal(idx.length, 36)
    for (let n = 0; n < condition.length; n += 4) {
      assert.equal(Math.abs(condition[n]), condition[n + 2])
      assert.equal(Math.abs(condition[n + 1]), condition[n + 3])
    }
  }
  for (let i = 0; i < 16; i++) {
    const uv = parts[3].uv.slice(i * 8, i * 8 + 8)
    assert.ok(uv.every((v, k) => (k % 2 ? v >= 10 && v <= 11 : Math.floor(v * 0.5) === i)))
  }
})
test('轮式病床和木床占地位于原碰撞区内，床单和枕头没有越界', () => {
  for (const hotel of [false, true])
    for (const seed of [0.005, 0.498, 0.995]) {
      const b = build()
      cot({ ...b, round: b.box }, hotel, seed)
      const parts = b.pack(),
        extent = bounds(parts)
      assert.ok(extent.min.x > -0.62 && extent.max.x < 0.62)
      assert.ok(extent.min.z > -1.12 && extent.max.z < 1.12)
      assert.ok(extent.min.y >= -1e-5 && extent.min.y < 0.01 && extent.max.y < 1.35)
      assert.ok(parts[7].idx.length > 20000)
      assert.equal(parts[6].idx.length > 0, hotel)
    }
})
test('配线设备、档案架、钢柜、储气罐的突出件保持在对应占地内', () => {
  for (let k = 0; k < 6; k++) {
    for (const [w, d, draw] of [
      [1.21, 0.83, (b) => switchboard(b, random, k + 7, 8)],
      [1.21, 0.83, (b) => drawers(b, random, k + 6, 2, 1)],
      [1.24, 0.631, (b) => filingCabinet(b, k + 3, 1, 5, { district: () => null, at: () => '.' })],
      [1.16, 1.16, (b) => reservoir(b, k + 1, 5, 3.26, k / 6)],
    ]) {
      const b = build()
      draw(b)
      const { min, max } = bounds(b.pack())
      assert.ok(min.x >= -w && max.x <= w && min.z >= -d && max.z <= d, JSON.stringify({ min, max, w, d }))
    }
  }
})
test('泳池标志绳为双面折叠织物，损坏旗面不挡玩家', () => {
  const b = build()
  pennants(b)
  const parts = b.pack()
  const { min, max } = bounds(parts)
  assert.ok(min.y > 2.23 && max.y < 4)
  assert.ok(parts[7].idx.length > 0)
  assert.ok(parts[7].normal.some((v, i) => i % 3 === 2 && v > 0.3))
  assert.ok(parts[7].normal.some((v, i) => i % 3 === 2 && v < -0.3))
})

test('历史版本对照 · 礼堂 480 个座位保留一个空位，每位观众有一套头发和双手', async () => {
  const { patrons, palm } = await import('../public/house.js')
  const { rowCenters } = await import('../public/theatre.js')
  const seats = []
  for (let r = 0; r < rowCenters.length; r++)
    for (const side of [-1, 1])
      for (let k = 0; k < 12; k++)
        seats.push({
          k,
          r,
          side,
          x: 30 + side * (1.76 + k * 0.867),
          z: rowCenters[r],
          tilt: 0,
          seed: random(r, k, side),
        })
  const counts = [],
    pivots = []
  const part = (_, mesh, mat, place) => {
    const set = new Map()
    assert.ok(mesh.attributes.position.array.every(Number.isFinite))
    assert.ok(mesh.attributes.normal.array.every(Number.isFinite))
    for (const s of seats)
      place(s, (...args) => {
        assert.ok(args.every(Number.isFinite))
        set.set(s, args.slice(0, 6))
      })
    counts.push(set.size)
    pivots.push(set)
    mesh.dispose()
    mat.dispose()
  }
  const patron = (s, fn) => {
    if (!(s.k === 3 && s.side < 0 && s.r === 0)) fn()
  }
  patrons({ tex: {} }, null, part, patron, (list) => list[0], [0x252525], [0x783e24], 29.9)
  assert.equal(seats.length, 480)
  assert.equal(counts[3], 479)
  const styled = pivots.slice(4)
  assert.equal(styled.length, 3)
  assert.equal(
    counts.slice(4).reduce((a, b) => a + b),
    479,
  )
  for (const [s, transform] of pivots[3]) {
    const styles = styled.filter((m) => m.has(s))
    assert.equal(styles.length, 1)
    assert.deepEqual(styles[0].get(s), transform)
  }
  const left = palm(-1),
    right = palm(1)
  left.computeBoundingBox()
  right.computeBoundingBox()
  assert.ok(left.boundingBox.max.y > 0.12 && left.boundingBox.min.y < 0)
  assert.equal(left.boundingBox.max.x, -right.boundingBox.min.x)
  left.dispose()
  right.dispose()
})
