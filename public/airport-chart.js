import { airportHint, halls, tag, walks, eastWest } from './airport.js'
export function airportChart(el, state, p) {
  if (el.width !== 880 || el.height !== 880) el.width = el.height = 880
  const g = el.getContext('2d'),
    s = state.s,
    f = s.airport,
    n = s.done.length
  g.save()
  g.fillStyle = '#dedacf'
  g.fillRect(0, 0, 880, 880)
  g.fillStyle = '#303832'
  g.fillRect(0, 0, 880, 69)
  g.fillStyle = '#e9c771'
  g.font = 'bold 26px monospace'
  g.fillText('36   永 恒 机 场     /     TRANSFER', 30, 46)
  g.translate(23, 105)
  g.scale(0.38, 0.38)
  for (const [a, b, c, d, y] of halls) {
    g.fillStyle = y ? '#927747' : '#476362'
    g.fillRect(a, c, b - a, d - c)
  }
  g.lineWidth = 6
  g.strokeStyle = '#fff2d6'
  for (const [a, b, m, dir, vertical] of walks) {
    g.save()
    g.translate(vertical ? m : (a + b) / 2, vertical ? (a + b) / 2 : m)
    g.rotate(vertical ? Math.PI / 2 : 0)
    g.scale(dir, 1)
    g.beginPath()
    g.moveTo(-36, 0)
    g.lineTo(35, 0)
    g.lineTo(22, -10)
    g.moveTo(35, 0)
    g.lineTo(22, 10)
    g.stroke()
    g.restore()
  }
  g.fillStyle = '#403f36'
  g.font = 'bold 43px sans-serif'
  g.textAlign = 'center'
  for (const [x, z, label] of [
    [180, 157, 'C 候机厅'],
    [1100, 122, 'M17'],
    [2020, 157, 'W 候机厅'],
    [236, 833, '西会面点'],
    [1100, 832, '换乘厅'],
    [1940, 833, '东会面点'],
    [150, 1398, '失物招领'],
    [243, 1602, '17 号转盘'],
    [550, 1432, '旅行社'],
    [1030, 1602, '值机'],
    [1206, 1442, '扶梯'],
    [1750, 395, '东休息室'],
    [451, 395, '西休息室'],
  ])
    g.fillText(label, x, z)
  for (const q of [...state.players.filter((q) => q.id !== p.id && !q.out), p]) {
    g.save()
    g.translate(q.x, q.z)
    g.rotate(-q.yaw)
    g.fillStyle = q === p ? '#b74120' : '#196997'
    g.beginPath()
    g.moveTo(0, -38)
    g.lineTo(-23, 24)
    g.lineTo(23, 24)
    g.fill()
    g.restore()
  }
  g.restore()
  g.fillStyle = '#312f28'
  g.font = '24px monospace'
  g.fillText('行李存根   /   ' + tag(f.bag), 51, 801)
  g.fillText(
    n < 3
      ? '17    ARRIVALS'
      : f.flight + '    ' + (n >= 8 ? 'M17    ' + Math.ceil(f.count) : eastWest[f.wing] + '廊'),
    462,
    801,
  )
  return (
    '<div class="filemark">后室旅行社　／　36</div><h2>中转图</h2><small>' +
    (n >= 3 ? '航班　' + f.flight : '行李　' + tag(f.bag)) +
    '</small><div class="clues">' +
    airportHint(s) +
    '</div>'
  )
}
