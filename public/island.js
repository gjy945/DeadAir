import { Strata } from './strata.js'
const title = 'Level 97 · 灯塔'
export const island = {
  title,
  levelName: title,
  profile: 5,
  actor: 11,
  island: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'THE LIGHTHOUSE',
  subtitle: '十七座碑',
  place: '南滩 · 沉船哨站',
  intro: '塔灯刚扫过去。船边的电台一直在喊救命。',
  mission: '查清是谁在发报，停掉灯塔。',
  tip: '灯光扫来时，躲到石墙背面。',
  map: '',
  layer: {
    number: 97,
    title: '灯塔',
    label: title,
    author: 'CutTheBirch',
    translator: 'anti-zey',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-97',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-14510612/level-97',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-13990377/level-97',
  },
}
export const C = 720,
  R = 650,
  TAU = 2 * Math.PI,
  period = 61,
  halfBeam = 0.061
export const length = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const angle = (p) => Math.atan2(p.x - C, p.z - C)
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const radius = (x, z) => Math.hypot(x - C, z - C)
export const shoreAt = (a) => R + 12 * Math.sin(7 * a) + 8 * Math.sin(13 * a) + 3 * Math.sin(37 * a)
const smooth = (x) => {
  const a = Math.max(0, Math.min(x, 1))
  return a * a * (3 - 2 * a)
}
export function elevation(x, z) {
  const r = radius(x, z),
    sea = shoreAt(Math.atan2(x - C, z - C)) - r
  const relief =
    1.38 * Math.sin(x * 0.049 + z * 0.035) +
    1.2 * Math.sin(z * 0.066 - x * 0.023) +
    0.38 * Math.cos(0.167 * z + 0.132 * x)
  return (
    Math.min(3, sea * 0.111) +
    smooth((sea - 20) / 70) * (relief * smooth((r - 24) / 53) + 6 * (1 - smooth((r - 22) / 530)))
  )
}
export const place = (x, z) => ({ x, z, baseY: elevation(x, z) })
export const tower = place(C, C)
export const lampY = tower.baseY + 47
export const posts = [
  ['沉船', 0, 622],
  ['东炮台', 430, 355],
  ['裂碑', 167, 136],
  ['气泵', 522, -246],
  ['北锚', 50, -566],
  ['瞭望台', -330, -181],
  ['旧码头', -541, 206],
  ['守夜人', -148, 318],
  ['电缆沟', 228, 498],
  ['枯井', 295, 34],
  ['花圃', -50, -335],
  ['引雷杆', -275, 19],
  ['灯塔', 0, 34],
  ['地窖', 0, 18],
].map(([name, x, z], i) => ({ name, i, ...place(C + x, C + z) }))
export const inscriptions = ['甲板长', '报务员', '舵手']
export const missing = (n) => (n >>> 8) % 3
export const compass = (n) => (n >>> 14) % 4
export const rhythm = (n) => [(n >>> 1) & 1, (n >>> 6) & 1, 1 - ((n >>> 1) & 1)]
export const flash = (time, n) => {
  const k = Math.floor((time % 5) / 1.16)
  return k < 3 && (time % 5) - 1.16 * k < (rhythm(n)[k] ? 0.86 : 0.3)
}
export const directions = ['北', '东', '南', '西']
export const islandHint = (s) =>
  [
    '在沉船边接通电台。灯塔扫过来就躲在石墙后面。',
    '去东炮台。朝白塔瞄准，避开光束再点火。',
    '炮声惊动了墓地。裂碑旁有三块名牌，找' + inscriptions[missing(s.nonce)] + '那一块。',
    '到东北的气泵，接上软管。别让食尸鬼抓住。',
    '北锚卡住了。蹲到锚链旁，把断销敲出来。',
    '到西北瞭望台，朝沉船的方向看，用望远镜找船尾。',
    '旧码头有一盏会闪的灯。用两边的电键回一遍。',
    '到守夜人的墓旁，听见敲击声时停下脚步，关灯。',
    '电缆沟有四根线，按墓上留下的方位接通。',
    '井边录音机能把食尸鬼引过来。按下播放键就躲开。',
    '花圃的石墙后有一具遗骨。躲在墙后，拾起它。',
    '去引雷杆，接上电索。灯扫过杆顶时让它放电。',
    '沿电索去塔下，趁灯灭时拉下总闸。',
    '雾散了。到塔基下面的地窖去。',
  ][s.done.length] || ''
