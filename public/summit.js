import { Strata } from './strata.js'

const title = 'Level 93 · 顶峰'
export const summit = {
  title,
  levelName: title,
  profile: 5,
  actor: 1,
  summit: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'ABOVE THE CLOUDS',
  subtitle: '最后一次呼叫',
  place: '雪线下 · 09 搜寻队',
  intro: '雪里埋着一截绳。对讲机里有人一直在数数。',
  mission: '拿上背包，沿雪杆寻找 09 队。',
  tip: '看雪杆，过桥放慢脚步。',
  map: '',
  layer: {
    number: 93,
    title: '顶峰',
    label: title,
    author: 'TheAntarctic',
    translator: 'OWQzd3Rn_Neow',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-93',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-16600016/level-93',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-13843347/level-93',
  },
}

export const stations = [
  ['林线', 860, 3360],
  ['埋包坡', 360, 2920],
  ['裂隙桥', 1120, 2520],
  ['雪崩槽', 440, 2120],
  ['红帐篷', 1160, 1710],
  ['双冰门', 510, 1280],
  ['观测脊', 1110, 860],
  ['中继台', 590, 460],
  ['云隙', 790, 160],
].map(([name, x, z], i) => ({ name, x, z, i }))
export const bridge = { x: 1120, z: 2499 },
  tent = { x: 1155, z: 1707 },
  peak = { x: 1480, z: 250 }
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const weatherAt = (time) => {
  const i = time < 600 ? 0 : time < 1200 ? 1 : time < 1800 ? 2 : time < 3600 ? 3 : time < 7200 ? 4 : 5
  return {
    phase: i,
    temp: [-9, -24, -35, -46, -64, -88][i],
    wind: [3, 5, 8, 10, 12, 13][i],
    gust: 0.5 + 0.32 * Math.sin(time * 0.71) + 0.18 * Math.cos(time * 1.39),
  }
}
export const pocket = (n) => (n >>> 4) % 3
export const channel = (n) => 140 + ((n >>> 9) % 9)
export const slideFront = (age) => 2068 + age * 5.5
export const crack = (x) => Math.abs(x - 1120)
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
export const route = [
  ...stations.slice(0, 3),
  { x: 1120, z: 2480 },
  ...stations.slice(3, 6),
  { x: 510, z: 1230 },
  ...stations.slice(6),
]
// Centre of the accessible saddle. The route is continuous across the steep switchbacks.
export function pathX(z) {
  if (z >= route[0].z) return route[0].x
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1],
      b = route[i]
    if (z >= b.z) return a.x + ((b.x - a.x) * (a.z - z)) / (a.z - b.z)
  }
  return 790
}
const flatten = (z, a, b) => (z >= a && z <= b ? z - a : z > b ? b - a : 0)
function rise(z) {
  let v = z
  for (const a of stations) v -= flatten(z, a.z - (a.i === 2 || a.i === 5 ? 56 : 18), a.z + 18)
  return 1150 - 0.36 * v
}
export const bridgeY = rise(2499)
export const grade = 3
// Renderer and simulation interpolate the same triangular cells, including the lip of the glacier.
export function iceNode(x, z) {
  const dx = x - pathX(z),
    width = Math.abs(dx),
    f = smooth((width - 27) / 230)
  const bed = rise(z)
  const fault = Math.abs(
    z - 2499 + smooth((Math.abs(dx) - 5) / 45) * (8 * Math.sin(x * 0.078) + 2.1 * Math.sin(x * 0.45)),
  )
  const gorge = 1 - smooth((fault - 3) / 3)
  const lip = Math.max(1 - smooth((fault - 15) / 16), 1 - smooth((Math.abs(z - 1254) - 28) / 14))
  const ridge =
    Math.sin(x * 0.019 + z * 0.012) * 27 +
    Math.sin(x * 0.048 - z * 0.014) * 14 +
    Math.cos(x * 0.089 + z * 0.066) * 4.9
  const rock = 76 * Math.sin(z * 0.011) + 65 * Math.cos(x * 0.012 - z * 0.008) + ridge
  const small =
    1.82 * Math.sin(x * 0.093 + z * 0.041) +
    0.53 * Math.sin(z * 0.165 + x * 0.104) +
    3.6 * Math.cos(x * 0.022 + z * 0.029)
  let pad = Infinity
  for (const a of stations) pad = Math.min(pad, Math.abs(z - a.z))
  const ground =
    bed +
    f * (rock * 0.39 - 79 + dx * 0.024) -
    smooth((width - 145) / 210) * 115 +
    small * smooth((pad - 18) / 21) * (1 - lip) * (1 - 0.5 * f)
  // Broken rock faces outside the track hide the straight edges of the switchbacks.
  const talus =
    f *
    (16 * Math.sin(x * 0.054 + z * 0.03) +
      10 * Math.cos(z * 0.093 + x * 0.032) +
      3.1 * Math.sin(z * 0.16 + x * 0.13))
  const drop = (smooth((z - 3380) / 112) + smooth((145 - z) / 110)) * 140
  return ground + talus - 0.46 * (1 - smooth((fault - 6) / 3)) - drop - gorge * (86 + Math.sin(x * 0.031) * 6)
}
const samples = new Map()
export function iceHeight(x, z) {
  const k = grade,
    a = Math.floor(x / k) * k,
    b = Math.floor(z / k) * k,
    u = (x - a) / k,
    v = (z - b) / k
  function point(i, j) {
    const key = i * 8192 + j
    if (!samples.has(key)) samples.set(key, iceNode(i, j))
    return samples.get(key)
  }
  return (
    point(a, b) * (1 - Math.max(u, v)) +
    point(a + k, b + k) * Math.min(u, v) +
    (u > v ? point(a + k, b) * (u - v) : point(a, b + k) * (v - u))
  )
}
export const onBridge = (p) => crack(p.x) < 0.76 && Math.abs(p.z - 2499) < 8.05
export const deck = (z) => bridgeY - 1.06 + 0.017 * (z - 2499) ** 2
export function footing(x, z) {
  return onBridge({ x, z }) ? Math.max(iceHeight(x, z), deck(z)) : iceHeight(x, z)
}
export const buried = (i) => ({ x: 360 + (i - 1) * 8, z: 2920 })
export const repeater = (i) => ({ x: 590 + (i - 1) * 3, z: 460 })
export const iceGate = (i) => ({ x: 510 + (i ? 7 : -7), z: 1254 })
export const gateOffset = (t, i) => (i ? 1 : -1) * 8 * Math.max(0, (i ? 1 : -1) * Math.sin(t * 0.46))
export const openLane = (t) => (Math.abs(gateOffset(t, 0)) > 3.6 ? 0 : gateOffset(t, 1) > 3.6 ? 1 : -1)
export const inSlide = (p, age) =>
  age > 0 && age < 20 && Math.abs(p.x - 440) < 50 && Math.abs(p.z - slideFront(age)) < 6
