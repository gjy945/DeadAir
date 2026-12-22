// 只载入本层演员。模型原件、许可和材质转换记录见 cast/credits.txt。
import * as T from './vendor/three.module.min.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { matchOutput } from './optics.js'
import { label } from './props.js'

export const roles = [
  'wire',
  'hound',
  'drowned',
  'car',
  'limbs',
  'burnt',
  'grin',
  'moth',
  'stage',
  'echo',
  'store',
  'duller',
]
const heights = [2.31, 1.09, 0.98, 1.05, 1.72, 1.97, 2.16, 1.24, 1.91, 2.18, 1.96, 1.93]
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const group = (parent) => {
  const n = new T.Group()
  parent?.add(n)
  return n
}
const box = (o) => new T.Box3().setFromObject(o, true)
const loader = new GLTFLoader()

export async function loadCast(map) {
  const id = map.l?.actor ?? map.episode ?? map.idx
  const props =
    id === 10
      ? ['cardboard_box_01']
      : id === 3
        ? ['tool_cart', 'metal_toolbox', 'old_tyre', 'rusted_wheel_rim_01']
        : []
  const names = ['suit', 'arms', roles[id], ...props]
  if (id === 8) names.push('mask')
  if (map.l.sewer) names.push('hound')
  const entries = await Promise.all(
    names.map(async (name) => {
      const gl = await loader.loadAsync((props.includes(name) ? '/models/' : '/cast/') + name + '.glb')
      gl.scene.updateMatrixWorld(true)
      gl.bounds = box(gl.scene)
      // 泳池角色的动画含厘米单位的位移与缩放轨。保留骨骼转动，位移交给服务器碰撞体。
      if (name === 'drowned')
        for (const clip of gl.animations)
          clip.tracks = clip.tracks.filter((track) => track.name.endsWith('.quaternion'))
      return [name, gl]
    }),
  )
  return Object.fromEntries(entries)
}

// 每只追兵使用独立骨架和材质。几何、贴图复用，状态不能串到别的玩家身上。
function instance(gl, role) {
  const model = gl.scene.clone(true),
    nodes = new Map(),
    bones = []
  function pair(a, b) {
    nodes.set(a, b)
    if (b.isBone) bones.push(b)
    a.children.forEach((c, i) => pair(c, b.children[i]))
  }
  pair(gl.scene, model)
  for (const [a, b] of nodes) {
    if (!b.isMesh) continue
    if (a.isSkinnedMesh) {
      const rig = a.skeleton.clone()
      rig.bones = a.skeleton.bones.map((bone) => nodes.get(bone))
      b.bind(rig, a.bindMatrix)
      b.frustumCulled = false
    }
    b.castShadow = b.receiveShadow = true
    const m = (b.material = a.material.clone())
    if (role === 'car' || role === 'store' || role === 'burnt') m.color?.multiplyScalar(0.57)
    if (m.color) {
      const gray = m.color.r * 0.26 + m.color.g * 0.63 + m.color.b * 0.11
      m.color.lerp(new T.Color(gray, gray, gray), 0.26)
      m.color.multiplyScalar(role === 'grin' ? 1 : role === 'suit' ? 0.8 : 0.73)
      if (role === 'arms') m.color.multiply(new T.Color(0x837f72))
    }
    if (m.isMeshStandardMaterial) {
      m.envMapIntensity = 0.66
      m.metalness = Math.min(0.44, m.metalness)
      m.roughness = T.MathUtils.clamp(m.roughness, 0.35, role === 'drowned' ? 0.42 : 0.86)
      if (m.emissiveIntensity) m.emissiveIntensity = Math.min(0.44, m.emissiveIntensity)
    }
    if (role === 'car') m.roughness = 0.66
    if (role === 'stage' && m.transparent) {
      m.alphaTest = 0.35
      m.depthWrite = true
    }
  }
  model.userData.externalRole = role
  return { model, bones }
}

