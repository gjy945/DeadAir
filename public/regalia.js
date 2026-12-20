// 怪物的工装随骨架运动，分段手指绕指节屈曲，肩布下缘随躯干摆动。
import * as T from './vendor/three.module.min.js'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'
import { mergeVertices } from './vendor/BufferGeometryUtils.js'
import { random } from './surfaces.js'

const pi = Math.PI,
  clamp = (v) => Math.max(0, Math.min(1, v))
function textile(tex, name, color, roughness = 0.8, metalness = 0) {
  return new T.MeshStandardMaterial({
    color,
    map: tex[name],
    normalMap: tex[name + '-n'],
    normalScale: new T.Vector2(0.48, 0.48),
    roughnessMap: tex[name + '-arm'],
    roughness,
    metalness,
  })
}
function fit(parent, geo, mat, x, y, z) {
  const part = new T.Mesh(geo, mat)
  part.position.set(x, y, z)
  parent.add(part)
  return part
}
function band(parent, mat, x, y, z, r, height, turn = 0) {
  const q = fit(parent, new T.CylinderGeometry(r, r * 0.967, height, 24, 1, true), mat, x, y, z)
  q.rotation.z = turn
  return q
}
function plate(parent, mat, x, y, z, sx, sy, sz, r = 0.006) {
  const g = new RoundedBoxGeometry(sx, sy, sz, 2, r)
  const pr = fit(parent, mergeVertices(g), mat, x, y, z)
  g.dispose()
  return pr
}
function needle(parent, points, d, mat) {
  const geo = new T.TubeGeometry(new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v))), 14, d, 6)
  return fit(parent, geo, mat, 0, 0, 0)
}

