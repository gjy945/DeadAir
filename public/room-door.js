import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'
import * as T from './vendor/three.module.min.js'
import { matchOutput } from './optics.js'
import { bindRigid } from './skinning.js'
import { receiveRoomLight } from './grounding.js'

// 门框、门槛以及两扇门共用一套骨架。正 Z 指向屋内，猫眼和把手双面可见。
export function roomDoor(world, a, node, box, label) {
  const { room: r } = a,
    idx = world.map.idx,
    h = world.env.h
  const brass = 0x967b50,
    steel = 0x7d8680,
    wood = [0, 5, 7, 8].includes(idx),
    trim = wood ? 0x614938 : 0x535e59
  const tone = [
    0xa48d60, 0x737d6b, 0x88a29a, 0x777769, 0x89a297, 0xa68a67, 0x908360, 0x8e6246, 0x875641, 0x808579,
  ][idx]
  const faded = new T.Color(tone).multiplyScalar(0.81 + 0.075 * (r.index % 5)).getHex()
  const metal = wood ? brass : steel
  const sign = r.sector < 0 ? '0' + (r.index + 1) : String(r.sector + 1) + '0' + ((r.index % 2) + 1)
  const leaves = [],
    handles = []
  const cast = new T.MeshStandardMaterial({
    color: wood ? 0xb0915d : 0x9ca399,
    map: world.tex.Metal032,
    roughnessMap: world.tex['Metal032-arm'],
    normalMap: world.tex['Metal032-n'],
    normalScale: new T.Vector2(0.3, 0.3),
    roughness: 0.77,
    metalness: 0.69,
    envMapIntensity: 1.28,
  })
  cast.userData.cast = true
  const cylinder = new T.CylinderGeometry(1, 1, 1, 24)
  const disc = (parent, x, y, z, r, l) => {
    const m = new T.Mesh(cylinder, cast)
    m.scale.set(r, l, r)
    m.position.set(x, y, z)
    m.rotation.x = Math.PI * 0.5
    parent.add(m)
  }
  for (const side of [-1, 1]) {
    box(side * 1.015, 1.155, 0, 0.59, 2.31, 0.191, faded)
    box(side * 0.747, 1.16, 0, 0.078, 2.32, 0.24, trim)
    box(side * 1.265, 1.16, 0, 0.071, 2.32, 0.202, trim)
    box(side * 1.003, 0.123, 0, 0.56, 0.244, 0.21, trim)
    const leaf = new T.Group()
    leaf.position.set(side * 0.713, 0, 0)
    node.add(leaf)
    leaves.push(leaf)
    const mid = -side * 0.355
    box(mid, 1.146, 0, 0.701, 2.236, 0.071, faded, leaf)
    box(-side * 0.69, 1.15, 0, 0.025, 2.238, 0.086, trim, leaf)
    // 非对称企口压住两片之间的透光缝，门展开时随左扇一起转动。
    if (side < 0) box(0.715, 1.146, -0.041, 0.044, 2.239, 0.019, trim, leaf)
    for (const face of [-1, 1]) {
      if (wood) {
        for (const [y, height] of [
          [0.56, 0.68],
          [1.61, 1.01],
        ]) {
          box(mid, y, face * 0.041, 0.536, height, 0.018, trim, leaf)
          box(mid, y, face * 0.054, 0.496, height - 0.052, 0.013, faded, leaf)
          box(mid, y, face * 0.062, 0.445, height - 0.116, 0.008, tone, leaf)
        }
      } else {
        box(mid, 1.635, 0.043 * face, 0.402, 0.643, 0.024, trim, leaf)
        box(mid, 1.635, 0.059 * face, 0.354, 0.594, 0.015, 0x435451, leaf)
        for (let k = 0; k < 5; k++) box(mid, 1.402 + 0.113 * k, 0.07 * face, 0.35, 0.009, 0.01, 0x737e71, leaf)
        box(mid, 0.179, 0.045 * face, 0.662, 0.247, 0.014, metal, leaf)
        box(mid, 0.843, 0.051 * face, 0.678, 0.118, 0.026, trim, leaf)
      }
      const grip = -side * 0.591
      box(grip, 1.074, face * 0.07, 0.082, 0.267, 0.018, trim, leaf)
      box(grip, 1.074, face * 0.082, 0.073, 0.257, 0.009, cast, leaf)
      disc(leaf, grip, 1.114, 0.091 * face, 0.033, 0.013)
      disc(leaf, grip, 1.114, 0.121 * face, 0.018, 0.059)
      disc(leaf, grip, 1.01, 0.089 * face, 0.018, 0.009)
      box(grip, 1.007, 0.095 * face, 0.006, 0.018, 0.006, 0x251f17, leaf)
      for (const y of [0.96, 1.188]) {
        disc(leaf, grip, y, 0.09 * face, 0.0055, 0.005)
        box(grip, y, 0.093 * face, 0.008, 0.0015, 0.002, trim, leaf).rotation.z = y * 14
      }
      const lever = new T.Group()
      lever.position.set(grip, 1.114, 0.151 * face)
      leaf.add(lever)
      handles.push({ lever, side })
      const handle = new T.Mesh(new RoundedBoxGeometry(0.167, 0.033, 0.033, 3, 0.012), cast)
      handle.position.x = 0.06 * side
      lever.add(handle)
      for (const offset of [0.016, 0.024, 0.12, 0.128]) {
        const ring = new T.Mesh(new T.TorusGeometry(0.017, 0.00155, 7, 20), cast)
        ring.rotation.y = Math.PI * 0.5
        ring.position.x = offset * side
        lever.add(ring)
      }
    }
    for (const y of [0.28, 1.25, 2.021]) box(0, y, 0.051, 0.038, 0.123, 0.061, metal, leaf)
  }
  box(0, (h + 2.285) / 2, 0, 2.608, h - 2.282, 0.18, faded)
  box(0, 2.313, 0, 2.6, 0.093, 0.246, trim)
  box(0, 0.008, 0, 1.46, 0.015, 0.233, steel)
  box(0, 0.026, 0, 1.38, 0.014, 0.046, 0xfce4a5, node, true)
  // 房号只挂在门侧的固定墙板上，随门移动的部分和把手不变。
  box(-0.994, 1.524, -0.105, 0.33, 0.161, 0.038, trim)
  label(sign, -0.994, 1.524, -0.129, 0.31, 0.139, Math.PI, 0xe0d6b4, wood ? 0x4e3b2b : 0x354a42, node)
  bindRigid(node)
  // 蒙皮绑定时的顶点位于门框局部空间。沿木板真实尺寸展开，开门时污渍跟随门扇。
  matchOutput(node)
  receiveRoomLight(node, world.u)
  node.traverse((part) => {
    if (!part.isSkinnedMesh) return
    part.boundingSphere = new T.Sphere(new T.Vector3(0, h * 0.5, 0), Math.hypot(h * 0.5, 1.4))
    if (part.material.userData.cast) return
    const { position, uv } = part.geometry.attributes
    for (let n = 0; n < position.count; n++)
      uv.setXY(n, position.getX(n) * 0.73 + r.index * 0.371, position.getY(n) * 0.417 + idx * 0.149)
    const mat = part.material
    const finish = wood ? 'wood_table_001' : 'rusty_metal_04'
    mat.map = world.tex[finish]
    mat.normalMap = world.tex[finish + '-n']
    mat.normalScale.setScalar(wood ? 0.49 : 0.265)
    mat.roughness = wood ? 0.627 : 0.456
    mat.metalness = wood ? 0.03 : 0.213
    mat.customProgramCacheKey = () => 'room-door-v2-' + finish
    const previous = mat.onBeforeCompile
    mat.onBeforeCompile = (shader, renderer) => {
      previous.call(mat, shader, renderer)
      shader.uniforms.oldPaint = { value: world.tex.rusty_metal_04 }
      shader.fragmentShader =
        'uniform sampler2D oldPaint;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        vec3 finish=texture2D(map,vMapUv).rgb;
        vec3 fleck=texture2D(oldPaint,vMapUv*vec2(2.1,1.46)).rgb;
        ${wood ? 'diffuseColor.rgb*=clamp(.645+finish.r*1.41,.58,1.28);' : 'diffuseColor.rgb*=.82+.35*finish.g;'}
        float kick=1.-smoothstep(.08,.62,roomPoint.y);
        float chip=smoothstep(.13,.29,fleck.r-fleck.g);
        float hand=smoothstep(.72,1.,roomPoint.y)*(1.-smoothstep(1.13,1.24,roomPoint.y));
        diffuseColor.rgb*=.89+.249*fleck.g-.14*kick;
        diffuseColor.rgb=mix(diffuseColor.rgb,fleck*vec3(.4,.292,.219),chip*(.164+.55*kick+.227*hand));
      `,
        )
    }
  })
  let val
  return (p, s, t, dt) => {
    const target = +(s.doors || []).includes(a.number)
    val =
      val === undefined ? target : val + Math.sign(target - val) * Math.min(Math.abs(target - val), dt * 2.86)
    const depress = Math.sin(Math.PI * Math.min(1, val * 2)) * 0.42
    for (const { lever, side } of handles) lever.rotation.z = -side * depress
    const swing = val * val * (3 - 2 * val)
    leaves[0].rotation.y = -swing * 1.608
    leaves[1].rotation.y = swing * 1.608
  }
}
