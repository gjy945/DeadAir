import { stations, route, iceNode, summitHint, summitStatus, channel, protectedRock } from './summit.js'

let paper
function topo() {
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 920
  const g = canvas.getContext('2d')
  g.fillStyle = '#dadbd1'
  g.fillRect(0, 0, 720, 920)
  g.font = 'bold 22px monospace'
  g.fillStyle = '#263d49'
  g.fillText('09 搜寻队   /   北坡记录                     N ↑', 32, 40)
  g.save()
  g.translate(30, 56)
  g.strokeStyle = '#798a8733'
  for (let i = 0; i < 21; i++) {
    g.beginPath()
    g.moveTo(0, i * 40)
    g.lineTo(660, i * 40)
    g.stroke()
  }
  for (let i = 0; i < 17; i++) {
    g.beginPath()
    g.moveTo(i * 40, 0)
    g.lineTo(i * 40, 810)
    g.stroke()
  }
  for (let z = 0; z < 3456; z += 7)
    for (let x = 0; x < 1728; x += 5) {
      const h = Math.floor(iceNode(x, z) / 30)
      if (h === Math.floor(iceNode(x + 5, z) / 30) && h === Math.floor(iceNode(x, z + 7) / 30)) continue
      g.fillStyle = h % 5 ? '#98a5a1' : '#748e8b'
      g.fillRect(x * 0.38, z * 0.23, 2, 1.78)
    }
  g.strokeStyle = '#7a4038'
  g.lineWidth = 2
  g.setLineDash([9, 6])
  g.beginPath()
  for (const a of route) g.lineTo(a.x * 0.38, a.z * 0.23)
  g.stroke()
  for (const a of stations) {
    const x = a.x * 0.38,
      y = a.z * 0.23
    g.fillStyle = '#4e3934'
    g.beginPath()
    g.arc(x, y, 5, 0, 7)
    g.fill()
    g.font = 'bold 21px sans-serif'
    g.fillText(a.name, x + (a.x >= 800 ? 17 : -91), y + 6)
  }
  g.restore()
  return canvas
}
export function summitChart(el, state, p) {
  if (el.width !== 720 || el.height !== 920) {
    el.width = 720
    el.height = 920
  }
  const g = el.getContext('2d'),
    s = state.s,
    q = s.summit,
    n = s.done.length
  g.drawImage((paper ??= topo()), 0, 0)
  for (const a of [...state.players.filter((a) => a.id !== p.id && !a.out), p]) {
    g.save()
    g.translate(30 + a.x * 0.38, 56 + a.z * 0.23)
    g.rotate(Math.atan2(-Math.sin(a.yaw) * 0.38, Math.cos(a.yaw) * 0.23))
    g.fillStyle = a.id === p.id ? '#ab2e20' : '#164c78'
    g.beginPath()
    g.moveTo(0, -14)
    g.lineTo(8, 9)
    g.lineTo(0, 5)
    g.lineTo(-8, 9)
    g.fill()
    g.restore()
  }
  g.font = 'bold 21px monospace'
  g.fillStyle = '#293e45'
  g.fillText(summitStatus(s, p), 32, 891)
  const holder = state.players.find((a) => a.id === q.carrier)
  const message = n === 3 && protectedRock(p) ? '已在巨石背面。等雪过去再走。' : summitHint(s)
  return (
    '<div class="filemark">北坡　／　93</div><h2>搜寻队路线</h2><small>' +
    (holder ? '接收机　' + holder.name.replace(/[<>&]/g, '') : '林线') +
    '</small><div class="clues">' +
    message +
    (n >= 5 ? '<br><br>频率牌　' + channel(s.nonce) : '') +
    '<br><br>虚线是旧路线。按雪杆辨认方向，跟紧拿接收机的人。</div>'
  )
}
