import * as T from './vendor/three.module.min.js'

// 硬件和布片随各自的骨架批量蒙皮。下垂物保留独立枢轴，转向后按各自长度回摆。
export function wardrobe({ level, head, body, bone, tex, brass, arms }) {
  const pendants = [],
    lights = []
  const finish = (color, key, roughness, metalness = 0) =>
    new T.MeshStandardMaterial({
      color,
      map: tex[key],
      normalMap: tex[key + '-n'],
      normalScale: new T.Vector2(0.48, 0.48),
      roughnessMap: tex[key + '-arm'],
      roughness,
      metalness,
      side: T.DoubleSide,
    })
  const ivory = finish(0xe6dec3, 'leather_white', 0.46)
  const cloth = finish(0xd3d2b5, 'denim_fabric_05', 0.89)
  const iron = finish(0x8b8e85, 'rusty_metal_04', 0.59, 0.38)
  const rubber = finish(0x342b26, 'brown_leather', 0.57)
  const lamp = new T.MeshStandardMaterial({
    color: 0xd6ac75,
    emissive: level === 1 ? 0x75d9fe : 0xffb34a,
    roughness: 0.27,
    emissiveMap: tex.leather_white,
  })
  const put = (root, g, m, x = 0, y = 0, z = 0) => {
    const mesh = new T.Mesh(g, m)
    mesh.position.set(x, y, z)
    root.add(mesh)
    return mesh
  }
  const bead = (root, m, x, y, z, w, h, d) => {
    const n = put(root, new T.SphereGeometry(1, 16, 10), m, x, y, z)
    n.scale.set(w, h, d)
    return n
  }
  const hoop = (root, m, x, y, z, r, t) => put(root, new T.TorusGeometry(r, t, 6, 24), m, x, y, z)
  const line = (root, m, r, ...path) =>
    put(
      root,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p))),
        path.length * 4,
        r,
        6,
        false,
      ),
      m,
    )
  function hinge(root, x, y, z, length, side, mode = 'hang') {
    const joint = bone(root, x, y, z)
    pendants.push({ joint, length, side, mode })
    return joint
  }
  // 依照两条空间边线缝合折面，边沿包线和双面织物法线共用真实起伏。
  function fold(root, m, fn, n, trim) {
    const g = new T.BufferGeometry(),
      v = [],
      uv = [],
      idx = [],
      edge = []
    for (let i = 0; i <= n; i++) {
      const [a, b] = fn(i / n, i)
      v.push(...a, ...b)
      uv.push(i / n, 0, i / n, 1)
      edge.push(b)
      const k = 2 * i
      if (i) idx.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    put(root, g, m)
    if (trim) line(root, trim, 0.003, ...edge)
  }
  if (level === 0) {
    // 绝缘胶带缠住一侧接收器；多股脱焊导线从左耳垂到领口。
    for (let i = 0; i < 3; i++)
      hoop(head, rubber, -0.202, 0.111, -0.009, 0.084 + i * 0.001, 0.009).rotation.set(0, 1.5 + i * 0.09, 0.1)
    for (let i = 0; i < 5; i++) {
      const drop = 0.26 + 0.075 * i,
        x = -0.209 + 0.017 * i
      const j = hinge(head, x, 0.06, 0.045, drop, -1)
      line(
        j,
        i % 2 ? rubber : brass,
        0.0043,
        [0, 0, 0],
        [-0.033, -drop * 0.32, 0.005],
        [-0.014 * i, -drop * 0.67, 0.024],
        [0.02 - i * 0.008, -drop, 0.061],
      )
      const tab = bone(j, 0.02 - i * 0.008, -drop, 0.061)
      put(tab, new T.CylinderGeometry(0.011, 0.009, 0.063, 10), i === 2 ? ivory : brass)
      for (let k = 0; k < 3; k++) hoop(tab, rubber, 0, 0.022 - k * 0.01, 0, 0.011, 0.002).rotation.x = 1.57
      line(tab, brass, 0.003, [0, -0.028, 0], [0.001, -0.046, 0], [i * 0.002, -0.069, 0.004])
    }
  }
  if (level === 4) {
    // 老式折帽，沾色的双滚边、缝钉和从耳后落下的输液导管。
    const cap = bone(head, 0, 0.204, -0.015)
    cap.rotation.z = 0.085
    const band = (t, i) => {
      const a = (t - 0.5) * 3.75,
        c = Math.cos(a),
        s = Math.sin(a)
      return [
        [0.169 * s, 0.01 + 0.019 * c, 0.193 * c],
        [0.235 * s, 0.09 + 0.069 * c + 0.012 * Math.sin(a * 6), 0.168 * c - 0.043],
      ]
    }
    fold(cap, cloth, band, 34, ivory)
    for (const h of [0.61, 0.72])
      line(
        cap,
        rubber,
        0.003,
        ...Array.from({ length: 26 }, (_, i) => {
          const [a, b] = band(i / 25)
          return a.map((v, k) => v + (b[k] - v) * h + (k === 2 ? 0.003 : 0))
        }),
      )
    for (const side of [-1, 1]) {
      for (let i = 0; i < 9; i++)
        bead(
          head,
          brass,
          side * (0.146 - 0.00096 * i),
          0.212 - i * 0.027,
          0.11 + 0.013 * Math.sin(i * 0.43),
          0.004,
          0.006,
          0.005,
        )
      const pivot = hinge(head, side * 0.157, 0.042, 0.081, 0.42, side)
      line(
        pivot,
        ivory,
        0.0049,
        [0, 0, 0],
        [side * 0.059, -0.14, 0.025],
        [side * 0.09, -0.32, 0.039],
        [side * 0.027, -0.47, 0.078],
        [-side * 0.028, -0.39, 0.096],
      )
      bead(pivot, ivory, side * 0.078, -0.219, 0.031, 0.012, 0.051, 0.012)
      for (const h of [-0.186, -0.25])
        hoop(pivot, rubber, side * 0.078, h, 0.031, 0.012, 0.003).rotation.x = 1.57
    }
  }
  if (level === 7) {
    // 旅馆灯架上折弯的提梁和不同长度的流苏。
    for (const side of [-1, 1]) {
      line(
        head,
        brass,
        0.012,
        [side * 0.146, 0.033, 0.083],
        [side * 0.183, 0.182, 0.084],
        [side * 0.119, 0.302, 0.053],
        [0, 0.334, 0.052],
      )
      const ring = hoop(head, brass, side * 0.157, 0.096, 0.092, 0.035, 0.007)
      ring.rotation.y = 1.57
      for (let i = 0; i < 3; i++) {
        const n = 5 + i * 2 + (side < 0 ? 2 : 0),
          h = hinge(head, side * (0.19 - 0.018 * i), 0.053, 0.04 + 0.052 * i, n * 0.025, side)
        for (let k = 0; k < n; k++) {
          const r = hoop(h, brass, 0, -k * 0.024, 0, 0.011, 0.0026)
          r.scale.y = 1.52
          r.rotation.y = (k % 2) * 1.571
        }
        const y = -n * 0.024
        bead(h, brass, 0, y, 0, 0.014, 0.021, 0.014)
        put(h, new T.CylinderGeometry(0.012, 0.003, 0.078, 7), ivory, 0, y - 0.048, 0)
      }
    }
    hoop(head, brass, 0, 0.368, 0.052, 0.042, 0.009)
  }
  if (level === 1) {
    for (const side of [-1, 1]) {
      const socket = bone(body, 0.29 * side, 1.665, -0.046)
      socket.rotation.z = -0.31 * side
      put(socket, new T.CylinderGeometry(0.028, 0.049, 0.322, 14), iron, 0, 0.134, 0)
      for (let i = 0; i < 5; i++)
        put(socket, new T.CylinderGeometry(0.034, 0.081, 0.044, 19), ivory, 0, i * 0.045 + 0.058, 0)
      bead(socket, lamp, 0, 0.291, 0, 0.022, 0.017, 0.022)
      lights.push(socket)
      const loose = hinge(socket, 0, 0.276, 0, 0.52, side, 'tug')
      for (let i = 0; i < 3; i++)
        line(
          loose,
          i ? rubber : brass,
          0.0065,
          [0, 0, 0],
          [side * 0.136, 0.033, 0.038 * i],
          [side * 0.157, -0.137, 0.083],
          [side * 0.178, -0.38, 0.064],
          [side * (0.146 + 0.029 * i), -0.52 + 0.047 * i, 0.121],
        )
      for (let i = 0; i < 4; i++)
        hoop(head, iron, side * 0.205, 0.103, 0.005, 0.086 + i * 0.003, 0.007).rotation.y = 1.04 + 0.14 * i
    }
  }
  if (level === 3) {
    for (const side of [-1, 1]) {
      const mount = bone(head, side * 0.203, 0.077, 0.096)
      mount.rotation.y = side * 0.25
      put(mount, new T.CylinderGeometry(0.087, 0.062, 0.134, 24), iron).rotation.x = 1.57
      hoop(mount, brass, 0, 0, 0.079, 0.081, 0.01)
      bead(mount, lamp, 0, 0, 0.077, 0.074, 0.074, 0.026)
      lights.push(mount)
      for (let i = -2; i <= 2; i++) {
        const w = 0.08 * Math.sqrt(1 - (i * 0.35) ** 2)
        line(mount, iron, 0.004, [-w, i * 0.027, 0.085], [0, i * 0.027, 0.115], [w, i * 0.027, 0.085])
      }
      const flap = hinge(body, side * 0.285, 1.67, 0.134, 0.32, side, 'tug')
      for (let i = 0; i < 4; i++) {
        const plate = put(
          flap,
          new T.BoxGeometry(0.095, 0.071, 0.029),
          i % 2 ? iron : brass,
          side * 0.031,
          -0.062 * i,
          0.029 - i * 0.007,
        )
        plate.rotation.x = 0.249
      }
    }
    line(
      head,
      iron,
      0.02,
      [-0.273, 0, 0.122],
      [-0.286, 0.162, 0.115],
      [0, 0.301, 0.118],
      [0.286, 0.162, 0.115],
      [0.273, 0, 0.122],
    )
  }
  if (level === 5) {
    for (let i = 0; i < 7; i++) {
      const root = hinge(head, -0.114, 0.212 - i * 0.029, 0.124, 0.175 + 0.012 * i, -1, 'paper')
      root.rotation.y = 0.22
      const w = 0.19 + 0.045 * Math.sin(i * 11)
      fold(
        root,
        i % 3 ? ivory : cloth,
        (t) => [
          [-w * t, 0.023 * Math.sin(t * 3), 0.038 * Math.sin(t * 5)],
          [-w * t, -0.047 - 0.019 * Math.sin(t * 3 + i), 0.022 + 0.044 * Math.sin(t * 5)],
        ],
        9,
      )
      bead(root, brass, -0.016, -0.006, 0.041, 0.008, 0.008, 0.007)
      for (let k = 0; k < 3; k++) {
        line(
          root,
          rubber,
          0.0018,
          [-0.037, -0.006 * k, 0.059],
          [-0.088, -0.006 * k, 0.055],
          [-0.119 - 0.017 * k, -0.013 - 0.006 * k, 0.013],
        )
      }
    }
    for (let i = 0; i < 4; i++) {
      const pivot = hinge(body, 0.22 - i * 0.04, 1.69, 0.227, 0.25 + 0.048 * i, 1, 'tug')
      const len = 0.26 + i * 0.054
      line(pivot, brass, 0.0025, [0, 0, 0], [0.016, -len * 0.51, 0.023], [0, -len, 0.055])
      hoop(pivot, brass, 0, -len, 0.054, 0.018, 0.004)
      put(pivot, new T.BoxGeometry(0.009, 0.076, 0.01), brass, 0, -len - 0.055, 0.054)
      put(pivot, new T.BoxGeometry(0.024, 0.017, 0.01), brass, 0.009, -len - 0.083, 0.054)
    }
  }
  if (level === 6) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x = 0.163 + i * 0.023,
          h = 0.086 * i - 0.026
        line(
          head,
          i === 1 ? iron : brass,
          0.011,
          [side * 0.128, h, 0.004],
          [side * x, h, 0.119],
          [side * 0.096, h - 0.013, 0.237],
          [0, h - 0.008, 0.241],
        )
      }
      for (let i = 0; i < 4; i++) {
        const x = (0.247 + i * 0.058) * side
        line(body, iron, 0.021, [x, 1.48, 0.07], [x, 1.81, 0.064], [x, 1.898, -0.176], [x, 1.61, -0.35])
        hoop(body, brass, x, 1.797, 0.064, 0.027, 0.007).rotation.x = 1.57
      }
      const tube = hinge(head, side * 0.177, 0.107, 0.077, 0.49, side, 'hang')
      line(
        tube,
        rubber,
        0.013,
        [0, 0, 0],
        [0.117 * side, -0.125, -0.057],
        [side * 0.119, -0.26, -0.176],
        [side * 0.086, -0.29, -0.24],
      )
    }
  }
  if (level === 8) {
    for (let j = 0; j < 2; j++) {
      const ruff = hinge(body, 0, 1.785 - 0.062 * j, 0.1, 0.21 + j * 0.043, 1, 'tug')
      fold(
        ruff,
        j ? cloth : ivory,
        (u, i) => {
          const theta = (u - 0.5) * Math.PI * 2
          const x = Math.sin(theta),
            z = Math.cos(theta),
            r = 0.337 + j * 0.038
          return [
            [x * 0.127, 0.032, z * 0.119],
            [x * r, 0.033 - 0.132 * z + 0.05 * (i % 2) + 0.018 * Math.sin(theta * 6), z * r],
          ]
        },
        72,
        brass,
      )
    }
    for (let k = 0; k < 2; k++) {
      const side = k ? 1 : -1
      const hingePoint = hinge(arms[k], 0.07 * side, -0.032, 0, 0.63, side, 'tug')
      for (let j = 0; j < 3; j++)
        line(
          hingePoint,
          j ? rubber : brass,
          0.0028,
          [side * 0.016 * j, 0, 0],
          [side * 0.09, 0.41, 0.03 * j],
          [side * (0.13 + j * 0.04), 0.916, 0.024 * j],
        )
    }
  }
  if (level === 9) {
    for (const side of [-1, 1])
      for (let j = 0; j < 6; j++) {
        const a = (j - 2.5) * 0.42
        const fan = hinge(head, 0.121 * side, 0.081 + 0.11 * Math.sin(a), 0.054, 0.23 + 0.051 * j, side, 'fan')
        const x = side * Math.cos(a) * 0.234,
          y = 0.308 * Math.sin(a)
        line(
          fan,
          j % 2 ? ivory : rubber,
          0.008,
          [0, 0, 0],
          [x * 0.73, y * 0.4, 0.079],
          [x, y, 0.133],
          [x * 0.86, y * 1.17, 0.27],
        )
        line(
          fan,
          ivory,
          0.0023,
          [x * 0.86, y * 1.17, 0.27],
          [x * 0.74, y * 1.26, 0.33],
          [x * 0.58, y * 1.34, 0.39],
        )
        for (let i = 0; i < 3; i++) bead(fan, brass, x * 0.86, y * 1.17, 0.26 + i * 0.011, 0.008, 0.008, 0.008)
      }
  }
  function update(t, dt, a, breath, haste, shock, attack, lean, moving, cold) {
    const step = Math.min(0.08, dt),
      steps = Math.max(1, Math.ceil(step / 0.012)),
      h = step / steps
    for (const { joint, length, side, mode } of pendants) {
      const pend = joint.userData
      if (cold || pend.v == null) {
        pend.q = 0
        pend.v = 0
      }
      const gait = Math.sin(a * 2 - length * 3) * moving
      const target =
        -0.065 * lean + side * (0.047 * breath + 0.13 * gait + 0.19 * shock) + 0.034 * Math.cos(a) * moving
      const stiffness = 12.3 / length
      for (let i = 0; i < steps; i++) {
        pend.v += ((target - pend.q) * stiffness - pend.v * 3.4) * h
        pend.q += pend.v * h
      }
      if (mode === 'hang') {
        joint.rotation.z = pend.q - 0.59 * head.rotation.z
        joint.rotation.x = -0.72 * head.rotation.x - 0.23 * haste + 0.12 * gait
      } else if (mode === 'fan') {
        joint.rotation.x = 0.36 * pend.q + 0.12 * breath + 0.24 * attack
        joint.rotation.y = side * (0.16 * pend.q + 0.32 * attack)
      } else {
        joint.rotation.x = pend.q + 0.095 * gait + 0.23 * haste
        joint.rotation.z = 0.19 * pend.q
      }
    }
    if (lights.length) lamp.emissiveIntensity = (0.31 + haste * 0.55 + 0.45 * attack) * (1 - 0.9 * shock)
  }
  return update
}
