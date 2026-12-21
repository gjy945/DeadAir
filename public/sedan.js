import { mergeGeometries } from './vendor/BufferGeometryUtils.js'
import * as T from './vendor/three.module.min.js'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'
import { carAt } from './features.js'
import { receiveRoomLight } from './grounding.js'
import { matchOutput } from './optics.js'
const rubber = 0x141716,
  chrome = 0x919693,
  glass = 0x243336,
  steel = 0x383b37,
  grille = 0x1e211f

// 前进方向为局部 +X，轴距 2.73 米。静止车辆并进地形，行驶中的车辆使用同一套车身截面。
export function sedan(b, cx, cz, color, moving = false, tyres = null) {
  const shell = (geo, x, y, z, paint, rz = 0, rx = 0, lit = false) => {
    b.mesh(geo, cx + x, y, cz + z, 1, 1, 1, paint, 0, rz, rx, lit)
    geo.dispose()
  }
  const box = (x, y, z, w, h, d, col, rz = 0, rx = 0, lit = false) =>
    b.box(cx + x, y, cz + z, w, h, d, col, 0, rz, rx, lit)
  const round = (x, y, z, w, h, d, col, rad = 0.045) => shell(new RoundedBoxGeometry(w, h, d, 1, rad), x, y, z, col)
  const shape = new T.Shape()
  shape.moveTo(-2.27, 0.292)
  shape.lineTo(-2.31, 0.616)
  shape.quadraticCurveTo(-2.28, 0.87, -2.166, 0.909)
  shape.lineTo(-1.432, 0.957)
  shape.lineTo(0.91, 0.914)
  shape.lineTo(2.029, 0.794)
  shape.quadraticCurveTo(2.28, 0.768, 2.307, 0.66)
  shape.lineTo(2.279, 0.328)
  shape.lineTo(1.781, 0.291)
  shape.absarc(1.377, 0.32, 0.408, 0, Math.PI, false)
  shape.lineTo(-0.946, 0.3)
  shape.absarc(-1.353, 0.32, 0.408, 0, Math.PI, false)
  shape.closePath()
  const body = new T.ExtrudeGeometry(shape, {
    depth: 1.636,
    bevelThickness: 0.067,
    bevelSize: 0.038,
    bevelSegments: 2,
    curveSegments: 9,
  })
  body.translate(0, 0, -0.818)
  shell(body, 0, 0, 0, color)
  const roof = new T.Shape()
  roof.moveTo(-1.64, 0.927)
  roof.lineTo(-1.109, 1.395)
  roof.quadraticCurveTo(-1.03, 1.48, -0.936, 1.48)
  roof.lineTo(0.375, 1.452)
  roof.quadraticCurveTo(0.445, 1.45, 0.534, 1.39)
  roof.lineTo(1.212, 0.896)
  roof.closePath()
  const cab = new T.ExtrudeGeometry(roof, {
    depth: 1.466,
    bevelThickness: 0.058,
    bevelSize: 0.033,
    bevelSegments: 2,
    curveSegments: 5,
  })
  cab.translate(0, 0, -0.733)
  shell(cab, 0, 0, 0, glass)
  round(-0.31, 1.486, 0, 1.584, 0.094, 1.54, color, 0.045)
  box(0.114, 0.188, 0, 3.911, 0.074, 1.53, rubber)
  for (const sign of [-1, 1]) {
    box(-1.314, 1.185, 0.794 * sign, 0.145, 0.798, 0.061, color, -0.86)
    box(0.841, 1.171, 0.79 * sign, 0.089, 0.905, 0.056, color, 0.96)
    box(-0.235, 1.21, 0.803 * sign, 0.093, 0.55, 0.04, rubber)
    box(-0.18, 0.935, 0.832 * sign, 2.718, 0.044, 0.067, chrome, -0.018)
    box(-0.18, 0.864, 0.888 * sign, 2.78, 0.026, 0.016, steel, -0.018)
    box(0.02, 0.454, 0.893 * sign, 1.858, 0.073, 0.028, rubber)
    box(-0.24, 0.61, 0.885 * sign, 0.012, 0.531, 0.019, grille)
    for (const v of [-0.81, 0.021]) box(v, 0.792, 0.899 * sign, 0.19, 0.056, 0.034, steel)
    box(0.627, 1.058, 0.887 * sign, 0.198, 0.069, 0.23, steel)
    round(0.609, 1.14, 0.992 * sign, 0.175, 0.126, 0.212, color, 0.044)
    box(0.525, 1.141, 1.003 * sign, 0.012, 0.091, 0.172, chrome)
    for (const side of [-1, 1]) {
      const x = side > 0 ? 1.377 : -1.353
      const z = sign * 0.816
      if (tyres) {
        tyres(x, 0.343, z, sign)
        continue
      }
      b.cyl(cx + x, 0.343, cz + z, 0.708, 0.229, 0.708, rubber, 0, 0, Math.PI / 2)
      b.cyl(cx + x, 0.343, cz + z + sign * 0.123, 0.482, 0.059, 0.482, chrome, 0, 0, Math.PI / 2)
      b.cyl(cx + x, 0.343, cz + z + sign * 0.158, 0.368, 0.022, 0.368, steel, 0, 0, Math.PI / 2)
      for (let i = 0; i < 5; i++) box(x, 0.343, z + sign * 0.17, 0.409, 0.036, 0.032, chrome, (i * Math.PI) / 5)
      b.cyl(cx + x, 0.343, cz + z + sign * 0.194, 0.139, 0.019, 0.139, chrome, 0, 0, Math.PI / 2)
    }
    round(2.319, 0.624, 0.574 * sign, 0.084, 0.182, 0.41, 0xbdbfb4, 0.015)
    if (moving) box(2.373, 0.633, 0.574 * sign, 0.026, 0.148, 0.397, 0xffecc4, 0, 0, true)
    box(2.301, 0.649, 0.819 * sign, 0.089, 0.157, 0.09, 0xd7761f)
    box(-2.3, 0.708, sign * 0.621, 0.076, 0.17, 0.478, 0x902821)
    box(-2.31, 0.737, sign * 0.762, 0.077, 0.084, 0.19, 0xac5322)
  }
  round(2.29, 0.371, 0, 0.21, 0.18, 1.78, steel)
  round(-2.31, 0.383, 0, 0.164, 0.171, 1.76, steel)
  box(2.352, 0.66, 0, 0.078, 0.178, 0.683, grille)
  for (let i = -3; i <= 3; i++) box(2.397, 0.646, i * 0.092, 0.01, 0.151, 0.019, chrome)
  box(-2.36, 0.612, 0, 0.014, 0.136, 0.477, 0x9d9877)
  box(2.4, 0.385, 0, 0.029, 0.136, 0.46, 0xa29c83)
  box(-2.16, 0.155, 0.527, 0.474, 0.084, 0.119, rubber)
  box(0.689, 0.999, 0.067, 0.028, 0.026, 1.39, steel)
  box(-0.752, 1.557, -0.618, 0.019, 0.223, 0.019, steel, 0.31)
}
export function traffic(world) {
  const group = new T.Group(),
    glow = world.glow
  const palette = new Map()
  const material = (color, lit = false) => {
    const id = color + (lit ? 1 << 25 : 0)
    if (!palette.has(id)) {
      const paint = color === 0x665c51,
        metal = color === chrome || color === steel
      palette.set(
        id,
        lit
          ? new T.MeshBasicMaterial({ color })
          : new T.MeshStandardMaterial({
              color,
              roughness: paint ? 0.27 : color === glass ? 0.14 : metal ? 0.31 : 0.76,
              metalness: metal ? 0.62 : paint ? 0.41 : 0.08,
            }),
      )
    }
    return palette.get(id)
  }
  const wheels = []
  const water = (geo, x, y, z, w, h, d, color, ry = 0, rz = 0, rx = 0, lit = false) => {
    const m = new T.Mesh(geo, material(color, lit))
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.rotation.set(rx, ry, rz, 'YXZ')
    group.add(m)
    return m
  }
  const stock = new T.BoxGeometry()
  sedan(
    { mesh: (geo, ...args) => water(geo.clone(), ...args), box: (...args) => water(stock, ...args) },
    0,
    0,
    0x665c51,
    true,
    (x, y, z, sign) => {
      const wheel = new T.Group()
      wheel.position.set(x, y, z)
      group.add(wheel)
      const disc = (r, d, depth, mat) => {
        const mesh = new T.Mesh(new T.CylinderGeometry(r, r, d, 32), material(mat))
        mesh.rotation.x = Math.PI / 2
        mesh.position.z = sign * depth
        wheel.add(mesh)
      }
      disc(0.348, 0.241, 0, rubber)
      disc(0.231, 0.061, 0.126, chrome)
      disc(0.184, 0.072, 0.132, steel)
      for (let k = 0; k < 5; k++) {
        const m = new T.Mesh(stock, material(chrome))
        m.scale.set(0.412, 0.031, 0.041)
        m.rotation.z = (k * Math.PI) / 5
        m.position.z = 0.176 * sign
        wheel.add(m)
      }
      disc(0.074, 0.026, 0.197, chrome)
      wheels.push(wheel)
    },
  )
  const flares = []
  for (const side of [-1, 1]) {
    const light = new T.Sprite(
      new T.SpriteMaterial({
        color: 0xffe9be,
        map: glow,
        transparent: true,
        opacity: 0.58,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    light.position.set(2.465, 0.633, side * 0.573)
    light.scale.set(3.05, 2.05, 1)
    group.add(light)
    flares.push(light)
  }
  const contact = new T.Mesh(
    new T.PlaneGeometry(6.4, 3.18),
    new T.MeshBasicMaterial({ color: 0x050402, map: glow, opacity: 0.93, depthWrite: false, transparent: true }),
  )
  contact.rotation.x = -Math.PI / 2
  contact.position.y = 0.014
  group.add(contact)
  group.visible = false
  matchOutput(group)
  receiveRoomLight(group, world.u)
  world.scene.add(group)
  return (p, s, t) => {
    const u = world.u
    group.visible = false
    u.autoLamp.value = 0
    if (!s.car) return
    const a = world.map.features.lanes[s.car.id]
    const car = carAt(a, s.car, t)
    if (Math.hypot(car.x - p.x, car.z - p.z) > 44) return
    group.visible = true
    group.rotation.y = Math.atan2(-a.dz, a.dx)
    const idle = 0.0026 * Math.sin(50 * t) * (car.warning ? 1 : 2.3)
    group.position.set(car.x, idle, car.z)
    const jump = car.fade
    group.position.y -= 1.58 * (1 - jump)
    for (const wheel of wheels) wheel.rotation.z = -car.d / 0.348
    const power = car.warning ? 0.74 + Math.sin(t * 6.4) * 0.21 : 1.0
    for (const lamp of flares) lamp.material.opacity = power * 1.32
    u.autoLamp.value = power * jump
    u.autoSource.value.set(car.x + a.dx * 2.3, 0.657, car.z + a.dz * 2.3)
    u.autoDir.value.set(a.dx, -0.072, a.dz)
  }
}

// 熄灯后车库开始停满。用一份可实例化车身，漆面、灯带、挡风玻璃分别保留反射率。
// 两格车位的碰撞形状、空置清单来自房主，弱光质量也不会影响避让。
export function stranded(world) {
  const { scene, map } = world,
    parking = map.garage,
    root = new T.Group()
  root.name = 'garage-fleet'
  scene.add(root)
  const groups = new Map(),
    block = new T.BoxGeometry(),
    drum = new T.CylinderGeometry(0.5, 0.5, 1, 14)
  const rt = new T.Matrix4(),
    q = new T.Quaternion(),
    p = new T.Vector3(),
    dim = new T.Vector3()
  const autoBody = 0x8c867b
  function push(geo, x, y, z, w, h, d, paint, ry = 0, rz = 0, rx = 0, lit = false) {
    const key = paint === autoBody ? 'paint' : paint === glass ? 'glass' : lit ? 'lit' : 'fittings'
    const list = groups.get(key) || []
    groups.set(key, list)
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    const color = new T.Color(paint === autoBody ? 0xffffff : paint)
    q.setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    g.applyMatrix4(rt.compose(p.set(x, y, z), q, dim.set(w, h, d)))
    const c = new T.Float32BufferAttribute(new Float32Array(3 * g.attributes.position.count), 3)
    for (let i = 0; i < c.count; i++) c.setXYZ(i, color.r, color.g, color.b)
    g.setAttribute('color', c)
    list.push(g)
  }
  sedan(
    { mesh: push, box: (...args) => push(block, ...args), cyl: (...args) => push(drum, ...args) },
    0,
    0,
    autoBody,
    true,
  )
  block.dispose()
  drum.dispose()
  const parts = []
  for (const [key, list] of groups) {
    const body = key === 'paint',
      window = key === 'glass',
      lit = key === 'lit'
    const geo = mergeGeometries(list)
    const mat = lit
      ? new T.MeshBasicMaterial({ vertexColors: true })
      : new T.MeshStandardMaterial({
          vertexColors: true,
          roughnessMap: world.tex['rusty_metal_04-arm'],
          normalMap: world.tex['rusty_metal_04-n'],
          normalScale: new T.Vector2().setScalar(window ? 0.012 : body ? 0.058 : 0.19),
          metalness: body ? 0.42 : window ? 0.31 : 0.19,
          roughness: body ? 0.34 : window ? 0.122 : 0.69,
          envMapIntensity: window ? 0.976 : 0.593,
        })
    const inst = new T.InstancedMesh(geo, mat, parking.spots.length)
    inst.count = 0
    inst.frustumCulled = false
    inst.instanceMatrix.setUsage(T.DynamicDrawUsage)
    for (const g of list) g.dispose()
    root.add(inst)
    parts.push({ inst, body, lit })
  }
  const floor = new T.InstancedMesh(
    new T.PlaneGeometry(6.14, 3.141),
    new T.MeshBasicMaterial({
      map: world.glow,
      transparent: true,
      opacity: 0.93,
      color: 0x070502,
      depthWrite: false,
    }),
    parking.spots.length,
  )
  floor.frustumCulled = false
  floor.count = 0
  root.add(floor)
  const floorQ = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2)
  const axes = new T.Vector3(0, 1, 0),
    one = new T.Vector3(1, 1, 1)
  const tint = new T.Color(),
    paints = [0x434850, 0x61594d, 0x807366, 0x2b3435, 0x54312b, 0x283e43, 0x483d36, 0x787575, 0x202628]
  matchOutput(root)
  receiveRoomLight(root, world.u)
  root.visible = false
  let lastTime = -Infinity, lastFleet = null
  return (_player, state, t) => {
    const fleet = state.fleet
    root.visible = !!fleet
    if (!fleet) {
      lastFleet = null
      return
    }
    const elapsed = t - fleet.at
    // 除刚通电的一轮渐亮，整组车位不随玩家位置变化。
    if (lastFleet === fleet.at && (lastTime - fleet.at > 5.84 || t - lastTime < 0.083)) return
    lastFleet = fleet.at
    lastTime = t
    for (const { inst } of parts) inst.count = 0
    floor.count = 0
    for (const spot of parking.spots) {
      if (!spot.on) continue
      const k = spot.id
      q.setFromAxisAngle(axes, (spot.sign > 0 ? 0 : Math.PI) + Math.sin(k * 79.2) * 0.036)
      rt.compose(p.set(spot.x, 0, spot.z), q, one)
      for (const { inst, body, lit } of parts) {
        if (lit && (elapsed < 0.25 + (k % 19) * 0.066 || (elapsed > 5.84 && k % 4 !== 1))) continue
        inst.setMatrixAt(inst.count, rt)
        if (body) inst.setColorAt(inst.count, tint.setHex(paints[(k + spot.i) % paints.length]))
        if (lit) inst.setColorAt(inst.count, tint.setRGB(1.39, 1.134, 0.86))
        inst.count++
      }
      rt.compose(p.set(spot.x, 0.024, spot.z), floorQ, one)
      floor.setMatrixAt(floor.count++, rt)
    }
    for (const { inst } of parts) {
      inst.instanceMatrix.needsUpdate = true
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true
    }
    floor.instanceMatrix.needsUpdate = true
  }
}
