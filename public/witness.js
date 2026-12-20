import * as T from './vendor/three.module.min.js'
import { crtSurface } from './security.js'
import { random } from './surfaces.js'
import { len } from './levels.js'
import { grain } from './notices.js'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'

// 监视器只使用关卡的虚拟相机，屏幕为带弧度的玻璃，显像按每秒九次扫描。
export function monitor(world, a, tools) {
  const { node, box, cyl, halo, mesh, wire } = tools
  const plate = 0x30322f,
    matte = 0x1f2220
  const panel = mesh(new RoundedBoxGeometry(0.863, 0.729, 0.486, 3, 0.064), 0, 1.534, 0.186, plate)
  panel.material.roughness = 0.53
  box(-0.062, 1.554, 0.431, 0.641, 0.485, 0.034, 0x090c0c)
  const image = crtSurface(world)
  image.position.set(-0.062, 1.554, 0.459)
  node.add(image)
  box(0, 1.152, 0.204, 0.959, 0.063, 0.534, 0x454547)
  for (const s of [-1, 1]) {
    box(s * 0.336, 1.016, 0.032, 0.04, 0.305, 0.09, plate)
    box(s * 0.336, 1.002, 0.219, 0.04, 0.43, 0.043, plate).rotation.x = 0.948
  }
  const lens = mesh(new RoundedBoxGeometry(0.324, 0.215, 0.256, 2, 0.021), 0.133, world.env.h - 0.24, 0.237, 0x94947e)
  lens.rotation.x = 0.628
  const iris = cyl(0.133, world.env.h - 0.307, 0.35, 0.072, 0.17, matte, 23)
  iris.rotation.x = Math.PI / 2 + 0.628
  const glass = cyl(0.133, world.env.h - 0.355, 0.414, 0.049, 0.016, 0x1e3034, 23)
  glass.rotation.x = iris.rotation.x
  box(0.133, world.env.h - 0.09, 0.13, 0.049, 0.171, 0.051, plate)
  for (let j = 0; j < 13; j++) box(0.324, 1.582 + j * 0.016, 0.441, 0.115, 0.007, 0.019, matte)
  for (let j = 0; j < 2; j++) cyl(0.322, 1.386 + j * 0.117, 0.442, 0.042, 0.058, 0x535449).rotation.x = Math.PI / 2
  wire(
    [
      [-0.391, 1.368, 0.161],
      [-0.55, 1.252, 0.106],
      [-0.596, 0.799, 0.045],
      [-0.68, 0.623, 0.032],
      [-0.788, 0.672, 0.031],
      [-0.807, 0.927, 0.012],
    ],
    0.014,
    matte,
  )
  box(-0.807, 0.955, 0.013, 0.151, 0.15, 0.059, 0x817c66)
  const lamp = box(0.266, 1.262, 0.437, 0.043, 0.021, 0.014, 0x80d2ae, node, true)
  const glow = halo(-0.046, 1.572, 0.462, 0xaeefcb, 0.98, 0.79)
  return (player, state, t) => {
    world.circuit.offer(a, image, player, state, t)
    lamp.visible = t % 1.83 < 1.51 && !(state.blackout > 0.1)
    glow.material.opacity = lamp.visible ? 0.093 : 0.023
  }
}

