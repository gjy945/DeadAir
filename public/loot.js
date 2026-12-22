import { floorAt } from './aftermath.js'
import { contactShade } from './grounding.js'
import * as T from './vendor/three.module.min.js'
import { supplies, available } from './supplies.js'
import { len } from './levels.js'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'

// 包装在手中与货架上共用印版。印刷、纸纤维和折线留在道具自身的 UV 空间。
function printStock(title, small, color, foil = false) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const c = canvas.getContext('2d')
  c.fillStyle = foil ? '#843f2b' : '#dfcc9f'
  c.fillRect(0, 0, 1024, 256)
  c.fillStyle = color
  for (const y of [12, 23, 224, 235]) c.fillRect(0, y, 1024, y % 2 ? 3 : 6)
  c.textAlign = 'center'
  c.font = 'bold 86px "SimSun",serif'
  c.fillText(title, 512, 139, 540)
  c.font = 'bold 30px "SimSun",serif'
  c.fillText(small, 512, 195, 550)
  for (let i = 0; i < 28; i++) c.fillRect(832 + i * 4, 72, 1 + ((i * 7) % 3), 106)
  c.font = 'bold 23px monospace'
  c.fillText('98-10-17', 888, 204)
  c.strokeStyle = color
  c.lineWidth = 5
  c.beginPath()
  c.arc(127, 128, 66, 0, 2 * Math.PI)
  c.stroke()
  c.font = 'bold 74px serif'
  c.fillText('局', 127, 151)
  let seed = 98
  const r = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  for (let i = 0; i < 26000; i++) {
    c.fillStyle = i % 3 ? '#2d190f21' : '#fff6cb3b'
    c.fillRect(r() * 1024, r() * 256, r() * 4, r() * 2.6)
  }
  const map = new T.CanvasTexture(canvas)
  map.anisotropy = 8
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshStandardMaterial({ map, roughness: foil ? 0.39 : 0.79, metalness: foil ? 0.24 : 0 })
}

// 把瓶盖压纹、卷边、铆钉等小件按材质合批。
function packParts(root) {
  const groups = new Map()
  for (const m of root.children) {
    if (!m.isMesh || m.material.transparent || m.children.length || !m.geometry.index) continue
    if (!groups.has(m.material)) groups.set(m.material, [])
    groups.get(m.material).push(m)
  }
  for (const [mat, parts] of groups) {
    if (parts.length < 2) continue
    const geo = mergeGeometries(
      parts.map((m) => {
        m.updateMatrix()
        return m.geometry.applyMatrix4(m.matrix)
      }),
    )
    for (const m of parts) {
      root.remove(m)
      m.geometry.dispose()
    }
    root.add(new T.Mesh(geo, mat))
  }
}

