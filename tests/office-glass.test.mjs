import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../public/vendor/three.module.min.js'
import { throughGlass, OfficeGlass } from '../public/office-glass.js'

test('办公室四向黑窗在偏头和蹲下时仍对齐玻璃边界，裁掉墙后物件', () => {
  const sheet = new T.Group(),
    port = new T.PerspectiveCamera()
  sheet.position.set(12, 1.59, 5)
  const at = (x, y, z) => sheet.localToWorld(new T.Vector3(x, y, z))
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    sheet.rotation.y = angle
    for (const [x, y, d] of [
      [0, 0, 1.3],
      [0.53, -0.71, 0.45],
      [-1.21, 0.19, 4.2],
    ]) {
      assert.equal(throughGlass(port, sheet, at(x, y, d), 100), true)
      assert.ok(port.position.distanceTo(at(x, y, -d)) < 1e-7)
      for (const sign of [-1, 1]) {
        const edge = at(sign * 0.945, sign * 0.905, 0).project(port)
        assert.ok(Math.abs(edge.x + sign) < 1e-7 && Math.abs(edge.y - sign) < 1e-7)
      }
      assert.ok(at(0, 0, -0.04).project(port).z < -1)
      assert.ok(at(0, 0, 0.02).project(port).z > -1)
    }
    assert.equal(throughGlass(port, sheet, at(0, 0, -1), 100), false)
  }
})

test('黑窗只反射验收窗，收帘释放贴图，渲染异常后仍恢复手部和阴影', () => {
  const glass = new OfficeGlass(),
    camera = new T.PerspectiveCamera(75, 1, 0.045, 100)
  camera.position.z = 2
  const pane = new T.Mesh(new T.BoxGeometry(1.89, 1.81, 0.056))
  const window = { o: { n: 2 }, pane, blind: { scale: { y: 0.02 } } }
  let complete = false,
    target = null,
    disposed = 0
  const own = {
    suit: {
      lampBeam: { visible: false, userData: { held: true } },
      reveal(v) {
        complete = v
      },
    },
    equipment: { visible: true },
  }
  const renderer = {
    shadowMap: { needsUpdate: true },
    getRenderTarget: () => target,
    setRenderTarget(t) {
      target = t
    },
    render() {
      assert.ok(!own.equipment.visible && complete && own.suit.lampBeam.visible)
      assert.equal(pane.children[0].visible, false)
      target.addEventListener('dispose', () => disposed++)
      throw Error('test render')
    },
  }
  const render = (opaque) => glass.render({ camera, tracked: [window], renderer, own, tex: {} }, { opaque })
  render([1])
  assert.equal(glass.active.size, 0)
  assert.throws(() => render([2]), /test render/)
  assert.ok(own.equipment.visible && !complete && !own.suit.lampBeam.visible)
  assert.equal(target, null)
  assert.ok(renderer.shadowMap.needsUpdate)
  window.blind.scale.y = 1
  render([2])
  glass.dispose()
  assert.equal(disposed, 1)
  assert.equal(pane.children.length, 0)
})
