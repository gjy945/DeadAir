import { Strata } from './strata.js'
const title = 'Level 36 · 永恒机场'
export const airport = {
  title,
  levelName: title,
  profile: 5,
  actor: 5,
  airport: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'LAST CALL',
  subtitle: '最后一次广播',
  place: '到达层 · 17 号转盘',
  intro: '腕表停了。头顶的离港屏已经换了三次日期。',
  mission: '按住 Tab 看行李存根，在转盘上找自己的箱子。',
  tip: '登机口会临时变更。空白的指示牌下别走太远。',
  map: '',
  layer: {
    number: 36,
    title: '永恒机场',
    label: title,
    author: 'Endrew1',
    translator: 'jiaoyanerlan2 / KkKkK_1234',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-36',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-17571476/level-36',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-17567815/level-36',
  },
}
export const height = 5.4,
  sides = [180, 2020],
  counters = [1048, 1068, 1088],
  tags = ['青', '赭', '黄'],
  bagColors = [0x388e97, 0xb84f36, 0xe2af44]
export const eastWest = ['西', '东']
export const halls = [
  [118, 1150, 1470, 1530, 0],
  [1085, 1115, 920, 1458, height],
  [140, 2060, 880, 920, height],
  [160, 200, 240, 880, height],
  [2000, 2040, 240, 880, height],
  [140, 2060, 200, 240, height],
  [1097, 1103, 162, 200, height],
]
// One continuous travel surface is shared by prediction and authoritative motion.
export const walks = [
  [280, 490, 1500, 1, 0],
  [640, 980, 1500, 1, 0],
  [1020, 1370, 1100, -1, 1],
  [340, 980, 900, -1, 0],
  [1220, 1860, 900, 1, 0],
  [340, 775, 180, -1, 1],
  [340, 775, 2020, -1, 1],
  [310, 980, 220, 1, 0],
  [1220, 1890, 220, -1, 0],
]
export const returnAt = 280
export function suitcase(index, t) {
  // Racetrack, two 12 m straights joined by semicircles of radius 2 m.
  const turn = 2 * Math.PI,
    length = 24 + turn * 2
  let d = ((t / 28 + index / 6) % 1) * length
  if (d < 12) return { x: 194 + d, z: 1502, rot: 0 }
  if ((d -= 12) < turn) return { x: 206 + 2 * Math.sin(d / 2), z: 1500 + 2 * Math.cos(d / 2), rot: d / 2 }
  if ((d -= turn) < 12) return { x: 206 - d, z: 1498, rot: Math.PI }
  d -= 12
  return { x: 194 - 2 * Math.sin(d / 2), z: 1500 - 2 * Math.cos(d / 2), rot: Math.PI + d / 2 }
}
export const tag = (i) => tags[i % 3] + '带 ' + (i < 3 ? 27 : 72)
export const letters = ['A', 'F', 'K']
export const minutes = ['05', '15', '25', '35', '45', '55']
export function manifest(seed) {
  const bag = seed % 6,
    line = (seed >>> 4) % 3,
    wing = (seed >>> 8) % 2,
    target = (seed >>> 12) % 3
  const prefix = 310 + ((seed >>> 15) % 670)
  const flights = letters.map(
    (letter, i) => letter + prefix + '-' + [27, 72, 42][(i + 3 - line + (bag >= 3 ? 1 : 0)) % 3],
  )
  return {
    bag,
    line,
    wing,
    target,
    flights,
    flight: flights[line],
    clock: (seed >>> 20) % 6,
    pier: wing ? 'W' : 'C',
    tail: ['B-702', 'B-207', 'B-720'][target],
    time: 0,
    hand: 0,
    count: 0,
    cycle: 0,
  }
}
export const standX = (wing, i) => sides[wing] + (i - 1) * 34
export const gateStamp = (f) => letters[(f.target + f.line + 1) % 3]
export function airportHint(s) {
  const f = s.airport,
    n = s.done.length
  const near = eastWest[f.wing],
    far = eastWest[1 - f.wing]
  return [
    f.time >= returnAt
      ? '十圈了。到转盘西边的失物招领处领箱。'
      : '存根写着「' + tag(f.bag) + '」。留意转盘上箱子的捆带和号码。',
    '箱子夹层有张旧票。去东边旅行社的 0 号柜台查一下。',
    '只认票根末两位。值机柜台就在旅行社东边。',
    '拿好登机牌。坐北边的扶梯，到换乘厅看最新的航班屏。',
    f.flight + ' 改走' + near + '侧连廊。会面点的钟要停在 ' + minutes[f.clock] + ' 分。',
    '从会面点往北，到' + f.pier + ' 区玻璃前找尾号 ' + f.tail + ' 的飞机。',
    '机位撤了。沿候机厅去' + far + '侧，途中留意灯箱的倒影。',
    '去' + far + '端的休息室，照着地面倒影的字母，选压印台。',
    '登机口改到正中的 M17。离港屏显示 1000 以内可以验票。',
    '沿着廊桥走到机舱口。',
  ][n]
}
export function airportLayout(cell) {
  const w = Math.ceil(2200 / cell),
    h = Math.ceil(1600 / cell),
    edge = '#'.repeat(w),
    row = '#' + '.'.repeat(w - 2) + '#',
    grid = [edge, ...Array(h - 2).fill(row), edge]
  const at = (i, j) => grid[j]?.[i],
    place = (x, z, baseY = z <= 1458 ? height : 0) => ({
      x,
      z,
      baseY,
      i: Math.floor(x / cell),
      j: Math.floor(z / cell),
    })
  const space = new Strata(36, 0)
  for (const [x0, x1, z0, z1, y] of halls) if (y) space.slab(x0, x1, z0, z1, y)
  const slope = space.slab(1097.7, 1102.3, 1458, 1470, height, 0, { alongZ: true, steps: 34 })
  space.rail(slope, -1)
  space.rail(slope, 1)
  const items = [],
    spawn = place(200, 1515)
  const add = (x, z, label, n, index = 0) =>
    items.push({
      ...place(x, z),
      label,
      n,
      index,
      id: items.length,
      kind: n === 10 ? 'exit' : 'airport',
      s: n === 10 ? 'X' : 'F',
      free: true,
      rot: 0,
    })
  for (let i = 0; i < 6; i++) add(200, 1500, '取下行李', 1, i)
  add(142, 1495, '领取滞留行李', 1, 6)
  add(550, 1494, '展开航班目录', 2)
  counters.forEach((x, i) => add(x, 1488, '打印登机牌', 3, i))
  sides.forEach((x, i) => {
    add(x, 894, '按停分针', 5, i)
    add(x, 202, '核对机尾编号', 6, i)
    for (let j = 0; j < 3; j++) add(x + (j - 1) * 5, 227, '压印登机联', 8, i * 3 + j)
  })
  add(1100, 207, '扫描登机牌', 9)
  add(1100, 163, '登机', 10)
  const obstacles = []
  const addBox = (x, z, a, b) => obstacles.push({ x, z, a, b })
  addBox(200, 1500, 8.36, 2.45)
  addBox(142, 1494.6, 1.86, 0.76)
  addBox(550, 1493.3, 3.56, 0.91)
  for (const x of counters) addBox(x, 1487.62, 1.86, 0.8)
  for (const x of sides) {
    addBox(x, 893.7, 0.52, 0.5)
    for (const dx of [-5, 0, 5]) addBox(x + dx, 227.25, 0.85, 0.46)
  }
  const bins = new Map()
  const bin = (x, z) => Math.floor(x / 32) * 1000 + Math.floor(z / 32)
  const fixture = (x, z, a, b) => {
    for (let i = Math.floor((x - a) / 32); i <= Math.floor((x + a) / 32); i++)
      for (let j = Math.floor((z - b) / 32); j <= Math.floor((z + b) / 32); j++) {
        const k = i * 1000 + j
        if (!bins.has(k)) bins.set(k, [])
        bins.get(k).push({ x, z, a, b })
      }
  }
  for (const o of obstacles) fixture(o.x, o.z, o.a, o.b)
  for (const [a, b, mid, dir, vertical] of walks) {
    for (const d of [-1, 1]) {
      const side = mid + 1.41 * d,
        center = (a + b) / 2,
        extent = (b - a) / 2
      if (vertical) fixture(side, center, 0.085, extent)
      else fixture(center, side, extent, 0.085)
    }
  }
  const furniture = []
  function prop(name, x, z, rot, a, b, y = z < 1458 ? height : 0) {
    furniture.push({ name, x, z, rot, y, a, b })
    fixture(x, z, a, b)
  }
  // Linked banks of seating leave both the centre and the windows passable.
  for (const z of [220, 900])
    for (let x = 235; x < 1980; x += 72) {
      if (Math.abs(x - 1100) < 65) continue
      for (let j = 0; j < 4; j++)
        for (const sign of [-1, 1])
          prop('metro-platform-bench', x + j * 2.14, z + sign * 10, sign < 0 ? Math.PI : 0, 1, 0.31)
      prop('empty-mall-planter', x + 11, z + 10, 0, 1.37, 1.3)
    }
  for (const x of sides)
    for (let z = 282; z < 870; z += 76) {
      for (const dx of [-11, 11]) prop('empty-mall-bench', x + dx, z, Math.PI / 2, 0.34, 0.9)
      prop('empty-mall-planter', x + 11, z + 5, 0, 1.38, 1.3)
    }
  for (let x = 250; x < 1000; x += 66) {
    prop('checkout-counter', x, 1484, 0, 1.76, 0.87)
    prop('empty-mall-planter', x, 1515, 0, 1.37, 1.3)
  }

  // Use the same footprints for the rendered furniture and collision tests.
  const planter = (x, z) => prop('empty-mall-planter', x, z, 0, 1.36, 1.31)
  const rail = (x, z, angle = 0) =>
    prop('steel-crowd-control-barrier', x, z, angle, angle ? 0.31 : 1.21, angle ? 1.21 : 0.31)
  const kiosk = (x, z) => prop('atm-kiosk', x, z, 0, 0.42, 0.45)
  const trolley = (x, z, r) => prop('blue-hand-trolley', x, z, r, 0.37, 0.31)
  const banquette = (x, z, count, yaw = 0) => {
    for (let i = 0; i < count; i++) prop('leather-banquette-bench', x + i * 1.42, z, yaw, 0.71, 0.29)
  }
  const shop = (x, z) => {
    for (let i = 0; i < 4; i++) prop('coffee-bar-counter', x + i * 1.2, z, 0, 0.6, 0.4)
    kiosk(x + 5, z - 0.5)
    planter(x - 2.4, z)
    banquette(x, z - 3.1, 3, Math.PI)
  }
  for (const d of [-1, 1]) {
    planter(200 + d * 12.3, 1501.4)
    for (let i = 0; i < 3; i++) trolley(200 + d * (9.7 + i * 0.73), 1505.6, -0.23 * d)
    for (let i = 0; i < 2; i++) rail(200 + d * (5 + i * 2.45), 1508)
    for (let i = 0; i < 4; i++)
      prop('metro-platform-bench', 200 + d * (6.3 + i * 2.04), 1513, Math.PI, 1, 0.31)
    planter(550 + d * 6.54, 1493)
    rail(550 + d * 4.72, 1495, Math.PI / 2)
    prop('ticket-gate-row', 1100 + d * 5.9, 204, 0, 3.2, 2.25)
    prop('ticket-gate-row', 1100 + d * 6.1, 1475, 0, 3.2, 2.25)
    kiosk(1100 + d * 1.8, 207)
    for (let i = 0; i < 3; i++) rail(1100 + d * 2.27, 209 + i * 2.45, Math.PI / 2)
    banquette(1100 + d * 12 - 2, 893, 4)
    planter(1100 + d * 7.6, 893)
    for (const x of sides) {
      banquette(x + d * 9 - 2, 213, 4, Math.PI)
      planter(x + d * 6.6, 226.2)
      kiosk(x + d * 10.8, 228)
      planter(x + d * 9, 893)
    }
  }
  for (const x of counters) {
    kiosk(x + 3, 1487.7)
    trolley(x - 2.7, 1487.8, 0.64)
    rail(x - 5, 1488)
    rail(x + 5, 1488)
  }
  for (const x of [178, 228, 406, 526, 774, 929]) shop(x, 1493)
  for (const x of [180, 2020]) shop(x - 2, 233)
  for (const z of [314, 555, 786, 1049, 1325]) {
    for (const x of z > 920 ? [1100] : sides) shop(x + 6, z)
  }
  for (let x = 320; x < 1900; x += 239) {
    if (Math.abs(1100 - x) > 50) {
      shop(x, 233)
      shop(x, 912)
    }
  }
  for (const x of [383, 712, 860]) {
    for (const d of [-1, 1]) {
      banquette(x, 1500 + d * 6.3, 5, d > 0 ? Math.PI : 0)
      planter(x - 2.9, 1500 + d * 6.3)
      kiosk(x + 7.4, 1500 + d * 6.5)
    }
  }
  const map = {
    w,
    h,
    idx: 5,
    l: airport,
    episode: 18,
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
    furniture,
    supplyList: [
      { ...place(205, 1505), kind: 'water', id: 0, zone: -1 },
      { ...place(548, 1496), kind: 'bar', id: 1, zone: -1 },
    ],
  }
  map.collision = (x, z, y = 0) => {
    if (z > 1458 && z < 1470) return Math.abs(x - 1100) > 2.25
    if (z <= 1458 && y < height - 0.23) return true
    if (!halls.some(([a, b, c, d]) => x >= a && x <= b && z >= c && z <= d)) return true
    if (z < 201 && !map.boarding) return true
    if (z < 201 && Math.abs(x - 1100) > 2.9) return true

    return !!bins.get(bin(x, z))?.some((o) => Math.abs(x - o.x) < o.a && Math.abs(z - o.z) < o.b)
  }
  map.convey = (p, dt) => {
    if (p.vy || p.lift) return
    const x = p.x,
      z = p.z
    if (z >= 1458 && z <= 1470 && Math.abs(x - 1100) < 2.24) return [0, (x < 1100 ? -1 : 1) * dt * 0.87]
    if (x > 199 && x < 201 && z > 1506 && z < 1522) return [0, -dt * 1.28]
    for (const [a, b, mid, dir, vertical] of walks) {
      const along = vertical ? z : x,
        across = (vertical ? x : z) - mid
      if (along > a && along < b && Math.abs(across) < 1.36)
        return vertical ? [0, dir * dt * 1.46] : [dir * dt * 1.46, 0]
    }
  }
  return map
}
export function airportFocus(map, p, s, sight) {
  const f = s.airport,
    n = s.done.length
  if (!f) return
  let best = Infinity,
    choice
  for (const item of map.items) {
    if (item.n !== n + 1) continue
    const o = { ...item }
    if (o.n === 1) {
      if ((o.index === 6) !== f.time >= returnAt) continue
      if (o.index < 6) {
        Object.assign(o, suitcase(o.index, f.time))
        o.label += '　' + tag(o.index)
      }
    }
    if (o.n === 3) o.label += '　' + f.flights[o.index]
    if (o.n === 5) o.label += '　' + minutes[Math.floor(f.hand) % 6] + ' 分'
    if (o.n === 6) o.label += '　' + f.tail
    if (o.n === 8) o.label += '　' + letters[o.index % 3]
    if (o.n === 9) o.label += '　' + Math.ceil(f.count)
    const d = Math.hypot(p.x - o.x, p.z - o.z),
      view = sight(p, o)
    if (
      d > 2.55 ||
      Math.abs(p.baseY - o.baseY) > 1 ||
      d > best ||
      (d > 0.62 && view < 0.32 && o.n !== 6 && !(o.n === 1 && p.pitch < -0.4))
    )
      continue
    best = d
    choice = { o, target: 'airport/' + o.id + '/' + f.cycle }
  }
  return choice
}
