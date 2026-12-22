import { C, courtHint, floorNo, names, hour, print } from './court.js'
export function courtChart(el, state, p, map) {
  if (el.width !== 800 || el.height !== 880) {
    el.width = 800
    el.height = 880
  }
  const g = el.getContext('2d'),
    s = state.s,
    q = s.court,
    n = s.done.length,
    f = floorNo(p),
    fl = map.floors[f]
  const x = (a) => 400 + (a.x - C) * 3.16,
    z = (a) => 435 + (a.z - C) * 3.16
  g.fillStyle = '#d1cfb9'
  g.fillRect(0, 0, 800, 880)
  g.fillStyle = '#303c35'
  g.font = 'bold 27px sans-serif'
  g.fillText('住院部　' + (f + 1) + ' 层　' + names[f], 28, 45)
  g.font = '19px sans-serif'
  g.fillText('北 ↑', 716, 42)
  g.strokeStyle = '#52452d18'
  for (let i = 0; i < 39; i++) {
    g.beginPath()
    g.moveTo(10, 65 + i * 20)
    g.lineTo(790, 65 + i * 20)
    g.stroke()
    g.beginPath()
    g.moveTo(20 + i * 20, 65)
    g.lineTo(20 + i * 20, 820)
    g.stroke()
  }
  g.fillStyle = '#7f8b74'
  g.fillRect(318, 353, 164, 164)
  g.fillStyle = '#e8e6d9'
  for (const c of fl.cells.values()) g.fillRect(x(c) - 6.45, z(c) - 6.45, 12.9, 12.9)
  if (fl.cut) {
    g.fillStyle = '#bc876c'
    for (const c of fl.cut.cut.slice(1, -1)) g.fillRect(x(c) - 6.45, z(c) - 6.45, 12.9, 12.9)
    g.font = '17px sans-serif'
    g.fillText('褐色通道贴着窗，靠中间走。', 35, 791)
  }
  g.strokeStyle = '#383329'
  g.lineWidth = 1.45
  for (const c of fl.cells.values())
    for (const [i, j] of c.edges) {
      g.beginPath()
      g.moveTo(x(c) + 6.32 * (i - j), z(c) + 6.32 * (j + i))
      g.lineTo(x(c) + 6.32 * (i + j), z(c) + 6.32 * (j - i))
      g.stroke()
    }
  for (const b of map.bridges) if (b.baseY === f * 4) g.fillRect(315, z(b) - 5, 170, 10)
  g.fillStyle = '#574835'
  g.font = 'bold 15px sans-serif'
  g.fillText('中 庭', 381, 440)
  for (let k = 0; k < 10; k++) g.fillRect(381 + k * 4, 517, 2, 13)
  g.fillText('楼梯', 382, 548)
  for (const o of map.items) {
    if (o.baseY !== f * 4 || o.k !== 0 || o.action === 'photo' || (o.action === 'camera' && n > 0)) continue
    const label = {
      door: '木门',
      camera: '摄像机',
      tape: '录音室',
      phone: '值班台',
      clock: '取景架',
      dial: '墙钟',
      cart: '病床',
      switch: '暗房',
      bath: '药槽',
      expose: '脚架',
      print: '照片墙',
      project: '放映机',
      exit: '南窗',
    }[o.action]
    g.fillStyle = '#723d2c'
    g.fillRect(x(o) - 3, z(o) - 3, 6, 6)
    g.fillText(label, x(o) + (o.action === 'switch' ? -46 : 6), z(o) + (o.action === 'door' ? 20 : 5))
  }
  for (const a of [...state.players.filter((a) => a.id !== p.id && !a.out), p]) {
    if (floorNo(a) !== f) continue
    g.save()
    g.translate(x(a), z(a))
    g.rotate(-a.yaw)
    g.beginPath()
    g.moveTo(0, -12)
    g.lineTo(7, 8)
    g.lineTo(0, 5)
    g.lineTo(-7, 8)
    g.closePath()
    g.fillStyle = a.id === p.id ? '#af2824' : '#254f8b'
    g.fill()
    g.strokeStyle = '#faf6e8'
    g.stroke()
    g.restore()
  }
  g.fillStyle = '#41433d'
  g.font = '17px sans-serif'
  const crew = state.players
    .filter((a) => !a.out)
    .map((a) => (q.carrier === a.id ? '● ' : '') + a.name + '  ' + (floorNo(a) + 1) + '楼')
  g.fillText(crew.join('　'), 24, 844, 750)
  return (
    '<div class="filemark">病区平面图　／　188</div><h2>' +
    names[f] +
    '</h2><div class="clues">' +
    courtHint(s) +
    (n === 5 ? '<br>照片里的钟　' + hour(s.nonce) + ' 点<br>当前时针　' + q.dial + ' 点' : '') +
    (n === 10 ? '<br>底片　' + ['远山', '海边', '倒过来的海'][print(s.nonce)] : '') +
    (state.players.length > 1 ? '<br><br>● 带着摄像机，靠近可交接' : '') +
    '</div>'
  )
}
