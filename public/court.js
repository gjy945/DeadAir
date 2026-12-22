import { Strata } from './strata.js'

export const court = {
  title: 'Level 188 · 百窗庭',
  levelName: 'Level 188 · 百窗庭',
  profile: 4,
  actor: 11,
  court: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'THE COURTYARD OF WINDOWS',
  subtitle: '窗里有人',
  place: '中庭 · 住院部',
  intro: '背后的窗户还映着天光。前面地上，有人留下了一台摄像机。',
  mission: '留下进来的那扇窗的影像，再找一条路回去。',
  tip: '按住 Tab 看这一层的平面图。',
  map: '',
  layer: {
    number: 188,
    title: '百窗庭',
    label: 'Level 188 · 百窗庭',
    author: '1000dumplings / Kai4C',
    translator: 'Deip*isoster',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-188',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-16262547/level-188',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-16246138/level-188',
  },
}
export const C = 160
export const point = (x, z, f = 0) => ({ x: C + x, z: C + z, baseY: f * 4 })
export const near = (a, b, r) => Math.abs(a.baseY - b.baseY) < 1.55 && Math.hypot(a.x - b.x, a.z - b.z) < r
export const names = ['门诊', '电话室', '计时室', '转运站', '暗房', '观察室', '放映室', '顶廊']
export const phone = (seed) => (seed >>> 4) % 3
export const hour = (seed) => [2, 5, 9][(seed >>> 8) % 3]
export const print = (seed) => (seed >>> 12) % 3
export const masks = [3, 7, 6]
export const glass = (i, t) => (Math.imul(i + 11, 733) + Math.floor(i / 7) * 3 + t) % 5 < 2
export const startWindow = point(0, 26)
export const table = point(17, 16)
export const central = point(0, 0)
export const start = point(0, 21)
export const courtExit = point(12, 26, 7)
export function withinCourt(p) {
  return Math.max(Math.abs(p.x - C), Math.abs(p.z - C)) < 26
}
export function haunted(map, o, changes) {
  if (map.wardWindows[o.id] === o) return true
  return (
    o.f === 0 && glass(o.id, changes[o.id] || 0) && Math.hypot(o.x - startWindow.x, o.z - startWindow.z) > 1
  )
}
export function closePane(map, p, q, distance) {
  const panes = withinCourt(p) ? map.windows : map.wardWindows
  return panes.find((o) => near(p, o, distance) && haunted(map, o, q.changes))
}
export const tasks = [
  '拿起地上的摄像机，回头拍下映着云海的窗。',
  '把南墙正中的窗放进取景框，按 F 拍下云海。',
  '从西南角的木门进去。去一楼西翼取录音带。',
  '把带子送到二楼电话室。接起有铃声的那一部。',
  '到三楼西侧的连廊上，拍下木盘上的钟。',
  '去三楼东翼，把墙钟拨到刚才拍下的时间。',
  '去四楼转运站，松开病床刹车。跟在它后面过走廊。',
  '到五楼暗房。三个开关管着相邻的灯，设法全部关掉。',
  '到暗房另一端，趁红灯亮时把底片浸进显影液。',
  '去六楼的玻璃连廊。背对那扇有人影的窗，让它自己走开。',
  '在七楼的三张照片里，取下和底片一样的那张。',
  '去八楼北翼，从投影机里放出入口的影像。',
  '沿顶廊往南。找到映着落日的窗，按 F 翻出去。',
]
export const courtHint = (s) => tasks[s.done.length] || tasks.at(-1)
export const floorNo = (p) => Math.max(0, Math.min(7, Math.round(p.baseY / 4)))
export function courtStatus(s, p) {
  const q = s.court
  if (s.done.length < 2 && q.expiry - q.time < 45)
    return '入口正在消失　' + Math.ceil(q.expiry - q.time) + ' 秒'
  if (p.grasp > 0) return '有手伸出来了，后退！'
  if (p.daze > 0.15) return '音乐越来越响，离开木盘和桌子！'
  if (p.chased) return '身后有脚步，回头看住它！'
  if (q && s.done.length === 6 && q.cart >= 0) return '病床在动　' + Math.round(100 * q.cart) + '%'
  if (q && s.done.length === 7 && near(p, q.panel, 11))
    return '暗房　' + [0, 1, 2].map((k) => (q.lights & (1 << k) ? '亮' : '灭')).join('　')
  if (q && s.done.length === 9 && near(p, q.watch, 9)) return '窗帘　' + Math.round(q.blind * 100) + '%'
  return ''
}
const key = (a, b) => a * 128 + b
// Corridor cells use a four-metre lattice. Each floor folds differently, but the central court is fixed.
const depths = [
  [15, 19, 17],
  [22, 15, 21],
  [12, 19, 16],
  [18, 21, 22],
  [20, 16, 20],
  [13, 19, 17],
  [20, 22, 17],
  [17, 21, 18],
]
export function courtLayout(cell) {
  const w = Math.ceil(320 / cell),
    h = w,
    grid = Array(h).fill('.'.repeat(w)),
    space = new Strata(36, 0)
  const items = [],
    floors = [],
    windows = [],
    doors = [],
    wardWindows = [],
    bridges = [],
    steps = []
  const obj = (a, action, label, stage = -1, k = 0, rot = 0) => {
    const o = {
      ...a,
      id: items.length,
      action,
      label,
      stage,
      k,
      rot,
      s: 'F',
      kind: 'court',
      free: true,
      i: Math.floor(a.x / cell),
      j: Math.floor(a.z / cell),
    }
    items.push(o)
    return o
  }
  obj(point(0, 18), 'camera', '捡起摄像机', 0)
  obj(startWindow, 'photo', '拍下入口', 1, 0, Math.PI)
  const door = obj(point(-12, 26), 'door', '推开木门')
  doors.push(door)
  for (let f = 0; f < 8; f++) {
    const cells = new Map(),
      route = [],
      wings = [],
      floor = { f, cells, route, wings, rooms: [], props: [], clutter: [], furniture: [] }
    floors.push(floor)
    const add = (i, j, kind = 'hall') => {
      if (!cells.has(key(i, j))) cells.set(key(i, j), { ...point(i * 4, j * 4, f), i, j, f, kind })
      return cells.get(key(i, j))
    }
    const line = (i, j) => {
      const a = route.at(-1)
      let x = a?.i ?? i,
        z = a?.j ?? j
      if (x !== i && z !== j) throw Error('斜穿墙角')
      do {
        x += Math.sign(i - x)
        z += Math.sign(j - z)
        if (route.at(-1) !== add(x, z)) route.push(add(x, z))
      } while (x !== i || z !== j)
    }
    line(-2, 7)
    line(-7, 7)
    for (let side = 0; side < 3; side++) {
      const xy = (d, u) => (side === 0 ? [-7 - d, -u] : side === 1 ? [u, -7 - d] : [7 + d, u])
      const run = (d, u) => line(...xy(d, u))
      const size = depths[f][side],
        bend = 1 + ((f + side) % 3)
      run(0, -4)
      const begin = route.length - 1
      run(4, -4)
      run(4, -4 - bend)
      run(size - 4, -4 - bend)
      run(size - 4, -4)
      run(size, -4)
      run(size, 0)
      const middle = route.at(-1)
      run(size, 4)
      run(size - 3, 4)
      run(size - 3, 4 + ((f + side) % 2 ? 2 : -2))
      run(5, 4 + ((f + side) % 2 ? 2 : -2))
      run(5, 4)
      run(0, 4)
      run(0, 7)
      wings.push({ begin, middle, size, side, end: route.length - 4 })
      for (let j = -3; j <= 3; j++)
        for (let i = 1; i <= 1 + ((f + side) % 2); i++) add(...xy(size + i, j), 'ward')
      const place = (d, u) => point(...xy(d, u).map((n) => n * 4), f)
      const rot = [Math.PI / 2, 0, -Math.PI / 2][side]
      const at = (a, b) => place(size + a, b)
      const room = at(1, 0)
      floor.rooms.push({ ...room, rot, side, size })
      // Recesses face away from one another. A standing person can break line of sight inside them.
      for (const [a, b] of [
        [8, -4 - bend],
        [size - 6, 4 + ((f + side) % 2 ? 2 : -2)],
      ]) {
        const sign = Math.sign(b)
        for (let i = 0; i < 2; i++) for (let j = 1; j <= 2; j++) add(...xy(a + i, b + sign * j), 'alcove')
        floor.props.push({ ...place(a, b + sign * 2), rot: rot - (sign * Math.PI) / 2, side })
      }
      // Place carts and benches at the outer edge, leaving the centreline clear for a sprint.
      const set = [
        'potted-aspidistra',
        'torn-hospital-privacy-screen',
        'abandoned-instrument-trolley',
        'abandoned-hospital-gurney',
        'laundry-basket',
        'wheelchair_01',
      ]
      for (let n = 0; n < 3; n++) {
        const lane = n === 1 ? -4 - bend : 4 + ((f + side) % 2 ? 2 : -2)
        const a = place([7, 9, size - 5][n], lane + Math.sign(lane) * 0.344)
        const asset = set[(f * 5 + side * 2 + n) % set.length]
        const flip = asset === 'abandoned-hospital-gurney'
        const yaw = rot + (flip ? 0 : (Math.sign(lane) * Math.PI) / 2)
        const o = { ...a, asset, rot: yaw }
        floor.clutter.push(o)
        const radius = flip ? 1.02 : asset === 'torn-hospital-privacy-screen' ? 0.91 : 0.43
        floor.furniture.push({ ...a, w: side === 1 ? 0.43 : radius, d: side === 1 ? radius : 0.43 })
      }
      // A glass side passage trades the long way around for an exposed crossing.
      if ((f === 0 && side === 2) || (f === 3 && side === 1) || (f === 7 && side === 0)) {
        const turn = 3
        const cut = []
        for (let u = -4; u <= 4; u++) cut.push(add(...xy(turn, u), 'passage'))
        floor.cut = { side, cut, rot }
        for (const u of [-2, 0, 2]) {
          const sign = u ? 1 : -1
          const pane = place(turn + 0.5 * sign, u)
          wardWindows.push({
            ...pane,
            rot: rot + (sign < 0 ? Math.PI : 0),
            f,
            side,
            id: wardWindows.length,
            shortcut: true,
          })
        }
      }
      const pane = place(size - 7, -4 - bend + 0.5)
      wardWindows.push({ ...pane, rot: rot - Math.PI / 2, f, side, id: wardWindows.length })
      if (f === 0 && side === 0) obj(room, 'tape', '取出带子', 2, 0, rot)
      if (f === 1 && side === 1) for (let k = 0; k < 3; k++) obj(at(1, k - 1), 'phone', '接电话', 3, k, rot)
      if (f === 2 && side === 2) obj(room, 'dial', '拨动时针', 5, 0, rot)
      if (f === 3 && side === 0) obj(place(6, -4 - bend), 'cart', '踩下解锁踏板', 6, 0, rot)
      if (f === 4 && side === 1) {
        for (let k = 0; k < 3; k++) obj(at(1, (k - 1) * 0.76), 'switch', '按下遮光开关', 7, k, rot)
        obj(at(1, 2.6), 'bath', '浸入显影液', 8, 0, rot)
      }
      if (f === 6 && side === 2)
        for (let k = 0; k < 3; k++) obj(at(1, k - 1), 'print', '取下照片', 10, k, rot)
      if (f === 7 && side === 1) obj(room, 'project', '装片放映', 11, 0, rot)
    }
    line(2, 7)
    if (f === 2 || f === 5)
      for (const sign of [-1, 1]) {
        const z = f === 2 ? 3 : -3
        if (sign === 1) {
          for (let j = -4; j <= 4; j++) add(7, j)
        } else add(-7, z)
      }
    for (const c of cells.values()) {
      c.edges = []
      for (const [di, dj] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ]) {
        if (cells.has(key(c.i + di, c.j + dj))) continue
        const i = c.i + di,
          j = c.j + dj
        if (j === 7 && Math.abs(i) === 1 && ((c.i === 2 && f < 7) || (c.i === -2 && f > 0))) continue
        if (Math.abs(i) <= 6 && Math.abs(j) <= 6) continue
        c.edges.push([di, dj])
      }
    }
    for (const o of items.filter(
      (a) =>
        a.baseY === f * 4 &&
        ['switch', 'dial', 'phone', 'tape', 'print', 'bath', 'project'].includes(a.action),
    )) {
      const side = Math.abs(Math.sin(o.rot)) > 0.7
      floor.furniture.push({ ...o, w: side ? 0.46 : 1.28, d: side ? 1.28 : 0.46 })
    }
    for (const o of floor.props) floor.furniture.push({ ...o, w: 0.64, d: 0.67 })
    if (f < 7)
      steps.push(space.slab(C - 6, C + 6, C + 26, C + 30, 4 * f + 4, 4 * f, { steps: 24, thickness: 0.16 }))
    if (f === 2 || f === 5) {
      const z = f === 2 ? 12 : -12
      const b = space.slab(C - 26, C + 26, C + z - 1.75, C + z + 1.75, 4 * f, 4 * f, { thickness: 0.25 })
      space.rail(b, -1)
      space.rail(b, 1)
      bridges.push({ ...point(0, z, f) })
      if (f === 2) obj(point(-3, z, f), 'clock', '对准木盘拍钟', 4)
      else obj(point(2, z, f), 'expose', '架好摄像机', 9, 0, Math.PI)
    }
    for (let side = 0; side < 4; side++)
      for (const u of [-20, -12, 0, 12, 20]) {
        const [x, z] = [
          [u, -26],
          [26, u],
          [u, 26],
          [-26, u],
        ][side]
        if (f === 0 && side === 2 && x === -12) continue
        if ((f === 2 || f === 5) && Math.abs(x) === 26 && z === (f === 2 ? 12 : -12)) continue
        windows.push({ ...point(x, z, f), side, rot: (-side * Math.PI) / 2, f, id: windows.length })
      }
  }
  obj(courtExit, 'exit', '翻过窗台', 12)
  const exit = { ...courtExit, kind: 'exit', rot: 0, s: 'X', id: items.length, free: true }
  const map = {
    w,
    h,
    l: court,
    idx: 4,
    episode: 22,
    spawn: start,
    space,
    exit,
    items,
    floors,
    windows,
    wardWindows,
    doors,
    bridges,
    steps,
    paths: [start, exit],
    core: { w, h },
    grid,
    at: (i, j) => grid[j]?.[i],
    wall: (i, j) => grid[j]?.[i] !== '.',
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
    pads: [],
    supplyList: [],
    line: () => true,
  }
  const get = (x, z, f) => floors[f]?.cells.get(key(Math.round((x - C) / 4), Math.round((z - C) / 4)))
  map.cell = get
  // Flat wards share footprints. Keep all eight slabs implicit so movement only visits the current column.
  const stair = (x, z) => Math.abs(x - C) <= 6 && z >= C + 26 && z <= C + 30
  const oldFloor = space.floor.bind(space)
  space.floor = (x, z, limit) => {
    if (stair(x, z)) return oldFloor(x, z, limit)
    if (Math.max(Math.abs(x - C), Math.abs(z - C)) < 26) return oldFloor(x, z, limit)
    for (let f = Math.min(7, Math.floor((limit + 0.00001) / 4)); f > 0; f--) if (get(x, z, f)) return f * 4
    return 0
  }
  const oldHead = space.headroom.bind(space)
  space.headroom = (x, z, y, r = 0) =>
    Math.min(
      oldHead(x, z, y, r),
      stair(x, z) || Math.max(Math.abs(x - C), Math.abs(z - C)) < 26
        ? 36
        : Math.floor((y + 0.18) / 4) * 4 + 3.77,
    )
  const blocks = space.blocks.bind(space)
  space.blocks = (a, b, ...other) =>
    blocks(a, b, ...other) ||
    (Math.abs((a.baseY || 0) - (b.baseY || 0)) > 2.5 &&
      [a, b].some((p) => Math.max(Math.abs(p.x - C), Math.abs(p.z - C)) > 26))
  map.collision = (x, z, y = 0) => {
    const u = x - C,
      v = z - C,
      f = Math.min(7, Math.max(0, Math.floor((y + 0.21) / 4)))
    if (Math.abs(u) < 6.01 && v >= 26 && v < 30)
      return y > 28.2 || Math.abs(((4 * (0.5 - u / 12) - y + 402) % 4) - 2) > 0.98
    if (Math.abs(u) < 6 && v >= 30 && v < 30.8) return true
    if (Math.abs(u) < 26.35 && Math.abs(v) < 26.35) {
      if (v > 25.73 && Math.abs(u + 12) < 1.07 && f === 0 && map.openDoor) return false
      if (Math.abs(u) > 25.73 && (f === 2 || f === 5) && Math.abs(v - (f === 2 ? 12 : -12)) < 1.73)
        return false
      if (Math.abs(u) > 25.73 || Math.abs(v) > 25.73) return true
      if (f === 0) return Math.abs(u - 17) < 1.58 && Math.abs(v - 16) < 0.68
      return false
    }
    return (
      !get(x, z, f) || floors[f].furniture.some((o) => Math.abs(x - o.x) < o.w && Math.abs(z - o.z) < o.d)
    )
  }
  return map
}
export function courtFocus(map, p, s, sight) {
  if (!s.court || p.transit || p.lift > 0.4) return
  const n = s.done.length
  let best = Infinity,
    match
  for (const o of map.items) {
    if (o.stage !== -1 && o.stage !== n) continue
    if ((o.action === 'cart' && s.court.cart >= 0) || (o.action === 'expose' && s.court.armed)) continue
    if (o.action === 'door' && map.openDoor && Math.abs(p.z - o.z) < 0.45) continue
    const d = Math.hypot(o.x - p.x, o.z - p.z)
    if (d > best || !near(p, o, o.action === 'photo' ? 10 : 2.42)) continue
    if (d > 0.78 && !['clock', 'expose'].includes(o.action) && sight(p, o) < 0.43) continue
    if (o.action === 'photo' && p.z >= C + 25.9) continue
    if (
      ['phone', 'tape', 'switch', 'print', 'dial', 'project', 'bath'].includes(o.action) &&
      Math.sin(o.rot) * (p.x - o.x) + Math.cos(o.rot) * (p.z - o.z) < 0.17
    )
      continue
    best = d
    match = {
      o: { ...o, label: o.action === 'door' && map.openDoor ? '拉上木门' : o.label },
      target: 'court/' + o.id + '/' + (o.stage < 0 ? Number(map.openDoor) : n),
    }
  }
  return match
}
