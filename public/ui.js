import { label as bindLabel, controlHint } from './bindings.js'
import { filmStatus } from './office.js'
import {freightStatus} from './freight.js'
import { sewerStatus } from './sewer.js'
import { springStatus } from './springs.js'
import { gardenStatus } from './garden.js'
import { karstStatus } from './karst.js'
import { deepStatus } from './deep.js'
import { islandStatus } from './island.js'
import { coastStatus } from './coast.js'
import { courtStatus } from './court.js'
import { aerieStatus } from './aerie.js'
import { summitStatus } from './summit.js'
import { desertStatus } from './desert.js'
import { report, roadClock, station } from './highway.js'
import { crewCues } from './crew-cues.js'
import { focusAction } from './interaction.js'
import { products } from './supplies.js'
import { showMap } from './plan.js'
import { shortcut, escapeCue } from './escape.js'
import { len } from './levels.js'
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
  el.textContent = controlHint(text)
  const zone = $('subtitles')
  zone.append(el)
  while (zone.children.length > 3) zone.firstChild.remove()
  setTimeout(() => el.remove(), ttl)
}
export function keys() {
  return (
    '<div class="keys">' +
    [
      [['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(bindLabel).join(' '), '移动'],
      ['鼠标', '转动视角'],
      [bindLabel('KeyR'), '按住对焦阅读'],
      [bindLabel('ShiftLeft'), '奔跑'],
      [bindLabel('ControlLeft'), '按住蹲行'],
      [bindLabel('KeyF'), '交互、拾取物品'],
      [['KeyQ', 'KeyE'].map(bindLabel).join(' / '), '向左或向右探头'],
      [bindLabel('KeyB'), '背包'],
      [['Digit1', 'Digit2', 'Digit3'].map(bindLabel).join(' / '), '切换快捷栏'],
      ['右键', '使用物品或开关手电'],
      [bindLabel('KeyT'), '回声测距'],
      [bindLabel('KeyH'), '重听磁带或查看仪器说明'],
      [bindLabel('KeyJ'), '回拨上一部分机诱敌（Level 0）'],
      [bindLabel('Tab'), '按住展开图纸'],
      [bindLabel('KeyM'), '切换整层与本区图'],
      [bindLabel('Space'), '跳跃，滞空恢复体力'],
      [bindLabel('KeyG'), '闪光或诱光灯'],
      [bindLabel('Enter'), '队伍聊天 / 单人便笺'],
      [bindLabel('KeyV'), '队伍语音 / 单人试麦'],
      [bindLabel('KeyZ'), '标记位置，瞄准追兵标记目击点'],
      [bindLabel('KeyX'), '敲击机壳，吸引附近一只听觉敏锐的追兵'],
      ['Esc', '菜单或返回'],
      [bindLabel('KeyC'), '切换蹲姿'],
      [bindLabel('KeyP'), '暂停'],
      [['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].map(bindLabel).join(' '), '转头与俯仰'],
    ]
      .map(([k, v]) => '<div><kbd>' + k + '</kbd>' + v + '</div>')
      .join('') +
    '</div>'
  )
}
export function renderMap(map, p, state, full = false) {
  const brief = showMap($('plan'), map, p, state, full, pad, tapes, left)
  html('brief', state.s.road ? brief : controlHint(brief))
}
let lastKit,
  pocketUntil = 0
function showPockets(p, mode, now) {
  const bag = p.bag || []
  const key = [
    bindLabel('KeyB'),
    bindLabel('Digit1'),
    bindLabel('Digit2'),
    bindLabel('Digit3'),
    p.id,
    p.slot,
    p.taken,
    bag[0],
    bag[1],
    bag[2],
  ].join('|')
  const el = $('pocketsHUD')
  if (key !== lastKit) {
    lastKit = key
    pocketUntil = bag.some(Boolean) ? now + 2.65 : 0
    html(
      'pocketsHUD',
      [0, 1, 2]
        .map(
          (i) =>
            '<span' +
            (p.slot === i ? ' class="held"' : '') +
            '><b>' +
            bindLabel('Digit' + (i + 1)) +
            '</b> ' +
            (products[bag[i]]?.[0] || '—') +
            '</span>',
        )
        .join('') +
        '<span><b>' +
        bindLabel('KeyB') +
        '</b> 背包</span>',
    )
  }
  const visible = mode === 2 || (mode === 1 && now < pocketUntil && pocketUntil - now <= 2.65)
  if (el.hidden !== !mode) el.hidden = !mode
  el.classList.toggle('on', visible)
}
export function hud(map, p, state, chart, capture = false, overview = false, indicators = true, pockets = 1) {
  const s = state.s
  const { item, o, feature } = focusAction(map, p, s) || {}
  const thing = item || o || feature
  const dead = p.down > 0
  const normal = !chart && !dead && !p.out
  const passengerCue = s.road && s.road.driver !== p.id ? report(s) : ''
  const prompt =
    p.hidden != null
      ? s.town
        ? '离开衣柜'
        : '离开铁柜'
      : o?.kind === 'isolator' && (s.open || s.blackout > 0)
        ? ''
        : item
          ? (item.owner != null ? '拾取遗物　' : '拾取 ') + products[item.kind][0]
          : o &&
              thing === o &&
              o.kind === 'field' &&
              o.sector === s.stage &&
              (s.field.latched || s.field.developed)
            ? s.field.developed
              ? '查看胸片'
              : '打开配重箱'
            : shortcut(map, s, thing)
              ? `应急撤离　／　${bindLabel('ShiftLeft')} + ${bindLabel('KeyF')} 原设备`
              : o?.kind === 'motor' && o.slot === 3 && s.repair === 3
                ? '上车撤离'
                : thing?.label || (thing ? '交互' : '')
  const camera =
    thing === o && o?.kind === 'field' && o.sector === s.stage && map.zones[s.stage].task.type === 'negative'
  const focused = p.action?.kind === 'negative' ? Math.min(1, (state.t - p.action.at) / 1.65) : 0
  const use =
    camera && !s.field.exposed && focused < 1
      ? '<kbd>' + bindLabel('KeyR') + '</kbd> 按住对焦　' + Math.round(focused * 100) + '%'
      : '<kbd>' +
        bindLabel('KeyF') +
        '</kbd> ' +
        esc(camera ? (s.field.exposed ? '查看底片' : '曝光') : prompt)
  html('verb', normal && prompt ? use : '')
  $('lens').className = dead && !capture ? 'caught' : p.splice > 0 ? 'splice' : ''
  $('hud').className = p.hidden != null ? 'cabinet' : p.seated ? 'cockpit' : ''
  show('shutter', p.hidden != null)
  // 取景器只显示录像、物理状态与短暂无线电标记。交班条、床号、密码顺序都留在场景中。
  show('reticle', !p.seated && p.hidden == null && !p.out && !dead && !chart && (indicators || !!thing))
  $('reticle').className = thing ? 'contact' : ''
  $('reticle').dataset.target = thing?.s || thing?.kind || ''
  html('party', chart ? '' : crewCues(map, p, state))
  html(
    'counter',
    !chart && normal && s.road && !s.road.parked
      ? (!s.road.driver ? '待点火' : s.road.driver === p.id ? '驾驶' : '同车') +
          '　' +
          (s.road.turn
            ? roadClock(s.road)
            : (s.road.distance / 1000).toFixed(1) +
              ' km　' +
              (s.road.distance >= 22800 ? 'AM ' + station(s) : s.road.high ? '远光' : '近光')) +
          (s.road.wet > 0.28 ? '　' + bindLabel('KeyG') + ' 除雾' : '') +
          (passengerCue ? '　' + bindLabel('KeyZ') + ' 报路　' + passengerCue : '')
      : !chart && normal && s.sewer
        ? esc(controlHint(sewerStatus(s, p)))
        : !chart && normal && s.springs
          ? controlHint(springStatus(s, p))
          : !chart && normal && s.garden
            ? controlHint(gardenStatus(s, p))
            : !chart && normal && s.karst
              ? controlHint(karstStatus(s, p))
              : !chart && normal && s.deep
                ? controlHint(deepStatus(s, p))
                : !chart && normal && s.island
                  ? controlHint(islandStatus(s, p))
                  : !chart && normal && s.coast
                    ? controlHint(coastStatus(s, p))
                    : !chart && normal && s.court
                      ? controlHint(courtStatus(s, p))
                      : !chart && normal && s.aerie
                        ? controlHint(aerieStatus(s, p))
                        : !chart && normal && s.summit
                          ? controlHint(summitStatus(s, p))
                          : !chart && normal && s.desert
                            ? controlHint(desertStatus(s, p))
                            : !chart && normal && s.film?.site >= 0
                              ? filmStatus(s, p, state.t)
                              : !chart && normal && p.inspection
                                ? '验收 ' + Math.floor(p.inspection.progress * 100) + '%'
                                : !chart && normal && escapeCue(map, s, state.t)
                                  ? esc(escapeCue(map, s, state.t))
                                  : map.episode === 10 && !s.open && !chart
                                    ? freightStatus(s, p) ||
                                      '电芯 ' +
                                        s.cells +
                                        '　' +
                                        (s.blackout
                                          ? '复电 ' + Math.ceil(s.blackout)
                                          : '断电 ' + Math.max(0, Math.ceil(s.nextCut - state.t))) +
                                        ' s'
                                    : s.deadline && !chart
                                      ? left(Math.max(0, Math.ceil(s.deadline - state.t)))
                                      : '',
  )
  html(
    'status',
    dead
      ? '信号中断　' + pad(Math.ceil(p.down))
      : state.wipeAt
        ? '全员遇难　／　返回存档点　' + Math.max(0, Math.ceil(state.wipeAt - state.t))
        : p.spectator
          ? '已遇难　／　等待队友'
          : p.out
            ? '已撤离'
            : '',
  )
  $('stamina').style.width = 100 * p.stamina + '%'
  $('stamina').style.background = p.chased ? '#ffc474' : p.tired ? '#ec7956' : ''
  show('energy', !chart && indicators && (p.stamina < 0.998 || p.chased || p.gait === 3))
  showPockets(p, normal && indicators && p.hidden == null ? pockets : 0, state.t)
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
        ? (p.chased ? '追逐　∞　' : p.boost > 0 ? '补给 ' + Math.ceil(p.boost) + 's　' : '') +
          (s.ringback?.end > state.t
            ? '回铃中　'
            : s.redial != null
              ? bindLabel('KeyJ') + ' 回拨诱敌　'
              : '') +
          (p.low ? '▼　' : '') +
          (p.light ? '◉　' : '') +
          (p.capacitor > 0 ? 'ϟ ' + Math.ceil(p.capacitor) + 's' : '')
        : ''),
  )
  show('legend', !chart)
  show('chart', chart && !dead)
  if (chart && !dead) renderMap(map, p, state, overview)
}
export function credits() {
  return '<p>关卡配乐　Juhani Junkala、lisboa、Eric Matyas（soundimage.org）、Bart、congusbongus 等<br>OpenGameArt　·　CC0 / CC BY 3.0<br>Level 7、8、10、11、23、27、34、36、46、48、63、69、93、94、97、188、菜单与片尾音乐　Kevin MacLeod<br>The Dread　／　Long Note Three　／　Olde Timey　／　Lost Time　／　Echoes of Time　／　Gathering Darkness　／　Ice Demon　／　Floating Cities　／　Long Note Four　／　Atlantean Twilight　／　Unlight　／　Meditation Impromptu 01　／　Anxiety　／　Deep Haze　／　Lightless Dawn　／　Deep Noise　／　<a href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100420" target="_blank" rel="noopener">Long Note Two</a>　／　<a href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100711" target="_blank" rel="noopener">The Hive</a>　·　<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a><br>环境与实体采样　rubberduck、Kenney、InspectorJ 等<br>角色与追兵　Sketchfab 作者授权，CC BY 4.0，改编材质、骨骼和动作<br><a href="/cast/credits.txt" target="_blank" rel="noopener">查看模型署名与原始链接</a>　·　完整署名见发行包 CREDITS.md<br>车辆　Car Concept · Eric Chadwick / Darmstadt Graphics Group GmbH · CC BY 4.0<br>场景模型与材质　Tevy、Poly Haven、ambientCG、ShareTextures　·　CC0<br>电话与录音　Kokoro 拟真中文合成<br>实时渲染　Three.js</p>'
}
