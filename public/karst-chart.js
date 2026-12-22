import { markers, along, axis, width, karstHint, forkSide, end, shaft } from './karst.js'
export function karstChart(el, state, p) {
  if (el.width !== 880 || el.height !== 880) el.width = el.height = 880
  const s = state.s,
    a = markers[s.done.length],
    c = el.getContext('2d'),
    d = along(p)
  c.fillStyle = '#202926'
  c.fillRect(0, 0, 880, 880)
  const txt = (str, x, y, color = '#e0d9b8', size = 21) => {
    c.font = size + 'px monospace'
    c.fillStyle = color
    c.fillText(str, x, y)
  }
  txt('08    第九大道    ／    实测断面', 40, 55, '#e5c784', 26)
  const x = (u) => 405 + (u - 128) * 5,
    y = (v) => 453 + (d - v) * 3
  c.save()
  c.beginPath()
  c.rect(25, 98, 830, 683)
  c.clip()
  c.strokeStyle = '#52605a'
  for (let n = 0; n <= end; n += 50) {
    if (Math.abs(n - d) > 125) continue
    c.beginPath()
    c.moveTo(25, y(n))
    c.lineTo(844, y(n))
    c.stroke()
    txt(n / 50 + ' 号', 33, y(n) - 8)
  }
  c.fillStyle = '#8d8b72'
  c.beginPath()
  for (let i = Math.max(-6, d - 126); i <= Math.min(d + 126, end); i++) c.lineTo(x(axis(i) - width(i)), y(i))
  for (let i = Math.min(d + 126, end); i >= Math.max(-6, d - 126); i--) c.lineTo(x(axis(i) + width(i)), y(i))
  c.fill()
  if (Math.abs(d - shaft) < 124) txt('↓ 64 m', x(axis(shaft)) + 48, y(shaft), '#fec073')
  for (const z of markers) if (Math.abs(d - z.d) < 126) txt(z.name, x(z.x) + 42, y(z.d), '#ffcc81')
  for (const q of state.players)
    if (!q.down && !q.out) {
      const u = x(q.x),
        v = y(along(q))
      c.beginPath()
      c.arc(u, v, 7, 0, Math.PI * 2)
      c.fillStyle = p.id === q.id ? '#ffce7b' : '#b7e8d6'
      c.fill()
      c.strokeStyle = c.fillStyle
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(u, v)
      c.lineTo(u - 22 * Math.sin(q.yaw), v - 22 * Math.cos(q.yaw))
      c.stroke()
    }
  c.restore()
  txt('前进 ↑     每格 50 米', 41, 836)
  const echo = s.done.length === 2 ? (forkSide(s.nonce) > 0 ? '右洞' : '左洞') + '有两次回声。' : ''
  const rows = state.players
    .map(
      (q) =>
        '<li><span>' +
        q.name.replace(/[<>&]/g, '') +
        '</span><span>' +
        (q.out ? '失联' : Math.round(along(q)) + ' 米') +
        '</span></li>',
    )
    .join('')
  return (
    '<div class="filemark">洞穴测绘　／　08</div><h2>' +
    a.name +
    '</h2><small>沿线里程 ' +
    a.d +
    ' 米</small><div class="clues">' +
    karstHint(s) +
    '<br><br>' +
    echo +
    '</div><ol class="divers">' +
    rows +
    '</ol>'
  )
}
