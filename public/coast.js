import { Strata } from './strata.js'
const title = 'Level 48 · 日落沙滩'
export const coast = {
  title,
  levelName: title,
  profile: 5,
  actor: 5,
  coast: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'THE SUNSET BEACH',
  subtitle: '海台停播',
  place: '日落沙滩 · 海岸电台',
  intro: '海面上有两根石柱。靠岸的那只船里，收音机还开着。',
  mission: '沿岸找回失联的船，给它指路。',
  tip: '按住 Tab 查看海图和队友。',
  map: '',
  layer: {
    number: 48,
    title: '日落沙滩',
    label: title,
    author: 'SolarisExplosive',
    translator: 'Other Else',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-48',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-14672445/level-48',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-14149839/level-48',
  },
}
export const width = 3050,
  depth = 740
export const shore = (x) =>
  260 + 20 * Math.sin(x * 0.009) + 11 * Math.sin(x * 0.017 + 1) + 5 * Math.cos(x * 0.039)
export const tide = (t) => 0.19 * Math.sin(t * 0.77) + 0.052 * Math.sin(t * 1.71)
const ramp = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
// South is at the top of the route card, matching the view from the hospital window.
export const sites = [
  ['搁浅的小艇', 125, 13],
  ['双礁', 585, 12],
  ['海景别墅', 1040, 96],
  ['退潮湾', 1520, 0],
  ['晒网场', 1990, 24],
  ['白帆角', 2450, 30],
  ['山顶旅馆', 2860, 219],
  ['风倒林', 2460, 325],
  ['中继站', 1990, 258],
  ['果园', 1510, 287],
  ['广播室', 1000, 253],
  ['瞭望坡', 518, 187],
  ['回水湾', 117, 226],
].map(([name, x, z], i) => ({ name, x, z: shore(x) + z, i }))
export const villas = [sites[2], sites[6], sites[10]]
export const pillar = [
  { x: 585, z: shore(585) - 64 },
  { x: 585, z: shore(585) - 154 },
]
export const sail = { x: 2538, z: shore(2450) - 134 }
export const stationHz = [72, 85, 91, 108]
export const channel = (seed) => (seed >>> 6) % 4
export const pattern = (seed) => [(seed >>> 2) % 2, (seed >>> 9) % 2, 1 - ((seed >>> 2) % 2)]
export const names = ['短', '长']
export const bearing = (seed) => (seed >>> 12) % 3
export const skyPoint = (k) => ({ x: sites[11].x - 112 + k * 112, z: shore(518) - 122 })
export const tube = (q, k) => q.time % 5 >= k * 0.81 && q.time % 5 < k * 0.81 + 0.39
export const beaconOn = (t, seed) => {
  const i = Math.floor((t % 6) / 1.35)
  return i < 3 && (t % 6) - i * 1.35 < (pattern(seed)[i] ? 0.91 : 0.31)
}
const base = (x, z) => {
  const d = z - shore(x)
  return (
    Math.min(7.3, d * 0.073) +
    ramp((d - 13) / 70) * (0.46 * Math.sin(x * 0.11 + z * 0.05) + 0.51 * Math.sin(z * 0.12)) +
    ramp((d - 112) / 163) *
      (8.5 + 5.9 * Math.cos(x * 0.014 + z * 0.023) + 2.7 * Math.sin(z * 0.082 + x * 0.029)) +
    ramp((d - 356) / 218) *
      (89 +
        37 * Math.sin(x * 0.029 + z * 0.022) +
        17 * Math.cos(x * 0.061 - z * 0.053) +
        12 * Math.sin(z * 0.091 + x * 0.118))
  )
}
for (const a of sites) a.y = base(a.x, a.z)
export function ground(x, z) {
  let y = base(x, z)
  for (const a of sites)
    if (Math.abs(x - a.x) < 40 && a.i !== 3) {
      const d = dist({ x, z }, a)
      if (d < 40)
        y +=
          (a.y - y) *
          (1 -
            ramp(
              (d - (a.i === 0 || a.i === 1 || a.i === 4 ? 4 : 17)) /
                (a.i === 0 || a.i === 1 || a.i === 4 ? 7 : 23),
            ))
    }
  return y
}
export const place = (x, z) => ({ x, z, baseY: ground(x, z) })
export const tasks = [
  '从小艇旁的箱子里拿海图和望远镜。',
  '去双礁。沿水线左右移动，让近处的石柱正好挡住远处那根，按 F 测向。',
  '进海景别墅。数一下指示灯每轮闪几下，从左往右数到那台收音机。',
  '退潮湾的箱子进了水。等浪退下去，拿出里面的磁带。',
  '晒网场有只海龟困在网里。蹲下把网挑开。',
  '白帆角的三脚架能照到海上的白帆。对准它，等船灯亮起再打信号。',
  '去山顶旅馆。看墙上信号灯三次闪光的长短，用桌上两只开关回电。',
  '沿林带到风倒林。找出哪一组天线能收到人声。',
  '到中继站，转动天线。信号最强时按下发射键。',
  '去果园接磁带。按住 Tab 看带盘上抄的顺序，先绕对方向再接头。',
  '到广播室，把刚才听到的船名对上录音机。',
  '到瞭望坡，把亮着灯的那只船放进取景框。',
  '去回水湾。穿过岸台后那道有白光的拱廊。',
]
export const coastHint = (s) => tasks[s.done.length] || tasks.at(-1)
export const vessels = ['白鹭', '南风', '朝阳']
export function coastStatus(s, p) {
  const q = s.coast,
    n = s.done.length,
    a = sites[n]
  if (!q || !a) return ''
  if (n === 3 && dist(p, a) < 20) return tide(q.time) < -0.055 ? '沙露出来了' : '浪还没退'
  if (n === 8 && dist(p, a) < 16) return '天线　' + q.angle * 45 + '°　　信号 ' + strength(q, s.nonce) + '/5'
  if (n === 6 && dist(p, a) < 18) return '回电　' + q.reply.map((k) => names[k]).join('　')
  if (n === 9 && dist(p, a) < 19) return '绕带　' + q.reel.map((k) => (k ? '右' : '左')).join('　')
  if (n === 7 && dist(p, a) < 70)
    return '收音　' + Math.max(0, Math.floor(100 - dist(p, aerial(bearing(s.nonce))) * 3)) + '%'
  return ''
}
export const aerial = (k) => place(sites[7].x + (k - 1) * 19, sites[7].z)
export const strength = (q, seed) =>
  5 -
  Math.min(Math.abs(q.angle - (1 + ((seed >>> 13) % 7))), 8 - Math.abs(q.angle - (1 + ((seed >>> 13) % 7))))