// 胸前的接线盒沿胸骨弧度后仰。三个接线孔和口部的软线共用同一批端点。
function exchange(body, tex, brass, leather, wireSpecs, variant) {
  const cover = textile(tex, 'leather_white', 0x302721, 0.49)
  const insulation = textile(tex, 'brown_leather', 0x50362c, 0.55)
  const plateMetal = textile(tex, 'rust_coarse_01', 0xc3a576, 0.75, 0.45)
  const panel = new T.Group()
  body.add(panel)
  panel.position.set(0.004, 1.407, 0.201)
  panel.rotation.set(0.152, 0.044 * (variant - 1), -0.057)
  plate(panel, insulation, 0, 0, 0, 0.31, 0.238, 0.081, 0.023)
  plate(panel, plateMetal, 0, 0.002, 0.039, 0.282, 0.211, 0.024, 0.013)
  plate(panel, cover, 0, 0.002, 0.05, 0.268, 0.195, 0.015, 0.007)
  for (const side of [-1, 1]) {
    needle(
      body,
      [
        [side * 0.11, 1.778, 0.178],
        [side * 0.19, 1.688, 0.209],
        [side * 0.16, 1.552, 0.237],
        [side * 0.126, 1.488, 0.222],
      ],
      0.021,
      leather,
    )
    for (const a of [-1, 1]) fit(panel, new T.SphereGeometry(0.0063, 10, 5), brass, side * 0.119, a * 0.086, 0.06)
    const face = fit(panel, new T.TorusGeometry(0.019, 0.004, 8, 15), brass, side * 0.148, 0.073, 0.007)
    face.rotation.x = 0.61
  }
  panel.updateMatrix()
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 5; k++) {
      const col = k - 2,
        x = 0.0455 * col,
        y = 0.061 - 0.059 * row
      const occupied = row === 0 && Math.abs(col) <= 1
      const size = occupied ? 0.0162 : 0.0126
      fit(panel, new T.TorusGeometry(size, 0.0048, 6, 15), brass, x, y, 0.061)
      const plug = fit(
        panel,
        new T.CylinderGeometry(size * 0.808, size * 0.825, occupied ? 0.033 : 0.003, 12),
        occupied ? plateMetal : insulation,
        x,
        y,
        occupied ? 0.077 : 0.059,
      )
      plug.rotation.x = pi * 0.5
      if (occupied) {
        const port = new T.Vector3(x, y, 0.093).applyMatrix4(panel.matrix)
        wireSpecs[col + 1][4] = port.toArray()
      }
    }
  for (const side of [-1, 1]) {
    const x = side * 0.109
    needle(
      panel,
      [
        [x, -0.095, 0.032],
        [x * 1.03, -0.229, 0.111],
        [x * 0.3, -0.372, 0.046],
        [x * -0.8, -0.236, 0.12],
        [x * -0.77, -0.051, 0.059],
      ],
      0.0057,
      insulation,
    )
  }
}
// 三片裁布由高领叠到锁骨下方，前、后片有不同的垂坠和破损纹理。
function shroud(body, tex, variant) {
  const g = new T.BufferGeometry(),
    points = [],
    indices = [],
    colors = [],
    tcs = [],
    loose = []
  const cols = 112,
    rows = 22
  for (let layer = 0; layer < 3; layer++) {
    const offset = points.length / 3
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const u = i / cols,
          v = j / rows,
          theta = 2 * pi * (u - 0.5),
          a = Math.sin(theta),
          b = Math.cos(theta)
        const w = 1 - Math.pow(1 - v, 1.64)
        const grain = random(i % cols, j * 7 + layer, 74 + variant)
        const shred = 0.048 * random(i % cols, 23 + layer * 19, 4 + variant) * v ** 10
        const flute =
          0.019 * Math.sin(theta * 16 + v * 4) +
          0.008 * Math.cos(theta * 26 - v * 2) +
          0.005 * Math.sin(theta * 38 - v * 3)
        const gather =
          0.006 * Math.sin(32 * v + a * 2.5) + 0.007 * Math.cos(19 * v + b * 3) + 0.014 * Math.cos(a * 6 + v * 0.34)
        const radius = 0.185 + (0.255 - 0.026 * layer) * w + flute * w + gather
        const front = 0.167 + (0.159 - 0.013 * layer) * w + flute * w + gather
        const y =
          1.818 +
          0.025 * layer -
          (0.292 + 0.079 * layer) * v -
          0.17 * Math.pow(Math.max(0, b), 4) * w +
          0.037 * a * w +
          0.017 * Math.cos(theta * 7 + v) * w +
          shred
        const z = 0.038 + b * front + 0.004 * Math.sin(theta * 18 + v * 1.17)
        points.push(radius * a, y, z)
        loose.push(w * w)
        tcs.push(2.7 * u + 0.012 * Math.sin(v * 4.73), 0.87 * v + layer * 0.163)
        const shade =
          (0.52 + 0.26 * v + flute * 4.2 + 0.265 * grain) * (j === rows - 1 ? 0.62 : 1) * (1 - layer * 0.158)
        const run = theta - 0.226 + Math.sin(15 * v) * 0.018
        const streak =
          Math.exp(-run * run * 214) * clamp(0.7 + 0.28 * Math.sin(theta * 82) + 0.26 * grain) * clamp((v - 0.31) * 5)
        const stain = clamp(
          clamp(
            (Math.sin(theta * 14 + layer) +
              Math.cos(theta * 9 + v * 4 + variant) +
              Math.sin(theta * 44 - v * 3) * 0.47 -
              0.887) *
              1.53,
          ) *
            v *
            v +
            streak,
        )
        const stripe = j === rows - 2 && layer !== 2
        colors.push(
          shade * (stripe ? 0.67 : 1 - 0.471 * stain),
          shade * (stripe ? 0.463 : 0.98 - 0.84 * stain),
          shade * (stripe ? 0.39 : 0.936 - 0.85 * stain),
        )
        if (j < rows && i < cols) {
          const n = offset + j * (cols + 1) + i
          indices.push(n, n + cols + 1, n + 1, n + 1, n + cols + 1, n + cols + 2)
        }
      }
  }
  const pos = new T.Float32BufferAttribute(points, 3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position', pos)
  g.setAttribute('uv', new T.Float32BufferAttribute(tcs, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const mat = textile(tex, 'leather_white', 0xb9b39f, 0.89)
  mat.normalMap = tex['denim_fabric_05-n']
  mat.normalScale.set(0.91, 0.87)
  mat.vertexColors = true
  mat.side = T.DoubleSide
  fit(body, g, mat, 0, 0, 0)
  let fall = 0
  return (t, dt, pace, lean, turn) => {
    const x = Math.sin(pace - 0.33) * 0.012 - 0.009 * turn
    fall += (x - fall) * (1 - Math.exp(-Math.min(0.09, dt) * 7.7))
    const breath = 0.007 * Math.sin(t * 2.4) + lean * 0.044
    for (let k = 0; k < loose.length; k++) {
      const n = k * 3,
        b = loose[k]
      pos.array[n] = points[n] + b * fall
      pos.array[n + 2] = points[n + 2] + b * breath
    }
    pos.needsUpdate = true
  }
}
function lampPack(body, tex, brass, leather) {
  const oxidized = textile(tex, 'rusty_metal_04', 0x8c947c, 0.67, 0.4)
  const strap = textile(tex, 'denim_fabric_05', 0xa9916c)
  plate(body, oxidized, 0, 1.397, -0.213, 0.52, 0.576, 0.171, 0.038)
  for (const s of [-1, 1]) {
    plate(body, leather, s * 0.165, 1.539, 0.196, 0.08, 0.489, 0.043, 0.009).rotation.z = -0.215 * s
    plate(body, brass, s * 0.163, 1.51, 0.231, 0.103, 0.102, 0.017)
    plate(body, strap, s * 0.163, 1.51, 0.241, 0.061, 0.068, 0.014)
    const tank = fit(body, new T.CylinderGeometry(0.066, 0.066, 0.498, 16), oxidized, s * 0.303, 1.44, -0.206)
    for (const t of [-1, 1]) {
      fit(tank, new T.SphereGeometry(0.066, 18, 9), oxidized, 0, 0.249 * t, 0)
      band(tank, brass, 0, 0.172 * t, 0, 0.071, 0.054)
    }
    needle(
      body,
      [
        [s * 0.303, 1.715, -0.199],
        [s * 0.313, 1.849, -0.103],
        [s * 0.283, 1.792, 0.107],
        [s * 0.193, 1.677, 0.197],
      ],
      0.021,
      leather,
    )
  }
  const gauge = fit(body, new T.CylinderGeometry(0.078, 0.076, 0.057, 26), brass, 0.095, 1.332, 0.217)
  gauge.rotation.x = pi / 2
  gauge.rotation.y = -0.267
  fit(gauge, new T.CircleGeometry(0.064, 30), textile(tex, 'leather_white', 0xc1b79f), 0, 0.03, 0).rotation.x = -pi / 2
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.324
    plate(
      gauge,
      leather,
      0.052 * Math.sin(a),
      0.032,
      -0.052 * Math.cos(a),
      0.0031,
      0.002,
      i % 3 ? 0.008 : 0.015,
      0.00045,
    ).rotation.y = -a
  }
  plate(gauge, leather, 0.016, 0.034, -0.016, 0.003, 0.004, 0.07, 0.001).rotation.y = -0.76
}
export function uniform({ body, tex, kind, brass, wireSpecs, variant }) {
  const leather = textile(tex, 'brown_leather', 0x8a6443, 0.74)
  if (kind === 'watch') return shroud(body, tex, variant)
  if (kind === 'ear') exchange(body, tex, brass, leather, wireSpecs, variant)
  if (kind === 'light') lampPack(body, tex, brass, leather)
}
export function glove(tex, kind) {
  const pale = kind === 'watch',
    brute = kind === 'rush'
  const skin = textile(
    tex,
    pale ? 'leather_white' : 'brown_leather',
    pale ? 0x807966 : brute ? 0x955640 : 0x886849,
    brute ? 0.534 : 0.74,
  )
  const hoof = textile(tex, 'leather_white', brute ? 0xc8a474 : pale ? 0x685c4a : 0x8a795c, 0.46)
  const bone = textile(tex, 'leather_white', pale ? 0x887b6a : 0x795845, 0.63)
  const creases = textile(tex, 'brown_leather', 0x563421, 0.7)
  const cuff = textile(tex, brute ? 'denim_fabric_05' : 'leather_white', pale ? 0xbdbc9d : brute ? 0x947968 : 0x5e5040)
  function segment(joint, len, r, w, tip) {
    const geo = new T.CylinderGeometry(r, w, len, 11, 7)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getY(i) / len + 0.5
      const k = 0.88 + 0.13 * Math.cos(2 * pi * a)
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i), pos.getZ(i) * k * 0.97 + Math.sin(pi * a) * 0.002)
    }
    geo.computeVertexNormals()
    fit(joint, geo, skin, 0, -len / 2, 0)
    fit(joint, new T.SphereGeometry(r * 1.12, 11, 6), bone, 0, 0, 0).scale.set(1.07, 1.16, 1.05)
    if (!tip) {
      band(joint, creases, 0, -len * 0.15, 0, r * 1.05, 0.0021, 0.029)
    } else {
      const nail = fit(joint, new T.ConeGeometry(w * 0.896, brute ? 0.073 : 0.051, 9), hoof, 0, -len - 0.01, -0.0031)
      nail.rotation.x = Math.PI + 0.237
      nail.scale.z = 0.577
    }
  }
  return {
    forearm(fore, s) {
      const count = brute ? 7 : pale ? 3 : 2
      for (let i = 0; i < count; i++) {
        const y = -0.514 + i * 0.042
        const rad = 0.036 + Math.max(0, y + 0.47) * 0.077
        const wrap = band(fore, cuff, 0.009 * s, y, 0, rad + 0.004, 0.053, (i % 2 ? -0.19 : 0.18) * s)
        wrap.rotation.x = 0.19 * Math.sin(i + s)
        band(fore, creases, 0.009 * s, y - 0.021, 0, rad + 0.0047, 0.003, (i % 2 ? -0.19 : 0.18) * s).rotation.x =
          wrap.rotation.x
      }
      if (pale) plate(fore, hoof, 0.011 * s, -0.49, 0.041, 0.049, 0.075, 0.003, 0.001)
    },
    finger(hand, k, s, bone) {
      const thumb = k === 0
      const xx = (k - 2) * s * 0.025
      const root = bone(hand, xx, thumb ? -0.067 : -0.125, 0.038)
      const long = [0.17, 0.224, 0.259, 0.227, 0.187][k] * (brute ? 1.14 : 1)
      const r = thumb ? 0.017 : 0.014 - (k === 4 ? 0.001 : 0)
      const mid = bone(root, 0, -long * 0.425, 0),
        end = bone(mid, 0, -long * 0.327, 0)
      segment(root, long * 0.425, r, r * 0.897, false)
      segment(mid, long * 0.327, r * 0.921, r * 0.745, false)
      segment(end, long * 0.248, r * 0.746, r * 0.61, true)
      root.curl = { mid, end }
      root.rotation.y = thumb ? -0.67 * s : 0
      return root
    },
  }
}