// 在各自的绑定姿势上叠加关节动作，轴从模型空间变换到骨骼局部空间。
function articulation(bones) {
  const axes = [v3(1), v3(0, 1), v3(0, 0, 1)],
    rotation = new T.Quaternion(),
    undo = new Map()
  const joints = new Map()
  for (const b of bones) {
    const inv = b.getWorldQuaternion(new T.Quaternion()).invert()
    joints.set(
      b,
      axes.map((a) => a.clone().applyQuaternion(inv)),
    )
  }
  const find = (re) => bones.find((b) => re.test(b.name))
  function bend(b, angle, axis = 0) {
    if (!b) return
    if (!undo.has(b)) undo.set(b, b.quaternion.clone())
    b.quaternion.multiply(rotation.setFromAxisAngle(joints.get(b)[axis], angle))
  }
  function restore() {
    for (const [b, q] of undo) b.quaternion.copy(q)
    undo.clear()
  }
  return { find, bend, restore }
}

export function importedEnemy(map, variant = 0) {
  const id = map.l?.actor ?? map.episode ?? map.idx,
    role = roles[id],
    gl = map.cast[role]
  const root = new T.Group(),
    pivot = group(root),
    scale = group(pivot)
  const { model, bones } = instance(gl, role)
  scale.add(model)
  const bounds = gl.bounds,
    center = bounds.getCenter(v3()),
    size = bounds.getSize(v3())
  const factor = heights[id] / size.y
  scale.scale.setScalar(factor)
  model.position.sub(v3(center.x, bounds.min.y, center.z))
  if (id === 3) {
    scale.rotation.y = Math.PI / 2
    scale.scale.multiplyScalar(0.79)
  }
  if (id === 4) scale.rotation.y = Math.PI
  if (id === 7) scale.rotation.y = Math.PI
  root.userData.species = role
  const { find, bend, restore } = articulation(bones)
  const head = find(/^(head_|mixamorig_?Head_|CATRigHub002|Bone005)/i) || model
  // Some source rigs keep Blender's .L suffix, others use CAT or Mixamo names.
  const pair = (pattern) =>
    ['L', 'R'].map((side) =>
      find(new RegExp(pattern.replaceAll('@', side).replaceAll('~', side === 'L' ? 'Left' : 'Right'), 'i')),
    )
  const legs = pair('^(CATRig@Leg1_|Thigh[.]?@_|mixamorig[:_]?~UpLeg|@_leg_0)')
  const knees = pair('^(CATRig@Leg2_|Shin[.]?@_|mixamorig[:_]?~Leg_|@_knee_)')
  const arms = pair('^(CATRig@Arm1_|Upper[ _]?Arm[.]?@_|mixamorig[:_]?~Arm_|@_arm_)')
  const windowRig = (map.l?.court || map.l?.island) && id === 11
    ? { chest: find(/^chest_/i), elbows: pair('^@_elbow_'), wrists: pair('^@_wrist_') }
    : null
  const feet = bones.filter((b) =>
    /^(CATRig[LR]LegAnkle|Foot[.]?[LR]_|[LR]_foot_|mixamorig[:_]?(Left|Right)Foot_|Hand[.]?[LR]_)/.test(b.name),
  )
  const wings = []
  if (id === 7) {
    model.traverse((n) => {
      if (n.isMesh && n.material.name === 'lambert1' && n.geometry.attributes.position.count > 20) wings.push(n)
    })
    for (const wing of wings) {
      const parent = wing.parent
      const hook = group(parent)
      const point = parent.worldToLocal(scale.localToWorld(v3(0, size.y * 0.51, -1)))
      hook.position.copy(point)
      hook.attach(wing)
      wing.userData.hinge = hook
      wing.userData.side = box(wing).getCenter(v3()).x > 0 ? 1 : -1
    }
  }
  let mask
  if (id === 8) {
    mask = instance(map.cast.mask, 'mask').model
    root.add(mask)
    mask.scale.setScalar(1.15)
  }
  const mixer = new T.AnimationMixer(model)
  let action
  function play(index) {
    const clip = gl.animations[index]
    if (!clip) return
    const next = mixer.clipAction(clip)
    if (next === action) return
    if (action) action.fadeOut(0.14)
    action = next.reset().fadeIn(0.14).play()
  }
  const animated = [0, 1, 2, 4, 5, 8, 9].includes(id)
  if (animated) play(id === 9 ? 9 : 0)
  const origin = model.position.clone()
  let phase = variant * 1.73,
    lastX,
    lastZ,
    pace = 0,
    side = 0,
    speedMps = 0,
    running = 0
  function update(p, t, dt, cover = 0, position = p) {
    const hunt = p.mode === 'hunt',
      still = p.intent === 'curtain'
    const d = lastX == null ? 0 : Math.hypot(position.x - lastX, position.z - lastZ)
    lastX = position.x
    lastZ = position.z
    const blend = 1 - Math.exp(-dt * 11)
    side += (cover - side) * blend
    speedMps += ((d > 1 ? 0 : Math.min(8, d / Math.max(0.001, dt))) - speedMps) * blend
    pace += (Math.min(1, speedMps / 1.18) - pace) * blend
    running += (T.MathUtils.smoothstep(speedMps, 2.25, 4.8) - running) * blend
    if (still && (!mask || mask.position.y > 0)) return
    // The displayed body moves every render frame, while network coordinates arrive in packets.
    // Smooth the stride frequency and carry phase through walk/run transitions.
    phase +=
      Math.min(dt, 0.1) * Math.min(18, (speedMps * Math.PI) / ((id === 1 ? 0.56 : 0.71) + running * 0.27))
    const stride = Math.sin(phase) * pace,
      breath = Math.sin(t * 2.8 + variant)
    restore()
    if (id === 2) play(pace > 0.2 ? 1 : 0)
    if (id === 9) play(p.impact ? 1 : pace < 0.13 ? 9 : hunt ? 6 : 11)
    if (animated) {
      mixer.update(dt * (hunt ? 1.33 : 1) * (id === 5 ? Math.max(0.08, pace) : 1))
      model.position.copy(origin)
    }
    pivot.position.y = 0.006 * breath + stride * stride * 0.019
    pivot.rotation.z = side * 0.044 + stride * 0.019
    pivot.rotation.x = p.impact ? 0.24 : running * 0.065
    if (head.isBone) {
      bend(head, 0.047 * breath + (p.intent === 'flinch' ? -0.44 : 0))
      bend(head, 0.08 * Math.sin(t * 1.7) + side * 0.21, 1)
    }
    if ([0, 1, 4, 6, 10, 11].includes(id)) {
      for (let i = 0; i < 2; i++) {
        const sign = i ? -1 : 1
        const swing = Math.max(0, Math.cos(phase) * sign) * pace
        const flex = swing * swing * (0.42 + 0.48 * running)
        bend(legs[i], sign * stride * (0.38 + 0.21 * running) - flex * 0.44)
        bend(knees[i], flex)
        if (windowRig) {
          // The bind pose extends each arm along X. Lower it before swinging it forward.
          const lunge = p.reach || 0
          const raise = T.MathUtils.smoothstep(lunge, i ? 0.14 : 0, i ? 0.96 : 0.74)
          if (!i) bend(windowRig.chest, 0.04 + 0.39 * lunge + breath * 0.014)
          bend(arms[i], -0.12 - sign * stride * 0.52 - raise * 1.61)
          bend(arms[i], -sign * (1.25 + 0.26 * raise), 2)
          bend(windowRig.elbows[i], -0.19 - 0.48 * Math.sin(raise * Math.PI))
          bend(windowRig.wrists[i], 0.21 + raise * 0.36)
          continue
        }
        if (id === 6 || id === 11) bend(arms[i], -sign * 1.25, 2)
        bend(arms[i], -sign * stride * (id === 1 ? 0.65 : 0.34) - (p.reach || 0) * 0.96)
      }
    }
    if (id === 2) pivot.position.y -= p.intent === 'submerge' ? 0.8 : p.intent === 'breach' ? 0.02 : 0.28
    if (id === 3) {
      pivot.rotation.x = p.intent === 'brake' ? 0.084 : -0.012 * pace
      pivot.rotation.z = 0.006 * Math.sin(t * 24)
    }
    if (id === 7) {
      pivot.position.y = 0.79 + 0.18 * Math.sin(t * 4.2) + 0.046 * Math.sin(t * 12)
      for (const wing of wings)
        wing.userData.hinge.rotation.z = wing.userData.side * Math.sin(t * (hunt ? 26 : 16)) * 0.43
    }
    if (mask) {
      root.worldToLocal(head.getWorldPosition(mask.position))
      mask.position.y += 0.114
      mask.position.z += 0.082
      mask.rotation.y = side * 0.2
    }
  }
  return { root, head, feet, front: 0, update }
}

