import * as T from './vendor/three.module.min.js'
import { random } from './surfaces.js'
const pi = Math.PI
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
const curve = (x) => x * x * (3 - 2 * x)
const up = new T.Vector3(0, 1, 0),
  along = new T.Vector3(),
  across = new T.Vector3(),
  normal = new T.Vector3()
const worldUp = new T.Vector3(),
  q = new T.Quaternion()
const tmp = new T.Vector3(),
  read = new T.Vector3()
const anchorPt = new T.Vector3(),
  endPt = new T.Vector3()

// 衣领的背面钉在双肩，只有头顶和脸边跟着头骨转动。中间几排按顶点权重折叠。
export function mantle(head, tex) {
  const g = new T.BufferGeometry()
  const bind = [],
    faces = [],
    uv = [],
    colors = [],
    weight = [],
    rest = []
  const rows = 54,
    cols = 92
  const gap = Math.PI * 0.267
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const s = i / cols,
        t = j / rows,
        edge = Math.min(i, cols - i),
        u = Math.min(1, edge / 6)
      const angle = gap + (2 * pi - gap * 2) * s
      const split = 0.075 * random(i, 82) * Math.pow(1 - t, 8)
      const crown = Math.sqrt(Math.max(0.0001, 1 - Math.pow(Math.max(0, (t - 0.802) / 0.198), 2)))
      const wave =
        0.012 * Math.cos(angle * 15.1 + t * 2.43) +
        0.0067 * Math.sin(angle * 23 - t * 3.38) +
        0.0023 * Math.sin(angle * 42 + t * 4.69)
      const tuck = (edge === 0 ? -0.007 : edge === 1 ? 0.012 : edge === 2 ? 0.009 : 0) + wave
      const wide = 1 - curve(clamp((t - 0.16) / 0.548))
      const radius = 0.177 + 0.18 * wide + tuck + 0.034 * Math.sin(t * 3.14)
      const h =
        -0.54 + 0.869 * t + split - Math.sin(angle * 13) * 0.025 * (1 - t) + 0.003 * Math.sin(i * 0.59 + j * 0.66)
      const x = Math.sin(angle) * radius * crown
      const z =
        Math.cos(angle) * (0.201 + 0.078 * wide + tuck) * crown -
        0.029 -
        0.094 * wide +
        0.095 * (1 - u) * (1 - t * 0.56)
      const blend = curve(clamp((0.699 - t) / 0.435))
      const tone = 0.52 + 0.437 * t + 0.076 * Math.cos(angle * 17 + t * 2.58) + tuck * 3.514
      const edgeThread = edge === 1 || edge === 3
      const texel = (edgeThread ? 0.65 : 1) * tone
      const rust = clamp(0.2 + 0.43 * Math.sin(angle * 21 + t * 5.41) + 0.34 * Math.cos(angle * 12 - 2 * t) - t * 0.52)
      colors.push(texel * (1 + 0.18 * rust), texel * (0.97 - 0.46 * rust), texel * (0.86 - 0.49 * rust))
      bind.push(x, h, z)
      uv.push(2.3 * s + 0.003 * Math.cos(h * 31), h * 1.89)
      weight.push(blend)
      rest.push(x - 0.037 * blend, h + 0.037 * wide, z - 0.094 * blend)
      if (i < cols && j < rows) {
        const k = (cols + 1) * j + i
        faces.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1)
      }
    }
  const position = new T.Float32BufferAttribute(bind, 3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position', position)
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(faces)
  g.computeVertexNormals()
  const hood = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      color: 0xb6b5a5,
      map: tex.leather_white,
      normalMap: tex['denim_fabric_05-n'],
      normalScale: new T.Vector2(0.59, 0.71),
      roughnessMap: tex['denim_fabric_05-arm'],
      roughness: 0.94,
      vertexColors: true,
      side: T.DoubleSide,
    }),
  )
  head.add(hood)
  let last = -4,
    lag = 0
  return (t, dt, lean, pace, turn) => {
    if (t - last < 0.034) return
    const since = Math.min(0.13, t - last)
    last = t
    lag += (Math.min(0.085, Math.max(-0.085, turn * 0.025 - lean * 0.021)) - lag) * (1 - Math.exp(-since * 7.9))
    q.copy(head.quaternion).invert()
    const lateral = Math.sin(pace - 0.47) * 0.0154 + lag
    const flutter = 0.0125 * Math.cos(t * 4.4) + lean * 0.044
    for (let k = 0; k < weight.length; k++) {
      const f = weight[k]
      if (f < 0.002) break
      const i = k * 3
      tmp.fromArray(rest, i)
      tmp.x += lateral * f
      tmp.z += flutter * f * (0.63 + 0.4 * Math.sin(tmp.x * 9.4)) - (head.position.z - 0.158) * f
      tmp.applyQuaternion(q)
      read.fromArray(bind, i).lerp(tmp, f)
      position.setXYZ(k, read.x, read.y, read.z)
    }
    position.needsUpdate = true
    g.computeVertexNormals()
  }
}

