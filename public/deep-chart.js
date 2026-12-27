import { controlHint } from './bindings.js'
import { stations, shoals, C, channel, paint, gap, goalIndex, deepHint, band } from './deep.js'
export function deepChart(el, state, p) {
  if (el.width !== 880 || el.height !== 880) el.width = el.height = 880
  const c = el.getContext('2d'),
    s = state.s,
    n = goalIndex(p, s),
    a = stations[Math.max(0, n)]
  c.fillStyle = '#10242c'
  c.fillRect(0, 0, 880, 880)
  c.strokeStyle = '#305058'
  c.lineWidth = 1
  for (let i = 0; i <= 12; i++) {
    const d = 70 + i * 49
    c.beginPath()
    c.moveTo(d, 104)
    c.lineTo(d, 692)
    c.moveTo(70, d + 34)
    c.lineTo(658, d + 34)
    c.stroke()
  }
  const pt = (b) => [364 + (b.x - C) * 0.328, 398 + (b.z - C) * 0.328]
  const txt = (str, x, y, col = '#d3d8c6', sz = 21) => {
    c.font = sz + 'px monospace'
    c.fillStyle = col
    c.fillText(str, x, y)
  }
  const dot = (b, r, col) => {
    c.beginPath()
    c.arc(...pt(b), r, 0, Math.PI * 2)
    c.fillStyle = col
    c.fill()
  }
  txt('07    探潜队测深记录', 46, 54, '#efdbac', 25)
  txt('北 ↑    每格约 150 米', 399, 55)
  c.setLineDash([8, 6])
  c.strokeStyle = '#82acac'
  c.beginPath()
  for (const b of stations.slice(2, Math.max(3, n + 1))) c.lineTo(...pt(b))
  c.stroke()
  c.setLineDash([])
  if (n <= 5) for (const b of shoals) dot(b, 3, '#c88259')
  for (const b of stations.slice(2, n)) dot(b, 4, '#83aaad')
  const meter = (d) => 104 + (588 * d) / 7020
  for (const d of [0, 1000, 2000, 3000, 4000, 5000, 6000, 7000]) {
    c.fillStyle = '#516e76'
    c.fillRect(690, meter(d), 94, 1)
    txt(d + ' m', 724, meter(d) + 23, '#adc6c5', 18)
  }
  c.fillStyle = '#f4cb78'
  c.fillRect(680, meter(-a.baseY) - 3, 80, 6)
  dot(a, 10, '#f4cb78')
  const [x, y] = pt(a)
  txt(a.name, x - 18, y - 20, '#f4cb78')
  for (const b of state.players) {
    if (b.out || b.down) continue
    const own = b.id === p.id,
      col = own ? '#e9fdf9' : '#87d6be'
    const [u, v] = pt(b)
    dot(b, 6, col)
    c.strokeStyle = col
    c.beginPath()
    c.moveTo(u, v)
    c.lineTo(u - 21 * Math.sin(b.yaw), v - 21 * Math.cos(b.yaw))
    c.stroke()
    c.fillStyle = col
    c.fillRect(687, meter(Math.max(0, -b.baseY)) - 2, 32, 4)
    txt(own ? '你' : b.name, u + 12, v + 24, col, 18)
  }
  txt(
    (n < 2 ? '入口' : band(-p.baseY)) +
      '    深度 ' +
      Math.max(0, Math.round(-p.baseY)) +
      ' m     ' +
      a.name +
      '  ' +
      Math.round(gap(p, a)) +
      ' m     目标深度 ' +
      Math.max(0, -a.baseY) +
      ' m',
    43,
    738,
    '#f4cb78',
    19,
  )
  txt(
    n === 4 ? '失事艇来电　「拉' + paint[channel(s.nonce)] + '色浮筒。」' : deepHint(s, Math.max(0, n)),
    43,
    788,
  )
  txt(
    controlHint(
      p.scooter
        ? 'W 朝视线推进　Shift 加速　Ctrl 下潜　空格上浮　G ' + (p.baseY <= -4000 ? '闪光' : '鸣笛')
        : 'WASD 移动　Shift 加速　F 操作　　队员可以分头行动',
    ),
    43,
    835,
    '#95bdbf',
    18,
  )

  const names = state.players
    .map((v) => {
      const where = v.down
        ? '遇难'
        : v.out
          ? '已撤离'
          : v.baseY > 0
            ? '客厅'
            : v.skiff
              ? '艇上'
              : Math.round(-v.baseY) + ' 米'
      const air = v.scooter && !v.down && !v.out ? ' · ' + Math.ceil(v.air / 18) + '%' : ''
      return '<li><span>' + v.name.replace(/[<>&]/g, '') + '</span><span>' + where + air + '</span></li>'
    })
    .join('')
  const hint =
    n < 0 ? '绳子绷紧了。' : n === 4 ? '收音机报的是' + paint[channel(s.nonce)] + '色。' : deepHint(s, n)
  const note =
    n < 2
      ? '放绳后，门外就是海面。'
      : n < 6
        ? '褐色标记是暗礁。转向时，短线指向船头。'
        : n < 11
          ? '气泡里松开方向键，等气压表回升。'
          : '看见影子绕圈，松开方向键。闪光会耗尽全队的电量。'
  return (
    '<div class="filemark">测深队　／　07</div><h2>' +
    a.name +
    '</h2><small>目标深度　' +
    Math.max(0, -a.baseY) +
    ' 米</small><div class="clues">' +
    hint +
    '<br><br>' +
    note +
    '</div><ol class="divers">' +
    names +
    '</ol>'
  )
}
