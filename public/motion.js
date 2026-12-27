import * as T from './vendor/three.module.min.js'

const tau = Math.PI * 2
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const mix = (a, b, u) => a + (b - a) * u
const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt))
const ease = (t) => t * t * (3 - 2 * t)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const smoothNoise = (v, phase = 0) =>
  Math.sin(v + phase) * 0.55 + Math.sin(v * 1.827 + 1.73 + phase) * 0.29 + Math.sin(v * 3.67 + 2.81) * 0.16

// The camera follows travelled distance, not key events. A blocked footstep cannot rock the frame.
export class CameraRig {
  constructor() {
    this.phase = 0
    this.moving = 0
    this.roll = 0
    this.turn = 0
    this.breath = 0
    this.height = 1.596
  }
  sample(cam, p, t, dt, options, lunge, danger) {
    const travel = this.old ? Math.hypot(p.x - this.old.x, p.z - this.old.z) : 0
    const delta = this.old ? wrap(p.yaw - this.old.yaw) : 0
    const pitch = this.old ? p.pitch - this.old.pitch : 0
    const pan = clamp(delta / Math.max(dt, 0.012), -3, 3)
    this.old = { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch }
    // Never feed running, panting or turning into the camera. Keep limb animation separate.
    const steady = p.gait === 3
    const on = !steady && options.motion && !p.down && !p.out && p.hidden == null
    const speed = travel < 0.68 ? travel / Math.max(0.01, dt) : 0
    this.phase += speed * dt * (p.low ? 6.7 : p.gait === 3 ? 3.69 : 4.93)
    this.moving = damp(this.moving, on ? Math.min(1.25, speed * 0.45) : 0, 10, dt)
    this.turn = damp(this.turn, on ? pan : 0, 9, dt)
    this.breath = damp(this.breath, on ? 0.15 + (1 - p.stamina) * 0.59 + (danger ? 0.46 : 0) : 0, 2, dt)
    if (steady) this.moving = this.turn = this.roll = this.breath = 0
    const turn = on ? this.turn : 0,
      m = on ? this.moving : 0,
      b = on ? this.breath : 0
    const afloat = p.skiff || p.scooter || (p.descent != null && p.baseY <= 0)
    const step = afloat ? t * (p.skiff ? 4.6 : 2.8) : this.phase,
      breathing = t * 2.73 + 0.41 * Math.sin(t * 0.83)
    const weight = (p.lift ? 0 : 0.59) * m * 0.88
    const sway =
      weight * (0.026 * Math.sin(step * 0.5) + 0.004 * Math.sin(step * 1.49)) + 0.005 * b * Math.sin(breathing)
    cam.position.x += Math.cos(p.yaw) * sway
    cam.position.z -= Math.sin(p.yaw) * sway
    this.height = damp(this.height, lunge ? 1.42 : p.down ? 0.43 : p.low ? 1.085 : 1.596, lunge ? 6 : 11, dt)
    const rise = weight * (0.021 * Math.sin(step - 0.24) - 0.006 * Math.sin(2 * step + 0.3))
    cam.position.y = this.height + rise + b * 0.012 * Math.sin(breathing)
    this.roll = damp(
      this.roll,
      -turn * 0.013 + weight * 0.011 * Math.cos(step * 0.5 - 0.44) + b * 0.011 * smoothNoise(t * 2.5),
      7,
      dt,
    )
    const kick = m * 0.0046 * Math.sin(step + 1.1) + b * 0.011 * smoothNoise(breathing)
    const flutter = on ? 0.00135 * smoothNoise(t * 16.5) : 0
    cam.rotation.set(
      p.pitch + kick + flutter,
      p.yaw,
      lunge ? 0.026 * Math.sin(t * 42) : on ? this.roll : 0,
      'YXZ',
    )
    const smear = on && options.recording !== false
    return {
      panic: danger ? 1 : 0,
      roll: smear ? turn * 0.0016 : 0,
      dx: smear ? clamp(delta * 0.094, -0.006, 0.006) : 0,
      dy: smear ? clamp(pitch * 0.123, -0.004, 0.004) : 0,
    }
  }
}

