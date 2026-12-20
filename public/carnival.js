import * as T from './vendor/three.module.min.js'
import { grain } from './notices.js'
import { rng } from './districts.js'
import { layers } from './layers.js'

const bills = [
  '最后一通电话',
  '路过变电所',
  '无风的夏天',
  '深夜代驾',
  '陪床时请关门',
  '请签收这张白纸',
  '盲井',
  '空房还在亮灯',
  '别等散场',
  '没有灯的海',
]
export async function billPhotos() {
  if (globalThis.photographing) return []
  const picked = [1, 3, 1, 7, 2, 6, 0, 2, 0, 5]
  return Promise.all(
    picked.map(async (key, i) => {
      const img = new Image()
      img.src = '/prints/' + i + '-' + key + '.jpg'
      try {
        await img.decode()
        return img
      } catch {
        return null
      }
    }),
  )
}
function artwork(world, a, k) {
  const rngNext = rng(a.id * 914 + 914)
  const canvas = document.createElement('canvas')
  canvas.width = 490
  canvas.height = 720
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.fillStyle = '#dbbd80'
  c.fillRect(0, 0, 490, 720)
  const ink = ['#642018', '#282e2f', '#284f4d', '#492c23'][k % 4]
  c.fillStyle = ink
  c.fillRect(14, 14, 462, 692)
  c.strokeStyle = '#d3b67f'
  c.lineWidth = 2.5
  c.strokeRect(23, 23, 444, 674)
  c.save()
  c.beginPath()
  c.rect(33, 32, 424, 656)
  c.clip()
  for (let i = 0; i < 57; i++) {
    c.beginPath()
    c.moveTo(245, 349)
    for (let j = 0; j < 2; j++) {
      const angle = ((i + j * 0.39) / 57) * Math.PI * 2
      c.lineTo(245 + Math.cos(angle) * 725, 349 + Math.sin(angle) * 725)
    }
    c.fillStyle = '#e3bb6b24'
    c.fill()
  }
  c.restore()
  const img = world.bills[k]
  if (img) {
    c.save()
    c.beginPath()
    c.ellipse(245, 317, 204, 191, 0, 0, Math.PI * 2)
    c.clip()
    c.filter = 'brightness(167%) contrast(98%) saturate(72%) sepia(33%)'
    c.drawImage(img, -36, 122, 566, 390)
    c.restore()
    c.strokeStyle = '#d3ae62'
    c.lineWidth = 6
    c.beginPath()
    c.ellipse(245, 317, 205, 192, 0, 0, Math.PI * 2)
    c.stroke()
  }
  c.fillStyle = '#edd39e'
  c.textAlign = 'center'
  c.font = 'bold 38px "Noto Serif CJK SC",serif'
  c.fillText('★  今  夜  加  映  ★', 245, 89, 374)
  c.fillStyle = '#e2c590'
  c.fillRect(29, 494, 432, 101)
  c.fillStyle = ink
  c.font = '900 54px "Noto Serif CJK SC",serif'
  c.fillText(bills[k], 245, 565, 419)
  c.fillStyle = '#f0d397'
  c.font = 'bold 25px "Courier New",monospace'
  c.fillText('10 / 17     Level ' + layers[k].number + '     00:17', 245, 649, 401)
  for (let i = 0; i < 41; i++) {
    const x = rngNext() * 490,
      y = rngNext() * 720
    c.fillStyle = rngNext() > 0.5 ? '#fff2e633' : '#2b150d24'
    c.fillRect(x, y, rngNext() * 2 + 0.44, rngNext() * 121)
  }
  grain(canvas, rngNext, 28)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 6
  return tex
}
export function poster(world, a, { node, box, mesh, halo }) {
  const k = (a.id * 3 + a.sector * 7 + 1) % 9
  const tex = artwork(world, a, k)
  const mat = new T.MeshStandardMaterial({
    map: tex,
    color: 0x9b8f78,
    emissiveMap: tex,
    emissive: 0xffdfa6,
    emissiveIntensity: 0.29,
    roughness: 0.863,
  })
  const w = 0.907,
    h = 1.331
  mesh(new T.PlaneGeometry(w, h), 0, 1.602, 0.059, mat)
  box(0, 1.602, 0.016, w + 0.086, h + 0.091, 0.071, 0x402520)
  for (const side of [-1, 1]) {
    box(side * 0.47, 1.602, 0.067, 0.029, 1.41, 0.036, 0x987144)
    box(0, 1.602 + side * 0.682, 0.067, 0.961, 0.029, 0.036, 0xb58949)
  }
  box(0, 2.421, 0.156, 0.671, 0.076, 0.189, 0x714520)
  box(0, 2.387, 0.17, 0.602, 0.023, 0.109, 0xffecbc, node, true)
  const glow = halo(0, 2.347, 0.211, 0xffca6e, 1.368, 0.641)
  return (player, state, t) => {
    mat.emissiveIntensity = state.blackout > 0.1 ? 0.031 : 0.262 + 0.032 * Math.sin(t * 4.13)
    glow.material.opacity = state.blackout > 0.1 ? 0.012 : 0.213
  }
}
export function concession(world, a, { node, box, cyl, mesh, wire, halo }) {
  const brass = 0xb68d4d,
    ruby = 0x812922,
    burnished = 0x381e15,
    deep = 0x6f1b15
  const rngNext = rng(8074 + a.id * 13)
  const material = new T.MeshStandardMaterial({
    color: 0x8cb6ab,
    roughness: 0.13,
    metalness: 0.19,
    transparent: true,
    opacity: 0.133,
    side: T.DoubleSide,
    depthWrite: false,
  })
  box(0, 0.391, 0.264, 0.871, 0.782, 0.52, ruby)
  box(0, 0.412, 0.536, 0.767, 0.622, 0.029, deep)
  box(0, 0.424, 0.558, 0.681, 0.543, 0.027, ruby)
  for (const k of [-1, 1]) {
    for (const h of [0.187, 0.682]) box(0, h, 0.578, 0.638, 0.014, 0.015, brass)
    for (const d of [0.063, 0.501]) box(k * 0.398, 1.251, d, 0.042, 0.914, 0.041, deep)
    box(0.395 * k, 1.24, 0.274, 0.011, 0.862, 0.438, material)
    box(0.286 * k, 1.3, 0.476, 0.018, 0.91, 0.013, brass)
    const roller = cyl(0.331 * k, 0.118, 0.294, 0.113, 0.077, burnished, 24)
    roller.rotation.x = Math.PI / 2
  }
  box(0, 1.272, 0.493, 0.745, 0.818, 0.013, material)
  box(0, 0.833, 0.269, 0.936, 0.104, 0.597, brass)
  box(0, 0.946, 0.516, 0.85, 0.148, 0.031, ruby)
  box(0, 1.753, 0.284, 0.948, 0.189, 0.561, ruby)
  box(0, 1.668, 0.293, 0.962, 0.029, 0.569, brass)
  box(0, 1.853, 0.291, 1.029, 0.036, 0.646, brass)
  box(0, 1.903, 0.289, 0.937, 0.074, 0.559, burnished)
  for (let k = -3; k <= 3; k++) box(0.121 * k, 1.766, 0.574, 0.062, 0.147, 0.014, 0xfdd497)
  const pot = cyl(0.013, 1.422, 0.268, 0.144, 0.163, 0x625d50, 32)
  cyl(0.013, 1.516, 0.268, 0.167, 0.021, brass, 29)
  cyl(0.013, 1.58, 0.268, 0.021, 0.11, burnished)
  wire(
    [
      [0.121, 1.48, 0.36],
      [0.191, 1.521, 0.361],
      [0.244, 1.532, 0.357],
      [0.262, 1.459, 0.357],
    ],
    0.012,
    brass,
  )
  const count = 254
  const popcorn = new T.InstancedMesh(
    new T.DodecahedronGeometry(0.021, 0),
    new T.MeshStandardMaterial({ roughness: 0.75, emissive: 0x180d02, color: 0xa89677 }),
    count,
  )
  const transform = new T.Object3D(),
    color = new T.Color()
  for (let k = 0; k < count; k++) {
    const x = (rngNext() - 0.5) * 0.712,
      z = 0.085 + 0.357 * rngNext()
    const bump = 0.095 * (1 - (x / 0.383) ** 2)
    transform.position.set(x, 0.916 + bump + 0.109 * rngNext(), z)
    transform.rotation.set(rngNext() * 3, rngNext() * 3, rngNext() * 3)
    transform.scale.set(0.78 + rngNext() * 0.61, 0.702 + rngNext() * 0.84, 0.76 + rngNext() * 0.645)
    transform.updateMatrix()
    popcorn.setMatrixAt(k, transform.matrix)
    popcorn.setColorAt(k, color.setHex(k % 8 === 0 ? 0xc29850 : k % 3 ? 0xfad58a : 0xf5e5ac))
  }
  node.add(popcorn)
  box(0, 1.611, 0.241, 0.477, 0.044, 0.103, 0xffdf95, node, true)
  const glow = halo(0.12, 1.451, 0.512, 0xffc770, 0.919, 0.988)
  return (p, s, t) => {
    pot.rotation.z = 0.035 * Math.sin(t * 0.631 + a.id)
    glow.material.opacity = s.blackout > 0.01 ? 0.017 : 0.146 + 0.021 * Math.sin(t * 4.13)
  }
}
