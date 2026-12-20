import { bindRigid } from './skinning.js'
import * as T from './vendor/three.module.min.js'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'
import { sculpt } from './entity.js'
import { plantFoot } from './motion.js'
import { matchOutput } from './optics.js'
import { label } from './props.js'

const pi = Math.PI
const clamp = (a, lo, hi) => Math.max(lo, Math.min(a, hi))
const mix = (a, b, f) => a + (b - a) * f
const approach = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-dt * k))
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const graphite = 0x292822,
  black = 0x161815,
  buckle = 0x887c65
const tape = 0xccbd8b,
  orange = 0x9f5729
const suits = [0xd89131, 0x748f91, 0x979362, 0xb46545]
function hinge(parent, x = 0, y = 0, z = 0) {
  const n = new T.Group()
  parent.add(n)
  n.position.set(x, y, z)
  return n
}

// 硬质配件按关节和材质合批。脚跟、手腕和胸腔的坐标独立，转身时不拉伸织物。
function hardware(tex) {
  const groups = new Map()
  const color = new T.Color(),
    m = new T.Matrix4(),
    v = new T.Vector3()
  const q = new T.Quaternion(),
    s = new T.Vector3(),
    angle = new T.Euler()
  const hard = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.61,
    metalness: 0.2,
    normalMap: tex['leather_white-n'],
    normalScale: new T.Vector2(0.24, 0.24),
    roughnessMap: tex['leather_white-arm'],
  })
  const add = (g, parent, tint, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => {
    if (!groups.has(parent)) groups.set(parent, [])
    m.compose(v.set(x, y, z), q.setFromEuler(angle.set(rx, ry, rz, 'YXZ')), s.set(w, h, d))
    g.applyMatrix4(m)
    const p = g.attributes.position
    const col = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
    color.set(tint)
    for (let i = 0; i < p.count; i++) col.setXYZ(i, color.r, color.g, color.b)
    g.setAttribute('color', col)
    groups.get(parent).push(g)
  }
  return {
    oval: (...a) => add(new T.SphereGeometry(0.5, 18, 12), ...a),
    rect: (...a) => add(new T.BoxGeometry(), ...a),
    tube: (...a) => add(new T.CylinderGeometry(0.5, 0.5, 1, 20), ...a),
    finish() {
      for (const [parent, set] of groups) {
        const total = mergeGeometries(set)
        const obj = new T.Mesh(total, hard)
        parent.add(obj)
        for (const g of set) g.dispose()
      }
    },
  }
}
function shell(tex, parent, tint, rings, extra) {
  return sculpt(tex, parent, rings, tint, { fold: 0.015, wear: 0.006, ...extra })
}
export function technician(scene, name, slot, tex, shadowMap, local = false) {
  const root = hinge(scene),
    fall = hinge(root),
    body = hinge(fall),
    spine = hinge(body, 0, 0.916, 0)
  const head = hinge(spine, 0, 0.636, 0.037)
  const tint = suits[(slot - 1) % 4] || suits[0]
  const { oval, rect, tube, finish } = hardware(tex)
  const cloth = (parent, rings, opts) => shell(tex, parent, tint, rings, opts)
  const rig = {
    root,
    body,
    legs: [],
    shins: [],
    ankles: [],
    feet: [{}, {}],
    chase: 0,
    phase: 0,
    stance: 0.155,
    stagger: 0.088,
  }
  const arms = []
  const badge = (parent, text, y, z, w, h, face = 0) => {
    const m = label(text, 0, y, z, w, h, face, 0xd9d0ad, 0x333733, parent)
    const texture = m.material.map
    m.material.dispose()
    m.material = new T.MeshStandardMaterial({ map: texture, roughness: 0.81 })
  }
  // 连体服腰部的束带压住两层布料，松口袋和搭扣不跟随大腿旋转。
  cloth(spine, [
    [-0.148, 0.17, 0.112],
    [-0.083, 0.191, 0.143],
    [0.017, 0.18, 0.138],
    [0.067, 0.172, 0.13],
    [0.103, 0.187, 0.137],
    [0.152, 0.178, 0.14],
    [0.24, 0.182, 0.137],
    [0.337, 0.201, 0.136],
    [0.439, 0.206, 0.133],
    [0.475, 0.229, 0.121],
    [0.518, 0.194, 0.111],
    [0.561, 0.105, 0.086],
  ])
  cloth(
    spine,
    [
      [0.469, 0.115, 0.121],
      [0.557, 0.124, 0.104],
      [0.57, 0.111, 0.092],
      [0.6, 0.095, 0.093],
    ],
    { fold: 0.018 },
  )
  oval(spine, graphite, 0, 0.029, 0, 0.398, 0.113, 0.303)
  rect(spine, buckle, 0, 0.037, 0.155, 0.086, 0.055, 0.018)
  rect(spine, black, 0, 0.037, 0.169, 0.039, 0.033, 0.009)
  rect(spine, 0x5e5140, 0, 0.282, 0.143, 0.017, 0.438, 0.01)
  rect(spine, tape, 0.063, 0.41, 0.138, 0.079, 0.023, 0.011)
  for (const side of [-1, 1]) {
    rect(spine, graphite, side * 0.135, 0.333, 0.113, 0.057, 0.427, 0.032, -0.031, -side * 0.34, side * -0.088)
    rect(spine, tape, side * 0.145, 0.397, 0.135, 0.037, 0.112, 0.009, -0.031, -side * 0.34, side * -0.088)
    rect(spine, 0x3b3a30, side * 0.107, 0.207, 0.138, 0.115, 0.122, 0.057, -0.03, -side * 0.23, 0)
    rect(spine, 0x575548, side * 0.107, 0.243, 0.171, 0.112, 0.041, 0.017, -0.054, -side * 0.23)
    rect(spine, buckle, side * 0.107, 0.229, 0.184, 0.019, 0.023, 0.005)
    rect(spine, graphite, side * 0.177, 0.025, 0.044, 0.078, 0.148, 0.107, -0.012, -side * 0.24)
    rect(spine, black, side * 0.178, 0.07, 0.056, 0.086, 0.051, 0.117, 0, -side * 0.24)
  }
  // 背负式电池、滤罐与无线电天线。
  oval(spine, 0x403e33, 0, 0.321, -0.155, 0.375, 0.5, 0.186)
  rect(spine, 0x3f4038, 0, 0.325, -0.185, 0.31, 0.371, 0.165)
  rect(spine, 0x242722, 0, 0.225, -0.281, 0.282, 0.168, 0.075)
  rect(spine, 0x665744, 0, 0.278, -0.316, 0.276, 0.066, 0.026)
  for (const side of [-1, 1]) {
    rect(spine, graphite, 0.086 * side, 0.322, -0.292, 0.025, 0.369, 0.039)
    rect(spine, buckle, 0.086 * side, 0.27, -0.337, 0.032, 0.038, 0.014)
    tube(spine, 0x444539, 0.173 * side, 0.319, -0.184, 0.099, 0.305, 0.099)
    tube(spine, black, 0.173 * side, 0.477, -0.184, 0.086, 0.029, 0.086)
    tube(spine, 0x958560, 0.173 * side, 0.358, -0.184, 0.1, 0.033, 0.1)
  }
  rect(spine, tape, 0, 0.164, -0.323, 0.238, 0.039, 0.012)
  badge(spine, name, 0.407, -0.32, 0.265, 0.073, pi)
  rect(spine, 0x2a2d2a, 0.151, 0.448, 0.098, 0.071, 0.144, 0.067, -0.126, -0.15)
  tube(spine, graphite, 0.167, 0.565, 0.102, 0.011, 0.159, 0.011, -0.114)
  for (let k = 0; k < 4; k++)
    rect(spine, 0x141915, 0.15, 0.437 + 0.013 * k, 0.137, 0.043, 0.005, 0.01, -0.114, -0.15)
  // 折边兜帽、白漆脱落的硬帽和密封面罩。玻璃使用场内探针反射。
  cloth(
    head,
    [
      [-0.113, 0.097, 0.105, -0.017],
      [-0.066, 0.108, 0.125, -0.022],
      [0.012, 0.132, 0.145, -0.015],
      [0.098, 0.127, 0.14, -0.012],
      [0.151, 0.099, 0.099, -0.022],
      [0.178, 0.018, 0.045, -0.031],
    ],
    { fold: 0.014 },
  )
  oval(head, 0x232622, 0, 0.029, 0.047, 0.24, 0.261, 0.197)
  const glass = new T.Mesh(
    new T.SphereGeometry(1, 38, 22),
    new T.MeshStandardMaterial({
      color: 0x172525,
      metalness: 0.48,
      roughness: 0.17,
      envMapIntensity: 0.64,
    }),
  )
  glass.scale.set(0.106, 0.067, 0.073)
  glass.position.set(0, 0.049, 0.093)
  head.add(glass)
  oval(head, 0x252823, 0, -0.033, 0.141, 0.129, 0.109, 0.114)
  tube(head, 0x4a4b42, 0, -0.034, 0.182, 0.073, 0.03, 0.073, pi / 2)
  tube(head, black, 0, -0.034, 0.201, 0.058, 0.012, 0.058, pi / 2)
  for (const side of [-1, 1]) {
    tube(head, graphite, side * 0.088, -0.043, 0.133, 0.078, 0.064, 0.078, pi / 2, 0.67 * side)
    tube(head, 0x7e764f, side * 0.105, -0.043, 0.153, 0.081, 0.033, 0.081, pi / 2, 0.67 * side)
    tube(head, 0x22241f, side * 0.119, -0.043, 0.17, 0.069, 0.011, 0.069, pi / 2, 0.67 * side)
    oval(head, 0x272721, side * 0.115, 0.035, 0, 0.045, 0.117, 0.104)
    tube(head, 0x594633, side * 0.133, 0.03, 0.008, 0.082, 0.028, 0.082, 0, 0, pi / 2)
    rect(head, tape, side * 0.111, 0.111, 0.006, 0.009, 0.023, 0.104)
  }
  oval(head, 0x9e8b60, 0, 0.129, -0.009, 0.276, 0.17, 0.302)
  oval(head, 0xb19b64, 0, 0.116, 0.026, 0.297, 0.033, 0.377, -0.045)
  oval(head, 0x655739, 0, 0.159, -0.008, 0.067, 0.124, 0.282)
  rect(head, graphite, 0, 0.152, 0.14, 0.083, 0.06, 0.05)
  tube(head, 0x7b7768, 0, 0.151, 0.171, 0.047, 0.038, 0.047, pi / 2)
  tube(head, tape, 0, 0.151, 0.192, 0.031, 0.01, 0.031, pi / 2)
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1
    const thigh = hinge(body, 0.104 * side, 0.921, 0.002),
      shin = hinge(thigh, 0, -0.425, 0),
      ankle = hinge(shin, 0, -0.425, 0)
    rig.legs.push(thigh)
    rig.shins.push(shin)
    rig.ankles.push(ankle)
    cloth(
      thigh,
      [
        [-0.438, 0.067, 0.075],
        [-0.401, 0.089, 0.088],
        [-0.359, 0.079, 0.089, 0.012],
        [-0.308, 0.094, 0.092],
        [-0.25, 0.09, 0.104],
        [-0.154, 0.104, 0.119],
        [-0.101, 0.101, 0.124],
        [0.022, 0.083, 0.108],
        [0.051, 0.055, 0.086],
      ],
      { side },
    )
    rect(thigh, 0x484435, 0.09 * side, -0.216, 0.006, 0.041, 0.146, 0.127)
    rect(thigh, 0x5e523e, 0.103 * side, -0.174, 0.006, 0.034, 0.051, 0.13)
    oval(shin, 0x3c3d34, 0, -0.037, 0.067, 0.139, 0.16, 0.093)
    oval(shin, graphite, 0, -0.04, 0.101, 0.113, 0.103, 0.04)
    cloth(
      shin,
      [
        [-0.36, 0.066, 0.067],
        [-0.321, 0.075, 0.083],
        [-0.299, 0.066, 0.082],
        [-0.227, 0.072, 0.079],
        [-0.198, 0.079, 0.092, -0.011],
        [-0.107, 0.087, 0.091],
        [-0.071, 0.081, 0.083],
        [0.027, 0.073, 0.068],
      ],
      { side },
    )
    tube(shin, tape, 0, -0.266, 0, 0.152, 0.046, 0.173)
    tube(shin, 0x4f483b, 0, -0.291, 0, 0.152, 0.01, 0.172)
    tube(shin, 0x272925, 0, -0.363, 0, 0.145, 0.143, 0.161)
    oval(ankle, 0x2c2b26, 0, -0.007, 0.054, 0.143, 0.148, 0.287)
    rect(ankle, 0x141612, 0, -0.066, 0.054, 0.143, 0.052, 0.259)
    oval(ankle, 0x1f211d, 0, -0.049, 0.162, 0.139, 0.084, 0.106)
    for (let k = 0; k < 4; k++) rect(ankle, black, 0, -0.081, -0.017 + k * 0.053, 0.15, 0.032, 0.021)
    const upper = hinge(spine, 0.216 * side, 0.45, 0.004),
      fore = hinge(upper, 0, -0.304, 0),
      hand = hinge(fore, 0, -0.293, 0)
    arms.push({ upper, fore, hand })
    cloth(
      upper,
      [
        [-0.325, 0.052, 0.049],
        [-0.29, 0.068, 0.074],
        [-0.231, 0.074, 0.065],
        [-0.169, 0.077, 0.08],
        [-0.099, 0.088, 0.087],
        [-0.027, 0.091, 0.097],
        [0.032, 0.088, 0.086],
        [0.066, 0.073, 0.059],
        [0.079, 0.028, 0.026],
      ],
      { side },
    )
    tube(upper, tape, 0, -0.137, 0, 0.168, 0.046, 0.177)
    tube(upper, graphite, 0, -0.112, 0, 0.168, 0.011, 0.177)
    cloth(
      fore,
      [
        [-0.297, 0.052, 0.05],
        [-0.251, 0.059, 0.066],
        [-0.211, 0.051, 0.059],
        [-0.154, 0.062, 0.065],
        [-0.084, 0.073, 0.072],
        [-0.036, 0.065, 0.067],
        [0.018, 0.056, 0.064],
      ],
      { side },
    )
    tube(fore, 0x22251f, 0, -0.264, 0, 0.129, 0.102, 0.129)
    oval(hand, 0x2d2b23, 0, -0.043, 0.007, 0.096, 0.134, 0.104)
    for (let finger = 0; finger < 4; finger++) {
      const off = (finger - 1.5) * 0.019
      oval(hand, graphite, 0.023 * side, -0.093, 0.013 + off, 0.039, 0.083, 0.027, 0.07, 0.06, -side * 0.17)
      oval(hand, 0x1b1c19, 0.007 * side, -0.124, 0.015 + off, 0.048, 0.043, 0.025)
    }
    oval(hand, 0x272722, -0.032 * side, -0.042, 0.042, 0.041, 0.087, 0.048, -0.434, -side * 0.54)
  }
  const lamp = hinge(arms[0].hand, 0, -0.064, 0.029)
  tube(lamp, 0x2b2926, 0, 0, 0, 0.069, 0.266, 0.069, pi / 2)
  tube(lamp, 0x4b4c42, 0, 0, 0.113, 0.101, 0.089, 0.101, pi / 2)
  tube(lamp, 0x212421, 0, 0, 0.154, 0.11, 0.021, 0.11, pi / 2)
  const lens = new T.Mesh(new T.CircleGeometry(0.04, 24), new T.MeshBasicMaterial({ color: 0xffedbb }))
  lens.position.z = 0.166
  lamp.add(lens)
  const lampBeam = new T.SpotLight(0xffdfa6, 4.5, 8.9, 0.408, 0.75, 1.66)
  lampBeam.position.set(0, 0, 0.185)
  lampBeam.target.position.set(0, 0, 6)
  lamp.add(lampBeam, lampBeam.target)
  finish()
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.67, 1.67),
    new T.MeshBasicMaterial({
      map: shadowMap,
      color: 0x080503,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -pi * 0.5
  shadow.position.y = 0.015
  root.add(shadow)
  if (local) {
    head.removeFromParent()
    arms[0].upper.removeFromParent()
  } else lamp.removeFromParent()
  bindRigid(root)
  if (!local) arms[0].hand.add(lamp)
  matchOutput(root)
  let old = null,
    low = 0,
    panic = 0,
    fallen = 0,
    rate = 0,
    pitch = 0
  return {
    root,
    head,
    lampBeam,
    update(p, cam, t, dt) {
      root.visible = !!(
        p.ready &&
        !p.out &&
        p.hidden == null &&
        Math.hypot(p.x - cam.position.x, p.z - cam.position.z) < 29
      )
      if (!root.visible) {
        old = null
        return
      }
      const reset = !old || Math.hypot(root.position.x - p.x, root.position.z - p.z) > 3
      const k = local || reset ? 1 : 1 - Math.exp(-dt * 18)
      const x = (root.position.x = mix(root.position.x, p.x, k))
      const z = (root.position.z = mix(root.position.z, p.z, k))
      const yaw = p.yaw + pi
      root.rotation.y += wrap(yaw - root.rotation.y) * (reset ? 1 : 1 - Math.exp(-dt * 12))
      const dx = reset ? 0 : x - old.x,
        dz = reset ? 0 : z - old.z
      old = { x, z }
      const moved = Math.hypot(dx, dz)
      const instant = reset ? 1 : dt
      low = approach(low, p.low ? 1 : 0, 11, instant)
      panic = approach(panic, p.gait === 3 ? 1 : 0, 8, instant)
      fallen = approach(fallen, p.down ? 1 : 0, p.down ? 6 : 9, instant)
      pitch = approach(pitch, clamp(p.pitch || 0, -1, 1), 14, instant)
      rate = approach(rate, Math.min(1, moved / (Math.max(dt, 0.01) * 1.35)), 11, instant)
      const period = 1.445 + 0.36 * panic - 0.52 * low
      const breath = Math.sin(2.784 * t + slot * 0.38 + 0.46 * Math.sin(t * 0.79))
      rig.chase = panic
      rig.phase = (rig.phase + moved / period) % 1
      const a = rig.phase * pi * 2,
        motion = rate * (1 - fallen)
      const wiggle = 0.033 * Math.cos(a * 2 - 0.49) - 0.006 * Math.cos(4 * a)
      body.position.y = -0.039 - 0.346 * low - 0.038 * panic + motion * wiggle + 0.006 * breath
      body.position.x = 0.034 * motion * Math.sin(a - 0.15) + (1 - motion) * (0.018 + 0.006 * breath)
      fall.position.set(0.09 * fallen, 0.174 * fallen, -0.234 * fallen)
      fall.rotation.x = fallen * 0.21
      fall.rotation.z = fallen * 1.528
      fall.position.x += fallen * 0.63
      const l = moved > 0.00001 ? 1 / moved : 0
      const sine = Math.sin(root.rotation.y),
        cosine = Math.cos(root.rotation.y)
      const forward = (sine * dx + cosine * dz) * l,
        side = (cosine * dx - sine * dz) * l
      for (let i = 0; i < 2; i++) plantFoot(rig, i, forward, side, period, 0.425, motion)
      const lean =
        0.074 + 0.44 * low + 0.205 * panic + 0.046 * motion * Math.cos(2 * a) - 0.19 * pitch + 0.011 * breath
      spine.rotation.set(
        lean,
        0.128 * motion * Math.cos(a + 0.29) + 0.123 * (1 - motion),
        0.043 * motion * Math.sin(a) + 0.01 * breath - 0.028 * (1 - motion),
        'YXZ',
      )
      head.rotation.x = -lean - 0.69 * pitch + 0.021 * breath + 0.21 * fallen
      head.rotation.y = clamp(wrap(yaw - root.rotation.y) - spine.rotation.y, -0.66, 0.66)
      head.rotation.z = 0.009 * Math.sin(t * 2.13) + 0.11 * fallen
      if (local) {
        const back = 0.14 + 0.045 * Math.max(0, -p.pitch)
        root.position.set(p.x + back * Math.sin(p.yaw), 0, p.z + back * Math.cos(p.yaw))
        root.rotation.y = yaw
        spine.rotation.x = 0.018 + low * 0.02
        spine.rotation.z = -(p.lean || 0) * 0.3
      }
      const carrying = p.light && !p.down
      lamp.visible = p.bag ? p.bag[p.slot] === 'lamp' : !!p.light
      const gesture = p.gesture ? Math.sin(pi * clamp((t - p.gesture.at) / p.gesture.duration, 0, 1)) : 0
      const sway = Math.sin(a - 0.57) * motion
      for (let i = 0; i < 2; i++) {
        const sign = i ? 1 : -1,
          { upper, fore, hand } = arms[i]
        const grip = i === 0 && carrying
        upper.rotation.z = sign * (0.152 + 0.056 * low + 0.017 * breath)
        upper.rotation.x =
          -lean - (grip ? 0.303 + 0.31 * pitch : 0.019) + sign * sway * (grip ? 0.072 : 0.35 + 0.18 * panic)
        fore.rotation.x = grip
          ? -1.118 - 0.54 * pitch
          : -(i ? 0.307 : 0.572) - 0.26 * panic - 0.36 * low + 0.094 * motion * Math.cos(a)
        if (i === 0 && gesture) upper.rotation.x -= gesture * 1.11
        hand.rotation.x = grip ? -lean - upper.rotation.x - fore.rotation.x - pitch : 0.13
        hand.rotation.z = -0.121 * sign
        if (grip) hand.rotation.y = -spine.rotation.y
      }
      // 握把沿前臂方向布置，前端灯杯指向玩家实际的俯仰角。
      lamp.rotation.x = carrying ? 0 : 0.953
      lampBeam.visible = !!carrying
      lens.material.color.setHex(carrying ? 0xffefbd : 0x4f504b)
      shadow.scale.set(1 + fallen * 0.77, 0.83 + low * 0.21, 1)
    },
  }
}