export function islandStatus(s, p) {
  const q = s.island
  if (!q || s.open) return ''
  if (p.pinned) return 'F　挣脱'
  if (q.gripped) return '塔灯正在转向被抓的人'
  if (q.off > q.time) return '灯灭了　' + Math.ceil(q.off - q.time) + ' 秒'
  if (s.done.length === 6 && length(p, posts[6]) < 11)
    return '回电　' + q.reply.map((k) => (k ? '长' : '短')).join('　')
  if (s.done.length === 7 && length(p, posts[7]) < 8)
    return p.light ? '关掉手电筒' : p.gait ? '停下听' : '敲击声　' + directions[compass(s.nonce)]
  if (s.done.length === 9 && q.music > q.time) return '录音机还在响。退到石墙外。'
  if (p.exposure > 0.01) return '快躲开光！'
  const lead = wrap(angle(p) - q.angle)
  if (lead > 0 && lead < 0.74 && length(p, posts[0]) > 14) return '塔灯快扫过来了'
  return ''
}
export const stoneTypes = [
  'weathered-round-top-gravestone',
  'weathered-pointed-top-gravestone',
  'weathered-stone-cross-gravestone',
  'leaning-cracked-gravestone',
  'weathered-ledger-gravestone',
]
export const tombs = Array.from({ length: 17 }, (_, i) => {
  const a = posts[1 + (i % 11)],
    theta = i * 2.39996,
    r = i < 11 ? 22 : 66
  return {
    ...place(a.x + Math.cos(theta) * r, a.z + Math.sin(theta) * r),
    rot: theta,
    model: stoneTypes[i % 5],
  }
})
// Wall normal points away from the tower. Test the ray at the wall plane at the player's actual eye height.
export function wallAt(p, height = 3.4, span = 8) {
  const a = angle(p),
    nx = Math.sin(a),
    nz = Math.cos(a)
  const setback = p.i === 5 ? 6.3 : 2.25
  const base = place(p.x - setback * nx, p.z - setback * nz)
  return { ...base, nx, nz, rot: a, height, span }
}
export function local(w, p) {
  const x = p.x - w.x,
    z = p.z - w.z
  return { across: x * w.nz - z * w.nx, out: x * w.nx + z * w.nz }
}
export function shadow(w, p) {
  const { across, out } = local(w, p)
  if (out <= 0 || out > 68) return false
  const r = radius(w.x, w.z)
  const u = out / (out + r)
  const top = (p.baseY ?? elevation(p.x, p.z)) + (p.lift || 0) + (p.low ? 1.12 : 1.76)
  return Math.abs(across) * (1 - u) < w.span / 2 && top + (lampY - top) * u < w.baseY + w.height
}
export const protectedBy = (map, p) =>
  length(p, posts[0]) < 14 || map.around(p.x, p.z).some((w) => shadow(w, p))
