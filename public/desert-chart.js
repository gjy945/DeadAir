import { sites, shelters, signs, symbols, desertHint, desertStatus, ground } from './desert.js'
let base
function survey() {
  const c = document.createElement('canvas')
  c.width = c.height = 880
  const g = c.getContext('2d')
  g.fillStyle = '#e2d4ae'
  g.fillRect(0, 0, 880, 880)
  for (let z = 0; z < 1920; z += 5)
    for (let x = 0; x < 1920; x += 5) {
      const y = ground(x, z),
        h = Math.floor(y / 5)
      if (h === Math.floor(ground(x + 5, z) / 5) && h === Math.floor(ground(x, z + 5) / 5)) continue
      g.fillStyle = h % 2 ? '#bba47c' : '#cab890'
      g.fillRect(52 + x * 0.4, 52 + z * 0.4, 2, 2)
    }
  g.fillStyle = '#708f88'
  g.beginPath()
  g.ellipse(183, 346, 18, 13, 0, 0, 7)
  g.fill()
  g.fillStyle = '#524630'
  g.font = 'bold 26px monospace'
  g.fillText('46    沙漠玫瑰    /    北 ↑', 36, 39)
  for (const a of shelters) g.fillRect(49 + a.x * 0.4, 49 + a.z * 0.4, 6, 6)
  for (const a of sites) {
    const x = 52 + a.x * 0.4,
      z = 52 + a.z * 0.4
    g.beginPath()
    g.arc(x, z, 7, 0, 7)
    g.fill()
    g.font = 'bold 22px sans-serif'
    g.fillText(a.name, x + 12, z + 6)
  }
  return c
}
export function desertChart(el, state, p) {
  if (el.width !== 880 || el.height !== 880) el.width = el.height = 880
  const g = el.getContext('2d'),
    s = state.s,
    n = s.done.length,
    d = s.desert
  g.drawImage((base ??= survey()), 0, 0)
  for (const q of [...state.players.filter((q) => q.id !== p.id && !q.out), p]) {
    g.save()
    g.translate(52 + 0.4 * q.x, 52 + 0.4 * q.z)
    g.rotate(-q.yaw)
    g.fillStyle = q === p ? '#a33014' : '#254b7c'
    g.beginPath()
    g.moveTo(0, -15)
    g.lineTo(-9, 11)
    g.lineTo(9, 11)
    g.fill()
    g.restore()
  }
  g.fillStyle = '#412e20'
  g.font = '23px sans-serif'
  g.fillText('▪  残柱避风处     ' + desertStatus(s, p), 43, 853)
  const who = state.players.find((q) => q.id === d.carrier)
  const code = signs(s.nonce).map((i) => symbols[i])
  return (
    '<div class="filemark">考察队　／　46</div><h2>测绘图</h2><small>' +
    (who ? '持图人　' + who.name.replace(/[<>&]/g, '') : '南营地') +
    '</small><div class="clues">' +
    desertHint(s) +
    (n >= 4 ? '<br><br>拓片　' + code.join(' · ') : '') +
    (n === 2 ? '<br><br>大罐 ' + d.big + '/5　小罐 ' + d.small + '/3' : '') +
    '<br><br>夜里也要回石柱旁取暖。沙灵怕水，靠近时对准按 F。</div>'
  )
}
