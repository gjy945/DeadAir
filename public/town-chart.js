import { homes, roads, spine, townHint } from './town.js'
export function townChart(el, state, p) {
  if (el.width !== 880 || el.height !== 880) el.width = el.height = 880
  const g = el.getContext('2d'),
    f = state.s.town
  g.save()
  g.fillStyle = '#d6ccac'
  g.fillRect(0, 0, 880, 880)
  g.translate(91, 16)
  g.scale(0.49, 0.49)
  g.strokeStyle = '#887559'
  g.lineWidth = 6
  for (const r of roads) {
    g.beginPath()
    for (const pt of r) g.lineTo(...pt)
    g.stroke()
  }
  g.beginPath()
  for (let z = 560; z >= 240; z--) g.lineTo(spine(z), z)
  g.stroke()
  g.fillStyle = '#6b5341'
  for (const [x, z] of homes) g.fillRect(x - 8, z - 8, 16, 16)
  g.font = 'bold 32px sans-serif'
  for (const [x, z, name] of [
    [702, 1590, '水池'],
    [220, 1440, '琴房'],
    [1190, 1416, '录音间'],
    [205, 1014, '摄影台'],
    [1132, 805, '水塔'],
    [702, 560, '桥头'],
    [702, 190, '城堡'],
  ]) {
    g.fillStyle = '#9b462b'
    g.beginPath()
    g.arc(x, z, 11, 0, 7)
    g.fill()
    g.fillStyle = '#372f2b'
    g.fillText(name, x + 18, z - 15)
  }
  g.font = '26px sans-serif'
  g.fillText('北 ↑', 6, 92)
  g.fillText('住宅  ▪    夜间关灯，躲进衣柜', -68, 1680)
  if (p.z < 247 && p.baseY > 100) {
    g.fillStyle = '#bfb393'
    g.fillRect(888, 22, 477, 474)
    g.fillStyle = '#4e3c29'
    g.font = '24px sans-serif'
    for (const [x, z, label] of [
      [679, 197, '木马'],
      [727, 195, '钟'],
      [718, 157, '布景'],
      [702, 138, '王座'],
      [702, 118, '红幕'],
    ])
      g.fillText(label, 1120 + (x - 702) * 4, 44 + (z - 110) * 3)
  }
  for (const q of [...(state.players || []).filter((q) => !q.out && q.id !== p.id), p]) {
    const local = p.z < 247 && p.baseY > 100 && q.baseY > 100
    g.save()
    g.translate(local ? 1120 + (q.x - 702) * 4 : q.x, local ? 44 + (q.z - 110) * 3 : q.z)
    g.rotate(-q.yaw)
    g.fillStyle = q === p ? '#17535c' : '#995b36'
    g.beginPath()
    g.moveTo(0, -25)
    g.lineTo(-14, 14)
    g.lineTo(14, 14)
    g.fill()
    g.restore()
  }
  g.restore()
  return (
    '<div class="filemark">星期四　／　94</div><h2>外景通告单</h2><small>' +
    (f.night ? '停机　木偶离开了橱窗' : '日景　音乐响着的时候可以走动') +
    '</small><div class="clues">' +
    townHint(state.s) +
    '</div>'
  )
}
