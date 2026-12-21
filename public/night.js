// 公开的设备曲线由指针、读带和服务器共用。事件时间统一采用房间时钟。
export const rituals = {
  negative: {
    title: '冲印残像',
    labels: ['空号底片', '返铃底片', '重号底片'],
    instructions: ['站稳对准镜头，按住 R两秒。', '等黄灯变白再按 F。别追走廊里的背影。'],
  },
  tide: {
    title: '给浮闸挂上配重',
    labels: ['浅滩闸', '回流闸', '蓄水闸'],
    instructions: ['水尺上的浮子一直在动。等它降进绿色刻度。', '按 F 卡住旁通阀。两处挂钩离支点的距离不同。'],
  },
  bleach: {
    title: '冲洗胸片',
    labels: ['左肺片', '心影片', '右肺片'],
    instructions: ['打开手电照着看片箱，按 F 曝光。', '黄灯亮起后五秒内关掉手电，再按 F 显影。'],
  },
  knock: {
    title: '听传物窗里的敲击声',
    labels: ['客房 206', '客房 314', '客房 407'],
    instructions: ['按 F 敲一下铜环。走廊里也有人敲，留意铜环。', '等灯变黄，按 F 敲回相同次数。停一秒听回音。'],
  },
}
export const nightType = { 0: 'negative', 2: 'tide', 4: 'bleach', 7: 'knock' }
export function column(t, k) {
  return 0.5 + 0.5 * Math.cos(t * 0.89 + k * 2.094)
}
export function rapCount(nonce, k) {
  return 2 + ((nonce >>> (k * 5)) % 3)
}
// 门内的实响推动铜环，走廊的假响只从侧面传来。所有客户端按房间时标采样。
export const knockReady = 3.32
const knocks = [0.52, 0.98, 1.35, 1.98, 2.46, 2.87]
export function knocking(nonce, k) {
  const count = rapCount(nonce, k)
  const order = [0, 1, 2, 3, 4, 5]
  let seed = (nonce >>> 6) + k
  for (let i = 5; i > 0; i--) {
    const j = seed % (i + 1)
    seed = Math.floor(seed / (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return knocks.map((at, i) => ({ at, side: order[i] < count ? 0 : (i + nonce) % 2 ? 1 : -1 }))
}
export function knockAt(reply, t) {
  if (!reply || t >= reply.at + knockReady) return null
  for (let i = reply.beats.length - 1; i >= 0; i--) {
    const beat = reply.beats[i]
    const age = t - reply.at - beat.at
    if (age >= 0) return { age, side: beat.side, i }
  }
  return null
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
  0: '线影会追着铃声走。离开接过的分机，用 J 回拨。',
  1: '猎犬怕强光。对准脸，用右键开关手电，分三次照它。',
  2: '别溅水。水纹收紧时横移，溺影会扑向刚才的位置。',
  3: '听到引擎点火就离开车道，往侧面躲。',
  4: '肢团能抓到约两米半内的人。拉远，按 F 关门。',
  5: '焦纸记得最后一束光。关灯后立刻换个位置。',
  6: '笑魇追光。关灯对视，慢慢后退，别惊跑。',
  7: '飞蛾趋光。关灯绕开蛾群，G 投放诱光灯。',
  8: '看着白面具，它就会停下。和队友交替盯住它。',
  9: '回声靠脚步定位。蹲下悄悄离开，别停在刚才发声的地方。',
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
