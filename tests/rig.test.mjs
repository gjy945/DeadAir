import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../public/vendor/three.module.min.js'
import { receiverIK, plantFoot, PursuerRig, CameraRig } from '../public/motion.js'
import { entity } from '../public/entity.js'
import { bindRigid } from '../public/skinning.js'

function bone(parent, x = 0, y = 0, z = 0) {
  const b = new T.Group()
  b.position.set(x, y, z)
  parent.add(b)
  return b
}
function shape(parent, color, x, y, z, w, h, d) {
  const part = new T.Mesh(new T.SphereGeometry(0.5, 8, 5), new T.MeshStandardMaterial({ color }))
  part.position.set(x, y, z)
  part.scale.set(w, h, d)
  parent.add(part)
  return part
}
function creature(kind, variant, level = -1) {
  const root = new T.Group(),
    body = bone(root),
    head = bone(body)
  const tex = new Proxy({}, { get: (t, k) => (t[k] ??= new T.Texture()) })
  const cables = []
  const joints = entity({ body, head, bone, shape, kind, arms: [], legs: [], cables, tex, variant, level })
  const motion = new PursuerRig(root, body, kind, joints)
  bindRigid(root, [joints.coat, joints.bulbLight, joints.coilWire], cables)
  return motion
}
test('抬手贴耳时左右手腕与耳罩下沿相接，左右转头、歪头不改变骨长', () => {
  for (const sign of [-1, 1]) {
    const torso = new T.Group()
    const arm = bone(torso, sign * 0.291, 1.641, 0.048)
    const fore = bone(arm, 0, -0.538, 0),
      hand = bone(fore, 0, -0.604, 0)
    const head = bone(torso, 0.047, 1.88, 0.177)
    const wrist = new T.Vector3(),
      goal = new T.Vector3(),
      elbow = new T.Vector3(),
      shoulder = new T.Vector3()
    for (let i = 0; i < 140; i++) {
      head.rotation.set(Math.sin(i * 0.19) * 0.33, Math.sin(i * 0.039) * 1.02, Math.cos(i * 0.11) * 0.64)
      torso.rotation.set(0.34, 0.043 * i, i * 0.121)
      receiverIK(arm, fore, hand, head, sign, 1)
      head.localToWorld(goal.set(0.222 * sign, -0.018, 0.076))
      hand.getWorldPosition(wrist)
      arm.getWorldPosition(shoulder)
      fore.getWorldPosition(elbow)
      assert.ok(wrist.distanceTo(goal) < 0.000003, '手掌未贴合')
      assert.ok(Math.abs(shoulder.distanceTo(elbow) - 0.538) < 0.000003)
      assert.ok(Math.abs(elbow.distanceTo(wrist) - 0.604) < 0.000003)
    }
  }
})
test('脚掌着地时固定在世界坐标，转身或起步不会把腿拉长', () => {
  const root = new T.Group(),
    body = bone(root, 0, -0.057, 0)
  const legs = [-1, 1].map((s) => bone(body, 0.121 * s, 1.028, -0.027))
  const shins = legs.map((o) => bone(o, 0, -0.524, 0))
  const ankles = shins.map((o) => bone(o, 0, -0.524, 0))
  const rig = { root, body, legs, shins, ankles, feet: [{}, {}], phase: 0, chase: 0.1 }
  let steps = 0,
    planted = 0
  for (let i = 0; i < 360; i++) {
    const speed = i < 140 ? 1.2 : 3.16
    root.rotation.y += i >= 180 && i < 241 ? 0.041 : 0
    root.position.x += (Math.sin(root.rotation.y) * speed) / 60
    root.position.z += (Math.cos(root.rotation.y) * speed) / 60
    rig.phase = (rig.phase + speed / 60 / 1.46) % 1
    for (let k = 0; k < 2; k++) {
      const old = { ...rig.feet[k] }
      plantFoot(rig, k, 1, 0, 1.46, 0.524, 1)
      const now = rig.feet[k]
      if (old.last === 0 && now.last === 0) {
        assert.ok(Math.hypot(now.x - old.x, now.z - old.z) < 1e-7)
        planted++
      } else if (old.last > 0 && !now.last) steps++
      const foot = ankles[k].getWorldPosition(new T.Vector3())
      assert.ok(foot.y > 0.073 && foot.y < 0.31)
      assert.ok(Number.isFinite(foot.x + foot.y + foot.z))
    }
  }
  assert.ok(steps >= 16 && planted >= 240)
})
test('四类原生骨架完成巡视、搜索、冲刺、受击和停顿。四个实例步幅与惯用手错开', () => {
  const phases = [],
    hands = []
  for (const [v, kind] of ['ear', 'watch', 'rush', 'light'].entries()) {
    const rig = creature(kind, v)
    const cam = new T.PerspectiveCamera()
    cam.position.set(0, 1.591, 5.77)
    assert.ok(rig.root.userData.rig.joints > 12)
    phases.push(rig.phase)
    hands.push(rig.mirror)
    for (let i = 0; i <= 140; i++) {
      const mode = i < 31 ? 'walk' : i < 62 ? 'search' : i < 103 ? 'hunt' : i < 130 ? 'recoil' : 'still'
      if (mode === 'hunt' || mode === 'walk') rig.root.position.z += mode === 'walk' ? 0.038 : 0.083
      rig.update({ mode }, cam, i / 30, 1 / 30)
      rig.root.updateMatrixWorld()
      if (i === 60 && kind === 'ear') assert.ok(rig.listen > 0.94)
      if (i === 99 && kind === 'rush') assert.ok(rig.pivot > 0.64)
      if (i === 127) assert.ok(rig.stun > 0.93)
    }
    const fixed = rig.head.matrixWorld.clone()
    rig.update({ mode: 'still' }, cam, 12, 0.083)
    rig.root.updateMatrixWorld()
    assert.ok(fixed.equals(rig.head.matrixWorld))
    rig.root.traverse((m) => {
      assert.ok(m.matrixWorld.elements.every(Number.isFinite))
      if (m.geometry?.attributes.position)
        assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))
    })
  }
  assert.equal(new Set(phases).size, 4)
  assert.deepEqual(hands, [1, -1, 1, -1])
})
test('关闭晃动后原地按住奔跑也不滚动镜头，切换趴地镜头按物理高度过渡', () => {
  const rig = new CameraRig(),
    cam = new T.PerspectiveCamera()
  const p = { x: 0, z: 0, yaw: 0, pitch: 0, gait: 3, stamina: 1 }
  for (let i = 0; i < 20; i++) rig.sample(cam, p, i / 60, 1 / 60, { motion: false }, false, false)
  assert.equal(rig.phase, 0)
  assert.equal(cam.rotation.z, 0)
  p.down = 4
  let a = cam.position.y
  for (let i = 0; i < 35; i++) {
    rig.sample(cam, p, i / 60, 1 / 60, { motion: true }, false, false)
    assert.ok(cam.position.y <= a)
    a = cam.position.y
  }
  assert.ok(a < 0.44)
})

