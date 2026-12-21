import { streets, stops, cityHint, lines, busX, terminus } from './city.js'
export function cityChart(el, state, p) {
  if (el.width !== 880 || el.height !== 880) el.width = el.height = 880
  const g = el.getContext('2d'),
    s = state.s,
    f = s.city
  g.save()
  g.fillStyle = '#e4dac1'
  g.fillRect(0, 0, 880, 880)
  g.translate(20, 20)
  g.scale(0.5, 0.5)
  g.strokeStyle = '#bfb49c'
  g.lineWidth = 12
  for (const a of streets) {
    g.beginPath()
    g.moveTo(a, 50)
    g.lineTo(a, 1630)
    g.moveTo(50, a)
    g.lineTo(1630, a)
    g.stroke()
  }
  g.fillStyle = '#37645c'
  g.fillRect(1551, 360, 18, 720)
  g.fillStyle = '#867350'
  g.fillRect(1078, 829, 304, 22)
  g.font = 'bold 34px sans-serif'
  function mark(x, z, name, side = 1, color = '#553a2e') {
    g.fillStyle = color
    g.beginPath()
    g.arc(x, z, 11, 0, 2 * Math.PI)
    g.fill()
    g.textAlign = side === 1 ? 'left' : 'right'
    g.fillText(name, x + side * 19, z - 16)
  }
  mark(150, 1549, '市立医院')
  mark(1080, 1549, '报亭街')
  mark(130, 1090, '面摊')
  mark(827, 848, '过街灯', -1)
  mark(1220, 840, '天桥')
  mark(busX, terminus, '东站', -1)
  mark(150, 110, '下穿通道')
  mark(1110, 650, '西塔', -1)
  mark(1290, 650, '东塔', -1)
  for (const [i, z] of stops.entries()) {
    mark(1560, z, lines[i], -1, '#165b51')
    if (i > 0) mark(360, z, lines[i] + '路雨水口')
  }
  if (s.done.length >= 2) mark(f.dog.x, f.dog.z, '犬', -1, '#965229')
  if (s.done.length >= 6) {
    g.fillStyle = '#ab4b22'
    g.fillRect(busX - 14, f.z - 23, 28, 46)
  }
  g.textAlign = 'right'
  g.fillStyle = '#433a30'
  g.fillText('北 ↑', 1612, 78)
  for (const q of [...(state.players || []).filter((q) => !q.out && q.id !== p.id), p]) {
    g.save()
    g.translate(q.x, q.z)
    g.rotate(-q.yaw)
    g.fillStyle = q === p ? '#14578b' : '#bf5229'
    g.beginPath()
    g.moveTo(0, -28)
    g.lineTo(-16, 16)
    g.lineTo(16, 16)
    g.fill()
    g.restore()
  }
  g.restore()
  return (
    '<div class="filemark">市内交通　／　11</div><h2>临时改线</h2><small>东站　→　榆湾　→　花圃　→　北堤</small><div class="clues">' +
    cityHint(s) +
    '</div>'
  )
}
