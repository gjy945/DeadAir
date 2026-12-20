import { switchboard, soundNames, lineCaption } from './relay.js'
import { sequence } from './story.js'

const levels = [154, 241, 328, 415, 502]
const varnish = ['#ae5434', '#747258', '#b08c53', '#80634a', '#997754']
const socketColors = ['#b7492e', '#ceaa58', '#617e82']
const tube = (d, c, w) =>
  '<path d="' +
  d +
  '" stroke="#100b06" stroke-width="' +
  (w + 5) +
  '"/><path d="' +
  d +
  '" stroke="' +
  c +
  '" stroke-width="' +
  w +
  '"/><path d="' +
  d +
  '" stroke="#fff4bc" stroke-opacity=".31" stroke-width="2" transform="translate(0,-2)"/>'
function loom(paths) {
  return paths
    .map((path, i) => {
      let d = 'M348 ' + levels[i]
      for (let j = 1; j < path.length; j++) {
        const x = 348 + (j - 1) * 62
        d +=
          ' C' +
          (x + 33) +
          ' ' +
          levels[path[j - 1]] +
          ',' +
          (x + 29) +
          ' ' +
          levels[path[j]] +
          ',' +
          (x + 62) +
          ' ' +
          levels[path[j]]
      }
      return tube(d, varnish[i], 9)
    })
    .join('')
}
function cords(pins) {
  return pins
    .map((jack, i) => {
      const x = 339 + i * 116,
        y = levels[jack],
        right = 915 + i * 23
      const d =
        'M' +
        x +
        ' 603 C' +
        x +
        ' ' +
        (680 - i * 8) +
        ',' +
        right +
        ' ' +
        (667 - i * 7) +
        ',' +
        right +
        ' 544 L' +
        right +
        ' ' +
        (y + 33) +
        ' Q' +
        right +
        ' ' +
        y +
        ' 847 ' +
        y
      return tube(d, socketColors[i], 13)
    })
    .join('')
}
export function relay(panel, s, overlay, close, audio, send) {
  const { sources, paths } = switchboard(s.nonce)
  const rows = levels
    .map((y, i) => {
      const a = 'ABCDE'[i]
      return (
        '<div class="lineRow" style="top:' +
        y / 6.8 +
        '%"><button class="tapLine" data-a="ear' +
        i +
        '" aria-label="监听 ' +
        a +
        '">' +
        a +
        '</button><b></b><i></i><button class="lineJack" data-a="' +
        (i + 1) +
        '" aria-label="插孔 ' +
        (i + 1) +
        '"><em></em><span>' +
        (i + 1) +
        '</span></button></div>'
      )
    })
    .join('')
  const body =
    '<section class="patchbox"><div class="relayHead"><b>长 途 查 线 台</b><small>市话局　017</small></div><div class="memo" id="wireNote" role="status">只转她经过的三路。</div><div class="pilot" aria-hidden="true"></div><div class="wireGlass"><i></i></div><svg class="loom" viewBox="0 0 1020 680" fill="none">' +
    loom(paths) +
    '</svg>' +
    rows +
    '<svg class="loom cords" viewBox="0 0 1020 680" fill="none"></svg><div class="pinBank">' +
    ['Ⅰ', 'Ⅱ', 'Ⅲ']
      .map((label, i) => '<b style="--rubber:' + socketColors[i] + '">' + label + '</b>')
      .join('') +
    '</div><button class="lineBack" data-a="undo">拔 线</button><button class="lineFire" data-a="fire">转 接</button><button class="replayLine" data-a="hint" aria-label="重听原带">H　原带</button><footer class="fieldKeys">A – E 监听　　1 – 5 插线　　退格 拔线　　空格 转接<button data-a="back">Esc　离开</button></footer></section>'
  let prev = '',
    active = null,
    pins = [],
    noticeUntil = 0
  const message = (text, ms = 2400) => {
    document.getElementById('wireNote').textContent = text
    noticeUntil = performance.now() + ms
  }
  const queue = []
  let next = 0
  function press(k) {
    if (k === 'back') return close()
    if (k === 'hint') {
      audio.trace?.(sequence(s.nonce))
      message(audio.options?.captions === false ? '磁带在转……' : lineCaption(s.nonce), 4200)
      return
    }
    if (/^ear[0-4]$/.test(k)) {
      const i = +k.at(-1)
      active?.classList.remove('testing')
      active = document.querySelector('[data-a="ear' + i + '"]')
      active.classList.add('testing')
      audio.trace?.([sources[i]])
      message(
        '线路 ' + 'ABCDE'[i] + '　' + (audio.options?.captions === false ? '监听中' : soundNames[sources[i]]),
        1600,
      )
      return
    }
    if (k === 'fire' && pins.length < 3 && !queue.length && performance.now() > next + 180)
      message('还有空着的插头。')
    const v = k === 'undo' ? -1 : k === 'fire' ? 5 : /^[1-5]$/.test(k) ? +k - 1 : null
    if (v == null || queue.length >= 5) return
    if (v >= 0 && v < 5 && !queue.length && performance.now() > next + 180 && pins.includes(v))
      return message('这一路已经接过。')
    if (v >= 0 && v < 5 && pins.length === 3 && !queue.length && performance.now() > next + 180)
      return message('先拔掉末端的线。')
    queue.push(v)
    audio.cue('click')
  }
  overlay('puzzle', body, press, close, 'relay')
  const board = document.querySelector('.patchbox')
  panel.press = press
  panel.paint = (state) => {
    if (!board.isConnected) return
    const now = performance.now()
    if (queue.length && now >= next) {
      send('solve', { id: panel.id, value: queue.shift() })
      next = now + 205
    }
    if (noticeUntil && now >= noticeUntil) {
      noticeUntil = 0
      active?.classList.remove('testing')
      document.getElementById('wireNote').textContent = '只转她经过的三路。'
    }
    pins = state.field.plugs || []
    const key = JSON.stringify(pins)
    if (prev === key) return
    prev = key
    board.querySelector('.cords').innerHTML = cords(pins)
    board.querySelectorAll('.lineJack').forEach((el, i) => {
      const assigned = pins.indexOf(i)
      el.setAttribute('aria-pressed', String(assigned >= 0))
      el.style.setProperty('--rubber', socketColors[assigned] || '#18120d')
    })
    board.querySelectorAll('.pinBank b').forEach((el, i) => el.classList.toggle('linked', i < pins.length))
    board.classList.toggle('ready', pins.length === 3)
  }
  panel.reject = () => {
    queue.length = 0
    message('串线！墙那边有人。', 3500)
  }
  panel.warn = (state, p) => {
    const near = [state.enemy, ...(state.echoes || [])].some(
      (e) => e.active && e.mode === 'hunt' && Math.hypot(p.x - e.x, p.z - e.z) < 14,
    )
    board.classList.toggle('incoming', near)
  }
  panel.paint(s)
}
