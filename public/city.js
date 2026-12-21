import { Strata } from './strata.js'
const title = 'Level 11 · 无垠城市'
export const city = {
  title,
  levelName: title,
  profile: 5,
  actor: 1,
  city: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'REQUEST STOP',
  subtitle: '招手即停',
  place: '市立医院 · 南门',
  intro: '我等了三个红灯。每辆车的驾驶座都是空的。',
  mission: '去站牌看看哪班车还开。按住 Tab 看公交图。',
  tip: '这里的车没有引擎声。过街前往两边看。',
  map: '',
  layer: {
    number: 11,
    title: '无垠城市',
    label: title,
    author: 'Nerdykiddo4884 / Stretchsterz',
    translator: 'Kelf',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-11',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-14465629/level-11',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-17145010/level-11',
  },
}
export const streets = Array.from({ length: 7 }, (_, i) => 120 + 240 * i)
export const west = 1078,
  east = 1382,
  deck = 9
export const lines = ['榆湾', '花圃', '北堤']
export const stops = [840, 600, 360]
export const papers = ['晚报', '晨报', '画报']
export const kiosks = [996, 1032, 1128]
export const drains = [304, 360, 416]
export const pole = [827, 848]
export const way = [
  [130, 1090],
  [130, 1084],
  [603, 1084],
  [603, 844],
  [823, 844],
]
export const busX = 1553,
  terminus = 1032
