import { Strata } from './strata.js'

const title = 'Level 46 · 阿拉伯沙漠'
export const desert = {
  title,
  levelName: title,
  profile: 5,
  actor: 5,
  desert: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'THE LONG DAWN',
  subtitle: '第三次黎明',
  place: '沙漠玫瑰 · 南营地',
  intro: '出来时，舷窗外的跑道已经埋在沙里。帐篷边有人留下了水。',
  mission: '在帐篷前拿上水壶和测绘图。',
  tip: '白天避暑，夜间避寒。沙灵怕水。',
  map: '',
  layer: {
    number: 46,
    title: '阿拉伯沙漠',
    label: title,
    author: 'VivamusLudio',
    translator: 'INSide_497',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-46',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-14548140/level-46',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-13945564/level-46',
  },
}

export const sites = [
  ['南营地', 920, 1760],
  ['望风台', 268, 1490],
  ['绿洲', 360, 750],
  ['日晷庭', 1010, 1090],
  ['东驿站', 1520, 1510],
  ['风口', 1670, 700],
  ['观星台', 1240, 220],
  ['北殿', 447, 264],
  ['石门', 400, 120],
].map(([name, x, z], i) => ({ name, x, z, i }))
export const oasis = { x: 329, z: 735, r: 29, water: 9.28 }
export const range = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const jars = ['装满大罐', '大罐倒进小罐', '倒空小罐']
export const symbols = ['日轮', '山峰', '水波']
export const signs = (n) => [n % 3, (n + (n & 8 ? 2 : 1)) % 3, (n + (n & 8 ? 1 : 2)) % 3]
export const shadowIndex = (n) => (n >>> 7) % 3
export const beacon = (site, i) => ({ x: site.x + (i - 1) * 52, z: site.z - (i === 1 ? 77 : 48) })
export const sunMarks = [-6, 0, 6]
export const stepSize = 3
export const shelters = []
// The breaks in the old caravan route remain useful after the main objective changes.
for (let i = 1; i < sites.length; i++) {
  const a = sites[i - 1],
    b = sites[i],
    steps = Math.ceil(range(a, b) / 166)
  for (let j = 1; j < steps; j++) {
    const u = j / steps
    shelters.push({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, i: shelters.length })
  }
}
const rings = [...sites, ...shelters]
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const raw = (x, z) => {
  const d = x * 0.032 + z * 0.017 + 0.89 * Math.sin(z * 0.025) + 0.43 * Math.cos(x * 0.021)
  return (
    22 +
    7.9 * Math.sin(x * 0.011 + z * 0.004) +
    5.4 * Math.sin(z * 0.016 - x * 0.005) +
    5.8 * Math.sin(d) +
    1.5 * Math.sin(2 * d + 0.72) +
    1.35 * Math.sin(x * 0.08 + z * 0.035)
  )
}
const patch = new Map(),
  key = (x, z) => Math.floor(x / 100) * 100 + Math.floor(z / 100)
