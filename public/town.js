import { Strata } from './strata.js'
const title = 'Level 94 · 动画'
export const town = {
  title,
  levelName: title,
  profile: 5,
  actor: 5,
  town: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'ONE FRAME MISSING',
  subtitle: '缺一格',
  place: '星期四 · 外景地',
  intro: '昨天拍的全景里有个人，站在我明天才会去的地方。',
  mission: '水池里泡着一张相片。按住 Tab 看外景图。',
  tip: '音乐停了就收起手电，找衣柜。',
  map: '',
  layer: {
    number: 94,
    title: '动画',
    label: title,
    author: 'Stretchsterz / Dr Bierre / ShadowOfTheProphet',
    translator: 'XD42',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-94',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-14480563/level-94',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-13322766/level-94',
  },
}
export const homes = [
  [687, 1583],
  [716, 1589],
  [694, 1607],
  [729, 1574],
  [220, 1440],
  [232, 1456],
  [1190, 1416],
  [1179, 1436],
  [209, 1000],
  [226, 1022],
  [1127, 810],
  [1100, 784],
  [682, 573],
  [460, 1510],
  [960, 1518],
  [704, 1426],
  [504, 1160],
  [921, 1048],
  [730, 997],
  [421, 914],
  [870, 647],
  [703, 785],
  [1196, 1118],
  [204, 1210],
]
export const roads = [
  [
    [702, 1680],
    [702, 1590],
    [711, 1430],
    [692, 1210],
    [702, 1000],
    [702, 560],
  ],
  [
    [220, 1445],
    [460, 1515],
    [702, 1590],
    [960, 1524],
    [1190, 1422],
  ],
  [
    [220, 1445],
    [711, 1430],
    [1190, 1422],
  ],
  [
    [1190, 1422],
    [921, 1053],
    [692, 1210],
    [504, 1166],
    [209, 1006],
  ],
  [
    [209, 1006],
    [421, 920],
    [702, 1000],
    [1127, 818],
    [1190, 1422],
  ],
  [
    [1127, 818],
    [870, 653],
    [702, 560],
  ],
  [
    [220, 1445],
    [204, 1215],
    [209, 1006],
  ],
  [
    [209, 1006],
    [702, 560],
  ],
]
export const deck = 132
export const spine = (z) => 702 + 36 * Math.sin(((560 - z) * Math.PI) / 160)
export const rise = (z) => (deck * (560 - z)) / 320
export const onDeck = (x, z) => z >= 110 && z <= 240 && Math.abs(x - 702) <= 59
export const onPath = (x, z) => z >= 240 && z <= 560 && Math.abs(x - spine(z)) <= 3.25
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const pads = [...homes, [702, 1590], [702, 560], [1132, 800], [205, 1014]]
export function nodeHeight(x, z) {
  let h =
    9 * Math.sin(x * 0.018 + z * 0.011) +
    6 * Math.cos(z * 0.028 - x * 0.012) +
    1.7 * Math.sin(x * 0.063 - z * 0.034)
  for (const [a, b] of pads)
    if (Math.abs(x - a) < 66 && Math.abs(z - b) < 66) h *= smooth((Math.hypot(x - a, z - b) - 22) / 44)
  return h
}
// 和地形网格共用对角线与采样点，坡面落脚和光影一致。
export function terrain(x, z) {
  const a = Math.floor(x / 4) * 4,
    b = Math.floor(z / 4) * 4,
    u = (x - a) / 4,
    v = (z - b) / 4
  return (
    nodeHeight(a + 4, b) * Math.max(0, u - v) +
    nodeHeight(a, b + 4) * Math.max(0, v - u) +
    nodeHeight(a, b) * (1 - Math.max(u, v)) +
    nodeHeight(a + 4, b + 4) * Math.min(u, v)
  )
}
export function ground(x, z) {
  return onDeck(x, z) ? deck : onPath(x, z) ? rise(z) : terrain(x, z)
}
export const darkAt = (t) => smooth(((t % 240) - 165) / 15) * (1 - smooth(((t % 240) - 229) / 11))
export const beatAt = (t) => (Math.floor(t * 1.25) % 4) + 1
export const melody = (s) => [1 + (s.nonce % 3), 1 + ((s.nonce + 1) % 3), 1 + ((s.nonce >>> 5) % 3)]
const spots = [
  [702, 1591, '捞起相片'],
  [218.5, 1440.6, '按下延音踏板'],
  [1189, 1415, '倒带'],
  [205, 1014, '拍下城堡'],
  [1132, 805, '调整水塔反光镜'],
  [702, 559, '接上引桥'],
  [679, 197, '松开木马刹车'],
  [719.12, 157, '把水塔摆到东边'],
  [702, 138, '应邀入座'],
  [702, 118, '走进幕布'],
  [1190, 1415, '播放'],
  [1191, 1415, '快进'],
  [727, 195, '敲响报时钟'],
  [716.88, 157, '把水塔摆到西边'],
]
town.labels = spots.map((o) => o[2])
export const townHint = (s) =>
  [
    '去镇中心的水池捞相片。',
    '西边琴房的钟每四拍响一次。踩住最后一拍。',
    '东边录音间。按琴谱依次拨动三台机子。谱上是 ' +
      melody(s)
        .map((i) => ['', '◀', '●', '▶'][i])
        .join('　'),
    '西北山坡上有座摄影台。站在摄影机后，朝城堡按快门。',
    '站在水塔下，转身面向西北的桥头，按下反光镜。',
    '沿光去北坡，把桥接上。看脚下，两边没有栏杆。',
    '进城堡松开木马刹车。小心巡逻的铁狗，东边的钟能引开它。',
    '布景台上少了水塔。面对模型，把它放回镇子的东边或西边。',
    '王在等你赴约。请柬背面写着「越看我就越大」。',
    '王座后面露出了红幕。',
  ][s.done.length]
