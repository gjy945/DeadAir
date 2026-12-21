import * as T from './vendor/three.module.min.js'
import { random } from './surfaces.js'

// 潮湿的纸层从灰泥上脱落。裂口中心、破边和纸背分别放样，条带外缘不动，只有脱胶处呼吸。
export function peelingWall(world, parent, a, isExit) {
  const rows = isExit ? 91 : 61,
    cols = 15,
    seed = 1 + a.id * 29
  const height = 2.773,
    extent = isExit ? 0.903 : 0.605
  const sheets = []
  const tint = new T.Color()
  const profile = (v, s) => {
    const rise = Math.max(0, Math.sin(v * Math.PI))
    const am = Math.max(0, rise * (0.938 + 0.132 * Math.cos(v * 12.83 + 0.31)))
    const track =
      Math.sin(v * 14.7 + 0.2 * seed) * 0.047 +
      Math.cos(v * 21 + seed) * 0.021 +
      (random(Math.round(v * rows), seed, 6) - 0.5) * 0.039
    const tooth = random(Math.round(v * rows), seed, s * 7) * 0.036
    return { track, am: Math.pow(am, 0.69), tooth }
  }
  const marble = new T.MeshStandardMaterial({
    color: 0xa28b53,
    map: world.tex.decrepit_wallpaper,
    transparent: true,
    depthWrite: false,
    normalMap: world.tex['decrepit_wallpaper-n'],
    normalScale: new T.Vector2(0.19, 0.19),
    roughnessMap: world.tex['decrepit_wallpaper-arm'],
    roughness: 0.92,
    vertexColors: true,
    side: T.DoubleSide,
  })
  for (const side of [-1, 1]) {
    const geo = new T.BufferGeometry()
    const vertices = [],
      normalUV = [],
      indices = [],
      colors = [],
      stretch = []
    for (let j = 0; j <= rows; j++) {
      const v = j / rows
      const { track, am, tooth } = profile(v, side)
      for (let k = 0; k <= cols; k++) {
        const u = k / cols
        const lip = 1 - u
        const fibre = random(j, k, seed) - 0.5
        const raised = (0.048 + 0.181 * am + Math.sin(v * 21.14 + seed) * 0.042) * Math.pow(lip, 3.37) * am
        const roll = am * 0.013 * Math.sin(v * 57.1 + u * 7.04) * lip * lip
        const x = (track + side * ((0.027 + tooth) * am)) * lip + side * extent * u
        const z = -0.077 + raised + roll + fibre * 0.006 * lip
        vertices.push(x, 0.134 + height * v + 0.014 * fibre * lip, z)
        normalUV.push(0.492 + side * u * 0.3, v)
        const shade =
          (0.57 + 0.21 * am + 0.13 * Math.sin(v * 11.1 + u * 1.38) + 0.197 * fibre) *
          (1 - 0.49 * Math.pow(lip, 13))
        tint.setRGB(shade * 1.065, shade, shade * 0.866)
        const edge = Math.max(0, Math.min(1, (0.92 - u + 0.063 * Math.cos(v * 31.1) + 0.031 * fibre) / 0.58))
        colors.push(tint.r, tint.g, tint.b, edge * edge * (3 - 2 * edge))
        stretch.push(am * Math.pow(lip, 2.15))
        if (k === cols || j === rows) continue
        const i = j * (cols + 1) + k
        const tri = [i, i + 1, i + cols + 1, i + 1, i + cols + 2, i + cols + 1]
        if (side < 0) tri.reverse()
        indices.push(...tri)
      }
    }
    const position = new T.Float32BufferAttribute(vertices, 3).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position', position)
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
    geo.setAttribute('uv', new T.Float32BufferAttribute(normalUV, 2))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const part = new T.Mesh(geo, marble)
    parent.add(part)
    sheets.push({ side, geo, position, vertices, stretch })
  }
  const tear = new T.PlaneGeometry(1, height, 1, rows)
  const back = tear.attributes.position
  back.setUsage(T.DynamicDrawUsage)
  const depth = new T.Mesh(tear, new T.MeshBasicMaterial({ color: 0x090805, side: T.DoubleSide }))
  parent.add(depth)
  if (isExit) world.tear = depth
  const filaments = []
  for (let k = 0; k < 13; k++) {
    const z = 0.07 + random(k, seed, 27) * 0.06
    const u = 0.118 + 0.764 * random(k, seed)
    const sign = k % 2 ? 1 : -1
    const L = 0.087 + 0.265 * random(k + 71, seed)
    const p = profile(u, sign)
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(0, 0, 0),
      new T.Vector3(-0.029 * sign, -L * 0.44, z * 0.48),
      new T.Vector3(-0.031 * sign, -L * 0.78, z * 0.44),
      new T.Vector3(-0.032 * sign, -L, z * 0.32),
    ])
    const cord = new T.Mesh(
      new T.TubeGeometry(curve, 9, 0.0018 + random(k, seed, 45) * 0.003, 4),
      new T.MeshStandardMaterial({ color: k % 3 ? 0x85683a : 0xc7b886, roughness: 0.96 }),
    )
    cord.position.set(0, 0.13 + u * height, -0.086 + p.am * p.am * 0.156)
    parent.add(cord)
    filaments.push({ cord, sign, p, k })
  }
  const leak = new T.Sprite(
    new T.SpriteMaterial({
      color: isExit ? 0x98ffcc : 0xffda86,
      map: world.glow,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  leak.scale.set(0.18, 2.39, 1)
  leak.position.set(0.013, 1.47, 0.123)
  parent.add(leak)
  const pool = new T.Mesh(
    new T.PlaneGeometry(1.53, 3.2),
    new T.MeshBasicMaterial({
      map: world.glow,
      transparent: true,
      opacity: 0.22,
      color: 0x61c69b,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  pool.position.set(0, 0.013, 0.266)
  pool.rotation.x = -Math.PI / 2
  parent.add(pool)
  let last = -1,
    lastOpen = false
  return (p, s, t) => {
    const dist = (a.x - p.x) ** 2 + (a.z - p.z) ** 2
    if (last >= 0 && lastOpen === s.open && t >= last && t - last < (dist < 65 ? 0.032 : 0.225)) return
    last = t
    lastOpen = s.open
    const open = isExit && s.open
    const cycle = 0.5 + 0.5 * Math.sin(t * 1.432 + a.id + Math.sin(t * 0.782) * 0.347)
    const gap = open ? 0.317 + 0.039 * cycle : 0.018 + 0.026 * cycle
    for (const { side, position, vertices, geo, stretch } of sheets) {
      for (let k = 0; k < position.count; k++) {
        const strain = stretch[k]
        position.setX(k, vertices[k * 3] + side * gap * strain)
        position.setZ(k, vertices[k * 3 + 2] + strain * (gap * 0.172 + 0.014 * cycle))
      }
      position.needsUpdate = true
      if (dist < 121) geo.computeVertexNormals()
    }
    for (let j = 0; j <= rows; j++) {
      for (let side = 0; side < 2; side++) {
        const m = sheets[side].position
        const k = (cols + 1) * (rows - j)
        back.setXYZ(j * 2 + side, m.getX(k) + (side ? 1 : -1) * 0.012, m.getY(k), -0.093)
      }
    }
    back.needsUpdate = true
    for (const { cord, sign, p, k } of filaments) {
      cord.position.x = p.track + sign * (0.03 + p.tooth + gap) * p.am
      cord.rotation.x = Math.sin(t * 2.46 + k) * 0.075
    }
    leak.material.opacity = isExit
      ? open
        ? world.threshold?.loaded
          ? 0.065 + 0.074 * cycle
          : 0.48 + 0.29 * cycle
        : 0.03
      : 0.17 + 0.17 * cycle
    leak.scale.x = open ? 0.92 : 0.24
    pool.visible = !!open
    pool.material.opacity = 0.31 + 0.19 * cycle
  }
}
