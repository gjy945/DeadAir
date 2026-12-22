import { Strata } from './strata.js'
const title = 'Level 7 · 沉没'
export const deep = {
  title,
  levelName: title,
  profile: 5,
  actor: 2,
  deep: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'THALASSOPHOBIA',
  subtitle: '门外四米半',
  place: '倒悬的起居室',
  intro: '地毯湿透了。门外有人在划船，声音却从脚底下传来。',
  mission: '沿失联潜水队的测深绳，找到海底山的洞口。',
  tip: '空格上浮，Ctrl 下潜。按 Tab 看深度和方位。',
  map: '',
  layer: {
    number: 7,
    title: '沉没',
    label: title,
    author: 'Bart0nius、u/M654z',
    translator: 'Ambersight',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-7',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-15052125/level-7',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-14481189/level-7',
  },
}
export const C = 920,
  surface = 1.12,
  floorY = surface + 4.5
export const spot = (x, z, d = 0) => ({ x: C + x, z: C + z, baseY: -d })
export const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, (a.baseY || 0) - (b.baseY || 0))
export const stations = [
  ['茶几', -1.47, 3.9, -floorY, '把安全绳扣到腰带上'],
  ['门廊', 0, 0.26, -floorY, '放绳下海'],
  ['小艇', 0, -5, 0, '解开缆绳'],
  ['臣服堡垒', -398, -482, 0, '转动收音机的调谐轮'],
  ['失事艇', -653, 132, 0, '收回测深锤'],
  ['环形管道', -150, 0, 0, '系船，背上推进器'],
  ['石柱圈', -150, 0, 150, '敲击管道'],
  ['断绳', -360, 272, 988, '给测深绳打结'],
  ['船艏', 179, 406, 1880, '拆下记录仪'],
  ['气室', 435, -96, 2740, '接上备用气管'],
  ['潜水钟', -38, -345, 3980, '剪断拖网'],
  ['压载舱', -381, 132, 4940, '卸掉压舱铁'],
  ['骨床', 64, 307, 5810, '取出底片'],
  ['海底山', 155, -168, 6580, '启动上升浮囊'],
  ['气泡口', 0, 12, 6880, '拉开岩缝里的钢索'],
  ['洞口', 0, 0, 6880, '钻入岩洞'],
].map(([name, x, z, d, label], n) => ({
  ...spot(x, z, d),
  n,
  id: n,
  name,
  label,
  kind: n === 15 ? 'exit' : 'deep',
  rot: 0,
}))
// Lateral rips, rising gas and the downdraft behind the ridge all have
// fixed world coordinates. Prediction and host sample identical velocities.
export const rips = []
for (const [n, f, kind] of [
  [7, 0.36, 'east'],
  [7, 0.77, 'air'],
  [8, 0.31, 'air'],
  [8, 0.72, 'west'],
  [9, 0.44, 'east'],
  [9, 0.82, 'air'],
  [10, 0.25, 'west'],
  [10, 0.56, 'air'],
  [10, 0.76, 'east'],
  [11, 0.37, 'down'],
  [11, 0.77, 'west'],
  [12, 0.47, 'east'],
  [12, 0.75, 'down'],
  [13, 0.29, 'down'],
  [13, 0.68, 'east'],
  [14, 0.55, 'air'],
]) {
  const a = stations[n - 1],
    b = stations[n]
  rips.push({ n, kind, ...Object.fromEntries(['x', 'baseY', 'z'].map((k) => [k, a[k] + (b[k] - a[k]) * f])) })
}
export function flow(p, radius = 27) {
  for (const a of rips) {
    if (Math.abs(p.baseY - a.baseY) >= radius) continue
    const r = gap(p, a)
    if (r < radius) return { ...a, k: 1 - r / radius }
  }
}
export const shoals = []
for (const n of [3, 4, 5]) {
  const b = stations[n],
    a = stations[n - 1]
  const width = gap(a, b)
  for (let i = 1; i < 6; i++) {
    const f = i / 6,
      side = (i % 2 ? -1 : 1) * (i === 3 ? 12 : 16 + i * 2)
    shoals.push({
      x: a.x + (b.x - a.x) * f + ((b.z - a.z) * side) / width,
      z: a.z + (b.z - a.z) * f - ((b.x - a.x) * side) / width,
      baseY: 0,
      n,
      i,
      r: i === 3 ? 7 : 4,
    })
  }
}
export const roomSpawn = spot(0, 6.6, -floorY)
export const channel = (nonce) => (nonce >>> 7) % 3
export const paint = ['白', '黄', '红']
export const band = (d) => (d >= 7000 ? '深渊带' : d >= 4000 ? '午夜带' : d >= 1000 ? '暮色带' : '日光带')
export const pressure = (q) => (q.pump == null ? 0 : Math.min(100, Math.floor((q.time - q.pump) * 12)))
export const pressureInRange = (q) => pressure(q) >= 55 && pressure(q) <= 76
export function goalIndex(p, s) {
  if (p.descent > 0) return -1
  if (p.baseY > 0) return Math.min(1, s.done.length)
  if (!p.skiff && !p.scooter) return 2
  if (p.skiff) return Math.min(5, Math.max(3, s.done.length))
  return Math.max(6, s.done.length)
}
export const deepHint = (s, n = s.done.length) =>
  [
    '茶几上有卷安全绳。',
    '门外就是海，先放绳。',
    '游到门下的小艇旁。',
    '去西北的家具岛，听收音机。',
    '按收音机报的颜色找测深锤。',
    '西边石柱圈的水面有根黄缆。',
    '顺缆下到 150 米。',
    '沿白绳找断头。',
    '记录仪卡在船艏。',
    '去气室补气。',
    '停下推进器，等它游开。',
    '卸掉压舱铁，让浮标升起来。',
    '看骨床上哪只盒子还密封着。',
    '找到山腰的浮囊。',
    '跟气泡找到钢索。',
    '钢索松了，进岩洞。',
  ][n]