// A planted foot stays at its last world-space contact. During swing it follows an arc to the predicted next contact.
// Two-link inverse kinematics solves the knee and ankle. Sharp turns release a contact before it can stretch a leg.
export function plantFoot(rig, index, forward, side, period, reach, mode) {
  const hip = rig.legs[index],
    shin = rig.shins[index],
    foot = rig.feet[index],
    ankle = rig.ankles[index]
  const root = rig.root,
    yaw = root.rotation.y,
    c = Math.cos(yaw),
    s = Math.sin(yaw)
  const x = root.position.x,
    z = root.position.z
  const phase = (rig.phase + index * 0.5) % 1,
    swing = clamp((phase - 0.56) / 0.44, 0, 1)
  const width = (index ? 1 : -1) * ((rig.stance || 0.125) + 0.042 * rig.chase)
  const reset = foot.x === undefined || Math.hypot(foot.x - x, foot.z - z) > 0.82
  const back = (index ? 1 : -1) * (rig.stagger || 0) * (1 - mode)
  const u = width * c + x + back * s,
    v = z - width * s + back * c
  if (reset) {
    foot.x = u
    foot.z = v
    foot.px = u
    foot.pz = v
    foot.last = 0
  }
  if (swing > 0 && mode > 0) {
    if (foot.last === 0) {
      foot.px = foot.x
      foot.pz = foot.z
    }
    const step = period * 0.27
    const tx = u + (s * forward + c * side) * step,
      tz = v + (c * forward - s * side) * step
    const blend = ease(swing)
    foot.x = mix(foot.px, tx, blend)
    foot.z = mix(foot.pz, tz, blend)
  }
  if (mode < 0.1 || reset) {
    foot.x = mix(foot.x, u, 0.16)
    foot.z = mix(foot.z, v, 0.16)
  }
  foot.last = swing
  const lift = 4 * swing * (1 - swing),
    height = lift * (0.097 + 0.13 * rig.chase) * mode
  const localX = clamp(c * (foot.x - x) - s * (foot.z - z) - hip.position.x - rig.body.position.x, -0.22, 0.22)
  const localZ = clamp(s * (foot.x - x) + c * (foot.z - z) - hip.position.z, -0.52, 0.53)
  const drop = hip.position.y + rig.body.position.y - 0.093 - height
  let length = Math.hypot(drop, localX, localZ)
  const bend = Math.acos(clamp(length / (2 * reach), 0.06, 0.9998))
  hip.rotation.order = 'ZXY'
  hip.rotation.z = Math.atan2(localX, drop)
  hip.rotation.x = -Math.atan2(localZ, Math.hypot(drop, localX)) - bend
  shin.rotation.x = 2 * bend
  ankle.rotation.x = -hip.rotation.x - shin.rotation.x + lift * 0.43 * mode
  ankle.rotation.y = (index ? 1 : -1) * 0.093
  ankle.rotation.z = -hip.rotation.z
}

// 把掌根放到耳机下沿。两段骨头的长度取腕关节和肘关节的绑定位置，
// 弯曲的外侧选在身体前面。左右手各自求解，肩膀转动时不会穿过脖子。
const palmGoal = new T.Vector3(),
  shaft = new T.Vector3(),
  reachPole = new T.Vector3(),
  elbowPt = new T.Vector3()
const downVector = new T.Vector3(0, -1, 0)
const reverse = new T.Quaternion(),
  forePose = new T.Quaternion(),
  upperPose = new T.Quaternion(),
  wristPose = new T.Quaternion()
const earTurns = new T.Euler()
export function receiverIK(upper, fore, hand, head, side, weight) {
  if (weight < 0.002) return
  palmGoal
    .set(0.222 * side, -0.018, 0.076)
    .applyQuaternion(head.quaternion)
    .add(head.position)
  shaft.subVectors(palmGoal, upper.position)
  const span = Math.max(0.0001, shaft.length())
  shaft.multiplyScalar(1 / span)
  const a = fore.position.length(),
    b = hand.position.length()
  const l = clamp(span, Math.abs(a - b) + 0.001, a + b - 0.001)
  const along = (l * l + a * a - b * b) / (2 * l)
  const height = Math.sqrt(Math.max(0, a * a - along * along))
  reachPole.set(side * 0.97, -0.57, 0.63)
  reachPole.addScaledVector(shaft, -shaft.dot(reachPole)).normalize()
  elbowPt.copy(shaft).multiplyScalar(along).addScaledVector(reachPole, height)
  upperPose.setFromUnitVectors(downVector, elbowPt.normalize())
  forePose.setFromUnitVectors(downVector, shaft.multiplyScalar(l).addScaledVector(elbowPt, -a).normalize())
  wristPose.setFromEuler(earTurns.set(-3.02, -side * 0.48, side * 0.125, 'YXZ'))
  wristPose.premultiply(reverse.copy(forePose).invert())
  forePose.premultiply(reverse.copy(upperPose).invert())
  upper.quaternion.slerp(upperPose, weight)
  fore.quaternion.slerp(forePose, weight)
  hand.quaternion.slerp(wristPose, weight)
}

