import { sideHint } from './nightshift.js'
// 提示只解释识别方法，不读取本局的谜底。手动查询与自动补充都留在本机。
const entries = [
  ['停一下，听营业厅哪边还有铃声。', '按住 Tab 看营业厅的位置。走到响铃的红电话前，面向听筒按 F。'],
  [
    '配线盘有两个空槽，先查东、西两条线。',
    '装好两枚熔芯后，试按一个开关。它会同时翻转自己和紧挨着的灯，目标是全亮。',
  ],
  [
    '压力表下的字磨掉了一半，依稀能看见“先高……再低”。',
    '三只表都读一遍。先关压力最高的，再关最低的。听见复位声就从头来。',
  ],
  [
    '纸票右下角有分区字样，门禁也刻了同样的字。',
    '三台机各记一位。按甲、乙、丙的区名排好，去进线厅门禁输入，别按拾取顺序排。',
  ],
  ['护士交班条上写着“只停质数床的铃”。', '质数只有 1 和它自己两个正因数。先排除能被 3 或 5 整除的两位数床号。'],
  ['两盘磁带接在一起，倒放时先听见哪一端？', '按 A、B 拼成一个四位数，再把整串从右往左读。图纸上能复查读数。'],
  [
    '第一台继电器一通电，备用电瓶就开始倒数。',
    '按住 Tab 先找齐三台的位置，想好连续跑过三处的路线再通电。超时后重新开始。',
  ],
  [
    '按房号从小到大看，隔壁总快两个小时。',
    '最小房号的钟从凌晨三点起算。对着钟按 F 往前拨一小时，过了十二点会绕回一点。',
  ],
  [
    '先去舞台听一遍报时，记住每一声的高低。',
    'H 可以重听，Tab 能看记录。到放映室按原来的先后顺序复奏，重复的音也算一次。',
  ],
  ['这三条线分别通向过去、现在和未来。', '按 T 看近处轮廓。把年份按时间从早到晚排列，再依次接通。'],
]
const ideas = {
  ring: '每进一间屋，带底的杂音就变了。按 H 再听一遍。',
  negative: '留意三次曝光里那个人离镜头有多远。',
  archive: '两条纸边能合上时，切口的编号也该对上。',
  grid: '从闪烁的接头找起，瓷柱上的数字是路过的顺序。',
  steam: '先从排汽口往回看，哪段管子还没有接上？',
  sonar: '每一次回声只能照出一小段路。先认准菱形的位置。',
  lock: '白色刻线是水面该停的地方。哪一池的水多了？',
  tide: '盯住往下走的浮子，绿线是卡住闸门的时机。',
  stage: '先对照底样的两端，看看哪块景片朝反了。',
  registry: '先读窗口的夜班通告，它决定要核对哪一栏。',
  lot: '红车要往右开。先看横在这条路上的车能往哪边退。',
  bleach: '看片箱需要先见光，再回到黑暗里。',
  ecg: '核对频率后，看清哪些脉冲是实心的。',
  film: '盯住角标。两道影像完全重合时，彩边就消失了。',
  knock: '走廊也有敲门声，只有门内的敲击会带动铜环。',
}
const exits = [
  '按 M 看总图，退信处尽头的墙纸在透绿光。靠近接缝按 F。',
  '回到载波台背面，沿绿色应急灯走。',
  '看天井的光落在对岸哪一扇门上，沿浅水靠过去。',
  '从抬起的道闸旁走。车灯扫过来就让出车道。',
  '去病案室外的绿色安全门，身后的防火门可以关上。',
  '等消磁车间的电弧熄灭，再穿过出口。',
  '留在暗处，跟着检修暗道的漏气声走。',
  '关掉手电，绕到舞厅幕布背面。',
  '乘升降机返场，从舞台两侧上去，找地板上的铜环。',
  '按 T 辨认转角，朝海浪声越来越响的方向走。',
]
export function clue(map, s, detail = false) {
  if (map.l.type === 'shift') return detail ? map.l.tip : sideHint(map, s)
  if (s.open) return exits[map.idx]
  const t = map.zones[s.stage]?.task
  if (!t) return entries[map.idx][Number(detail)]
  const f = s.field || {},
    key = t.family || t.type
  if (key === 'ring' && f.used?.length >= 2)
    return detail
      ? '在最后一台分机按 F 开盖。用 A 到 E 试听，沿交叉线找到对应插孔，依录音顺序接线。'
      : '最后一台分机的盖子松了。线在中途交叉过。'
  if (key === 'negative' && f.exposed)
    return detail ? '逐帧比较同一走廊，只选每一帧都更靠近镜头的那一路。' : '别只看最后一帧。中途有没有退回去？'
  if (key === 'tide' && f.latched)
    return detail
      ? '近钩算一份重量，远钩算两份。两边加起来要对准压力表目标。'
      : '挂钩离支点越远，同一块铁的作用就越大。'
  if (key === 'bleach' && f.developed)
    return detail
      ? '先数线圈的匝数，再看两端是空心环还是实心点。两处都要和样本相符。'
      : '金属影的两端也有区别。'
  if (!detail) return ideas[key]
  if (key === 'ring') return '按 H 重听。把泼水、马达和撕纸声分别对应到房间，再按听到的先后顺序接分机。'
  return t.instructions.join('')
}
export class Guidance {
  reset(map, s) {
    this.map = map
    this.stage = s.stage
    this.nonce = s.nonce
    this.errors = 0
    this.elapsed = 0
    this.manual = false
    this.shown = false
    this.progress = ''
  }
  sync(map, s) {
    if (this.map !== map || this.stage !== s.stage || this.nonce !== s.nonce) this.reset(map, s)
    const f = s.field
    const progress =
      s.stage < 0 ? s.done.length : [f?.used?.length, !!f?.latched, !!f?.developed, !!f?.exposed].join('/')
    if (this.progress !== progress) {
      this.progress = progress
      this.errors = this.elapsed = 0
      this.shown = this.manual = false
    }
  }
  request(map, s) {
    this.sync(map, s)
    this.manual = true
    return clue(map, s, true)
  }
  update(map, s, p, dt) {
    this.sync(map, s)
    if (p.chased || p.down || p.out || p.hidden != null || p.spectator || this.shown || this.manual) return
    this.elapsed += dt
    if (this.errors < 2 && this.elapsed < 105) return
    this.shown = true
    return clue(map, s)
  }
}
export const guide = new Guidance()
