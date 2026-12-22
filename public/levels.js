import { officeStations, officeBelt, filmFixture } from './office.js'
import { sewer, sewerLayout } from './sewer.js'
import { springs, springLayout, ascend, pace } from './springs.js'
import { garden, gardenLayout, ride } from './garden.js'
import { karst,karstLayout,footing,descend } from './karst.js'
import { deep,deepLayout,swim } from './deep.js'
import { island, islandLayout } from './island.js'
import { coast, coastLayout } from './coast.js'
import { court, courtLayout } from './court.js'
import { aerie, aerieLayout } from './aerie.js'
import { summit, summitLayout } from './summit.js'
import { desert, desertLayout } from './desert.js'
import { airport, airportLayout } from './airport.js'
import { city, cityLayout } from './city.js'
import { town, townLayout } from './town.js'
import { harvest, fieldLayout } from './harvest.js'
import { highway } from './highway.js'
import { estateCollision } from './estate-plan.js'
import { villaSpace, upper, floorY } from './villas.js'
import { createShaft, spiral } from './spiral.js'
import { suburb } from './suburb.js'
import { panels } from './freight.js'
import { warehouseBridge } from './strata.js'
import { layeredPath } from './strata-path.js'
import { passage, bodyFits, bodyRadius } from './pursuit-space.js'
import { buildRoute } from './campaign.js'
import { nightshift, floorPlan } from './nightshift.js'
import { furnitureTop, launchSpeed, elevation, ledge, roomHeight } from './landing.js'
import { motorRamp } from './motor-ramp.js'
import { parking } from './garage.js'
import { fixture, limits } from './placement.js'
import { layers } from './layers.js'
import { features, immersion } from './features.js'
import { plan } from './districts.js'
// 地图坐标与联机模拟共用，单位为米。标记所在格可站立，装置靠最近的实墙安装。
export const CELL = 2.6
export const levels = [
  {
    title: '空号大厅',
    en: 'DEAD LINE',
    place: '市话局 · 营业层',
    intro: '1998 年 10 月 17 日，零点十七分。停用八年的市话局呼入了你的分机。你带着摄像机推开了那扇门。',
    mission: '营业厅的红电话响了。有人在找林秋。',
    tip: '铃声能指路。按住 Tab 可查看本区平面图，按 M 切换总图。别让脚步盖住铃声。',
    note: '值班簿 01　／　我把妹妹的声音分成十段。要是只带回九段，电话那头就还会少一个人。',
    labels: ['营业厅'],
    type: 'phone',
    enemy: 'ear',
    speed: 2.25,
    map: `
###################
#.....#....X#.....#
#.....#.....#.....#
#.##.....##....##.#
#...#..#...#......#
#.#.#......#.##.#.#
#H#.....P....#..#.#
#...##....P###..#.#
###............#..#
#..#.P.....#.#...D#
#..#.##P...#.#.##.#
#..#.......1.#....#
#......#........#.#
#..T...#.S.#..T.#H#
###################`,
  },
  {
    title: '串线机房',
    en: 'CROSSTALK',
    place: '地下配线室',
    intro: '号码一接通，所有电话都说了同一句话。把配线架上亮错的指示灯拨回来。',
    mission: '取回两枚熔芯，修复配线盘',
    tip: '两枚熔芯装好后去配线盘。每个开关会翻转自己和相邻的灯。对准猎犬的脸，开关手电照它三次。',
    note: '检修单 02　／　熔断器完好。拔掉总线后，九号机柜仍有人在里面轻轻敲门。',
    labels: ['东线熔芯', '西线熔芯', '配线盘'],
    type: 'switch',
    enemy: 'ear',
    speed: 2.8,
    map: `
#####################
#1....#..3..#......X#
#..R..#.....#..RR...#
#..R....P.P....RR..H#
#..R..###.###.......#
#.....#.....#..####.#
###.#...RRR...#D....#
#...#.#.......#..R..#
#.R...##..###....R..#
#.R.#.....#...#..R..#
#...#.......#.#.....#
#H.#.....S..#...#..2#
#####################`,
  },
  {
    title: '回流水廊',
    en: 'BACKFLOW',
    place: '循环水泵站',
    intro: '管道的回声比脚步早了半秒。压力表下面刻着一行字，先关最高，再关最低，最后关中间。',
    mission: '对照压力表关阀。先关最高，再关最低，最后关中间。',
    tip: '三只压力表曾在同一天破裂。错序会让阀门全部弹开。水深时站直行走。',
    note: '水位表 03　／　水面下有一张倒过来的天花板。灯全亮着，倒影里的我却没有脸。',
    labels: ['2 bar', '8 bar', '5 bar'],
    type: 'valve',
    enemy: 'ear',
    speed: 2.9,
    map: `
#########################
#.3..................1..#
#...#...................#
#...#......X............#
#...#..#####.#####..#####
#...#...................#
#...#...............##..#
#......P.P.P.P.P.P..##..#
####................##..#
#.....O...........O.##..#
#H....O...........O.....#
#.......................#
#...##.P.P.P.P.P.P..#...#
#...................#...#
#.....O...........O.....#
#.###.O...........O.....#
#...................#...#
#......P.P.P.P.P.P..#...#
#2..####............#...#
#...#..........#.###...H#
#...#....#..S..#........#
#........#.....#.D......#
#########################`,
  },
  {
    title: '负二层',
    en: 'NO PARKING',
    place: '职工停车场',
    intro: '车牌都被人卸掉了。三台缴费机还存着末班车的尾号。记下甲、乙、丙三段数字。',
    mission: '读三台缴费机，按甲、乙、丙区拼出进线厅门禁的尾号。',
    tip: '前往地图上标「锁」的门禁。听到引擎声先让开车道。',
    note: '出车单 04　／　车库入口只看得见轮胎的印子。所有的脚印都从封死的电梯往外走。',
    labels: ['乙区', '丙区', '甲区'],
    type: 'code',
    enemy: 'light',
    speed: 3.3,
    map: `
#######################
#..1......#X#....D....#
#..KK..P..#.#..P..KK..#
#.........#.#.........#
#.P..KK.........KK..P.#
#........PP.PP........#
####..#.........#..####
#H....#..KK.KK..#....2#
#..P............#..P..#
#......P..#.#..P......#
#..KK.......#.....KK..#
#..............#......#
#.P.......P.P..#....P.#
#3..KK.#.........KK..H#
#..........S..........#
#######################`,
  },
  {
    title: '夜班病区',
    en: 'QUIET HOURS',
    place: '职工医院 · 留观区',
    intro: '护士站的交班条还没干。今晚只给质数床号停铃。密集的脚步声从门后传来。',
    mission: '护士站的交班条写着，只给床号为质数的空床停铃。',
    tip: '别让肢团靠近两米半以内，按 F 关防火门。',
    note: '交接班 05　／　雾化室的床上躺着另一台摄像机。回放里，我看见自己刚刚进门。',
    labels: ['09 床', '11 床', '15 床', '17 床', '21 床'],
    type: 'nurse',
    enemy: 'watch',
    speed: 3.4,
    map: `
#####################
#..1.#....X....#..4.#
#.B..#.B.....B.#..B.#
#....#...###...#....#
###....#..D..#....###
#..#...###.###...#..#
#2...B....P....B...5#
#..#...#.....#...#..#
####...#.BBB.#...####
#..#.........#...#..#
#H...B.#.###...B...3#
#..#...#.........#..#
####.....#.......####
#......B.....B.....H#
#.........S.........#
#####################`,
  },
  {
    title: '倒放档案',
    en: 'REVERSE SIDE',
    place: '话务录音库',
    intro: '旧磁带都绕反了。拼好两盘录音，把听到的四个数字倒过来送回录音机。',
    mission: '按 A、B 接好两段录音，再倒放整串编号。',
    tip: '转角处要留心漏电的线缆。',
    note: '录音稿 06　／　我以为她一直在喊“回来”。原来她在说“别回头”。',
    labels: ['磁带 A', '磁带 B', '录音机'],
    type: 'reverse',
    enemy: 'watch',
    speed: 3.5,
    map: `
#######################
#D.....#.....3.#.....X#
#.RRRR.#.RR.RR.#.RRR..#
#......#.......#.....H#
#..###...#####...###..#
#....#..R.....R..#...2#
#.RR.#..R..P..R..#.RR.#
#....#..R.....R..#....#
#..###...##..#...###..#
#......#..............#
#.RRRR.#.RR.RR.#.RRRR.#
#..............#......#
####.#......#....#.####
#1...#RR....#..RR#...H#
#.........#S#.........#
#######################`,
  },
  {
    title: '余热隧道',
    en: 'THERMAL TRIP',
    place: '南向电缆沟',
    intro: '应急电瓶只能维持九十秒。接通任意一台继电器就会开始倒数。先看好路线。',
    mission: '先看好三台继电器的位置。接通第一台就会开始倒数。',
    tip: '倒数结束前接通三台。避开蒸汽。看到笑魇，熄灯、对视、慢退。',
    note: '抢修令 07　／　线路尽头没有接地。我顺着铜线摸过去，另一头缠在自己的脚踝上。',
    labels: ['一号继电器', '二号继电器', '三号继电器'],
    type: 'timer',
    enemy: 'rush',
    speed: 3.45,
    map: `
#########################
#...1...#.......#......X#
#.####..#.#####.#.####..#
#....#....#...#...#.....#
####.######.#.#####.###.#
#D...#..H...#..2....#...#
#..###.####.#####.###.#.#
#......#....#...#...#.#.#
#.######.####.#.###.#.#.#
#....#...#....#.....#.#.#
####.#.###.####.#####.#.#
#..#.#.....#......#...#.#
#....#...#.#.####.#.###.#
#H#..........#..#......3#
#......#######..#######.#
#S......................#
#########################`,
  },
  {
    title: '长住客',
    en: 'VACANCY',
    place: '邮电招待所',
    intro: '柜台摆着一张对表通知。三只钟从左到右，每一只都比前一只快两小时。第一只钟停在凌晨三点。',
    mission: '从最小房号开始对表。第一只钟指向凌晨三点，隔壁快两小时。',
    tip: '按 F 拨快一小时，十二点后回到一点。蛾群会追光。',
    note: '登记卡 08　／　房客姓名是我，签字日期是明天。空白的退房时间一栏开始自己渗出墨水。',
    labels: ['302 室', '303 室', '301 室'],
    type: 'clock',
    enemy: 'light',
    speed: 3.6,
    map: `
#######################
#..3..#....#X....#...2#
#.B...#..B.#...B.#..B.#
#...T.#....#..T..#....#
##..####..##.###.##..##
#.....................#
#..########.########..#
#..#D.....#.#..T...#..#
#..#.TT...#......B.#..#
#..#....H.#.#.1....#..#
#..##.#####.####..##..#
#.....................#
##..###....##..#.....##
#..B.....T...T..#..B..#
#....H#....S....#.....#
#######################`,
  },
  {
    title: '整点试音',
    en: 'INTERVAL SIGNAL',
    place: '广播礼堂',
    intro: '台下有几张你熟悉的面孔。去舞台播放五声报时，在放映室的键盘重复这段旋律。',
    mission: '在舞台听取五声报时，到放映室复奏',
    tip: '报时会同步显示唱名。按 Tab 重看。散场后，回到台上寻找活板门。',
    note: '节目单 09　／　第一排第四个座位一直为她留着。散场时，那把椅子还是温的。',
    labels: ['舞台', '放映室'],
    type: 'melody',
    enemy: 'watch',
    speed: 3.65,
    map: `
#######################
#.....................#
#....#############....#
#...D#.....1.....#....#
#..P.#...........#.PT.#
#....#..VVVVVVV..#....#
#.T..#.AAAA.AAAA.#....#
#....#.AAAA.AAAA.#...H#
#..P.#.AAAA.AAAA.#.P..#
#.....................#
#....#.AAAA.AAAA.#....#
#....#.AAAA.AAAA.#....#
#..P.#.AAAA.AAAA.#.P..#
#.....................#
#....#.AAAA.AAAA.#....#
#.T..#.AAAA.AAAA.#....#
#....#.AAAA.AAAA.#.P..#
#.....................#
#..P.#.AAAA.AAAA.#..T.#
#....#.AAAA.AAAA.#....#
#H.P.#.AAAA.AAAA.#.P..#
#.....................#
#....#.....S....H#..P.#
#....#############....#
#..P...............P..#
#.......2.........X...#
#######################`,
  },
  {
    title: '最后的总机',
    en: 'LAST CONNECTION',
    place: '零号交换局',
    intro: '楼层指示器又跳回了零。先接过去，再接现在，最后接未来。接好以后别停，带上所有人离开。',
    mission: '按 T 用回声探路，从最早的年份开始接线。',
    tip: '请用回声测距辨别近处墙角，撤离时循海浪前进。',
    note: '录音终卷 10　／　哥哥，门外响的不是电话。那是你的闹钟。你已经睡了八年。',
    labels: ['1998', '2006', '1990'],
    type: 'final',
    enemy: 'rush',
    speed: 3.65,
    map: `
#######################
#....D....#X#.........#
#.######..#.#..######.#
#.#....#.......#....#.#
#...PP.###...###.PP...#
#.#.P....##.##....P.#.#
#......#.......#.....H#
###.#.#..##.##..#.#.###
#...#.#...#1#...#.#...#
#.###.###.....###.###.#
#.....#..##.##..#.....#
#.###...P.....P...###.#
#...##..###..##.###...#
#2....#...#.....#....3#
###.#.........#...#.###
#...#..###.....#..#...#
#..........S..........#
#######################`,
  },
]
for (const [i, l] of levels.entries()) {
  l.layer = layers[i]
  l.subtitle = l.title
  l.title = l.levelName = layers[i].label
}
export const keyOf = (x, z) => z * 1024 + x
export const solid = (s) => !s || '#PRTOKBAV'.includes(s)
export const dirs = [
  [0, -1],
  [1, 0],
  [-1, 0],
  [0, 1],
]
export const tile = (n) => Math.floor(n / CELL)
export const center = (n) => (n + 0.5) * CELL
export const len = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const point = (i, j) => ({ x: center(i), z: center(j) })
export const episodes = [...levels, ...nightshift, suburb, spiral, highway, harvest, town, city, airport, desert, summit, aerie, court, coast, island, deep, karst, garden, springs, sewer]
export const campaign = buildRoute(episodes)
export function layout(episode) {
  if (episodes[episode]?.sewer || episodes[episode]?.springs || episodes[episode]?.garden || episodes[episode]?.karst || episodes[episode]?.deep || episodes[episode]?.island || episodes[episode]?.coast || episodes[episode]?.court || episodes[episode]?.aerie || episodes[episode]?.summit || episodes[episode]?.desert || episodes[episode]?.airport || episodes[episode]?.town || episodes[episode]?.city) {
    const map = episodes[episode].sewer ? sewerLayout(CELL) : episodes[episode].springs ? springLayout(CELL) : episodes[episode].garden ? gardenLayout(CELL) : episodes[episode].karst ? karstLayout(CELL) : episodes[episode].deep ? deepLayout(CELL) : episodes[episode].island ? islandLayout(CELL) : episodes[episode].coast ? coastLayout(CELL) : episodes[episode].court ? courtLayout(CELL) : episodes[episode].aerie ? aerieLayout(CELL) : episodes[episode].summit ? summitLayout(CELL) : episodes[episode].desert ? desertLayout(CELL) : episodes[episode].airport ? airportLayout(CELL) : episodes[episode].city ? cityLayout(CELL) : townLayout(CELL)
    map.features = features(map, CELL)
    return map
  }
  if (episodes[episode]?.farmland) {
    const farm = fieldLayout(CELL)
    farm.features = features(farm, CELL)
    return farm
  }
  const l = episodes[episode],
    idx = l.profile ?? episode,
    design = l.type === 'shift' ? floorPlan(l) : plan(idx, l.map.trim().split('\n')),
    { grid, zones, gates, core, span, markers } = design,
    h = grid.length,
    w = grid[0].length
  const at = (x, z) => grid[z]?.[x]
  const gateByCell = new Int8Array(w * h).fill(-1),
    blocked = new Uint8Array(w * h)
  let stage = zones.length
  for (const g of gates) {
    gateByCell[g.j * w + g.i] = g.no
    Object.assign(g, point(g.i, g.j))
    g.entry = point(g.i + 2 * g.dx, g.j + 2 * g.dz)
  }
  const setStage = (n) => {
    stage = n
  }
  const wall = (x, z) =>
    x < 0 || z < 0 || x >= w || z >= h || !!blocked[z * w + x] || gateByCell[z * w + x] > stage
  const bySlot = []
  for (const z of zones) {
    bySlot[z.slot] = z
    z.paths = []
  }
  const district = (i, j) => {
    if (i < core.w - 1 || j < 0) return null
    const gate = gateByCell[j * w + i]
    if (gate >= 0) return zones[gate]
    return bySlot[Math.floor(j / span) * 4 + Math.floor((i - core.w + 1) / span)] || null
  }
  const itemAt = new Map()
  const nearby = (x, z) => {
    const i = tile(x),
      j = tile(z),
      res = []
    for (let u = i - 1; u <= i + 1; u++)
      for (let v = j - 1; v <= j + 1; v++) {
        const o = itemAt.get(v * w + u)
        if (o) res.push(o)
      }
    if (garage?.ramp.contains(x, z)) res.push(...garage.ramp.stations)
    return res
  }
  // 寻路使用整格，碰撞则贴合柱子、桌子和车体边缘。
  const furnishing = new Array(w * h)
  let garage = null
  const tops = new Map()
  const support = (x, z) => {
    const i = tile(x),
      j = tile(z)
    const top = tops.get(j * w + i)
    return top ? top(x - center(i), z - center(j)) : 0
  }
  let estate
  const collision = (x, z, feet = 0) => {
    if (
      l.highway &&
      (Math.abs(x - spawn.x) > 3.74 ||
        (Math.abs(z - spawn.z) < 2.48 && Math.abs(x - spawn.x) < 1.29) ||
        (z < 3 && Math.abs(x - spawn.x) > 2.3))
    )
      return true
    if (garage?.ramp.contains(x, z)) return garage.ramp.hits(x, z, feet)
    if (estate?.(x, z, feet)) return true
    const i = tile(x),
      j = tile(z),
      s = at(i, j)
    if (gateByCell[j * w + i] > stage) return true
    if (garage) {
      const bay = garage.occupied[j * w + i]
      if (bay) {
        const car = garage.spots[bay - 1]
        return Math.abs(car.x - x) < 2.404 && Math.abs(car.z - z) < 1.017
      }
    }
    if (l.outdoor && feet >= floorY - 0.18 && s !== '#') return false
    if (!solid(s)) return false
    const dx = Math.abs(x - center(i)),
      dz = Math.abs(z - center(j))
    const item = furnishing[j * w + i]
    if (feet > 0 && tops.has(j * w + i)) return support(x, z) > feet + 1e-5
    if (item) return limits(item, dx, dz)
    if (s === 'P' && l.outdoor) return Math.hypot(dx, dz) < 0.19
    if (s === 'P') return Math.max(dx, dz) < (idx === 3 ? 0.525 : 0.635)
    if (s === 'T') return dx < 1.12 && dz < 0.63
    if (s === 'O') return idx === 2 && i < core.w - 1 ? dx < 1.23 && dz < 1.24 : Math.hypot(dx, dz) < 1.16
    if (s === 'K') return dz < 1.05
    if (s === 'R') return dx < 1.21 && dz < 0.83
    if (s === 'A') {
      const inHall = idx === 8 && i < core.w - 1
      const duo = inHall && (j - 6) % 4 < 2
      return dx < 1.28 && dz < (duo ? 1.085 : 0.49)
    }
    if (s === 'B') return dx < 0.62 && dz < 1.12
    return true
  }
  // 落脚函数用 Infinity 标志靠背与桌上杂物不可踩踏，视线只被这些物件的实际高度遮住。
  const occludes = (x, z, y) => {
    if (garage?.ramp.contains(x, z)) return garage.ramp.hits(x, z, y, true)
    if (estate) {
      if (estate(x, z, y, 0.01)) return true
      const marker = at(tile(x), tile(z))
      if (marker === '#') return true
      if (!solid(marker) || (y > floorY && marker !== 'P')) return false
    }
    if (!collision(x, z)) return false
    const cell = tile(z) * w + tile(x)
    if (!tops.has(cell)) return true
    const top = support(x, z)
    if (Number.isFinite(top)) return top >= y
    if (idx === 8 && at(tile(x), tile(z)) === 'A' && stage < 3) return y <= 1.43
    const kind = furnishing[cell]
    const height =
      kind === 'chairs' || kind === 'sofa' || kind === 'wheel' ? 1.04 : kind === 'projection' ? 1.46 : 1.28
    return y <= height
  }
  const items = [],
    paths = [],
    obstacles = []
  let spawn, exit, hub
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const s = at(i, j),
        p = { i, j, ...point(i, j) }
      if (solid(s)) {
        blocked[j * w + i] = 1
        if (s !== '#') {
          furnishing[j * w + i] = l.outdoor
            ? { T: 'sofa', R: 'library', O: 'clock' }[s]
            : fixture(episode === 11 ? 11 : idx, s, i, j)
          const top = furnitureTop(furnishing[j * w + i], s, at, i, j, idx, core, () => stage)
          if (top) tops.set(j * w + i, top)
          obstacles.push({ ...p, s })
        }
        continue
      }
      paths.push(p)
      const zone = district(i, j)
      if (zone) zone.paths.push(p)
      if (s === 'S') spawn = p
      if (episode === 11 && s === '%') {
        const dock = officeStations.find((a) => a.i === i && a.j === j)
        const o = { ...p, ...dock, id: items.length, n: 0, kind: 'film', rot: 0, z: p.z - 1.18 }
        itemAt.set(j * w + i, o)
        items.push(o)
        continue
      }
      if (episode === 10 && s === '@') {
        const panel = panels.find((a) => a.i === i && a.j === j)
        const o = {
          ...p, ...panel, id: items.length, n: 0,
          s: 'freight' + panel.station + '-' + panel.button, kind: 'freight',
          rot: panel.side === -1 ? 0 : Math.PI, z: p.z + panel.side * 1.18,
        }
        itemAt.set(j * w + i, o)
        items.push(o)
        continue
      }
      if (!(l.outdoor ? '123456789abX' : '12345DXHGJ').includes(s)) continue
      const n = l.outdoor ? parseInt(s, 16) || 0 : Number(s) || 0
      const dir = dirs.find(([a, b]) => at(i + a, j + b) === '#')
      const [a, b] = dir || [0, -1],
        id = items.length
      const kind =
        s === 'G'
          ? 'hub'
          : s === 'J'
            ? 'field'
            : s === 'D'
              ? 'tape'
              : s === 'X'
                ? 'exit'
                : s === 'H'
                  ? 'hide'
                  : l.type
      const label =
        {
          D: '遗失录音',
          G: '值班电梯',
          X: l.outdoor
            ? '穿过篱笆'
            : l.type === 'shift'
              ? '北门'
              : idx === 8
                ? '返回舞台'
                : idx === 0
                  ? '切出点'
                  : '安全出口',
          H: '铁柜',
        }[s] || l.labels[n - 1]
      const obj = {
        ...p,
        id,
        kind,
        label,
        s,
        n,
        ...(l.outdoor && upper(n) ? { baseY: floorY } : {}),
        free: !dir,
        rot: Math.atan2(-a, -b),
        x: p.x + a * (dir ? 1.18 : 0.85),
        z: p.z + b * (dir ? 1.18 : 0.85),
      }
      if (s === 'J') {
        Object.assign(obj, design.field.get(j * w + i))
        zones[obj.sector].sites[obj.site] = obj
      }
      itemAt.set(j * w + i, obj)
      items.push(obj)
      if (s === 'G') hub = obj
      if (s === 'X') exit = obj
    }
  let space = l.outdoor ? villaSpace(center) : null
  if (l.outdoor) {
    estate = estateCollision({ w, h, obstacles, items, at }, center, CELL)
    const fits = space.fits
    space.fits = (x, z, y, r, height = 1.81) => !estate(x, z, y, height, r) && fits(x, z, y, r, height)
  }
  if (episode === 10) {
    space = warehouseBridge(center, roomHeight[idx])
    const deck = space.slabs[1]
    const isolator = {
      i: 12,
      j: 13,
      x: center(12),
      z: deck.z0 - 0.18,
      baseY: deck.y0,
      kind: 'isolator',
      s: 'I',
      rot: 0,
      n: 0,
      id: items.length,
      label: '拉下检修闸',
    }
    items.push(isolator)
    itemAt.set(isolator.j * w + isolator.i, isolator)
  }
  let hatch = null
  if (idx === 8) {
    hatch = {
      i: 12,
      j: 4,
      x: center(11) + 2.86,
      z: center(4),
      rot: -Math.PI / 2,
      kind: 'hatch',
      s: 'U',
      label: '舞台活板门',
      n: 0,
      id: items.length,
      free: false,
    }
    items.push(hatch)
    itemAt.set(hatch.j * w + hatch.i, hatch)
  }
  const stride = 8,
    chunks = new Map()
  for (const [group, array] of Object.entries({ paths, obstacles, items, markers, gates })) {
    for (const p of array) {
      const x = Math.floor(p.i / stride),
        y = Math.floor(p.j / stride),
        key = keyOf(x, y)
      if (!chunks.has(key))
        chunks.set(key, { key, x, y, paths: [], obstacles: [], items: [], markers: [], gates: [], lamps: [] })
      chunks.get(key)[group].push(p)
    }
  }
  const map = {
    idx,
    episode,
    rooms: design.rooms,
    roomAt: design.roomAt,
    l,
    grid,
    h,
    w,
    at,
    wall,
    collision,
    occludes,
    support,
    items,
    paths,
    spawn,
    exit,
    hatch,
    obstacles,
    core,
    span,
    zones,
    gates,
    markers,
    district,
    hub,
    nearby,
    chunks,
    stride,
    blocked,
    gateByCell,
    setStage,
    getStage: () => stage,
  }
  if (episode === 11) {
    map.convey = officeBelt
    map.filmDock = (x,z) => itemAt.get(tile(z)*w+tile(x))
  }
  if (l.highway) {
    map.exit.label = '走出隧道'
    map.supplyList = []
  }
  if (l.spiral) createShaft(map, CELL)
  if (space) map.space = space
  if (idx === 3) {
    map.garage = garage = parking(map, CELL)
    map.ramp = garage.ramp = motorRamp(map)
    map.space = map.ramp.space
  }
  map.features = features(map, CELL)
  for (const chunk of chunks.values()) chunk.features = []
  for (const f of map.features.list)
    chunks.get(keyOf(Math.floor(f.i / stride), Math.floor(f.j / stride))).features.push(f)
  return map
}
export function clear(map, a, b) {
  if (map.features?.intersectsDoor(a, b) || map.space?.blocks(a, b)) return false
  const count = Math.ceil(len(a, b) / 0.3)
  for (let i = 1; i < count; i++) {
    const x = a.x + ((b.x - a.x) * i) / count,
      z = a.z + ((b.z - a.z) * i) / count
    if (map.l?.outdoor || map.ramp?.contains(x, z)) {
      const y = 1.1 + elevation(a) * (1 - i / count) + (elevation(b) * i) / count
      if (map.occludes(x, z, y)) return false
    } else if (map.collision(x, z, Math.max(a.baseY || 0, b.baseY || 0))) return false
  }
  return true
}
export function walkable(map, x, z, r = 0.24, crawl = true, feet = 0) {
  if (map.space && !map.space.fits(x, z, feet, r, crawl ? 1.17 : 1.81)) return false
  const door = map.features?.cellAt?.(x, z)
  if (door?.kind === 'ward') {
    const u = Math.abs((door.x - x) * door.dz - (door.z - z) * door.dx)
    const v = Math.abs((door.x - x) * door.dx + (door.z - z) * door.dz)
    if (v < r + 0.13 && (map.features.closed[door.j * map.w + door.i] || (door.room && u + r > 0.68)))
      return false
  }
  for (const dx of [-r, r])
    for (const dz of [-r, r])
      if (map.collision(x + dx, z + dz, feet) || map.features?.hits(x + dx, z + dz, crawl)) return false
  if (map.episode === 11 && filmFixture(map.filmDock(x,z),x,z,r)) return false
  for (const o of map.nearby(x, z))
    if (
      o.kind !== 'hatch' &&
      !(map.l.farmland && o.n === 10 && map.fieldState?.shed) &&
      Math.abs(feet - (o.baseY || 0)) < 1.5 &&
      Math.abs(x - o.x) < 0.8 &&
      Math.abs(z - o.z) < 0.8
    ) {
      const [a, b] = Math.abs(Math.sin(o.rot)) > 0.5 ? [z - o.z, x - o.x] : [x - o.x, z - o.z]
      if (
        Math.abs(a) < (o.kind === 'exit' || o.kind === 'hub' ? 0.65 : 0.35) + r &&
        Math.abs(b) < (o.kind === 'hide' ? 0.44 : 0.13) + r
      )
        return false
    }
  return true
}
// 离地约 0.47 秒，最高点约 0.53 米。客户端和服务器共用起跳约束和弹道。
const gravity = 19.2
export function jump(map, p, k) {
  if (p.ascent || p.basket || p.rappel || map.l?.deep || p.seated || p.transit || p.pinned) return false
  if (
    p.hidden != null ||
    p.down ||
    p.out ||
    p.low ||
    k.low ||
    p.lift ||
    p.vy ||
    !walkable(map, p.x, p.z, 0.24, false, p.baseY)
  )
    return false
  p.vy = launchSpeed(map, p, k)
  if (!map.space) {
    p.lift = p.baseY || 0
    p.baseY = 0
  }
  p.launch = p.gait === 3 || !!(k.run && !p.tired && (k.side || k.fwd))
  p.jumps = (p.jumps || 0) + 1
  return true
}
// 行走、滑墙、体力都使用同一套规则，浏览器据此预测本地移动。
export function move(map, p, k, dt) {
  if (p.seated || p.transit || p.pinned) return
  if (p.hidden != null || p.down > 0 || p.out) return
  if (dt > 1 / 30 + 0.000001) {
    const steps = Math.ceil(dt * 30)
    for (let i = 0; i < steps; i++) move(map, p, k, dt / steps)
    return
  }
  if (map.l?.springs && p.ascent) return ascend(p,dt)
  if (map.l?.garden && p.basket) return ride(p,k,dt)
  if (map.l?.karst && p.rappel) return descend(p, dt)
  if (map.l?.deep && (p.baseY<=0 || p.descent>0)) return swim(map,p,k,dt)
  const d = Math.hypot(k.side, k.fwd) || 1
  const crawl =
    (k.low && !p.lift) ||
    (!!map.space &&
      !p.lift &&
      !p.vy &&
      map.space.headroom(p.x, p.z, elevation(p), 0.24) < elevation(p) + 1.81) ||
    (map.idx === 1 &&
      map.features
        .touched(p.x, p.z)
        .some(
          (a) =>
            a.kind === 'pipes' &&
            Math.abs((a.x - p.x) * a.dx + (a.z - p.z) * a.dz) < 0.72 &&
            Math.abs((a.x - p.x) * a.dz - (a.z - p.z) * a.dx) < 1.38,
        ))
  const airborne = p.lift > 0 || !!p.vy
  p.lean = (p.lean || 0) + ((k.lean || 0) - (p.lean || 0)) * (1 - Math.exp(-dt * 13))
  p.boost = Math.max(0, (p.boost || 0) - dt)
  if (airborne && map.space) map.space.fly(p, dt, gravity)
  else if (airborne) {
    const cap = (roomHeight[map.idx] || 3) - 1.84
    const top = ledge(map, p.x, p.z)
    p.lift = Math.min(cap, (p.lift || 0) + (p.vy || 0) * dt - gravity * 0.5 * dt * dt)
    p.vy = p.lift >= cap ? 0 : (p.vy || 0) - gravity * dt
    if (p.vy <= 0 && p.lift <= top) {
      p.baseY = top
      p.vy = p.lift = 0
      p.landings = (p.landings || 0) + 1
    }
  }
  const free = p.chased || p.boost > 0
  const running =
    !(p.arrest > 0) && (k.run || (airborne && p.launch)) &&
    !crawl &&
    (free || (!(p.strain > 0.81) && !p.tired)) &&
    (k.side || k.fwd)
  p.stamina = free ? 1 : Math.max(0, Math.min(1, p.stamina + dt * (airborne ? 0.23 : running ? -0.087 : 0.15)))
  if (p.stamina === 0) p.tired = true
  if (p.stamina > 0.32) p.tired = false
  const speed = (map.l?.karst ? footing(p) : map.l?.garden ? .84 : map.l?.springs ? pace(p) : 1) * (crawl ? 1.17 : running ? 4.95 : 2.12) * (map.idx === 2 ? 1 - immersion(map, p) * 0.39 : 1)
  p.gait = k.side || k.fwd ? (crawl ? 1 : running ? 3 : 2) : 0
  p.low = crawl
  const belt = map.convey?.(p, dt)
  const dx = (belt?.[0] || 0) + ((k.side * Math.cos(p.yaw) - k.fwd * Math.sin(p.yaw)) * speed * dt) / d
  const dz = (belt?.[1] || 0) + ((-k.fwd * Math.cos(p.yaw) - k.side * Math.sin(p.yaw)) * speed * dt) / d
  const feet = elevation(p)
  if (walkable(map, p.x + dx, p.z, 0.24, crawl && !airborne, feet)) p.x += dx
  if (walkable(map, p.x, p.z + dz, 0.24, crawl && !airborne, feet)) p.z += dz
  if (map.space) map.space.settle(p)
  else if (p.baseY && ledge(map, p.x, p.z) < p.baseY - 0.001) {
    p.lift = p.baseY
    p.baseY = 0
    p.vy = 0
    p.launch = false
  }
}
export const sight = (p, o) =>
  (-(o.x - p.x) * Math.sin(p.yaw) - (o.z - p.z) * Math.cos(p.yaw)) / Math.max(0.01, len(p, o))
