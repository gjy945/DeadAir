import * as T from '../public/vendor/three.module.min.js'
import { workGlove } from '../public/work-glove.js'
import { fauna, species } from '../public/fauna.js'
import { technician } from '../public/technician.js'
import assert from 'node:assert/strict'
import test from 'node:test'
test('历史版本对照 · 全身、十种追兵的可见三角面与骨骼、材质', (t) => {
  const previous = globalThis.document
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) }
  const tex = new Proxy({}, { get: (t, k) => (t[k] ??= new T.Texture()) })
  const measure = (g, name) => {
    let count = 0,
      verts = 0,
      calls = 0,
      invalid = false
    g.traverseVisible((o) => {
      if (o.isMesh) {
        const a = o.geometry.attributes.position
        verts += a.count
        count += (o.geometry.index?.count || a.count) / 3
        calls++
        if (!a.array.every(Number.isFinite)) invalid = true
      }
    })
    assert.ok(!invalid, name)
    assert.ok(count >= (name === 'glove' ? 58000 : name === 'full' ? 250000 : 120000), name)
    console.log(name, count, verts, calls)
    return count
  }
  const hand = new T.Group()
  workGlove(hand, tex)('lamp', 0, 0, 0)
  const reference = measure(hand, 'glove')
  const b = technician(new T.Group(), 'P', 1, tex, new T.Texture())
  b.update({ ready: true, x: 0, z: 0, yaw: 0, pitch: 0 }, new T.PerspectiveCamera(), 2, 1 / 60)
  measure(b.root, 'full')
  for (let i = 0; i < 10; i++) {
    const a = fauna(i, tex)
    a.update({ x: 0, z: 0, yaw: 0, mode: 'hunt' }, 3, 0.016)
    assert.ok(measure(a.root, i + '-' + species[i]) > reference)
    const first = a.head.matrixWorld.clone()
    for (let j = 0; j < 72; j++) {
      a.update(
        { x: j * 0.084, z: 0, yaw: 0.015 * j, mode: 'hunt', intent: 'chase', reach: j / 72 },
        3 + j / 30,
        1 / 30,
        j < 36 ? 1 : 0,
      )
      a.root.updateMatrixWorld()
    }
    assert.ok(a.head.matrixWorld.elements.every(Number.isFinite))
    assert.ok(!a.head.matrixWorld.equals(first))
    a.root.traverseVisible((o) => {
      if (o.material?.isMeshStandardMaterial) assert.notEqual(o.material.emissive.getHex(), 0xffffff)
      if (o.isPointLight) assert.ok(o.distance > 0 && o.decay >= 2)
    })
  }
})
