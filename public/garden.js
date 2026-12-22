import { Strata } from './strata.js'
const title = 'Level 23 · 石化花园'
export const garden = {
  title,
  levelName: title,
  garden: true,
  type: 'shift',
  profile: 5,
  actor: 1,
  enemy: 'watch',
  speed: 0,
  en: 'THE PETRIFIED GARDEN',
  subtitle: '水之心',
  place: '基苗外站',
  intro: '接水桶空了。营地留下的最后一卷磁带，录的是树冠上的雨。',
  mission: '带上陶壶，到树冠找断水的原因。',
  tip: '按 G 引来园丁之歉。按住 Tab 看测绘员留下的手绘图。',
  map: '',
  layer: {
    number: 23,
    title: '石化花园',
    label: title,
    author: 'Beep Bot、Kitty Rika',
    translator: 'w4js',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-23',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-14467567/level-23',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-14115434/level-23',
  },
}
export const C = 630,
  abyss = -76
const { sin, cos, hypot, abs, min, max, PI } = Math
export const point = (x, z, baseY = 0) => ({ x: x + C, z: z + C, baseY })
export const dist = (a, b) => hypot(a.x - b.x, a.z - b.z, a.baseY - b.baseY)
export const mix = (a, b, f) => a + (b - a) * f
export const between = (a, b, f) => ({
  x: mix(a.x, b.x, f),
  z: mix(a.z, b.z, f),
  baseY: mix(a.baseY, b.baseY, f),
})
// Control points are surveyed in metres. The return to the core crosses the
// earlier boardwalks at different heights, without an invisible area change.
const survey = [
  [0, 514, 0, 14],
  [0, 505, 0, 12],
  [-31, 417, 3, 8],
  [-162, 351, 9, 16],
  [-292, 424, 7, 10],
  [-421, 330, 12, 24],
  [-480, 191, 16, 8],
  [-335, 96, 22, 18],
  [-219, 6, 28, 6],
  [-343, -121, 37, 19],
  [-477, -179, 50, 7],
  [-441, -335, 63, 6],
  [-296, -449, 83, 24],
  [-175, -325, 97, 8],
  [-223, -178, 119, 6],
  [-98, -101, 128, 12],
  [48, -231, 156, 8],
  [47, -414, 171, 15],
  [197, -489, 184, 7],
  [337, -352, 197, 22],
  [371, -91, 154, 17],
  [498, -12, 146, 9],
  [449, 168, 117, 7],
  [312, 261, 96, 17],
  [187, 136, 77, 6],
  [256, -24, 50, 13],
  [-28, -182, 36, 9],
  [-32, -71, 19, 21],
  [-262, 49, 3, 6],
  [-27, 206, -21, 14],
  [113, 121, -42, 5],
  [72, 1, -57, 12],
  [0, 0, -61, 23],
  [0, -10, -61, 12],
]
export const stations = survey.map(([x, z, y, r], i) => ({ ...point(x, z, y), r, i }))
export const cable = 19,
  dock = 20
export const route = [],
  legs = []
