import { Strata } from './strata.js'

const title = 'Level 63 · 宁静'
export const aerie = {
  title,
  levelName: title,
  profile: 5,
  actor: 1,
  aerie: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'THE STILL AIR',
  subtitle: '没有落日的桥',
  place: '云顶 · 木栈道',
  intro: '风把那张长椅吹得直响。坐下后，四周却安静了。',
  mission: '听藤叶声，找到通向云下的路。',
  tip: '按住 Tab 看桥网。',
  map: '',
  layer: {
    number: 63,
    title: '宁静',
    label: title,
    author: 'Sariastuff',
    translator: 'long island 520',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-63',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-14532273/level-63',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-14132504/level-63',
  },
}
const spot = (x, z, baseY) => ({ x, z, baseY })
export const forkSide = (seed) => ((seed >>> 5) & 1 ? 1 : -1)
export const leaves = (seed) =>
  [
    [1, 3, 2],
    [3, 2, 1],
    [2, 3, 1],
    [3, 1, 2],
    [1, 2, 3],
    [2, 1, 3],
  ][(seed >>> 9) % 6]
export const closeTo = (p, a, r) => Math.hypot(a.x - p.x, a.z - p.z) < r && Math.abs(a.baseY - p.baseY) < 1.3
export const opening = (t) => spot(1590 + 123 * Math.sin(t * 0.079), 1846, 149 + 21 * Math.sin(t * 0.105))
export const spans = {
  climb: [spot(1080, 2377, 100), spot(1080, 2374, 115)],
  traverse: [spot(940, 770, 133), spot(940, 750, 133)],
}
export const crossing = spot(320, 1217, 108)
export const notes = [spot(952, 1609, 126), spot(960, 1609, 126), spot(968, 1609, 126)]
export function landmarks(seed) {
  const side = forkSide(seed)
  return [
    spot(1080, 2900, 100),
    spot(1080 + side * 300, 2550, 100),
    spans.climb[0],
    spot(1590, 2010, 136),
    spot(960, 1620, 126),
    spot(320, 1230, 108),
    spans.traverse[0],
    spot(1200, 275, 111),
    spot(1200, 180, 111),
  ]
}
export function aerieHint(s) {
  const q = s.aerie
  return [
    '走到长椅边坐一会儿。',
    '到北边的岔口，听两座桥上哪边有树叶响。',
    '沿桥往北，在两条路交汇的地方爬上木梯。',
    '在东边高台举起望远镜，找到藤墙上移动的空洞。',
    '去三条短桥的交汇处。看横杆上的绳圈，按刻痕的顺序踩响桥头。',
    q.turn >= 0 ? '等横桥接上北岸。' : '去西面的断桥。解开绳圈，桥才转得过来。',
    '顺着坡道上去，断口上方有一排横杆。',
    '到最北边的长椅坐下。听听脚下。',
    '走过长椅，从没有栏杆的那一头跳下去。',
  ][s.done.length]
}
export function aerieStatus(s, p) {
  const q = s.aerie,
    n = s.done.length
  if (p.transit)
    return p.airRide?.type === 'climb' ? '攀梯' : p.airRide?.type === 'traverse' ? '攀过横杆' : '静听'
  if (p.baseY < 0 && p.vy < 0) return '下坠'
  if (n === 1 && Math.hypot(p.x - 1080, p.z - 2690) < 19)
    return forkSide(s.nonce) < 0 ? '左边传来叶响' : '右边传来叶响'
  if (n === 4 && closeTo(p, landmarks(s.nonce)[4], 24))
    return (
      '刻痕　' +
      leaves(s.nonce)
        .map((a, i) => (i < q.beats ? '✓' : 'ⅠⅡⅢ'[a - 1]))
        .join('　')
    )
  if (n === 5 && q.turn >= 0) return '转桥　' + Math.round(100 * q.turn) + '%'
  if (n === 3 && closeTo(p, landmarks(s.nonce)[3], 6)) return '抬头找藤墙的空隙'
  return ''
}
export function aerieLayout(cell) {
  const w = Math.ceil(2048 / cell),
    h = Math.ceil(3072 / cell),
    edge = '#'.repeat(w),
    row = '#' + '.'.repeat(w - 2) + '#',
    grid = [edge, ...Array(h - 2).fill(row), edge],
    at = (i, j) => grid[j]?.[i]
  const space = new Strata(900, -300),
    paths = [],
    pads = [],
    items = [],
    land = landmarks(0)
  const deck = (x, z, y, dx = 7, dz = 7, disc = false) => {
    const o = { ...spot(x, z, y), dx, dz, disc }
    pads.push(o)
    if (!disc) space.slab(x - dx / 2, x + dx / 2, z - dz / 2, z + dz / 2, y)
    return o
  }
  // All bends have a flat landing. Rails end before the landing, never across an intersecting path.
  function way(points, width = 2.7, rail = 2) {
    let last
    for (const [x, z, y, style] of points) {
      if (last) {
        const alongZ = last.x === x
        if (!alongZ && last.z !== z) throw Error('斜接栈道')
        const forward = alongZ ? last.z < z : last.x < x
        const start = forward ? last : spot(x, z, y),
          end = forward ? spot(x, z, y) : last
        const r = width / 2
        const s = space.slab(
          start.x - (alongZ ? r : 0),
          end.x + (alongZ ? r : 0),
          start.z - (alongZ ? 0 : r),
          end.z + (alongZ ? 0 : r),
          start.baseY,
          end.baseY,
          { alongZ, thickness: 0.37 },
        )
        const length = alongZ ? end.z - start.z : end.x - start.x
        const trim = Math.min(4, length * 0.24)
        const rails = style ?? rail
        paths.push({ start, end, length, alongZ, width, trim, rails })
        for (const side of [-1, 1])
          if (rails === 2 || rails === side) space.rail(s, side, trim / length, 1 - trim / length)
      }
      last = spot(x, z, y)
    }
  }
  const bench = (x, z, y) => deck(x, z, y, 2.2, 2.2, true)
  deck(1080, 2906, 100, 8, 8)
  way(
    [
      [1080, 2902, 100],
      [1080, 2900, 100],
    ],
    1.45,
    0,
  )
  bench(1080, 2900, 100)
  way([
    [1080, 2900, 100],
    [1080, 2870, 100, 0],
    [1080, 2730, 109],
    [1080, 2690, 100],
  ])
  deck(1080, 2690, 100)
  for (const side of [-1, 1]) {
    const x = 1080 + side * 300
    way(
      [
        [1080, 2690, 100],
        [1080 + side * 150, 2690, 100 + side * 12],
        [x, 2690, 100],
        [x, 2550, 100],
        [x, 2400, 100],
        [1080 + side * 138, 2400, 91],
        [1080, 2400, 100],
      ],
      2.75,
      2,
    )
    deck(x, 2550, 100)
    way(
      [
        [x, 2550, 100],
        [x + side * 7, 2550, 100],
      ],
      1.43,
      0,
    )
    bench(x + side * 7, 2550, 100)
  }
  way([
    [1080, 2400, 100],
    [1080, 2376, 100],
  ])
  deck(1080, 2379, 100, 6, 6)
  deck(1080, 2373.8, 115, 5, 4)
  way([
    [1080, 2374, 115],
    [1080, 2220, 129],
    [1080, 2150, 129],
    [1310, 2150, 144],
    [1310, 2100, 144],
    [1450, 2100, 140],
    [1450, 2150, 140],
    [1590, 2150, 136],
    [1590, 2010, 136],
  ])
  deck(1590, 2010, 136, 10, 9)
  way(
    [
      [1590, 2010, 136],
      [1590, 1810, 112],
      [1400, 1810, 103.69],
      [1270, 1810, 98],
      [960, 1810, 126],
      [960, 1620, 126],
    ],
    2.6,
    1,
  )
  // The old lower loop passes beneath the approach to the lookout.
  way(
    [
      [1270, 1810, 98],
      [1270, 2170, 100],
      [1400, 2170, 100],
      [1400, 1810, 103.69],
    ],
    2.5,
    2,
  )
  deck(960, 1620, 126, 22, 7)
  for (const a of notes) {
    way(
      [
        [a.x, 1617, 126],
        [a.x, a.z, 126],
      ],
      1.85,
      0,
    )
    deck(a.x, a.z, 126, 3, 3)
  }
  way([
    [960, 1620, 126],
    [932, 1620, 126, 1],
    [932, 1400, 109],
    [695, 1400, 119],
    [695, 1450, 119],
    [530, 1450, 119],
    [530, 1400, 119],
    [320, 1400, 108],
    [320, 1230, 108],
  ])
  deck(320, 1230, 108, 9, 6)
  deck(320, 1204, 108, 9, 6)
  way([
    [320, 1204, 108],
    [320, 1030, 135],
    [320, 920, 135],
    [570, 920, 112],
    [700, 920, 120],
    [940, 920, 133],
    [940, 770, 133],
  ])
  deck(940, 772, 133, 6, 6)
  deck(940, 748, 133, 6, 6)
  way([
    [940, 750, 133],
    [940, 500, 145],
    [1050, 500, 130.62],
    [1200, 500, 111],
    [1200, 275, 111],
  ])
  deck(1200, 275, 111, 7, 7)
  way(
    [
      [1200, 275, 111],
      [1206, 275, 111],
    ],
    1.45,
    0,
  )
  bench(1206, 275, 111)
  way(
    [
      [1200, 275, 111],
      [1200, 180, 111],
    ],
    2.5,
    2,
  )
  // Side walks allow the party to split or look down on the lower branch.
  way(
    [
      [570, 920, 112],
      [570, 800, 102],
      [700, 800, 102],
      [700, 920, 120],
    ],
    2.7,
    1,
  )
  way(
    [
      [940, 500, 145],
      [940, 343, 133],
      [1050, 343, 133],
      [1050, 500, 130.62],
    ],
    2.4,
    2,
  )
  const add = (a, action, label, side = 0) => {
    const id = items.length
    items.push({
      ...a,
      id,
      kind: 'aerie',
      s: 'F',
      free: true,
      action,
      label,
      side,
      rot: 0,
      i: Math.floor(a.x / cell),
      j: Math.floor(a.z / cell),
    })
  }
  add(land[0], 'listen', '坐下听风')
  for (const side of [-1, 1]) add(spot(1080 + side * 307, 2550, 100), 'reed', '听桥下的声音', side)
  add(spans.climb[0], 'climb', '爬上木梯')
  add(spans.climb[1], 'climb', '爬下木梯', 1)
  add(land[3], 'look', '举镜观测')
  add(spot(960, 1621, 126), 'trace', '摸一摸刻痕')
  add(land[5], 'turn', '松开缆绳')
  add(spans.traverse[0], 'traverse', '抓住横杆')
  add(spans.traverse[1], 'traverse', '原路荡回', 1)
  add(spot(1206, 275, 111), 'quiet', '坐下听水声')
  const spawn = spot(1080, 2906, 100),
    exit = { ...land[8], rot: 0, kind: 'exit', s: 'X', id: items.length, free: true }
  const map = {
    w,
    h,
    idx: 5,
    l: aerie,
    episode: 21,
    space,
    spawn,
    exit,
    items,
    walks: paths,
    paths: [spawn, exit],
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
    pads,
    supplyList: [],
    collision: () => false,
    line: () => true,
  }
  // The pivot, both handrails and the underside enter the shared collision scene together.
  let pivot
  Object.defineProperty(map, 'joined', {
    get: () => !!pivot,
    set(ready) {
      if (!!ready === !!pivot) return
      if (ready) {
        pivot = space.slab(318.58, 321.42, 1207, 1227, 108, 108, { alongZ: true, thickness: 0.41 })
        for (const side of [-1, 1]) space.rail(pivot, side)
      } else {
        space.slabs = space.slabs.filter((slab) => slab !== pivot)
        space.rails = space.rails.filter((rail) => rail.s !== pivot)
        pivot = null
      }
    },
  })
  const floor = space.floor.bind(space)
  space.floor = (x, z, limit) => {
    let y = floor(x, z, limit)
    for (const o of pads)
      if (o.disc && limit >= o.baseY && Math.hypot(x - o.x, z - o.z) <= 1.1) y = Math.max(y, o.baseY)
    return y
  }
  return map
}
export function aerieFocus(map, p, s, sight) {
  if (p.transit || p.lift > 0.3) return
  const q = s.aerie,
    n = s.done.length
  if (!q) return
  let best = 2.48,
    result
  for (const o of map.items) {
    if (o.action === 'turn' && (n !== 5 || q.turn >= 0)) continue
    if ((o.action === 'traverse' && n < 6) || (o.action === 'climb' && n < 2)) continue
    const d = Math.hypot(o.x - p.x, o.z - p.z)
    if (d > best || !closeTo(p, o, 2.48)) continue
    if (o.action !== 'look' && d > 0.85 && sight(p, o) < 0.27) continue
    best = d
    result = { o, target: 'aerie/' + o.id + '/' + n }
  }
  return result
}