test('抓取手掌时两侧十根手指分别屈曲，拇指与其余四指错开，所有指骨保持定长', () => {
  const rig = creature('rush', 1)
  const cam = new T.PerspectiveCamera()
  cam.position.set(0, 1.6, 0.97)
  const fingers = rig.fingers.flat()
  const lengths = fingers.map((f) => [f.curl.mid.position.length(), f.curl.end.position.length()])
  assert.equal(fingers.length, 10)
  for (const hand of rig.fingers) {
    assert.ok(Math.abs(hand[0].rotation.y) > 0.6)
    assert.equal(hand[2].rotation.y, 0)
  }
  for (let k = 0; k < 24; k++) rig.update({ mode: 'hunt' }, cam, k / 30, 1 / 30)
  const first = fingers.map((q) => q.curl.mid.rotation.x)
  for (let k = 24; k < 43; k++) rig.update({ mode: 'hunt', impact: true }, cam, k / 30, 1 / 30)
  rig.root.updateMatrixWorld()
  for (const [i, f] of fingers.entries()) {
    const { mid, end } = f.curl
    const world = (o) => o.getWorldPosition(new T.Vector3())
    assert.ok(mid.rotation.x < first[i] - 0.16)
    assert.ok(Math.abs(world(mid).distanceTo(world(f)) - lengths[i][0]) < 1e-6)
    assert.ok(Math.abs(world(end).distanceTo(world(mid)) - lengths[i][1]) < 1e-6)
  }
})

