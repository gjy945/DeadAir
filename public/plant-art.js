import { hull, project, pressure } from './engineering.js'
function grid({ c, rect, line, dot, text, border }, a, task, t) {
  rect(0, 0, 960, 480, '#1c2a21')
  const x = (k) => 108 + (k % a.w) * 145,
    y = (k) => 75 + (Math.floor(k / a.w) * 343) / (a.h - 1)
  for (let i = 0; i < a.w * a.h; i++) {
    if (i % a.w < a.w - 1) line(x(i), y(i), x(i + 1), y(i + 1), '#50614f', 3)
    if (i + a.w < a.w * a.h) line(x(i), y(i), x(i), y(i + a.w), '#50614f', 3)
  }
  for (let i = 1; i < a.lead.length; i++) {
    const from = a.lead[i - 1],
      to = a.lead[i]
    line(x(from), y(from), x(to), y(to), '#162212', 16)
    line(x(from), y(from), x(to), y(to), '#d4be68', 9)
    line(x(from), y(from) - 2, x(to), y(to) - 2, '#ffedad', 2)
  }
  for (let i = 0; i < a.w * a.h; i++) {
    const u = x(i),
      v = y(i),
      num = a.porcelain.indexOf(i)
    dot(u, v, 27, '#101310')
    dot(
      u,
      v - 2,
      23,
      num >= 0 ? '#e8d6a7' : a.stops.includes(i) ? '#643126' : a.lead.includes(i) ? '#beb269' : '#586b5c',
    )
    if (a.stops.includes(i)) text('×', u, v + 8, 36, '#ffa893', 'center', 600)
    else if (num >= 0) text(num + 1, u, v + 8, 27, '#21291e', 'center', 700)
    else {
      dot(u, v - 2, 12, '#252c28')
      dot(u - 1, v - 4, 7, '#1b1e1c')
    }
    if (i === a.end) text('OUT', u + 36, v + 6, 19, '#b7ffab', 'left', 700)
    if (i === a.lead.at(-1)) border(u - 31, v - 32, 62, 62, '#e6ff92', 3 + Math.sin(t * 4))
  }
  text('IN', 32, y(a.lead[0]) + 6, 20, '#ffefbb')
  text(
    '接地故障  ×       瓷柱  ' +
      a.porcelain.filter((p) => a.lead.includes(p)).length +
      ' / ' +
      a.porcelain.length,
    480,
    467,
    20,
    '#d4dcc0',
    'center',
  )
}
function lot({ c, rect, line, border, text }, a, task, t) {
  rect(0, 0, 960, 480, '#2a2d2c')
  const x = (i) => 274 + 69 * (i % 6),
    y = (i) => 34 + 69 * Math.floor(i / 6)
  for (let j = 0; j < 36; j++) border(x(j), y(j), 69, 69, '#44494a')
  border(272, 32, 418, 418, '#c6bda3', 4)
  rect(686, 173, 66, 66, '#272b28')
  for (let i = 0; i < 3; i++) text('›', 718 + i * 19, 218, 46, '#fac76a', 'center')
  text('出 口', 735, 266, 22, '#dfd3ae', 'center')
  for (let i = 0; i < 12; i++) line(82 + i * 12, 60, 67 + i * 12, 82, '#ca9850', 6)
  text('B2', 70, 175, 82, '#c8c3b0', 'left', 800)
  text('挪出红车', 70, 209, 23, '#cec7b2')
  text('已选  ' + (a.select + 1), 70, 394, 23, '#ffce7d')
  a.cars.forEach((v, i) => {
    c.save()
    const len = 69 * hull(v).length - 8
    c.translate(x(v.p) + (v.vertical ? 65 : 4), y(v.p) + 4)
    if (v.vertical) c.rotate(Math.PI / 2)
    rect(2, 4, len, 61, '#171919')
    const col = i === 0 ? '#bf5037' : v.size === 3 ? '#87795e' : '#566972'
    rect(0, 0, len, 61, col)
    border(0, 0, len, 61, a.select === i ? '#ffd275' : '#bbbdaf', a.select === i ? 4 : 1)
    for (const j of [17, len - 32]) {
      rect(j, 7, 15, 47, '#18242b')
      rect(j, 7, 3, 47, '#b6c6be53')
    }
    for (const j of [3, 52]) rect(len - 5, j, 4, 6, '#ffefb3')
    c.translate(len / 2, 31)
    if (v.vertical) c.rotate(-Math.PI / 2)
    text(i + 1, 0, 9, 27, '#fff2d8', 'center', 700)
    c.restore()
  })
}
function archive({ c, rect, line, border, text }, a, task, t, im) {
  const n = a.order.length,
    w = 870 / n
  rect(0, 0, 960, 480, '#fffef8')
  text('档案复原    /    左起 ' + a.marks[0] + '     右止 ' + a.marks[n], 45, 44, 25, '#4c311b')
  text('第 ' + (task.no + 1) + ' 卷', 908, 44, 25, '#4c311b', 'right')
  for (const [i, index] of a.order.entries()) {
    c.save()
    c.translate(46 + (i + 0.5) * w, 232)
    if (i === a.selected) c.translate(0, -9)
    c.rotate(Math.sin(i * 51 + index) * 0.019)
    if (a.turned[i]) c.rotate(Math.PI)
    const l = -w / 2 + 4
    c.shadowColor = '#2a180d88'
    c.shadowOffsetY = 4
    c.shadowBlur = 8
    rect(l, -155, w - 8, 317, '#fffbea')
    c.shadowColor = 'transparent'
    if (im?.naturalWidth) {
      c.filter = 'sepia(64%) contrast(1.13)'
      c.drawImage(
        im,
        (index * im.naturalWidth) / n,
        0,
        im.naturalWidth / n,
        im.naturalHeight,
        l + 5,
        -145,
        w - 18,
        259,
      )
      c.filter = 'none'
    }
    for (const edge of [0, 1]) {
      const u = edge ? -l - 26 : l + 26
      text(a.marks[index + edge], u, 145, 22, '#392a1a', 'center', 700)
      for (let bit = 0; bit < 7; bit++)
        if ((a.marks[index + edge] >> bit) & 1) rect(edge ? -l - 9 : l, -127 + bit * 34, 10, 18, '#30271e')
    }
    if (i === a.selected) border(l, -155, w - 8, 317, '#952510', 5)
    c.restore()
    text(i + 1, 46 + (i + 0.5) * w, 446, 27, i === a.selected ? '#a32112' : '#493526', 'center', 700)
  }
}
function steam({ rect, text, line, dot, border }, a, task, t) {
  const { wet, leak } = pressure(a)
  rect(0, 0, 960, 480, '#372e27')
  const x = (i) => 324 + (i % 3) * 156,
    y = (i) => 86 + Math.floor(i / 3) * 154
  for (let j = 0; j < 9; j++) {
    const u = x(j),
      v = y(j),
      hot = wet.includes(j)
    border(u - 77, v - 76, 154, 152, '#665549')
    for (let d = 0; d < 4; d++)
      if (a.pipes[j] & (1 << d)) {
        const X = u + [-78, 0, 78, 0][d],
          Y = v + [0, -77, 0, 77][d]
        line(u, v + 4, X, Y + 4, '#171613', 43)
        line(u, v, X, Y, '#776452', 38)
        line(u, v, X, Y, hot ? '#cc6834' : '#998975', 28)
        line(u - 4, v - 4, X - 4, Y - 4, hot ? '#ffc079' : '#c5b8a3', 6)
      }
    dot(u, v, 29, '#261f1d')
    dot(u, v, 23, leak === j ? '#963e28' : '#625347')
    text(j + 1, u, v + 9, 27, '#ffddad', 'center', 700)
  }
  line(125, y(a.source), 244, y(a.source), '#e88449', 22)
  line(716, y(a.exit), 831, y(a.exit), '#a19372', 22)
  text('进 汽  →', 180, y(a.source) - 30, 24, '#ffcd86', 'center')
  text('排 汽  →', 785, y(a.exit) - 30, 24, '#ebd6be', 'center')
  if (leak !== null) text('漏气  ' + (leak + 1), 847, 445, 23, '#ff8963', 'center')
}
function stage({ c, rect, line, border, text }, a, task, t) {
  const g = c.createRadialGradient(472, 192, 48, 472, 192, 463)
  g.addColorStop(0, '#fbe3ae')
  g.addColorStop(1, '#795238')
  rect(0, 0, 960, 480, g)
  for (let x = 0; x < 89; x++)
    for (const sign of [1, -1])
      rect(sign === 1 ? x : 959 - x, 0, 1, 480, 'rgb(' + Math.floor(70 + 33 * Math.cos(x * 0.27)) + ',24,22)')
  const actual = project(a.slides),
    X = (i) => 110 + 57 * i
  for (let j = 0; j < 13; j++) {
    rect(X(j), 272 - actual[j] * 32, 57, actual[j] * 32, '#271d1a')
    const top = 272 - a.target[j] * 32
    line(X(j), top, X(j + 1), top, '#d44425', 4)
    if (j > 0) line(X(j), top, X(j), 272 - a.target[j - 1] * 32, '#d44425', 4)
  }
  rect(89, 272, 782, 208, '#28221e')
  text('红线为场记底样，黑影为幕上实景', 480, 39, 22, '#462c1c', 'center', 700)
  for (const [i, s] of a.slides.entries()) {
    const y = 341 + 59 * i
    line(113, y, 848, y, '#78674f', 1)
    const col = i === a.select ? '#ffd083' : '#aa9675'
    for (let j = 0; j < s.shape.length; j++) {
      const h = s.shape[s.reverse ? s.shape.length - 1 - j : j] * 7
      rect(X(j + s.at) + 1, y - h, 55, h, col)
    }
    text(i + 1, 52, y, 25, col, 'center', 700)
    if (i === a.select) border(X(s.at) - 3, y - 46, s.shape.length * 57 + 6, 49, col)
  }
}
function sonar({ c, rect, text, line, dot, border }, a, task, t) {
  rect(0, 0, 960, 480, '#071412')
  const x = (k) => 225 + (k % a.w) * 64,
    y = (k) => 49 + Math.floor(k / a.w) * 64
  const age = t - a.scan
  c.save()
  c.beginPath()
  c.rect(190, 10, 579, 452)
  c.clip()
  if (age < 2.8)
    for (let i = 0; i < 3; i++) {
      const r = age * 219 - i * 31
      if (r > 0 && r < 350) {
        c.strokeStyle = 'rgba(105,240,213,' + (0.67 - r * 0.0018) + ')'
        c.lineWidth = 2
        c.beginPath()
        c.arc(x(a.cell), y(a.cell), r, 0, Math.PI * 2)
        c.stroke()
      }
    }
  for (let j = 0; j < a.w * a.h; j++) {
    const d = Math.hypot(x(j) - x(a.cell), y(j) - y(a.cell)) / 64
    dot(x(j), y(j), 1.6, '#4c756b')
    if (a.trail.includes(j)) dot(x(j), y(j), 4, '#99c8bb')
    if (d <= a.radius && age * 4 >= d && age < 2.8) {
      c.globalAlpha = Math.min(1, 2.8 - age)
      if (a.walls.includes(j)) {
        rect(x(j) - 30, y(j) - 30, 60, 60, '#4b8175')
        border(x(j) - 30, y(j) - 30, 60, 60, '#7eb4a2')
      }
      if (a.traps.includes(j)) text('×', x(j), y(j) + 13, 44, '#ffd093', 'center', 700)
      c.globalAlpha = 1
    }
  }
  c.restore()
  text('◇', x(a.exit), y(a.exit) + 12, 43, '#d7edb4', 'center')
  dot(x(a.cell), y(a.cell), 13, '#baffdd')
  text('ECHO', 35, 112, 34, '#9cf4da')
  text('波束 ' + a.radius, 35, 149, 21, '#87c7b6')
  text(age > 1.1 ? '可探测' : '回充中', 35, 397, 22, '#82ceba')
  text('×  振动', 806, 379, 21, '#edd2a1')
  text('◇  出口', 806, 419, 21, '#d7edb4')
}
export const plantPainters = { grid, lot, archive, steam, stage, sonar }