// 耳机软线、缝合线和线头都在头部坐标系下做长度约束积分。细丝共用一个动态网格。
export function leads(head, body, tex, specs) {
  const sides = 6,
    N = 13
  const wires = []
  const data = [],
    colors = [],
    uv = [],
    tri = []
  const down = new T.Vector3(0, -1, 0)
  let lastT = -1,
    acc = 0
  const inverse = new T.Quaternion(),
    prevRot = new T.Quaternion(),
    delta = new T.Quaternion()
  const u = new T.Vector3(),
    v = new T.Vector3(),
    rel = new T.Vector3()
  for (const [i, line] of specs.entries()) {
    const [a, length, radius, tint, to = null, bow = 0] = line
    const fixed = new T.Vector3(...a)
    const dest = to && new T.Vector3(...to)
    const nodes = Array.from({ length: N + 1 }, () => ({ at: new T.Vector3(), prev: new T.Vector3() }))
    const shade = new T.Color(tint)
    const start = data.length / 3
    wires.push({ nodes, fixed, dest, radius, length, bow, seed: random(i, 9) })
    for (let j = 0; j <= N; j++)
      for (let k = 0; k < sides; k++) {
        const n = start + j * sides + k,
          s = start + j * sides + ((k + 1) % sides)
        if (j < N) tri.push(n, n + sides, s, s, n + sides, s + sides)
        data.push(0, 0, 0)
        const mult = 0.7 + random(i, j) * 0.37
        colors.push(shade.r * mult, shade.g * mult, shade.b * mult)
        uv.push(k / sides, j / N)
      }
  }
  const geo = new T.BufferGeometry(),
    position = new T.Float32BufferAttribute(data, 3).setUsage(T.DynamicDrawUsage),
    normals = new T.Float32BufferAttribute(data, 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', position)
  geo.setAttribute('normal', normals)
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(tri)
  const skin = new T.MeshStandardMaterial({
    vertexColors: true,
    normalMap: tex['brown_leather-n'],
    normalScale: new T.Vector2(0.33, 0.39),
    roughness: 0.56,
    side: T.DoubleSide,
  })
  const mesh = new T.Mesh(geo, skin)
  mesh.frustumCulled = false
  head.add(mesh)
  const arc = Array.from({ length: sides }, (_, k) => [Math.cos((2 * pi * k) / sides), Math.sin((2 * pi * k) / sides)])
  const h = 1 / 72
  function update(t, dt, lean, pace, turn, cold = false) {
    const reset = cold || lastT < 0 || t - lastT > 0.48 || t < lastT
    lastT = t
    inverse.copy(head.quaternion).invert()
    delta.copy(inverse).multiply(prevRot)
    prevRot.copy(head.quaternion)
    const accel = 0.65 * Math.sin(pace)
    worldUp.set(-turn * 0.49, -9.81, -lean * 0.96 + accel).applyQuaternion(inverse)
    acc = Math.min(0.085, acc + Math.max(0, dt))
    let count = Math.floor(acc / h)
    acc -= count * h
    if (reset) count = 8
    let index = 0
    for (const w of wires) {
      const { nodes, fixed, dest, radius, length, bow, seed } = w
      anchorPt.copy(fixed)
      if (dest) endPt.copy(dest).sub(head.position).applyQuaternion(inverse)
      else endPt.copy(fixed).addScaledVector(down, length)
      const rest = Math.max(length, dest ? anchorPt.distanceTo(endPt) * 1.007 : 0) / N
      for (let j = 0; j <= N; j++) {
        const f = j / N,
          node = nodes[j]
        if (reset) {
          node.at.lerpVectors(anchorPt, endPt, f)
          node.at.z += bow * Math.sin(f * pi)
          node.prev.copy(node.at)
        } else if (j > 0) {
          node.at.applyQuaternion(delta)
          node.prev.applyQuaternion(delta)
        }
      }
      const pinned = dest ? N - 1 : N
      for (let step = 0; step < count; step++) {
        for (let j = 1; j <= pinned; j++) {
          const { at, prev } = nodes[j]
          rel.subVectors(at, prev).multiplyScalar(0.965)
          prev.copy(at)
          at.add(rel).addScaledVector(worldUp, h * h)
          at.z += h * h * (0.57 * Math.cos(t * 3 + seed * 25) + bow * 17)
        }
        for (let cycle = 0; cycle < 5; cycle++) {
          nodes[0].at.copy(anchorPt)
          if (dest) nodes[N].at.copy(endPt)
          for (let j = 1; j <= N; j++) {
            const a = nodes[j - 1].at,
              b = nodes[j].at
            rel.subVectors(b, a)
            const distance = rel.length() || 0.0001
            const correction = 1 - rest / distance
            const left = j === 1 ? 0 : dest && j === N ? 1 : 0.5
            if (left) a.addScaledVector(rel, correction * left)
            if (left < 1) b.addScaledVector(rel, -correction * (1 - left))
            if (j < N && fixed.z > 0.115 && b.y < -0.065) b.z = Math.max(b.z, 0.083 - 0.063 * Math.abs(b.x))
          }
        }
      }
      for (let j = 0; j <= N; j++) {
        along.subVectors(nodes[Math.min(N, j + 1)].at, nodes[Math.max(0, j - 1)].at).normalize()
        if (!j) across.set(1, 0, 0)
        normal.crossVectors(along, across)
        if (normal.lengthSq() < 0.0001) normal.crossVectors(along, up)
        normal.normalize()
        across.crossVectors(normal, along).normalize()
        for (const [c, s] of arc) {
          u.copy(across).multiplyScalar(c).addScaledVector(normal, s)
          v.copy(nodes[j].at).addScaledVector(u, radius * (dest ? 1 : 1 - 0.57 * (j / N) ** 4))
          position.setXYZ(index, v.x, v.y, v.z)
          normals.setXYZ(index++, u.x, u.y, u.z)
        }
      }
    }
    position.needsUpdate = normals.needsUpdate = true
  }
  update(0, 0.014, 0, 0, 0, true)
  return update
}
