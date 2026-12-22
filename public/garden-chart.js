import { goals, legs, C, cable, gardenHint } from './garden.js'

export function gardenChart(el, state, p) {
  if (el.width !== 880 || el.height !== 880) el.width = el.height = 880
  const s = state.s,
    c = el.getContext('2d'),
    a = goals[s.done.length] || goals.at(-1)
  c.fillStyle = '#172321'
  c.fillRect(0, 0, 880, 880)
  const x = (v) => 440 + (v - C) * 0.686,
    z = (v) => 441 + (v - C) * 0.686
  const label = (str, u, v, ink = '#bfccac', size = 19) => {
    c.fillStyle = ink
    c.font = size + 'px monospace'
    c.fillText(str, u, v)
  }
  label('23    基苗外站    ／    采水线', 38, 51, '#ecd39c', 26)
  label('北 ↑', 757, 51)
  c.strokeStyle = '#2d3c34'
  c.lineWidth = 1
  c.beginPath()
  for (let i = -500; i <= 500; i += 100) {
    c.moveTo(x(C + i), 78)
    c.lineTo(x(C + i), 810)
    c.moveTo(75, z(C + i))
    c.lineTo(805, z(C + i))
  }
  c.stroke()
  for (const line of [...legs].sort((a, b) => a[0].baseY - b[0].baseY)) {
    const { i, baseY: h } = line[0]
    c.beginPath()
    for (const b of line) c.lineTo(x(b.x), z(b.z))
    c.setLineDash(i === cable ? [8, 7] : [])
    c.lineWidth = 10
    c.strokeStyle = '#101c19'
    c.stroke()
    c.lineWidth = 4
    c.strokeStyle = h > 110 ? '#e7c486' : h > 5 ? '#94b68b' : '#639da5'
    c.stroke()
  }
  c.setLineDash([])
  for (const b of goals) {
    if ((b.n === 13 && a.n === 14) || (b.n === 14 && a.n !== 14)) continue
    const u = x(b.x),
      v = z(b.z),
      k = b === a ? '#ffda86' : '#c5cebb'
    c.fillStyle = k
    c.fillRect(u - 4, v - 4, 8, 8)
    label(
      b.name,
      b.n === 6 ? u - 102 : u > 728 ? u - 103 : u + 10,
      v + (b.n === 6 ? -10 : b.n === 11 ? 18 : 6),
      k,
      b === a ? 23 : 19,
    )
  }
  for (const b of state.players) {
    if (b.down || b.out) continue
    c.save()
    c.translate(x(b.x), z(b.z))
    c.rotate(-b.yaw)
    c.beginPath()
    c.moveTo(0, -16)
    c.lineTo(9, 9)
    c.lineTo(0, 5)
    c.lineTo(-9, 9)
    c.closePath()
    c.strokeStyle = '#0b1915'
    c.lineWidth = 4
    c.stroke()
    c.fillStyle = b.id === p.id ? '#ff9052' : '#befbfe'
    c.fill()
    c.restore()
  }
  label('树冠', 60, 847, '#e7c486')
  label('根桥', 161, 847, '#94b68b')
  label('地下', 262, 847, '#79bfcd')
  label('每格 100 米     虚线为采水索', 465, 847)
  const rows = state.players
    .map(
      (b) =>
        '<li><span>' +
        b.name.replace(/[<>&]/g, '') +
        '</span><span>' +
        (b.out ? '失联' : b.basket ? '索道上' : '标高 ' + Math.round(b.baseY) + ' 米') +
        '</span></li>',
    )
    .join('')
  return (
    '<div class="filemark">外站测绘　／　23</div><h2>' +
    a.name +
    '</h2><small>标高 ' +
    a.baseY +
    ' 米</small><div class="clues">' +
    gardenHint(s) +
    '</div><ol class="divers">' +
    rows +
    '</ol>'
  )
}