// 只改变第一人称相机使用的索引。倒影和投影仍使用同一骨架的全身网格。
function crop(model, keep) {
  model.updateMatrixWorld(true)
  const parts = [],
    v = v3()
  model.traverse((m) => {
    if (!m.isMesh) return
    const g = (m.geometry = m.geometry.clone()),
      full = g.index,
      out = [],
      count = g.attributes.position.count
    const visible = Array.from({ length: count }, (_, i) =>
      keep(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld)),
    )
    for (let i = 0; i < (full?.count ?? count); i += 3) {
      const a = full?.getX(i) ?? i,
        b = full?.getX(i + 1) ?? i + 1,
        c = full?.getX(i + 2) ?? i + 2
      if (visible[a] && visible[b] && visible[c]) out.push(a, b, c)
    }
    g.setIndex(out)
    parts.push({ g, full, cut: g.index })
  })
  return (show) => {
    for (const { g, full, cut } of parts) g.setIndex(show ? full : cut)
  }
}

export function castArm(hand, cast) {
  const { model, bones } = instance(cast.arms, 'arms')
  crop(model, (v) => v.x < 0)
  const holder = group(hand)
  holder.add(model)
  holder.scale.setScalar(0.0092)
  model.position.set(14.3, 3.9, -24.5)
  holder.rotation.order = 'XYZ'
  holder.rotation.y = Math.PI
  const { restore, bend } = articulation(bones)
  const fingers = bones.filter((b) => /^R_(point|middle|ring|pink)[123]_/.test(b.name))
  return (kind, reach, wink, drink) => {
    restore()
    holder.rotation.x = 0.41 - 0.21 * reach
    holder.position.set(0.007, -0.024 + 0.008 * wink, 0.019 + 0.015 * drink)
    for (const b of fingers) bend(b, kind ? 0.43 : 0.17 - 0.24 * reach, 1)
  }
}