export class PursuerRig {
  constructor(root, body, kind, joints) {
    Object.assign(this, { root, body, kind, ...joints })
    this.variant = joints.variant ?? 0
    this.bias = [0, 3.172, 7.711, 13.614][this.variant]
    this.mirror = this.variant % 2 ? -1 : 1
    this.stance = (kind === 'rush' ? 0.164 : kind === 'watch' ? 0.113 : 0.126) + 0.002 * this.variant
    this.stagger = kind === 'watch' ? 0.122 : kind === 'rush' ? 0.184 : 0.079
    this.speed = 0
    this.phase = (0.21 + 0.381 * this.variant) % 1
    this.listen = 0
    this.chase = 0
    this.stun = 0
    this.lean = 0
    this.strain = 0
    this.cascade = cablesState(joints.cables)
    this.feet = [{}, {}]
    this.hem = new Float32Array(joints.coat.geometry.attributes.position.array)
    this.locked = false
    this.snare = 0
    this.pivot = 0
    this.pivotSpeed = 0
    this.drift = 0
    this.dip = 0
    this.pull = 0
  }
  update(p, camera, t, dt, subject) {
    const root = this.root,
      body = this.body
    t = t * (1 + 0.011 * this.variant) + this.bias
    const handSign = this.mirror
    const { x, z } = root.position
    const cold = !this.previous || Math.hypot(x - this.previous.x, z - this.previous.z) > 2.3
    const dx = cold ? 0 : x - this.previous.x,
      dz = cold ? 0 : z - this.previous.z
    const moved = Math.hypot(dx, dz)
    if (cold) this.feet = [{}, {}]
    const dyaw = cold ? 0 : wrap(root.rotation.y - this.previous.yaw)
    this.previous = { x, z, yaw: root.rotation.y }
    const isWatcher = this.kind === 'watch',
      brute = this.kind === 'rush',
      lamp = this.kind === 'light'
    const still = p.mode === 'still'
    if (still && this.locked && !cold) return
    if (isWatcher && this.locked && !still && !cold) this.unfreeze = t
    if (cold || still) this.unfreeze = undefined
    const lapse = t - (this.unfreeze ?? -20)
    const release = lapse < 1.12 ? Math.sin(lapse * 12.2) * Math.exp(-lapse * 3.35) : 0
    this.locked = still
    const chase = p.mode === 'hunt',
      stun = p.mode === 'recoil'
    this.chase = damp(this.chase, chase ? 1 : 0, chase ? 6 : 3.5, dt)
    this.stun = damp(this.stun, stun ? 1 : 0, stun ? 11 : 4, dt)
    this.lean = damp(this.lean, clamp(dyaw / Math.max(dt, 0.011), -4, 4), 7, dt)
    this.speed = damp(this.speed, Math.min(4.65, moved / Math.max(dt, 0.01)), 11, dt)
    const haste = this.chase,
      shock = this.stun
    const moving = still ? 0 : Math.min(1, this.speed / 1.3)
    const period = ((isWatcher ? 1.19 : lamp ? 1.46 : 1.31) + 0.52 * haste) * (1 - 0.013 * this.variant)
    this.phase = (this.phase + moved / period) % 1
    const a = this.phase * tau
    const aimX = subject ? subject.x : camera.position.x,
      aimZ = subject ? subject.z : camera.position.z
    const aimY = subject ? (subject.low ? 1.08 : 1.59) + root.position.y : camera.position.y
    const distance = Math.hypot(aimX - x, aimZ - z)
    const attack = haste * (1 - clamp((distance - 0.92) / 2.75, 0, 1))
    const focused = !!p.impact
    this.snare = damp(this.snare, focused ? 1 : 0, focused ? 14 : 6, dt)
    const jaw = this.jaw
    if (jaw) {
      const opening =
        0.21 + 0.17 * (0.5 + 0.5 * Math.sin(3.5 * t)) + 0.61 * attack + 0.21 * shock + 0.18 * this.snare
      this.pivotSpeed += ((opening - this.pivot) * 113 - this.pivotSpeed * 10.6) * Math.min(0.038, dt)
      this.pivot += this.pivotSpeed * Math.min(0.038, dt)
      jaw.rotation.x = clamp(this.pivot, 0.08, 1.25)
      jaw.rotation.z = 0.053 * Math.sin(t * 4.85) + 0.042 * haste
      this.flexJaw()
    }
    const breath = smoothNoise(t * 2.9 + 0.27 * Math.sin(t * 0.6))
    const search = p.mode === 'search'
    const hearing =
      this.kind === 'ear' && !stun && !chase && (search || (p.mode === 'walk' && (t + 4.97) % 14.36 < 2.38))
    this.listen = damp(this.listen, hearing ? 1 : 0, hearing ? 4.27 : 7.8, dt)
    // 搜查时先偏头，再压下肩膀；冲刺接近时先收臂，最后一步才伸手。
    const inspect = search ? Math.pow(0.5 + 0.5 * Math.sin(t * (lamp ? 1.33 : 2.2) + this.bias), 4) : 0
    const wind = haste * Math.exp(-(((distance - 2.62) / 0.67) ** 2))
    this.dip = damp(this.dip, inspect * (lamp ? 0.65 : 1) + wind * 0.56, 5.3, dt)
    this.pull = damp(this.pull, wind, 9, dt)
    const coil = brute ? attack * 0.079 * Math.sin(3.61 * a) : 0
    const limp = isWatcher ? 1.31 : lamp ? 0.69 : 1
    const yaw = root.rotation.y,
      s = Math.sin(yaw),
      c = Math.cos(yaw)
    const scale = moved < 0.001 ? 0 : 1 / moved
    const forward = (s * dx + c * dz) * scale,
      side = (c * dx - s * dz) * scale
    body.position.y =
      (brute ? -0.159 : lamp ? -0.04 : -0.05) -
      0.074 * haste -
      0.076 * this.dip -
      0.114 * shock +
      moving * (0.031 * Math.cos(a * 2 - 0.66) - 0.011 * Math.cos(a * 4) + 0.017 * limp * Math.cos(a - 0.43)) +
      0.005 * breath
    body.position.x = 0.035 * moving * Math.sin(a - 0.43) + 0.009 * breath
    for (let i = 0; i < 2; i++) plantFoot(this, i, forward, side, period, 0.524, moving)
    const spine = this.spine
    const hunch =
      (brute ? 0.36 : lamp ? 0.08 : isWatcher ? 0.135 : 0.17) +
      haste * (brute ? 0.27 : 0.195) -
      0.42 * shock +
      coil +
      0.25 * release +
      0.046 * this.listen +
      0.117 * this.dip
    spine.rotation.order = 'YXZ'
    spine.rotation.set(
      hunch - 0.033 * moving * Math.sin(2 * a) + breath * 0.018,
      moving * 0.139 * Math.cos(a + 0.25) - this.lean * 0.041,
      (isWatcher ? -0.084 : brute ? 0.136 : 0.04) +
        0.04 * moving * Math.sin(a) +
        this.lean * 0.023 +
        breath * 0.012,
      'YXZ',
    )
    const head = this.head
    const toCamera = wrap(Math.atan2(aimX - x, aimZ - z) - yaw)
    const scan = (lamp ? 0.78 : 0.33) * smoothNoise(t * (search ? 3.14 : 1.6), 0.35)
    const glance = clamp(toCamera, -1.06, 1.06)
    const gaze = (chase || distance < 5 ? glance : scan) - spine.rotation.y * 0.83
    const pitch = Math.atan2(root.position.y + 1.96 + body.position.y - aimY, Math.max(0.65, distance))
    const tilt =
      handSign *
        ((isWatcher ? -0.46 : lamp ? -0.085 : brute ? 0.4 : 0.17) * (1 - 0.082 * this.variant) -
          this.listen * 0.36) +
      (search ? 0.25 : 0.091) * smoothNoise(t * 1.36, 1.2)
    const twitch = Math.pow(Math.max(0, Math.sin(t * 1.2 + Math.sin(t * 0.77))), 22) * smoothNoise(t * 29)
    const sweep = lamp && !chase ? 0.31 * Math.tanh(3 * Math.sin(t * 1.85)) - 0.074 * this.lean : 0
    head.rotation.y = damp(
      head.rotation.y,
      gaze + twitch * 0.17 + sweep + 0.075 * this.lean + 0.21 * inspect * handSign + 0.21 * release,
      lamp ? 6.4 : 10,
      dt,
    )
    if (this.shutters?.length) {
      const aperture = clamp(1.06 - 0.93 * haste + 0.46 * shock + 0.11 * breath, 0.04, 1.38)
      this.shutters.forEach((hinge, i) => {
        hinge.rotation.z = damp(hinge.rotation.z, (i * Math.PI) / 5 + aperture, 9.3, dt)
      })
    }
    if (this.tag) {
      this.tag.rotation.x = damp(
        this.tag.rotation.x,
        -0.22 - hunch - 0.24 * moving * Math.sin(a * 2 - 0.61) - 0.47 * release,
        7,
        dt,
      )
      this.tag.rotation.z = damp(
        this.tag.rotation.z,
        0.32 * moving * Math.sin(a - 0.76) + 0.094 * this.lean,
        6,
        dt,
      )
    }
    if (this.pendant) {
      this.pendant.rotation.z = damp(
        this.pendant.rotation.z,
        -head.rotation.z + 0.19 * moving * Math.sin(a - 0.28) - this.lean * 0.104,
        7,
        dt,
      )
      this.pendant.rotation.x = damp(
        this.pendant.rotation.x,
        -hunch - 0.28 * this.listen - 0.18 * breath,
        6,
        dt,
      )
    }
    head.rotation.x = damp(
      head.rotation.x,
      (lamp ? 0.26 + 0.095 * smoothNoise(t * 1.56) * (1 - haste) : pitch) -
        hunch +
        0.086 * breath -
        0.35 * shock -
        0.069 * attack,
      9,
      dt,
    )
    head.rotation.z = damp(
      head.rotation.z,
      tilt - 0.69 * release + 0.45 * shock + 0.084 * twitch - 0.13 * haste,
      6,
      dt,
    )
    head.position.z = 0.158 + 0.084 * attack + 0.014 * breath
    const nerve = Math.min(1, dt * 29)
    for (let k = 0; k < this.irises.length; k++) {
      const iris = this.irises[k]
      const glance = clamp(toCamera - head.rotation.y, -0.9, 0.9)
      const saccade = 0.0015 * smoothNoise(Math.floor(t * 3.3), k * 0.31)
      iris.position.x += ((k ? 1 : -1) * 0.056 + glance * 0.007 + saccade - iris.position.x) * nerve
      iris.position.y += (0.111 - 0.003 * Math.sin(t * 1.78) - 0.004 * attack - iris.position.y) * nerve
      iris.scale.y = 0.16 + 0.84 * smoothstepEye(t)
    }
    if (this.bulbLight)
      this.bulbLight.material.emissiveIntensity =
        (0.83 + 0.31 * haste - 0.74 * shock) * (0.97 + 0.032 * smoothNoise(t * 38))
    if (this.coilWire) {
      this.coilWire.rotation.set(
        -head.rotation.x - hunch * 0.66 + 0.056 * Math.sin(a),
        0.151 * breath,
        -head.rotation.z * 0.89 + this.lean * 0.04,
      )
    }
    this.costume?.(t, dt, a, breath, haste, shock, attack, this.lean, moving, cold)
    this.veil?.(t, dt, hunch, a, this.lean)
    this.overcoat?.(t, dt, a, hunch, this.lean)
    this.filaments?.(t, dt, hunch, a, this.lean, cold)
    for (let i = 0; i < 2; i++) {
      const dir = i ? 1 : -1
      const swing = Math.cos(a + 0.21 + i * Math.PI) * moving
      const reach = Math.min(
        1,
        attack * (dir === -handSign ? 1 : 0.71 + 0.11 * Math.cos(a)) + this.snare * (i ? 0.49 : 0.29),
      )
      const arm = this.arms[i],
        fore = this.forearms[i],
        hand = this.hands[i]
      const idle = isWatcher ? (dir === handSign ? -0.57 : 0.03) : brute ? -0.18 : lamp ? 0.2 : 0.06
      const lift = mix(
        idle +
          this.pull * (dir === handSign ? 0.29 : 0.12) -
          (dir === handSign ? 0.63 : 0.21) * release +
          0.092 * breath +
          (i ? 0.04 : -0.09) +
          swing * (0.31 + 0.38 * haste),
        -1.2,
        reach,
      )
      arm.rotation.x = damp(arm.rotation.x, lift - 0.19 * haste - hunch * 0.35 + 0.39 * shock, 9, dt)
      arm.rotation.z = damp(
        arm.rotation.z,
        dir * ((brute ? 0.45 : 0.19) + 0.057 * Math.sin(a + i) + 0.31 * reach + 0.41 * shock),
        7,
        dt,
      )
      arm.rotation.y = dir * (0.14 + 0.15 * smoothNoise(t * 2.2, i * 3) - reach * 0.4)
      fore.rotation.x = damp(
        fore.rotation.x,
        -0.21 - (lamp ? 0.45 : 0.19) * (1 - swing) - 0.27 * haste + 0.22 * reach - 0.61 * shock,
        10,
        dt,
      )
      fore.rotation.z = dir * (0.06 + 0.17 * breath + 0.125 * reach)
      hand.rotation.y = dir * (0.27 + 0.25 * smoothNoise(4 * t, i) + 0.32 * reach)
      hand.rotation.x =
        0.09 + 0.27 * this.pull - dir * 0.047 * this.lean + 0.25 * Math.sin(a + i) * moving + 0.22 * shock
      if (dir === handSign) receiverIK(arm, fore, hand, head, dir, this.listen)
      for (let j = 0; j < this.fingers[i].length; j++) {
        const f = this.fingers[i][j]
        const twitch = smoothNoise(t * 3.1, j + i)
        const fold = clamp(
          0.46 +
            0.071 * (j - 2) +
            0.092 * twitch +
            0.62 * clamp(this.snare * 1.5 - j * 0.125, 0, 1) +
            0.36 * release +
            0.17 * shock -
            0.28 * attack +
            0.19 * this.listen,
          0,
          1,
        )
        const grip = dir === handSign ? this.listen : 0
        f.rotation.x = -0.187 + 0.123 * twitch - 0.17 * fold + 0.145 * attack - 0.155 * grip
        f.rotation.z = dir * (j - 2) * (0.052 + 0.054 * attack + (j === 0 ? 0.177 : 0))
        f.curl.mid.rotation.x = damp(f.curl.mid.rotation.x, -0.125 - 0.92 * fold - 0.17 * grip, 18 - j, dt)
        f.curl.end.rotation.x = damp(
          f.curl.end.rotation.x,
          -0.207 - 0.56 * fold - 0.209 * this.snare,
          12 - j,
          dt,
        )
      }
    }
    // Damped pendula on the shoulder cables preserve inertia after a stop or turn.
    for (let i = 0; i < this.cables.length; i++) {
      const q = this.cascade[i],
        cable = this.cables[i]
      const angular = 1.3 + 0.88 * Math.sin(i * 1.291)
      const goal =
        -(0.55 * hunch + 0.16 * haste) + moving * 0.086 * Math.sin(a - i * 0.42) + 0.025 * breath + shock * 0.15
      const h = Math.min(0.05, dt)
      q.v += ((goal - q.x) * (29 + angular * 12) - q.v * (6 + angular)) * h
      q.x += q.v * h
      cable.rotation.x = q.x
      cable.rotation.z = damp(
        cable.rotation.z,
        Math.sin(i * 2.83) * 0.052 + this.lean * 0.051 + 0.087 * moving * Math.sin(a + i * 0.18),
        4 + angular,
        dt,
      )
    }
    // The torn hem yields as the knees pass it. The same displaced mesh is rendered in the shadow pass.
    const attr = this.coat.geometry.attributes.position
    const displacement = Math.sin(a - 0.62) * moving
    for (let k = 0; k < this.hem.length; k += 3) {
      const v = this.hem[k + 1],
        u = this.hem[k],
        z = this.hem[k + 2]
      if (v > 1.01) break
      const fade = 1 - v / 1.02
      attr.array[k] = u + fade * (0.068 * displacement - 0.026 * this.lean)
      attr.array[k + 2] = z + fade * (hunch * 0.7 + 0.174 * displacement * Math.tanh(u * 16) + 0.02 * breath)
    }
    attr.needsUpdate = true
  }
}
function smoothstepEye(t) {
  const v = (t + 0.95 + 0.12 * Math.sin(0.831 * t)) % 5.89
  return ease(clamp(Math.abs(v - 0.12) / 0.095, 0, 1))
}
function cablesState(cables) {
  return cables.map(() => ({ x: 0, v: 0 }))
}
