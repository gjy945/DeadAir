// 地图用米标定，排水站、手绘测量图、道路与碰撞共享这些坐标。存档只保存取样结果。
const title = 'Level 10 · 丰裕'
export const farmSize = 1248
const origin = [620, 1214]
export const fieldSites = [
  ['麦场', '拿起放映队的工具包', 620, 1192],
  ['农具房', '取下备用皮带', 154, 976],
  ['西风泵', '松开风向锁', 132, 205],
  ['分水台', '拉下西渠闸', 610, 369],
  ['谷仓', '从水痕下面取出胶片', 1094, 320],
  ['烘干塔', '把胶片架到风口', 1068, 1034],
  ['录音棚车', '接回声带', 252, 714],
  ['放映台', '装上拷贝', 836, 76],
  ['白幕', '穿过银幕', 836, 60.32],
  ['农具房', '推开双扇门', 154, 978.15],
  ['分水台', '拉下东渠闸', 613, 369],
  ['录音棚车', '接回声带', 255, 714],
  ['录音棚车', '接回声带', 258, 714],
].map(([name, label, x, z], i) => ({ name, label, x, z, n: i + 1 }))
export const fieldSite = (n) => fieldSites[n - 1]
export const ponds = [
  [618, 589, 178, 172],
  [339, 410, 80, 64],
  [918, 844, 71, 93],
  [566, 1040, 56, 47],
]
export const poolDistance = (x, z) =>
  Math.min(...ponds.map(([u, v, a, b]) => (Math.hypot((x - u) / a, (z - v) / b) - 1) * Math.min(a, b)))