export const protectedRock = (p) => Math.abs(p.x - 427) < 5 && p.z > 2116 && p.z < 2128
export function summitHint(s) {
  const q = s.summit
  return [
    '从背包上解下绳子，带上接收机。',
    '去西北的埋包坡。三根雪杆下只有一个发报器，靠近时听脉冲快慢。',
    '往东北找裂隙桥。把绳扣扣在桥头，过桥时收住脚步。',
    q.slide >= 0
      ? '雪正往下冲！去西侧两块巨石后躲避。'
      : '去西北雪崩槽，拉掉松雪下的牵索。先找好西侧两块巨石。',
    '去东北红帐篷，在外面取走电台的频率牌。蹲着靠近，别碰帐篷。',
    '西北双冰门会合拢。等冰块退开，穿过任意一边的双杆。',
    '去东北观测脊，用脚架瞄准东北方最高的独峰。',
    '到西北的中继台。两侧调频，中间发报。频率牌上刻着 ' + channel(s.nonce) + '。',
    '沿蓝杆走到云隙。前面有座木桥。',
  ][s.done.length]
}
export function summitStatus(s, p) {
  const q = s.summit,
    c = weatherAt(q.time)
  const proximity = dist(p, buried(pocket(s.nonce)))
  const warning =
    s.done.length === 1 && proximity < 30
      ? '脉冲 ' + '▮'.repeat(Math.ceil(5 - proximity / 6))
      : s.done.length === 5 && Math.abs(p.z - 1254) < 24
        ? openLane(q.time) < 0
          ? '冰门合拢'
          : openLane(q.time + 0.95) !== openLane(q.time)
            ? '即将合拢'
            : openLane(q.time)
              ? '东侧已开'
              : '西侧已开'
        : inSlide(p, q.slide) && protectedRock(p)
          ? '石后'
          : q.slide >= 0 && s.done.length === 3
            ? '雪崩'
            : onBridge(p)
              ? q.braced
                ? '有人收绳'
                : '慢行'
              : (p.hypoxia || 0) > 0.5
                ? '停下换气'
                : s.done.length === 7 && dist(p, stations[7]) < 12
                  ? '电台 ' + q.dial
                  : ''
  return Math.round((p.baseY || 0) + 5870) + ' m　' + c.temp + '°C　风力 ' + c.wind + '　' + warning
}
export function summitLayout(cell) {
  const w = Math.ceil(1728 / cell),
    h = Math.ceil(3456 / cell),
    edge = '#'.repeat(w),
    row = '#' + '.'.repeat(w - 2) + '#',
    grid = [edge, ...Array(h - 2).fill(row), edge]
  const at = (i, j) => grid[j]?.[i]
  const place = (x, z) => ({ x, z, baseY: footing(x, z), i: Math.floor(x / cell), j: Math.floor(z / cell) })
  const space = new Strata(3600, 0)
  space.floor = footing
  space.layers = (x, z) => (onBridge({ x, z }) ? [iceHeight(x, z), deck(z)] : [iceHeight(x, z)])
  space.fits = (x, z, y) => footing(x, z) <= y + 0.235
  const spawn = place(860, 3367),
    items = []
  function add(n, label, a = stations[n - 1], index = 0) {
    items.push({
      ...place(a.x, a.z),
      n,
      index,
      id: items.length,
      label,
      kind: n === 9 ? 'exit' : 'summit',
      s: n === 9 ? 'X' : 'F',
      free: true,
      rot: 0,
    })
  }
  add(1, '取绳和接收机')
  for (let i = 0; i < 3; i++) add(2, '探雪', buried(i), i)
  add(3, '扣紧保护绳')
  add(4, '拉开牵索')
  add(5, '翻看频率牌')
  add(7, '校准镜筒')
  for (let i = 0; i < 3; i++) add(8, ['调低', '呼叫 09 队', '调高'][i], repeater(i), i)
  add(9, '走进云隙')
  const scenery = [],
    blocks = new Map()
  function prop(name, x, z, r = 0, k = 1, sink = 0, rad = 0) {
    const y = iceHeight(x, z) - sink
    scenery.push({ name, x, z, r, k, y })
    if (rad)
      for (let a = Math.floor((x - rad) / 24); a <= Math.floor((x + rad) / 24); a++)
        for (let b = Math.floor((z - rad) / 24); b <= Math.floor((z + rad) / 24); b++) {
          const key = a * 200 + b
          if (!blocks.has(key)) blocks.set(key, [])
          blocks.get(key).push({ x, z, rad })
        }
  }
  let seed = 93
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let z = 175; z < 3350; z += 38 + Math.floor(rand() * 13)) {
    if (stations.some((a) => Math.abs(a.z - z) < 30) || Math.abs(z - 2499) < 25 || Math.abs(z - 1254) < 40)
      continue
    const x = pathX(z),
      side = rand() < 0.5 ? 1 : -1
    prop(
      rand() < 0.18 ? 'bowed-snow-marker-pole' : 'snow-marker-pole',
      x + side * 3.1,
      z,
      rand() * 1.3,
      1.1,
      0.08,
    )
    if (rand() < 0.38) prop('snowy-boulder', x - 11 * side, z, rand() * 3, 1.27, 0.55)
  }
  for (let i = 0; i < 440; i++) {
    const z = 110 + rand() * 3320,
      x = pathX(z) + (rand() < 0.5 ? -1 : 1) * (31 + rand() ** 2 * 250)
    if (Math.abs(z - 2499) < 18 || stations.some((a) => dist(a, { x, z }) < 38)) continue
    const k = 1.1 + rand() ** 3 * 12
    prop('snowy-boulder', x, z, rand() * 6, k, 0.43 * k, 0.42 * k)
  }
  for (let i = 0; i < 95; i++) {
    const z = 3050 + rand() * 373,
      x = pathX(z) + (rand() < 0.5 ? -1 : 1) * (12 + rand() ** 1.65 * 130)
    if (dist({ x, z }, stations[0]) < 17) continue
    prop(
      ['snowy-spruce', 'snowy-pine', 'dead-spruce'][i % 3],
      x,
      z,
      rand() * 6,
      0.55 + rand() * 0.83,
      0.69,
      0.32,
    )
  }
  for (const a of stations) {
    const { x, z, i } = a
    if (i !== 1 && i !== 8) prop('snow-poles', x, z - 3, -0.05, 1.22, 0.12)
    if (i !== 1 && i !== 3 && i !== 6) prop('snowy-boulder', x + 11, z - 7, 0.62, 3.39, 1.2, 1.52)
    if (i !== 2 && i !== 5) prop('snowy-boulder', x - 14, z - 4, 0.55 + i * 1.3, 5, 1.83, 2.55)
  }
  prop('snowy-spruce', 864.9, 3355.6, 0.13, 1.28, 0.14, 0.33)
  prop('snowy-pine', 851, 3362, 1.64, 1.38, 0.41, 0.4)
  prop('camping-tent', 853.35, 3356, -0.67, 1.89, 0.06, 2.02)
  prop('skis-in-snow', 854.31, 3359.2, 0.41, 0.97, 0.22)
  prop('snowy-spruce', 869, 3352, 0.19, 1.42, 0.23, 0.42)
  prop('snow-shovel', 858.58, 3360, 0.17, 1.12, 0.04)
  prop('skis-in-snow', 862.25, 3359.3, 0.08, 1.1, 0.12, 0.4)
  prop('hiking-backpack', 860, 3360, -0.6)
  prop('first-aid-kit', 859.27, 3360.26, -0.24, 1.27)
  prop('pine-supply-crate-broken', 857.1, 3359, 0.61, 1.42, 0, 0.4)
  prop('storm-lantern', 857.1, 3359, 0.4, 1.4, -0.84)
  prop('propane-cylinder', 857.5, 3359.93, 0.15, 1.2)
  prop('coiled-rope', 860.44, 3360.6, 1.8, 1.48)
  for (let i = 0; i < 3; i++) {
    const a = buried(i)
    prop('snow-marker-pole', a.x, a.z, 0.1, 1.1, 0.15)
    prop('snowy-boulder', a.x, a.z - 1.35, 0.05 + i * 0.77, 1.22, 0.93)
  }
  prop('coiled-rope', 1120, 2520, 0.14, 1.83)
  prop('ski-poles', 1120.91, 2520, -0.87, 1.32)
  prop('snowy-boulder', 424, 2111, 0.47, 8.8, 2.3, 3.83)
  prop('snowy-boulder', 431, 2111, 0.65, 8.13, 2.1, 3.58)
  prop('coiled-rope', 440, 2120, 0.82, 1.71)
  prop('camping-tent', tent.x, tent.z, -0.23, 1.78, 0, 1.87)
  prop('storm-lantern', 1157, 1708.8, 0.36, 1.55)
  prop('propane-cylinder', 1152, 1708, 0.4, 1.16)
  prop('vintage_radio_transceiver', 1159, 1710, 0.3, 1.13)
  prop('skis-in-snow', 1163, 1707, -0.52, 1.2, 0.11)
  prop('hiking-backpack', 1160, 1710, 1.32)
  for (const i of [0, 1]) {
    const a = iceGate(i)
    prop('snow-poles', a.x, a.z, 0, 1.72, 0.17)
  }
  prop('camera-tripod', 1110, 860, -0.58, 1.1, 0, 0.32)
  prop('roof-prism-binoculars', 1110, 860, -0.58, 1.34, -1.52)
  prop('rooftop-satellite-dish-small', 584, 455, -0.6, 2.21, 0.18, 1.1)
  prop('radio-mast-camp', 590, 451, 0.48, 1.44, 0.28, 2.6)
  for (let i = 0; i < 3; i++) {
    const a = repeater(i)
    prop('pine-supply-crate-broken', a.x, a.z, 0.05, 1.26, 0, 0.4)
    prop('vintage_radio_transceiver', a.x, a.z, 0.04, 1.13, -0.752)
  }
  for (const d of [-1, 1]) prop('snowy-boulder', 790 + 6 * d, 160, 1.2 * d, 7.2, 1.4, 3.4)
  const map = {
    w,
    h,
    idx: 5,
    l: summit,
    episode: 20,
    space,
    spawn,
    exit: items.at(-1),
    items,
    paths: [spawn, items.at(-1)],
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
    scenery,
    supplyList: [
      { ...place(862, 3361), kind: 'bar', id: 0, zone: -1 },
      { ...place(1162, 1712), kind: 'water', id: 1, zone: -1 },
    ],
  }
  map.collision = (x, z) => {
    if (x < 35 || x > 1693 || z < 58 || z > 3400) return true
    if (Math.abs(z - 2499) < 8 && Math.abs(x - 1120) > 0.52 && Math.abs(x - 1120) < 1.24) return true
    if (Math.abs(z - 1254) < 3 && Math.abs(x - 510) < 26) {
      if (Math.abs(Math.abs(x - 510) - 7) > 1.95) return true
      if (Math.abs(z - 1254) >= 2 && openLane(map.summitTime || 0) !== Number(x > 510)) return true
    }
    return !!blocks
      .get(Math.floor(x / 24) * 200 + Math.floor(z / 24))
      ?.some((o) => (x - o.x) ** 2 + (z - o.z) ** 2 < o.rad ** 2)
  }
  map.line = (a, b) => {
    const n = Math.ceil(dist(a, b))
    for (let i = 1; i < n; i++) {
      const u = i / n,
        x = a.x + (b.x - a.x) * u,
        z = a.z + (b.z - a.z) * u
      if (iceHeight(x, z) > a.baseY * (1 - u) + b.baseY * u + 1.4 || map.collision(x, z)) return false
    }
    return true
  }
  return map
}
export function summitFocus(map, p, s, sight) {
  const q = s.summit,
    n = s.done.length
  if (!q || n === 5 || (n === 3 && q.slide >= 0)) return
  let best = 2.64,
    pick
  for (const o of map.items) {
    if (o.n !== n + 1) continue
    const r = dist(p, o)
    if (r > best || Math.abs(p.baseY - o.baseY) > 1.8 || p.lift > 1) continue
    if (o.n !== 7 && r > 0.64 && sight(p, o) < 0.36) continue
    best = r
    pick = { o, target: 'summit/' + o.id + '/' + q.rev }
  }
  return pick
}
