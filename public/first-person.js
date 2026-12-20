import * as T from './vendor/three.module.min.js'
import { technician } from './technician.js'
import { furnish } from './loot.js'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'
import { bindRigid } from './skinning.js'

export function firstPerson(scene, tex, shadow, lantern) {
  const suit = technician(scene, '', 1, tex, shadow, true)
  suit.root.visible = false
  const rig = new T.Group(),
    hand = new T.Group(),
    palm = new T.Group(),
    item = new T.Group()
  scene.add(rig)
  rig.add(hand)
  hand.add(palm)
  hand.add(item)
  const equip = furnish(item, null, true, lantern)
  const cloth = new T.MeshStandardMaterial({
    color: 0xbe7f3b,
    map: tex.denim_fabric_05,
    normalMap: tex['denim_fabric_05-n'],
    roughness: 0.78,
  })
  const glove = new T.MeshStandardMaterial({
    color: 0x534e43,
    map: tex.leather_white,
    normalMap: tex['leather_white-n'],
    roughnessMap: tex['leather_white-arm'],
    roughness: 0.86,
    normalScale: new T.Vector2(1.17, 1.17),
    envMapIntensity: 0.68,
  })
  const band = new T.MeshStandardMaterial({ color: 0xaaa08a, metalness: 0.34 })
  const part = (parent, geo, m, x, y, z) => {
    // 按掌宽裁皮，把扫描纹理压到指节的实际尺度，保持细纹在近景可辨。
    if (m === glove) {
      const uv = geo.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.264 + 0.115, uv.getY(i) * 0.198 + 0.296)
    }
    const n = new T.Mesh(geo, m)
    parent.add(n)
    n.position.set(x, y, z)
    return n
  }
  const pad = (parent, m, w, h, d, x, y, z) =>
    part(parent, new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.36), m, x, y, z)
  const trim = new T.MeshStandardMaterial({ color: 0x2d2f2b, roughness: 0.66 })
  const seam = new T.MeshStandardMaterial({ color: 0x9e9276, roughness: 0.81 })
  const sleeve = new T.Group()
  palm.add(sleeve)
  sleeve.position.set(0.042, -0.036, 0.073)
  sleeve.rotation.set(0.56, 0.35, -0.23)
  const cuff = (r, h, z, m) => {
    const n = part(sleeve, new T.CylinderGeometry(r, r * 1.07, h, 22), m, 0, 0, z)
    n.rotation.x = Math.PI / 2
    return n
  }
  cuff(0.071, 0.39, 0.24, cloth)
  cuff(0.065, 0.075, 0.025, glove)
  cuff(0.073, 0.014, 0.055, band)
  for (let i = 0; i < 6; i++)
    cuff(0.072 + i * 0.002, 0.025, 0.08 + i * 0.042, i === 2 ? band : cloth).rotation.y = 0.06 * Math.sin(i)
  pad(palm, glove, 0.103, 0.111, 0.137, 0.043, -0.023, 0.016)
  const thumb = pad(palm, glove, 0.086, 0.039, 0.049, -0.015, 0.037, 0.033)
  thumb.rotation.y = 0.48
  const fingers = []
  for (let i = 0; i < 4; i++) {
    const knuckle = new T.Group()
    palm.add(knuckle)
    fingers.push(knuckle)
    knuckle.position.set(0.044, 0.025 - i * 0.024, -0.026)
    pad(knuckle, glove, 0.039, 0.026, 0.072, 0, 0, -0.025)
    pad(knuckle, glove, 0.078, 0.025, 0.03, -0.028, 0, -0.057)
    pad(knuckle, glove, 0.029, 0.025, 0.045, -0.061, 0, -0.045)
  }
  // 拇指压在灯柄左上方，四指从下面环握；竖握瓶罐时换回纵向指节。
  const grip = new T.Group()
  hand.add(grip)
  function curve(m, points, r) {
    const path = new T.CatmullRomCurve3(points.map((q) => new T.Vector3(...q)))
    const geo = new T.TubeGeometry(path, 32, r, 14, false)
    // 关节比指尖厚，掌侧轻压平，指节间留两道褶。
    const pos = geo.attributes.position
    for (let k = 0; k < pos.count; k++) {
      const u = geo.attributes.uv.getX(k)
      const center = path.getPointAt(u)
      const v = new T.Vector3().fromBufferAttribute(pos, k).sub(center)
      const width =
        r < 0.01
          ? 1
          : 1.16 -
            0.28 * u -
            0.115 * Math.exp(-(((u - 0.62) / 0.045) ** 2)) -
            0.084 * Math.exp(-(((u - 0.33) / 0.032) ** 2))
      v.multiplyScalar(width)
      if (r > 0.01) v.y *= 0.86
      v.add(center)
      pos.setXYZ(k, v.x, v.y, v.z)
    }
    geo.computeVertexNormals()
    part(grip, geo, m, 0, 0, 0)
    for (const v of [points[0], points.at(-1)])
      part(grip, new T.SphereGeometry(r * 0.9, 16, 10), m, ...v).scale.y = 0.85
  }
  for (let k = 0; k < 4; k++) {
    const z = -0.049 + 0.025 * k,
      r = 0.0137 - 0.00069 * k
    const path = [
      [0.044, 0.015, z],
      [0.022, -0.016, z],
      [0.003, -0.022, z + 0.002],
      [-0.016, -0.015, z + 0.003],
      [-0.019, 0.007, z + 0.004],
    ]
    curve(glove, path, r)
    curve(
      trim,
      path.slice(2).map(([x, y, z]) => [x - 0.006, y - 0.002, z + r * 0.57]),
      0.0018,
    )
  }
  curve(
    glove,
    [
      [0.052, 0.006, 0.048],
      [0.032, 0.026, 0.043],
      [0.004, 0.034, 0.027],
      [-0.017, 0.028, 0.009],
      [-0.027, 0.016, -0.017],
    ],
    0.019,
  )
  // 拇指背面的包边跟随关节，留出压在提梁下的内侧。
  const piping = new T.CatmullRomCurve3([
    new T.Vector3(0.039, 0.031, 0.061),
    new T.Vector3(0.019, 0.043, 0.052),
    new T.Vector3(0.003, 0.047, 0.039),
    new T.Vector3(-0.013, 0.043, 0.024),
    new T.Vector3(-0.028, 0.035, 0.005),
    new T.Vector3(-0.039, 0.025, -0.015),
  ])
  part(grip, new T.TubeGeometry(piping, 42, 0.0018, 7, false), trim, 0, 0, 0)
  for (let i = 0; i < 17; i++) {
    const t = (i + 0.5) / 17
    const at = piping.getPointAt(t)
    const thread = part(
      grip,
      new T.CapsuleGeometry(0.00055, 0.0035, 3, 7),
      seam,
      at.x - 0.001,
      at.y + 0.0013,
      at.z + 0.0006,
    )
    thread.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), piping.getTangentAt(t))
  }
  for (let j = 0; j < 3; j++) {
    const x = 0.012 - j * 0.005
    curve(
      trim,
      [
        [x + 0.001, 0.042, 0.041 - j * 0.004],
        [x, 0.049, 0.032 - j * 0.004],
        [x - 0.005, 0.05, 0.024 - j * 0.004],
      ],
      0.00077,
    )
  }
  cuff(0.069, 0.012, 0.008, trim)
  cuff(0.069, 0.004, 0.016, seam)
  cuff(0.072, 0.019, 0.069, trim)
  bindRigid(grip)
  const pinch = new T.Group()
  palm.add(pinch)
  pinch.add(thumb)
  for (const finger of fingers) pinch.add(finger)
  bindRigid(pinch)
  palm.remove(pinch)
  bindRigid(palm)
  palm.add(pinch)
  rig.visible = false
  let swap = 0,
    last = '',
    phase = 0,
    moving = 0
  const previous = new T.Quaternion(),
    relative = new T.Quaternion()
  let initialized = false,
    lagX = 0,
    lagY = 0
  return (p, cam, t, dt, options, ground) => {
    const visible = p.ready && !p.out && !p.down && p.hidden == null && !p.spectating
    if (!visible) {
      initialized = false
      suit.root.visible = rig.visible = false
      return
    }
    suit.update(p, cam, t, dt)
    suit.root.position.y = ground + (p.lift || 0)
    const g = p.gesture,
      progress = g ? Math.min(1, Math.max(0, (t - g.at) / g.duration)) : 0
    const arc = g ? Math.sin(Math.PI * progress) : 0
    const use = g && ['use', 'phone', 'rescue', 'pick'].includes(g.kind)
    const eat = g && ['water', 'bar'].includes(g.kind)
    const toss = g && ['clicker', 'flare'].includes(g.kind)
    const kind = eat ? g.held : p.bag?.[p.slot]
    const reach = use ? arc : 0,
      drink = eat ? arc : 0,
      throwing = toss ? Math.sin(progress * Math.PI * 2) * arc : 0
    if (last !== kind) {
      last = kind
      swap = 1
    }
    swap *= Math.exp(-7 * dt)
    const lower = Math.max(swap, g?.kind === 'slot' ? arc : 0)
    const lamp = kind === 'lamp'
    grip.visible = lamp
    pinch.visible = !lamp
    // 包装厚度决定拇指与掌根之间的开口，避免指端穿过瓶身后只露出一截。
    pinch.position.z =
      kind === 'flare'
        ? 0.003
        : kind === 'water'
          ? 0.013
          : kind === 'clicker'
            ? 0.02
            : kind === 'bar'
              ? 0.011
              : 0
    equip(kind, p.light)
    relative.copy(cam.quaternion).invert().multiply(previous)
    const damp = Math.exp(-dt * 13)
    const inertia = initialized && options.motion && Math.abs(relative.w) > 0.97
    lagX = inertia ? T.MathUtils.clamp(lagX * damp + relative.y * 0.21, -0.024, 0.024) : 0
    lagY = inertia ? T.MathUtils.clamp(lagY * damp + relative.x * 0.16, -0.016, 0.016) : 0
    previous.copy(cam.quaternion)
    initialized = true
    rig.visible = !options.focus || !!g
    rig.position.copy(cam.position)
    rig.quaternion.copy(cam.quaternion)
    moving += ((options.motion && !p.lift && p.gait ? 1 : 0) - moving) * (1 - Math.exp(-dt * 9))
    phase += dt * (p.gait === 3 ? 11 : 7)
    const swing = Math.sin(phase) * moving
    const low = Math.max(0, -p.pitch - 0.54)
    const h = kind ? 0.166 : 0.374
    const dial = g?.kind === 'redial' ? arc : 0
    const wink = g?.kind === 'lamp' ? arc : 0
    hand.position.set(
      0.194 - 0.096 * dial + 0.013 * swing - 0.119 * reach - 0.161 * drink + 0.019 * throwing,
      -h +
        0.008 * Math.sin(2 * phase) * moving +
        (kind ? 0.012 : 0.19) * dial +
        0.19 * reach -
        0.15 * reach * (kind ? 1 : 0) +
        0.153 * drink +
        0.125 * throwing -
        0.21 * lower -
        0.011 * wink +
        0.065 * low,
      -0.405 - 0.02 * swing - 0.215 * reach + 0.226 * drink + 0.19 * throwing - 0.03 * low,
    )
    hand.rotation.set(
      0.08 + 0.055 * swing + 0.77 * drink - 0.52 * throwing + 0.105 * wink,
      0.145 + 0.04 * swing,
      -0.16 + 0.91 * dial + 0.018 * swing + 0.47 * drink,
    )
    hand.position.x -= lagX
    hand.position.y += lagY
    hand.rotation.y += lagX * 3
    hand.rotation.x += lagY * 2.5
    if (lamp) {
      hand.position.x += 0.048
      hand.position.y -= 0.012
      hand.rotation.x -= 0.047
      hand.rotation.y += 0.25
      hand.rotation.z += 0.22
    }
    for (const [i, f] of fingers.entries()) f.rotation.y = reach * (i === 0 ? -0.71 : -0.24)
  }
}
