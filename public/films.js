// 金属线圈的匝数和端子共同确定型号。五个假影中有同匝数、同端子的干扰项。
const positions = [
  [0.27, 0.29, -0.39],
  [0.67, 0.24, 0.22],
  [0.32, 0.46, 0.15],
  [0.77, 0.44, -0.22],
  [0.2, 0.66, 0.33],
  [0.685, 0.633, -0.14],
]
export function films(nonce) {
  const code = (nonce >>> 4) % 6,
    offset = (nonce >>> 12) % 6
  const points = positions.map(([x, y, angle], i) => {
    const pattern = (i + offset) % 6
    return {
      x,
      y,
      angle,
      turns: 3 + (pattern % 3),
      ring: pattern >= 3,
      number: 60 + 5 * ((i + ((nonce >>> 20) % 9)) % 9),
    }
  })
  const mark = points[(code - offset + 6) % 6]
  return { points, turns: mark.turns, ring: mark.ring, bpm: mark.number }
}
export function matches(nonce, k) {
  const a = films(nonce)
  return (
    Number.isInteger(k) &&
    k >= 0 &&
    k < a.points.length &&
    a.points[k].turns === a.turns &&
    a.points[k].ring === a.ring
  )
}
function coil(c, p) {
  c.beginPath()
  c.moveTo(-53, 0)
  c.lineTo(-34, 0)
  for (let k = 0; k < p.turns; k++) {
    const x = -34 + (k * 68) / p.turns,
      w = 68 / p.turns
    c.bezierCurveTo(x - 9, -26, x + w + 9, -26, x + w, 0)
  }
  c.lineTo(52, 0)
  c.stroke()
  for (const x of [-57, 57]) {
    c.beginPath()
    c.arc(x, 0, 5, 0, Math.PI * 2)
    if (p.ring) c.stroke()
    else c.fill()
  }
}
export function printFilm(c, im, info) {
  c.drawImage(im, 0, 0, 1200, 1360)
  c.save()
  c.fillStyle = '#cee3e1'
  c.font = 'bold 32px monospace'
  c.fillText('R', 50, 84)
  c.font = '20px monospace'
  c.fillText('17 OCT 98    /   PA     002', 810, 1310)
  c.shadowColor = '#d9fcff'
  c.shadowBlur = 5
  c.lineWidth = 3
  c.strokeStyle = '#cee4e7'
  c.fillStyle = '#eefbfa'
  for (const p of info.points) {
    c.save()
    c.translate(p.x * 1200, p.y * 1360)
    c.rotate(p.angle)
    coil(c, p)
    c.font = 'bold 18px monospace'
    c.fillText(p.number, -11, 22)
    c.restore()
  }
  c.restore()
}
export function examine(panel, s, overlay, close, audio, send) {
  const info = films(s.nonce)
  let chosen = -1,
    pos = { x: 0.48, y: 0.47 },
    ready = false,
    waiting = false
  const html = `<section class="radiology">
 <div class="lightbox"><canvas id="plate" width="1200" height="1360" aria-label="胸片，移动放大镜查看线圈"></canvas><canvas id="loop" width="368" height="368"></canvas></div>
 <aside><small>夜　班　交　接　单</small><span>十月十七日　急诊</span><hr>床号　<span class="strike">十七</span>　空床
 <canvas id="tracing" width="360" height="140" aria-label="${info.turns}匝，${info.ring ? '空心' : '实心'}端子"></canvas>
 <i>认准两头。<br>这枚还在跳。</i><div class="stamped">待复查</div></aside>
 <button data-a="fire" id="clipFilm">夹　取</button><span id="filmAlarm"></span>
 <div class="fieldKeys"><span>移动鼠标细看　方向键换位置　空格夹取</span><button data-a="back">Esc　离开</button></div></section>`
  const press = (k) => {
    if (!ready || waiting) return
    if (k === 'fire') {
      if (chosen < 0) {
        message.textContent = '镜下没有金属影。'
        return
      }
      waiting = true
      audio.cue('gear')
      send('solve', { id: panel.id, value: chosen })
      setTimeout(() => {
        waiting = false
      }, 600)
    } else if (['left', 'right', 'up', 'down'].includes(k)) {
      const n = chosen < 0 ? 0 : (chosen + { left: 5, right: 1, up: 4, down: 2 }[k]) % 6
      move(info.points[n])
      audio.play('tape', 0.1, 0.8)
    }
  }
  overlay('puzzle', html, press, close, 'xray')
  const plate = document.getElementById('plate'),
    loop = document.getElementById('loop')
  const message = document.getElementById('filmAlarm')
  const note = document.getElementById('tracing').getContext('2d')
  note.translate(176, 84)
  note.rotate(-0.08)
  note.scale(2.34, 2.34)
  note.lineWidth = 2
  note.strokeStyle = note.fillStyle = '#243447'
  coil(note, info)
  function move(p) {
    pos = p
    const x = p.x * 1200,
      y = p.y * 1360
    chosen = info.points.findIndex((q) => Math.hypot(x - q.x * 1200, y - q.y * 1360) < 99)
    loop.style.left = p.x * 100 + '%'
    loop.style.top = p.y * 100 + '%'
    const c = loop.getContext('2d')
    c.fillStyle = '#021217'
    c.fillRect(0, 0, 368, 368)
    c.drawImage(plate, x - 106, y - 106, 212, 212, 0, 0, 368, 368)
    c.strokeStyle = '#f7db9999'
    c.lineWidth = 2
    for (let i = 0; i < 4; i++) {
      c.save()
      c.translate(184, 184)
      c.rotate(Math.PI * 0.5 * i)
      c.beginPath()
      c.moveTo(0, 112)
      c.lineTo(0, 156)
      c.stroke()
      c.restore()
    }
  }
  const pointer = (e) => {
    const box = plate.getBoundingClientRect()
    move({ x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height })
  }
  plate.onpointermove = pointer
  plate.onclick = (e) => {
    pointer(e)
    press('fire')
  }
  const im = new Image()
  im.onload = () => {
    if (!plate.isConnected) return
    printFilm(plate.getContext('2d'), im, info)
    ready = true
    move(pos)
  }
  im.src = '/props/radiograph.jpg'
  panel.press = press
  panel.reject = () => {
    message.textContent = '夹错了，走廊里有脚步。'
    waiting = false
  }
  panel.warn = (state, p) => {
    const closeBy = [state.enemy, ...state.echoes].some(
      (e) => e.active && e.mode === 'hunt' && Math.hypot(e.x - p.x, e.z - p.z) < 11,
    )
    if (closeBy && message.dataset.close !== '1') {
      message.textContent = '门外有脚步。'
      message.dataset.close = '1'
    } else if (!closeBy && message.dataset.close === '1') {
      message.textContent = ''
      message.dataset.close = '0'
    }
  }
}