export function furnish(scene, map, hand = false, lantern) {
  const metal = new T.MeshStandardMaterial({
    color: 0x83827b,
    metalness: 0.72,
    roughness: 0.31,
    envMapIntensity: 1.32,
  })
  const rubber = new T.MeshStandardMaterial({ color: 0x323431, roughness: 0.59 })
  const brass = new T.MeshStandardMaterial({ color: 0xb89357, metalness: 0.36, roughness: 0.48 })
  const wrap = new T.MeshStandardMaterial({ color: 0x944631, roughness: 0.46 })
  const glass = new T.MeshStandardMaterial({ color: 0x34554b, roughness: 0.276, metalness: 0.12 })
  const enamel = new T.MeshStandardMaterial({ color: 0xd5c9ab, roughness: 0.49 })
  const glow = new T.MeshStandardMaterial({ color: 0xffeed1, emissive: 0xffbf65, emissiveIntensity: 0.68 })
  const label = printStock('杏 仁 水', '市 话 局 供 应 站   ·   350 mL', '#743928')
  const wrapper = printStock('压 缩 口 粮', '花 生    •    麦 芽    /    75 g', '#efd69f', true)
  const safety = printStock('应 急 信 号', '折弯启用   98 型   /   内供', '#623e31')
  for (const mat of [metal, brass, rubber, enamel, wrap, glass, label, wrapper, safety]) {
    mat.userData.patina =
      mat === brass || mat === metal ? 1 : mat === wrapper || mat === label || mat === safety ? 2 : 3
  }
  const props = (
    hand
      ? ['lamp', 'water', 'bar', 'clicker', 'flare'].map((kind, id) => ({ id, x: 0, z: 0, kind }))
      : supplies(map)
  ).map((o) => {
    const root = new T.Group()
    scene.add(root)
    root.position.set(o.x, o.baseY || 0, o.z)
    root.rotation.y = 0.47 * o.id + 0.35
    function part(geo, m, x, y, z, parent = root) {
      const n = new T.Mesh(geo, m)
      n.position.set(x, y, z)
      parent.add(n)
      return n
    }
    const box = (m, w, h, d, x, y, z) => part(new T.BoxGeometry(w, h, d), m, x, y, z)
    const tube = (m, r, b, h, y) => part(new T.CylinderGeometry(r, b, h, hand ? 64 : 24), m, 0, y, 0)
    // 箱体由场景实例绘制。拾取后只移走道具和它投在箱盖上的阴影。
    if (!hand && (map.shaft || map.l.sewer || map.l.springs || map.l.garden || map.l.karst || map.l.deep || map.l.island || map.l.coast || map.l.court || map.l.aerie || map.l.summit || map.l.desert || map.l.airport)) {
      root.position.y -= 0.55
      contactShade(root, 0, 0.553, 0, 0.33, 0.23, 0.52, 0, true)
    } else if (!hand) {
      contactShade(root, 0, 0.552, 0, o.kind === 'bar' || o.kind === 'lamp' ? 0.31 : 0.21, 0.19, 0.52, 0, true)
      if (map.idx !== 2) {
        const floorShadow = new T.Group()
        floorShadow.position.copy(root.position)
        floorShadow.rotation.y = root.rotation.y
        contactShade(floorShadow, 0, 0.005, 0, 0.843, 0.68, 0.64, 0, true)
        scene.add(floorShadow)
      }
    }
    const pedestal = root.children.length
    if (o.kind === 'lamp') {
      // 同一盏旧巡检灯。玻璃朝局部 +Z，提梁中心距底座 10.4 厘米。
      const model = lantern.clone()
      if (hand)
        model.traverse((n) => {
          if (!n.material) return
          n.material = n.material.clone()
          if (!n.material.transparent) {
            n.material.color.multiplyScalar(0.76)
            n.material.normalScale.setScalar(1.36)
            n.material.envMapIntensity = 0.76
          }
        })
      model.rotation.y = hand ? Math.PI : Math.PI / 2
      model.position.set(0, hand ? 0.642 - 0.104 : 0.552, hand ? -0.036 : 0)
      root.add(model)
      const bulb = part(new T.CircleGeometry(0.032, 32), glow, 0, 0.106, 0.144, model)
      bulb.renderOrder = 1
    } else if (o.kind === 'water') {
      const profile = [
        [0, 0.551],
        [0.048, 0.551],
        [0.053, 0.553],
        [0.056, 0.559],
        [0.056, 0.581],
        [0.055, 0.59],
        [0.055, 0.723],
        [0.056, 0.731],
        [0.055, 0.749],
        [0.051, 0.758],
        [0.028, 0.784],
        [0.024, 0.793],
        [0.024, 0.818],
        [0, 0.818],
      ]
      part(
        new T.LatheGeometry(
          profile.map(([x, y]) => new T.Vector2(x, y)),
          48,
        ),
        glass,
        0,
        0,
        0,
      )
      for (const y of [0.564, 0.57, 0.745, 0.751])
        part(new T.TorusGeometry(y > 0.74 ? 0.0545 : 0.0558, 0.00118, 9, 72), glass, 0, y, 0).rotation.x =
          Math.PI / 2
      tube(enamel, 0.025, 0.026, 0.035, 0.818)
      for (let k = 0; k < 36; k++) {
        const a = (k * Math.PI) / 18
        box(enamel, 0.0019, 0.026, 0.002, 0.0258 * Math.sin(a), 0.82, 0.0258 * Math.cos(a)).rotation.y = a
      }
      for (const [r, y, m] of [
        [0.025, 0.796, wrap],
        [0.055, 0.739, glass],
        [0.055, 0.576, glass],
        [0.024, 0.832, enamel],
      ]) {
        part(new T.TorusGeometry(r, 0.0027, 8, 48), m, 0, y, 0).rotation.x = Math.PI / 2
      }
      part(new T.CylinderGeometry(0.0567, 0.0567, 0.118, 96, 1, true), label, 0, 0.674, 0).rotation.y =
        Math.PI - 0.51
    } else if (o.kind === 'bar') {
      part(new RoundedBoxGeometry(0.184, 0.043, 0.076, 3, 0.011), wrap, 0, 0.578, 0)
      for (const side of [-1, 1]) {
        for (let k = 0; k < 17; k++) {
          const z = (k - 8) * 0.0045
          box(
            wrap,
            0.027,
            0.0045,
            0.0048,
            side * (0.098 + 0.001 * (k % 2)),
            0.578 + 0.001 * Math.cos(k),
            z,
          ).rotation.z = side * 0.063
        }
        box(wrap, 0.006, 0.006, 0.077, side * 0.094, 0.578, 0)
      }
      const pack = part(new T.PlaneGeometry(0.166, 0.064, 28, 8), wrapper, 0, 0.6, 0)
      const v = pack.geometry.attributes.position
      for (let i = 0; i < v.count; i++) v.setZ(i, 0.0008 + 0.00067 * Math.sin(v.getX(i) * 271 + v.getY(i) * 42))
      pack.geometry.computeVertexNormals()
      pack.rotation.x = -Math.PI / 2
      part(new T.PlaneGeometry(0.16, 0.037), wrapper, 0, 0.578, 0.0384)
    } else if (o.kind === 'flare') {
      tube(wrap, 0.024, 0.025, 0.232, 0.677)
      tube(glow, 0.018, 0.019, 0.048, 0.817)
      tube(metal, 0.027, 0.027, 0.025, 0.785)
      for (let j = 0; j < 6; j++) tube(rubber, 0.026, 0.026, 0.004, 0.569 + j * 0.011)
      tube(metal, 0.022, 0.022, 0.009, 0.843)
      tube(rubber, 0.02, 0.02, 0.004, 0.846)
      part(new T.CylinderGeometry(0.0254, 0.0254, 0.084, 40, 1, true), safety, 0, 0.726, 0).rotation.y =
        Math.PI - 0.55
      part(new T.TorusGeometry(0.016, 0.0024, 8, 24), metal, 0, 0.862, 0)
      box(metal, 0.01, 0.065, 0.007, 0, 0.761, 0.029)
    } else {
      part(new T.SphereGeometry(0.068, 32, 24), brass, 0, 0.631, 0).scale.set(0.88, 1.04, 1.48)
      part(new T.SphereGeometry(0.045, 32, 24), metal, 0, 0.703, 0.059)
      const bill = part(new T.ConeGeometry(0.017, 0.049, 5), brass, 0, 0.696, 0.119)
      bill.rotation.x = Math.PI / 2
      for (const side of [-1, 1]) {
        const x = side * 0.042
        for (const [y, z, r] of [
          [0.714, 0.067, 0.009],
          [0.643, -0.008, 0.011],
          [0.645, 0.026, 0.004],
        ]) {
          const mount = part(
            new T.TorusGeometry(r, 0.0017, 8, 26),
            brass,
            side * (y > 0.7 ? 0.043 : 0.064),
            y,
            z,
          )
          mount.rotation.y = Math.PI * 0.5
        }
        for (let j = 0; j < 10; j++) {
          const a = (j + 0.5) * 0.245 - 0.94
          const rivet = part(
            new T.SphereGeometry(0.00185, 10, 8),
            brass,
            side * 0.061,
            0.641 + 0.029 * Math.sin(a),
            -0.015 + 0.052 * Math.cos(a),
          )
          rivet.scale.x = 0.9
        }
        part(new T.SphereGeometry(0.009, 12, 8), brass, x, 0.714, 0.067)
        part(new T.SphereGeometry(0.006, 12, 8), rubber, x * 1.11, 0.714, 0.068)
        part(new T.SphereGeometry(0.046, 24, 14), metal, x, 0.641, -0.015).scale.set(0.46, 0.97, 1.85)
        for (let k = 0; k < 5; k++) {
          const feather = part(
            new T.SphereGeometry(0.021, 16, 10),
            brass,
            side * (0.063 - 0.0017 * Math.abs(2 - k)),
            0.617 + 0.011 * k,
            -0.041,
          )
          feather.scale.set(0.33, 0.243, 2.87)
          feather.rotation.x = 0.08 * (k - 2)
        }
        part(new T.TorusGeometry(0.015, 0.0035, 8, 20), brass, 0.065, 0.642 + side * 0.014, -0.017).rotation.y =
          Math.PI / 2
        box(brass, 0.024, 0.008, 0.058, side * 0.023, 0.555, 0.014)
      }
      part(new T.TorusGeometry(0.026, 0.005, 10, 24), metal, 0, 0.696, -0.081)
      tube(brass, 0.013, 0.015, 0.02, 0.688)
    }
    const product = new T.Group()
    product.add(...root.children.slice(pedestal))
    if (o.kind !== 'lamp') packParts(product)
    if (hand) root.add(...product.children.slice())
    else root.add(product)
    if (hand) {
      root.visible = false
      root.rotation.y = 0
      for (const n of root.children) n.position.y -= o.kind === 'bar' ? 0.59 : 0.642
      if (o.kind === 'water') {
        root.scale.setScalar(0.723)
        root.position.set(-0.019, 0.009, -0.011)
      } else if (o.kind === 'bar') {
        root.rotation.z = Math.PI / 2
        root.position.set(-0.029, 0.016, -0.008)
      } else if (o.kind === 'flare') {
        root.position.set(-0.017, 0, -0.006)
      } else if (o.kind === 'clicker') {
        root.rotation.y = -1.87
        root.scale.setScalar(0.611)
        root.position.set(-0.015, 0.017, -0.022)
      }
    }
    return { root, o, product }
  })
  if (hand)
    return (kind, light) => {
      glow.emissiveIntensity = light ? 1.1 : 0.04
      for (const { o, root } of props) root.visible = o.kind === kind
    }
  const lost = new Map()
  return (p, s, t) => {
    const items = s.drops || []
    for (const [id, obj] of lost)
      if (!items.some((item) => item.id === id)) {
        obj.removeFromParent()
        lost.delete(id)
      }
    for (const o of items) {
      if (!lost.has(o.id)) {
        const obj = props.find((p) => p.o.kind === o.kind).product.clone()
        obj.name = 'salvage'
        obj.position.set(o.x, floorAt(map, o) - 0.545, o.z)
        obj.rotation.y = o.slot * 2.4
        scene.add(obj)
        lost.set(o.id, obj)
      }
      lost.get(o.id).visible = len(p, o) < 30
    }
    glow.emissiveIntensity = 0.59 + 0.25 * Math.sin(t * 3)
    for (const { root, o } of props) root.visible = available(p, o, s.stage) && len(p, o) < 22
  }
}
