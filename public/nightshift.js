import { freightPlan, freightReady, finishLine } from './freight.js'
import { sewerHint } from './sewer.js'
import { springHint } from './springs.js'
import { gardenHint } from './garden.js'
import { karstHint } from './karst.js'
import { deepHint } from './deep.js'
import { islandHint } from './island.js'
import { coastHint } from './coast.js'
import { courtHint } from './court.js'
import { aerieHint } from './aerie.js'
import { summitHint } from './summit.js'
import { desertHint } from './desert.js'
import { airportHint } from './airport.js'
import { cityHint } from './city.js'
import { townHint } from './town.js'
import { fieldHint } from './harvest.js'
import { roadHint } from './highway.js'
import { tideHint } from './spiral.js'
import { streetHint } from './suburb.js'
// 夜班库和办公室沿用原存档编号，可随主线进入，也可在独立录像里试玩。
const warehouse = freightPlan([
  '###########################',
  '#.....#......X......#.....#',
  '#.P...#..P.......P..#..P..#',
  '#.....#....#####....#.....#',
  '#1.##...#.......#.....##.2#',
  '#..##...#..P.P..#..#..##..#',
  '#.......#.......#..#......#',
  '###..#######.####..####.###',
  '#....#..............#.....#',
  '#.P..#.P..P.....P...#..P..#',
  '#....#......#.......#.....#',
  '#4.....##..###..##.......5#',
  '#....#.##...#...##..#.....#',
  '#.P..#..............#..P..#',
  '#...H####..###..#####H....#',
  '##..##.....#3#......##..###',
  '#......P........P.........#',
  '#.P.##....##...##..##..P..#',
  '#...##....#.....#..##.....#',
  '#.........#..S..#.........#',
  '###########################',
])
const office = [
  '###########################',
  '#...1....#.......#....2...#',
  '#..T..T..#...P...#..T..T..#',
  '#........#.......#........#',
  '###..##.....###.....##..###',
  '#.....#..#...X...#..#.....#',
  '#..T..#..####.####..#..T..#',
  '#.....#.............#.....#',
  '##..####..T.....T..####..##',
  '#....H.#.....P.....#.H....#',
  '#..T...#####...#####...T..#',
  '#3...........P...........4#',
  '#......#...........#......#',
  '###.####..#######..####.###',
  '#...#.......#5#.......#...#',
  '#.T.#.T..T.......T..T.#.T.#',
  '#...#.......P.P.......#...#',
  '#.......###.....###.......#',
  '###..##...#.....#...##..###',
  '#.........#..S..#.........#',
  '###########################',
]
function tape(number, name, profile, rows, data) {
  const title = 'Level ' + number + ' · ' + name
  return {
    ...data,
    profile,
    title,
    levelName: title,
    layer: {
      number,
      title: name,
      label: title,
      author: number === 1 ? 'Praetor3005、DivineAtlas' : 'u/M654z',
      translator: number === 1 ? 'ShorterIsBetter9 等' : '中文页未另署名',
      publicForum:
        'https://backrooms-wiki.wikidot.com/forum/t-' +
        (number === 1 ? 17099798 : 13863096) +
        '/level-' +
        number,
      forum:
        'https://backrooms-wiki-cn.wikidot.com/forum/t-' +
        (number === 1 ? 17106082 : 14464181) +
        '/level-' +
        number,
      source: 'https://backrooms-wiki-cn.wikidot.com/level-' + number,
    },
    map: rows.join('\n'),
    enemy: 'ear',
    type: 'shift',
  }
}
export const nightshift = [
  tape(1, '宜居地带', 1, warehouse, {
    en: 'BROWNOUT',
    subtitle: '停电前的最后一车',
    place: '物流站 · 夜班库',
    intro: '每次跳闸，货箱都会换位置。昨晚的交接单上，签收人写的是我的名字。',
    mission: '找到两枚蓄电芯，给东西两侧的应急灯送电。',
    tip: '有封条的箱子才有货。停电时靠近已点亮的应急灯，能拖慢追兵。两灯全亮后，去东边跟着黄灯送车。',
    labels: ['西北货位', '东北货位', '南库货位', '西应急灯', '东应急灯'],
    speed: 2.94,
  }),
  tape(4, '废弃办公室', 4, office, {
    en: 'AFTER HOURS',
    subtitle: '窗外没有街道',
    place: '办事处 · 四层',
    intro: '清洁工说，整栋楼只剩两扇窗。可他递过来的钥匙串上，挂着四把锁。',
    mission: '查验四扇窗，去南侧总闸封住漏光的两扇。',
    tip: '先看玻璃。黑窗背面留着窗号，别碰透光的窗。总闸只要两张黑窗的验收单，窗帘放下后去北门。',
    labels: ['西北窗', '东北窗', '西档案室窗', '东档案室窗', '遮光总闸'],
    speed: 2.96,
  }),
]
export function floorPlan(l) {
  const grid = l.map.split('\n').map((row) => [...row])
  return {
    grid,
    zones: [],
    gates: [],
    core: { w: grid[0].length, h: grid.length },
    span: 32,
    markers: [],
    rooms: [],
    roomAt: () => null,
  }
}
export function sideHint(map, s) {
  if (map.l.sewer) return sewerHint(s)
  if (map.l.springs) return springHint(s)
  if (map.l.garden) return gardenHint(s)
  if (map.l.karst) return karstHint(s)
  if (map.l.deep) return deepHint(s)
  if (map.l.island) return islandHint(s)
  if (map.l.coast) return coastHint(s)
  if (map.l.court) return courtHint(s)
  if (map.l.aerie) return aerieHint(s)
  if (map.l.summit) return summitHint(s)
  if (map.l.desert) return desertHint(s)
  if (map.l.airport) return airportHint(s)
  if (map.l.city) return cityHint(s)
  if (map.l.town) return townHint(s)
  if (map.l.farmland) return fieldHint(s)
  if (map.l.highway) return roadHint(s)
  if (map.l.spiral) return tideHint(s)
  if (map.episode === 12) return streetHint(s)
  if (map.episode === 11)
    return s.open
      ? '遮光完成，沿中间过道去北门。'
      : s.done.length === 2
        ? '两份验收单齐了。回南侧总闸落帘。'
        : '黑窗前按 F，或站远些用手电照住验收章。已验 ' + s.done.length + ' / 2'
  if (s.open) return '门已解锁，去北侧装卸口。'
  if (freightReady(s) && s.freight?.distance < finishLine) return '跟着东边的吊箱走，留意沿线黄灯。'
  const n = s.done.filter((i) => i >= 4).length
  if (n === 2)
    return s.blackout > 0 ? '停电了！去北门按 F，或分头守住两盏灯。' : '两路已接通。去北门，断电时拉闸。'
  return (
    '应急灯 ' +
    n +
    ' / 2　备用电芯 ' +
    s.cells +
    '　' +
    (s.blackout > 0 ? '停电，朝已亮的灯走。' : s.cells ? '给东西应急灯装电芯。' : '查找贴着封条的货箱。')
  )
}