export function cardiograph(world, a, tools) {
  const { node, box, cyl, wire, mesh, halo } = tools
  const casing = 0x827e68
  mesh(new RoundedBoxGeometry(0.73, 0.512, 0.238, 2, 0.043), 0, 1.629, 0.101, casing)
  box(-0.052, 1.651, 0.221, 0.526, 0.359, 0.021, 0x11201b)
  const canvas = document.createElement('canvas')
  canvas.width = 448
  canvas.height = 288
  const c = canvas.getContext('2d'),
    tex = new T.CanvasTexture(canvas)
  tex.minFilter = T.LinearFilter
  tex.generateMipmaps = false
  tex.colorSpace = T.SRGBColorSpace
  const screen = mesh(new T.PlaneGeometry(0.493, 0.324), -0.052, 1.653, 0.235, new T.MeshBasicMaterial({ map: tex }))
  screen.material.toneMapped = false
  for (let i = 0; i < 5; i++) box(0.279, 1.768 - 0.065 * i, 0.226, 0.061, 0.036, 0.012, i === 4 ? 0x973928 : 0x3d453f)
  for (const k of [-1, 1]) {
    const x = 0.125 * k
    cyl(x, 1.357, 0.108, 0.031, 0.067, 0x3b4041)
    wire(
      [
        [x, 1.36, 0.108],
        [x * 1.012, 1.27, 0.109],
        [0.414 * k, 0.644, 0.08],
        [0.61 * k, 0.61, 0.068],
        [0.744 * k, 1.084, 0.031],
      ],
      0.009,
      k === 1 ? 0x5e5144 : 0x33322d,
    )
  }
  const ghost = halo(-0.039, 1.633, 0.249, 0x41dea1, 0.972, 0.697)
  let last = -1
  return (player, s, t) => {
    const distance = len(a, player)
    if (t - last < (distance > 8 ? 0.27 : 0.065)) return
    last = t
    const dead = player.down > 0 || s.blackout > 0.1 || distance < 1.4
    const hz = dead ? 0 : 62 + Math.floor(Math.sin(t * 0.68) * 2) + Math.floor((1 - player.stamina) * 51)
    c.fillStyle = '#041310'
    c.fillRect(0, 0, 448, 288)
    c.strokeStyle = '#113528'
    c.lineWidth = 1
    c.beginPath()
    for (let i = 0; i < 453; i += 19) {
      c.moveTo(i, 0)
      c.lineTo(i, 288)
      c.moveTo(0, i)
      c.lineTo(448, i)
    }
    c.stroke()
    c.fillStyle = '#94d79d'
    c.font = 'bold 24px monospace'
    c.fillText('ECG   II    x 1', 12, 39)
    c.font = 'bold 56px monospace'
    c.fillText(dead ? '--' : String(hz), 343, 67)
    for (let i = 0; i < 2; i++) {
      c.beginPath()
      for (let x = 0; x < 448; x++) {
        const u = (x / 139 + t * (hz / 62)) % 1
        const bell = (m, width) => Math.exp(-(((u - m) / width) ** 2))
        const pulse = i
          ? 0.21 * Math.sin(t + x * 0.024)
          : 0.175 * bell(0.14, 0.044) -
            0.205 * bell(0.325, 0.018) +
            1.09 * bell(0.37, 0.012) -
            0.358 * bell(0.41, 0.032) +
            0.25 * bell(0.7, 0.11)
        const y = 145 + 82 * i - (dead ? 0 : pulse * 72) + 0.76 * Math.sin(x * 0.93 + t)
        if (x === 0) c.moveTo(x, y)
        else c.lineTo(x, y)
      }
      c.lineWidth = 3
      c.strokeStyle = dead ? '#e78c67' : i ? '#85b9c9' : '#86ed92'
      c.stroke()
    }
    ghost.material.opacity = dead ? 0.045 : 0.123
    ghost.material.color.setHex(dead ? 0xc84f2b : 0x4ad283)
    tex.needsUpdate = true
  }
}

// 金箔墙布在眼角鼓起。脸是位移后的真实曲面，瞳孔单独转动，贴近后整块布面又变平。
export function imprint(world, a, tools) {
  const { node, box, mesh } = tools
  const canvas = document.createElement('canvas')
  canvas.width = 496
  canvas.height = 712
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.fillStyle = '#71362c'
  c.fillRect(0, 0, 496, 712)
  c.strokeStyle = '#bf8540'
  for (let v = -1; v < 10; v++)
    for (let u = -1; u < 8; u++) {
      c.save()
      c.translate(78 * u + (v % 2) * 39, 86 * v)
      c.lineWidth = 1.8
      for (const sign of [-1, 1]) {
        c.save()
        c.scale(sign, 1)
        c.beginPath()
        c.moveTo(0, -39)
        c.bezierCurveTo(31, -23, 19, 5, 6, 1)
        c.bezierCurveTo(-2, -14, 23, -14, 9, 16)
        c.bezierCurveTo(18, 1, 24, 21, 0, 39)
        c.stroke()
        c.beginPath()
        c.ellipse(7, 18, 3, 8, 0.53, 0, Math.PI * 2)
        c.stroke()
        c.restore()
      }
      c.restore()
    }
  let offset = 1 + a.id
  grain(
    canvas,
    () => {
      offset = (offset * 48271) % 2147483647
      return offset / 2147483647
    },
    28,
  )
  const cloth = new T.CanvasTexture(canvas)
  cloth.colorSpace = T.SRGBColorSpace
  const w = 0.782,
    h = 1.118
  const geo = new T.PlaneGeometry(w, h, 100, 128)
  const pos = geo.attributes.position
  const colors = new T.Float32BufferAttribute(new Float32Array(pos.count * 3), 3)
  const lift = new Float32Array(pos.count)
  const darkness = new Float32Array(pos.count)
  const taper = Math.sin(a.i * 1.61) * 0.11
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 3.69,
      y = pos.getY(i) * 3.3 + taper * x
    const r = (x / (0.86 + 0.151 * y)) ** 2 + (0.813 * y) ** 2
    const cheek = Math.abs(x) - 0.48
    const bell = (x, y) => Math.exp(-(x * x + y * y))
    const eye = bell((Math.abs(x) - 0.347) / 0.196, (y - 0.148) / 0.114)
    const jaw = bell(x / 0.248, (y + 0.493) / 0.058)
    const z =
      0.103 * Math.max(0, 1 - r) ** 1.15 +
      0.009 * bell(x / 0.68, (y - 0.466) / 0.52) +
      0.045 * bell(x / 0.108, (y + 0.05) / 0.311) +
      0.019 * bell(cheek / 0.247, (y + 0.146) / 0.241) +
      0.015 * bell(x / 0.255, (y + 0.732) / 0.148) -
      0.042 * eye -
      0.023 * jaw
    lift[i] = z
    darkness[i] = 1 - 0.861 * eye - 0.75 * jaw
    colors.setXYZ(i, 1, 1, 1)
  }
  geo.setAttribute('color', colors)
  pos.setUsage(T.DynamicDrawUsage)
  const fabric = new T.MeshStandardMaterial({
    vertexColors: true,
    map: cloth,
    metalness: 0.13,
    roughness: 0.701,
    normalMap: world.tex['denim_fabric_05-n'],
    normalScale: new T.Vector2(0.29, 0.35),
  })
  const height = 1.581
  mesh(geo, 0, height, 0.032, fabric)
  box(0, height, 0.011, w + 0.044, h + 0.042, 0.032, 0x472b17)
  for (const sign of [-1, 1]) {
    box(sign * (w / 2 + 0.006), height, 0.032, 0.023, h + 0.067, 0.036, 0xb18041)
    box(0, height + sign * (h / 2 + 0.009), 0.032, w + 0.043, 0.026, 0.036, 0xb18041)
  }
  const eyes = []
  for (const sign of [-1, 1]) {
    const eye = mesh(new T.SphereGeometry(1, 17, 12), sign * 0.096, height + 0.045, 0.105, 0x0e0b0a)
    eye.scale.set(0.029, 0.008, 0.016)
    const dot = mesh(new T.SphereGeometry(0.0037, 10, 8), sign * 0.092, height + 0.045, 0.123, 0xdbc988, node, true)
    eyes.push({ eye, dot, sign })
  }
  let morph = 0,
    last = -1
  return (player, state, t, dt) => {
    const dx = a.x - player.x,
      dz = a.z - player.z,
      d = Math.hypot(dx, dz)
    if (t - last < (d > 9 ? 0.21 : 0.038)) return
    const f = -(dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw)) / Math.max(0.1, d)
    const side = (dz * a.dx - dx * a.dz) / Math.max(0.5, d)
    const target = d < 7.5 && d > 1.25 && f > 0.14 && f < 0.988 ? 1 : 0
    const step = Math.max(0, Math.min(0.22, t - last))
    morph += (target - morph) * (1 - Math.exp(-(target ? 3.1 : 5.26) * step))
    last = t
    for (const { eye, dot, sign } of eyes) {
      eye.visible = dot.visible = morph > 0.76
      eye.position.z = 0.042 + morph * 0.059
      dot.position.z = eye.position.z + 0.0156
      dot.position.x = eye.position.x + 0.009 * side
      dot.position.y = eye.position.y + 0.002 * Math.sin(t * 2.38 + sign)
    }
    if (!target && morph < 0.001 && pos.getZ(6400) < 0.0004) return
    for (let i = 0; i < pos.count; i++) {
      pos.setZ(i, lift[i] * morph)
      const l = 1 - (1 - darkness[i]) * morph
      colors.setXYZ(i, l, l, l)
    }
    pos.needsUpdate = colors.needsUpdate = true
    geo.computeVertexNormals()
  }
}

