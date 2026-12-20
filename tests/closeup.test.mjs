import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../public/vendor/three.module.min.js'
import { workGlove } from '../public/work-glove.js'
import { roomDoor } from '../public/room-door.js'
import { layout } from '../public/levels.js'
import { lighting } from '../public/surfaces.js'
import { baseLayer } from '../public/weathering.js'
import { readFileSync } from 'node:fs'

test('历史版本对照 · 五种手持姿势在切换、触发开关和伸手时保持蒙皮，拇指随开关移动', () => {
  const hand = new T.Group()
  const pose = workGlove(hand, new Proxy({}, { get: () => null }))
  const hook = hand.getObjectByName('handle-grip'),
    vertical = hand.getObjectByName('vertical-grip')
  const thumb = hook.getObjectByName('switch-thumb')
  const flex = vertical.getObjectByName('flex-0')
  assert.ok(hook.userData.rig.joints >= 2 && vertical.userData.rig.joints >= 5)
  const shapes = new Set()
  const pt = new T.Vector3()
  for (const kind of ['lamp', 'water', 'bar', 'clicker', 'flare']) {
    pose(kind, 0, 0, 0)
    assert.equal(hook.visible, kind === 'lamp')
    assert.equal(vertical.visible, !hook.visible)
    if (kind !== 'lamp') shapes.add([vertical.position.z, flex.scale.x, flex.scale.z, flex.rotation.y].join())
    for (const s of [0, 0.5, 1]) {
      pose(kind, s, s, s)
      hand.updateMatrixWorld(true)
      assert.equal(thumb.rotation.y, -s * 0.21)
      hand.traverseVisible((node) => {
        if (!node.isSkinnedMesh) return
        node.skeleton.update()
        for (let i = 0; i < node.geometry.attributes.position.count; i += 29) {
          node.getVertexPosition(i, pt)
          assert.ok(Number.isFinite(pt.x + pt.y + pt.z) && pt.length() < 0.73)
        }
      })
    }
  }
  assert.equal(shapes.size, 4)
})
test('十层的门扇能开、停、关，压把在合拢时回正，材质跟随门扇', () => {
  for (let idx = 0; idx < 10; idx++) {
    const map = layout(idx),
      env = lighting(map)
    const door = map.features.doors.find((d) => d.room)
    const tex = { wood_table_001: new T.Texture(), rusty_metal_04: new T.Texture() }
    const node = new T.Group()
    const box = (x, y, z, w, h, d, color, parent = node, shine = false) => {
      const mat =
        typeof color === 'number'
          ? shine
            ? new T.MeshBasicMaterial({ color })
            : new T.MeshStandardMaterial({ color })
          : color
      const n = new T.Mesh(new T.BoxGeometry(w, h, d), mat)
      n.position.set(x, y, z)
      parent.add(n)
      return n
    }
    const run = roomDoor({ map, env, tex, u: {} }, door, node, box, () => {})
    const leaves = node.children.filter((n) => n.isGroup)
    assert.equal(leaves.length, 2)
    assert.ok(
      node.children.some(
        (n) =>
          n.isSkinnedMesh &&
          n.material.map === ([0, 5, 7, 8].includes(idx) ? tex.wood_table_001 : tex.rusty_metal_04),
      ),
    )
    const levers = leaves.flatMap((l) => l.children.filter((n) => n.isGroup))
    assert.equal(levers.length, 4)
    run(null, { doors: [] }, 0, 0.01)
    run(null, { doors: [door.number] }, 0, 0.08)
    assert.ok(levers.every((l) => Math.abs(l.rotation.z) > 0.32))
    run(null, { doors: [door.number] }, 0, 0.4)
    assert.ok(Math.abs(leaves[0].rotation.y) > 1.56)
    assert.equal(leaves[1].rotation.y, -leaves[0].rotation.y)
    run(null, { doors: [] }, 0, 0.42)
    assert.ok(leaves.every((n) => n.rotation.y === 0) && levers.every((n) => n.rotation.z === 0))
  }
})
test('新扫描贴图尺寸和覆盖范围', () => {
  assert.equal(baseLayer.length, 10)
  const check = (path, width) => {
    const bytes = readFileSync(path)
    const hdr = bytes.indexOf(Buffer.from([255, 192]))
    assert.ok(hdr > 1, path)
    assert.equal(bytes.readUInt16BE(hdr + 5), width, path)
    assert.equal(bytes.readUInt16BE(hdr + 7), width, path)
  }
  for (const scan of new Set([...baseLayer, 'cracked_concrete_02']))
    check('public/tex/age/' + scan + '.jpg', 2048)
  for (const type of ['nor_gl', 'diff', 'arm'])
    check('public/tex/instrument/vintage_flashlight_' + type + '_4k.jpg', 4096)
})
