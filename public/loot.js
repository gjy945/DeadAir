import { contactShade } from './grounding.js'
import * as T from './vendor/three.module.min.js'
import { supplies, available } from './supplies.js'
import { len } from './levels.js'

export function furnish(scene, map, hand = false) {
  const metal = new T.MeshStandardMaterial({ color: 0x555551, metalness: 0.7, roughness: 0.38 })
  const rubber = new T.MeshStandardMaterial({ color: 0x292923, roughness: 0.71 })
  const brass = new T.MeshStandardMaterial({ color: 0xb89357, metalness: 0.36, roughness: 0.48 })
  const wrap = new T.MeshStandardMaterial({ color: 0x944631, roughness: 0.46 })
  const glass = new T.MeshStandardMaterial({ color: 0x4d6960, roughness: 0.2 })
  const enamel = new T.MeshStandardMaterial({ color: 0xe6d4b1, roughness: 0.52 })
  const glow = new T.MeshStandardMaterial({ color: 0xffeed1, emissive: 0xffbf65, emissiveIntensity: 0.68 })
  const props = (
    hand
      ? ['lamp', 'water', 'bar', 'clicker', 'flare'].map((kind, id) => ({ id, x: 0, z: 0, kind }))
      : supplies(map)
  ).map((o) => {
    const root = new T.Group()
    scene.add(root)
    root.position.set(o.x, 0, o.z)
    root.rotation.y = 0.47 * o.id + 0.35
    function part(geo, m, x, y, z, parent = root) {
      const n = new T.Mesh(geo, m)
      n.position.set(x, y, z)
      parent.add(n)
      return n
    }
    const box = (m, w, h, d, x, y, z) => part(new T.BoxGeometry(w, h, d), m, x, y, z)
    const tube = (m, r, b, h, y) => part(new T.CylinderGeometry(r, b, h, 24), m, 0, y, 0)
    // 旧中继箱作临时搁架。所有补给点都是非阻挡小物。
    if (!hand) {
      contactShade(root, 0, 0.005, 0, 0.76, 0.57, 0.49, 0, true)
      contactShade(root, 0, 0.552, 0, o.kind === 'bar' ? 0.31 : 0.21, 0.19, 0.5, 0, true)
      box(metal, 0.39, 0.51, 0.29, 0, 0.26, 0)
      box(rubber, 0.415, 0.052, 0.312, 0, 0.525, 0)
      for (let j = 0; j < 4; j++) box(rubber, 0.22, 0.009, 0.012, 0, 0.28 + j * 0.034, 0.149)
      box(brass, 0.26, 0.071, 0.012, 0, 0.175, 0.15)
      box(glow, 0.065, 0.014, 0.013, 0, 0.49, 0.158)
    }
    if (o.kind === 'lamp') {
      tube(rubber, 0.043, 0.048, 0.205, 0.66)
      tube(metal, 0.071, 0.043, 0.06, 0.78)
      tube(rubber, 0.074, 0.074, 0.038, 0.826)
      tube(glow, 0.067, 0.067, 0.005, 0.846)
      for (let j = 0; j < 7; j++) tube(j === 5 ? brass : metal, 0.048, 0.048, 0.008, 0.59 + j * 0.021)
      box(wrap, 0.026, 0.042, 0.015, 0, 0.731, 0.044)
    } else if (o.kind === 'water') {
      tube(glass, 0.061, 0.059, 0.2, 0.651)
      tube(glass, 0.024, 0.061, 0.052, 0.776)
      tube(enamel, 0.026, 0.026, 0.044, 0.817)
      tube(enamel, 0.062, 0.062, 0.084, 0.668)
      tube(wrap, 0.063, 0.063, 0.018, 0.695)
    } else if (o.kind === 'bar') {
      box(wrap, 0.212, 0.052, 0.082, 0, 0.583, 0)
      box(enamel, 0.093, 0.054, 0.085, 0, 0.584, 0)
    } else if (o.kind === 'flare') {
      tube(wrap, 0.026, 0.027, 0.242, 0.677)
      tube(glow, 0.019, 0.019, 0.035, 0.812)
      tube(metal, 0.028, 0.028, 0.03, 0.785)
    } else {
      part(new T.SphereGeometry(0.076, 16, 12), brass, 0, 0.638, 0).scale.z = 1.35
      part(new T.SphereGeometry(0.044, 16, 12), metal, 0, 0.708, 0.059)
      part(new T.TorusGeometry(0.034, 0.006, 8, 16), metal, 0, 0.696, -0.081)
      box(brass, 0.032, 0.015, 0.062, 0, 0.711, 0.116)
    }
    if (hand) {
      root.visible = false
      root.rotation.y = 0
      for (const n of root.children) n.position.y -= o.kind === 'bar' ? 0.59 : 0.642
      if (o.kind === 'lamp') {
        root.rotation.x = -Math.PI / 2
        root.scale.setScalar(0.85)
      }
      if (o.kind === 'bar') root.rotation.z = Math.PI / 2
    }
    return { root, o }
  })
  if (hand)
    return (kind, light) => {
      glow.emissiveIntensity = light ? 1.1 : 0.04
      for (const { o, root } of props) root.visible = o.kind === kind
    }
  return (p, s, t) => {
    glow.emissiveIntensity = 0.59 + 0.25 * Math.sin(t * 3)
    for (const { root, o } of props) root.visible = available(p, o, s.stage) && len(p, o) < 22
  }
}
