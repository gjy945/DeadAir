import { sites, shore, coastHint, vessel, vessels, winding } from './coast.js'
// Two overlapping strips keep both the inland path and the waterline legible.
export function coastChart(el, state, p) {
  if (el.width !== 880 || el.height !== 880) el.width = el.height = 880
  const g = el.getContext('2d'),
    s = state.s,
    n = s.done.length
  g.fillStyle = '#e4d7b6'
  g.fillRect(0, 0, 880, 880)
  g.fillStyle = '#42382f'
  g.font = 'bold 28px serif'
  g.fillText('沿海航标图　　　　48　／　南 ↑', 36, 48)
  for (let h = 0; h < 2; h++) {
    const x = (a) => 36 + (a.x - 1450 * h) * 0.51,
      z = (a) => h * 390 + 112 + (a.z - 200) * 0.62
    g.save()
    g.beginPath()
    g.rect(30, 70 + h * 390, 820, 380)
    g.clip()
    g.fillStyle = '#759286'
    g.fillRect(30, 70 + h * 390, 820, 380)
    for (const [d, col] of [
      [0, '#e8debd'],
      [200, '#aeb596'],
    ]) {
      g.fillStyle = col
      g.beginPath()
      for (let i = h * 1450 - 60; i <= h * 1450 + 1660; i += 5) g.lineTo(x({ x: i }), z({ z: shore(i) + d }))
      g.lineTo(900, h * 390 + 490)
      g.lineTo(0, h * 390 + 490)
      g.fill()
    }
    g.strokeStyle = '#44362122'
    for (let u = 36; u < 880; u += 51) {
      g.beginPath()
      g.moveTo(u, h * 390 + 70)
      g.lineTo(u, h * 390 + 450)
      g.stroke()
    }
    for (const a of sites) {
      g.fillStyle = a.i < n ? '#615e51' : '#312a20'
      g.beginPath()
      g.arc(x(a), z(a), 5, 0, 7)
      g.fill()
      g.font = 'bold 21px sans-serif'
      if (x(a) > 30 && x(a) < 850)
        g.fillText(
          a.name,
          Math.max(36, Math.min(842 - g.measureText(a.name).width, x(a) - 33)),
          z(a) + (a.i < 6 ? -18 : 28),
        )
    }
    for (const q of [...state.players.filter((a) => !a.out && a.id !== p.id), p]) {
      g.save()
      g.translate(x(q), z(q))
      g.fillStyle = q.id === p.id ? '#912e19' : '#124465'
      g.font = 'bold 18px sans-serif'
      g.fillText(q.name || '', 11, 1)
      g.rotate(-q.yaw)
      g.beginPath()
      g.moveTo(0, -13)
      g.lineTo(-8, 9)
      g.lineTo(8, 9)
      g.fill()
      g.restore()
    }
    g.restore()
  }
  g.fillStyle = '#473b30'
  g.font = '19px monospace'
  g.fillText('上图右端接下图左端　　　每格 100 米　　　海侧为南', 36, 864)
  const carrier = state.players.find((a) => a.id === s.coast.carrier && !a.out)
  return (
    '<div class="filemark">海岸电台　／　48</div><h2>' +
    sites[n].name +
    '</h2><small>' +
    (carrier ? '持图人　' + carrier.name.replace(/[<>&]/g, '') : '小艇') +
    '</small><div class="clues">' +
    coastHint(s) +
    (n === 9
      ? '<br><br>带盘　' +
        winding(s.nonce)
          .map((k) => (k ? '右' : '左'))
          .join('　')
      : '') +
    (n === 10 ? '<br><br>呼号　' + vessels[vessel(s.nonce)] : '') +
    '<br><br>持图人到场后，附近的队友也能操作。</div>'
  )
}
