import { Strata } from './strata.js'

// 米制。进深和角平台共用 1.3 m 导航网格，转一圈落差 6.24 m。
export const turns = 22,
  rise = 6.24,
  side = 26,
  span = side * 4
export const waterline = 4
export const deckY = (level) => waterline + (turns - level) * rise
export const landings = [2, 5, 8, 11, 14, 17, 20]
export const corners = [
  [26, 39],
  [26, 13],
  [52, 13],
  [52, 39],
]
export const spiral = {
  title: 'Level 54 · 螺旋楼梯间',
  levelName: 'Level 54 · 螺旋楼梯间',
  profile: 1,
  actor: 1,
  spiral: true,
  type: 'shift',
  enemy: 'ear',
  speed: 3.36,
  layer: {
    number: 54,
    title: '螺旋楼梯间',
    label: 'Level 54 · 螺旋楼梯间',
    author: 'Stretchsterz',
    translator: 'Echonic',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-13978389/level-54',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-18042708/level-54',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-54',
  },
  en: 'THE SOUND BELOW',
  subtitle: '潮线以下',
  place: '旅馆后梯 · 防汛值班室',
  intro: '退房时，前台给了我一张值班表。上面写着，水退到二十二层才能送病人下楼。',
  mission: '沿楼梯往下。到 B02 的蓝灯走廊，找能看见海的窗。',
  tip: '走木板会引来猎犬，蹲下能放轻脚步。看清蓝灯旁的层号，别踩断栏。',
  map: Array.from({ length: 19 }, (_, j) =>
    Array.from({ length: 23 }, (_, i) =>
      i === 10 && j === 15 ? 'S' : !i || i === 22 || !j || j === 18 ? '#' : '.',
    ).join(''),
  ).join('\n'),
}
export const stationFloor = (n) => landings[n - 1] ?? turns
export const tideWindow = (nonce) => nonce & 1
export const dialPhase = (t, nonce) => Math.sin(t * 1.72 + (nonce % 7))
export const cablePattern = (nonce) => 2 + ((nonce >>> 5) % 3)
export const flowStart = (nonce) => [1, 2, 4, 5][(nonce >>> 2) & 3]
export const stationNames = ['海窗', '摆钟', '泵房', '静音室', '绞盘', '船台', '潮眼', '急诊']
const prefix = (n) => 'B' + String(n).padStart(2, '0')
export function tideHint(s) {
  const n = landings.findIndex((_, i) => !s.done.includes(i + 1))
  if (n < 0) return '水退了。下到 B22，从绿灯下的急诊推门出去。'
  const task = [
    '两扇窗，只有一扇能看见海。拉下那边的窗闩。',
    '老钟走快了。钟摆经过正中时按 F 刹住它。',
    '把三段管子都接通。转一个阀，会带动旁边的阀。',
    '开录音机后关灯，轻声走到走廊尽头。别让它录到脚步。',
    '两边的绞盘要同时咬住。松手后还能撑六秒。',
    '先听船台发报。每响一声回敲一下，敲完停手。',
    '站到蓝球三米外，打开手电照住它。',
  ][n]
  return prefix(landings[n]) + ' · ' + stationNames[n] + '　' + task
}

