// 公开的设备曲线由指针、读带和服务器共用。事件时间统一采用房间时钟。
export const rituals = {
  negative: {
    title: '冲印三张残像',
    labels: ['空号底片', '返铃底片', '重号底片'],
    instructions: ['站稳对准镜头，按住 R 或鼠标右键两秒。', '等黄灯变白再按 E。别追走廊里的背影。'],
  },
  tide: {
    title: '趁退潮锁住三道水闸',
    labels: ['浅滩闸', '回流闸', '蓄水闸'],
    instructions: ['水尺上的浮子一直在动。等它降进绿色刻度。', '在低位按 E 锁闸。听见急流时站直慢走。'],
  },
  bleach: {
    title: '冲洗三张胸片',
    labels: ['左肺片', '心影片', '右肺片'],
    instructions: ['打开手电照着看片箱，按 E 曝光。', '黄灯亮起后五秒内关掉手电，再按 E 显影。'],
  },
  knock: {
    title: '回应三间客房',
    labels: ['客房 206', '客房 314', '客房 407'],
    instructions: ['按 E 叫门。数一数门后回了几声。', '等门灯变黄，按 E 敲回相同次数。停一秒听门锁。'],
  },
}
export const nightType = { 0: 'negative', 2: 'tide', 4: 'bleach', 7: 'knock' }
export function column(t, k) {
  return 0.5 + 0.5 * Math.cos(t * 0.89 + k * 2.094)
}
export function rapCount(nonce, k) {
  return 2 + ((nonce >>> (k * 5)) % 3)
}
export function incidentAt(s, t) {
  const q = s.incident
  return q && t >= q.at && t < q.end ? q : null
}
export function wave(q, t) {
  if (!q) return 0
  return Math.min(1, Math.max(0, (t - q.at) * 0.64), Math.max(0, (q.end - t) * 0.76))
}
// 主机抽签，客户端按同一时标恢复声画。第二类事件用不同的灯色和节奏提示。
export const encounters = [
  ['double', 'reverse'],
  ['breaker', 'busbar'],
  ['undertow', 'footfalls'],
  ['pursuit', 'carAlarm'],
  ['codeRed', 'rounds'],
  ['shelves', 'carbon'],
  ['blowout', 'pressure'],
  ['inspection', 'visitor'],
  ['encore', 'understudy'],
  ['reflection', 'reply'],
]
export const warnings = {
  double: '灯管越来越响。墙纸下面有东西在动。',
  reverse: '刚才的声音又响了一遍。',
  breaker: '断路器逐排跳开。留意前方的嚎叫。',
  busbar: '母线在响，先找到能挡住视线的转角。',
  undertow: '水流反向了。站直，慢慢走。',
  footfalls: '水面有另一排波纹。',
  pursuit: '空车位里亮起了车灯，离开车道。',
  carAlarm: '车锁接连响起，留意两侧。',
  codeRed: '红灯亮了，先找到最近的防火门。',
  rounds: '走廊里传来好几个人一起奔跑的声音。',
  shelves: '书架开始摇晃，注意脚下的线缆。',
  carbon: '纸页边缘在发黑。',
  blowout: '热雾涌出，蹲下散热。',
  pressure: '压力表在敲击，别跑。',
  inspection: '门缝里传来振翅声。熄灭手电。',
  visitor: '天花板上有翅膀在拍打。',
  encore: '墙后传来一串闷响。',
  understudy: '舞台那边传来了拖动声。',
  reflection: '测距画面出现重影。',
  reply: '有声音在回答你。',
}
export const safety = {
  0: '灯管声会突然消失。墙纸下面的动静，转头就看不见了。',
  1: '猎犬扑来前盯住它，趁它退缩绕到墙后。',
  2: '水深时站起慢走，水位低时再锁闸。',
  3: '听到引擎点火就离开车道，往侧面躲。',
  4: '肢团能抓到约两米半内的人。拉远，按 E 关门。',
  5: '提防衰败区的裸线，等电弧熄灭再过。',
  6: '笑魇追光。关灯对视，慢慢后退，别惊跑。',
  7: '飞蛾趋光。关灯绕开蛾群，空格投放诱光灯。',
  8: '散场后沿侧梯上台，从活板门离开。',
  9: '黑暗里会有幻听。按 F 测距，跟着海浪找路。',
}

export function echoFoot(after, t) {
  if (!after || t < after.at || t >= after.end) return null
  const f = (t - after.at) / after.beat
  const i = Math.min(after.path.length - 1, Math.floor(f)),
    [x, z] = after.path[i],
    age = (f - i) * after.beat
  const strength = Math.min(1, (after.end - t) * 2.6) * (0.52 + 0.48 * Math.exp(-age * 7))
  return { x, z, age, strength, i }
}
