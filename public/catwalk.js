import { overhead } from './freight-view.js'
import * as T from './vendor/three.module.min.js'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'
import { matchOutput } from './optics.js'
import { receiveRoomLight } from './grounding.js'
import { CELL, center } from './levels.js'
import { top } from './strata.js'

// 视觉和碰撞使用同一份跨度、标高、护栏缺口。按米展开板材，避免在踏步边缘拉长防滑纹。
export function catwalk(world) {
  const { scene, tex, map, u } = world
  const group = new T.Group()
  const sheets = new Map()
  function metal(scan, tint, metalness, roughness, relief) {
    const material = new T.MeshStandardMaterial({
      color: tint,
      map: tex[scan],
      roughness,
      metalness,
      normalMap: tex[scan + '-n'],
      normalScale: new T.Vector2(relief, relief),
      roughnessMap: tex[scan + '-arm'],
      envMapIntensity: 1.1,
    })
    sheets.set(material, [])
    return material
  }
  const tread = metal('metal_grate_rusty', 0x96bac2, 0.46, 0.84, 1.12)
  tread.aoMap = tex['metal_grate_rusty-arm']
  tread.aoMapIntensity = 1.45
  const frame = metal('rusty_metal_04', 0x79958e, 0.49, 0.91, 0.38)
  const warning = metal('Metal032', 0xe4a54d, 0.48, 0.82, 0.37)
  const raw = metal('Metal032', 0xb2bbbd, 0.81, 0.7, 0.23)
  function box(m, x, y, z, w, h, d, angle = 0) {
    const geo = new T.BoxGeometry(w, h, d)
    const { uv, position: v, normal: n } = geo.attributes
    const scale = m === tread ? 0.93 : 0.84
    for (let i = 0; i < v.count; i++) {
      const a = n.getX(i) ? v.getZ(i) + z : v.getX(i) + x
      const b = n.getY(i) ? v.getZ(i) + z : v.getY(i) + y
      uv.setXY(i, a * scale, b * scale)
    }
    geo.rotateZ(angle).translate(x, y, z)
    sheets.get(m).push(geo)
  }
  function bar(m, x, y, z, toX, toY, toZ, r) {
    const direction = new T.Vector3(toX - x, toY - y, toZ - z)
    const geo = new T.CylinderGeometry(r, r, direction.length(), 14)
    const uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * r * 6 + x, uv.getY(i) * direction.length() + z)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize()))
    geo.translate((x + toX) * 0.5, (y + toY) * 0.5, (z + toZ) * 0.5)
    sheets.get(m).push(geo)
  }
  for (const s of map.space.slabs) {
    const span = s.x1 - s.x0,
      rise = s.y1 - s.y0,
      mid = (s.x0 + s.x1) / 2,
      z = (s.z0 + s.z1) / 2
    const count = s.steps || Math.ceil(span / 1.3),
      pitch = span / count
    for (let j = 0; j < count; j++) {
      const x = s.x0 + pitch * (j + 0.5),
        y = top(s, x, z)
      box(tread, x, y - 0.024, z, pitch - 0.004, 0.048, s.z1 - s.z0)
      if (s.steps) {
        const edge = x - Math.sign(rise) * (pitch * 0.5 - 0.017)
        box(warning, edge, y - 0.011, z, 0.036, 0.025, 1.696)
        box(frame, edge, y - 0.092, z, 0.021, 0.148, 1.704)
      } else box(frame, x - pitch * 0.5, y - 0.081, z, 0.077, 0.07, 1.76)
      for (const side of [-1, 1]) {
        const px = x - pitch * 0.5 + 0.065,
          pz = z + side * 0.784
        bar(raw, px, y, pz, px, y + 0.005, pz, 0.013)
      }
    }
    for (const side of [-1, 1]) {
      box(
        frame,
        mid,
        (s.y0 + s.y1) / 2 - 0.086,
        z + side * 0.86,
        Math.hypot(span, rise),
        0.124,
        0.078,
        Math.atan2(rise, span),
      )
    }
  }
  for (const { s, side, from, to } of map.space.rails) {
    const a = s.x0 + (s.x1 - s.x0) * from,
      b = s.x0 + (s.x1 - s.x0) * to,
      z = side > 0 ? s.z1 : s.z0
    const count = Math.ceil((b - a) / 1.36)
    for (let i = 0; i <= count; i++) {
      const x = a + ((b - a) * i) / count,
        y = top(s, x, z)
      bar(frame, x, y - 0.086, z, x, y + 0.99, z, 0.026)
      box(frame, x, y + 0.012, z, 0.127, 0.075, 0.105)
      bar(warning, x, y + 0.75, z, x, y + 0.94, z, 0.027)
    }
    for (const h of [0.47, 0.99])
      bar(h > 0.5 ? warning : frame, a, top(s, a, z) + h, z, b, top(s, b, z) + h, z, 0.026)
    box(
      frame,
      (a + b) / 2,
      top(s, (a + b) / 2, z) + 0.058,
      z,
      Math.hypot(b - a, top(s, b, z) - top(s, a, z)),
      0.105,
      0.036,
      Math.atan2(top(s, b, z) - top(s, a, z), b - a),
    )
  }
  // 中跨靠顶梁吊装，桥下可正常通行。
  const deck = map.space.slabs[1]
  for (const frac of [0.29, 0.71])
    for (const z of [deck.z0, deck.z1]) {
      const x = deck.x0 + (deck.x1 - deck.x0) * frac
      bar(frame, x, deck.y0 - 0.09, z, x, map.space.ceiling, z, 0.029)
      box(frame, x, map.space.ceiling - 0.028, z, 0.214, 0.056, 0.226)
    }
  // 管线在桥上方转入天花板夹层。只给相邻通道实际铺设的管道收口。
  const cut = map.items.find((o) => o.kind === 'isolator')
  for (const side of [-1, 1])
    for (const i of [9, 12, 15]) {
      if (map.at(i, 13 + side) === '#') continue
      const z = center(13) + side * CELL * 0.5,
        y = map.space.ceiling - 0.31
      for (const k of [-1, 0, 1]) {
        const x = center(i) + 0.88 + k * 0.22
        bar(raw, x, y, z + side * 0.035, x, y, z - side * 0.012, 0.099)
        const bend = new T.TorusGeometry(0.149, 0.085, 14, 14, Math.PI / 2)
        bend
          .rotateZ(Math.PI)
          .rotateY((-side * Math.PI) / 2)
          .translate(x, y + 0.149, z)
        sheets.get(frame).push(bend)
        bar(frame, x, y + 0.149, z - side * 0.149, x, map.space.ceiling, z - side * 0.149, 0.085)
        bar(raw, x, y + 0.25, z - side * 0.149, x, map.space.ceiling, z - side * 0.149, 0.101)
      }
    }
  const cy = cut.baseY + 1.225
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const x = cut.x + a * 0.073,
        y = cy + b * 0.058
      bar(raw, x, y, cut.z - 0.117, x, y, cut.z - 0.112, 0.0057)
    }
  bar(raw, cut.x, cy + 0.205, cut.z - 0.18, cut.x, cy + 0.255, cut.z - 0.18, 0.034)
  bar(
    frame,
    cut.x + 2,
    map.space.ceiling - 0.059,
    cut.z - 0.1,
    cut.x + 2,
    map.space.ceiling,
    cut.z - 0.1,
    0.046,
  )
  const dispatch = overhead(world, group, box, frame, warning, raw)
  for (const [m, geos] of sheets) {
    const geometry = mergeGeometries(geos)
    for (const g of geos) g.dispose()
    group.add(new T.Mesh(geometry, m))
  }
  // 顶部进线管与下垂软电缆连接箱体，现成箱体的尺寸来自 GLB 包围盒。
  const wire = new T.MeshStandardMaterial({
    map: tex.Plastic018B,
    color: 0x302c23,
    roughness: 0.72,
    normalMap: tex['Plastic018B-n'],
  })
  const lead = new T.CatmullRomCurve3(
    [
      [0, 0.215, -0.18],
      [0.032, 0.4, -0.17],
      [0.18, 0.59, -0.09],
      [0.35, 0.638, -0.105],
      [1.14, 0.49, -0.1],
      [1.85, 0.74, -0.105],
      [2, map.space.ceiling - cut.baseY - 1.23, -0.1],
    ].map(([x, y, z]) => new T.Vector3(cut.x + x, cut.baseY + 1.23 + y, cut.z + z)),
  )
  group.add(new T.Mesh(new T.TubeGeometry(lead, 45, 0.019, 10, false), wire))
  const casing = new T.Mesh(new T.BoxGeometry(0.17, 0.14, 0.035), wire)
  casing.position.set(cut.x, cy, cut.z - 0.134)
  group.add(casing)
  const lever = new T.Group()
  const red = new T.MeshStandardMaterial({
    color: 0xab301a,
    map: tex.Plastic018B,
    roughnessMap: tex['Plastic018B-arm'],
    normalMap: tex['Plastic018B-n'],
    normalScale: new T.Vector2(0.19, 0.19),
  })
  const grip = new T.Mesh(new T.CylinderGeometry(0.019, 0.019, 0.124, 32), red)
  grip.position.set(0, 0.06, 0.043)
  grip.rotation.z = Math.PI / 2
  lever.add(grip)
  for (const side of [-1, 1]) {
    const arm = new T.Mesh(new T.BoxGeometry(0.014, 0.076, 0.025), raw)
    arm.position.set(0.044 * side, 0.03, 0.027)
    arm.rotation.x = 0.45
    lever.add(arm)
  }
  lever.position.copy(casing.position)
  lever.position.z += 0.018
  group.add(lever)
  const led = new T.Mesh(new T.SphereGeometry(0.014, 16, 12), new T.MeshBasicMaterial())
  led.position.copy(lever.position)
  led.position.x += 0.106
  led.position.y += 0.08
  led.position.z -= 0.03
  const workLight = new T.PointLight(0xffd197, 0.68, 1.76, 2)
  workLight.position.set(cut.x - 0.56, cy + 0.32, cut.z + 0.11)
  group.add(workLight)
  u.workLamp.value.copy(workLight.position)
  group.add(led)
  matchOutput(group)
  receiveRoomLight(group, u)
  scene.add(group)
  return (s, dt, t, flicker) => {
    dispatch(s, dt, t, flicker)
    const off = s.blackout > 0 || s.open
    workLight.intensity = off ? 0 : 0.68
    u.workLamp.value.w = off ? 0 : 1
    lever.rotation.x += ((off ? 1.98 : -0.22) - lever.rotation.x) * (1 - Math.exp(-dt * 18))
    led.material.color.setHex(off ? 0x411f12 : 0xff9934)
  }
}
