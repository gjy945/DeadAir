import { goals, along, axis, width, fork, springHint, low } from './springs.js'
export function springChart(el, state, p) {
  if (el.width !== 880 || el.height !== 880) el.width = el.height = 880
  const c = el.getContext('2d'),
    s = state.s,
    d = along(p),
    a = goals[s.done.length]
  c.fillStyle = '#193335'
  c.fillRect(0, 0, 880, 880)
  const text = (t, x, y, size = 20, col = '#dfd6ad') => {
    c.font = size + 'px monospace'
    c.fillStyle = col
    c.fillText(t, x, y)
  }
  const x = (u) => 440 + (u - p.x) * 5,
    y = (v) => 454 + 2.2 * (d - v)
  text('27    岩体泉　　／　　水文勘察记录', 40, 52, 26)
  c.save()
  c.beginPath()
  c.rect(24, 88, 832, 716)
  c.clip()
  for (let i = Math.floor(d) - 176; i < d + 176; i++) {
    if (i < -6 || i > 3275) continue
    const r = width(i),
      a = axis(i),
      f = fork(i)
    c.fillStyle = low(i) > 0.7 ? '#865540' : i > 2690 ? '#27383c' : '#406765'
    c.fillRect(x(a - r), y(i), 10 * r, 3)
    if (f) {
      c.fillStyle = '#193335'
      c.fillRect(x(a - f), y(i), 10 * f, 3)
    }
    if (i % 50 === 0) text(i + ' m', 38, y(i))
  }
  for (const o of goals) {
    if (o.d < 28 && o !== a) continue
    text(o.name, x(o.x) + 13, y(o.d) - 15, 19, a === o ? '#fff2b2' : '#b5c2b0')
  }
  for (const q of state.players)
    if (!q.out) {
      const cx = x(q.x),
        cy = y(along(q))
      c.fillStyle = q.id === p.id ? '#fcdf86' : '#9bffec'
      c.beginPath()
      c.arc(cx, cy, 7, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = c.fillStyle
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(cx, cy)
      c.lineTo(cx - 22 * Math.sin(q.yaw), cy - 22 * Math.cos(q.yaw))
      c.stroke()
    }
  c.restore()
  text('上游 ↑　　棕色为低洞　　原泉 32.2 °C', 34, 848)
  const rows = state.players
    .map(
      (q) =>
        '<li><span>' +
        q.name.replace(/[<>&]/g, '') +
        '</span><span>' +
        (q.out ? '已离开' : Math.round(along(q)) + ' 米') +
        '</span></li>',
    )
    .join('')
  const q = s.springs.probe
  const note = [
    '纸页粘在一块了，水印只有半个手掌大。',
    '10 月 17 日　水温 32.2 度。小刘去擦镜头，毛巾晾在老地方。',
    '底片右边有条绳子。绳子是往上绷紧的。',
    '小刘记得，那天两股水摸起来不一样热。',
    '铁壶底朝上，刻着一个歪歪扭扭的 33。',
    '壶里多了一截胶片。举起来看，是我刚才踩过的那块石头。',
    '随身听只剩气声。听到第六秒，有人轻轻拧开了盖子。',
    '刚才的水声隔着石头传过来。这一头听，像是在烧水。',
    '护目镜上有两道白印，擦掉以后，水面上也有。',
    '绳结是今天早上我教小刘打的。他说他还没学会。',
    '这张拍到了我的背。拿相机的明明是我。',
    '底片上，洞口还在。把照片放下，什么都没有了。',
    '耳朵贴到地上的时候，听见瓷勺碰了一下杯沿。',
    '10 月 17 日　小刘回来过，杯子洗了，毛巾没拿。',
  ][a.n]
  return (
    '<div class="filemark">值班簿　／　27</div><h2>' +
    a.name +
    '</h2><small>沿线里程 ' +
    a.d +
    ' 米</small><div class="clues">' +
    note +
    '<br><br>' +
    springHint(s) +
    (q ? '<br><br>上次测温　' + Math.round(q.d) + ' 米　' + q.degrees.toFixed(1) + ' °C' : '') +
    '</div><ol class="divers">' +
    rows +
    '</ol>'
  )
}
