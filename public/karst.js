import { Strata } from './strata.js'
const title = 'Level 8 · 岩洞系统'
export const karst = {
  title,
  levelName: title,
  profile: 5,
  actor: 7,
  karst: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'CAVE SYSTEM',
  subtitle: '第九大道',
  place: '潮线以上',
  intro: '潜水绳到这里就断了。岸上有双没穿走的靴子，里面灌满黑水。',
  mission: '找到第九大道，沿路标去七十四号桩。',
  tip: '按 G 敲岩听回声。按住 Tab 看测绘图。',
  map: '',
  layer: {
    number: 8,
    title: '岩洞系统',
    label: title,
    author: 'C-Graph、kai4C',
    translator: 'Ambersight',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-8',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-16984918/level-8',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-16940215/level-8',
  },
}
export const end = 4010,
  origin = end + 36,
  shaft = 780,
  drop = 64
export const along = (p) => origin - p.z
const { sin, cos, abs, min, max } = Math
export const axis = (d) =>
  128 + (29 * sin(d / 69) + 11 * sin(d / 21) + 2.6 * sin(d / 7.9)) * band(d, 11, end + 100, 32)
const band = (d, a, b, edge = 12) => max(0, min(1, (d - a) / edge, (b - d) / edge))
export const squeeze = (d) => max(band(d, 384, 431, 8), band(d, 1180, 1240), band(d, 2804, 2845, 8))
export const width = (d) =>
  (9 +
    4 * band(d, 1432, 1690, 21) +
    2.4 * sin(d / 14) +
    1.7 * cos(d / 6) +
    11 * band(d, 505, 700, 43) +
    13 * band(d, 1760, 2480, 76) +
    8 * band(d, 3110, 3500, 61)) *
  (1 - 0.64 * squeeze(d))
export const floor = (d) => -d * 0.054 + 3 * sin(d / 27) + 0.42 * sin(d / 6.3) - (d >= shaft ? drop : 0)
export const roof = (d) =>
  floor(d) +
  (1 - squeeze(d)) * (width(d) * 1.18 + 2.4 + 1.7 * cos(d / 10)) +
  1.42 +
  drop * band(d, shaft - 1, shaft + 65, 1) * max(0, 1 - (d - shaft) / 65) * (d >= shaft)
export const place = (d, x = 0) => ({ x: axis(d) + x, z: origin - d, baseY: floor(d) })
export const lateral = (p) => p.x - axis(along(p))
export const forkSide = (nonce) => (nonce & 1 ? 1 : -1)
export const island = (d) => 4.1 * Math.sqrt(band(d, 541, 680, 9))
export const tar = (d) => band(d, 1460, 1670, 9)
export const dry = (d) => 3.5 * sin((d - 1460) / 19)
export const sticky = (p) => tar(along(p)) > 0.1 && abs(lateral(p) - dry(along(p))) > 1.72
export const reach = (p) => along(p) >= 2990 && along(p) <= 3210
export const markers = [
  [10, '潜水队遗物', '打开防水包，取出绳扣'],
  [513, '双孔洞', '敲击岩面'],
  [605, '回声岔口', '解下木箱上的主绳'],
  [778, '落水洞', '扣上主绳，沿壁下降'],
  [1380, '旧营地', '打开探照灯电箱'],
  [1740, '引线桩', '扳下隔离开关'],
  [2510, '林地出口', '播放值班员的录音'],
  [2960, '暗河闸井', '拉动泄洪杆'],
  [3310, '旧栈桥', '捡起冲上岸的底片'],
  [3700, '七十四号桩', '撬松树根下的石板'],
  [end, '发光的树根', '钻入树根之间'],
].map(([d, name, label], n) => ({
  ...place(d),
  n,
  id: n,
  name,
  label,
  d,
  kind: n === 10 ? 'exit' : 'karst',
  rot: 0,
}))
const clues = [
  '打开岸上那只包。',
  '前面有两条路，在岔口按 G 敲一下。',
  '长回声那边有主绳。',
  '到落水洞边扣绳。',
  '过低洞，找营地的电箱。',
  '沿浅色石脊过焦油滩，去断开林地的照明。',
  '巨臂林地里有飞蛾。去对岸找录音机。',
  '录音说，闸杆要在退水时拉。',
  '趁水浅过河，留意栈桥边的漂流物。',
  '底片上是七十四号桩。',
  '钻过发光的树根。',
]
export const karstHint = (s) => clues[s.done.length]
export const tide = (q) => (1 + cos(q.time * 0.53)) * 0.5
export function karstStatus(s, p) {
  const q = s.karst,
    d = along(p),
    a = markers[s.done.length]
  if (p.rappel) return '绳降　' + Math.round((p.rappel * drop) / 18) + ' 米'
  if (p.chased) return '扑翅声越来越近'
  if (sticky(p)) return '陷进焦油了，往浅色石脊走'
  if (d > 2958 && d < 3210 && s.done.length < 8 && p.sinking) return '水涨了，退回闸井'
  if (squeeze(d) > 0.5) return '低洞　Ctrl 蹲行'
  if (q.echo?.side && q.time - q.echo.at < 4 && Math.abs(d - q.echo.d) < 32)
    return q.echo.side > 0 ? '右边的回声长' : '左边的回声长'
  if (Math.abs(d - 2960) < 8 && s.done.length === 7) return '闸尺　' + (tide(q) < 0.34 ? '退水' : '涨水')
  if (d > 1760 && d < 2480 && p.light) return '灯光照到了翅膀'
  if (a && d > a.d + 3) return a.name + ' 在身后　' + Math.round(d - a.d) + ' 米'
  return ''
}
export function karstFocus(map, p, s, sight) {
  if (!s.karst || p.rappel) return
  for (const o of map.items) {
    if (o.n !== s.done.length && !(o.n === 3 && s.done.length > 3 && along(p) < shaft)) continue
    if (Math.hypot(p.x - o.x, p.z - o.z, p.baseY - o.baseY) > 2.6) continue
    if (Math.hypot(p.x - o.x, p.z - o.z) > 0.8 && sight(p, o) < 0.29) continue
    return { o, target: 'karst/' + o.id }
  }
}
export const obstructions = [
  [1385, -3.3, 1.45],
  [1384, 1.4, 1.02],
  [1381, -1.7, 0.45],
  [2963, -3.4, 0.86],
  [1741, -1.4, 0.33],
  [end, -2.3, 0.61],
  [end, 2.3, 0.61],
].map(([d, x, r]) => ({ ...place(d, x), r }))
// Store side pillars in metre bins so host, prediction and the renderer see
// the same centres without testing every column on every movement substep.
export const pillars = []
const bins = new Map()
function block(o) {
  const d = along(o)
  for (let j = Math.floor(d - o.r); j <= Math.floor(d + o.r); j++) {
    if (!bins.has(j)) bins.set(j, [])
    bins.get(j).push(o)
  }
}
obstructions.forEach(block)
for (let i = 0, d = 17; d < end; d += 6 + 4 * (1 + cos(i++ * 13.7))) {
  if (
    squeeze(d) ||
    width(d) < 6 ||
    (d > 520 && d < 710) ||
    (d > 1430 && d < 1690) ||
    markers.some((a) => abs(a.d - d) < 10)
  )
    continue
  const arm = d > 1760 && d < 2480
  const rel = (i % 2 ? 1 : -1) * (arm ? 3.6 + abs(8 * cos(i)) : width(d) * 0.64)
  const h = roof(d) - floor(d),
    r = min(h * 0.095, arm ? 1.38 : 1.06)
  const o = { ...place(d, rel), d, rel, h, r }
  pillars.push(o)
  block(o)
}
const rockAt = (x, z) =>
  bins.get(Math.floor(origin - z))?.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < o.r ** 2)