export function heading(p, b) {
  const delta = Math.atan2(p.x - b.x, p.z - b.z) - p.yaw
  return Math.round((Math.atan2(Math.sin(delta), Math.cos(delta)) * 180) / Math.PI)
}
export function deepStatus(s, p) {
  const q = s.deep,
    n = goalIndex(p, s)
  if (n < 0) return '绳索绷紧了'
  if (n < 2) return ''
  if (n === 13 && q.pump != null)
    return '浮囊 ' + pressure(q) + '%　' + (pressureInRange(q) ? '现在关阀' : '关阀范围 55% – 76%')
  const a = stations[n],
    d = Math.round(-p.baseY),
    turn = heading(p, a)
  const dir =
    Math.hypot(p.x - a.x, p.z - a.z) < 3
      ? ''
      : Math.abs(turn) < 7
        ? '正前'
        : (turn > 0 ? '左' : '右') + Math.abs(turn) + '°'
  const near = gap(a, p) < 10
  const contact = d >= 4000 ? q.beast : q.tiny
  const at = p.scooter && flow(p, 46)
  const message = at
    ? {
        west: '暗流向西，往东修正',
        east: '暗流向东，往西修正',
        air: '气泡里停住可以补气',
        down: '下沉水流，顺流时留意深度',
      }[at.kind]
    : ''
  const aim = Math.round((Math.atan2(a.baseY - p.baseY, Math.hypot(p.x - a.x, p.z - a.z)) * 180) / Math.PI)
  const angle = p.scooter && Math.abs(aim) > 9 ? (aim < 0 ? '俯' : '仰') + Math.abs(aim) + '°' : ''
  const defense =
    p.capacitor > 0.05
      ? '停住 · 充电 ' + Math.ceil(p.capacitor) + ' 秒'
      : d >= 4000
        ? '停下，或按 G 闪光'
        : '松开加速，按 G 鸣笛'
  const warn =
    p.tar > 0
      ? '焦油缠身'
      : contact.target === p.id && contact.mode === 'hunt'
        ? defense
        : p.skiff
          ? ''
          : d < 12
            ? 'Ctrl 下潜 · 空格上浮'
            : d >= 7000
              ? '气压过高，立即上浮'
              : ''
  return [
    p.skiff ? '划行' : band(d) + ' ' + d + ' m',
    p.scooter ? '余气 ' + Math.ceil(p.air / 18) + '%' : '',
    warn || message || a.name + ' ' + (near ? '' : dir + ' ' + angle + ' ' + Math.round(gap(a, p)) + ' m'),
  ]
    .filter(Boolean)
    .join('　')
}
export function deepFocus(map, p, s, sight) {
  const n = goalIndex(p, s)
  if (n < 0 || !s.deep) return
  let pick,
    dist = Infinity
  for (const o of map.items) {
    if (o.n !== n) continue
    const d = gap(o, p)
    if (d > (n < 2 ? 2.5 : n === 15 ? 3.3 : 4.5) || d >= dist) continue
    if (Math.hypot(o.x - p.x, o.z - p.z) > 0.82 && sight(p, o) < 0.29) continue
    const charging = n === 13 && s.deep.pump != null
    pick = {
      o: charging ? { ...o, label: '关闭充气阀' } : o,
      target: 'deep/' + o.id + (charging ? '/close' : ''),
    }
    dist = d
  }
  return pick
}
export function deepLayout(cell) {
  const w = Math.ceil((2 * C) / cell) + 1,
    row = '#' + '.'.repeat(w - 2) + '#',
    edge = '#'.repeat(w)
  const grid = [edge, ...Array(w - 2).fill(row), edge],
    at = (x, z) => grid[z]?.[x]
  const space = new Strata(floorY + 3.9, -7020)
  space.floor = (x, z, y) => (y > 1 ? floorY : Math.min(0, y - 0.25))
  space.settle = () => {}
  const collision = (x, z, y = 0) => {
    const a = x - C,
      b = z - C
    if (y > 0)
      return (
        Math.abs(a) > 4.8 ||
        b < 0.06 ||
        b > 8.6 ||
        (Math.abs(a + 1.47) < 0.72 && Math.abs(b - 3.9) < 0.48) ||
        (a < -4.12 && Math.abs(b - 2.6) < 1.5) ||
        (a > 3.44 && Math.abs(b - 3.28) < 1.5) ||
        (Math.abs(a - 3.46) < 0.7 && b < 1.2) ||
        Math.hypot(a + 2.83, b - 5.02) < 0.45
      )
    if (Math.abs(a) > 885 || Math.abs(b) > 885 || y < -7020) return true
    if (y > -5 && shoals.some((o) => Math.hypot(x - o.x, z - o.z) < o.r)) return true
    if (y > -6 && Math.hypot(a + 398, b + 496) < 11) return true
    if (y > -4 && Math.hypot((a + 651) / 3.35, (b - 120) / 9.6) < 1) return true
    if (y > -3 && Math.hypot(a + 146.9, b + 1.38) < 1.56) return true
    if (y < -139 && y > -165) {
      const t = (Math.round((Math.atan2(b, a + 150) * 7) / Math.PI) * Math.PI) / 7
      if (Math.hypot(a + 150 - 13 * Math.cos(t), b - 13 * Math.sin(t)) < 1.03) return true
    }
    if (y < -1853 && y > -1888 && Math.hypot((a - 180) / 10, (b - 391) / 10) < 1) return true
    if (y < -6855 && b < -1.1 && Math.hypot(a, b + 13) < 20) return true
    return false
  }
  space.fits = (x, z, y, r) => !collision(x, z, y)
  const items = stations.filter((o) => ![4, 12].includes(o.n))
  for (const n of [4, 12])
    for (let k = 0; k < 3; k++) {
      const a = stations[n]
      items.push({
        ...a,
        id: 100 + n * 3 + k,
        x: a.x + (k - 1) * 4.8,
        k,
        label: n === 4 ? '拉起' + paint[k] + '色浮筒' : '检查' + ['破裂', '锈穿', '密封'][k] + '的暗盒',
      })
    }
  return {
    l: deep,
    idx: 5,
    episode: 25,
    space,
    grid,
    w,
    h: w,
    core: { w, h: w },
    at,
    wall: (x, z) => at(x, z) !== '.',
    collision,
    spawn: roomSpawn,
    items,
    paths: stations,
    exit: stations[15],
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
    supplyList: [{ ...spot(1.95, 5.25, -floorY), kind: 'lamp', id: 0, zone: -1 }],
  }
}
// Shared integration. The server only accepts keys and orientation, never a client depth.
export function swim(map, p, k, dt) {
  if (p.descent > 0) {
    p.descent = Math.max(0, p.descent - dt)
    const t = 1 - p.descent / 1.7
    p.baseY = floorY * (1 - t * t)
    const f = Math.min(1, t * 2.35)
    p.x = C + (p.ropeX - C) * (1 - f)
    p.z = C + 0.26 - t * 1.65 + (p.ropeZ - C - 0.26) * (1 - f)
    p.gait = 0
    return
  }
  const forward = k.fwd || 0,
    side = k.side || 0
  const y = p.skiff ? 0 : +!!k.rise - +!!k.low,
    pitch = p.skiff || y ? 0 : p.pitch || 0
  const f = forward * Math.cos(pitch),
    up = y + forward * Math.sin(pitch)
  const d = Math.hypot(f, side, up)
  const speed =
    (p.skiff ? (k.run ? 5.2 : 3.9) : p.scooter ? (k.run ? 6.55 : 4.95) : 2.1) * (p.tar > 0 ? 0.43 : 1)
  const step = (dt * speed) / (d || 1),
    si = Math.sin(p.yaw),
    co = Math.cos(p.yaw)
  const current = p.scooter && flow(p)
  // Cutting thrust engages the diver's line brake so an ambush can be waited out.
  const drift = d && current ? current.k * dt : 0
  const cross = current?.kind === 'east' ? 3.6 : current?.kind === 'west' ? -3.6 : 0
  const tow = current?.kind === 'down' ? -4 : current?.kind === 'air' ? 1.85 : 0
  const x = p.x + (side * co - f * si) * step + cross * drift,
    z = p.z + (-side * si - f * co) * step
  const baseY = Math.max(-7020, Math.min(0, p.baseY + up * step + tow * drift))
  if (!map.collision(x, p.z, p.baseY)) p.x = x
  if (!map.collision(p.x, z, p.baseY)) p.z = z
  if (!map.collision(p.x, p.z, baseY)) p.baseY = baseY
  p.low = false
  p.lean = 0
  p.gait = d ? (k.run ? 3 : 2) : 0
  p.stamina = 1
}
