import { showMap } from './plan.js'
import { rescueCandidate, len, near } from './levels.js'
export const $ = (id) => document.getElementById(id)
export const pad = (i) => String(i).padStart(2, '0')
export const left = (i) =>
  (i >= 3600 ? pad(Math.floor(i / 3600)) + ':' : '') +
  pad(Math.floor(i / 60) % 60) +
  ':' +
  pad(Math.floor(i % 60))
export const tapes = (mask) => (mask >>> 0).toString(2).split('1').length - 1
import { esc } from './text.js'
export { esc }
export const icon = (name) => '<svg class="ico"><use href="#' + name + '"/></svg>'
export function html(id, s) {
  const el = $(id)
  if (el._content !== s) {
    el.innerHTML = s
    el._content = s
  }
}
export function show(id, yes = true) {
  $(id).hidden = !yes
}
export function bind(root, handler) {
  root.querySelectorAll('[data-a]').forEach((el) => (el.onclick = () => handler(el.dataset.a, el)))
}
export const action = (key, name, style = 'primary', disabled = false) =>
  '<button data-a="' +
  key +
  '" class="' +
  style +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  name +
  '</button>'
export const acts = (...b) => '<div class="actions">' + b.join('') + '</div>'
let timer
export function notice(text, duration = 4000) {
  clearTimeout(timer)
  $('notice').textContent = text
  show('notice')
  timer = setTimeout(() => show('notice', false), duration)
}
export function logLine(text, ttl = 4300) {
  if (!text) return
  const el = document.createElement('span')
  el.textContent = text
  const zone = $('subtitles')
  zone.append(el)
  while (zone.children.length > 3) zone.firstChild.remove()
  setTimeout(() => el.remove(), ttl)
}
export function keys() {
  return (
    '<div class="keys">' +
    [
      ['WASD', '移动'],
      ['鼠标', '转动视角'],
      ['右键 / R', '按住对焦阅读'],
      ['Shift', '奔跑'],
      ['C', '切换蹲行'],
      ['E', '使用或救援'],
      ['F', '手电或测距'],
      ['Tab', '按住展开图纸'],
      ['M', '切换整层与本区图'],
      ['空格', '闪光 / Level 2、5 投诱光灯'],
      ['Q', '标记当前位置'],
      ['Esc', '菜单或返回'],
      ['方向键', '转头与俯仰'],
    ]
      .map(([k, v]) => '<div><kbd>' + k + '</kbd>' + v + '</div>')
      .join('') +
    '</div>'
  )
}
export function renderMap(map, p, state, full = false) {
  html('brief', showMap($('plan'), map, p, state, full, pad, tapes, left))
}
export function hud(map, p, state, chart, capture = false, overview = false, indicators = true) {
  const o = near(map, p),
    s = state.s
  const friend = rescueCandidate(map, state.players, p)
  const thing = o || map.features.interact(p)
  const dead = p.down > 0
  $('lens').className = dead && !capture ? 'caught' : p.splice > 0 ? 'splice' : ''
  $('hud').className = p.hidden != null ? 'cabinet' : ''
  show('shutter', p.hidden != null)
  // 取景器只显示录像、物理状态与短暂无线电标记。交班条、床号、密码顺序都留在场景中。
  show('reticle', p.hidden == null && !p.out && !dead && !chart && (indicators || !!thing || !!friend))
  $('reticle').className = friend ? 'assist' : thing ? 'contact' : ''
  $('reticle').dataset.target = thing?.s || thing?.kind || ''
  const ping = s.pings.at(-1)
  html(
    'party',
    ping && !chart
      ? '<span class="transmission">◇　' +
          esc(state.players.find((a) => a.id === ping.id)?.name || '') +
          '　' +
          Math.round(len(p, ping)) +
          ' m</span>'
      : '',
  )
  html('counter', s.deadline && !chart ? left(Math.max(0, Math.ceil(s.deadline - state.t))) : '')
  html('status', dead ? 'NO SIGNAL　' + pad(Math.ceil(p.down)) : p.out ? 'STANDBY' : '')
  $('stamina').style.width = 100 * p.stamina + '%'
  $('stamina').style.background = p.tired ? '#ec7956' : ''
  show('energy', !chart && indicators && p.stamina < 0.65)
  const tc = state.elapsed || 0
  html('recording', '<i></i> REC　' + pad(Math.floor(tc / 3600)) + ':' + left(tc % 3600))
  show('recording', !chart && indicators)
  const strain =
    p.strain > 0.13
      ? '<b>' +
        (map.idx === 2
          ? 'O₂ ' + Math.round(100 * (1 - p.strain)) + '%'
          : map.idx === 5
            ? '⚡'
            : 'TEMP ' + Math.round(33 + 20 * p.strain) + '°') +
        '</b>　'
      : ''
  html(
    'legend',
    strain +
      (indicators
        ? (p.low ? '▼　' : '') +
          (p.light ? '◉　' : '') +
          (p.capacitor > 0 ? 'ϟ ' + Math.ceil(p.capacitor) + 's' : '')
        : ''),
  )
  show('legend', !chart)
  show('chart', chart && !dead)
  if (chart && !dead) renderMap(map, p, state, overview)
}
export function credits() {
  return '<p>配乐　Kevin MacLeod<br><a href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100420" target="_blank" rel="noopener">Long Note Two</a>　／　<a href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100711" target="_blank" rel="noopener">The Hive</a>　·　<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a><br>环境音效　rubberduck　／　Kenney<br>场景模型与材质　Poly Haven　·　CC0<br>电话与录音　Kokoro 中文合成<br>实时渲染　Three.js</p>'
}