// 每段梯道在两侧留下水平步道。踏板比中心线高差最多 7.8 厘米。
export function flight(k) {
  const [x, z] = corners[k % 4],
    [ex, ez] = corners[(k + 1) % 4]
  const dx = (ex - x) / side,
    dz = (ez - z) / side
  const start = 6.5 + ((k * 7 + Math.floor(k / 4)) % 7) * 1.3
  return { x, z, dx, dz, start, end: start + 3.9, y: deckY(k / 4) }
}
export function onStair(distance) {
  const d = Math.max(0, Math.min(span * turns, distance))
  const k = Math.min(turns * 4 - 1, Math.floor(d / side)),
    u = d - k * side
  const { x, z, dx, dz, y, start, end } = flight(k)
  return {
    x: x + dx * u,
    z: z + dz * u,
    baseY: y - rise * 0.25 * Math.max(0, Math.min(1, (u - start) / (end - start))),
  }
}
export function roadDistance(p) {
  let best = Infinity,
    result = 0
  const guess = Math.round(((deckY(0) - p.baseY) / rise) * 4)
  for (let k = Math.max(0, guess - 2); k <= Math.min(4 * turns - 1, guess + 2); k++) {
    const { x, z, dx, dz } = flight(k)
    const u = Math.max(0, Math.min(side, (p.x - x) * dx + (p.z - z) * dz))
    const a = onStair(k * side + u)
    const d = Math.hypot(p.x - a.x, p.z - a.z, 2 * (p.baseY - a.baseY))
    if (d < best) {
      best = d
      result = k * side + u
    }
  }
  return result
}
export const floorNumber = (p) => Math.max(0, Math.min(turns, Math.round((deckY(0) - (p.baseY || 0)) / rise)))
export function createShaft(map, cell) {
  const space = new Strata(deckY(0) + 5.3, 0)
  const boxes = [],
    panels = [],
    wings = [],
    treads = []
  const wall = (x, z, bottom, w, d, h) => boxes.push({ x, z, bottom, w, d, h })
  const thickness = 0.19,
    half = 1.95
  // 内侧在转角处由两段短栏相接。外侧贴实墙，只有真正的支廊凿开门洞。
  for (let k = 0; k <= turns * 4; k++) {
    const { x, z, dx, dz, start, end, y } = flight(k)
    const corner = space.slab(x - half, x + half, z - half, z + half, y, y, { thickness })
    panels.push(corner)
    if (k === turns * 4) {
      wall(x, z - half, y, 3.9, 0.12, 1.06)
      break
    }
    const slab = (a, b, h0, h1, steps = 0) => {
      const x0 = x + dx * a,
        x1 = x + dx * b,
        z0 = z + dz * a,
        z1 = z + dz * b
      const forward = dx + dz > 0
      const block = space.slab(
        Math.min(x0, x1) - Math.abs(dz) * half,
        Math.max(x0, x1) + Math.abs(dz) * half,
        Math.min(z0, z1) - Math.abs(dx) * half,
        Math.max(z0, z1) + Math.abs(dx) * half,
        forward ? h0 : h1,
        forward ? h1 : h0,
        { alongZ: !!dz, thickness, steps },
      )
      if (steps) treads.push(block)
      else panels.push(block)
      const inner = dx || -dz
      if (!steps && a === half && [7, 18, 30, 41, 54, 63, 73, 86].includes(k)) {
        space.rail(block, inner, 0, 0.27)
        space.rail(block, inner, 0.67, 1)
      } else space.rail(block, inner)
    }
    slab(half, start, y, y)
    slab(start, end, y, y - rise / 4, 10)
    slab(end, side - half, y - rise / 4, y - rise / 4)
  }
  const top = space.ceiling
  wall(39, 10.95, 0, 30.1, 0.2, top)
  wall(39, 41.05, 0, 30.1, 0.2, top)
  wall(54.05, 26, 0, 0.2, 30.1, top)
  wall(23.95, 24.3, 0, 0.2, 26.7, top)
  let last = 0
  for (const floor of [turns, ...landings.slice().reverse()]) {
    const y = deckY(floor)
    const n = landings.indexOf(floor) + 1
    wall(23.95, 39.3, last, 0.2, 3.3, y - last)
    last = y + 3.1
    const left = 3.25,
      right = 24.05,
      north = 37.05,
      south = 40.95
    const wing = { floor, n, y, rooms: [] }
    wings.push(wing)
    const deck = (a, b, c, d) => {
      panels.push(space.slab(a, b, c, d, y, y, { thickness }))
      panels.push(space.slab(a, b, c, d, y + 3.68, y + 3.68, { thickness }))
    }
    deck(left, right, north, south)
    wall(left - 0.1, 39, y, 0.2, 3.9, 3.68)
    wall(13.65, south + 0.1, y, 21, 0.2, 3.68)
    let edge = left
    for (const [i, c] of [7.8, 18.2].entries()) {
      const deep = (n + i) % 3 === 0 ? 10.4 : 7.8
      const back = north - deep
      wing.rooms.push({ c, back })
      deck(c - 3.9, c + 3.9, back, north)
      wall(c, back - 0.1, y, 8, 0.2, 3.68)
      for (const sign of [-1, 1]) wall(c + sign * 4, back + deep / 2, y, 0.2, deep, 3.68)
      wall((edge + c - 1.3) / 2, north - 0.1, y, c - 1.3 - edge, 0.2, 3.68)
      wall(c, north - 0.1, y + 2.8, 2.6, 0.2, 0.88)
      edge = c + 1.3
    }
    wall((edge + right) / 2, north - 0.1, y, right - edge, 0.2, 3.68)
  }
  wall(23.95, 39.3, last, 0.2, 3.3, top - last)
  // 起点的上一段和最底层的下一段都没有地板，护栏阻止玩家走进断面。
  wall(27.91, 39, deckY(0), 0.1, 3.9, 1.16)
  const items = map.items
  const add = (n, label, x, z, rot = 0, channel = 0) => {
    const o = {
      n,
      label,
      channel,
      x,
      z,
      rot,
      baseY: deckY(stationFloor(n)),
      id: items.length,
      kind: n === 8 ? 'exit' : 'tide',
      s: n === 8 ? 'X' : 'I',
      i: Math.floor(x / cell),
      j: Math.floor(z / cell),
    }
    items.push(o)
    return o
  }
  const wing = (n) => wings.find((w) => w.n === n)
  for (const [i, { c, back }] of wing(1).rooms.entries()) add(1, '拉下窗闩', c, back + 0.31, 0, i)
  add(2, '刹住钟摆', 7.8, wing(2).rooms[0].back + 0.56)
  for (let i = 0; i < 3; i++)
    add(3, ['进水阀', '中继阀', '排水阀'][i], 6.5 + i * 1.3, wing(3).rooms[0].back + 0.45, 0, i)
  add(4, '开始录音', 20.8, 40.55, Math.PI)
  add(4, '收下空白带', 3.7, 39, Math.PI / 2, 1)
  for (const [i, { c, back }] of wing(5).rooms.entries()) add(5, i ? '东绞盘' : '西绞盘', c, back + 1, 0, i)
  add(6, '船台回电', 7.8, wing(6).rooms[0].back + 0.65)
  add(7, '看潮眼', 7.8, wing(7).rooms[0].back + 2.1)
  map.exit = add(8, '推开急诊门', 3.48, 39, Math.PI / 2)
  const furnishings = []
  for (const w of wings) {
    for (const [i, { c, back }] of w.rooms.entries()) {
      const side = (w.n + i) % 2 ? 1 : -1
      const name = [
        'chinese_tea_table',
        'old_bed_frame',
        'wooden_bookshelf_worn',
        'vintage_cabinet_01',
        'chinese_console_table',
        'metal_office_desk',
        'chinese_sofa',
        'industrial_storage_cart',
      ][(w.n + 3 * i) % 8]
      furnishings.push({
        name,
        x: c + side * 2.58,
        z: back + 3.7,
        y: w.y,
        yaw: (-side * Math.PI) / 2,
        width: 1.18,
        depth: 2.45,
      })
      furnishings.push({
        name: w.n === 0 ? 'wheelchair_01' : 'chinese_armchair',
        x: c - side * 2.44,
        z: back + 1.6,
        y: w.y,
        yaw: side * 0.64,
        width: 1.06,
        depth: 1.08,
      })
    }
  }
  // 在沿墙的空平台布置遗落的行李、值班工具和转运设备，中央留出双向通行宽度。
  for (let k = 0; k < turns * 4; k++) {
    const { x, z, dx, dz, y } = flight(k)
    const floor = Math.floor(k / 4)
    if (k % 3 === 2) continue
    const set =
      floor < 6
        ? ['vintage_suitcase', 'chinese_armchair', 'painted_wooden_bench', 'metal_trash_can']
        : floor < 15
          ? ['industrial_storage_cart', 'metal_toolbox', 'cardboard_box_01', 'portable_generator']
          : ['wheelchair_01', 'industrial_storage_cart', 'medical_box', 'old_bed_frame']
    const wide = (k + floor) % set.length
    const u = k % 2 === 0 ? 4.23 : 22.67
    const alongZ = !!dz,
      extent = wide === 2 || wide === 3 ? 1.88 : 1.07
    furnishings.push({
      name: set[wide],
      x: x + dx * u + dz * 1.29,
      z: z + dz * u - dx * 1.29,
      y: y - (u > 10 ? 1.56 : 0),
      yaw: Math.atan2(-dz, dx) + Math.sin(k) * 0.14,
      width: alongZ ? 0.82 : extent,
      depth: alongZ ? extent : 0.82,
      alongZ,
    })
  }
  for (const { y, n } of wings) {
    furnishings.push({
      name: n === 0 ? 'wheelchair_01' : n % 2 ? 'industrial_storage_cart' : 'painted_wooden_bench',
      x: 13,
      y,
      z: 40.24,
      yaw: Math.PI,
      width: 1.95,
      depth: 0.93,
      alongZ: false,
    })
    furnishings.push({
      name: 'vintage_suitcase',
      x: 11.32,
      y,
      z: 40.21,
      yaw: 2.65,
      width: 0.83,
      depth: 0.51,
      alongZ: false,
    })
    furnishings.push({ name: 'metal_trash_can', x: 4.2, y, z: 37.74, yaw: 0.4, width: 0.52, depth: 0.52 })
  }
  const solids = boxes.concat(
    furnishings.map((o) => ({
      x: o.x,
      z: o.z,
      bottom: o.y,
      w: o.width,
      d: o.depth,
      h:
        {
          metal_toolbox: 0.24,
          medical_box: 0.29,
          vintage_suitcase: 0.54,
          painted_wooden_bench: 0.88,
          wooden_bookshelf_worn: 2.2,
          vintage_cabinet_01: 1.95,
        }[o.name] || 1.08,
    })),
  )
  const hit = (x, z, y, h, r) =>
    solids.some(
      (o) =>
        y + h > o.bottom + 0.001 &&
        y < o.bottom + o.h - 0.001 &&
        Math.abs(x - o.x) < o.w / 2 + r &&
        Math.abs(z - o.z) < o.d / 2 + r,
    )
  // 只测试当前位置附近的梯段。支撑、屋顶和护栏仍按同一组实体求交。
  const index = new Map()
  const column = (x, z) => {
    const i = Math.floor(x / cell),
      j = Math.floor(z / cell),
      key = i + j * 128
    if (index.has(key)) return index.get(key)
    const local = new Strata(top, 0)
    const covers = (s) =>
      s.x1 >= i * cell - 0.65 &&
      s.x0 <= (i + 1) * cell + 0.65 &&
      s.z1 >= j * cell - 0.65 &&
      s.z0 <= (j + 1) * cell + 0.65
    local.slabs = space.slabs.filter(covers)
    local.rails = space.rails.filter((r) => covers(r.s))
    index.set(key, local)
    return local
  }
  for (const method of ['floor', 'headroom', 'layers'])
    space[method] = (x, z, ...args) => column(x, z)[method](x, z, ...args)
  space.fits = (x, z, y, r, h = 1.81) => !hit(x, z, y, h, r) && column(x, z).fits(x, z, y, r, h)
  const layers = space.layers
  space.layers = (x, z) => layers(x, z).filter((y) => y > 0)
  const check = space.blocks.bind(space)
  space.blocks = (a, b, ha, hb) => {
    if (check(a, b, ha, hb)) return true
    const steps = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 0.14)
    for (let k = 1; k < steps; k++) {
      const t = k / steps
      if (
        hit(
          a.x + (b.x - a.x) * t,
          a.z + (b.z - a.z) * t,
          (ha ?? (a.baseY || 0) + 1.1) * (1 - t) + (hb ?? (b.baseY || 0) + 1.1) * t,
          0.01,
          0,
        )
      )
        return true
    }
    return false
  }
  Object.assign(map, {
    space,
    shaft: { boxes, panels, treads, wings, furnishings },
    nearby: (x, z) => items.filter((o) => Math.abs(o.x - x) < 3 && Math.abs(o.z - z) < 3),
  })
  Object.assign(map.spawn, onStair(0))
  map.spawn.i = 10
  map.spawn.j = 15
  return map
}
