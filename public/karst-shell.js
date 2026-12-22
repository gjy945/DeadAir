import * as T from './vendor/three.module.min.js'
import { axis, origin, end, width, floor, roof, island, shaft, squeeze, tar, dry } from './karst.js'
const { sin, cos, abs, min, max, PI } = Math
// Render and navigation share one surveyed section. Texture coordinates follow
// the gallery rather than stretching a single photograph between survey points.
function strip(group, mat, start, stop, cols, profile, step = 0.48) {
  const rows = Math.ceil((stop - start) / step),
    pos = [],
    uv = [],
    tint = [],
    faces = []
  for (let j = 0; j <= rows; j++) {
    const d = start + ((stop - start) * j) / rows
    for (let i = 0; i <= cols; i++) {
      const f = i / cols,
        k = j * (cols + 1) + i
      const [x, y, u, v, ao] = profile(d, f)
      pos.push(axis(d) + x, y, origin - d)
      uv.push(u, v)
      tint.push(ao, ao * 0.983, ao * 0.955)
      if (j && i) faces.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1)
    }
  }
  const g = new T.BufferGeometry()
  for (const [name, a, sz] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['color', tint, 3],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(a, sz))
  g.setIndex(faces)
  g.computeVertexNormals()
  const o = new T.Mesh(g, mat)
  o.castShadow = o.receiveShadow = true
  group.add(o)
  return o
}
function run(d, f) {
  const r = width(d),
    a = 2 * f - 1,
    x = r * a
  const v = 0.022 * sin(x * 4.5 + d * 2.9) + 0.017 * sin(d * 6 - x) + 0.025 * cos(d - x * 2)
  const lip = Math.pow(abs(a), 6) * (0.38 + 0.21 * sin(d * 1.7))
  return [
    x,
    floor(d) + lip + v - 0.012,
    x / 5.2 + 0.071 * sin(d * 0.83),
    d / 5.2 + 0.065 * cos(x * 0.64),
    0.68 - 0.48 * abs(a) ** 4 + 0.15 * sin(x * 0.83 + d * 0.58) + 0.15 * cos(d * 0.91 - x * 0.67),
  ]
}
function arch(d, f) {
  const h = roof(d) - floor(d),
    r = width(d)
  const a = PI * f,
    cy = sin(a),
    cx = cos(a)
  const vein =
    0.43 * sin(d * 0.56 + cy * 13) +
    0.24 * cos(d * 1.8 - 7 * a) +
    0.13 * sin(14 * a + 2.1 * d) +
    0.074 * sin(d * 4.1 + 19 * a)
  const ridge = (0.53 + vein) * (1 - 0.89 * squeeze(d))
  const x = (r + ridge) * Math.sign(cx) * abs(cx) ** 0.71
  const y = floor(d) - 0.25 + cy * (h + 0.25 + ridge)
  return [
    x,
    y,
    ((f - 0.5) * 32 + 0.24 * sin(d * 0.73)) * 0.18,
    d / 5.2,
    0.63 + 0.32 * vein - 0.26 * (1 - cy) ** 3 + 0.09 * sin(d * 0.17),
  ]
}
export function shell(v) {
  const ground = v.surface('mud'),
    rock = v.surface('rock'),
    moss = v.surface('moss'),
    peat = v.surface('mud')
  for (const m of [rock, ground, moss, peat]) {
    m.vertexColors = true
    m.normalScale.setScalar(1.26)
    m.roughness = 0.78
  }
  ground.roughness = 0.96
  ground.normalScale.setScalar(0.79)
  v.ground = ground
  v.peat = peat
  peat.roughness = 0.32
  peat.color.setHex(0x2b1e17)
  moss.roughness = 0.68
  const cliff = rock.clone()
  cliff.side = T.DoubleSide
  const face = strip(
    v.root,
    cliff,
    shaft,
    shaft + 1,
    52,
    (d, f) => {
      const x = (f - 0.5) * width(shaft) * 2
      const y = (d - shaft) * 64
      return [x + axis(shaft) - axis(d), floor(shaft) + y, x / 4, y / 4, 0.63 + 0.12 * cos(x * 3 + y)]
    },
    0.012,
  ).geometry
  // The abseil crosses the drop in front of the rear cliff.

  for (let i = 0; i < face.attributes.position.count; i++) {
    const p = face.attributes.position
    const x = p.getX(i),
      y = p.getY(i)
    p.setZ(i, origin - shaft + 0.18 * sin(y * 0.73 + x * 0.51) + 0.11 * sin(y * 2.74 + x))
  }
  face.computeVertexNormals()
  const ends = [
    -9,
    0,
    384,
    534,
    shaft - 0.001,
    shaft,
    1100,
    1460,
    1670,
    1740,
    2510,
    2990,
    3210,
    3620,
    end + 9,
  ]
  for (let n = 1; n < ends.length; n++) {
    const a = ends[n - 1],
      b = ends[n]
    if (a === shaft - 0.001) continue
    for (let start = a; start < b; start += 42) {
      const stop = Math.min(b, start + 42)
      strip(v.root, ground, start, stop, 52, run)
      strip(v.root, a >= 3620 ? moss : rock, start, stop, 72, arch)
      if (a === 1460)
        for (const side of [-1, 1])
          strip(v.root, peat, start, stop, 13, (d, u) => {
            const f = side === 1 ? u : 1 - u
            const inner = dry(d) + side * (1.72 + 0.11 * sin(d * 4.7))
            const x = inner + (side * width(d) - inner) * f
            return [x, floor(d) + 0.126 * tar(d) + 0.015 * sin(3 * d + x), x * 0.46, d * 0.46, 0.68]
          })
    }
  }
  const pillar = rock.clone()
  pillar.side = T.DoubleSide
  strip(v.root, pillar, 541, 680, 96, (d, u) => {
    const a = 2 * PI * u
    const r = island(d)
    const rel = 0.58 * sin(a)
    const relief = 0.42 * sin(d * 0.94 + rel * 11) + 0.26 * sin(d * 2.1 + rel * 37) + 0.16 * cos(51 * a)
    return [
      cos(a) * r + relief,
      floor(d) + (roof(d) - floor(d)) * (0.5 + rel),
      u * 12,
      d / 4,
      0.57 + 0.29 * relief,
    ]
  })
  // Continuous water follows the slope of the stream bed. Flow and tide affect
  // the lip and the specular lobe without moving the collision surface.
  const wet = v.surface('shale')
  wet.roughness = 0.31
  wet.color.setHex(0x385756)
  wet.normalScale.setScalar(0.47)
  wet.vertexColors = true
  v.wet = wet
  v.river = []
  for (let d = 2960; d < 3210; d += 25)
    v.river.push(
      strip(v.root, wet, d, d + 25, 30, (s, u) => {
        const x = width(s) * (2 * u - 1)
        return [
          x,
          floor(s) + 0.021 * sin(3 * s + x) + 0.012 * cos(x * 3.4 - s * 6.3) + 0.012 * sin(x * 7 + s * 5.2),
          x / 2,
          s / 2,
          0.92,
        ]
      }),
    )
}