function cubic(a, b, c, d, t) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}
function buildRoute() {
  let mileage = 0
  for (let i = 0; i < stations.length - 1; i++) {
    const b = stations[i],
      c = stations[i + 1]
    const a = stations[i - 1] && i !== dock ? stations[i - 1] : b
    const d = stations[i + 2] && i !== cable - 1 ? stations[i + 2] : c
    const n = Math.ceil(dist(b, c) / 3)
    const samples = []
    for (let j = 0; j <= n; j++) {
      const f = j / n,
        p = {}
      for (const k of ['x', 'z', 'baseY'])
        p[k] = i === 0 || i === 32 || i === cable ? mix(b[k], c[k], f) : cubic(a[k], b[k], c[k], d[k], f)
      const taper = Math.min(1, dist(p, b) / max(25, b.r * 1.8), dist(p, c) / max(25, c.r * 1.8))
      const mid = i < 9 ? 6.4 : i < 16 ? 3.7 : i < 24 ? 4.3 : 3.46
      p.r = mix(
        f < 0.5 ? b.r : c.r,
        mid + 0.7 * sin(i * 3 + f * 16) + 0.36 * cos(f * 38),
        taper * taper * (3 - 2 * taper),
      )
      if (j > 0) mileage += dist(p, samples.at(-1))
      Object.assign(p, { i, f, m: mileage })
      samples.push(p)
      if (!j) b.m = mileage
      if (i !== cable && j > 0) route.push({ a: samples[j - 1], b: p })
    }
    legs.push(samples)
    stations[i + 1].m = mileage
  }
}
buildRoute()
export const length = stations.at(-1).m
export function at(m) {
  const i = stations.findIndex((s) => s.m > m)
  if (i === -1) return { ...stations.at(-1) }
  if (i === 0) return { ...stations[0] }
  const leg = legs[i - 1],
    k = leg.findIndex((p) => p.m >= m)
  if (k <= 0) return { ...leg[0] }
  const a = leg[k - 1],
    b = leg[k]
  const f = (m - a.m) / (b.m - a.m)
  return { ...between(a, b, f), r: mix(a.r, b.r, f), i: i - 1, m }
}
const bins = new Map()
const bucket = (x, z) => Math.floor(x / 12) + Math.floor(z / 12) * 256
for (const e of route) {
  const { a, b } = e
  e.dx = b.x - a.x
  e.dz = b.z - a.z
  e.l2 = e.dx * e.dx + e.dz * e.dz
  const r = max(a.r, b.r) + 4
  for (let u = Math.floor((min(a.x, b.x) - r) / 12); u <= Math.floor((max(a.x, b.x) + r) / 12); u++) {
    for (let v = Math.floor((min(a.z, b.z) - r) / 12); v <= Math.floor((max(a.z, b.z) + r) / 12); v++) {
      const key = u + 256 * v
      if (!bins.has(key)) bins.set(key, [])
      bins.get(key).push(e)
    }
  }
}
// Closest cross-section on the correct vertical layer. Prefer distance to
// centreline over the uphill end of a neighbouring segment at a bend.
export function section(x, z, y, pad = 0) {
  let best,
    score = Infinity
  for (const e of bins.get(bucket(x, z)) || []) {
    const a = e.a,
      b = e.b
    const f = max(0, min(1, ((x - a.x) * e.dx + (z - a.z) * e.dz) / e.l2))
    const h = mix(a.baseY, b.baseY, f)
    if (h > y + 0.025) continue
    const dx = x - a.x - e.dx * f,
      dz = z - a.z - e.dz * f,
      r = mix(a.r, b.r, f)
    const r2 = dx * dx + dz * dz
    if (r2 > (r + pad) ** 2) continue
    if (best && (h < best.baseY - 5 || (h <= best.baseY + 5 && r2 >= score))) continue
    best = {
      baseY: h,
      m: mix(a.m, b.m, f),
      i: a.i,
      x: x - dx,
      z: z - dz,
      r,
      side: (dx * e.dz - dz * e.dx) / Math.sqrt(e.l2),
    }
    score = r2
  }
  return best
}
export function surveyAt(p) {
  return section(p.x, p.z, p.baseY + 0.36, 0.34)
}
export const palette = ['琥珀', '青绿', '紫蓝'],
  tones = [0xffae4d, 0x68ffcd, 0x9790ff]
