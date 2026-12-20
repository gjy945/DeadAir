import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layout } from '../public/levels.js'
import { lighting, random } from '../public/surfaces.js'
import { fanlight, windowCode } from '../public/daylight.js'
import { upperSash } from '../public/overgrowth.js'

test('九个受光层中每个透光格都指向其真实窗扇，并能识别三块斜木板。熄灯层不引入窗光', () => {
  let boarded = 0,
    open = 0
  for (let l = 0; l < 10; l++) {
    const map = layout(l)
    const { panes, field } = lighting(map).wells
    assert.equal(panes.size === 0, l === 9)
    const codes = new Map()
    for (const [cell, [a, c]] of panes) {
      const seed = random(cell % map.w, Math.floor(cell / map.w), 111 + a + c * 5)
      const code = windowCode(seed)
      const planks = []
      fanlight(
        {
          box: (...args) => {
            if (args[3] === 0.153) planks.push(args)
          },
          cyl: () => {},
        },
        4,
        l,
        seed,
      )
      assert.equal(planks.length, code <= 72 ? 3 : 0)
      assert.ok(code >= 1 && code <= 255)
      if (code <= 72) {
        boarded++
        for (const [k, p] of planks.entries())
          assert.ok(Math.abs(p[0] - (0.62 + ((code - 0.5) * 0.28) / 72 - 0.086 * k)) < 0.002)
      } else open++
      codes.set(cell, code)
    }
    for (let k = 0; k < field.length; k += 4) {
      const value = field[k + 3]
      if (!value) continue
      const source = k / 4 + field[k + 2] * (field[k] - 1 + (field[k + 1] - 1) * map.w)
      assert.equal(value, codes.get(source))
    }
  }
  assert.ok(boarded > 0 && open > 0)
  assert.deepEqual([0, 0.27999, 0.28, 0.99999].map(windowCode), [1, 72, 73, 255])
})

function gallery() {
  const m = layout(2)
  const { panes } = lighting(m).wells
  const cables = [],
    anchors = [],
    leaves = []
  for (let i = 7; i <= 17; i++) {
    if (!panes.has(5 * m.w + i)) continue
    const tools = {
      coords: (u, v) => [(i + 0.5) * 2.6 + u, 13 + v],
      box: (u) => anchors.push(i * 2.6 + 1.3 + u),
      cyl: () => {},
    }
    const batch = {
      mesh(g, x, y, z, size) {
        if (g.type === 'TubeGeometry') {
          const p = g.parameters
          if (p.radius === 0.014 || p.radius === 0.008) cables.push([p.path.getPoint(0), p.path.getPoint(1)])
        } else {
          assert.ok(y - size > 2 && z < 13.8)
          leaves.push([x, y, z, size])
        }
      },
    }
    upperSash(batch, tools, i, 5, 5.62, random(i, 5, 106))
  }
  return { cables, anchors, leaves }
}
test('泳池旧线缆两端固定，跨墙段接缝不悬空，重载不改变叶片位置', () => {
  const a = gallery()
  assert.deepEqual(a, gallery())
  assert.ok(a.leaves.length > 100)
  assert.equal(a.anchors.length, 2)
  assert.equal(a.cables.length, 8)
  for (let k = 0; k < 2; k++) {
    assert.ok(Math.abs(a.cables[k][0].x - a.anchors[0]) < 0.05)
    assert.ok(Math.abs(a.cables[k + 6][1].x - a.anchors[1]) < 0.05)
    for (let j = k; j < 6; j += 2) assert.ok(a.cables[j][1].distanceTo(a.cables[j + 2][0]) < 0.0001)
  }
})
