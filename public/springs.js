import { Strata } from './strata.js'
const title = 'Level 27 · 岩体泉'
export const springs = {
  title,
  levelName: title,
  profile: 5,
  actor: 7,
  springs: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'THE BUNKER SPRINGS',
  subtitle: '第二道瀑布',
  place: '岩体泉',
  intro: '有人把眼镜和毛巾留在池边。值班簿上，他已经走了十二年。',
  mission: '沿石阶下去，看看那本值班簿。',
  tip: '按 G 试水温，按住 Tab 看值班簿。',
  map: '',
  layer: {
    number: 27,
    title: '岩体泉',
    label: title,
    author: 'Kitty Rika',
    translator: 'XD42',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-27',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-14467543/level-27',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-14116973/level-27',
  },
}
const { min, max, abs, sin, cos, hypot, PI } = Math
export const end = 3270,
  origin = end + 80
export const along = (p) => origin - p.z
export const ramp = (d, a, b) => max(0, min(1, (d - a) / (b - a)))
export const band = (d, a, b, e) => min(ramp(d, a, a + e), ramp(d, b, b - e))
export const axis = (d) =>
  164 + band(d, 30, 2660, 100) * (21 * sin(d / 56) + 6 * sin(d / 15) + 1.32 * cos(d / 5.6))
export const low = (d) =>
  max(
    band(d, 72, 216, 7),
    band(d, 411, 542, 6),
    band(d, 782, 901, 8),
    band(d, 1090, 1275, 9),
    band(d, 1415, 1560, 7),
  )
export const hall = (d) => band(d, 1560, 2680, 145)
export const outside = (d) => ramp(d, 2500, 2680)
export const width = (d) =>
  d < 27
    ? 2.12 + 1.96 * band(d, 9, 24, 4)
    : 4.3 +
      1.1 * cos(d / 11) +
      sin(d / 4.3) +
      8.6 * band(d, 265, 402, 28) +
      6 * band(d, 555, 760, 41) +
      5 * band(d, 940, 1050, 24) +
      6 * band(d, 1300, 1410, 25) +
      hall(d) * (35 + 12 * cos(d / 77)) +
      outside(d) * 108
export const fork = (d) => 4.8 * Math.sqrt(band(d, 310, 370, 12))
export const floor = (d) =>
  -2.4 * ramp(d, 2, 10) -
  0.62 * band(d, 13.5, 20.5, 1.3) +
  4.6 * ramp(d, 21, 25) +
  0.026 * max(0, min(1560, d) - 26) +
  0.17 * max(0, min(d, 2650) - 1930) +
  band(d, 27, 2640, 20) * (0.57 * sin(d / 12) + 0.14 * cos(d / 2.8))
export const roof = (d) =>
  floor(d) + (1 - low(d)) * (d < 28 ? 5.1 : 3.9 + width(d) * 0.43 + hall(d) * 39 + outside(d) * 68) + 1.42
export const place = (d, x = 0) => ({ x: axis(d) + x, z: origin - d, baseY: floor(d) })
export const lateral = (p) => p.x - axis(along(p))
export const springSide = (nonce) => (nonce % 2 ? 1 : -1)
export const warmLine = (d) => sin((d - 557) / 16) * 3.2
export const reef = (d) => sin((d - 1600) / 32) * 8 + sin((d - 1600) / 15) * 3
export const seam = (d) => sin((d - 2690) / 23) * 5 + sin((d - 2690) / 55) * 11
export const delta = (d, x) => Math.abs(x - seam(d))
export const pool = (d, x) => Math.abs(x) < 2.13 && d > 13.6 && d < 20.5
// The stones rise above the stream. The river bed recedes on both sides,
// including under the last lip of the hot spring.
export function support(x, z) {
  const d = origin - z,
    l = x - axis(d)
  if (d >= 1580 && d <= 1930) {
    const f = ramp(abs(l - reef(d)), 1.92, 2.92)
    return floor(d) - (0.96 + 0.16 * sin(2.6 * d)) * f * band(d, 1590, 1930, 12)
  }
  return floor(d) + 0.62 * band(d, 13.5, 20.5, 1.3) * ramp(abs(l), 1.9, 2.23)
}
export const wet = (d, x) => (d < 26 ? pool(d, x) : d < 1930 && (d < 1590 || Math.abs(x - reef(d)) > 2.35))
export const temperature = (d, x, nonce) =>
  d > 2690
    ? Math.min(99, 21 + delta(d, x) * 7)
    : d > 265 && d < 402
      ? 32.2 + 6.5 * Math.max(0, Math.min(1, (1 - (x * springSide(nonce)) / 5) * 0.5))
      : d > 550 && d < 760
        ? 32.2 + Math.min(11, Math.abs(x - warmLine(d)) * 1.9)
        : 32.2