export const fieldTracks = [
  [
    origin,
    [620, 1194],
    [532, 1146],
    [405, 1118],
    [297, 1067],
    [154, 982],
    [141, 982],
    [108, 863],
    [151, 655],
    [121, 468],
    [132, 209],
    [346, 185],
    [549, 288],
    [599, 374],
    [611, 372],
    [807, 347],
    [938, 423],
    [1094, 335],
  ],
  [
    [1094, 335],
    [1033, 524],
    [1111, 743],
    [1055, 919],
    [1053, 1037],
    [1068, 1037],
    [835, 1061],
    [699, 947],
    [472, 866],
    [333, 778],
    [255, 717],
    [264, 717],
    [294, 588],
    [421, 510],
    [445, 334],
    [604, 181],
    [836, 80],
    [837.3, 77.3],
    [837.3, 74],
    [836, 61.8],
  ],
  [
    [151, 655],
    [255, 717],
    [301, 980],
    [405, 1118],
  ],
  [
    [346, 185],
    [445, 334],
    [611, 372],
  ],
  [
    [1033, 524],
    [836, 631],
    [807, 347],
    [836, 80],
  ],
  [
    [699, 947],
    [631, 1178],
    [621, 1179],
    [620, 1190],
    [622, 1191],
    [622, 1194],
    [620, 1194],
  ],
  [
    [294, 588],
    [121, 468],
  ],
  [
    [472, 866],
    [421, 510],
  ],
  [
    [835, 1061],
    [836, 631],
  ],
]
const pins = fieldSites.map(({ x, z }) => [x, z])
export const yards = pins.concat([
  [1094, 331],
  [1068, 1026],
  [620, 1214],
  [405, 1118],
  [121, 468],
  [1055, 919],
  [421, 510],
  [836, 631],
  [151, 655],
  [807, 347],
  [346, 185],
  [699, 947],
])
// 模型中心、朝向、碰撞半宽和半深。围栏在路口断开，机器正前方留出队员交接位置。
export const fixtures = [
  ['wheelbarrow', 616.7, 1188, 0.42, 0.36, 0.72],
  ['laden-wooden-handcart', 623.4, 1199, -0.38, 0.63, 1.1],
  ['steel-drum', 625, 1195.72, 0, 0.29, 0.29],
  ['steel-drum', 625.65, 1195.48, 0, 0.29, 0.29],
  ['frontier-stone-well', 137, 214, -0.68, 1.12, 0.86],
  ['frontier-stone-well', 604.5, 368, 0.34, 1.18, 0.86],
  ['wheelbarrow', 1090, 329, 0.81, 0.34, 0.71],
  ['laden-wooden-handcart', 1099.5, 325, -0.29, 0.61, 1.07],
  ['steel-drum', 1099, 321, 0.23, 0.29, 0.29],
  ['steel-drum', 1098.41, 321.32, 0.55, 0.29, 0.29],
  ['wheelbarrow', 1074, 1034, -1.05, 0.32, 0.71],
  ['laden-wooden-handcart', 150, 978, -0.88, 0.63, 1.13],
  ['steel-drum', 156.45, 977, 0.79, 0.29, 0.29],
  ['steel-drum', 156.9, 977.53, 0.37, 0.29, 0.29],
  ['wheelbarrow', 250, 712, -1.18, 0.34, 0.73],
  ['frontier-stone-well', 413, 1117, -0.6, 1.17, 0.87],
  ['laden-wooden-handcart', 117, 473, 0.96, 0.63, 1.11],
  ['steel-drum', 416, 504, -0.9, 0.29, 0.29],
  ['wheelbarrow', 841, 1059, 1.3, 0.36, 0.69],
]
for (const [x, z, yaw, count] of [
  [614, 1195, -1.45, 4],
  [628.6, 1195, -1.57, 4],
  [1086, 327, -1.55, 3],
  [1102, 328, -1.43, 3],
  [146, 972, 0, 5],
  [126, 200, -1.57, 3],
  [615, 364, 0, 4],
  [1079, 1033, -1.57, 3],
  [830, 61, -1.57, 4],
  [842, 61, -1.57, 4],
  [250, 697, -1.57, 3],
  [159, 634, -1.57, 4],
]) {
  for (let i = 0; i < count; i++)
    fixtures.push([
      'roundpole-fence',
      x + i * 3.86 * Math.cos(yaw),
      z - i * 3.86 * Math.sin(yaw),
      yaw,
      1.98,
      0.15,
    ])
}
const cells = new Map()
for (const [, x, z, yaw, a, b] of fixtures) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  for (let i = Math.floor((x - 3) / 8); i <= Math.floor((x + 3) / 8); i++)
    for (let j = Math.floor((z - 3) / 8); j <= Math.floor((z + 3) / 8); j++) {
      const k = i + 256 * j
      if (!cells.has(k)) cells.set(k, [])
      cells.get(k).push({ x, z, c, s, a, b })
    }
}
export const treeRows = [
  [36, 38, 1210, 38],
  [36, 1219, 1210, 1219],
  [36, 38, 36, 1219],
  [1210, 38, 1210, 1219],
  [66, 818, 391, 818],
  [252, 154, 252, 662],
  [61, 315, 217, 315],
  [352, 908, 559, 908],
  [441, 59, 441, 255],
  [975, 673, 1183, 673],
  [907, 157, 907, 605],
  [817, 1127, 1180, 1127],
  [692, 145, 1149, 145],
  [737, 860, 737, 1184],
  [484, 1137, 484, 1205],
  [1129, 375, 1129, 630],
  [493, 480, 493, 714],
]
export const windDirection = (nonce) => (nonce >>> 5) % 4
export const cardinal = ['北', '东', '南', '西']
export const windSpeed = (t) => 0.54 + 0.31 * Math.sin(0.42 * t) + 0.15 * Math.sin(0.76 * t + 1)
export const drainingSide = (nonce) => (nonce >>> 10) & 1
export const trackIndex = (nonce) => (nonce >>> 13) % 3
export const boxName = (s) =>
  s.done.length < 2
    ? '工具包'
    : s.done.length < 3
      ? '传动皮带'
      : s.done.length < 5
        ? '放映包'
        : s.done.length < 6
          ? '湿胶片'
          : s.done.length < 7
            ? '无声拷贝'
            : '放映拷贝'
export const farmTitles = [
  '麦场',
  '农具房',
  '西风泵',
  '分水台',
  '谷仓',
  '烘干塔',
  '录音棚车',
  '放映台',
  '白幕',
]
export const fieldHint = (s) =>
  [
    '拖车旁有个工具包。放映队的人去哪儿了？',
    '包里的皮带只剩半截。去西边的农具房找一条。',
    '西北风泵缺皮带。尾翼要顺着风，看看麦子往哪边倒。',
    '北岸的分水台通两条渠。水往低处走，拉水位较低那边的闸。',
    '水退后进东边的谷仓，找放映队留下的片盒。',
    '胶片还在滴水。去东南的烘干塔，等风小再挂，免得扯断。',
    '去西边的棚车配声。找那台还听得见放映机转动的录音机。',
    '把拷贝带到北边的放映台。银幕就在杨树后面。',
    '白幕上有了影子。走进去。',
  ][s.done.length]
