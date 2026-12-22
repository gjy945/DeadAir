import { C, TAU, shoreAt, posts, islandHint, directions, compass } from './island.js'
export function islandChart(el, state, p, map) {
  if (el.width !== 880 || el.height !== 880) el.width = el.height = 880
  const g = el.getContext('2d'),
    s = state.s,
    q = s.island,
    n = s.done.length
  const pt = (a) => [440 + (a.x - C) * 0.56, 441 + (a.z - C) * 0.56]
  const line = (a, b) => {
    g.beginPath()
    g.moveTo(...pt(a))
    g.lineTo(...pt(b))
    g.stroke()
  }
  g.fillStyle = '#314852'
  g.fillRect(0, 0, 880, 880)
  g.fillStyle = '#d0cbb0'
  g.beginPath()
  for (let i = 0; i < 600; i++) {
    const a = (i * TAU) / 600,
      r = shoreAt(a) * 0.56
    g.lineTo(440 + r * Math.sin(a), 441 + r * Math.cos(a))
  }
  g.fill()
  g.font = 'bold 23px serif'
  g.fillText('北 ↑　　　守塔人值班图', 24, 46)
  g.fillText('南滩　　97', 702, 854)
  g.lineWidth = 1.5
  for (const w of map.walls) {
    g.strokeStyle = '#655944'
    line({ x: w.x - w.nz * 7, z: w.z + w.nx * 7 }, { x: w.x + w.nz * 7, z: w.z - w.nx * 7 })
  }
  if (!q.ruined && q.time >= q.off) {
    g.beginPath()
    g.moveTo(440, 441)
    g.arc(440, 441, 380, Math.PI / 2 - q.angle - 0.061, Math.PI / 2 - q.angle + 0.061)
    g.fillStyle = '#fffbd9bc'
    g.fill()
  }
  g.strokeStyle = '#864636'
  g.setLineDash([4, 6])
  if (n > 0) line(posts[n - 1], posts[n])
  g.setLineDash([])
  for (const a of posts) {
    if ((a.i === 13 && n < 13) || (a.i === 12 && n === 13)) continue
    const [x, z] = pt(a)
    g.fillStyle = a.i === n ? '#982d21' : '#352e28'
    g.font = 'bold 21px serif'
    g.beginPath()
    g.arc(x, z, 5, 0, TAU)
    g.fill()
    g.fillText(a.name, x + 9, z + (a.i === 0 ? -9 : 4))
  }
  for (const v of state.players.filter((a) => !a.out)) {
    g.save()
    g.translate(...pt(v))
    g.rotate(-v.yaw)
    g.fillStyle = v.id === p.id ? '#c44a30' : '#255f83'
    g.beginPath()
    g.moveTo(0, -12)
    g.lineTo(-7, 8)
    g.lineTo(7, 8)
    g.fill()
    g.restore()
  }
  const holder = state.players.find((v) => v.id === q.carrier && !v.out)
  return (
    '<div class="filemark">灯塔值班室　／　97</div><h2>' +
    posts[n].name +
    '</h2><small>电台　' +
    (holder ? holder.name.replace(/[<>&]/g, '') : '南滩') +
    '</small><div class="clues">' +
    islandHint(s) +
    (n === 8 ? ' 墓碑上刻着「' + directions[compass(s.nonce)] + '」。' : '') +
    '<br><br>图上的短线是石墙。背着灯塔那一面能躲光。<br><br>拿电台的人到了，附近的人就能接手。</div>'
  )
}