export const angleAt = (d) => Math.atan2(axis(d) - axis(d + 1), 1)
export const goals = [
  [6, -0.94, '浴场值班簿', '翻到最后一页', '下石阶，翻开灯旁的值班簿。'],
  [17, 0, '温泉', '把底片浸进泉水', '站在池里，洗一洗夹在纸里的底片。'],
  [20, 1.13, '第二道瀑布', '扣住岩沿，翻进水道', '底片上，右边那股水后面露着绳头。'],
  [338, 0, '岔泉', '取下挂在水边的铁壶', '沿水道上游找铁壶。按 G 测温，找和温泉一样的那股水。'],
  [680, 0, '白石滩', '装满铁壶', '跟着浅白水纹走，接一壶不烫手的水。'],
  [992, 0, '雾窗', '擦去镜片上的水汽', '洞里有架相机。朝亮处看，试试能不能擦干净镜片。'],
  [1350, 0, '气孔', '把空壶扣在气孔上', '找冒气的石缝。等白气散了，把壶扣上去。'],
  [1585, 0, '大洞', '捡起护目镜', '走出低洞，去水边拿回护目镜。'],
  [1922, 0, '礁石尽头', '拴紧绳结', '沿露出水面的浅色礁脊渡过去，找攀岩绳。'],
  [2260, 0, '观测台', '按下快门', '从三脚架向上看，拍下天窗。'],
  [2643, 0, '天窗边缘', '对照底片', '到洞外，回头看一眼来路。'],
  [3030, 0, '风暴石', '听石面下的动静', '按 G 试探石温。沿冷缝走，等震动停了，蹲下听。'],
  [3248, 0, '咖啡', '端起那杯咖啡', '前面有张桌子。看看是谁留下的。'],
  [end, 0, '白瓷池沿', '翻过池沿', '白瓷砖下面有水声。'],
].map(([d, x, name, label, hint], n) => ({
  ...place(d, n === 4 ? warmLine(d) : n === 8 ? reef(d) : n === 11 ? seam(d) : x),
  n,
  id: n,
  d,
  name,
  label,
  hint,
  kind: n === 13 ? 'exit' : 'springs',
  rot: 0,
}))
export const springHint = (s) => goals[s.done.length]?.hint || ''
export const steam = (t) => (1 + Math.sin(1.26 * t)) * 0.5
export const dist = (p, a) => hypot(p.x - a.x, p.z - a.z, p.baseY - a.baseY)
export function springStatus(s, p) {
  const q = s.springs,
    d = along(p),
    i = s.done.length,
    a = goals[i]
  if (p.ascent) return '攀住岩沿'
  if (q.probe?.until > q.time && Math.abs(d - q.probe.d) < 38)
    return q.probe.name + '　' + q.probe.degrees.toFixed(1) + ' °C'
  if (d > 2690 && d < 3200 && delta(d, lateral(p)) > 3.6) return '地面发烫　按 G 试探裂纹'
  if (i === 6 && Math.abs(d - a.d) < 10) return steam(q.time) > 0.42 ? '气孔正在喷气' : '蒸汽停了'
  if (i === 4 && d > 550 && d < 760 && (p.lift || p.vy)) return '壶离开水面了'
  if (i === 4 && d > 550 && d < 760)
    return (
      '水壶 ' + Math.floor(q.charge) + '%　水温　' + temperature(d, lateral(p), s.nonce).toFixed(1) + ' °C'
    )
  if (i === 9 && Math.abs(d - a.d) < 5) return '镜头对准天窗上沿'
  if (i === 10 && Math.abs(d - a.d) < 6) return '回头看洞口'
  if (i === 3 && d > 262 && d < 400) return '原泉 32.2 °C　按 G 测水温'
  if (i === 11 && d > 2690 && d < 3100 && q.exposure < 100) return '震动减弱　' + Math.floor(q.exposure) + '%'
  if (i === 11 && Math.abs(d - a.d) < 26 && q.exposure === 100)
    return '压低身子听一听　' + Math.round(dist(a, p)) + ' 米'
  if (d > a.d + 3) return a.name + '在身后　' + Math.round(d - a.d) + ' 米'
  if (low(d + 2) > 0.8 && !p.low) return 'Ctrl　低头钻过去'
  if (low(d) > 0.65 && d < 116 && Math.abs(lateral(p) - spate(d)) < 0.83) return '白浪里水流急，靠旁边走'
  if (d > 1590 && d < 1920 && Math.abs(lateral(p) - reef(d)) > 2.35) return '水太深了，往露出水的石脊走'
  return ''
}
export function springFocus(map, p, s, sight) {
  if (!s.springs || p.ascent || p.lift > 0.84) return
  for (const o of map.items) {
    if (o.n !== s.done.length && !(o.n === 2 && s.done.length > 2 && along(p) < 21)) continue
    if (dist(p, o) > (o.n === 11 ? 4.3 : 2.35)) continue
    if (![5, 9, 10, 11].includes(o.n) && hypot(p.x - o.x, p.z - o.z) > 0.85 && sight(p, o) < 0.18) continue
    return { o, target: 'springs/' + o.id }
  }
}
export function ascend(p, dt) {
  p.ascent = max(0, p.ascent - dt)
  const u = 1 - p.ascent / 5.2,
    a = place(26, 1)
  const reach = ramp(u, 0, 0.28),
    over = ramp(u, 0.71, 1)
  const lip = place(20.06, 0.32)
  p.x = p.gripX + (lip.x - p.gripX) * reach + (a.x - lip.x) * over
  p.z = p.gripZ + (lip.z - p.gripZ) * reach + (a.z - lip.z) * over
  p.baseY = p.gripY + (a.baseY - p.gripY) * ramp(u, 0.08, 0.8) + 0.057 * sin(12 * PI * u) * sin(PI * u)
  p.lift = p.vy = p.gait = 0
  p.low = false
}
// Fast central jets move across the channel. Read their white crests and stay on the quieter side.
export const spate = (d) => 1.12 * sin(d / 8.6) + 0.38 * cos(d / 3.7)
export function pace(p) {
  const d = along(p),
    x = lateral(p)
  if (low(d) > 0.65) return abs(x - spate(d)) < 0.83 ? 0.74 : 1.13
  if (d > 2690 && d < 3200) return delta(d, x) < 3.6 ? 1 : 0.42
  if (d > 1590 && d < 1920) return wet(d, x) ? 0.36 : 1
  if (d > 550 && d < 754) return Math.abs(x - warmLine(d)) < 1.95 ? 0.96 : 0.53
  return d > 26 && d < 1580 ? 0.89 : 1
}
export function springLayout(cell) {
  const w = Math.ceil(332 / cell),
    h = Math.ceil((origin + 32) / cell)
  const grid = Array.from({ length: h }, () => '.'.repeat(w)),
    at = (x, z) => grid[z]?.[x]
  const space = new Strata(480, -15)
  space.floor = support
  space.headroom = (_, z) => roof(origin - z)
  const collision = (x, z) => {
    const d = origin - z,
      l = x - axis(d),
      r = abs(l)
    return (
      d < -5 ||
      d > end + 4 ||
      r > width(d) - 0.47 ||
      r < fork(d) ||
      (d > 21.02 && d < 24.98) ||
      (d > 3247.5 && d < 3248.6 && r < 0.86) ||
      (abs(d - 3270) < 0.23 && r > 1.65 && r < 3.5)
    )
  }
  space.fits = (x, z, y, r, h) =>
    !collision(x, z) && max(y, floor(origin - z)) + h <= roof(origin - z) + 0.025
  space.blocks = (a, b) => {
    const n = Math.ceil(hypot(a.x - b.x, a.z - b.z))
    for (let j = 1; j < n; j++)
      if (collision(a.x + ((b.x - a.x) * j) / n, a.z + ((b.z - a.z) * j) / n)) return true
    return false
  }
  space.acoustics = (a, b) => dist(a, b) + (space.blocks(a, b) ? 14 : 0)
  const items = goals.filter((o) => o.n !== 3)
  for (const side of [-1, 1])
    items.push({ ...goals[3], ...place(338, side * 7), side, id: side < 0 ? 31 : 32 })
  return {
    l: springs,
    idx: 5,
    episode: 28,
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
    paths: goals,
    exit: goals.at(-1),
    nearby: () => [],
    stride: 8,
    span: 32,
    blocked: new Uint8Array(w * h),
    gateByCell: new Int8Array(w * h).fill(-1),
    district: () => null,
    roomAt: () => null,
    getStage: () => -1,
    setStage() {},
    support,
    zones: [],
    gates: [],
    rooms: [],
    markers: [],
    obstacles: [],
    chunks: new Map(),
    supplyList: [
      { ...place(2, -0.64), kind: 'lamp', id: 0, zone: -1 },
      { ...place(12, 1.4), kind: 'water', id: 1, zone: -1 },
    ],
  }
}
export const springFoot = (p) => (wet(along(p), lateral(p)) ? 'waterFoot' : 'grit')