export const harvest = {
  title,
  levelName: title,
  profile: 5,
  actor: 5,
  farmland: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'LAST SHOW IN THE FIELDS',
  subtitle: '送片下乡',
  place: '北渠 · 露天电影',
  intro: '借银幕的人说，天一黑就放。我的表走了两圈，天还没黑。',
  mission: '先去前面那辆拖车旁看看。按住 Tab 看农场图。',
  tip: '看麦浪辨风向。风急时，先别动胶片。',
  labels: fieldSites.map((o) => o.label),
  map: '',
  layer: {
    number: 10,
    title: '丰裕',
    label: title,
    author: 'scutoid studios / egglord',
    translator: '东方时雨',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-10',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-15840534/level-10',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-15787172/level-10',
  },
}
export function fieldLayout(cell) {
  const w = Math.round(farmSize / cell),
    row = '#' + '.'.repeat(w - 2) + '#',
    edge = '#'.repeat(w)
  const grid = [edge, ...Array(w - 2).fill(row), edge]
  const place = (x, z) => ({ x, z, i: Math.floor(x / cell), j: Math.floor(z / cell) })
  const items = fieldSites.map((o) => ({
    ...o,
    ...place(o.x, o.z),
    kind: o.n === 9 ? 'exit' : 'harvest',
    rot: 0,
    s: o.n === 9 ? 'X' : 'F',
    free: true,
    id: o.n - 1,
  }))
  const spawn = place(...origin),
    exit = items[8],
    blocked = new Uint8Array(w * w),
    gateByCell = new Int8Array(w * w).fill(-1)
  const at = (x, z) => grid[z]?.[x]
  const around = (x, z) => items.filter((p) => Math.abs(p.x - x) < 4 && Math.abs(p.z - z) < 4)
  const map = {
    idx: 5,
    l: harvest,
    episode: 15,
    w,
    h: w,
    grid,
    items,
    spawn,
    exit,
    paths: [spawn, exit],
    at,
    nearby: around,
    core: { w, h: w },
    zones: [],
    gates: [],
    rooms: [],
    markers: [],
    obstacles: [],
    chunks: new Map(),
    stride: 8,
    span: 32,
    blocked,
    gateByCell,
    district: () => null,
    roomAt: () => null,
    getStage: () => -1,
    setStage() {},
    support: () => 0,
    wall: (i, j) => at(i, j) !== '.',
    supplyList: [
      { kind: 'bar', x: 617.7, z: 1192.5, id: 0, zone: -1 },
      { kind: 'water', x: 622.3, z: 1192.5, id: 1, zone: -1 },
    ],
  }
  map.collision = (x, z) => {
    if (x < 34 || x > 1214 || z < 34 || z > 1221) return true
    if (trunks.has(Math.round(x * 2) + 4096 * Math.round(z * 2)) || poolDistance(x, z) < 0) return true
    const local = cells.get(Math.floor(x / 8) + 256 * Math.floor(z / 8))
    if (local)
      for (const o of local) {
        const dx = x - o.x,
          dz = z - o.z
        if (Math.abs(dx * o.c - dz * o.s) < o.a && Math.abs(dx * o.s + dz * o.c) < o.b) return true
      }
    const box = (a, b, dx, dz) => Math.abs(x - a) < dx && Math.abs(z - b) < dz
    if (box(154, 976.9, 1.58, 1.43)) {
      if (Math.abs(x - 154) > 1.33 || z < 975.96) return true
      if (z > 977.75 && (Math.abs(x - 154) > 0.68 || !map.fieldState?.shed)) return true
    }
    if (box(1094, 321, 9.05, 5.13)) {
      if (Math.abs(x - 1094) > 8.68 || z < 316.27) return true
      if (z > 325.54 && (Math.abs(x - 1094) > 1.89 || !map.fieldState?.barn)) return true
    }
    return (
      box(626, 1190, 1.4, 5) ||
      box(626, 1183, 1.26, 2.42) ||
      box(132, 202.9, 1.47, 1.42) ||
      box(1068, 1027, 9.6, 4.8) ||
      box(255, 711, 4.38, 1.48) ||
      box(836, 60, 4, 0.24) ||
      box(1088, 320, 1.8, 2.5) ||
      box(1100, 319, 1.75, 1.4) ||
      box(611.5, 368.5, 2.83, 0.48) ||
      box(614.9, 1187.4, 1.68, 0.83) ||
      box(839, 76, 0.53, 0.45) ||
      (Math.abs(x - 836) < 4 &&
        [0, 1, 2, 3, 4].some((i) => box(836 + (i % 2 ? 2.65 : -2.65), 67 + i * 1.4, 0.96, 0.35)))
    )
  }
  map.occludes = map.collision
  return map
}
export const stepAt = (n) => (n === 11 ? 4 : n === 12 || n === 13 ? 7 : n)
export const takeAt = (s, step) =>
  step === 4 && drainingSide(s.nonce) ? 11 : step === 7 ? [7, 12, 13][trackIndex(s.nonce)] : step