for (const a of rings) {
  a.y = a.i === 2 && a === sites[2] ? 10 : raw(a.x, a.z)
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const k = key(a.x, a.z) + i * 100 + j
      if (!patch.has(k)) patch.set(k, [])
      patch.get(k).push(a)
    }
}
export function nodeHeight(x, z) {
  const lake = Math.hypot(x - oasis.x, z - oasis.z)
  if (lake < 83) return 8.02 + 1.98 * smooth((lake - 20) / 14) + (raw(x, z) - 10) * smooth((lake - 40) / 43)
  let h = raw(x, z)
  for (const a of patch.get(key(x, z)) || []) {
    const d = Math.hypot(x - a.x, z - a.z)
    if (d < 54) h = a.y + (h - a.y) * smooth((d - 16) / 38)
  }
  return h
}
// Foot placement uses the renderer's exact cell diagonal, also on the oasis bank.
export function ground(x, z) {
  const k = stepSize,
    a = Math.floor(x / k) * k,
    b = Math.floor(z / k) * k,
    u = (x - a) / k,
    v = (z - b) / k
  return (
    nodeHeight(a, b) * (1 - Math.max(u, v)) +
    nodeHeight(a + k, b + k) * Math.min(u, v) +
    (u > v ? nodeHeight(a + k, b) * (u - v) : nodeHeight(a, b + k) * (v - u))
  )
}
export function refuge(p) {
  if (range(p, oasis) < 40) return true
  return patch.get(key(p.x, p.z))?.some((a) => Math.abs(p.x - a.x) < 12 && Math.abs(p.z - a.z) < 11) || false
}
export function climate(time) {
  const t = time % 436
  const sun = smooth((t - 54) / 26) * (1 - smooth((t - 216) / 26))
  const moon = smooth((t - 224) / 23) * (1 - smooth((t - 398) / 38))
  const burst = (time + 22) % 157
  const storm = smooth((burst - 109) / 15) * (1 - smooth((burst - 142) / 15))
  return {
    sun,
    moon,
    storm,
    temperature: Math.round(35 + 35 * sun - 65 * moon),
    gust: 0.5 + 0.5 * Math.sin(time * 1.32),
  }
}
export function desertHint(s) {
  return [
    '帐篷前有一只金属水壶。把它和测绘图一起带走。',
    '去西北的望风台。站在罗盘边，对准山岩上能看穿的洞口。',
    '到北边绿洲，用五升和三升陶罐量出四升水，留在大罐里。',
    '沿石柱走到东南的日晷庭，把水倒进最矮的柱子旁。',
    '去东驿站。根据拓片上从左往右的图样，依次按下三枚印模。',
    '驿站陶架能补水。往北到风口，等绳子绷紧再松地钉。',
    '去西北的观星台。站在镜架前，按拓片顺序对准三座石塔。',
    '西边北殿的水罐里藏着绳头。找陶架上的彩罐。',
    '去北殿西北方的石门，穿过门洞。',
  ][s.done.length]
}
export function desertStatus(s, p) {
  const d = s.desert,
    c = climate(d.time)
  const text = c.storm > 0.32 ? '沙尘暴' : c.moon > 0.5 ? '夜间' : c.sun > 0.5 ? '白昼' : '黎明'
  return (
    text +
    '  ' +
    c.temperature +
    '°C　' +
    (refuge(p) ? '避风处' : (p.exposure || 0) > 0.57 ? '尽快找石柱避险' : '') +
    (s.done.length ? '　水 × ' + d.water : '')
  )
}
export function desertLayout(cell) {
  const w = Math.ceil(1920 / cell),
    h = w,
    edge = '#'.repeat(w),
    row = '#' + '.'.repeat(w - 2) + '#',
    grid = [edge, ...Array(h - 2).fill(row), edge]
  const at = (i, j) => grid[j]?.[i]
  const place = (x, z) => ({ x, z, baseY: ground(x, z), i: Math.floor(x / cell), j: Math.floor(z / cell) })
  const space = new Strata(220, 0)
  space.floor = ground
  space.layers = (x, z) => [ground(x, z)]
  space.fits = (x, z, y) => ground(x, z) <= y + 0.24
  const items = [],
    spawn = place(920, 1767)
  function add(n, label, index = 0, dx = 0, dz = 0) {
    const a = sites[n - 1]
    items.push({
      ...place(a.x + dx, a.z + dz),
      label,
      n,
      index,
      id: items.length,
      kind: n === 9 ? 'exit' : 'desert',
      s: n === 9 ? 'X' : 'F',
      free: true,
      rot: 0,
    })
  }
  add(1, '拿起水壶和测绘图')
  add(2, '校准罗盘')
  for (let i = 0; i < 3; i++) {
    add(3, jars[i], i, (i - 1) * 2.8)
    add(4, '倒水入槽', i, sunMarks[i])
    add(5, '按下' + symbols[i] + '印模', i, (i - 1) * 3)
  }
  add(6, '松开地钉')
  add(7, '对准石塔')
  add(8, '拉起陶罐中的绳头')
  add(9, '穿过石门')
  const scenery = [],
    bins = new Map()
  function prop(name, x, z, r = 0, scale = 1, a = 0, b = a, offset = 0) {
    const low = {
      'wooden-amphora-rack': 1.06,
      'fluted-doric-column-drum': 1,
      'lying-amphora': 0.4,
      'bronze-tripod-brazier': 1.1,
      'pine-supply-crate-broken': 0.61,
      'broken-statue-plinth': 0.88,
      'fallen-doric-column': 1.14,
      'sandbag-wall-curved': 1.17,
      'canvas-backpack-bedroll': 0.56,
    }
    const o = { name, x, z, r, scale, y: ground(x, z) + offset, a, b, top: (low[name] ?? 4) * scale }
    scenery.push(o)
    if (a)
      for (let i = Math.floor((x - a) / 32); i <= Math.floor((x + a) / 32); i++)
        for (let j = Math.floor((z - b) / 32); j <= Math.floor((z + b) / 32); j++) {
          const k = i * 100 + j
          if (!bins.has(k)) bins.set(k, [])
          bins.get(k).push(o)
        }
  }
  const hit = (x, z, r = 0) =>
    bins
      .get(Math.floor(x / 32) * 100 + Math.floor(z / 32))
      ?.some((o) => Math.abs(x - o.x) < o.a + r && Math.abs(z - o.z) < o.b + r)
  for (const [i, a] of rings.entries()) {
    const { x, z } = a,
      side = i % 2 ? 1 : -1
    if (i < sites.length && i !== 2 && i !== 8) {
      prop('ruined-colonnade', x + side * 12, z, Math.PI / 2, 1.02, 1.65, 10.6, -0.17)
    } else if (i >= sites.length) {
      prop('broken-doric-column', x + 6 * side, z - 3, 0.6, 1.55, 0.95, 0.94, -0.14)
      prop('fallen-doric-column', x + 7 * side, z + 3.6, Math.PI / 2, 1, 0.59, 2.5, -0.17)
      prop('broken-statue-plinth', x + 6 * side, z, 0.2, 1, 0.8, 0.8, -0.15)
    }
    prop('broken-amphora', x + 3.9 * side, z + 3.1, i * 0.96, 1, 0, 0, -0.05)
    prop('dead-thornbush', x - 9 * side, z - 6, i * 0.56, 0.86, 0, 0, -0.09)
    if (i % 3 === 0) prop('lying-amphora', x - 4 * side, z - 2.5, 0.82, 1.05)
  }
  for (const i of [0, 4]) {
    const { x, z } = sites[i]
    if (i === 0) prop('camping-tent', x - 4, z - 3, -0.39, 1.62, 2.06, 1.24)
    else prop('wooden-amphora-rack', x - 5, z - 3, 0.62, 1.92, 1.65, 1.21)
    prop('campfire-ring', x + 3.65, z + 1.8, 0.45, 1.4)
    prop('canvas-backpack-bedroll', x - 1, z - 0.5, 0.3, 1.12)
    prop('coiled-rope', x + 1.48, z - 0.24, 0.52, 1.25)
  }

  // The radio station is an identifiable landmark even when the dunes hide the camp.
  prop('radio-mast-camp', 924, 1751, -0.22, 1.14, 2.85, 2.8, -0.1)
  prop('military-utility-vehicle', 926, 1758, -0.58, 1.12, 1.9, 2.38, -0.08)
  prop('sandbag-wall-curved', 916, 1763, -1.47, 1.16, 1.03, 0.89, -0.06)
  prop('rolled-sleeping-bag', 918.5, 1761, -0.64, 1.25)
  prop('steel-canteen', 920, 1760, 0.67, 1.52)
  prop('jerry-can', 921.6, 1759.4, -0.6, 1.16)
  prop('pine-supply-crate-broken', 918.3, 1759.8, 1.1, 1.4, 0.47, 0.45)
  prop('pine-supply-crate-broken', 918.6, 1758.7, 0.35, 1.25, 0.45, 0.42)
  prop('pine-supply-crate-broken', 918.15, 1759.7, 0.34, 1.03, 0.29, 0.3, 0.82)
  prop('camping-tent', 911.9, 1767, 1.5, 1.45, 1, 1.84)
  prop('camera-tripod', 265.4, 1490, -0.3, 1.16, 0.34, 0.35)
  prop('roof-prism-binoculars', 265.4, 1490, -0.3, 1.51, 0, 0, 1.61)
  prop('camera-tripod', 1240, 220, 0, 1.09, 0.33, 0.32)
  prop('roof-prism-binoculars', 1240, 220, 0, 1.3, 0, 0, 1.51)
  prop('radio-mast-camp', 1677, 693, -0.75, 1.02, 2.9, 2.5)
  prop('sandbag-wall-curved', 1666, 699, 0.14, 1, 0.99, 0.92)
  prop('sandbag-wall-curved', 1674, 701, 2.8, 1, 0.96, 0.89)
  prop('pine-supply-crate-broken', 1672, 698, 0.25, 1.12, 0.37, 0.36)
  for (const i of [1, 3, 4, 6, 7]) {
    const a = sites[i]
    prop('bronze-tripod-brazier', a.x + 4.1, a.z + 1.6, 0.22, 1.12, 0.44, 0.4)
    prop('clay-oil-lamp', a.x + 3.41, a.z + 2.17, 0.35, 2.5)
  }
  for (const [x, z, h] of [
    [824, 1610, 2.1],
    [1002, 1696, 2.5],
    [1150, 1810, 4.5],
    [203, 830, 2.6],
    [218, 708, 3.5],
    [247, 634, 2.5],
    [402, 658, 1.6],
    [211, 1377, 1.1],
    [115, 1587, 3.3],
    [772, 1010, 1.6],
    [888, 908, 2.9],
    [907, 1198, 2.5],
    [1376, 1496, 2.4],
    [1630, 1642, 3.2],
    [1445, 1260, 1.77],
    [1776, 917, 1.5],
    [1531, 793, 2.4],
    [1624, 486, 1.69],
    [1650, 293, 3.7],
    [1183, 379, 2.4],
    [1049, 107, 2.1],
    [793, 346, 1.88],
    [516, 139, 1.4],
    [334, 316, 1.8],
    [293, 134, 2.54],
  ]) {
    prop('red-sandstone-mesa', x, z, 0.13, h, 17 * h, 12 * h, -5 * h)
    prop('red-sandstone-hoodoo', x + 22 * h, z + 5 * h, 1.54, h, 2.7 * h, 2.7 * h, -1.6 * h)
    prop('red-sandstone-fallen-slabs', x + 13 * h, z + 16 * h, 0.83, h * 1.8, 4.8 * h, 3.5 * h, -1.1 * h)
  }

  prop('baseplate-compass', 919.4, 1760, -0.4, 2.2)
  for (const i of [1, 6]) {
    const a = sites[i]
    if (i === 1) prop('broken-statue-plinth', a.x, a.z, 0, 1, 0.87, 0.71)
    if (i === 1) prop('baseplate-compass', a.x, a.z, 0, 3, 0, 0, 0.89)
    for (let j = 0; j < 3; j++) {
      const b = beacon(a, j),
        hole = i === 1 && j === 1
      prop(
        hole ? 'red-sandstone-arch' : 'red-sandstone-hoodoo',
        b.x,
        b.z,
        (j - 1) * 0.5,
        hole ? 1.48 : 1.75,
        hole ? 0 : 3.6,
        4,
        -1.24,
      )
      if (hole)
        for (const d of [-1, 1]) prop('red-sandstone-fallen-slabs', b.x + d * 13, b.z, 0, 1.8, 6, 5, -1)
    }
  }
  for (let i = 0; i < 3; i++) {
    prop(
      ['standing-amphora', 'painted-terracotta-amphora', 'lying-amphora'][i],
      360 + (i - 1) * 2.8,
      750,
      0.12,
      i === 1 ? 1.52 : 1.2,
      0.38,
      0.35,
    )
    prop('fluted-doric-column-drum', 1010 + sunMarks[i], 1090, 0, 1, 0.6, 0.5)
    prop('fluted-doric-column-drum', 1520 + (i - 1) * 3, 1510, 0, 1, 0.59, 0.54)
    prop('ancient-coin-tray', 1520 + (i - 1) * 3, 1510, 0, 1.7, 0, 0, 0.99)
  }
  prop('pump-water-filter', 361, 748, 0.8, 2)
  prop('wooden-amphora-rack', 447, 264, 0, 1.4, 1.22, 0.5)
  prop('painted-terracotta-amphora', 447, 264.65, 0.37, 1.16)
  prop('coiled-rope', 447.63, 265, 0.5, 1)
  prop('canvas-backpack-bedroll', 1670, 700, 1.17, 1.44, 0.36, 0.34)
  prop('coiled-rope', 1670.48, 700, 0.88, 2.6)
  prop('red-sandstone-arch', 396.45, 120, 0, 1.25, 0, 0, -2.34)
  for (const d of [-1, 1]) prop('red-sandstone-fallen-slabs', 400 + d * 11.5, 120, 0.21, 1.8, 6.85, 4, -1)
  const map = {
    w,
    h,
    idx: 5,
    l: desert,
    episode: 19,
    space,
    spawn,
    exit: items.at(-1),
    items,
    paths: [spawn, items.at(-1)],
    core: { w, h },
    grid,
    at,
    wall: (i, j) => at(i, j) !== '.',
    nearby: () => [],
    stride: 8,
    span: 32,
    blocked: new Uint8Array(w * h),
    gateByCell: new Int8Array(w * h).fill(-1),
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
    scenery,
    supplyList: [
      { ...place(917, 1762), kind: 'water', id: 0, zone: -1 },
      { ...place(1525, 1512), kind: 'bar', id: 1, zone: -1 },
    ],
  }
  const shut = (x, z) => !map.desertOpen && Math.abs(x - 400) < 7 && Math.abs(z - 119.5) < 3.2
  map.collision = (x, z) => shut(x, z) || x < 24 || z < 24 || x > 1896 || z > 1896 || !!hit(x, z)
  map.line = (a, b) => {
    const n = Math.ceil(range(a, b) * 1.5)
    for (let j = 1; j < n; j++) {
      const u = j / n,
        x = a.x + (b.x - a.x) * u,
        z = a.z + (b.z - a.z) * u
      const eye = a.baseY * (1 - u) + b.baseY * u + 1.46
      if (
        shut(x, z) ||
        ground(x, z) > eye ||
        bins
          .get(Math.floor(x / 32) * 100 + Math.floor(z / 32))
          ?.some((o) => Math.abs(x - o.x) < o.a && Math.abs(z - o.z) < o.b && o.y + o.top > eye)
      )
        return false
    }
    return true
  }
  return map
}
export function desertFocus(map, p, s, sight) {
  const d = s.desert,
    n = s.done.length
  if (!d) return
  const v = d.spirits.find((a) => a.live && range(a, p) < 10 && sight(p, a) > 0.8 && map.line(a, p))
  if (v && d.water > 0)
    return {
      o: { ...v, n: 11, kind: 'desert', label: '泼水驱散沙灵' },
      target: 'sand/' + v.id + '/' + d.storm,
    }
  let best = 2.56,
    pick
  for (const o of map.items) {
    if (o.n !== n + 1) continue
    const r = range(o, p)
    if (r > best || Math.abs(p.baseY - o.baseY) > 1.5) continue
    if (o.n !== 2 && o.n !== 7 && r > 0.68 && sight(p, o) < 0.37) continue
    best = r
    const item = { ...o }
    if (o.n === 3) item.label += '　' + d.big + '/5 L　' + d.small + '/3 L'
    if (o.n === 6) item.label += climate(d.time).gust > 0.78 ? '　绷紧' : '　松弛'
    pick = { o: item, target: 'desert/' + o.id + '/' + d.revision }
  }
  if (!pick && n > 0 && d.water < 3 && (range(p, oasis) < 32 || range(p, { x: 1515, z: 1507 }) < 2.8))
    pick = { o: { n: 10, label: '灌满水壶', kind: 'desert' }, target: 'refill/' + d.revision }
  return pick
}