test('巡夜人光圈在追逐时合拢。病号牌随解冻后的肩部回弹', () => {
  const camera = new T.PerspectiveCamera()
  camera.position.set(0, 1.6, 3.1)
  const lamp = creature('light', 0),
    angel = creature('watch', 0)
  const tick = (actor, mode, k) => actor.update({ mode }, camera, k / 30, 1 / 30)
  for (let i = 0; i < 60; i++) {
    tick(lamp, 'walk', i)
    tick(angel, 'still', i)
  }
  assert.equal(lamp.shutters.length, 10)
  const open = lamp.shutters[0].rotation.z,
    tag = angel.tag.rotation.x
  for (let i = 60; i < 90; i++) {
    tick(lamp, 'hunt', i)
    tick(angel, 'hunt', i)
  }
  assert.ok(lamp.shutters[0].rotation.z < open - 0.4)
  assert.ok(angel.unfreeze != null)
  assert.ok(Math.abs(tag - angel.tag.rotation.x) > 0.04)
})
test('九种实体装束在切换搜寻、扑击、急停和凝视定格时，蒙皮和悬挂关节稳定', () => {
  const kinds = ['ear', 'ear', null, 'light', 'watch', 'watch', 'rush', 'light', 'watch', 'rush']
  for (const [level, kind] of kinds.entries()) {
    if (!kind) continue
    const rig = creature(kind, level % 4, level),
      camera = new T.PerspectiveCamera()
    camera.position.set(0.07, 1.58, 0)
    assert.equal(typeof rig.costume, 'function')
    for (let i = 0; i < 100; i++) {
      rig.root.position.set(0.18 * Math.sin(i * 0.1), 0, -5 + i * 0.038)
      rig.root.rotation.y = 0.39 * Math.sin(i * 0.16)
      rig.update(
        { mode: i < 26 ? 'search' : i < 79 ? 'hunt' : i < 94 ? 'recoil' : 'still' },
        camera,
        i / 30,
        i === 47 ? 0.22 : 1 / 30,
      )
      rig.root.updateMatrixWorld()
    }
    const poses = new Map()
    rig.root.traverse((o) => {
      assert.ok(o.matrixWorld.elements.every(Number.isFinite))
      if (o.geometry?.attributes.position)
        assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
      if (o.userData.v != null) poses.set(o, o.matrixWorld.clone())
    })
    assert.ok(poses.size > 0)
    rig.update({ mode: 'still' }, camera, 8, 0.066)
    rig.root.updateMatrixWorld()
    for (const [joint, before] of poses) assert.ok(before.equals(joint.matrixWorld))
  }
})

test('冲刺不晃动或扭转视野，追逐、体力耗尽、转向与松键均不带出跑步余震', () => {
  const rig = new CameraRig(),
    cam = new T.PerspectiveCamera()
  const p = { x: 0, z: 0, yaw: 0, pitch: 0.12, gait: 2, stamina: 0.05 }
  for (let i = 0; i < 240; i++) {
    p.gait = i < 30 ? 2 : 3
    p.z -= 0.074
    p.yaw += 0.012
    cam.position.set(p.x, 0, p.z)
    const film = rig.sample(cam, p, i / 60, 1 / 60, { motion: true, recording: true }, false, true)
    if (i < 30) continue
    assert.deepEqual(cam.position.toArray(), [p.x, 1.596, p.z])
    assert.deepEqual(cam.rotation.toArray(), [p.pitch, p.yaw, 0, 'YXZ'])
    assert.deepEqual([film.dx, film.dy, film.roll], [0, 0, 0])
  }
  p.gait = 0
  rig.sample(cam, p, 4, 1 / 60, { motion: true }, false, false)
  assert.equal(rig.moving, 0)
  assert.ok(Math.abs(cam.position.y - 1.596) < 0.001)
})