export function near(map, p) {
  if (p.hidden != null) return map.items[p.hidden]
  return map
    .nearby(p.x, p.z)
    .filter((o) => !(map.l.farmland && o.n === 10 && map.fieldState?.shed))
    .filter((o) => !map.space || Math.abs((o.baseY || 0) - elevation(p)) < 1.2)
    .filter((o) =>
      o.kind === 'hatch'
        ? len(o, p) < 1.86 && (sight(p, o) > 0.32 || len(o, p) < 0.68 || p.pitch < -0.52) && clear(map, p, o)
        : len(o, p) < 2.2 && sight(p, o) > 0.38 && clear(map, p, o),
    )
    .sort((a, b) => sight(p, b) - sight(p, a))[0]
}
// 用连续索引、访问戳和复用队列做宽度优先寻路。每次只遍历沿途的可走区域。
export function flood(map, from, to = null, actor = false, maxSteps = Infinity) {
  const { w, h, blocked, gateByCell } = map
  const buffers = (map.search ??= {
    queue: new Int32Array(w * h),
    prev: new Int32Array(w * h),
    seen: new Uint32Array(w * h),
    epoch: 0,
  })
  const { queue, prev, seen } = buffers,
    epoch = ++buffers.epoch,
    stage = map.getStage()
  const start = tile(from.z) * w + tile(from.x),
    end = to ? tile(to.z) * w + tile(to.x) : -1
  let count = 1,
    edge = 1,
    depth = 0
  queue[0] = start
  seen[start] = epoch
  prev[start] = -1
  for (let k = 0; k < count; k++) {
    if (k === edge) {
      edge = count
      depth++
    }
    const c = queue[k]
    if (depth >= maxSteps) break
    if (c === end) break
    for (let d = 0; d < 4; d++) {
      const n = c + (d === 0 ? -w : d === 1 ? 1 : d === 2 ? -1 : w)
      if (seen[n] === epoch || blocked[n] || gateByCell[n] > stage || (actor && map.features.closed[n]))
        continue
      queue[count++] = n
      prev[n] = c
      seen[n] = epoch
    }
  }
  return { prev, seen, epoch, end, start, count }
}
// 柱边、轮椅后方等位置可以站人，却不一定能踩到该格的中心。
// 从实际位置试走至相邻路点，避免绕车、回头或重算追踪时把下一个路点放在柱子里。
export function navigationPoint(map, pos, actor = false) {
  const i = tile(pos.x),
    j = tile(pos.z)
  if (!map.wall(i, j) && !(actor && map.features.closed[j * map.w + i])) return point(i, j)
  if (map.at(i, j) === '#' || map.collision(pos.x, pos.z)) return null
  let best = null,
    minimum = Infinity
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      const x = i + dx,
        z = j + dz
      if (map.wall(x, z) || (actor && map.features.closed[z * map.w + x])) continue
      const q = point(x, z),
        d = len(pos, q)
      if (d >= minimum) continue
      const count = Math.ceil(d / 0.136)
      let valid = true
      for (let k = 1; k <= count; k++) {
        const a = k / count
        if (!walkable(map, pos.x + (q.x - pos.x) * a, pos.z + (q.z - pos.z) * a, actor ? 0.13 : 0.24)) {
          valid = false
          break
        }
      }
      if (valid) {
        minimum = d
        best = q
      }
    }
  return best
}
export function path(map, from, to, actor = false) {
  const ramp = map.ramp
  // Only the original inspection bridge has overlapping floors. A warehouse
  // aisle is a regular grid, so don't build half-tile navigation nodes there.
  if (map.episode === 10 && !from.baseY && !to.baseY && (from.x > 67 || to.x > 67)) {
    const trail = flatPath(map, from, to, actor)
    if (trail && trail.every((p) => p.j !== 13 || p.i < 7 || p.i > 17)) return trail
  }
  if (map.space) {
    const climb = (a, b) => layeredPath(map, a, b, actor ? bodyRadius[map.idx] : 0.24, passage, bodyFits)
    if (!ramp) return climb(from, to)
    const a = ramp.contains(from.x, from.z),
      b = ramp.contains(to.x, to.z)
    if (a && b) return climb(from, to)
    if (a || b) {
      const first = a ? climb(from, ramp.mouth) : flatPath(map, from, ramp.mouth, actor)
      const end = b ? climb(ramp.mouth, to) : flatPath(map, ramp.mouth, to, actor)
      return first && end ? first.concat(end) : null
    }
  }
  return flatPath(map, from, to, actor)
}
function flatPath(map, from, to, actor) {
  const startAt = map.wall(tile(from.x), tile(from.z)) ? navigationPoint(map, from, actor) : from
  const endAt = map.wall(tile(to.x), tile(to.z)) ? navigationPoint(map, to, actor) : to
  if (!startAt || !endAt) return null
  const { prev, seen, epoch, end, start } = flood(map, startAt, endAt, actor)
  if (seen[end] !== epoch) return null
  const result = []
  for (let a = end; a !== start; a = prev[a]) result.push(point(a % map.w, Math.floor(a / map.w)))
  if (startAt !== from) result.push(startAt)
  return result.reverse()
}
