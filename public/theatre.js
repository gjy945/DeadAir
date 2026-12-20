import { patrons, palm } from './house.js'
import { receiveRoomLight } from './grounding.js'
import { ensemble } from './ensemble.js'
import * as T from './vendor/three.module.min.js'
import { CELL, center } from './levels.js'
import { random } from './surfaces.js'
import { matchOutput } from './optics.js'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'

const brass = 0x9f7846,
  iron = 0x232020,
  wall = 0x4f251b,
  ruby = 0x6c1718,
  gilt = 0xc39654
const origin = center(11)
const doors = [9, 13, 17, 21]
export const stageTop = 0.72
export function deck(x, z) {
  if (x < CELL * 6 || x >= CELL * 17 || z < CELL * 3 || z >= CELL * 6) return 0
  if (z < CELL * 5 || (x >= CELL * 8 && x < CELL * 15)) return stageTop
  return Math.min(stageTop, Math.max(0, (CELL * 6 - 0.12 - z) * 0.37))
}
export function applause(t) {
  const cycle = (t + 2.41) % 13.8
  return Math.min(1, cycle * 1.9, Math.max(0, (3.18 - cycle) * 2.26))
}
export function theatreStructure(b, h, scene, glows, label) {
  const stageFront = 6 * CELL
  b.box(origin, 0.352, CELL * 4, 11 * CELL, 0.7, 2 * CELL, wall)
  b.box(origin, 0.35, CELL * 5.5, 7 * CELL, 0.7, CELL, wall)
  const planks = (w, j, rows) => {
    for (let k = 0; k < rows; k++) {
      const value = random(j, k)
      b.box(
        origin,
        stageTop - 0.011,
        j * CELL + 0.13 + k * 0.26,
        CELL * w - 0.005,
        0.022,
        0.254,
        value < 0.3 ? 0x815044 : value < 0.7 ? 0x714432 : 0x865b49,
      )
    }
  }
  planks(11, 3, 20)
  planks(7, 5, 10)
  b.box(origin, 0.63, stageFront, 7 * CELL, 0.136, 0.093, brass)
  b.box(origin, 0.12, stageFront, 7 * CELL, 0.11, 0.13, iron)
  for (let i = -12; i <= 12; i++) b.box(origin + i * 0.724, 0.37, stageFront, 0.071, 0.47, 0.078, 0x311e1d)
  for (const sign of [-1, 1]) {
    const x = origin + sign * 4.5 * CELL
    for (let k = 0; k < 5; k++) {
      const z = stageFront - 0.348 - 0.409 * k,
        up = ((k + 1) * stageTop) / 5
      b.box(x, up / 2, z, 2 * CELL, up, 0.42, 0x573327)
      b.box(x, up - 0.013, z + 0.2, 2 * CELL, 0.029, 0.053, 0xc49c6b)
    }
    for (let j = 0; j < 8; j++) {
      const z = center(6 + j * 2)
      b.cyl(origin + sign * 2.6 * 0.45, 0.05, z, 0.09, 0.09, 0.09, 0xeea541, 0, 0, 0, true)
    }
    b.box(x, stageTop / 2, stageFront - 2.49, 2 * CELL, stageTop, 0.39, wall)
    for (let index = 0; index < 4; index++) {
      const z = center(doors[index]),
        xx = center(11 + 6 * sign)
      b.box(xx, h * 0.5 + 1.24, z, 2.61, h - 2.48, 2.63, 0x402725)
      for (const s of [-1, 1]) {
        b.box(xx, 1.23, z + s * 1.18, 2.65, 2.46, 0.21, 0x321b14)
        b.box(xx, 1.22, z + s * 1.05, 2.41, 2.37, 0.076, ruby)
        b.box(xx, 0.94, z + s * 1.02, 1.31, 0.08, 0.089, brass)
        b.box(xx + 1.324 * s, 2.43, z, 0.096, 0.087, 2.68, gilt)
        for (const v of [-1, 1]) b.box(xx + 1.319 * s, 1.24, z + v * 1.246, 0.089, 2.48, 0.075, brass)
        const n = index * 2 + (sign === 1 ? 2 : 1)
        const tx = xx + s * 1.381
        b.box(tx, 2.83, z, 0.09, 0.47, 0.99, iron)
        label(
          String(n).padStart(2, '0') + '   門',
          tx + s * 0.05,
          2.83,
          z,
          0.924,
          0.392,
          Math.PI * 0.5 * s,
          0xead399,
          0x532415,
          scene,
        )
        b.box(tx, 2.59, z, 0.12, 0.036, 0.97, 0xffdb98, 0, 0, 0, true)
        glows.push([tx + s * 0.12, 2.58, z, 0xff9345, 1.2, 0.19])
      }
    }
    // 门侧的窄挑台、装饰腰线与面向舞台的补光灯。
    for (let k = 0; k < 4; k++) {
      const z = center(k * 4 + 7)
      const xx = origin + sign * (CELL * 5.5 - 0.44)
      b.box(xx, h - 1.57, z, 0.96, 0.3, 7.86, 0x3c1e16)
      b.box(xx - sign * 0.42, h - 1.32, z, 0.18, 0.41, 7.8, ruby)
      b.box(xx - sign * 0.49, h - 1.12, z, 0.1, 0.056, 7.8, gilt)
      for (let i = -6; i <= 6; i++) b.box(xx - sign * 0.53, h - 1.34, z + i * 0.61, 0.084, 0.433, 0.031, brass)
    }
  }
  for (let i = -3; i <= 3; i++) {
    const xx = origin + i * 3.4
    b.box(xx, h - 0.32, center(5), 0.07, 0.64, 0.07, iron)
    b.cyl(xx, h - 0.65, center(5), 0.45, 0.59, 0.45, 0x151515, 0, 0.08 * i, -0.39)
    b.cyl(xx, h - 0.906, center(5) + 0.111, 0.401, 0.027, 0.401, 0xffdfa4, 0, 0.08 * i, -0.39, true)
    glows.push([xx, h - 0.986, center(5) + 0.139, 0xffcb7b, 1.73, 0.19])
  }
  for (const z of [5.4, 9.04, 13.02, 17.02, 21.12]) {
    b.box(origin, h - 0.23, CELL * z, 28.6, 0.42, 0.26, 0x251e1c)
    b.box(origin, h - 0.46, CELL * z, 28.6, 0.079, 0.33, brass)
  }
  b.box(origin, h - 0.51, 3 * CELL + 0.25, 28.62, 0.979, 0.42, ruby)
  b.box(origin, h - 1.03, 3 * CELL + 0.42, 28.62, 0.078, 0.072, gilt)
  label('整　点　报　时', origin, h - 0.58, 3 * CELL + 0.475, 4.1, 0.71, 0, 0xe8c895, null, scene)
}
// 活板门只从台上打开。末站送电时它微微拱起，铰链始终固定在右边框。
function trapdoor(root, world) {
  const group = new T.Group(),
    lid = new T.Group()
  root.add(group)
  const hx = origin + 2.86,
    hz = center(4)
  group.position.set(hx, stageTop + 0.013, hz)
  group.add(lid)
  lid.position.set(0.677, 0.046, 0)
  const weathered = new T.MeshStandardMaterial({
    color: 0x91563d,
    roughness: 0.76,
    map: world.tex.wood_table_001,
  })
  const bronze = new T.MeshStandardMaterial({ color: 0xb48b50, roughness: 0.4, metalness: 0.65 })
  const black = new T.MeshStandardMaterial({ color: 0x302821, roughness: 0.63, metalness: 0.42 })
  const interior = new T.MeshBasicMaterial({ color: 0x040301 })
  const marked = new T.MeshBasicMaterial({ color: 0x122b24 })
  const cube = new T.BoxGeometry()
  function piece(parent, x, y, z, w, h, d, m) {
    const panel = new T.Mesh(cube, m)
    panel.position.set(x, y, z)
    panel.scale.set(w, h, d)
    parent.add(panel)
    return panel
  }
  piece(group, 0, 0, 0, 1.553, 0.021, 1.656, black)
  piece(group, 0, 0.014, 0, 1.441, 0.011, 1.553, interior)
  for (const sx of [-1, 1]) {
    piece(group, sx * 0.717, 0.022, 0, 0.048, 0.029, 1.61, bronze)
    piece(group, 0, 0.022, sx * 0.784, 1.503, 0.029, 0.047, bronze)
    piece(group, 0, 0.039, sx * 0.804, 1.241, 0.007, 0.017, marked)
    piece(group, sx * 0.751, 0.032, 0, 0.019, 0.011, 1.346, marked)
  }
  piece(lid, -0.68, 0, 0, 1.373, 0.043, 1.477, black)
  for (let n = 0; n < 6; n++) {
    piece(lid, -0.68, 0.026, -0.61 + n * 0.244, 1.331, 0.037, 0.238, weathered)
  }
  const fastener = new T.SphereGeometry(0.016, 8, 5)
  for (const side of [-1, 1]) {
    piece(lid, -0.674, 0.054, side * 0.477, 1.348, 0.021, 0.076, black)
    piece(lid, -0.126, 0.071, side * 0.477, 0.33, 0.021, 0.047, bronze)
    piece(group, 0.683, 0.115, side * 0.477, 0.096, 0.085, 0.165, bronze)
    for (let n = 0; n < 5; n++) {
      const screw = new T.Mesh(fastener, bronze)
      screw.position.set(-1.256 + n * 0.295, 0.063, 0.477 * side)
      lid.add(screw)
    }
  }
  piece(lid, -1.143, 0.063, 0, 0.17, 0.051, 0.173, bronze)
  const ring = new T.Mesh(new T.TorusGeometry(0.122, 0.021, 8, 32), bronze)
  ring.position.set(-1.156, 0.17, 0)
  ring.rotation.y = 0.65
  lid.add(ring)
  const glass = new T.Mesh(new T.SphereGeometry(0.051, 13, 8), marked)
  glass.position.set(-0.729, 0.088, 0.685)
  group.add(glass)
  let stable = 0
  return (open, t) => {
    if (open && !stable) stable = t
    if (!open) stable = 0
    const r = open ? Math.max(0, Math.min(1, (t - stable) * 1.64)) : 0
    lid.rotation.z = -1.284 * (r * r * (3 - 2 * r))
    if (open) marked.color.setRGB(0.153, 0.776 + 0.092 * Math.sin(t * 4.39), 0.414)
    else marked.color.setHex(0x122b24)
  }
}
function curtain(root, w) {
  const geo = new T.PlaneGeometry(12.92, 4.845, 248, 15)
  const pos = geo.attributes.position
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k),
      y = pos.getY(k)
    const u = x * 14 + 0.15 * Math.cos(0.84 * y + 1.2 * x) + 0.28 * Math.sin(x * 2.1)
    pos.setZ(k, 0.129 * Math.cos(u) + 0.043 * Math.sin(u * 2) + 0.028 * Math.sin(3.83 * x + y * 0.38))
    pos.setY(k, y + 0.046 * Math.sin(u * 0.52) + 0.014 * Math.sin(u * 1.3))
  }
  geo.computeVertexNormals()
  const fabric = new T.MeshStandardMaterial({
    color: 0x991e19,
    fog: false,
    emissive: 0x300806,
    roughness: 0.87,
    normalMap: w.tex['denim_fabric_05-n'],
    normalScale: new T.Vector2(0.54, 0.41),
    side: T.DoubleSide,
  })
  for (const s of [-1, 1]) {
    const panel = new T.Mesh(geo, fabric)
    panel.position.set(origin + s * 7.68, 3.177, CELL * 3 + 0.28)
    root.add(panel)
  }
}
const cellSlot = (k) => (k % 5 === 4 ? 2 : Math.floor((k % 5) / 2))
export const rowCenters = Array.from(
  { length: 20 },
  (_, k) => center(6 + 4 * Math.floor(k / 5) + cellSlot(k)) + (k % 5 === 4 ? 0 : (k % 5) % 2 ? 0.65 : -0.65),
)

