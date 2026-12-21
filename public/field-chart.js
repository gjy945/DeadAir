import {
  fieldSites,
  fieldTracks,
  ponds,
  treeRows,
  fieldHint,
  windSpeed,
  cardinal,
  boxName,
  positionAt,
} from './harvest.js'
import { esc } from './text.js'

export function farmChart(el, state, p) {
  if (el.width !== 880 || el.height !== 880) el.width = el.height = 880
  const g = el.getContext('2d'),
    s = state.s,
    f = s.farm
  g.save()
  g.fillStyle = '#d7cbae'
  g.fillRect(0, 0, 880, 880)
  g.translate(27, 27)
  g.scale(0.66, 0.66)
  const stroke = (path, color, width) => {
    g.beginPath()
    for (const [x, z] of path) g.lineTo(x, z)
    g.strokeStyle = color
    g.lineWidth = width
    g.stroke()
  }
  for (let i = 0; i <= 1200; i += 100) {
    stroke(
      [
        [i, 0],
        [i, 1248],
      ],
      '#7c6b5627',
      1,
    )
    stroke(
      [
        [0, i],
        [1248, i],
      ],
      '#7c6b5627',
      1,
    )
  }
  g.fillStyle = '#7a9693'
  for (const [x, z, a, b] of ponds) {
    g.beginPath()
    g.ellipse(x, z, a, b, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.setLineDash([8, 5])
  for (const [x, z, u, v] of treeRows)
    stroke(
      [
        [x, z],
        [u, v],
      ],
      '#61704c9e',
      8,
    )
  g.setLineDash([])
  for (const road of fieldTracks) {
    stroke(road, '#7b6c57', 7)
    stroke(road, '#f1e3be', 3.5)
  }
  g.font = 'bold 28px sans-serif'
  g.strokeStyle = '#d7cbae'
  g.lineWidth = 8
  for (const { x, z, n, name } of fieldSites.slice(0, 8)) {
    g.fillStyle = s.done.includes(n) ? '#657360' : '#393a2c'
    g.fillRect(x - 9, z - 9, 18, 18)
    const label = n === 8 ? '放映台 · 白幕' : name
    const u = x + (x > 960 || n === 8 ? -g.measureText(label).width - 22 : 20)
    g.strokeText(label, u, z - 14)
    g.fillText(label, u, z - 14)
  }
  g.fillText('↑ 北', 1098, 98)
  g.font = '21px monospace'
  g.fillText('200 m', 135, 1176)
  stroke(
    [
      [74, 1186],
      [274, 1186],
    ],
    '#393a2c',
    4,
  )
  for (const q of state.players) {
    if (!q.ready || q.out) continue
    g.save()
    g.translate(q.x, q.z)
    g.fillStyle = q.id === p.id ? '#9c3225' : '#185960'
    if (q.id !== p.id) {
      g.strokeText(q.name, 17, 25)
      g.fillText(q.name, 17, 25)
    }
    g.rotate(-q.yaw)
    g.beginPath()
    g.moveTo(0, -26)
    g.lineTo(14, 14)
    g.lineTo(0, 7)
    g.lineTo(-14, 14)
    g.closePath()
    g.stroke()
    g.fill()
    g.restore()
  }
  g.restore()
  const carrier = state.players.find((q) => q.id === f.carrier)
  const where = carrier
    ? carrier.id === p.id
      ? '随身'
      : esc(carrier.name)
    : s.done.length && s.done.length < 8
      ? positionAt(s, s.done.length).name
      : ''
  const note = where ? boxName(s) + '　／　' + where : ''
  const weather =
    s.done.length === 2
      ? '尾翼朝' + cardinal[f.vane]
      : s.done.length === 5
        ? f.dry
          ? '正在收卷'
          : windSpeed(state.t) > 0.48
            ? '风急'
            : '微风'
        : ''
  return (
    '<div class="filemark">北渠农场　／　10</div><h2>放映队路线图</h2><small>' +
    [note, weather].filter(Boolean).join('　') +
    '</small><div class="clues">' +
    fieldHint(s) +
    '</div>'
  )
}
