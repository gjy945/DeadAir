import * as T from './vendor/three.module.min.js'
import { random } from './surfaces.js'

// 两排白面具。舞者用各自的骨点解出膝盖和肘关节，布片离手后按重力、摆动和阻尼下落。
const pi = Math.PI
const sat = (x) => Math.min(1, Math.max(0, x))
const ramp = (a, b, x) => {
  const u = sat((x - a) / (b - a))
  return u * u * (3 - 2 * u)
}
const Y = new T.Vector3(0, 1, 0)
function plaster() {
  const p = [],
    indices = [],
    uv = [],
    colors = []
  const cols = 54,
    rows = 38
  for (let a = 0; a <= rows; a++)
    for (let b = 0; b <= cols; b++) {
      const u = b / cols,
        v = a / rows,
        angle = (u - 0.5) * 3.78
      const x = Math.sin(angle) * (0.57 + 0.49 * v) * Math.pow(Math.max(0.001, Math.sin(v * pi)), 0.39)
      const y = (v - 0.5) * 2
      let z = Math.cos(angle) * Math.sqrt(Math.max(0.001, 1 - y * y)) * 0.76 + 0.13
      const eye = Math.exp(-(((Math.abs(x) - 0.334) / 0.284) ** 2 + ((y - 0.146) / 0.129) ** 2))
      const nose = 0.27 * Math.exp(-((x / 0.132) ** 2 + ((y + 0.044) / 0.248) ** 2))
      const mouth = Math.exp(-((x / 0.15) ** 2 + ((y + 0.501) / 0.053) ** 2))
      z += nose - 0.19 * eye - 0.1 * mouth
      const l = 0.935 - 0.81 * eye - 0.37 * mouth
      colors.push(l, l * 0.971, l * 0.923)
      p.push(x, y, z)
      uv.push(0.5 + x * 0.47, v)
      if (a < rows && b < cols && eye < 0.689) {
        const index = a * (cols + 1) + b
        indices.push(index, index + 1, index + cols + 1, index + 1, index + cols + 2, index + cols + 1)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function ensemble(stage, world, origin, level) {
  const wardrobe = new T.MeshStandardMaterial({
    color: 0x282420,
    roughness: 0.84,
    fog: false,
    map: world.tex.denim_fabric_05,
    normalMap: world.tex['denim_fabric_05-n'],
    normalScale: new T.Vector2(0.45, 0.45),
  })
  const ceramic = new T.MeshStandardMaterial({
    map: world.tex.mask,
    color: 0xe6ded0,
    emissive: 0x392d23,
    bumpMap: world.tex.mask,
    bumpScale: 0.00162,
    roughness: 0.61,
    fog: false,
    vertexColors: true,
    side: T.DoubleSide,
  })
  const glove = new T.MeshStandardMaterial({
    color: 0xc1b498,
    roughness: 0.74,
    map: world.tex.leather_white,
    fog: false,
    emissive: 0x150f09,
  })
  const rags = new T.MeshStandardMaterial({ color: 0xdac9a4, side: T.DoubleSide, roughness: 0.81, fog: false })
  const globe = new T.SphereGeometry(1, 13, 10),
    limb = new T.CylinderGeometry(0.74, 1, 1, 12, 2)
  const count = 14
  const list = []
  function parts(geometry, material, howMany) {
    const mesh = new T.InstancedMesh(geometry, material, howMany)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    list.push(mesh)
    stage.add(mesh)
    return mesh
  }
  const dark = parts(globe, wardrobe, count * 6)
  const pieces = parts(limb, wardrobe, count * 9)
  const mask = parts(plaster(), ceramic, count)
  const hands = parts(globe, glove, count * 2)
  const collar = parts(new T.CylinderGeometry(0.77, 1, 1, 17), glove, count)
  const scraps = parts(new T.PlaneGeometry(1, 1, 2, 2), rags, count * 5)
  const matrix = new T.Matrix4(),
    q = new T.Quaternion(),
    size = new T.Vector3(),
    pos = new T.Vector3(),
    rot = new T.Euler()
  const dir = new T.Vector3(),
    at = new T.Vector3()
  function segment(obj, a, b, r, z = r) {
    dir.subVectors(b, a)
    const l = dir.length()
    if (l < 0.0001) return
    q.setFromUnitVectors(Y, dir.multiplyScalar(1 / l))
    at.lerpVectors(a, b, 0.5)
    matrix.compose(at, q, size.set(r, l + 0.018, z))
    obj.setMatrixAt(obj.count++, matrix)
  }
  function solid(obj, p, x, y, z, rx = 0, ry = 0, rz = 0) {
    q.setFromEuler(rot.set(rx, ry, rz, 'YXZ'))
    matrix.compose(p, q, size.set(x, y, z))
    obj.setMatrixAt(obj.count++, matrix)
  }
  const crew = Array.from({ length: count }, (_, k) => {
    const back = k >= 7
    const side = (k % 7) - 3
    return {
      x: origin + side * 3.35 + (back ? -0.695 : 0.787),
      z: (back ? 9.29 : 13.189) + random(k, 22, 3) * 0.91,
      offset: random(2, k, 78),
      scale: 0.913 + random(k, 68, 1) * 0.205,
      turn: (random(k, 31, 1) - 0.5) * 0.344,
    }
  })
  // 聚光灯里的灰尘只在台口出现。锥体边缘按观察角渐隐。
  const rise = world.env.h - 0.906 - level
  const depth = 5.5 * 2.6 + 0.111 - 13.12
  const mesh = new T.CylinderGeometry(0.09, 2.87, Math.hypot(rise, depth * 2), 42, 1, true)
  const mist = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.FrontSide,
    vertexShader: `varying vec2 q;varying vec3 n,p;void main(){
     q=uv;n=normalMatrix*normal;vec4 v=modelViewMatrix*vec4(position,1.);p=v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec2 q;varying vec3 n,p;void main(){
     float edge=clamp(dot(normalize(n),-normalize(p)),0.,1.);
     float density=.11*pow(q.y,.68)*pow(edge,.91)*smoothstep(.0,.15,q.y);
     gl_FragColor=vec4(1.,.777,.51,density);}`,
  })
  for (const k of [-2, -1, 0, 1, 2]) {
    const cone = new T.Mesh(mesh, mist)
    cone.position.set(origin + k * 3.4, level + rise / 2, 13.12)
    cone.rotation.x = Math.atan2(2 * depth, rise)
    stage.add(cone)
  }
  const mid = new T.Vector3(),
    spine = new T.Vector3(),
    throat = new T.Vector3(),
    skull = new T.Vector3()
  const hip = new T.Vector3(),
    knee = new T.Vector3(),
    heel = new T.Vector3(),
    bare = new T.Vector3()
  const shoulder = new T.Vector3(),
    elbow = new T.Vector3(),
    palm = new T.Vector3()
  const aim = new T.Vector3(),
    plane = new T.Vector3()
  const point = (out, x, y, z) => out.set(x, y, z)
  // 等长的上下肢构成三角形。弯曲法线在动作翻转时始终朝同一侧。
  const solve = (a, b, out, axis, r) => {
    aim.subVectors(b, a)
    const length = Math.max(0.0001, aim.length())
    aim.multiplyScalar(1 / length)
    plane.copy(axis).addScaledVector(aim, -axis.dot(aim)).normalize()
    return out
      .lerpVectors(a, b, 0.5)
      .addScaledVector(plane, Math.sqrt(Math.max(0.00006, r * r - length * length * 0.25)))
  }
  const behind = new T.Vector3()
  let stamp = -100
  function pose(p, time) {
    if (time - stamp < 1 / (p.z > 37 ? 15 : 29)) return
    stamp = time
    for (const m of list) m.count = 0
    for (let i = 0; i < count; i++) {
      const dancer = crew[i],
        d = dancer.offset
      const period = (time + 0.26 * d + (i % 7) * 0.071 + 12.85) % 13.8
      const cycle = period * 1.38 + d * 0.54
      const kneel = ramp(4.218, 4.903, period) * (1 - ramp(6.481, 7.827, period))
      const bow = ramp(10.1, 10.756, period) * (1 - ramp(11.61, 12.85, period))
      const beat = Math.sin(2.3 * cycle) + Math.sin(3.7 * cycle) * 0.137
      const spread = 0.142 + 0.112 * (0.5 + 0.5 * Math.sin(cycle)) + 0.13 * kneel
      const height = dancer.scale
      const x = dancer.x + 0.106 * Math.sin(cycle * 1.86) - 0.183 * kneel
      const z = dancer.z + 0.11 * Math.sin(cycle * 0.95 + d)
      // 这些是没有实体碰撞的影像，靠近时从脚底开始沉进台板。
      const opacity = ramp(0.69, 1.973, Math.hypot(p.x - x, p.z - z))
      if (opacity < 0.04) continue
      const base = level - 2.479 * (1 - opacity)
      const h = (0.861 + 0.014 * beat - 0.41 * kneel - 0.047 * bow) * height
      const tilt = 0.147 + 0.166 * beat + 1.035 * bow + 0.41 * kneel
      const aside = 0.122 * Math.sin(cycle * 1.41) + 0.112 * kneel
      const yaw = dancer.turn + 0.26 * Math.sin(cycle + 0.4)
      const along = Math.cos(yaw),
        across = Math.sin(yaw)
      point(mid, x, base + h, z)
      point(
        spine,
        x - 0.052 * beat,
        mid.y + 0.27 * height * Math.cos(tilt),
        z + 0.274 * height * Math.sin(tilt),
      )
      point(
        throat,
        x + Math.sin(aside) * 0.65,
        mid.y + 0.559 * height * Math.cos(tilt),
        z + 0.566 * height * Math.sin(tilt),
      )
      point(
        skull,
        throat.x + 0.047 * Math.sin(cycle),
        throat.y + 0.164 * height * Math.cos(tilt * 0.68),
        throat.z + 0.133 * Math.sin(tilt) + 0.042,
      )
      segment(pieces, mid, throat, 0.213, 0.151)
      solid(dark, spine, 0.172, 0.28 * height, 0.121, tilt, yaw, aside)
      solid(dark, mid, 0.183, 0.121, 0.123, 0, yaw, 0)
      solid(dark, skull, 0.118, 0.155, 0.122, tilt * 0.68, yaw)
      const angle = tilt * 0.64 - 0.159 + 0.092 * Math.sin(cycle * 2.1),
        roll = 0.31 * Math.cos(cycle + 1.1)
      pos.set(skull.x + 0.089 * across, skull.y - 0.076 * Math.sin(angle), skull.z + 0.085 * Math.cos(angle))
      solid(mask, pos, 0.131, 0.155, 0.093, angle, yaw, roll)
      solid(collar, throat, 0.116, 0.068, 0.101, tilt, yaw, aside)
      for (const s of [-1, 1]) {
        const step = Math.max(0, Math.cos(cycle * 1.23 + s * 1.57)) * Math.max(0, 1 - kneel - bow)
        point(hip, mid.x + s * 0.095 * along, mid.y, mid.z - s * across * 0.09)
        point(
          heel,
          dancer.x + s * spread,
          base + 0.075 + 0.123 * step * step,
          dancer.z + 0.132 * s * beat - 0.197 * kneel,
        )
        solve(hip, heel, knee, behind.set(s * 0.184, -0.2, 1), 0.437 * height)
        segment(pieces, hip, knee, 0.085, 0.096)
        segment(pieces, knee, heel, 0.064, 0.069)
        point(bare, heel.x, heel.y - 0.025, heel.z + 0.05)
        solid(dark, bare, 0.065, 0.054, 0.13, step * 0.32, yaw + s * 0.19)
        const lift = 0.49 + 0.47 * Math.sin(cycle + (s === 1 ? 0 : 2.49))
        const palmUp = 1 - ramp(1.132, 2.04, period)
        point(shoulder, throat.x + s * 0.188 * along, throat.y - 0.072, throat.z - s * 0.196 * across)
        point(
          palm,
          shoulder.x + s * (0.23 + 0.171 * Math.sin(cycle * 0.84 + s)),
          shoulder.y + (0.716 * lift - 0.285) * height,
          shoulder.z + 0.18 + 0.124 * Math.cos(cycle + s),
        )
        if (palmUp > 0) palm.lerp(behind.set(skull.x + s * 0.046, skull.y - 0.064, skull.z + 0.182), palmUp)
        solve(shoulder, palm, elbow, behind.set(s * 0.494, -1, -0.062), 0.304 * height)
        segment(pieces, shoulder, elbow, 0.067)
        segment(pieces, elbow, palm, 0.058)
        solid(hands, palm, 0.042, 0.079, 0.031, 0.562 + 0.51 * lift, yaw, s * 0.341)
      }
      // 口边散落的节目单纸片。
      if (period >= 1 && period < 6) {
        for (let k = 0; k < 5; k++) {
          const age = period - 1.039 - k * 0.107 - d * 0.216
          if (age <= 0) continue
          const phi = random(i, k, 38) * 6.28
          const y = Math.max(
            level + 0.018,
            base +
              1.512 * height -
              (0.93 + random(k, i, 10) * 0.6) * (age - 0.257 * (1 - Math.exp(-age * 3.89))),
          )
          const ground = y <= level + 0.026
          point(
            pos,
            x +
              0.168 * Math.cos(phi + Math.min(age, 1.51) * 3.62) +
              0.264 * Math.sin(phi) * Math.min(age, 1.03),
            y,
            z + 0.211 + 0.115 * Math.sin(phi + Math.min(age, 1.4) * 2.79),
          )
          solid(scraps, pos, 0.064, 0.089, 0.017, ground ? pi / 2 : age * 7.4, phi, ground ? 0 : age * 6.1)
        }
      }
    }
    for (const m of list) m.instanceMatrix.needsUpdate = true
  }
  pose({ x: 0, z: 0 }, 0)
  return pose
}