export const strain = (nonce) => (nonce >>> 3) % 3
const tasks = [
  [1, '基苗外站', '拿起空陶壶', '外站的壶架上还剩一只陶壶。'],
  [3, '光穴', '松开虫笼', '在光穴按 G，让飞虫飞回破罐旁。'],
  [5, '陶窑', '接取孢子', '看看壶身沾的是哪种颜色，再选菌床。'],
  [7, '树皮留声机', '取下磁头', '树里传来锯木声。贴近留声机，把磁头卸下来。'],
  [9, '错位石门', '嵌入碎片', '把石片和门前的断口比一比。'],
  [12, '倒悬遗迹', '接住凝水', '去废墟下面，找往上飘的水珠。'],
  [15, '林梢绳结', '解开编绳', '树梢上挂着一段旧编绳。'],
  [17, '观星台', '转动日晷', '天上的星星不动。让日晷的长针指向它。'],
  [19, '集水台', '踏进采水篮', '去集水台，顺着绳索过林子。'],
  [23, '风倒木', '拉回卡住的引水管', '管线卡在倒木下面。'],
  [25, '树心岔口', '放飞园丁之歉', '在树心岔口按 G，跟着亮点下去。'],
  [27, '水库上沿', '接上引水管', '下到水库上方，把引水管扣回去。'],
  [29, '泄水台', '拉开闸板', '压力表的指针靠近中线时放水。'],
  [32, '水之心', '将陶壶里的水倒回根间', '把一壶水还给巨树。'],
  [33, '冒热气的树洞', '潜入泉眼', '顺着热气走。'],
]
export const goals = tasks.map(([i, name, label, clue], n) => ({
  ...stations[i],
  id: n,
  n,
  name,
  label,
  clue,
  rot: 0,
  kind: n === 14 ? 'exit' : 'garden',
}))
export const gardenHint = (s) => goals[s.done.length]?.clue || ''
export function options(a) {
  if (a.n !== 2 && a.n !== 4) return [a]
  return [0, 1, 2].map((k) => ({
    ...a,
    x: a.x + (k - 1) * 5,
    z: a.z + (a.n === 2 ? [1.4, -2.1, 0.5][k] : [0.6, 0, -1][k]),
    k,
    id: 50 + 3 * a.n + k,
    label: a.n === 2 ? '接取' + palette[k] + '色孢子' : '检查' + ['缺角', '平口', '裂成两半'][k] + '的石槽',
  }))
}
export const current = (q) => 0.5 + 0.5 * sin(q.time * 0.68)
export const skyYaw = -0.82
export const aimed = (p) => cos(p.yaw - skyYaw) > 0.962 && p.pitch > 0.16
export const swingTime = 54
export function ride(p, k, dt) {
  p.basket = max(0, p.basket - dt)
  const f = 1 - p.basket / swingTime,
    side = sin(f * PI)
  const a = between(stations[cable], stations[dock], f)
  p.sway = max(-4, min(4, (p.sway || 0) + (k.side || 0) * dt * 3.6))
  p.x = a.x - (p.sway || 0) * side + (p.takeX - a.x) * max(0, 1 - f * 24)
  p.z = a.z + (p.takeZ - a.z) * max(0, 1 - f * 24)
  p.baseY = a.baseY - 24 * side
  p.lean = p.sway * 0.12 * side
  p.gait = p.lift = p.vy = 0
}
export const streamSide = (f) => (f < 0.5 ? -1 : 1)
export function gardenStatus(s, p) {
  const q = s.garden,
    n = s.done.length
  if (p.basket) {
    const f = 1 - p.basket / swingTime
    return (
      '采水篮　' +
      (f < 0.24
        ? 'A 向左接水'
        : f < 0.44
          ? '左侧水帘'
          : f < 0.63
            ? 'D 向右接水'
            : f < 0.82
              ? '右侧水帘'
              : '靠岸') +
      '　' +
      Math.floor(p.water || 0) +
      '%'
    )
  }
  if (p.chased) return '猎犬　手电闪照，或按 G 引开'
  if (q.scream > q.time && dist(q.voice, p) < 27) return '树皮在震动　Ctrl 蹲下护耳'
  if (n === 2 && dist(p, goals[2]) < 35) return '陶壶边缘　' + palette[strain(s.nonce)] + '色'
  if (n === 9 && q.hose != null && dist(p, goals[9]) < 12)
    return '漏水管　' + Math.min(100, Math.floor(q.water + (q.time - q.hose) * 7)) + '%'
  if (n === 5 && dist(p, goals[5]) < 12) return '凝水　' + Math.floor(q.dew) + '%　站在水珠下'
  if (n === 7 && dist(p, goals[7]) < 14) return aimed(p) ? '长针和星光重合了' : '抬头找固定的星星'
  if (n === 12 && dist(p, goals[12]) < 12)
    return (
      '水压　' +
      Math.round(100 * current(q)) +
      '%　' +
      (Math.abs(current(q) - 0.5) <= 0.135 ? '指针对准中线' : '')
    )
  return ''
}
export function gardenFocus(map, p, s, sight) {
  if (!s.garden || p.basket || p.lift > 1.15) return
  for (const o of map.items) {
    if (o.n !== s.done.length && !(o.n === 8 && s.done.length > 8)) continue
    if (dist(p, o) > 2.95) continue
    if (hypot(p.x - o.x, p.z - o.z) > 0.81 && sight(p, o) < 0.12 && o.n !== 7) continue
    return { o, target: 'garden/' + o.id }
  }
}
export function gardenLayout(cell) {
  const w = Math.ceil((2 * C) / cell),
    h = w,
    row = '.'.repeat(w),
    grid = Array(h).fill(row),
    at = (x, z) => grid[z]?.[x]
  const space = new Strata(520, abyss)
  space.floor = (x, z, limit) => section(x, z, limit)?.baseY ?? abyss
  space.fits = (x, z, y, r, height) => {
    const upper = section(x, z, y + height + 1)
    return !upper || upper.baseY <= y + 0.28 || upper.baseY > y + height + 1
  }
  space.headroom = (x, z, y) => {
    const q = section(x, z, y + 4)
    return q && q.baseY > y + 0.38 ? q.baseY - 1 : 520
  }
  space.layers = (x, z) => {
    const result = []
    let y = 500
    for (let i = 0; i < 8; i++) {
      const q = section(x, z, y)
      if (!q) break
      result.push(q.baseY)
      y = q.baseY - 5
    }
    return result
  }
  space.blocks = (a, b) => abs((a.baseY || 0) - (b.baseY || 0)) > 10
  space.acoustics = (a, b) =>
    hypot(a.x - b.x, a.z - b.z, (a.baseY || 0) - (b.baseY || 0)) * (space.blocks(a, b) ? 2.3 : 1)
  const blockedByTree = groveCollision()
  const collision = (x, z, y) => x < 1 || x > C * 2 - 1 || z < 1 || z > C * 2 - 1 || blockedByTree(x, z, y)
  return {
    l: garden,
    idx: 5,
    episode: 27,
    space,
    grid,
    w,
    h,
    core: { w, h },
    at,
    wall: (x, z) => at(x, z) !== '.',
    collision,
    spawn: stations[0],
    items: goals.flatMap(options),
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
    zones: [],
    gates: [],
    rooms: [],
    markers: [],
    obstacles: [],
    chunks: new Map(),
    supplyList: [
      { ...point(-1, 511), kind: 'lamp', id: 0, zone: -1 },
      { ...point(-3, 504), kind: 'water', id: 1, zone: -1 },
    ],
  }
}

