import { plantPainters } from './plant-art.js'
import { pulses } from './clinic.js'
import { pad } from './cases.js'
import { outcomes } from './workbench.js'
export const tones = {
  film: '#ffbb75',
  lock: '#84e3ee',
  ecg: '#90ecb1',
  registry: '#f2c189',
  grid: '#d9ee85',
  lot: '#f5af52',
  archive: '#e1c49a',
  steam: '#ffad74',
  stage: '#f8d199',
  sonar: '#8bd4c3',
}
export function tools(c) {
  function rect(x, y, w, h, col) {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  function border(x, y, w, h, col, wid = 1) {
    c.strokeStyle = col
    c.lineWidth = wid
    c.strokeRect(x, y, w, h)
  }
  function text(value, x, y, size, color, align = 'left', weight = 500, width = 940) {
    c.fillStyle = color
    c.textAlign = align
    c.font = weight + ' ' + size + 'px "Courier New","Noto Sans CJK SC","Microsoft Yahei",sans-serif'
    c.fillText(String(value), x, y, width)
  }
  function line(x, y, u, v, color, width = 2) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
  }
  function dot(x, y, r, color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  return { c, rect, text, line, border, dot }
}
export function photoFor(task, load) {
  const im = new Image()
  im.onload = load
  im.src = '/prints/' + task.idx + '-' + task.no + '.jpg'
  return im
}
function film({ c, rect, text, line, border }, a, task, t, im) {
  rect(0, 0, 960, 480, '#191510')
  for (let i = 0; i < 23; i++) for (const y of [10, 425]) rect(19 + i * 41, y, 24, 16, '#b1a07d')
  c.save()
  c.beginPath()
  c.rect(31, 36, 898, 377)
  c.clip()
  const layer = (ink, overlay) => {
    c.save()
    c.translate(480 + (overlay ? a.x * 21 : 0), 224 + (overlay ? a.y * 18 : 0))
    if (overlay) {
      c.rotate(a.angle * 0.067)
      if (a.flip) c.scale(-1, 1)
    }
    if (im?.naturalWidth) {
      c.filter = 'grayscale(100%) contrast(120%)'
      c.drawImage(im, -351, -184, 702, 368)
      c.filter = 'none'
    } else rect(-351, -184, 702, 368, '#525252')
    rect(-351, -184, 702, 368, ink + '49')
    border(-351, -184, 702, 368, ink, 3)
    for (const [x, y] of [
      [-300, -137],
      [264, 135],
      [112, -105],
    ]) {
      line(x - 17, y, x + 17, y, ink, 3)
      line(x, y - 17, x, y + 17, ink, 3)
      border(x - 11, y - 11, 22, 22, ink, 1)
    }
    text('T−' + pad(task.no + 1) + ' / K', -313, 152, 23, ink)
    c.restore()
  }
  layer('#47e7ed', false)
  c.globalAlpha = 0.63
  c.globalCompositeOperation = 'screen'
  layer('#ff4b37', true)
  c.restore()
  text('← →  送片    ↑ ↓  升降    Q E  旋转    1  翻面', 40, 471, 19, '#d5ba8b')
  text(
    a.flip ? '乳剂面朝下' : a.reverse ? '反向卷轴' : a.skew ? '斜轨联动' : '正向卷轴',
    911,
    471,
    20,
    '#ffc982',
    'right',
  )
}
function lock({ c, rect, text, line, border }, a, task, t) {
  rect(0, 0, 960, 480, '#132832')
  text(
    a.oneWay
      ? '止回阀已锁定   1 → 2 → 3 → 1'
      : a.step
        ? '限流阀   每次最多 ' + a.step + ' 格'
        : '自由连通   满水自动闭阀',
    43,
    45,
    24,
    '#b2e6de',
  )
  for (let k = 0; k < 3; k++) {
    const x = 84 + 303 * k,
      w = 185,
      y = 373,
      step = 274 / a.cap[k],
      accent = a.from === k ? '#ffcf78' : '#7eacb4'
    rect(x, 83, w, 292, '#091a22')
    const h = step * a.water[k],
      g = c.createLinearGradient(0, y - h, 0, y)
    g.addColorStop(0, '#59ced2')
    g.addColorStop(1, '#125579')
    if (h > 0) {
      rect(x + 4, y - h, w - 8, h, g)
      for (let j = 0; j < w - 8; j++) rect(x + 4 + j, y - h + Math.sin(t * 3 + j * 0.07) * 1.8, 1, 3, '#93eef8')
    }
    border(x, 83, w, 292, accent, 4)
    for (let j = 0; j <= a.cap[k]; j++) {
      line(x, y - j * step, x + 20, y - j * step, '#c3e1e3', 2)
      text(j, x - 11, y - j * step + 7, 17, accent, 'right')
    }
    const goal = y - step * a.target[k]
    c.setLineDash([11, 5])
    line(x - 1, goal, x + w + 5, goal, 'white', 4)
    c.setLineDash([])
    text('▸', x - 9, goal + 10, 26, 'white', 'right')
    text(k + 1 + '   ' + a.water[k] + ' / ' + a.cap[k], x + w / 2, 415, 29, accent, 'center', 700)
    text('目标 ' + a.target[k], x + w / 2, 452, 22, '#f5f3e4', 'center')
  }
}
export function ecgChart({ c, rect, text, line, dot, border }, a, task, t, im, sound) {
  const green = '#8bffc1',
    cursor = 288
  rect(0, 0, 960, 480, '#071d16')
  for (let i = 0; i < 62; i++) line(16 * i, 83, 16 * i, 357, i % 5 ? '#0d2e23' : '#154335', 1)
  for (let j = 0; j < 18; j++) line(0, 84 + j * 16, 960, 84 + j * 16, j % 5 ? '#0d2e23' : '#154335', 1)
  text('Ⅱ    ECG  /  ' + task.script, 28, 54, 28, green)
  text('已捕获   ' + a.hits + ' / ' + a.required, 928, 54, 26, '#f3d57d', 'right')
  rect(cursor - 61, 82, 122, 276, '#a6f7ca15')
  line(cursor, 80, cursor, 361, '#e0fff1', 2)
  const crests = pulses(a, t)
  let last = 0
  for (const q of crests) {
    if (sound && q.at <= t && t - q.at < 0.19) sound(q)
    const x = cursor + (q.at - t) * 182
    const color = q.beat ? green : '#ed926e'
    if (x < -90 || x > 1040) continue
    line(last, 243, x - 47, 243, green, 2)
    const pts = q.beat
      ? [
          [-47, 243],
          [-32, 231],
          [-20, 243],
          [-10, 243],
          [-5, 264],
          [0, 132],
          [8, 294],
          [14, 243],
          [24, 243],
          [38, 219],
          [54, 243],
        ]
      : [
          [-47, 243],
          [-19, 243],
          [-9, 222],
          [2, 266],
          [12, 227],
          [24, 243],
          [54, 243],
        ]
    for (let i = 1; i < pts.length; i++)
      line(x + pts[i - 1][0], pts[i - 1][1], x + pts[i][0], pts[i][1], color, 3)
    dot(x, 107, 10, color)
    if (!q.beat) dot(x, 107, 7, '#071d16')
    last = x + 54
  }
  line(last, 243, 960, 243, green, 2)
  text(task.idx === 4 ? '外接线圈　' + a.bpm : '处方 ' + a.bpm + ' BPM', 35, 419, 32, '#d4ddd4')
  text('起搏 ' + a.hz + ' BPM', 925, 419, 36, a.bpm === a.hz ? green : '#ef996c', 'right', 700)
  text('白线通过实心峰时放电，空心峰跳过', 480, 463, 19, '#95beaa', 'center')
}
function registry({ c, rect, text, line, border }, a) {
  const ink = '#3a2d20',
    red = '#922e22'
  rect(0, 0, 960, 480, '#fffef8')
  for (let i = 0; i < 50; i++) rect(485 - i * 0.5, 0, 1, 480, '#261d1111')
  text('旅 客 底 册', 38, 52, 30, ink, 'left', 800)
  text('10 / ' + a.date, 431, 52, 24, red, 'right')
  text('待查房券', 521, 52, 29, ink)
  text('NIGHT    SHIFT', 909, 52, 17, red, 'right')
  function row(v, x, y) {
    text(v.room, x, y, 24, ink)
    text(v.name, x + 64, y, 23, ink)
    text('至 ' + v.day, x + 159, y, 20, ink)
    for (let j = 0; j < 6; j++) rect(x + 249 + 15 * j, y - 23, 13, 8 + Number(v.teeth[j]) * 6, ink)
  }
  for (let i = 0; i < 5; i++) {
    line(31, 78 + i * 61, 440, 78 + i * 61, '#72543685', 1)
    row(a.book[i], 49, 118 + i * 61)
  }
  for (let i = 0; i < 4; i++) {
    const y = 81 + i * 78
    c.save()
    c.translate(0, y)
    c.translate(Math.sin(i * 7) * 6, 0)
    c.rotate((i % 2 ? 1 : -1) * 0.015)
    rect(508, 3, 410, 63, '#6044234d')
    rect(505, 0, 409, 62, '#efe1c1')
    border(511, 5, 396, 51, '#62462044', 1)
    if (a.stamp === i) {
      c.save()
      c.translate(537, 30)
      c.rotate(-0.21)
      c.beginPath()
      c.ellipse(0, 0, 23, 24, 0, 0, Math.PI * 2)
      c.strokeStyle = red
      c.lineWidth = 3
      c.stroke()
      c.restore()
    }
    text(i + 1, 521, 40, 24, red, 'left', 700)
    row(a.slips[i], 555, 40)
    c.restore()
  }
  line(30, 401, 930, 401, red)
  text('值班通告', 36, 448, 23, red, 'left', 800)
  text(a.notice, 158, 448, 23, ink, 'left', 600, 770)
}
const painters = { ...plantPainters, film, lock, ecg: ecgChart, registry }
export function renderInstrument(c, task, a, t, im, sound) {
  c.save()
  c.scale(c.canvas.width / 960, c.canvas.height / 480)
  painters[task.family](tools(c), a, task, t, im, sound)
  const { rect, text } = tools(c)
  const glass = !['registry', 'archive'].includes(task.family)
  if (glass) for (let y = 0; y < 480; y += 4) rect(0, y, 960, 1, '#00000025')
  const shine = c.createLinearGradient(0, 0, 420, 520)
  shine.addColorStop(0, '#ffe8cb21')
  shine.addColorStop(0.43, '#ffffff00')
  shine.addColorStop(0.8, '#34281608')
  shine.addColorStop(1, '#2615021c')
  rect(0, 0, 960, 480, shine)
  if (
    a.feedback &&
    t - a.acted < 1.55 &&
    outcomes[a.feedback] &&
    a.feedback !== 'ping' &&
    a.feedback !== 'water'
  ) {
    rect(260, 191, 440, 73, '#150f0cea')
    text(outcomes[a.feedback], 480, 237, 23, '#ffd6b1', 'center', 600, 417)
  }
  c.restore()
}
