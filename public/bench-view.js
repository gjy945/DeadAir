import { len, clear } from './levels.js'
import { renderInstrument, tones, photoFor } from './bench-art.js'
import { fieldTip } from './field-tips.js'
import { pad } from './cases.js'
export const controlsByFamily = {
  grid: ['left', 'up', 'down', 'right'],
  lot: ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'left', 'right', 'up', 'down'],
  archive: ['1', '2', '3', '4', '5', '6', 'q', 'fire'],
  steam: ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'fire'],
  stage: ['1', '2', '3', 'left', 'right', 'q', 'fire'],
  sonar: ['left', 'up', 'down', 'right', 'fire'],
  film: ['left', 'right', 'up', 'down', 'q', 'e', '1', 'fire'],
  lock: ['1', '2', '3'],
  ecg: ['left', 'right', 'fire'],
  registry: ['1', '2', '3', '4', 'fire'],
}
const legends = { left: '←', right: '→', up: '↑', down: '↓', fire: '空格', reset: 'R 复位', q: 'Q', e: 'E' }
export const keymap = {
  KeyH: 'hint',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyQ: 'q',
  KeyE: 'e',
  Space: 'fire',
  Enter: 'fire',
  KeyR: 'reset',
}
export function installBench(panel, task, station, overlay, close, audio, send) {
  const family = task.family,
    keys = controlsByFamily[family]
  const names = {
    steam: { fire: '试压' },
    stage: { fire: '拉幕', q: '翻转' },
    archive: { fire: '封存', q: '翻面' },
    sonar: { fire: '探测' },
    film: { fire: '冲印', 1: '翻面' },
    ecg: { fire: '起搏' },
    registry: { fire: '盖章' },
    lock: { 1: '甲池', 2: '乙池', 3: '丙池' },
  }
  const button = (k) =>
    '<button data-a="' + k + '"><b>' + (legends[k] || k) + '</b>' + (names[family]?.[k] || '') + '</button>'
  const operating = {
    film: '方向键移片　Q / E 转动　空格冲印',
    lock: '数字键选择池子，再选去向',
    ecg: '左右调频　空格起搏',
    grid: '方向键布线，反向退回',
    lot: '数字键选车　方向键移车',
    archive: '选两张交换　Q 翻面　空格封存',
    steam: '数字键旋转　空格试压',
    stage: '数字键选片　左右移位　Q 翻转　空格拉幕',
    sonar: '空格探测　方向键移动',
    registry: '数字键选券　空格盖章',
  }[family]
  const css = 'style="--phosphor:' + tones[family] + '"'
  const html =
    '<section class="case" ' +
    css +
    ' data-family="' +
    family +
    '"><header><span>' +
    task.title +
    '</span><small>' +
    station.label +
    '　／　' +
    pad(station.site + 1) +
    '</small><button data-a="hint" aria-pressed="false">H　提示</button><button data-a="back">Esc　离开</button></header><canvas width="1152" height="576" id="instrument"></canvas><p>' +
    operating +
    '</p><footer>' +
    keys.map(button).join('') +
    button('reset') +
    '</footer></section>'
  const press = (k) => {
    if (k === 'back') return close()
    if (k === 'hint') {
      const b = document.querySelector('.case [data-a="hint"]')
      const reveal = b.getAttribute('aria-pressed') !== 'true'
      b.setAttribute('aria-pressed', String(reveal))
      b.textContent = reveal ? 'H　操作' : 'H　提示'
      document.querySelector('.case p').textContent = reveal ? fieldTip(task) : operating
      return
    }
    if (keys.includes(k) || k === 'reset') send('solve', { id: station.id, value: k })
  }
  overlay('puzzle', html, press, close, 'workshop')
  const canvas = document.getElementById('instrument'),
    ctx = canvas.getContext('2d')
  let tick = -1,
    beat = -1,
    scan = -1
  const img = ['film', 'archive'].includes(family)
    ? photoFor(task, () => {
        tick = -1
      })
    : null
  panel.press = press
  panel.site = station.site
  const status = document.querySelector('.case header small')
  const label = status.textContent
  panel.warn = (state, p, map) => {
    const nearby = [state.enemy, ...(state.echoes || [])].some(
      (e) => e.active && e.mode === 'hunt' && len(p, e) < 12 && clear(map, p, e),
    )
    const text = nearby ? '危险靠近　Esc 暂离，步骤保留' : label
    if (text !== status.textContent) {
      status.style.color = nearby ? '#ffad77' : ''
      status.textContent = text
    }
  }
  panel.paint = (s, t) => {
    const a = s.field.work?.[station.site]
    if (!a || t - tick < 0.032) return
    tick = t
    if (family === 'sonar' && a.scan !== scan) {
      scan = a.scan
      const at = a.cell,
        x = at % a.w,
        y = Math.floor(at / a.w)
      for (const c of [at - 1, at + 1, at - a.w, at + a.w]) {
        const dx = (c % a.w) - x,
          dy = Math.floor(c / a.w) - y
        if (Math.abs(dx) + Math.abs(dy) !== 1 || c < 0 || c >= a.w * a.h || a.walls.includes(c)) continue
        const pitch = a.traps.includes(c) ? 94 : dy < 0 ? 884 : dy > 0 ? 343 : 603
        audio.tone(pitch, 0.16, 0.077, 0.08 + 0.093 * (2 + dx + dy * 2), pitch * 0.77, 'sine', 0.91 * dx)
      }
    }
    renderInstrument(ctx, task, a, t, img, (pulse) => {
      if (pulse.i === beat) return
      beat = pulse.i
      audio.tone(pulse.beat ? 836 : 272, 0.091, 0.083, 0, pulse.beat ? 790 : 180)
    })
  }
}
