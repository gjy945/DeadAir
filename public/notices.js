import { paperClue, sketch } from './sketches.js'
import { waterDepth } from './features.js'
import { tackPrint, stockTexture } from './contact.js'
import * as T from './vendor/three.module.min.js'
import { rng } from './districts.js'
import { CELL, tile, center, dirs, len } from './levels.js'

// 交班条只作为建筑中的纸张出现。纸面使用印章、折痕、笔压和纸纤维，独立于取景器。
function noteClue(map, index) {
  if (map.episode === 10) return { motif: 'fuses', phrase: '绿灯能留住它。门闩只在断电时松开。' }
  if (map.episode === 11) return { motif: 'registry', phrase: '窗外有光，玻璃上却没有我的影子。' }
  return paperClue(map.idx, index)
}
export function orderText(map, index) {
  return [noteClue(map, index).phrase]
}
const paperColor = ['#e3d5ad', '#dcd6ba', '#cfddcf', '#e2cca9', '#d1d9d2']
const print = '"Noto Serif CJK SC","Songti SC",SimSun,serif'
const script = '"KaiTi","STKaiti","AR PL UKai CN","Noto Serif CJK SC",serif'
const fixed = '"Courier New",monospace'
function line(c, x, y, x2, y2, color, width = 1) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x2, y2)
  c.stroke()
}
export function grain(canvas, r, intensity = 14) {
  const c = canvas.getContext('2d', { willReadFrequently: true })
  const im = c.getImageData(0, 0, canvas.width, canvas.height)
  const pixels = im.data
  for (let i = 0; i < pixels.length; i += 4) {
    const shift = (r() + r() - 1) * intensity
    pixels[i] += shift
    pixels[i + 1] += shift
    pixels[i + 2] += shift
  }
  c.putImageData(im, 0, 0)
}
function stamp(c, x, y, r, words = '夜  班') {
  c.save()
  c.translate(x, y)
  c.rotate(-0.3 + r() * 0.17)
  c.strokeStyle = '#8e1f1995'
  c.fillStyle = '#8e1f1999'
  c.lineWidth = 5
  c.beginPath()
  c.arc(0, 0, 63, 0, Math.PI * 2)
  c.stroke()
  c.lineWidth = 1.3
  c.beginPath()
  c.arc(-1, 0.3, 58, 0, Math.PI * 2)
  c.stroke()
  c.textAlign = 'center'
  c.font = '900 27px ' + print
  c.fillText(words, 0, 8)
  c.font = 'bold 17px ' + fixed
  c.fillText('1998.10', 0, 32)
  c.font = 'bold 26px ' + print
  c.fillText('★', 0, -17)
  c.restore()
}
function weather(c, w, h, r) {
  for (let k = 0; k < 42; k++) {
    const x = r() * w,
      y = r() * h,
      radius = 2 + r() ** 2 * 79
    const g = c.createRadialGradient(x, y, 0.1, x, y, radius)
    g.addColorStop(0, 'rgba(76,46,7,' + (0.015 + r() * 0.12) + ')')
    g.addColorStop(1, '#47260000')
    c.fillStyle = g
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  for (let k = 0; k < 4; k++) {
    const x = r() * w,
      y = r() * h
    const col = 'rgba(60,37,11,' + (r() * 0.16 + 0.014) + ')'
    line(c, x, y, x + (r() - 0.5) * 100, y + r() * 58, col, 0.6)
  }
  for (const x of [w * 0.51]) {
    const gradient = c.createLinearGradient(x - 20, 0, x + 17, 0)
    for (const [k, v] of [
      [0, '#51340900'],
      [0.42, '#49330808'],
      [0.51, '#42210d38'],
      [0.55, '#fffbc44c'],
      [1, '#eee5ad00'],
    ])
      gradient.addColorStop(k, v)
    c.fillStyle = gradient
    c.fillRect(x - 20, 0, 37, h)
  }
  const grade = c.createLinearGradient(0, h * 0.48, 0, h * 0.53)
  for (const [k, v] of [
    [0, '#42291000'],
    [0.45, '#14411404'],
    [0.6, '#52311620'],
    [0.665, '#ffffd238'],
    [1, '#fae6b500'],
  ])
    grade.addColorStop(k, v)
  c.fillStyle = grade
  c.fillRect(0, 0, w, h)
  for (let k = 0; k < 520; k++) {
    c.fillStyle = r() < 0.5 ? '#47241027' : '#ffffdd36'
    c.fillRect(r() * w, r() * h, Math.pow(r(), 3) * 5 + 0.5, r() * 1.6 + 0.35)
  }
}
export function printOrder(map, index, copy = 0) {
  const seed = map.idx * 71377 + (index + 1) * 6579 + copy * 13 + 1451
  const r = rng(seed)
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 600),
    h = (canvas.height = 780)
  const c = canvas.getContext('2d', { willReadFrequently: true })
  const a = map.zones[index]?.task
  c.fillStyle = paperColor[(map.idx + index + 1) % paperColor.length]
  c.fillRect(0, 0, w, h)
  const pad = (n) => String(n).padStart(2, '0')
  c.save()
  c.translate(300, 390)
  c.rotate((r() - 0.5) * 0.012)
  c.translate(-300, -390)
  c.fillStyle = '#6e251d'
  c.font = '900 42px ' + print
  c.textAlign = 'center'
  c.fillText('市 话 局　交 接 班 记 录', 300, 74, 510)
  c.fillStyle = '#43251c'
  c.font = 'bold 24px ' + fixed
  c.fillText(
    '17 OCT 1998   /   ' +
      (a ? 'EXT. 00' + pad(index + 1) : 'MAIN EXCHANGE') +
      '   /   Level ' +
      map.l.layer.number,
    300,
    111,
    526,
  )
  line(c, 36, 128, 563, 128, '#7c281d', 4)
  line(c, 36, 135, 563, 135, '#7c281d', 1.3)
  const { motif, phrase } = noteClue(map, index)
  sketch(c, motif, r)
  c.textAlign = 'center'
  line(c, 42, 591, 557, 591, '#796d566f', 1.3)
  c.fillStyle = '#16354c'
  c.font = 'bold 32px ' + script
  c.rotate(-0.007)
  c.fillText(phrase, 296, 572, 510)
  c.textAlign = 'left'
  c.font = 'bold 22px ' + fixed
  c.fillStyle = '#593831'
  c.fillText('L' + map.l.layer.number + '   /   ' + pad(index + 1) + '     00:17', 46, 690)
  stamp(c, 481, 673, r)
  c.restore()
  weather(c, w, h, r)
  for (const y of [157, 625]) {
    c.beginPath()
    c.arc(17, y, 6, 0, Math.PI * 2)
    c.fillStyle = '#292315aa'
    c.fill()
  }
  grain(canvas, r, 22)
  return canvas
}
// 入场和每条分区通道各有一份。每台设备旁贴有副本，反向进入也看得到。
export function wallSlot(map, i, j) {
  if (map.at(i, j) !== '.' || map.features?.cellAt(center(i), center(j)) || map.gateByCell[j * map.w + i] >= 0)
    return false
  // 这些坐标已有固定招牌、壁灯或舞台侧门。
  if (map.idx === 7 && Math.abs(i - 11) <= 1 && j === 13) return false
  if (
    (map.idx === 6 && i === 1 && j === 11) ||
    (map.idx === 0 && i === 9 && j === 4) ||
    (map.idx === 4 && i === 10 && j === 11)
  )
    return false
  if (map.idx === 8 && i < map.core.w && j < map.core.h && (i === 1 || i === map.core.w - 2)) return false
  return true
}
export function noteSites(map) {
  const free = (i, j) => wallSlot(map, i, j) && dirs.some(([a, b]) => map.at(i + a, j + b) === '#')
  const wallSlots = []
  const aim = (origin, dx, dz, zone) => {
    const i = tile(origin.x),
      j = tile(origin.z)
    const candidates = []
    for (let a = i - 7; a <= i + 7; a++)
      for (let b = j - 7; b <= j + 7; b++) {
        if (!free(a, b) || (map.district(a, b)?.no ?? -1) !== zone) continue
        for (const [ax, az] of dirs) {
          if (map.at(a + ax, b + az) !== '#') continue
          const x = center(a) + ax * (CELL / 2 - 0.023),
            z = center(b) + az * (CELL / 2 - 0.023)
          const gap = Math.hypot(x - origin.x, z - origin.z)
          const front = (x - origin.x) * dx + (z - origin.z) * dz
          const facing = (x - origin.x) * ax + (z - origin.z) * az
          if (gap < 1 || facing < 0.18) continue
          let seen = true
          for (let q = 0.1; q < 0.97; q += 0.08) {
            if (map.collision(origin.x + q * (x - origin.x), origin.z + q * (z - origin.z))) {
              seen = false
              break
            }
          }
          const score =
            Math.abs(front - 3.3) +
            0.47 * gap +
            1.9 * (1 - facing / gap) +
            (seen ? 0 : 16) +
            Math.max(0, -front) * 3.3
          candidates.push({
            i: a,
            j: b,
            x,
            z,
            y: 1.57,
            turn: Math.atan2(-ax, -az),
            index: zone,
            score,
            large: true,
          })
        }
      }
    const best = candidates.sort((a, b) => a.score - b.score)[0]
    if (best) wallSlots.push(best)
  }
  aim(map.spawn, 0, -1, -1)
  if (map.l?.type === 'shift') return wallSlots
  for (const z of map.zones) aim(z.gate.entry, z.gate.dx, z.gate.dz, z.no)
  for (const o of map.items) {
    if (o.kind === 'hatch' || o.kind === 'tape' || o.kind === 'hide' || o.kind === 'exit' || o.free) continue
    const sign = (o.i + o.j) % 2 ? -1 : 1
    const hatch = map.zones[o.sector]?.task.type === 'knock'
    const side = o.kind === 'hub' ? -0.975 : sign * (hatch ? 0.97 : 0.803)
    const x = o.x + Math.cos(o.rot) * side - Math.sin(o.rot) * 0.098
    const z = o.z - Math.sin(o.rot) * side - Math.cos(o.rot) * 0.098
    wallSlots.push({
      i: o.i,
      j: o.j,
      x,
      z,
      turn: o.rot,
      y: o.kind === 'hub' ? 1.77 : 1.55,
      index: o.sector ?? -1,
      large: false,
    })
  }
  if (map.idx === 2)
    for (const n of wallSlots) {
      // 读者站在纸前约一臂半处，地面在水下高低起伏。纸面中心对齐站姿眼高，纸脚离水至少 20 厘米。
      const d = waterDepth(n.x + Math.sin(n.turn) * 1.27, n.z + Math.cos(n.turn) * 1.27)
      n.y = Math.max(n.large ? 0.77 : 0.61, 1.586 - d)
    }
  return wallSlots
}
export function mountNote(world, spec, group) {
  const { x, z, turn, index, large } = spec
  const r = rng(1035 + spec.i * 173 + spec.j * 29)
  const w = large ? 0.81 : 0.49,
    h = w * 1.3
  const node = new T.Group()
  node.position.set(x, spec.y, z)
  node.rotation.y = turn
  group.add(node)
  node.rotateZ((r() - 0.5) * (large ? 0.05 : 0.159))
  const paper = new T.PlaneGeometry(w, h, 8, 12)
  const pos = paper.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i),
      py = pos.getY(i)
    const curl = Math.pow(Math.max(0, -py / h + 0.5), 4) * 0.021 + 0.012 * Math.pow(Math.abs(px / w) * 2, 6)
    pos.setZ(i, curl + 0.006 * (0.47 + Math.cos(27 * py + px * 0.9)) + 0.006 * Math.abs(Math.sin(px * 12.1)))
    pos.setX(i, px + (0.5 - r()) * 0.0025)
  }
  paper.computeVertexNormals()
  const shadow = new T.Mesh(
    new T.PlaneGeometry(w * 1.045, h * 1.04),
    new T.MeshBasicMaterial({ color: 0x130e06, transparent: true, opacity: 0.53, depthWrite: false }),
  )
  shadow.position.set(0.005, -0.011, -0.008)
  node.add(shadow)
  const tex = stockTexture(world, 'paper' + index, () => printOrder(world.map, index))
  const painted = new T.MeshStandardMaterial({
    map: tex,
    roughness: 0.89,
    emissive: 0xffefce,
    emissiveMap: tex,
    color: world.map.idx === 0 ? 0xdac79c : 0xffffff,
    emissiveIntensity: world.map.idx === 0 ? 0.08 : 0.19,
  })
  const m = new T.Mesh(paper, painted)
  node.add(m)
  for (const side of [-1, 1]) {
    const film = new T.Mesh(
      new T.PlaneGeometry(0.124, 0.041),
      new T.MeshStandardMaterial({ color: 0xb3a476, transparent: true, opacity: 0.56, roughness: 0.64 }),
    )
    film.position.set(side * w * 0.422, h * 0.507, 0.027)
    film.rotation.z = side * (0.35 + r() * 0.45)
    node.add(film)
  }
  const print = tackPrint(world, spec, node, grain)
  return { m, painted, node, print, pos: new T.Vector3(x, spec.y, z), index, turn, large, width: w }
}