export function townLayout(cell) {
  const w = Math.ceil(1440 / cell),
    h = Math.ceil(1760 / cell),
    edge = '#'.repeat(w),
    row = '#' + '.'.repeat(w - 2) + '#',
    grid = [edge, ...Array(h - 2).fill(row), edge]
  const place = (x, z) => ({ x, z, i: Math.floor(x / cell), j: Math.floor(z / cell), baseY: ground(x, z) })
  const items = []
  function add(x, z, label, kind, n, house) {
    const id = items.length
    items.push({
      ...place(x, z),
      id,
      n,
      label,
      rot: 0,
      kind,
      house,
      s: kind === 'exit' ? 'X' : 'F',
      free: true,
    })
  }
  spots.forEach(([x, z, label], i) => add(x, z, label, i === 9 ? 'exit' : 'town', i + 1))
  homes.forEach(([x, z], i) => {
    add(x, z + 2, '开门', 'cottage', 0, i)
    add(x + 2.24, z - 1.54, '躲进衣柜', 'hide', 0, i)
  })
  const space = new Strata(290, 0)
  space.floor = (x, z, limit = Infinity) => {
    if (onPath(x, z) && !map.townState?.bridge) return terrain(x, z)
    const y = ground(x, z)
    return y <= limit + 0.0001 ? y : terrain(x, z)
  }
  space.fits = (x, z, y) => terrain(x, z) <= y + 0.215 && !map.collision(x, z, y)
  const spawn = place(702, 1608),
    exit = items[9],
    at = (i, j) => grid[j]?.[i]
  const map = {
    w,
    h,
    idx: 5,
    l: town,
    episode: 16,
    space,
    spawn,
    exit,
    items,
    paths: [spawn, exit],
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
    supplyList: [
      { ...place(704, 1592), kind: 'bar', id: 0, zone: -1 },
      { ...place(700, 1592), kind: 'water', id: 1, zone: -1 },
    ],
  }
  map.collision = (x, z, y = 0, vision = false) => {
    if (x < 48 || x > 1360 || z < 62 || z > 1690) return true
    const box = (a, b, u, v) => Math.abs(x - a) < u && Math.abs(z - b) < v
    if (y > 65 && z <= 240) {
      if (!onDeck(x, z)) return false
      if (Math.abs(x - 702) > 57 || z < 112 || (z > 236 && Math.abs(x - 702) > 3.2)) return true
      if (box(702, 229, 10, 6) && Math.abs(x - 702) > 2.59) return true
      if ([696, 700, 704, 708].some((a) => box(a, 127.4, 0.49, 0.49) || box(a, 134.6, 0.49, 0.49)))
        return true
      if (!vision && [691, 713].some((a) => [207, 182, 158].some((b) => box(a, b, 0.67, 1.44)))) return true
      if (
        [
          [668, 217],
          [659, 198],
          [670, 165],
          [745, 208],
          [722, 216],
          [735, 143],
        ].some(([a, b]) => box(a, b, 1.43, 1))
      )
        return true
      return (
        box(677, 190, 6.9, 6.9) ||
        box(730, 184, 17, 6.7) ||
        box(702, 133, 1.8, 2.95) ||
        (!vision && box(718, 157, 1.7, 0.45)) ||
        box(702, 117.17, 2.6, 0.7) ||
        box(727, 195, 0.65, 0.62)
      )
    }
    for (const [i, [a, b]] of homes.entries()) {
      if (!vision && i % 3 !== 1 && box(a - 1.82, b + 2.65, 0.91, 0.31)) return true
      if (!box(a, b, 3.14, 2.14)) continue
      if (Math.abs(x - a) > 2.87 || z < b - 1.87) return true
      if (z > b + 1.86) return Math.abs(x - a) > 0.445 || !map.townState?.doors.includes(i)
      if (box(a + 2.24, b - 1.54, 0.51, 0.34)) return true
      if (!vision)
        return (
          box(a + 2.23, b + 1.18, 0.48, 0.45) ||
          (i === 6 ? box(a, b - 1.32, 1.67, 0.43) : box(a - 1.67, b - 0.25, 0.89, 1.31))
        )
    }
    return (
      box(702, 1590, 0.66, 1.17) ||
      box(1132, 799, 3, 5.2) ||
      box(1132, 805, 0.46, 0.43) ||
      box(702, 559, 0.4, 0.38) ||
      box(205, 1014, 1.5, 0.42)
    )
  }
  map.occludes = (x, z, y) => map.collision(x, z, y, true)
  return map
}
export function townRay(map, a, b, stop = 0) {
  const d = Math.hypot(b.x - a.x, b.z - a.z)
  for (let r = 0.12; r < d - stop; r += 0.12) {
    const k = r / d,
      x = a.x + (b.x - a.x) * k,
      z = a.z + (b.z - a.z) * k,
      y = (a.baseY || 0) * (1 - k) + (b.baseY || 0) * k + 1.4
    if (map.occludes(x, z, y) || terrain(x, z) > y) return false
  }
  return true
}
export function townFocus(map, p, s, sight) {
  const f = s.town
  if (!f) return
  if (p.hidden != null)
    return { o: { ...map.items[p.hidden], label: '离开衣柜' }, target: 'leave/' + p.hidden }
  let best = Infinity,
    focus
  for (const o of map.items) {
    const d = Math.hypot(o.x - p.x, o.z - p.z)
    if (d > 2.45 || Math.abs(p.baseY - o.baseY) > 1.3) continue
    const view = sight(p, o),
      score = d + 3 * (1 - view)
    if (
      (view < 0.43 && d > 0.49 && !(o.n === 5 && d < 1.95 && s.done.length === 4)) ||
      score >= best ||
      !townRay(map, p, o, o.kind === 'exit' ? 0.93 : 0.42)
    )
      continue
    let label = o.label,
      key = s.done.length
    if (o.kind === 'cottage') {
      key = +f.doors.includes(o.house)
      if (key) label = '关门'
    }
    if (o.n === 1 && s.done.length) continue
    if (o.n === 10 && !s.open) continue
    if (o.n === 2) label += '　' + f.beat + ' / 4'
    if (o.n === 5) label = '转动反光镜　朝向桥头时按下'
    if (o.n === 8 || o.n === 14) key += '-' + f.prop
    if ([3, 11, 12].includes(o.n)) key += '-' + f.track
    best = score
    focus = { o: { ...o, label }, target: 'town/' + o.id + '/' + key }
  }
  return focus
}
