import { routes, items, stations, dist, sewerHint, crest, echoText, pocket } from './sewer.js'
export function sewerChart(el, state, p) {
  if (el.width !== 880 || el.height !== 880) el.width = el.height = 880
  const c = el.getContext('2d'),
    s = state.s,
    q = s.sewer,
    n = s.done.length
  const X = (x) => x * 1.8 - 6,
    Y = (z) => z * 1.8 + 46
  c.fillStyle = '#18272b'
  c.fillRect(0, 0, 880, 880)
  const label = (str, x, y, color = '#beb99d', size = 18) => {
    c.font = size + 'px monospace'
    c.fillStyle = color
    c.fillText(str, x, y)
  }
  label('市政排水　／　三号溢流口　　　1998.10', 32, 38, '#e6d9a7', 23)
  c.strokeStyle = '#263639'
  c.lineWidth = 1
  for (let j = 0; j < 22; j++) {
    c.beginPath()
    c.moveTo(20, 60 + j * 36)
    c.lineTo(860, 60 + j * 36)
    c.moveTo(60 + j * 36, 58)
    c.lineTo(60 + j * 36, 834)
    c.stroke()
  }
  for (const size of [9, 4]) {
    c.lineWidth = size
    c.strokeStyle = size > 5 ? '#929687' : '#233839'
    for (const route of routes) {
      c.beginPath()
      for (const [i, j] of route) c.lineTo(X(i * 4), Y(j * 4))
      c.stroke()
    }
  }
  for (const o of items) {
    if (
      o.id === 19 ||
      o.id === 17 ||
      (o.n === 5 && o.x !== pocket(s) * 4) ||
      (o.n === 1 && n > 1 && o.id !== q.tool)
    )
      continue
    const x = X(o.x),
      y = Y(o.z),
      color = o.n === n ? '#ffcb79' : o.n < n ? '#74917c' : '#98a09a'
    c.fillStyle = color
    c.fillRect(x - 5, y - 5, 10, 10)
    // The return valves and shaft are only three metres apart.
    if (o.n === 14) label(o.name, x - 71, y + 17, color)
    else label(o.name, x + (o.x > 410 ? -73 : 8), y - 7, color)
  }
  if (q.tap?.until > q.time) {
    c.strokeStyle = '#d4ab61'
    c.lineWidth = 2
    c.beginPath()
    c.arc(X(q.tap.x), Y(q.tap.z), 11, 0, Math.PI * 2)
    c.stroke()
  }
  for (const a of state.players) {
    if (a.out) continue
    const x = X(a.x),
      y = Y(a.z),
      mine = a.id === p.id
    c.save()
    c.translate(x, y)
    c.rotate(-a.yaw)
    c.fillStyle = mine ? '#fee9b7' : '#71ddd4'
    c.beginPath()
    c.moveTo(0, -15)
    c.lineTo(-7, 8)
    c.lineTo(0, 4)
    c.lineTo(7, 8)
    c.fill()
    c.restore()
    if (!mine) label(a.name, x + 6, y + 19, '#71ddd4', 15)
  }
  label('上北下南　　水位 ' + (crest(q.time) ? '高' : '低') + '　　　空心圆为敲击处', 34, 855)
  const row = state.players
    .map(
      (a) =>
        '<li><span>' +
        a.name.replace(/[<>&]/g, '') +
        '</span><span>' +
        (a.out ? '已离开' : Math.round(dist(a, p)) + ' 米') +
        '</span></li>',
    )
    .join('')
  const line = n === 7 && q.echoUntil > q.time ? echoText(s) : '井底没灯。见到笑脸就关手电，低头等它走。'
  return (
    '<div class="filemark">排水班　／　34</div><h2>' +
    stations[n].name +
    '</h2><div class="clues">' +
    sewerHint(s) +
    '<br><br>' +
    line +
    '<br><br>水不能喝。有人把封好的瓶子放在石台上。<br>G 敲管，能把尸鼠引到前面。</div><ol class="divers">' +
    row +
    '</ol>'
  )
}