export function inBeam(q, p) {
  return q.off <= q.time && !q.ruined && Math.abs(wrap(angle(p) - q.angle)) < halfBeam
}
export function islandLayout(cell) {
  const w = Math.ceil((2 * C) / cell),
    edge = '#'.repeat(w),
    row = '#' + '.'.repeat(w - 2) + '#',
    grid = [edge, ...Array(w - 2).fill(row), edge],
    at = (i, j) => grid[j]?.[i]
  const space = new Strata(240, -60)
  space.floor = (x, z) => elevation(x, z)
  space.layers = (x, z) => [elevation(x, z)]
  const walls = [],
    bins = new Map()
  const bin = (x, z) => Math.floor(x / 80) * 100 + Math.floor(z / 80)
  function cover(p, h, span) {
    const o = wallAt(p, h, span)
    walls.push(o)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const id = bin(o.x, o.z) + i * 100 + j
        if (!bins.has(id)) bins.set(id, [])
        bins.get(id).push(o)
      }
    return o
  }
  const around = (x, z) => bins.get(bin(x, z)) || []
  const legs = posts.map((b, i) => {
    if (!i) return [b]
    const a = posts[i - 1],
      m = Math.ceil(length(a, b) / 58),
      leg = [a]
    for (let j = 1; j < m; j++) {
      const u = j / m,
        x = a.x + u * (b.x - a.x),
        z = a.z + u * (b.z - a.z)
      const p = place(x, z)
      if (i < 12) cover(p, 3.8 + Math.sin(j + i) * 0.43, 7.7 + Math.cos(i * j) * 1.6)
      leg.push(p)
    }
    if (i < 12) cover(b, i === 1 ? 1.28 : 4.3, i === 5 ? 5.4 : 10.4)
    leg.push(b)
    return leg
  })
  const blocked = (x, z, r = 0) =>
    radius(x, z) < 14 + r ||
    radius(x, z) > shoreAt(Math.atan2(x - C, z - C)) + 6 - r ||
    around(x, z).some((w) => {
      const { out, across } = local(w, { x, z })
      return Math.abs(out) < 0.54 + r && Math.abs(across) < w.span * 0.5 + r
    })
  space.fits = (x, z, y, r) => elevation(x, z) <= y + 0.24 && !blocked(x, z, r)
  const items = []
  const op = (n, label, k = 0, dx = 0, dz = 0) => {
    const a = posts[n],
      u = Math.cos(angle(a)),
      v = Math.sin(angle(a))
    items.push({
      ...place(a.x + u * dx + v * dz, a.z - v * dx + u * dz),
      id: items.length,
      n,
      k,
      label,
      kind: n === 13 ? 'exit' : 'island',
      s: n === 13 ? 'X' : 'F',
      rot: 0,
      free: true,
    })
  }
  op(0, '接通电台')
  op(1, '向灯塔发射')
  for (let k = 0; k < 3; k++) op(2, inscriptions[k], k, (k - 1) * 2.4)
  op(3, '接上气管')
  op(4, '敲掉断销')
  op(5, '确认船尾')
  op(6, '发短讯', 0, -1.15)
  op(6, '发长讯', 1, 1.15)
  op(7, '敲一敲墓碑')
  for (let k = 0; k < 4; k++) op(8, '接通' + directions[k] + '线', k, (k - 1.5) * 1.73)
  op(9, '播放磁带')
  op(10, '拾起遗骨')
  op(11, '接上电索')
  op(12, '拉下总闸')
  op(13, '进入地窖')
  const spawn = place(C, C + 626)
  return {
    w,
    h: w,
    core: { w, h: w },
    grid,
    at,
    wall: (i, j) => at(i, j) !== '.',
    l: island,
    episode: 24,
    idx: 5,
    spawn,
    space,
    collision: (x, z) => blocked(x, z),
    around,
    walls,
    legs,
    items,
    exit: items.at(-1),
    paths: posts,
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
    supplyList: [{ ...place(C - 2, C + 624), kind: 'lamp', id: 0, zone: -1 }],
  }
}
export function islandFocus(map, p, s, sight) {
  if (!s.island || p.transit) return
  if (p.pinned) return { o: { kind: 'island', label: '挣脱', n: -1 }, target: 'island/grip/' + p.pinned }
  let best = Infinity,
    pick
  for (const o of map.items) {
    if (o.n !== s.done.length) continue
    const d = length(o, p)
    if (d > 2.55 || d >= best || Math.abs(p.baseY - o.baseY) > 1.72) continue
    if (![1, 5].includes(o.n) && d > 0.5 && sight(p, o) < 0.42) continue
    if (map.around(o.x, o.z).some((w) => cut(w, p, o))) continue
    best = d
    pick = { o, target: 'island/' + o.id }
  }
  return pick
}
// Slab clipping in wall coordinates keeps collision and line of sight consistent at corners.
export function cut(w, a, b, r = 0) {
  const A = local(w, a),
    B = local(w, b)
  let low = 0,
    high = 1
  for (const [u, v, h] of [
    [A.across, B.across, w.span * 0.5 + r],
    [A.out, B.out, 0.54 + r],
  ]) {
    const d = v - u
    if (Math.abs(d) < 1e-6) {
      if (Math.abs(u) > h) return false
      continue
    }
    const x = (-h - u) / d,
      y = (h - u) / d
    low = Math.max(low, Math.min(x, y))
    high = Math.min(high, Math.max(x, y))
    if (low > high) return false
  }
  return true
}
export function corner(w, side, face) {
  const u = side * (w.span / 2 + 0.78),
    v = face * 1.29
  return place(w.x + u * w.nz + v * w.nx, w.z - u * w.nx + v * w.nz)
}
export function detour(map, a, b) {
  for (const w of map.around(a.x, a.z)) {
    if (!cut(w, a, b, 0.27)) continue
    const face = local(w, b).out >= 0 ? -1 : 1
    let best = Infinity,
      goal
    for (const sign of [-1, 1]) {
      const u = corner(w, sign, face),
        v = corner(w, sign, -face)
      const c = !cut(w, a, v, 0.27) ? v : u
      const d = length(a, c) + length(c, v) + length(v, b)
      if (d < best) {
        best = d
        goal = c
      }
    }
    return goal
  }
  return b
}