export function normal(line, i) {
  const a = line[Math.max(0, i - 1)],
    b = line[Math.min(line.length - 1, i + 1)],
    d = hypot(b.x - a.x, b.z - a.z)
  return { nx: (a.z - b.z) / d, nz: (b.x - a.x) / d }
}
export const spans = [legs.slice(0, cable), legs.slice(cable + 1)].map((group) =>
  group.flatMap((a, i) => (i ? a.slice(1) : a)),
)

// Identical planting plan for the browser and the authoritative host.
export function plantGarden(grow, glow) {
  let seed = 2337
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (const line of spans) {
    for (let i = 0; i < line.length; i++) {
      const p = line[i],
        { nx, nz } = normal(line, i)
      const side = random() < 0.5 ? -1 : 1,
        dir = Math.atan2(nx, nz)
      const edge = p.r * (0.73 + random() * 0.16) * side
      const x = p.x + nx * edge,
        z = p.z + nz * edge
      const top = p.baseY
      const above = top > 95
      const trees = top < 60 || random() < 0.63
      const border = goals.some((a) => abs(a.m - p.m) < 12)
      if (i % 15 === 1 && p.i !== 32) {
        // Buttresses under the crown must not obstruct a lower tier.
        const floor = section(p.x, p.z, top - 6, 8)
        const deep = floor ? top - floor.baseY - 8 : top + 92
        if (deep > 21)
          grow('spooky-tree', p.x, top - deep, p.z, deep + 2, dir, 0.007, min(0.76, 14 / deep), 360)
      }
      if (trees && i % 4 === 1) {
        const height = (above ? 10 : 23) + random() * (above ? 14 : 26)
        grow(
          i % 3 === 0 ? 'aspen' : i % 3 === 1 ? 'european-beech' : 'bald-cypress',
          x,
          top - 1.74,
          z,
          height,
          dir + random() * 2,
          0.073 * side,
          1,
          200,
        )
        if (!above) grow('hanging-moss-drape', x, top + 3.5, z, 4.4, dir, 0, 1.8)
      }
      if (i % 3 === 1) {
        grow('swamp-root-tangle', x, top - 0.23, z, 0.45 + random() * 0.26, dir + random(), 0, 0.59)
        if (i % 9 === 1)
          grow('long-hanging-vine', p.x + nx * p.r * side, top - 12, p.z + nz * p.r * side, 12, dir)
      }
      if (i % 5 === 0) {
        const fern = i % 10 ? 'tree-fern' : 'elephant-ear-plant'
        grow(fern, x, top - 0.27, z, fern === 'tree-fern' ? 3.5 + 3 * random() : 1.52, dir, 0, 1, 102)
      }
      for (let k = 0; k < 4; k++) {
        const s = k % 2 ? 1 : -1,
          d = p.r * (0.43 + random() * 0.53) * s
        const u = p.x + nx * d,
          vz = p.z + nz * d
        const kind = k < 2 ? 'meadow-grass-patch-far' : random() < 0.72 ? 'moss-tufts' : 'elephant-ear-plant'
        grow(
          kind,
          u,
          top - 0.08,
          vz,
          kind === 'moss-tufts'
            ? 0.29
            : kind === 'elephant-ear-plant'
              ? 0.44 + random() * 0.73
              : 0.28 + random() * 0.39,
          random() * 6,
          0,
          1,
          81,
        )
      }
      if (i % 3 === 0) {
        const d = min(p.r * 0.43, 1.06 + random() * 1.23) * side
        grow(
          'dead-branches',
          p.x + nx * d,
          top - 0.04,
          p.z + nz * d,
          0.16 + 0.27 * random(),
          dir + random() * 3,
          0,
          1,
          79,
        )
      }
      if (i % 2 === 0) {
        const d = p.r * (0.48 + random() * 0.32) * side
        grow(
          i % 8 ? 'bracken-fern' : 'lady-fern',
          p.x + nx * d,
          top - 0.12,
          p.z + nz * d,
          0.68 + random() * 0.71,
          dir + random(),
          0,
          1,
          79,
        )
      }
      if (i % 7 === 0 && !border) {
        grow('rotting-swamp-log', x, top - 0.22, z, 0.52 + random() * 0.73, dir + random() * 0.43, 0.086)
        grow(
          'mossy-rocks',
          x - nx * side * 0.94,
          top - 0.36,
          z - nz * side * 0.94,
          0.65 + random() * 0.47,
          dir,
        )
      }
      // Break the clean edge of each ledge with overlapping tufts and hazel.
      for (let j = 0; j < 7; j++) {
        const sign = (j + i) % 2 ? 1 : -1,
          f = sin(i * 41.635 + j * 13.4)
        const d = (p.r - 0.28) * (0.74 + 0.19 * f) * sign
        const length = cos(j * 4.132 + i) * 1.43
        const xx = p.x + nx * d + nz * length,
          zz = p.z + nz * d - nx * length
        const base = section(xx, zz, top + 1)
        if (!base || abs(base.baseY - top) > 1.2) continue
        const bush = j === 0 && i % 3 === 0
        grow(
          bush ? 'hazel-shrub' : 'meadow-grass-patch-far',
          xx,
          base.baseY - 0.12,
          zz,
          bush ? 1.5 + f * 0.45 : 0.47 + f * 0.18,
          dir + i * 3.2 + j,
          0.04 * f,
          bush ? 1.21 : 1.54,
          bush ? 125 : 95,
        )
      }
      if (i % 13 === 0 && top < 115) {
        const tint = top < 0 ? 0x76d9ff : i % 2 ? 0x8cebb4 : 0xffb862
        glow(x, top + 1.18, z, tint, 18)
      }
    }
  }
  // Deep green giants rise through the void independently of the route.
  // Reject any trunk whose base would cross a playable root or the cable.
  const start = stations[cable],
    end = stations[cable + 1]
  for (let i = -12; i <= 12; i++)
    for (let j = -12; j <= 12; j++) {
      const x = C + i * 55 + random() * 43,
        z = C + j * 55 + random() * 43
      if (spans.some((line) => line.some((a) => (a.x - x) ** 2 + (a.z - z) ** 2 < (a.r + 9) ** 2))) continue
      const f = (z - start.z) / (end.z - start.z)
      if (f > -0.05 && f < 1.05 && abs(start.x + (end.x - start.x) * f - x) < 29) continue
      if (Math.hypot(x - goals[7].x, z - goals[7].z) < 46) continue
      const height = 180 + random() * 124
      const crown = height * ((i + j) % 4 ? 0.221 : 0.335)
      // Keep giant branches above or clear of the passage, especially the cable landing.
      if (
        spans.some((line) =>
          line.some(
            (a) =>
              a.baseY > height * 0.31 - 106 &&
              a.baseY < height - 93 &&
              (a.x - x) ** 2 + (a.z - z) ** 2 < (crown + 4) ** 2,
          ),
        )
      )
        continue
      grow(
        (i + j) % 4 ? 'aspen' : 'european-beech',
        x,
        -98,
        z,
        height,
        random() * 2 * PI,
        0.037 * sin(i * 7 + j),
        0.8,
        410,
      )
    }
}
export function masonry(a) {
  const stones = []
  if (![1, 2, 4, 5, 7, 10, 13].includes(a.n)) return stones
  for (let k = 0; k < 9; k++) {
    const f = k * 2.399 + a.n,
      r = a.r * (0.68 + 0.19 * sin(k * 28))
    const dx = cos(f) * r,
      dz = sin(f) * r
    if (
      [-1, 1].some((side) => {
        const path = at(a.m + side * r)
        return hypot(a.x + dx - path.x, a.z + dz - path.z) < 6
      })
    )
      continue
    const h = 3 + 2.5 * (1 + sin(17 * k + a.n))
    stones.push({ k, f, h, dx, dz })
  }
  return stones
}
// Column bases leave the approach and the swing corridor clear on both banks.
export const piers = [
  ...[-1, 1].map((side) => ({ a: goals[5], dx: 0, dz: side * 6.7, h: 17.6, sink: 0.7, radius: 4.15 })),
  ...[stations[cable], stations[dock]].flatMap((a) =>
    [-1, 1].map((side) => ({ a, dx: side * 4.25, dz: 0, h: 6.65, sink: 0.39, radius: 1.52 })),
  ),
]
let trunks
function groveCollision() {
  if (trunks) return trunks
  const solids = new Map()
  function block(x, y, z, r, height) {
    for (let i = Math.floor((x - r) / 12); i <= Math.floor((x + r) / 12); i++)
      for (let j = Math.floor((z - r) / 12); j <= Math.floor((z + r) / 12); j++) {
        const k = i + 256 * j
        if (!solids.has(k)) solids.set(k, [])
        solids.get(k).push({ x, y, z, r2: r * r, top: y + height })
      }
  }
  plantGarden(
    (id, x, y, z, h) => {
      if (y <= -90 || !['bald-cypress', 'european-beech', 'aspen'].includes(id)) return
      block(x, y, z, h * (id === 'aspen' ? 0.014 : 0.019), h * 0.55)
    },
    () => {},
  )
  for (const a of goals)
    for (const { k, h, dx, dz } of masonry(a))
      block(a.x + dx, a.baseY - 0.6, a.z + dz, h * (k % 3 ? 0.17 : 0.34), h)
  for (const { a, dx, dz, h, sink, radius } of piers) block(a.x + dx, a.baseY - sink, a.z + dz, radius, h)
  const camp = goals[0]
  block(camp.x + 5, -0.25, camp.z - 1, 1.96, 2.6)
  const exit = goals.at(-1)
  for (const side of [-1, 1]) block(exit.x + 3 * side, exit.baseY - 0.4, exit.z - 0.85, 0.76, 5.5)
  trunks = (x, z, y = 0) =>
    solids
      .get(bucket(x, z))
      ?.some((b) => y >= b.y - 0.34 && y < b.top && (x - b.x) ** 2 + (z - b.z) ** 2 < b.r2) ?? false
  return trunks
}