export function straySwitch(world, a, { node, box, cyl, wire, mesh }) {
  const dark = 0x312f2c
  box(0, 1.266, 0.061, 0.219, 0.344, 0.059, 0x76776d)
  box(0, 1.277, 0.096, 0.11, 0.16, 0.029, dark)
  const pull = box(0.002, 1.278, 0.121, 0.069, 0.082, 0.122, 0xcac8ad)
  pull.rotation.x = 0.42
  for (const sign of [-1, 1]) cyl(0, 1.266 + 0.126 * sign, 0.093, 0.014, 0.017, dark, 8).rotation.x = Math.PI / 2
  wire(
    [
      [0, 1.42, 0.047],
      [0, 1.72, 0.046],
      [-0.04, 1.953, 0.044],
      [-0.17, 2.21, 0.041],
      [-0.18, world.env.h, 0.037],
    ],
    0.014,
    dark,
  )
  const paper = document.createElement('canvas')
  paper.width = 480
  paper.height = 294
  const c = paper.getContext('2d', { willReadFrequently: true })
  c.fillStyle = '#d8cba5'
  c.fillRect(0, 0, 480, 294)
  c.font = 'bold 40px "KaiTi","Noto Serif CJK SC",serif'
  c.fillStyle = '#302e31'
  c.rotate(-0.046)
  c.fillText('劳驾。', 44, 86)
  c.fillText('替我把灯打开。', 46, 151)
  c.fillText('我摸不到了。', 113, 231)
  let k = 0
  grain(paper, () => random(a.id, ++k), 37)
  const texture = new T.CanvasTexture(paper)
  texture.colorSpace = T.SRGBColorSpace
  const memo = mesh(
    new T.PlaneGeometry(0.484, 0.293, 3, 5),
    0.311,
    1.591,
    0.101,
    new T.MeshStandardMaterial({
      map: texture,
      emissiveMap: texture,
      emissive: 0xfff2d9,
      emissiveIntensity: 0.523,
      roughness: 0.79,
    }),
  )
  memo.rotation.z = -0.115
  box(0.373, 1.719, 0.109, 0.078, 0.04, 0.009, 0x867758)
  return (p, s, t, dt) => {
    pull.rotation.x += ((p.deaf > 0 ? -0.4 : 0.42) - pull.rotation.x) * Math.min(1, dt * 16)
  }
}
