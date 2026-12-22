import { Strata } from './strata.js'

const title = 'Level 34 · 下水道'
export const sewer = {
  title,
  levelName: title,
  profile: 5,
  actor: 6,
  sewer: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'SEWER SYSTEM',
  subtitle: '三号溢流口',
  place: '下水道',
  intro: '雨停了。井盖下面，水还在涨。',
  mission: '捡起手电，沿水槽找黄绳。',
  tip: '看见笑脸，关灯，低头。',
  map: '',
  layer: {
    number: 34,
    title: '下水道',
    label: title,
    author: 'imadgalaxyx',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-34',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-14468202/level-34',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-13989740/level-34',
  },
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const at = (i, j, x = 0, z = 0) => ({ x: i * 4 + x, z: j * 4 + z, baseY: 0 })
export const trunks = [
  [20, 105],
  [20, 84],
  [34, 84],
  [34, 62],
  [12, 62],
  [12, 42],
  [42, 42],
  [42, 25],
  [62, 25],
  [62, 51],
  [78, 51],
  [78, 73],
  [58, 73],
  [58, 96],
  [91, 96],
  [91, 63],
  [109, 63],
  [109, 31],
  [94, 31],
  [94, 10],
  [71, 10],
  [71, 4],
]
export const routes = [
  trunks,
  [
    [34, 80],
    [26, 80],
    [26, 66],
    [34, 66],
  ],
  [
    [62, 32],
    [70, 32],
    [70, 46],
    [62, 46],
  ],
  [
    [91, 88],
    [100, 88],
    [100, 68],
    [91, 68],
  ],
  [
    [24, 42],
    [24, 48],
    [34, 48],
    [34, 42],
  ],
  [
    [58, 81],
    [52, 81],
    [52, 89],
    [58, 89],
  ],
]
export const tunnels = new Map()
const key = (i, j) => i + 128 * j
const dirs = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
export function tile(x, z) {
  return tunnels.get(key(Math.round(x / 4), Math.round(z / 4)))
}
function cell(i, j) {
  const k = key(i, j)
  if (!tunnels.has(k)) tunnels.set(k, { ...at(i, j), i, j, k, arms: 0 })
  return tunnels.get(k)
}
for (const route of routes) {
  for (let n = 1; n < route.length; n++) {
    let [i, j] = route[n - 1]
    const [a, b] = route[n],
      di = Math.sign(a - i),
      dj = Math.sign(b - j)
    const side = dirs.findIndex(([x, z]) => x === di && z === dj)
    while (i !== a || j !== b) {
      const u = cell(i, j)
      i += di
      j += dj
      const v = cell(i, j)
      u.arms |= 1 << side
      v.arms |= 1 << (side + 2) % 4
    }
  }
}
for (const a of tunnels.values()) {
  if (a.j === 4 && a.i === 71) a.arms |= 1
  a.ns = (a.arms & 5) === 5
  a.ew = (a.arms & 10) === 10
  a.line = a.arms === 5 || a.arms === 10
  a.shaft = a.line && ((a.i * 17 + a.j * 13) % 19 === 0 || (a.i === 20 && a.j === 104))
  a.vent = a.line && !a.shaft && (a.i * 7 + a.j * 13) % 11 === 0
  // The downloaded units open S, SE, NSE and NS respectively. Rotate the
  // same connectivity mask for rendering, collision and propagation.
  let mask = a.arms
  for (let turn = 0; turn < 4; turn++) {
    const type = {
      4: 'dead-end',
      6: 'corner',
      7: 't-junction',
      5: a.shaft ? 'ladder-shaft' : a.vent ? 'pipe-outlet' : 'straight',
    }[mask]
    if (type) {
      a.type = type
      a.yaw = (-turn * Math.PI) / 2
      break
    }
    mask = (mask >> 1) | ((mask & 1) << 3)
  }
  if (!a.type) throw Error('下水道接头缺失 ' + a.k)
}
export function wallAt(x, z) {
  if (z < 14) {
    const dx = x - 284,
      dz = z - 10
    return (
      Math.abs(dx) > 4.73 ||
      z < 6.02 ||
      (z > 13.63 && Math.abs(dx) > 1.51) ||
      (dx > -3.65 && dx < -1.15 && dz < 0.86) ||
      (dx > 2.68 && dz < -1.85) ||
      (dx > 0.85 && dz < -2.82) ||
      (dx > 3.92 && Math.abs(dz) < 1.4)
    )
  }
  const a = tile(x, z)
  if (!a) return true
  const u = x - a.x,
    v = z - a.z
  return !(
    (Math.abs(u) <= 1.56 && (Math.abs(v) <= 1.56 || a.arms & (v < 0 ? 1 : 4))) ||
    (Math.abs(v) <= 1.56 && a.arms & (u > 0 ? 2 : 8))
  )
}
export function blocked(a, b) {
  const n = Math.ceil(dist(a, b) * 4)
  for (let k = 1; k < n; k++)
    if (wallAt(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n)) return true
  return false
}
export function channel(p) {
  const a = tile(p.x, p.z)
  if (!a) return 2
  const x = p.x - a.x,
    z = p.z - a.z
  // Same centre square and open arms as the water mesh, including junctions.
  if (Math.max(Math.abs(x), Math.abs(z)) < 0.64) return 0
  if (Math.abs(x) < 0.64 && a.arms & (z < 0 ? 1 : 4)) return x
  if (Math.abs(z) < 0.64 && a.arms & (x < 0 ? 8 : 2)) return z
  return 2
}
export const isWet = (p) => Math.abs(channel(p)) < 0.64
export const tide = (t) => 0.5 + 0.5 * Math.sin((t * Math.PI) / 12)
export const crest = (t) => tide(t) > 0.67
export const surge = (p) =>
  p.z === undefined
    ? false
    : (Math.abs(p.z - 168) < 1.65 && p.x > 57 && p.x < 154) ||
      (Math.abs(p.x - 364) < 1.65 && p.z > 266 && p.z < 368) ||
      (Math.abs(p.z - 384) < 1.65 && p.x > 240 && p.x < 357)
export const steamAt = (t) => Math.sin(t * 1.13) > 0.06
export const hot = (p) => Math.abs(p.x - 376) < 1.75 && p.z > 69 && p.z < 116
export const pocket = (s) => (s.nonce % 2 ? 70 : 62)
export const pattern = (s) =>
  [
    [1, -1, 1],
    [-1, 1, 1],
    [1, 1, -1],
    [-1, -1, 1],
  ][(s.nonce >>> 1) % 4]
export const stations = [
  [20, 94, '绳盘', '解下测深绳', '沿水槽找黄绳。'],
  [34, 72, '工具袋', '取下扳手', '去岔道找扳手或配重，带走一件就行。'],
  [16, 62, '拦污栅', '拉起卡死的拦污栅', '去西侧拦污栅。'],
  [42, 37, '高水线', '系紧绳头', '贴石沿走，别让绳头泡在水里。'],
  [62, 30, '分水井', '放下浮筒', '把浮筒放进分水井，看看往哪边漂。'],
  [62, 39, '回水弯', '捞起浮筒', '找浮筒停下来的那条沟。'],
  [78, 64, '泵脚', '拔出缠住叶轮的布条', '尸鼠堵住了泵脚。按 G 往远处敲管子。'],
  [58, 85, '回压管', '扳动管夹', '到回压管旁按 G 听敲击，按响声顺序扳两边的管夹。'],
  [58, 96, '木排', '松开缆绳', '在水槽转弯处解缆。'],
  [91, 94, '落差井', '收回牵引链', '沿水流到落差井，用牵引链收紧木排。'],
  [109, 57, '滤网', '冲掉滤网上的黑泥', '去东边找滤网，趁水涨起来冲洗。'],
  [109, 37, '排气嘴', '松开排气嘴', '看排气嘴，等白汽散了再伸手。'],
  [94, 17, '检修梯', '拉下顶上的挂钩', '避开蒸汽。到梯子下抬头看。'],
  [72, 2.35, '回水阀', '转动回水阀', '进锅炉间，在两只手轮旁按 G 试温。'],
  [71, 1.59, '热管井', '钻进热管井', '从铁梯左边钻进热管井。'],
].map(([i, j, name, label, hint], n) => ({
  ...at(i, j),
  i,
  j,
  n,
  id: n,
  name,
  label,
  hint,
  kind: n === 14 ? 'exit' : 'sewer',
  rot: 0,
}))
export const items = stations.filter((o) => o.n !== 7 && o.n !== 13)
items.push(
  { ...stations[1], ...at(26, 72), name: '配重', label: '拆下配重', id: 14 },
  { ...stations[5], ...at(70, 39), id: 15 },
)
for (const side of [-1, 1])
  items.push({
    ...stations[7],
    ...at(58, 85, side * 1.25),
    id: side < 0 ? 16 : 17,
    side,
    label: side < 0 ? '压西侧管夹' : '压东侧管夹',
  })
for (const side of [-1, 1])
  items.push({
    ...stations[13],
    ...at(72, 2.35, 0, side < 0 ? 0 : 0.9),
    id: side < 0 ? 18 : 19,
    side,
    label: side < 0 ? '拧北侧手轮' : '拧南侧手轮',
  })
export const coldValve = (s) => (s.nonce & 8 ? -1 : 1)
export function location(s, n) {
  return n === 13
    ? at(71.69, 2.5)
    : n === 5
      ? at(pocket(s), 39)
      : n === 1 && s.sewer.tool === 14
        ? at(26, 72)
        : stations[n]
}
export function sewerHint(s) {
  if (s.done.length === 5) return (pocket(s) === 70 ? '东' : '西') + '沟传来铁皮刮擦声。'
  return stations[s.done.length]?.hint || ''
}
export function sewerFocus(map, p, s, sight) {
  if (!s.sewer || p.out || p.down) return
  const n = s.done.length
  let best,
    score = -Infinity
  for (const o of items) {
    if (o.n !== n || (n === 5 && o.x !== pocket(s) * 4)) continue
    const range = dist(p, o),
      dot = sight(p, o)
    if (range > 2.35 || (range > 0.58 && dot < 0.15) || blocked(p, o)) continue
    if (dot - range * 0.16 > score) {
      best = o
      score = dot - range * 0.16
    }
  }
  if (best) return { o: best, target: 'sewer/' + best.id }
}
export const nests = [
  [28, 84],
  [12, 55],
  [42, 31],
  [78, 64],
  [73, 73],
  [100, 77],
  [109, 45],
  [83, 10],
].map(([i, j]) => at(i, j))
export const watches = [
  [34, 64],
  [39, 42],
  [62, 48],
  [60, 73],
  [91, 66],
  [94, 12],
].map(([i, j]) => at(i, j))
// Show each directional caption only after its corresponding pipe knock.
export const echoDelay = (i) => 0.41 + 0.49 * i
export const echoText = (s) =>
  pattern(s)
    .map((x, i) =>
      i < s.sewer.beat || s.sewer.time < s.sewer.echoUntil - 8 + echoDelay(i) ? '·' : x < 0 ? '西' : '东',
    )
    .join('　')
export function sewerStatus(s, p) {
  const q = s.sewer,
    n = s.done.length
  if (q.eyes.some((e) => e.target === p.id)) return '关手电　低头避开视线'
  if (q.wash[p.id] > 0.3) return '脚下在打滑　往两边的石沿爬'
  if (q.bite[p.id] > 0.25) return '尸鼠围上来了　G 敲管'
  if (n === 7 && dist(p, stations[7]) < 6)
    return q.echoUntil > q.time ? '回声　' + echoText(s) : 'G　贴管听声'
  if (n === 8 && dist(p, stations[8]) < 7) return '爬上木排再解缆，松开方向键随水走'
  if (n === 3 && p.z < 202) return '干绳　' + Math.floor(q.dry) + ' 米'
  if (n === 5 && q.floatUntil > q.time) return '浮筒正在漂向' + (pocket(s) === 70 ? '东沟' : '西沟')
  if (n === 6 && dist(p, stations[6]) < 10) return 'G　朝远离泵脚的方向敲管'
  if (n === 13 && dist(p, stations[13]) < 4)
    return q.testUntil > q.time
      ? coldValve(s) < 0
        ? '北 31°　南 92°'
        : '北 92°　南 31°'
      : 'G　试两根管子的温度'
  if (q.tap && q.tap.until > q.time)
    return q.tap.name + '　' + (crest(q.time) ? '急流' : tide(q.time) > 0.33 ? '齐膝深' : '浅水')
  if (surge(p)) return crest(q.time) ? '水在涨　贴边走' : '水槽有暗流'
  if (hot(p) || (n === 11 && dist(p, stations[11]) < 9)) return steamAt(q.time) ? '热汽喷出' : '汽压回落'
  if (n === 10 && dist(p, stations[10]) < 10) return crest(q.time) ? '水已漫过滤网' : '水位还不够'
  if (n === 12 && dist(p, stations[12]) < 6) return '挂钩在头顶'
  return ''
}
export const raftX = (q) => 232 + Math.min(132, 3 * Math.max(0, q.launch == null ? 0 : q.time - q.launch))
export function sewerLayout(cell) {
  const w = Math.ceil(464 / cell),
    h = Math.ceil(440 / cell),
    grid = Array.from({ length: h }, (_, j) =>
      Array.from({ length: w }, (_, i) => (tile((i + 0.5) * cell, (j + 0.5) * cell) ? '.' : '#')).join(''),
    )
  const space = new Strata(1.22, -1)
  space.floor = () => 0
  space.headroom = (x, z) => (z < 13.5 ? 3.71 : 1.22)
  space.fits = (x, z, y, r, h) => !wallAt(x, z) && y + h <= space.headroom(x, z) + 0.01
  space.blocks = blocked
  space.acoustics = (a, b) => dist(a, b) + (blocked(a, b) ? 18 : 0)
  const get = (i, j) => grid[j]?.[i]
  const map = {
    l: sewer,
    idx: 5,
    episode: 29,
    space,
    grid,
    w,
    h,
    core: { w, h },
    at: get,
    wall: (i, j) => get(i, j) !== '.',
    collision: (x, z) =>
      wallAt(x, z) || (!map.sewerState?.unlocked && Math.abs(x - 63.57) < 0.14 && Math.abs(z - 248) < 1.78),
    spawn: at(20, 104),
    items,
    paths: stations,
    exit: stations.at(-1),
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
    supplyList: [
      [20, 103.65, 'lamp'],
      [20, 90, 'clicker'],
      [34, 82, 'flare'],
      [12, 59, 'water'],
      [39, 42, 'lamp'],
      [62, 33, 'flare'],
      [78, 54, 'bar'],
      [58, 84, 'lamp'],
      [91, 70, 'flare'],
      [109, 48, 'water'],
      [94, 29, 'lamp'],
    ].map(([i, j, kind], id) => ({ ...at(i, j, id ? -0.91 : -0.56), kind, id, zone: -1 })),
  }
  map.convey = (p, dt) => {
    const q = map.sewerState
    if (
      !q ||
      q.launch == null ||
      q.time - q.launch > 44 ||
      Math.abs(p.z - 384) > 0.94 ||
      Math.abs(p.x - raftX(q)) > 0.97
    )
      return
    return [3 * dt, 0]
  }
  return map
}
