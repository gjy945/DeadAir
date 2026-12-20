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
  const leaves = []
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
      box(grip, 1.078, face * 0.073, 0.077, 0.279, 0.019, metal, leaf)
      box(grip, 1.114, face * 0.113, 0.04, 0.046, 0.099, trim, leaf)
      box(grip + side * 0.064, 1.114, face * 0.16, 0.159, 0.036, 0.034, metal, leaf)
      box(grip, 1.009, face * 0.087, 0.014, 0.034, 0.011, 0x382e21, leaf)
    }
    for (const y of [0.28, 1.25, 2.021]) box(0, y, 0.051, 0.038, 0.123, 0.061, metal, leaf)
  }
  box(0, (h + 2.285) / 2, 0, 2.608, h - 2.282, 0.18, faded)
  box(0, 2.313, 0, 2.6, 0.093, 0.246, trim)
  box(0, 0.008, 0, 1.46, 0.015, 0.233, steel)
  box(0, 0.026, 0, 1.38, 0.014, 0.046, 0xfce4a5, node, true)
  box(0, 2.56, -0.104, 1.26, 0.266, 0.042, trim)
  label(
    sign + '   ' + r.name,
    0,
    2.56,
    -0.132,
    1.22,
    0.238,
    Math.PI,
    0xe0d6b4,
    wood ? 0x4e3b2b : 0x354a42,
    node,
  )
  label(r.memo, 0, 2.55, 0.114, 1.13, 0.202, 0, 0x53493a, 0xc8bb99, node)
  bindRigid(node)
  // 蒙皮绑定时的顶点位于门框局部空间。沿木板真实尺寸展开，开门时污渍跟随门扇。
  matchOutput(node)
  receiveRoomLight(node, world.u)
  node.traverse((part) => {
    if (!part.isSkinnedMesh) return
    const { position, uv } = part.geometry.attributes
    for (let n = 0; n < position.count; n++)
      uv.setXY(n, position.getX(n) * 0.73 + r.index * 0.371, position.getY(n) * 0.417 + idx * 0.149)
    const mat = part.material
    mat.map = world.tex.rusty_metal_04
    mat.normalMap = world.tex['rusty_metal_04-n']
    mat.normalScale.setScalar(wood ? 0.129 : 0.177)
    mat.roughness = wood ? 0.627 : 0.456
    mat.metalness = wood ? 0.03 : 0.213
    mat.customProgramCacheKey = () => 'room-door-v1'
    const previous = mat.onBeforeCompile
    mat.onBeforeCompile = (shader, renderer) => {
      previous.call(mat, shader, renderer)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        vec3 fleck=texture2D(map,vMapUv).rgb;
        float kick=1.-smoothstep(.08,.62,roomPoint.y);
        float chip=smoothstep(.13,.29,fleck.r-fleck.g);
        float hand=smoothstep(.72,1.,roomPoint.y)*(1.-smoothstep(1.13,1.24,roomPoint.y));
        diffuseColor.rgb*=.89+.249*fleck.g-.14*kick;
        diffuseColor.rgb=mix(diffuseColor.rgb,fleck*vec3(.4,.292,.219),chip*(.098+.479*kick+.132*hand));
      `,
      )
    }
    part.boundingSphere = new T.Sphere(new T.Vector3(0, h * 0.5, 0), Math.hypot(h * 0.5, 1.4))
  })
  let val
  return (p, s, t, dt) => {
    const target = +(s.doors || []).includes(a.number)
    val =
      val === undefined ? target : val + Math.sign(target - val) * Math.min(Math.abs(target - val), dt * 2.86)
    const swing = val * val * (3 - 2 * val)
    leaves[0].rotation.y = -swing * 1.608
    leaves[1].rotation.y = swing * 1.608
  }
}