// 原资产的腕和踝是独立 IK 控制骨，保持初始世界姿势接到前臂和小腿。
function linkSuit(bones) {
  const find = (s) => bones.find((b) => b.name.startsWith(s + '_'))
  for (const side of ['L', 'R']) {
    find('leg2' + side).attach(find('leg2_ik' + side))
    find('arm3' + side).attach(find('wrist_ik' + side))
  }
  return find
}
export function technician(scene, name, id, cast, glow, local = false) {
  const { model, bones } = instance(cast.suit, 'suit')
  const root = group(scene),
    pivot = group(root)
  pivot.add(model)
  model.updateMatrixWorld(true)
  const findName = linkSuit(bones)
  const reveal = local ? crop(model, (v) => v.y < 1.4 && (v.y < 0.74 || v.x > -0.155)) : () => {}
  const { restore, bend } = articulation(bones)
  const head = findName('head'),
    spine = findName('spine2')
  const pair = (s) => ['L', 'R'].map((c) => findName(s + c))
  const thighs = pair('leg1'),
    shins = pair('leg2'),
    ankles = pair('leg3'),
    arms = pair('arm2'),
    elbows = pair('arm3')
  const lampBeam = group(pivot),
    lamp = cast.lantern.scene.clone()
  lampBeam.add(lamp)
  lamp.position.set(0, -0.105, 0.052)
  const wrist = findName('wristR')
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.4, 1.36),
    new T.MeshBasicMaterial({
      color: 0x0b0905,
      transparent: true,
      map: glow,
      opacity: 0.86,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.009
  root.add(shadow)
  if (name) label(name, 0, 1.21, -0.298, 0.297, 0.067, Math.PI, 0xb6b19d, 0x32342e, pivot)
  matchOutput(root)
  let last = false,
    phase = 0,
    pace = 0,
    low = 0,
    fall = 0
  function update(p, cam, t, dt) {
    root.visible = !!(
      p.ready &&
      !p.out &&
      p.hidden == null &&
      Math.hypot(p.x - cam.position.x, p.z - cam.position.z) < 29
    )
    if (!root.visible) {
      last = false
      return
    }
    const d = last ? Math.hypot(root.position.x - p.x, root.position.z - p.z) : 0
    const k = !last || d > 3 || local || p.interpolated ? 1 : 1 - Math.exp(-dt * 18)
    root.position.x += (p.x - root.position.x) * k
    root.position.z += (p.z - root.position.z) * k
    const diff = p.yaw + Math.PI - root.rotation.y
    root.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * k
    const follow = last ? 1 - Math.exp(-dt * 12) : 1
    last = true
    low += (Number(!!p.low) - low) * follow
    fall += (Number(!!p.down) - fall) * follow
    pace += (Math.min(1, (d * k) / Math.max(0.001, dt * 1.57)) - pace) * follow
    phase += Math.min(0.3, d * k) * (p.gait === 3 ? 3.32 : 4.45)
    const water = p.skiff || p.scooter || (p.descent != null && p.baseY <= 0)
    const moving = water ? 0 : pace * (1 - fall),
      step = Math.sin(phase) * moving,
      pitch = p.pitch || 0
    pivot.position.set(
      0.026 * step,
      0.24 * fall - 0.294 * low - 0.013 + 0.022 * Math.abs(step) + 0.004 * Math.sin(t * 3 + id),
      local ? -0.32 - 0.05 * low : 0,
    )
    shadow.visible = !water
    pivot.rotation.x = 0
    shadow.position.z = pivot.position.z
    pivot.rotation.z = fall * 1.54
    restore()
    bend(spine, local ? -0.38 : 0.24 * low - 0.22 * pitch + 0.085 * moving)
    bend(head, -0.58 * pitch)
    const hold = !!(p.bag ? p.bag[p.slot] === 'lamp' : p.light)
    const g = p.gesture,
      reach = g ? Math.sin(Math.PI * T.MathUtils.clamp((t - g.at) / g.duration, 0, 1)) : 0
    for (let i = 0; i < 2; i++) {
      const swing = (i ? -1 : 1) * step,
        knee = 0.39 * Math.max(0, -swing)
      bend(thighs[i], swing * (p.gait === 3 ? 0.78 : 0.46) - 0.86 * low - knee)
      bend(shins[i], 1.56 * low + 1.62 * knee)
      bend(ankles[i], -0.7 * low - 0.62 * knee)
      bend(arms[i], i && (hold || reach) ? -0.6 * Number(hold) - 0.8 * reach : -0.42 * swing)
      bend(elbows[i], i && hold ? -0.93 - pitch * 0.6 : -0.23 - 0.25 * moving)
    }
    if (water && !p.down) {
      const stroke = p.gait ? Math.sin(t * 4.6) : 0
      restore()
      if (p.skiff) {
        pivot.position.y = .59 + .055 * Math.sin(t * 1.47 + id - 1)
        bend(spine,.11 + .17 * stroke)
        bend(head,-.5 * pitch)
      } else {
        const tilt = (local ? .62 : 1.02) - pitch * .51
        pivot.rotation.x = tilt
        pivot.position.y = 1.46 * (1 - Math.cos(tilt))
        pivot.position.z -= 1.46 * Math.sin(tilt)
        bend(head,-.54 - .32 * pitch)
        bend(spine,-.21)
      }
      for(let i=0;i<2;i++){
        const side = i ? -1 : 1
        const kick = side * stroke
        bend(thighs[i],p.skiff ? -1.43 : -.16 + kick * .32)
        bend(shins[i],p.skiff ? 1.36 : .32 - kick * .26)
        bend(ankles[i],p.skiff ? 0 : .62)
        bend(arms[i],(p.skiff ? -.85 + stroke * .44 : -1.68 - kick * .19) - .54 * reach)
        bend(arms[i],side * (p.skiff ? .39 : .21),1)
        bend(elbows[i],p.skiff ? -.63 + stroke * .23 : -.34)
      }
    }
    const riding = p.airRide
    const grip = riding?.type === 'climb' || riding?.type === 'traverse'
    if (grip) {
      const overhead = riding.type === 'traverse'
      const strength = Math.min(1, riding.age * 4, (riding.seconds - riding.age) * 4)
      for (let i = 0; i < 2; i++) {
        const grab = (i ? 1 : -1) * Math.cos(riding.age * (overhead ? 7.1 : 9.8))
        bend(arms[i], -strength * ((overhead ? 2.63 : 1.85) + grab * .41))
        bend(elbows[i], -.33 * strength * (1 - grab))
        bend(thighs[i], -strength * (.52 + grab * .43))
        bend(shins[i], strength * (.65 + grab * .51))
      }
    }
    lampBeam.visible = hold && !local && !grip
    lampBeam.userData.held = hold && !grip
    if (lampBeam.userData.held) {
      pivot.worldToLocal(wrist.getWorldPosition(lampBeam.position))
      lampBeam.rotation.x = -pitch
    }
  }
  return { root, head, lampBeam, shadow, ankles, reveal, update }
}
export function releaseCast(cast) {
  for (const gl of Object.values(cast || {}))
    gl.scene.traverse((m) => {
      if (m.material)
        for (const x of Object.values(m.material))
          if (x?.isTexture) {
            x.dispose()
            x.image?.close?.()
          }
    })
}

// 观众沿用值班员的授权防护服。把三种坐姿烘焙成同一网格的形变，479 个座位共享纹理和姿态。
export function seatedCast(cast, parent, seats) {
  const { model, bones } = instance(cast.suit, 'suit')
  model.updateMatrixWorld(true)
  const byName = linkSuit(bones)
  const rig = articulation(bones)
  const meshes = []
  model.traverse((m) => {
    if (m.isMesh) meshes.push(m)
  })
  const v = v3()
  function sample(pose) {
    rig.restore()
    for (const side of ['L', 'R']) {
      const sign = side === 'L' ? 1 : -1
      rig.bend(byName('leg1' + side), -1.49)
      rig.bend(byName('leg2' + side), 1.44)
      rig.bend(byName('arm2' + side), pose ? -0.94 : -0.33)
      rig.bend(byName('arm3' + side), pose ? -1.13 : -0.93)
      rig.bend(byName('arm2' + side), -sign * [0.23, 0.25, 0.58][pose], 1)
    }
    rig.bend(byName('spine2'), 0.13)
    model.updateMatrixWorld(true)
    return meshes.map((m) => {
      const position = m.geometry.attributes.position.clone()
      for (let i = 0; i < position.count; i++) {
        m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld)
        position.setXYZ(i, v.x, v.y, v.z)
      }
      return position
    })
  }
  const rest = sample(0),
    apart = sample(1),
    together = sample(2)
  const people = seats.filter((s) => !(s.k === 3 && s.side < 0 && s.r === 0))
  const tmp = new T.Object3D(),
    tint = new T.Color()
  const parts = meshes.map((m, i) => {
    const geo = m.geometry.clone()
    geo.deleteAttribute('skinIndex')
    geo.deleteAttribute('skinWeight')
    geo.deleteAttribute('tangent')
    geo.setAttribute('position', rest[i])
    geo.morphAttributes = { position: [apart[i], together[i]] }
    geo.computeVertexNormals()
    geo.computeBoundingBox()
    geo.computeBoundingSphere()
    const part = new T.InstancedMesh(geo, m.material, people.length)
    part.userData.externalRole = 'audience'
    for (const [k, s] of people.entries()) {
      const scale = 0.897 + 0.073 * s.seed
      tmp.scale.setScalar(scale)
      tmp.rotation.set(s.tilt, Math.PI + s.tilt * 2, 0)
      tmp.position.set(s.x, 0.546 - scale * 0.827, s.z + 0.033)
      tmp.updateMatrix()
      part.setMatrixAt(k, tmp.matrix)
      part.setColorAt(k, tint.setScalar(0.32 + 0.48 * s.seed))
    }
    parent.add(part)
    return part
  })
  const pose = { morphTargetInfluences: [0, 0] }
  return (t, amount) => {
    for (const [i, s] of people.entries()) {
      const spread = Math.abs(Math.sin(t * (7.61 + 0.86 * s.seed) + s.seed * 7))
      pose.morphTargetInfluences[0] = amount * spread
      pose.morphTargetInfluences[1] = amount * (1 - spread)
      for (const part of parts) part.setMorphAt(i, pose)
    }
    for (const part of parts) part.morphTexture.needsUpdate = true
  }
}
