import { town, lanterns } from './villas.js'
const title = 'Level 9 · 郊区'
export const suburb = {
  title,
  levelName: title,
  profile: 1,
  actor: 1,
  outdoor: true,
  type: 'shift',
  enemy: 'ear',
  speed: 3.19,
  en: 'DEAD END',
  subtitle: '收不到的晚安',
  place: '苗圃路 · 零点',
  intro: '家里早停电了。西边第一户的收音机还响着，里面是我妈叫我回家吃饭。',
  mission: '去左手第一家，听收音机。',
  tip: '路灯一亮，猎犬就能看得很远。蹲着走草地，别踩水。',
  labels: [
    '收听夜间广播',
    '接通西屋电台',
    '接通东屋电台',
    '断开路灯总闸',
    '启动老电视',
    '对准放映机',
    '取出母带',
    '录下静音',
    '转动天线',
    '西塔发报',
    '东塔发报',
  ],
  map: town(),
  layer: {
    number: 9,
    title: '郊区',
    label: title,
    author: 'Stretchsterz',
    translator: 'xuziqi',
    source: 'https://backrooms-wiki-cn.wikidot.com/level-9',
    forum: 'https://backrooms-wiki-cn.wikidot.com/forum/t-17826663/level-9',
    publicForum: 'https://backrooms-wiki.wikidot.com/forum/t-13503793/level-9',
  },
}
export const tunedSide = (nonce) => 2 + (nonce & 1)
export const tower = (nonce) => 10 + ((nonce >>> 4) & 1)
export const relayOrder = (nonce) => [1, tunedSide(nonce), 6, 7, 8, 9, tower(nonce), 4]
export function streetHint(s) {
  return [
    suburb.mission,
    '沿第一条横街向西走。两栋一样的别墅，只接门口亮黄灯的那台。',
    '东街南头的白楼，二楼有台放映机。把光打进镜头。',
    '西街中段白楼，去楼上取母带。别从正门带出去。',
    '母带有杂音。去东街中段白屋，关灯，别让录音机收到脚步声。',
    '去中街北边的红砖楼。上二楼，转动天线找到信号。',
    (tower(s.nonce) === 10 ? '西' : '东') + '街北端，楼上传来敲击声。听见几声，就按几下发报键。',
    '中街最北边，右手白墙那家。拉掉总闸。',
    '灯灭了，从中街尽头的篱笆缺口进草地。',
  ][s.done.length]
}
// 双屋前的灯交替熄灭，但只有一路是钠灯。颜色、照度和猎犬看到的区域共用同一时钟。
export function lampSignal(index, s, t) {
  const twin = index < 2
  const amber = twin ? index + 2 === tunedSide(s.nonce) : index % 3 !== 1
  const phase = (t + index * 3.8) % 16
  const strength = s.open
    ? 0
    : phase < 10
      ? 0.78 + 0.16 * Math.sin(index * 4.18) + 0.05 * Math.sin(t * 14 + index)
      : phase < 10.65
        ? 0.4 + 0.38 * Math.cos(phase * 19)
        : phase < 15
          ? 0
          : phase - 15
  return { strength, amber }
}
export function streetLit(p, s, t, cell) {
  return lanterns.some(
    ([i, j], k) =>
      (p.x - (i + 0.5) * cell) ** 2 + (p.z - (j + 0.5) * cell) ** 2 < 38 && lampSignal(k, s, t).strength > 0.3,
  )
}

// 每条街有自己的巡逻范围。出生点固定，之后只靠视线、声响和寻路靠近玩家。
export const sentries = [
  [80, 180],
  [12, 158],
  [148, 167],
  [12, 93],
  [148, 74],
  [80, 58],
  [12, 27],
  [148, 33],
  [80, 13],
]