export function karstLayout(cell) {
  const w = Math.ceil(260 / cell),
    h = Math.ceil((origin + 32) / cell)
  const grid = Array.from({ length: h }, (_, j) => '.'.repeat(w)),
    at = (x, z) => grid[z]?.[x]
  const space = new Strata(88, -400)
  space.floor = (_, z) => floor(origin - z)
  space.headroom = (_, z) => roof(origin - z)
  const collision = (x, z, y) => {
    const d = origin - z,
      r = abs(x - axis(d))
    return (
      d < -5 ||
      d > end + 3 ||
      r > width(d) - 0.74 ||
      r < island(d) ||
      rockAt(x, z) ||
      (d >= shaft ? y > floor(d) + 1.9 : y < floor(d) - 1)
    )
  }
  space.fits = (x, z, y, r, h) =>
    !collision(x, z, y) && max(y, floor(origin - z)) + h <= roof(origin - z) + 0.025
  space.blocks = (a, b) => {
    const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z))
    for (let i = 1; i < n; i++) {
      const f = i / n,
        d = along(a) + (along(b) - along(a)) * f,
        rel = abs(a.x + (b.x - a.x) * f - axis(d))
      if (rel >= width(d) || rel < island(d) || rockAt(a.x + (b.x - a.x) * f, origin - d)) return true
    }
    return false
  }
  space.acoustics = (a, b) =>
    Math.hypot(a.x - b.x, a.z - b.z, (a.baseY || 0) - (b.baseY || 0)) + (space.blocks(a, b) ? 18 : 0)
  const items = markers.filter((a) => a.n !== 2)
  for (const side of [-1, 1])
    items.push({ ...markers[2], ...place(605, side * 7), side, id: side < 0 ? 21 : 22 })
  return {
    l: karst,
    idx: 5,
    episode: 26,
    space,
    grid,
    w,
    h,
    core: { w, h },
    at,
    wall: (x, z) => at(x, z) !== '.',
    collision,
    spawn: place(0),
    items,
    paths: markers,
    exit: markers.at(-1),
    nearby: () => [],
    stride: 8,
    span: 32,
    blocked: new Uint8Array(w * h),
    gateByCell: new Int8Array(w * h).fill(-1),
    district: () => null,
    roomAt: () => null,
    getStage: () => -1,
    setStage() {},
    support: (x, z) => floor(origin - z),
    zones: [],
    gates: [],
    rooms: [],
    markers: [],
    obstacles: [],
    chunks: new Map(),
    supplyList: [
      { ...place(2.5, -1), kind: 'lamp', id: 0, zone: -1 },
      { ...place(1387, 1), kind: 'water', id: 1, zone: -1 },
    ],
  }
}
export function descend(p, dt) {
  p.rappel = max(0, p.rappel - dt)
  const f = 1 - p.rappel / 18,
    a = place(shaft + 1.5, 0.48)
  p.x = p.ropeX + (a.x - p.ropeX) * min(1, f * 12)
  p.z = p.ropeZ + (a.z - p.ropeZ) * min(1, f * 12)
  p.baseY = p.ropeY + (a.baseY - p.ropeY) * f
  p.gait = p.vy = p.lift = 0
}
export function footing(p) {
  const d = along(p)
  if (sticky(p)) return 0.22
  if (reach(p)) return 0.56
  if (d > 1740 && d < 2510) return 0.8
  return 0.86
}
