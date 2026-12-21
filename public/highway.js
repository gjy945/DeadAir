// 行车时坐标原点随车纵向移动，里程独立保存。熄火后留出的最后一段隧道使用步行碰撞。
const title = 'Level 69 · 苦难之路'
export const highway = {
  title,
  levelName: title,
  profile: 5,
  actor: 6,
  highway: true,
  type: 'shift',
  enemy: 'watch',
  speed: 0,
  en: 'THE LONG BEAM',
  subtitle: '十七小时后',
  place: '外环 · 零点十七分',
  intro: '醒来时车钥匙还插着。收音机的调频旋钮拧不动了。',
  mission: 'F 点火。W 加速，松开巡航，S 刹车，A / D 转向。别停在雾里。',
  tip: '浓雾里切近光。听见后窗被敲，别让速度掉下来。出口在侧墙，提前靠边。',
  labels: ['护栏缺口', '白雾', '后窗', '隧道'],
  map: [
    '#########',
    '#...X...#',
    ...Array(32).fill('#.......#'),
    '#...S...#',
    '#.......#',
    '#.......#',
    '#########',
  ].join('\n'),
  layer: {
    number: 69,
    title: '苦难之路',
    label: title,
    author: 'Kaixo',
    translator: 'XD42',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-69',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-14553339/level-69',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-13827285/level-69',
  },
}
export const tunnelLength = 1550
export const limit = 25
export function startRoad(at = 0) {
  return {
    distance: at,
    speed: 0,
    x: 0,
    steer: 0,
    sideSpeed: 0,
    started: false,
    driver: 0,
    high: false,
    damage: 0,
    pressure: 0,
    wet: 0,
    turn: 0,
    tunnel: 0,
    parked: false,
  }
}
export const bound = (v, min, max) => Math.max(min, Math.min(max, v))
export const station = (s) => 715 + ((s.nonce >>> 8) % 173)
export const part = (d) => (d < 6800 ? 0 : d < 14500 ? 1 : d < 22800 ? 2 : 3)
export function fogBank(d) {
  return bound((d - 6800) / 270, 0, 1) * bound((15600 - d) / 450, 0, 1) * (0.62 + 0.38 * Math.sin(d / 172) ** 2)
}
// 两条频率不同的弯道。取当前位置切线为车内视角，方向盘和碰撞共用曲率。
export const bend = (d) => 11 * Math.sin(d / 117) + 4 * Math.sin(d / 66)
export const tangent = (d) => (11 / 117) * Math.cos(d / 117) + (4 / 66) * Math.cos(d / 66)
export function sweep(d, a) {
  return bend(d + a) - bend(d) - a * tangent(d)
}
function roll(seed, i) {
  let n = Math.imul(seed ^ i, 0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return (n ^ (n >>> 16)) >>> 0
}
// 风化护墙向内倒伏。断口在左右两侧或中央。提前可见三枚反光钉。
export function breakAt(s, i) {
  const n = roll(s.nonce, i)
  const at = i * 364 + 175 + (n % 114)
  const lane = (((n >>> 9) % 3) - 1) * 4
  const type = part(at)
  const kind = type === 2 && i % 3 !== 1 ? 'shadow' : type === 1 && i % 3 !== 0 ? 'wash' : 'wall'
  return { at, lane, gap: type === 0 ? 3.6 : 3.25, kind }
}
export const nextBreak = (s) => breakAt(s, Math.floor(s.road.distance / 364))
export function report(s) {
  const r = s.road
  if (r.parked || r.turn || !r.started) return ''
  if (r.distance >= 27700) {
    const e = nextExit(s)
    return e.at < r.distance
      ? ''
      : (e.sign > 0 ? '右' : '左') + '侧 ' + e.number + '，还有 ' + Math.ceil(e.at - r.distance) + ' 米'
  }
  const b = nextBreak(s)
  if (b.at < r.distance || b.at >= 27700) return ''
  const side = b.lane === 0 ? '中间' : b.lane < 0 ? '左边' : '右边'
  return (
    (b.kind === 'wash'
      ? side + '积水，限速五十'
      : b.kind === 'shadow'
        ? side + '有东西，关远光'
        : '缺口在' + side) +
    '，还有 ' +
    Math.ceil(b.at - r.distance) +
    ' 米'
  )
}
export function junction(s, i) {
  const n = roll(s.nonce ^ 3951, i)
  const correct = i % 3 === 1 + (s.nonce & 1)
  return {
    at: 28000 + i * 610,
    sign: n & 1 ? 1 : -1,
    number: station(s) + (correct ? 0 : 1 + (n % 8)),
    correct,
  }
}
export const nextExit = (s) => junction(s, Math.max(0, Math.ceil((s.road.distance - 28008) / 610)))
export const roadClock = (r) => String(Math.floor((17 * r.tunnel) / tunnelLength)).padStart(2, '0') + ':17'
export function roadHint(s) {
  const r = s.road
  if (!r || !r.started) return highway.mission
  if (r.parked) return '发动机熄了。沿灯走到隧道口。'
  if (r.turn) return '隧道里每过一盏灯，表就快一截。继续开。'
  if (r.pressure > 0.4) return '后窗有人。加速甩开它！'
  if (r.distance >= 27400) return '收音机停在 ' + station(s) + '。只进同号岔道，提前靠到最外侧。'
  return [
    '三颗反光钉标着断墙的缺口。',
    'F 切近光，G 除雾。积水路段绕行，或减到 50 公里以下。',
    '雾里有张脸。关远光，绕开它。听见敲窗就加速。',
    '记住仪表上的 AM 频率。留意两边的路牌。',
  ][part(r.distance)]
}
export function roadFocus(s, p) {
  const r = s.road
  if (!r || r.parked) return
  const name = !r.started
    ? '点火'
    : r.driver === p.id
      ? r.high
        ? '切近光'
        : '切远光'
      : r.speed < 0.2
        ? '接手方向盘'
        : '擦净挡风玻璃'
  return { o: { kind: 'drive', id: 6900, label: name }, target: 'drive/' + name }
}
