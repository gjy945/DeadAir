import * as T from './vendor/three.module.min.js'
import { rng } from './districts.js'

const numbers = (n) => String(n).padStart(2, '0')
// 每台相机的一卷只保留八张。底片由 scripts/prints.mjs 在本作的分区里逐一拍摄。
export async function preloadRoll(index) {
  if (globalThis.photographing) return []
  return Promise.all(
    Array.from({ length: 8 }, async (_, i) => {
      const photo = new Image()
      photo.decoding = 'async'
      photo.src = '/prints/' + index + '-' + i + '.jpg'
      try {
        await photo.decode()
        return photo
      } catch {
        return null
      }
    }),
  )
}
function contactSheet(map, index, photo, grain) {
  const canvas = document.createElement('canvas')
  canvas.width = 680
  canvas.height = 594
  const c = canvas.getContext('2d', { willReadFrequently: true })
  const task = map.zones[index].task,
    r = rng(map.idx * 189 + index * 713 + 3)
  c.fillStyle = '#e4d8be'
  c.fillRect(0, 0, 680, 594)
  c.fillStyle = '#1e1c1a'
  c.fillRect(25, 24, 630, 416)
  if (photo) {
    c.save()
    c.filter =
      map.idx === 9
        ? 'brightness(210%) contrast(87%) saturate(62%)'
        : index % 3 === 0
          ? 'contrast(96%) saturate(57%) sepia(20%)'
          : 'contrast(103%) saturate(82%)'
    c.drawImage(photo, 28, 27, 624, 410)
    c.restore()
  }
  const stain = c.createRadialGradient(381, 186, 229, 367, 193, 410)
  stain.addColorStop(0, '#1c120c00')
  stain.addColorStop(1, '#14100672')
  c.fillStyle = stain
  c.fillRect(28, 27, 624, 410)
  c.fillStyle = '#f4a053'
  c.font = 'bold 19px "Courier New",monospace'
  c.fillText("'98 10 17   " + numbers((23 + map.idx) % 24) + ':' + numbers(10 + index * 6), 407, 419)
  c.fillStyle = '#4f3126'
  c.font = 'bold 22px "Courier New",monospace'
  c.fillText('Nº ' + numbers(map.idx + 1) + ' – ' + numbers(index + 1) + '    /    ' + task.name, 32, 475)
  c.save()
  c.translate(36, 521)
  c.rotate(-0.012 - r() * 0.035)
  c.fillStyle = index % 3 === 1 ? '#50281c' : '#253348'
  c.font = 'bold 30px "KaiTi","STKaiti","AR PL UKai CN","Noto Serif CJK SC",serif'
  let row = '',
    y = 0
  for (const ch of task.flavour) {
    if (c.measureText(row + ch).width > 588 && !['。', '，', '！', '？'].includes(ch)) {
      c.fillText(row, 0, y, 612)
      row = ''
      y += 43
    }
    row += ch
  }
  c.fillText(row, 0, y, 612)
  c.restore()
  for (let k = 0; k < 30; k++) {
    c.beginPath()
    const x = r() * 680,
      y = r() * 590
    c.moveTo(x, y)
    c.lineTo(x + 14 * (r() - 0.5), y + 46 * r())
    c.lineWidth = 0.4 + r() * 0.96
    c.strokeStyle = r() > 0.41 ? '#f1dfc12b' : '#1b161329'
    c.stroke()
  }
  for (const s of [-1, 1]) {
    const g = c.createLinearGradient(340 + s * 339, 0, 340 + s * 307, 0)
    g.addColorStop(0, '#5330154a')
    g.addColorStop(1, '#38241400')
    c.fillStyle = g
    c.fillRect(0, 0, 680, 594)
  }
  grain(canvas, r, 14)
  return canvas
}
// 同一条交班单的不同副本，以及折返时重建的底片，共用本层内的 GPU 贴图。
export function stockTexture(world, key, build) {
  if (world.paperStock.has(key)) return world.paperStock.get(key)
  const tex = new T.CanvasTexture(build())
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 6
  tex.userData.stock = true
  world.paperStock.set(key, tex)
  return tex
}
export function tackPrint(world, slot, parent, grain) {
  const m = world.map,
    index = slot.index
  if (!slot.large || index < 0 || globalThis.photographing) return
  const photo = world.roll?.[index]
  if (!photo) return
  const tex = stockTexture(world, 'photo' + index, () => contactSheet(m, index, photo, grain))
  const card = new T.Group()
  const side = (slot.i * 19 + slot.j) % 2 ? 1 : -1
  card.position.set(0.713 * side, -0.113, 0.028)
  card.rotation.z = -side * (0.071 + 0.011 * (index % 4))
  parent.add(card)
  const geo = new T.PlaneGeometry(0.517, 0.452, 12, 9)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i),
      v = pos.getY(i)
    const droop = 0.019 * (0.5 - v / 0.452) ** 1.8
    pos.setZ(i, 0.004 + 0.002 * Math.sin(19 * u) + 0.005 * u * u + droop)
  }
  geo.computeVertexNormals()
  const lift = new T.MeshStandardMaterial({
    map: tex,
    roughness: 0.52,
    metalness: 0.042,
    emissiveMap: tex,
    emissive: 0xfff1dd,
    emissiveIntensity: 0.176,
  })
  const paper = new T.Mesh(geo, lift)
  const shade = new T.Mesh(
    new T.PlaneGeometry(0.534, 0.457),
    new T.MeshBasicMaterial({ color: 0x1f1a14, transparent: true, opacity: 0.63, depthWrite: false }),
  )
  shade.position.set(0.002, -0.008, -0.008)
  card.add(shade, paper)
  const pin = new T.Mesh(
    new T.SphereGeometry(0.012, 15, 8),
    new T.MeshStandardMaterial({ color: index % 2 ? 0x713322 : 0x827444, roughness: 0.45, metalness: 0.42 }),
  )
  pin.position.set(0.032 * side, 0.218, 0.009)
  card.add(pin)
  return { card, lift }
}
