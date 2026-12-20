import * as T from './vendor/three.module.min.js'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'

// 把每节完全随骨骼运动的零件烘进同一套蒙皮，顶点权重保持 1。
// 布、线缆、牙床等逐点变形的几何继续由物理更新。在阴影通道也只需提交一次整组顶点。
function surfaceKey(mat) {
  const channels = ['map', 'normalMap', 'roughnessMap', 'aoMap', 'metalnessMap', 'bumpMap']
  return [
    mat.side,
    mat.metalness,
    mat.roughness,
    mat.aoMapIntensity,
    mat.envMapIntensity,
    mat.normalScale.x,
    mat.normalScale.y,
    mat.bumpScale,
    mat.clearcoat || 0,
    mat.clearcoatRoughness || 0,
    ...channels.map((k) => mat[k]?.id ?? 0),
  ].join('/')
}

export function bindRigid(root, volatile = [], joints = []) {
  const skip = new Set(volatile)
  const movers = new Set(joints)
  const groups = new Map()
  const leaves = []
  root.traverse((m) => {
    if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || skip.has(m) || m.children.length) return
    const mat = m.material,
      geo = m.geometry
    if (!mat.isMeshStandardMaterial || mat.transparent || mat.emissive.getHex() !== 0) return
    if (
      !geo.index ||
      !geo.attributes.normal ||
      !geo.attributes.uv ||
      geo.attributes.position.usage !== T.StaticDrawUsage
    )
      return
    const k = surfaceKey(mat)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push(m)
    leaves.push(m)
  })
  root.updateWorldMatrix(true, true)
  const bones = [],
    index = new Map()
  const batch = []
  const skinColor = new T.Color()
  const inverse = new T.Matrix4().copy(root.matrixWorld).invert()
  const trs = new T.Matrix4()
  for (const list of groups.values()) {
    if (list.length < 2) continue
    const geos = []
    for (const m of list) {
      const joint = movers.has(m) ? m : m.parent
      if (!index.has(joint)) {
        index.set(joint, bones.length)
        bones.push(joint)
      }
      const pivot = index.get(joint)
      const g = m.geometry.clone()
      g.applyMatrix4(trs.multiplyMatrices(inverse, m.matrixWorld))
      const n = g.attributes.position.count
      const id = new T.Uint16BufferAttribute(new Uint16Array(n * 4), 4)
      const weight = new T.Float32BufferAttribute(new Float32Array(n * 4), 4)
      const col = new T.Float32BufferAttribute(new Float32Array(n * 3), 3)
      const v = g.attributes.color
      for (let k = 0; k < n; k++) {
        id.setX(k, pivot)
        weight.setX(k, 1)
        skinColor.copy(m.material.color)
        if (v && m.material.vertexColors) {
          skinColor.r *= v.getX(k)
          skinColor.g *= v.getY(k)
          skinColor.b *= v.getZ(k)
        }
        col.setXYZ(k, skinColor.r, skinColor.g, skinColor.b)
      }
      g.setAttribute('color', col)
      g.setAttribute('skinIndex', id)
      g.setAttribute('skinWeight', weight)
      geos.push(g)
    }
    const geometry = mergeGeometries(geos)
    for (const g of geos) g.dispose()
    if (!geometry) continue
    const mat = list[0].material.clone()
    mat.vertexColors = true
    mat.color.setRGB(1, 1, 1)
    for (const m of list) {
      if (movers.has(m)) m.visible = false
      else m.removeFromParent()
      m.geometry.dispose()
    }
    batch.push(new T.SkinnedMesh(geometry, mat))
  }
  if (!batch.length) return
  const skeleton = new T.Skeleton(bones)
  for (const mesh of batch) {
    root.add(mesh)
    mesh.bind(skeleton, root.matrixWorld)
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1.05, 0), 2.14)
  }
  root.userData.rig = { batches: batch.length, joints: bones.length, components: leaves.length }
}

// 中远景投影只需要轮廓。将外套、面罩和四肢绑到原骨架，影图一次提交。
// 贴近玩家时还原面具格栅、手指、衣料和悬挂物的精细阴影。
export function silhouette(root, rig) {
  const originals = []
  root.traverse((n) => {
    if (n.isMesh && n.layers.isEnabled(2)) originals.push(n)
  })
  const parts = [],
    bones = []
  root.updateWorldMatrix(true, true)
  const local = new T.Matrix4().copy(root.matrixWorld).invert()
  function part(joint, x, y, z, sx, sy, sz) {
    const g = new T.SphereGeometry(1, 10, 8)
    g.scale(sx, sy, sz)
    g.translate(x, y, z)
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(local, joint.matrixWorld))
    const n = g.attributes.position.count
    const id = new T.Uint16BufferAttribute(new Uint16Array(4 * n), 4)
    const weight = new T.Float32BufferAttribute(new Float32Array(4 * n), 4)
    for (let i = 0; i < n; i++) {
      id.setX(i, bones.length)
      weight.setX(i, 1)
    }
    g.setAttribute('skinIndex', id)
    g.setAttribute('skinWeight', weight)
    bones.push(joint)
    parts.push(g)
  }
  part(rig.spine, 0, 0.41, 0.054, 0.251, 0.417, 0.176)
  part(rig.spine, 0, 0.602, 0.047, 0.336, 0.132, 0.16)
  part(rig.body, 0, 0.79, -0.04, 0.251, 0.506, 0.192)
  part(rig.head, 0, 0.098, 0.05, rig.kind === 'light' ? 0.191 : 0.163, 0.209, 0.181)
  if (rig.kind === 'watch') part(rig.head, 0, -0.056, -0.007, 0.209, 0.29, 0.163)
  for (const side of [0, 1]) {
    part(rig.arms[side], 0, -0.256, 0, 0.079, 0.31, 0.085)
    part(rig.forearms[side], 0, -0.292, 0, 0.067, 0.327, 0.067)
    part(rig.hands[side], 0, -0.113, 0, 0.057, 0.141, 0.035)
    part(rig.legs[side], 0, -0.258, 0, 0.102, 0.31, 0.104)
    part(rig.shins[side], 0, -0.247, 0, 0.069, 0.295, 0.069)
  }
  const mesh = new T.SkinnedMesh(mergeGeometries(parts), new T.MeshDepthMaterial())
  parts.forEach((g) => g.dispose())
  root.add(mesh)
  mesh.bind(new T.Skeleton(bones), root.matrixWorld)
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1.1, 0), 1.85)
  mesh.layers.set(2)
  mesh.visible = false
  return (distance) => {
    const coarse = distance > (mesh.visible ? 3.1 : 3.65)
    if (coarse === mesh.visible) return
    for (const n of originals)
      if (coarse) n.layers.disable(2)
      else n.layers.enable(2)
    mesh.visible = coarse
  }
}