export const winding = (seed) => [bearing(seed) % 2, 1 - (bearing(seed) % 2), (seed >>> 14) % 2]
export const vessel = (seed) => (seed >>> 17) % 3
// The forest service path connects the backs of the three compounds to the cliffs.
export const legs = sites.map((b, i) => {
  if (!i) return []
  const a = sites[i - 1],
    start = { x: a.x, z: a.z - (villas.includes(a) ? 11 : a.i === 9 ? 1.4 : 0) },
    end = { x: b.x, z: b.z - (villas.includes(b) ? 11 : b.i === 9 ? 1.4 : 0) }
  const way = [start]
  if (villas.includes(a)) way.push({ x: a.x + Math.sign(b.x - a.x) * 18, z: start.z })
  for (let j = 1; j < 10; j++) {
    const u = j / 10,
      x = start.x + (end.x - start.x) * u
    way.push({ x, z: Math.max(shore(x) + 8, start.z + (end.z - start.z) * u) })
  }
  if (villas.includes(b)) way.push({ x: b.x + Math.sign(a.x - b.x) * 18, z: end.z })
  way.push(end)
  return way
})
export function coastLayout(cell) {
  const w = Math.ceil(width / cell),
    h = Math.ceil(depth / cell),
    edge = '#'.repeat(w),
    row = '#' + '.'.repeat(w - 2) + '#',
    grid = [edge, ...Array(h - 2).fill(row), edge],
    at = (i, j) => grid[j]?.[i]
  const space = new Strata(210, -30)
  const floors = space.floor.bind(space),
    fits = space.fits.bind(space)
  space.floor = (x, z, y) => Math.max(ground(x, z), floors(x, z, y))
  space.fits = (x, z, y, r, h) =>
    ground(x, z) <= y + 0.24 &&
    fits(x, z, y, r, h) &&
    !doors.some(
      (o) => !(map.openMask & (1 << o.n)) && Math.abs(o.x - x) < 1.11 + r && Math.abs(o.z - z) < 0.13 + r,
    ) &&
    !walls.some((o) => Math.abs(o.x - x) < o.w / 2 + r && Math.abs(o.z - z) < o.d / 2 + r)
  space.layers = (x, z) => [
    ground(x, z),
    ...space.slabs.filter((o) => x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1).map((o) => o.y0),
  ]
  const items = [],
    props = [],
    barriers = [],
    walls = [],
    doors = [],
    palms = []
  function add(n, label, k = 0, dx = 0, dz = 0, action = 'work') {
    const a = sites[n]
    items.push({
      ...place(a.x + dx, a.z + dz),
      label,
      n,
      k,
      action,
      id: items.length,
      kind: n === 12 ? 'exit' : 'coast',
      s: n === 12 ? 'X' : 'F',
      rot: 0,
      free: true,
    })
  }
  function block(x, z, w, d, y, high) {
    barriers.push({ x, z, w: w / 2, d: d / 2, y, high })
  }
  function prop(id, x, z, yaw = 0, scale = 1, lift = 0, site = -1) {
    props.push({ id, x, z, yaw, scale, y: ground(x, z) + lift, site })
  }
  const spawn = place(125, sites[0].z + 3.4)
  add(0, '打开防水箱')
  add(1, '对齐双礁测向')
  for (let k = 0; k < 4; k++) add(2, '收听 ' + stationHz[k] + ' MHz', k, (1.5 - k) * 1.55, 2)
  add(3, '取出磁带')
  add(4, '挑开渔网')
  add(5, '向白帆打信号')
  for (let k = 0; k < 2; k++) add(6, '发送' + names[k] + '讯', k, (k - 0.5) * 1.83, 2)
  for (let k = 0; k < 3; k++) add(7, '接收呼叫', k, (k - 1) * 19)
  add(8, '转动天线', 0, -1)
  add(8, '发射', 1, 1)
  for (let k = 0; k < 2; k++) add(9, k ? '向右绕带' : '向左绕带', k, (k - 0.5) * 2.1)
  for (let k = 0; k < 3; k++) add(10, '播放「' + vessels[k] + '」', k, (k - 1) * 1.92, 2)
  add(11, '确认船位')
  add(12, '穿过水帘')
  for (const a of villas) {
    const { x, z, y, i } = a
    add(i, '推门', 0, 0, -6, 'door')
    doors.push(items.at(-1))
    const wall = (u, v, s, t) => {
      block(x + u, z + v, s, t, y, 4.5)
      walls.push({ x: x + u, z: z + v, w: s, d: t, y, i })
    }
    wall(0, 6, 23.8, 0.25)
    for (const k of [-1, 1]) {
      wall(11.9 * k, 0, 0.25, 12)
      wall(6.5 * k, -6, 10.8, 0.22)
      wall(k * 5, -2.4, 0.23, 7.2)
      prop(k < 0 ? 'corner-sofa' : 'double-bed', x + 8.1 * k, z - 1.4, k * 1.57, 1, 0)
      block(x + 8.1 * k, z - 1.4, 2.1, 2.9, y, 0.67)
      space.slab(x + 8.1 * k - 1.05, x + 8.1 * k + 1.05, z - 2.85, z + 0.05, y + 0.67)
      prop('potted-aspidistra', x + k * 10.6, z + 4.3, 1, 1.35)
      prop('folded-towel-stack', x + 8.1 * k, z - 1.4, 0.34, 1, 0.72)
    }
    block(x + 11.29, z + 1.76, 0.79, 2.43, y, 2.38)
    block(x - 7.2, z + 2.3, 1.23, 0.73, y, 0.57)
    block(x + 2.93, z - 6.99, 1.85, 0.52, y, 0.81)
    for (const k of [-1, 1]) {
      block(x + k * 6.35, z - 9.26, 1.1, 1.94, y, 0.44)
      block(x + k * 9.8, z + 5.4, 1.4, 0.76, y, 1.06)
      block(x + k * 3.93, z - 3.91, 1.01, 1.05, y, 0.91)
      space.slab(x + k * 6.35 - 0.55, x + k * 6.35 + 0.55, z - 10.23, z - 8.29, y + 0.44)
    }
    prop('chinese_tea_table', x - 7.2, z + 2.3)
    prop('vintage_suitcase', x + 9.8, z + 2.6, 0.26)
    const span = i === 2 ? 6.16 : i === 6 ? 3.96 : 5.8
    block(x, z + 2, span, 1.06, y, 0.985)
    for (const o of items.filter((o) => o.n === i && o.action !== 'door')) {
      prop(
        i === 2 ? 'vintage_radio_transceiver' : i === 6 ? 'white-light-switch' : 'cassette_player',
        o.x,
        o.z,
        Math.PI,
        i === 6 ? 3.65 : 1.48,
        0.99,
      )
    }
  }
  for (const o of items) {
    if ([2, 6, 10, 12].includes(o.n)) continue
    const id = [
      'cooler-box',
      'camera-tripod',
      null,
      'cooler-box',
      'sea-turtle',
      'camera-tripod',
      null,
      'radio-mast-camp',
      'vintage_radio_transceiver',
      'cassette_player',
      null,
      'camera-tripod',
    ][o.n]
    prop(id, o.x, o.z, Math.PI, o.n === 7 ? 0.58 : o.n === 9 ? 1.68 : 1, o.n === 9 ? 0.568 : 0, o.n)
    if (o.n === 9) block(o.x, o.z, 1.47, 0.84, o.baseY, 0.568)
  }
  prop('fishing-landing-net', sites[4].x, sites[4].z, 0, 1.5, 0.22, 4)
  prop('rowboat', 122.7, sites[0].z - 0.7, -0.85, 1, -0.17)
  prop('surfboard', 120.6, sites[0].z - 0.4, 0.31)
  prop('radio-mast-camp', sites[8].x, sites[8].z + 4)
  // Keep the beach, forest cable and paths between the waypoints clear of trunks.
  let seed = 4891
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const route = legs.flatMap((leg) => leg.slice(1).map((a, i) => [leg[i], a]))
  const clearPath = (x, z) =>
    route.some(([a, b]) => {
      const dx = b.x - a.x,
        dz = b.z - a.z,
        t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
      return Math.hypot(x - a.x - t * dx, z - a.z - t * dz) < 4
    })
  for (let j = 0; j < 1570; j++) {
    const x = rand() * width,
      z = shore(x) + (j < 400 ? 18 + rand() * 152 : 199 + rand() * 231)
    if (clearPath(x, z) || sites.some((a) => dist(a, { x, z }) < 23)) continue
    if (
      z < sites[11].z &&
      [0, 1, 2].some((k) => Math.abs(x - sites[11].x - ((k - 1) * 112 * (sites[11].z - z)) / 309) < 8)
    )
      continue
    const k = 3.18 + rand() * 4.5
    palms.push({ x, z, y: ground(x, z) - 0.15, k, r: rand() * 6.28 })
  }
  for (const [x, z, k] of [
    [116, 287, 5.6],
    [134, 297, 6.6],
    [136, 295, 4.4],
    [110, 294, 6.8],
    [119, 298, 4.7],
  ])
    palms.push({ x, z, y: ground(x, z) - 0.15, k, r: rand() * 6.28 })
  for (const a of villas)
    for (const [dx, dz, k] of [
      [-14, -12, 10.6],
      [-16.5, -10, 7.2],
      [-17.9, 1.8, 11.1],
      [16.5, -8.7, 9.3],
      [16, -6.3, 12.7],
      [9, 9, 13.1],
      [-6, 11, 10.4],
      [-8, 14, 14.5],
      [-10.9, -17.9, 8.4],
    ]) {
      palms.push({ x: a.x + dx, z: a.z + dz, k, r: rand() * 6.28 })
    }
  // A broken canopy along the inland ridge. Keep clear of the signal paths.
  for (let i = 0; i < 238; i++) {
    const ox = rand() * 3023,
      oz = shore(ox) + 38 + rand() * 341
    for (let j = 0; j < 12; j++) {
      const x = ox + rand() * 35 - 17,
        z = oz + rand() * 27 - 13
      if (clearPath(x, z) || sites.some((a) => dist(a, { x, z }) < 18)) continue
      if (z < sites[11].z && Math.abs(x - sites[11].x) < 154) continue
      palms.push({ x, z, k: 6.1 + rand() * 8.2, r: rand() * 6.28 })
    }
  }
  const trees = new Map(),
    bin = (x, z) => Math.floor(x / 12) * 100 + Math.floor(z / 12)
  for (const a of palms)
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++) {
        const key = bin(a.x, a.z) + 100 * i + j
        if (!trees.has(key)) trees.set(key, [])
        trees.get(key).push(a)
      }
  const map = {
    w,
    h,
    l: coast,
    episode: 23,
    idx: 5,
    space,
    spawn,
    items,
    props,
    walls,
    palms,
    doors,
    openMask: 0,
    exit: items.find((o) => o.kind === 'exit'),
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
    paths: sites,
    supplyList: [{ ...place(121, sites[0].z + 2), kind: 'water', id: 0, zone: -1 }],
  }
  map.convey = (p) => {
    const d = shore(p.x) - p.z
    return d > 7 ? [0, Math.min(2.7, (d - 7) * 0.74)] : null
  }
  map.collision = (x, z, y = 0) => {
    if (x < 23 || x > 3020 || z < shore(x) - 11 || z > shore(x) + 391) return true
    if (trees.get(bin(x, z))?.some((a) => dist(a, { x, z }) < a.k * 0.048)) return true
    if (
      doors.some((o) => !(map.openMask & (1 << o.n)) && Math.abs(o.x - x) < 1.11 && Math.abs(o.z - z) < 0.13)
    )
      return true
    return barriers.some((a) => Math.abs(x - a.x) < a.w && Math.abs(z - a.z) < a.d && y < a.y + a.high - 0.01)
  }
  return map
}
export function coastFocus(map, p, s, sight) {
  if (!s.coast || p.transit) return
  let best = Infinity,
    pick
  for (const o of map.items) {
    const door = o.action === 'door'
    if (!door && o.n !== s.done.length) continue
    const d = dist(o, p),
      scope = [1, 5, 11].includes(o.n)
    if (d > best || d > (o.n === 1 ? 19 : 2.55) || Math.abs(p.baseY - o.baseY) > 1.6) continue
    if (!scope && d > 0.55 && sight(p, o) < 0.45) continue
    const open = map.openMask & (1 << o.n)
    if (door && open && Math.abs(p.z - o.z) < 0.39) continue
    const label = door && open ? '关门' : o.label
    pick = { o: { ...o, label }, target: 'coast/' + o.id + '/' + (door ? +!!open : o.n) }
    best = d
  }
  return pick
}