// 座椅与观众用实例化绘制。随座位保存身高、肤色、坐姿。散场后椅子仍是实物。
export function theatre(world) {
  const root = new T.Group(),
    audience = new T.Group(),
    stage = new T.Group()
  root.add(audience, stage)
  world.scene.add(root)
  const seats = []
  for (const [r, z] of rowCenters.entries()) {
    for (const side of [-1, 1])
      for (let k = 0; k < 12; k++) {
        const x = origin + side * (1.76 + k * 0.867)
        const seed = random(k + (side > 0 ? 15 : 0), r, 374)
        seats.push({ x, z, seed, r, k, side, tilt: random(r, k, side) * 0.12 - 0.06 })
      }
  }
  const tmp = new T.Object3D(),
    tint = new T.Color()
  const standard = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.81 })
  const metal = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.35 })
  const unlit = new T.MeshBasicMaterial({ color: 0xffffff })
  const velvet = new T.MeshStandardMaterial({
    map: world.tex.leather_white,
    normalMap: world.tex['denim_fabric_05-n'],
    normalScale: new T.Vector2(0.41, 0.41),
    roughness: 0.85,
    roughnessMap: world.tex['denim_fabric_05-arm'],
  })
  const varnish = new T.MeshStandardMaterial({
    map: world.tex.wood_table_001,
    roughness: 0.39,
    normalMap: world.tex['wood_table_001-n'],
    normalScale: new T.Vector2(0.29, 0.29),
  })
  const leather = new T.MeshStandardMaterial({
    map: world.tex.brown_leather,
    roughness: 0.57,
    normalMap: world.tex['brown_leather-n'],
    normalScale: new T.Vector2(0.26, 0.26),
  })
  const box = new T.BoxGeometry()
  const pad = new RoundedBoxGeometry(1, 1, 1, 1, 0.113)
  const post = new T.CylinderGeometry(0.52, 0.4, 1, 9)
  const ball = new T.SphereGeometry(0.5, 8, 5)
  function part(parent, geo, mat, place) {
    const obj = new T.InstancedMesh(geo, mat, seats.length)
    let count = 0
    const set = (x, y, z, xs, ys, zs, col, rx = 0, ry = 0, rz = 0) => {
      tmp.position.set(x, y, z)
      tmp.scale.set(xs, ys, zs)
      tmp.rotation.set(rx, ry, rz, 'YXZ')
      tmp.updateMatrix()
      obj.setMatrixAt(count, tmp.matrix)
      obj.setColorAt(count, tint.setHex(col))
      count++
    }
    for (const s of seats) place(s, set)
    obj.count = count
    obj.computeBoundingSphere()
    parent.add(obj)
    return obj
  }
  part(root, pad, velvet, ({ x, z, seed }, set) =>
    set(x, 0.463, z, 0.74, 0.138, 0.65, seed > 0.26 ? 0x872327 : 0xa23829),
  )
  part(root, pad, velvet, ({ x, z, seed }, set) =>
    set(x, 0.826, z + 0.302, 0.752, 0.863, 0.163, seed > 0.45 ? 0x782021 : 0x95312f, 0.124),
  )
  part(root, box, metal, ({ x, z }, set) => set(x, 0.28, z + 0.086, 0.085, 0.559, 0.284, 0x201b1c))
  part(root, box, metal, ({ x, z, side }, set) =>
    set(x + side * 0.402, 0.348, z + 0.045, 0.066, 0.669, 0.217, 0x171619),
  )
  part(root, pad, varnish, ({ x, z, side }, set) =>
    set(x + side * 0.402, 0.707, z, 0.108, 0.082, 0.67, 0xc08d64),
  )
  part(root, pad, leather, ({ x, z, seed }, set) =>
    set(x, 0.824, z + 0.367, 0.694, 0.791, 0.081, seed < 0.18 ? 0xc98971 : 0xb7785e, 0.124),
  )
  part(root, box, metal, ({ x, z }, set) => set(x, 1.096, z + 0.447, 0.143, 0.067, 0.016, 0xb48b5a, 0.124))
  part(root, box, metal, ({ x, z }, set) => set(x, 0.032, z + 0.085, 0.216, 0.064, 0.412, 0x352e28))
  for (const sign of [-1, 1]) {
    part(root, post, metal, ({ x, z }, set) =>
      set(x + sign * 0.317, 0.83, z + 0.416, 0.026, 0.012, 0.026, 0x836949, Math.PI / 2),
    )
    part(root, post, metal, ({ x, z }, set) =>
      set(x + sign * 0.075, 0.055, z + 0.21, 0.041, 0.035, 0.041, 0x7a6853),
    )
  }
  // 每排座次独立编号，共用一张铜牌印刷图和一次绘制。
  const ink = document.createElement('canvas')
  ink.width = 2048
  ink.height = 64 * Math.ceil(seats.length / 16)
  const ctx = ink.getContext('2d')
  ctx.fillStyle = '#a77945'
  ctx.fillRect(0, 0, ink.width, ink.height)
  ctx.font = 'bold 38px serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const pos = [],
    uv = [],
    indices = []
  for (const [i, { x, z, k, side, r }] of seats.entries()) {
    const col = i % 16,
      row = Math.floor(i / 16)
    const num = side < 0 ? 12 - k : 13 + k
    ctx.fillStyle = '#352318'
    ctx.fillText(r + 1 + ' 排 ' + num, col * 128 + 64, row * 64 + 33, 114)
    const start = i * 4
    for (const v of [0, 1])
      for (const u of [0, 1]) {
        pos.push(x + (u - 0.5) * 0.133, 1.096 + (v - 0.5) * 0.059, z + 0.457 + (v - 0.5) * 0.0075)
        uv.push((col + 0.024 + u * 0.952) / 16, 1 - ((row + 0.045 + (1 - v) * 0.91) * 64) / ink.height)
      }
    indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2)
  }
  const serial = new T.BufferGeometry()
  serial.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  serial.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  serial.setIndex(indices)
  serial.computeVertexNormals()
  const atlas = new T.CanvasTexture(ink)
  atlas.colorSpace = T.SRGBColorSpace
  atlas.anisotropy = 8
  root.add(new T.Mesh(serial, new T.MeshStandardMaterial({ map: atlas, metalness: 0.21, roughness: 0.42 })))
  part(root, box, unlit, ({ x, z, k }, set) => {
    if (k === 0 || k === 11) set(x, 0.229, z - 0.089, 0.071, 0.036, 0.61, 0xefa03a)
  })
  const outfits = [0x282624, 0x171819, 0x2f302a, 0x342127, 0x202428, 0x212327, 0x382722]
  const complexion = [0x735645, 0x8a6452, 0xb48c72, 0x976c51]
  const choose = (v, n) => v[Math.floor(n * v.length) % v.length]
  const patron = (s, place) => {
    if (!(s.k === 3 && s.side < 0 && s.r === 0)) place()
  }
  patrons(world, audience, part, patron, choose, outfits, complexion, origin)
  for (const side of [-1, 1]) {
    part(audience, ball, standard, (s, set) =>
      patron(s, () =>
        set(
          s.x + side * 0.116,
          0.567,
          s.z - 0.237,
          0.18,
          0.163,
          0.474,
          choose(outfits, s.seed),
          0,
          side * 0.08,
        ),
      ),
    )
    part(audience, post, standard, (s, set) =>
      patron(s, () =>
        set(s.x + side * 0.135, 0.314, s.z - 0.398, 0.126, 0.542, 0.145, choose(outfits, s.seed), -0.25),
      ),
    )
    part(audience, ball, standard, (s, set) =>
      patron(s, () => set(s.x + side * 0.138, 0.079, s.z - 0.476, 0.152, 0.135, 0.284, 0x181718)),
    )
    part(audience, post, standard, (s, set) =>
      patron(s, () =>
        set(s.x + side * 0.258, 0.892, s.z - 0.086, 0.144, 0.376, 0.156, choose(outfits, s.seed), 0.417),
      ),
    )
  }
  const hands = []
  for (const side of [-1, 1]) {
    const fore = new T.InstancedMesh(post, standard, seats.length)
    const hand = new T.InstancedMesh(palm(side), standard, seats.length)
    for (const [i, s] of seats.entries()) {
      fore.setColorAt(i, tint.setHex(choose(outfits, s.seed)))
      hand.setColorAt(i, tint.setHex(choose(complexion, s.seed)))
    }
    audience.add(fore, hand)
    hands.push({ side, fore, hand })
  }
  const delta = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  function clap(t) {
    const amount = applause(t)
    for (const { side, fore, hand } of hands) {
      for (let i = 0; i < seats.length; i++) {
        const s = seats[i],
          x = s.x,
          z = s.z
        const open = Math.abs(Math.sin(t * (7.61 + 0.86 * s.seed) + s.seed * 7))
        const a = 0.247 * side,
          b = side * (0.175 + amount * (-0.151 + open * 0.121))
        const top = 0.749 + amount * (0.252 + s.tilt)
        const scale = s.k === 3 && s.side < 0 && s.r === 0 ? 0 : 1
        delta.set(b - a, top - 0.733, -0.237)
        tmp.position.set(x + (a + b) / 2, (top + 0.733) / 2, z - 0.294)
        tmp.scale.set(scale * 0.105, scale * delta.length() * 1.09, scale * 0.116)
        tmp.quaternion.setFromUnitVectors(up, delta.normalize())
        tmp.updateMatrix()
        fore.setMatrixAt(i, tmp.matrix)
        tmp.position.set(x + b, top, z - 0.435)
        tmp.rotation.set(0.356, 0.023, -side * 0.14)
        tmp.scale.set(scale, scale, scale)
        tmp.updateMatrix()
        hand.setMatrixAt(i, tmp.matrix)
      }
      fore.instanceMatrix.needsUpdate = hand.instanceMatrix.needsUpdate = true
    }
  }
  curtain(root, world)
  const perform = ensemble(stage, world, origin, stageTop),
    hatch = trapdoor(root, world)
  clap(0)
  matchOutput(root)
  receiveRoomLight(root, world.u)
  let last = -1,
    wasClapping = false
  return (p, state, t) => {
    root.visible = p.x < 22 * CELL + 25 && p.z < 28 * CELL
    if (!root.visible) return
    audience.visible = !state.open && (state.stage ?? -1) < world.map.zones.length
    stage.visible = audience.visible
    hatch(state.open, t)
    if (!audience.visible) return
    perform(p, t)
    const now = applause(t) > 0.001
    if ((now || wasClapping) && t - last > 1 / 21) {
      clap(t)
      last = t
    }
    wasClapping = now
  }
}
