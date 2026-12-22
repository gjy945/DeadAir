import { aerieHint, landmarks, leaves } from './aerie.js'
export function aerieChart(el, state, p, map) {
  if (el.width !== 720 || el.height !== 920) {
    el.width = 720
    el.height = 920
  }
  const g = el.getContext('2d'),
    s = state.s,
    n = s.done.length
  g.fillStyle = '#dbd6b9'
  g.fillRect(0, 0, 720, 920)
  g.fillStyle = '#3d493f'
  g.font = 'bold 24px sans-serif'
  g.fillText('六十三号　　栈道测绘图', 39, 48)
  g.font = '17px monospace'
  g.fillText('北 ↑', 626, 48)
  const x = (a) => a.x * 0.41 - 28,
    y = (a) => a.z * 0.289 + 24
  g.strokeStyle = '#6c695529'
  g.lineWidth = 1
  for (let i = 0; i < 21; i++) {
    g.beginPath()
    g.moveTo(19, 68 + i * 40)
    g.lineTo(700, 68 + i * 40)
    g.stroke()
  }
  for (let i = 0; i < 18; i++) {
    g.beginPath()
    g.moveTo(19 + i * 40, 68)
    g.lineTo(19 + i * 40, 874)
    g.stroke()
  }
  for (const { start: a, end: b } of map.walks) {
    g.strokeStyle = a.baseY < 105 ? '#657977' : '#695844'
    g.lineWidth = 3.35
    g.beginPath()
    g.moveTo(x(a), y(a))
    g.lineTo(x(b), y(b))
    g.stroke()
  }
  const sites = landmarks(s.nonce)
  sites.splice(1, 1, { ...sites[1], x: 780 })
  sites.push({ ...sites[1], x: 1380 })
  const labels = ['长椅', '西听台', '云梯', '观藤台', '三块板', '转桥', '横杆', '水声', '断头桥', '东听台']
  sites.forEach((a, i) => {
    g.fillStyle = '#54372d'
    g.font = 'bold 20px sans-serif'
    g.fillText(labels[i], x(a) + (i === 3 ? -70 : 13), y(a) + 6)
    g.beginPath()
    g.arc(x(a), y(a), 5.5, 0, 7)
    g.fill()
  })
  for (const a of [...state.players.filter((a) => a.id !== p.id && !a.out), p]) {
    g.save()
    g.translate(x(a), y(a))
    g.rotate(Math.atan2(-Math.sin(a.yaw) * 0.41, Math.cos(a.yaw) * 0.289))
    g.beginPath()
    g.moveTo(0, -15)
    g.lineTo(8, 10)
    g.lineTo(0, 6)
    g.lineTo(-8, 10)
    g.closePath()
    g.fillStyle = a.id === p.id ? '#9c2820' : '#154873'
    g.strokeStyle = '#faf0d5'
    g.lineWidth = 2
    g.stroke()
    g.fill()
    g.restore()
  }
  g.fillStyle = '#454438'
  g.font = '17px monospace'
  g.fillText('桥下无底　　气温 18°C', 34, 896)
  return (
    '<div class="filemark">手记　／　63</div><h2>云上栈道</h2><div class="clues">' +
    aerieHint(s) +
    (n === 4 && Math.hypot(p.x - 960, p.z - 1620) < 22
      ? '<br><br>木纹里的刻痕　' + leaves(s.nonce).join('　')
      : '') +
    '</div>'
  )
}