export const positionAt = (s, step) => fieldSite(takeAt(s, step))
// 交接的距离与视线由房主复核。队友可以代操作，只要拷贝和人在同一台机器旁。
export function fieldFocus(map, p, s, near, clear, sight) {
  const f = s.farm
  if (!f) return
  const obj = near(map, p)
  if (obj && (obj.n !== 10 || !f.shed)) {
    const o = { ...obj }
    if (o.n === 3 && s.done.length === 2) o.label = '转尾翼　当前朝' + cardinal[f.vane]
    if (o.n === 6 && s.done.length === 5) o.label = f.dry ? '查看收卷进度' : '挂上胶片'
    if (!f.carrier && s.done.length && s.done.length < 8 && o.n === takeAt(s, s.done.length))
      o.label = '取回' + boxName(s)
    if (o.n === 9 && !s.open) o.label = '查看银幕'
    return {
      o,
      target: 'farm/' + o.n + '/' + s.done.length + '/' + (o.n === 3 ? f.vane : o.n === 6 ? +!!f.dry : 0),
    }
  }
  if (
    !f.carrier ||
    f.carrier === p.id ||
    Math.hypot(p.x - f.x, p.z - f.z) > 2.1 ||
    sight(p, f) < 0.6 ||
    !clear(map, p, f)
  )
    return
  return {
    o: { kind: 'handoff', id: -10, label: '接过' + boxName(s) },
    target: 'handoff/' + f.carrier + '/' + s.done.length,
  }
}

// 固定种植位置，保证主机、预测移动和远近两套树模一致。田埂在路口留出通道。
export const seed = (i) => {
  const v = Math.sin(i * 127.1 + 93.7) * 43758.5453
  return v - Math.floor(v)
}
function pathDistance(x, z) {
  let best = Infinity
  for (const road of fieldTracks)
    for (let i = 1; i < road.length; i++) {
      const [a, b] = road[i - 1],
        dx = road[i][0] - a,
        dz = road[i][1] - b
      const t = Math.min(1, Math.max(0, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)))
      best = Math.min(best, (x - a - dx * t) ** 2 + (z - b - dz * t) ** 2)
    }
  return Math.sqrt(best)
}
const trunks = new Set()
export const trees = []
for (const [x, z, u, v] of treeRows) {
  const length = Math.hypot(u - x, v - z)
  for (let i = 0; i < length; i += 5 + seed(i + v) * 4) {
    const k = x + z + i,
      a = x + ((u - x) * i) / length + seed(k) * 4 - 2,
      b = z + ((v - z) * i) / length + seed(k + 1) * 4 - 2
    if (
      poolDistance(a, b) < 2 ||
      pathDistance(a, b) < 6 ||
      yards.some(([c, d]) => (c - a) ** 2 + (d - b) ** 2 < 144)
    )
      continue
    const kind = seed(k + 2) < 0.43 ? 'hazel-shrub' : seed(k + 3) < 0.76 ? 'grey-alder' : 'lombardy-poplar'
    trees.push([kind, a, b, 0.73 + 0.48 * seed(k + 4), seed(k + 5) * 6.28])
    if (kind !== 'hazel-shrub') trunks.add(Math.round(a * 2) + 4096 * Math.round(b * 2))
  }
}
for (const [x, z, scale] of [
  [610, 1183, 1.12],
  [609, 1189, 0.78],
  [630, 1201, 1.08],
  [632, 1187, 1],
  [1083, 325, 1.14],
  [1106, 320, 1.31],
  [1104, 333, 0.82],
  [159, 974, 0.77],
  [151, 970, 1],
  [603, 364, 0.89],
  [607, 363, 0.64],
  [137, 199, 1],
  [123, 201, 0.93],
  [245, 705, 0.83],
  [1060, 1034, 0.94],
  [1080, 1028, 1.24],
  [827, 61, 0.76],
  [844, 66, 1],
]) {
  trunks.add(Math.round(x * 2) + 4096 * Math.round(z * 2))
  trees.push(['grey-alder', x, z, scale, seed(x) * 6], ['hazel-shrub', x + 1.61, z + 2, 0.62 * scale, z])
}
