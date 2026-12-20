// 每层独有的操作台。关卡编号、区域顺序与设备地址固定，盘面按本局种子变化。
import { rituals } from './night.js'
export const catalog = {
  0: [
    'film',
    '底片叠印',
    '横向重合|错行校正|negative|倒装底片|旋转齿孔|斜轨校准|反向送片|末班合影',
    '校准胶片，让青、红两道影像及角标重合。',
    '方向键移片，Q/E 转动，空格冲印。',
  ],
  2: [
    'lock',
    '水量调配',
    '低池分流|tide|双池联通|高位回流|反向虹吸|等深水槽|单向涵洞|三池闭环',
    '把各池水面调整到白色刻度。留意上方的阀门限制。',
    '按两次数字键 1 至 3，先选出水池，再选入水池。',
  ],
  4: [
    'ecg',
    '心电监护',
    'bleach|窦性心律|缓慢心律|室性早搏|交替脉搏|双峰辨认|漏搏补偿|急救起搏',
    '方向键左右调节起搏频率，使其与床头处方一致。',
    '实心脉冲到达竖线时按空格。跳过空心波。',
  ],
  1: [
    'grid',
    '高压布线',
    '接地隔离|双瓷柱|绕开熔断点|跨区送电|交错母排|反接端子|雷击残路|黑启动',
    '从闪烁端子出发，依次穿过带序号的瓷柱，接到 OUT。',
    '方向键走线，避开红叉和自身。沿原路可退一步。',
  ],
  3: [
    'lot',
    '清空车道',
    '出口封堵|错车位|逆向入库|临时占道|故障车|尾随车辆|长轴货车|末班放行',
    '将红车移到右侧出口。所有车辆只能沿车身方向滑动。',
    '按车号选车，方向键逐格挪车，不能撞到其他车辆。',
  ],
  5: [
    'archive',
    '拼合证物',
    '复原卷宗|撕裂卷边|倒置页签|归还照片|反卷胶片|错页人像|倒序索引|抹除前夜',
    '把照片从左到右拼回原貌，对齐相邻的切口编号。',
    '按两个编号交换纸条。选中后按 Q 翻正，空格封存。',
  ],
  6: [
    'steam',
    '导流排汽',
    '开闸试压|热流转向|疏通回管|半开弯管|泄压回路|高温旁路|并入供暖|安全排放',
    '把左边的进汽口接到右边的排汽口，不让蒸汽喷出。',
    '按对应数字转动弯管，管路接好后按空格试压。',
  ],
  8: [
    'stage',
    '剪影调度',
    '台口试灯|双幕叠影|错位剪影|伴舞入场|变换布景|第三盏灯|逆光谢幕|最后的观众',
    '对照场记单的底样，移动三道灯前的剪影。',
    '按 1 至 3 选景片，左右移位，Q 翻转，空格拉幕。',
  ],
  9: [
    'sonar',
    '盲区寻路',
    '第一声回波|断墙|窄巷|第二个声源|死路|空管|失真回声|末次定位',
    '空格发出短暂的探测波，记住可走的格子。',
    '方向键移向出口菱形，避开墙和振动点。留意耳机方位。',
  ],
  7: [
    'registry',
    '夜间登记',
    '核对姓氏|knock|空房来客|过期房券|冒名入住|失窃钥匙|重复房号|末班查退',
    '把住客单据和当夜的登记簿逐项比对。',
    '按窗口的夜班通告找出唯一一位住客，按数字选券，空格盖章。',
  ],
}
// 保持 2.1 版各站位、纸条及检查点 ID。原第四站现在也有实物和独立操作。
const four = [5, 0, 2, 3, 1, 5, 7, 3, 2, 5]
export function caseTask(idx, no, name, flavour) {
  const [family, job, chapters, ...instructions] = catalog[idx]
  const script = chapters.split('|')[no]
  if (rituals[script]) {
    const a = rituals[script]
    return { ...a, type: script, name, flavour, tip: a.instructions.join('') }
  }
  const labels = Array.from({ length: no === four[idx] ? 4 : 3 }, (_, k) => locationLabel(family, no, k))
  const title = job + ' · ' + script
  return {
    family,
    idx,
    no,
    script,
    type: family + '-' + no,
    title,
    labels,
    name,
    flavour,
    instructions,
    tip: instructions.join(''),
  }
}
function locationLabel(f, n, k) {
  const tag = '甲乙丙丁'[k],
    id = String((n + 1) * 10 + k + 1)
  return {
    film: '底片袋 ' + id,
    lock: tag + '区分水台',
    ecg: id + ' 床监护仪',
    registry: tag + '号登记簿',
    grid: tag + '号线架',
    lot: '车道 ' + id,
    archive: '案卷 ' + id,
    steam: tag + '号排汽台',
    stage: '场记 ' + id,
    sonar: '探头 ' + id,
  }[f]
}
export function generator(seed) {
  let a = seed >>> 0
  return (n) => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0
    return Math.floor((a / 4294967296) * n)
  }
}
export function diceFor(task, site, nonce) {
  const rnd = generator(
    nonce ^
      Math.imul(task.idx + 1, 312953107) ^
      Math.imul(task.no + 1, 1121549) ^
      Math.imul(site + 1, 0x85ebca6b),
  )
  for (let i = 0; i < 4; i++) rnd(11)
  return rnd
}
export const mod = (x, n) => ((x % n) + n) % n
export const pad = (v) => String(v).padStart(2, '0')
export function shuffle(a, r) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = r(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export const commandKeys = [
  'left',
  'right',
  'up',
  'down',
  'q',
  'e',
  'fire',
  'reset',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
]