export const beacon = (s) => (s.city.line === 1 ? 1110 : 1290)
export function cityHint(s) {
  const f = s.city
  if (f.moving) return f.bell ? '已按铃，下一站下车。' : '车窗外看站名。到' + lines[f.line] + '前按 F 响铃。'
  return [
    '医院南门，站牌背面贴着临时改线通知。',
    '去东边报亭找' + papers[f.paper] + '。站牌上写的无线网叫 ' + f.ssid + '。',
    '车票上有牙印。把它拿给面摊边的猎犬闻闻。',
    '跟着猎犬走。它等在路口，没走远。',
    '按过街钮。等车停稳，从斑马线过街。',
    '上东侧天桥，站到栏杆中段，找北边亮灯的水塔。',
    '在东站上车，往' +
      lines[f.line] +
      '走。' +
      (f.z < terminus ? '车停在' + lines[stops.indexOf(f.z)] + '。' : ''),
    '沿' + lines[f.line] + '路向西，听听三处雨水口，找流水声。',
    '水退了。去西北角的下穿通道。',
  ][s.done.length]
}
// Traffic glides to rest at the stop line. Server and renderer share the same clock.
export function traffic(time) {
  const a = []
  for (let i = 0; i < 12; i++) {
    const sign = i % 2 ? 1 : -1
    const d = ((((time * 11 + Math.floor(i / 2) * 64 + sign * 28) % 384) + 384) % 384) - 192
    a.push({ x: 840 - sign * 3.8, z: 840 + sign * d, sign, van: i % 3 === 0 })
  }
  return a
}
export function cityLayout(cell) {
  const w = Math.ceil(1680 / cell),
    edge = '#'.repeat(w),
    row = '#' + '.'.repeat(w - 2) + '#',
    grid = [edge, ...Array(w - 2).fill(row), edge]
  const place = (x, z, baseY = 0) => ({ x, z, baseY, i: Math.floor(x / cell), j: Math.floor(z / cell) })
  const items = []
  const add = (x, z, label, n, baseY = 0) =>
    items.push({
      ...place(x, z, baseY),
      label,
      n,
      id: items.length,
      rot: 0,
      kind: n === 9 ? 'exit' : 'city',
      s: n === 9 ? 'X' : 'F',
      free: true,
    })
  add(150, 1549, '揭开改线通知', 1)
  kiosks.forEach((x, i) => add(x, 1549, '翻看' + papers[i], 2))
  add(...way[0], '让猎犬闻车票', 3)
  add(...pole, '按过街钮', 5)
  add(1220, 837.6, '辨认水塔顶灯', 6, deck)
  add(busX - 1.36, terminus - 4.74, '上车', 7)
  drains.forEach((x) => add(x, 0, '掀起雨水篦子', 8))
  add(150, 101, '走进排水廊', 9, -4)
  const space = new Strata(460, 0)
  for (const slab of [
    space.slab(west, 1110, 837, 843, 0, deck),
    space.slab(1110, 1350, 837, 843, deck, deck),
    space.slab(1350, east, 837, 843, deck, 0),
  ])
    for (const side of [-1, 1]) space.rail(slab, side)
  const under = (x, z) => Math.abs(x - 150) < 2.6 && z <= 130 && z >= 100
  const floor = space.floor.bind(space)
  space.floor = (x, z, limit) => (under(x, z) ? Math.max(-4, (z - 130) * 0.2) : floor(x, z, limit))
  const at = (i, j) => grid[j]?.[i],
    spawn = place(150, 1556),
    exit = items.at(-1)
  const map = {
    w,
    h: w,
    idx: 5,
    l: city,
    episode: 17,
    space,
    spawn,
    exit,
    items,
    paths: [spawn, exit],
    core: { w, h: w },
    grid,
    at,
    wall: (i, j) => at(i, j) !== '.',
    nearby: () => [],
    stride: 8,
    span: 32,
    blocked: new Uint8Array(w * w),
    gateByCell: new Int8Array(w * w).fill(-1),
    district: () => null,
    roomAt: () => null,
    getStage: () => -1,
    setStage() {},
    support: () => 0,
    zones: [],
    gates: [],
    rooms: [],
    markers: [],
    obstacles: [],
    chunks: new Map(),
    supplyList: [
      { ...place(148, 1551), kind: 'water', id: 0, zone: -1 },
      { ...place(133, 1090), kind: 'bar', id: 1, zone: -1 },
    ],
  }
  const boxAtShelter = (x, z) => {
    // Interior of the open waiting room faces south.
    const u = Math.abs(x - 167),
      v = z - 1544.3
    return (
      (u < 3.11 && Math.abs(v) < 2.08 && (u > 2.92 || v < -1.91)) ||
      (Math.abs(x - 156) < 1.72 && Math.abs(z - 1545) < 1.43) ||
      (Math.abs(x - 143.7) < 0.85 && Math.abs(z - 1549.44) < 0.31)
    )
  }
  const dist = (x) => Math.abs(x - Math.round((x - 120) / 240) * 240 - 120)
  map.collision = (x, z, y = 0) => {
    if (x < 100 || x > 1580 || z < 100 || z > 1580) return true
    if (under(x, z)) return z < 101 || Math.abs(x - 150) > 2.25
    if (z < 130 && Math.abs(x - 150) < 2.73) return true
    if (y < -0.22) return true
    if (dist(x) > 18 && dist(z) > 18 && !(x > 1098 && x < 1302 && z > 618 && z < 822)) return true
    if (boxAtShelter(x, z)) return true
    if (y > deck - 0.22) return false
    const box = (a, b, r, d) => Math.abs(x - a) < r && Math.abs(z - b) < d
    if (
      box(147.3, 1542.55, 0.54, 0.4) ||
      box(153, 1547.86, 0.75, 0.64) ||
      box(153.2, 1543.9, 0.27, 0.27) ||
      box(159.5, 1546.8, 0.26, 0.26) ||
      box(139.9, 1547, 0.27, 0.27)
    )
      return true
    if (map.cityState?.brake === 1 && Math.abs(x - 840) < 5.3 && Math.abs(z - 840) < 197) {
      const sign = x < 840 ? 1 : -1
      const phase = ((sign * (z - 840) - sign * 28 + 224) % 64) - 32
      if (Math.abs(x - 840 + sign * 3.8) < 1.18 && Math.abs(phase) < 2.4) return true
    }
    if (
      box(busX, map.cityState?.z ?? terminus, 1.25, 5.55) ||
      box(130, 1092, 1.4, 1.1) ||
      box(...pole, 0.2, 0.2)
    )
      return true
    if (kiosks.some((a) => box(a, 1548.3, 1.65, 0.89))) return true
    if (box(146, 1548, 2.32, 0.8) || box(1549, terminus - 1, 0.8, 2.32)) return true
    if (x > 1110 && x < 1350 && Math.abs(z - 840) < 1.15 && Math.abs(((x - 1110) % 30) - 15) < 1.3)
      return true
    return false
  }
  return map
}
export function cityFocus(map, p, s, sight) {
  const f = s.city,
    n = s.done.length
  if (!f) return
  if (p.transit) {
    if (f.bell) return
    return {
      o: {
        ...map.items[7],
        label: f.moving ? '按下停车铃　下一站 ' + lines[stops.findIndex((z) => z < f.z)] : '下车等人',
      },
      target: 'ride/' + f.trip + '/' + (f.moving ? 'bell' : 'leave'),
    }
  }
  for (const original of map.items) {
    if (original.n !== n + 1 || f.moving || (original.n === 5 && f.brake)) continue
    const o = { ...original }
    if (o.n === 7) o.z = f.z - 4.74
    if (o.n === 8) o.z = stops[f.line] + 7
    const d = Math.hypot(o.x - p.x, o.z - p.z)
    if (
      d > 2.6 ||
      Math.abs(o.baseY - p.baseY) > 1.15 ||
      (o.n !== 6 && sight(p, o) < 0.38 && d > 0.6 && !(o.n === 8 && p.pitch < -0.5))
    )
      continue
    if (o.n === 2 && p.z < 1548.6) continue
    if (o.n === 2) o.label += '　' + (o.id === f.paper + 1 ? f.ssid : 'Public-' + o.id)
    if (o.n === 7 && (p.x > busX - 1.18 || p.x < busX - 3.95)) continue
    if (o.n === 6) o.label = '记下灯色　对准亮灯的水塔'
    return { o, target: 'city/' + o.id + '/' + f.trip }
  }
}
