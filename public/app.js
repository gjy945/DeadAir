import { bindings, groups, label, controlHint } from './bindings.js'
import { epilogue } from './epilogue.js'
import { Threshold } from './threshold.js'
import { poolSurface } from './features.js'
import { relay } from './relay-view.js'
import { lineCaption } from './relay.js'
import { score } from './score.js'
import { Comms } from './comms.js'
import { RemoteMotion, applyChanges, sceneFrame } from './link.js'
import { Prediction } from './prediction.js'
import { examine } from './films.js'
import { sluice } from './sluice.js'
import { inspect } from './afterimage.js'
import { recording, sequence } from './story.js'
import { kitMarkup, bindKit } from './kit.js'
import { focusAction, reachGesture } from './interaction.js'
import { episodes, levels, campaign, layout } from './levels.js'
import { installBench, keymap } from './bench-view.js'
import { safety, warnings } from './night.js'
import { record, fieldState } from './districts.js'
import { World } from './world.js'
import { Sound } from './audio.js'
import {
  $,
  show,
  html,
  bind,
  esc,
  icon,
  pad,
  action,
  acts,
  notice,
  logLine,
  hud,
  keys,
  tapes,
  credits,
  left,
} from './ui.js'

const initial = {
  volume: 70,
  voiceMode: 0,
  voiceVolume: 85,
  music: 80,
  bright: 0.94,
  quality: 1.5,
  sensitivity: 1,
  fov: 70,
  motion: true,
  flicker: true,
  recording: true,
  indicators: true,
  pockets: 0,
  captions: true,
}
function read(key, def) {
  try {
    return { ...def, ...JSON.parse(localStorage.getItem('da.' + key) || '{}') }
  } catch {
    return { ...def }
  }
}
const save = (key, data) => {
  try {
    localStorage.setItem('da.' + key, JSON.stringify(data))
  } catch {}
}
bindings.load(read('bindings', {}))
const opt = read('settings', initial)
opt.focus = false
const log = read('record', { unlock: 0, level: 0, tapes: 0, playing: false, finished: false, name: '' })
const audio = new Sound(opt)
audio.subtitle = (text) => {
  if (inGame && opt.captions) logLine(text, 1650)
}
let motion = new Prediction(),
  wireState = null,
  peers = new RemoteMotion(),
  visualTime = 0
let ui = 'home',
  menuIndex = 0,
  socket = null,
  world = null,
  id = 0,
  state = null,
  map = null,
  player = null,
  serial = 0,
  inGame = false
let code = new URLSearchParams(location.search).get('room') || '',
  startLevel = log.playing ? log.level : 0
let preview = null
let panel = null,
  addresses = [],
  low = false,
  drag = false,
  ignoreLock = false,
  held = new Set(),
  lastMsg = 0,
  overview = false,
  lastSaved = '',
  lastSaveAt = -Infinity

const setRecord = () => save('record', log)
function remember(m, force = false) {
  if (preview || !valid(m.level) || (!m.continuous && m.level >= levels.length)) return
  const v = record(m, id)
  const signature = JSON.stringify([
    m.level,
    v.stage,
    v.continuous,
    v.shift?.open,
    v.shift?.freight?.stop,
    v.shift?.film?.site,
    v.shift?.film?.shade,
    v.shift?.empty,
    v.done,
    v.anchor,
    v.kit,
    v.escape,
    v.redial,
    v.sewer && [Math.floor(v.sewer.time/15),Math.floor(v.sewer.dry/6),v.sewer.beat],
    v.springs && [Math.floor(v.springs.time / 20), Math.floor(v.springs.charge / 25), Math.floor(v.springs.exposure / 25)],
    v.garden && Math.floor(v.garden.time / 20),
    v.karst && Math.floor(v.karst.time / 20),
    v.deep && Math.floor(v.deep.time / 20),
    v.island && { time: Math.floor(v.island.time/20), reply:v.island.reply },
    v.coast && { ...v.coast, time: Math.floor(v.coast.time / 20) },
    v.court && { ...v.court, time: Math.floor(v.court.time / 20) },
    v.aerie && { ...v.aerie, time: Math.floor(v.aerie.time / 20) },
    v.summit && { ...v.summit, time: Math.floor(v.summit.time/20) },
    v.desert && { ...v.desert, time: Math.floor(v.desert.time/20) },
    v.airport?.lost,
    v.airport ? Math.floor(v.airport.count/100) : null,
    v.farm,
    v.town,
    v.road,
    v.repair,
    v.field,
    v.power,
    v.clocks,
    v.nonce,
    v.doors,
    v.waiting,
    m.deaths,
    m.tapes,
  ])
  // 不让每帧 WebSocket 快照阻塞渲染。操作后立即记录，计时定期补写。
  if (!force && lastSaved === signature && m.elapsed - lastSaveAt < (v.remaining > 0 ? 1 : 8)) return
  lastSaved = signature
  lastSaveAt = m.elapsed
  log.tapes |= m.tapes
  log.save = v
  setRecord()
}
const setSettings = (resize = true) => {
  audio.volume()
  radio.voice.settings()
  if (resize) world?.resize(opt.quality)
  save('settings', { ...opt, focus: false })
  $('audioBtn').innerHTML = icon(opt.volume ? 'volume' : 'mute')
}
const valid = campaign.includes
if (!valid(log.level) || !valid(log.unlock) || log.unlock >= levels.length) {
  log.level = 0
  log.unlock = 0
  log.playing = false
}
const visited = campaign.available(log)
const send = (type, data = {}) => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, level: state?.level, ...data }))
}
const radio = new Comms(
  opt,
  send,
  () => {
    silenceKeys()
    unlock()
  },
  () => {
    if (ui === 'play') lock()
  },
)
const fullscreen = () => {
  if (window.deadAirDesktop) return window.deadAirDesktop.toggleFullscreen()
  ;(document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
  ).catch(() => notice('浏览器未允许全屏，可按 F11 切换'))
}
$('fullBtn').onclick = fullscreen
$('audioBtn').onclick = () => {
  audio.start()
  opt.volume = opt.volume ? 0 : initial.volume
  setSettings()
}
document.addEventListener('pointerdown', () => audio.start(), { once: true })
document.addEventListener('keydown', () => audio.start(), { once: true })
function silenceKeys() {
  audio.stopShoes()
  opt.focus = false
  held.clear()
  drag = false
  if (player) sendKeys()
}
function unlock() {
  if (document.pointerLockElement) {
    ignoreLock = true
    document.exitPointerLock()
  }
}
function lock() {
  if (document.pointerLockElement || !$('view').requestPointerLock) return
  try {
    $('view')
      .requestPointerLock()
      ?.catch(() => {})
  } catch {}
}
function choose(i) {
  const b = [...$('buttons').children]
  menuIndex = (i + b.length) % b.length
  b.forEach((el, j) => {
    el.classList.toggle('active', menuIndex === j)
    el.tabIndex = menuIndex === j ? 0 : -1
  })
}
function home(error) {
  radio.leave()
  wireState = null
  peers = new RemoteMotion()
  preview = null
  const prev = socket
  socket = null
  prev?.close()
  serial++
  if (world) {
    world.ticket = (world.ticket || 0) + 1
    world.dispose()
  }
  state = map = player = panel = null
  inGame = false
  id = 0
  ui = 'home'
  backAction = null
  low = overview = false
  silenceKeys()
  unlock()
  $('lens').className = ''
  show('view', false)
  show('cover')
  show('home')
  show('hud', false)
  show('overlay', false)
  show('notice', false)
  audio.score(-1)
  const menu = []
  if (log.playing)
    menu.push([
      'resume',
      '继续游戏 <small>Level ' +
        episodes[log.level].layer.number +
        (log.save?.stage >= 0
          ? ' · ' +
            (log.save.stage === (log.save.rev === 4 ? 3 : 8) ? '出口' : '现场 ' + pad(log.save.stage + 1))
          : '') +
        '</small>',
    ])
  menu.push(
    ['new', '开始游戏'],
    ['online', '联机游戏'],
    ['chapters', '章节选择'],
    ['settings', '游戏设置'],
    ['help', '操作与署名'],
    ['quit', '退出游戏'],
  )
  $('buttons').innerHTML = menu
    .map(([k, t], i) => {
      const digit = i + (log.playing ? 0 : 1)
      return action(k, '<span class="dial" aria-hidden="true">' + pad(digit) + '</span>' + t, '')
    })
    .join('')
  $('buttons')
    .querySelectorAll('button')
    .forEach((button, i) => {
      button.setAttribute('aria-keyshortcuts', String(i + (log.playing ? 0 : 1)))
    })
  bind($('buttons'), mainAction)
  ;[...$('buttons').children].forEach((el, i) => {
    const select = () => {
      if (menuIndex !== i) {
        audio.play('gear', 0.08, 0.68, 0, 0, 0.11)
        choose(i)
      }
    }
    el.onpointerenter = select
    el.onfocus = select
  })
  choose(0)
  if (error) notice(error, 6000)
}
function mainAction(a) {
  audio.start()
  audio.cue('click')
  if (a === 'new' || a === 'resume') connect('create', true, a === 'new' ? 0 : log.level, a === 'resume')
  if (a === 'online') {
    startLevel = log.playing ? log.level : 0
    online()
  }
  if (a === 'chapters') chapters()
  if (a === 'settings') settings(home)
  if (a === 'help') help(home)
  if (a === 'quit') confirmQuit(home)
}
function confirmQuit(back) {
  const endingRoom = inGame && !state.solo && state.host === id && window.deadAirDesktop && !targetHost
  const info = endingRoom
    ? '关闭本机游戏服务后，队友也会断开连接。'
    : inGame && !preview
      ? '已保留最近的记录点。'
      : ''
  sheet(
    'quit',
    'STOP  /  EJECT',
    '退出游戏？',
    '<p>' + info + '</p>' + acts(action('cancel', '取消'), action('confirmQuit', '退出游戏', 'secondary')),
    (k) => {
      if (k === 'cancel') return back()
      if (k !== 'confirmQuit') return
      if (inGame) remember(state, true)
      if (window.deadAirDesktop) return window.deadAirDesktop.quit()
      home()
      window.close()
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
      notice('游戏已结束。浏览器限制自动关页时，按 Ctrl + W 关闭此标签页。', 8000)
    },
    back,
  )
}
let backAction
function overlay(name, markup, handler, back = null, style = '') {
  ui = name
  radio.screen(ui)
  show('pocketsHUD', false)
  backAction = back
  const el = $('overlay')
  el.className = style
  el.innerHTML = markup
  el.scrollTop = 0
  show('overlay')
  show('home', false)
  bind(el, (k, button) => {
    audio.cue('click')
    if (k === 'back') back?.()
    else handler?.(k, button)
  })
}
function sheet(name, cap, title, body, handler, back, wide = false) {
  overlay(
    name,
    '<section class="sheet ' +
      (wide ? 'wide' : '') +
      '"><div class="eyeline">' +
      cap +
      (back ? action('back', icon('arrow') + ' 返回', '') : '') +
      '</div><h2>' +
      title +
      '</h2>' +
      body +
      '</section>',
    handler,
    back,
  )
}
function chapters() {
  let s = ''
  s +=
    '<div class="chapterList">' +
    campaign.order
      .map((i, pos) =>
        action(
          i,
          '<span>' +
            pad(pos + 1) +
            '</span><span>' +
            episodes[i].title +
            '</span>' +
            (visited.has(i) ? (i < levels.length && log.tapes & (1 << i) ? icon('tape') : '▶') : '—'),
          'choose',
          !visited.has(i),
        ),
      )
      .join('') +
    '</div>'
  s += acts(
    action('side', '支线录像'),
    action('reels', '现场试玩'),
    action('archive', icon('tape') + '　遗失录音　' + tapes(log.tapes) + ' / 10', 'secondary'),
  )
  sheet(
    'chapters',
    'CHAPTERS',
    '章节选择',
    s,
    (k) =>
      k === 'side'
        ? sideTapes()
        : k === 'reels'
          ? reels()
          : k === 'archive'
            ? archive(chapters)
            : connect('create', true, +k),
    home,
    true,
  )
}
function sideTapes() {
  sheet(
    'side',
    'NIGHT SHIFT',
    '支线录像',
    '<div class="chapterList">' +
      episodes
        .slice(10)
        .map((l, i) =>
          action(
            10 + i,
            '<span>' + String.fromCharCode(65 + i) + '</span><span>' + l.title + '</span>▶',
            'choose',
          ),
        )
        .join('') +
      '</div><p>独立录像，可在联机大厅选择。不会覆盖主线存档。</p>',
    (k) => connect('create', true, +k, false, true),
    chapters,
  )
}
function reels() {
  const labels = levels
    .map((l, i) => action(i, '<span>' + l.title + '</span><small>' + '调查现场' + '　▶</small>', 'choose'))
    .join('')
  sheet(
    'reels',
    'FIELD RECORDINGS　/　2.8',
    '现场试玩',
    '<p>选一层，再选一段录像。试玩不会写入主线存档。</p><div class="reelList reelFloors">' + labels + '</div>',
    (k) => chooseReel(+k),
    chapters,
    true,
  )
}
function chooseReel(level) {
  const m = layout(level)
  const labels = m.zones
    .map((z) =>
      action(
        'scene-' + z.no,
        '<img alt="" src="/prints/' +
          level +
          '-' +
          z.no +
          '.jpg"><span><small>' +
          pad(z.no + 1) +
          '　' +
          z.task.name +
          '</small><strong>' +
          z.task.title +
          '</strong></span>',
        'choose',
      ),
    )
    .join('')
  sheet(
    'scenes',
    'FIELD RECORDINGS　/　2.8',
    m.l.title,
    '<div class="reelList reelScenes">' + labels + '</div>',
    (k) => {
      const stage = Number(k.slice(6))
      const anchor = m.zones[stage].sites[0].id
      preview = {
        rev: 4,
        level,
        stage,
        anchor,
        done: [],
        power: [0, 1, 0, 0],
        clocks: [2, 3, 12],
        nonce: Math.floor(Math.random() * 4294967296),
        field: fieldState(m.zones[stage]),
      }
      connect('create', true, level)
    },
    reels,
    true,
  )
}
function archive(back) {
  const txt = levels
    .map((l, i) =>
      log.tapes & (1 << i)
        ? action(i + 1, '▶　' + esc(l.note), 'choose')
        : '<small>' + pad(i + 1) + '　未收录</small>',
    )
    .join('<div class="rule"></div>')
  sheet(
    'archive',
    'ARCHIVE　/　' + tapes(log.tapes) + ' OF 10',
    '遗失录音',
    txt,
    (k) => audio.speak('log' + k),
    () => {
      audio.stopSpeech()
      back()
    },
    true,
  )
}
let captureButton
function stopCapture() {
  if (!captureButton) return
  captureButton.removeAttribute('aria-pressed')
  captureButton.querySelector('kbd').textContent = label(captureButton.dataset.a)
  captureButton = null
  $('bindingMessage').textContent = '选择操作，再按新键。Esc 取消。'
}
function keyboardSettings(back) {
  const rows = groups
    .map(
      ([title, rows]) =>
        '<h3>' +
        title +
        '</h3><div class="keyRows">' +
        rows.map(([id, name]) => action(id, name + '<kbd>' + label(id) + '</kbd>', 'keyChoice')).join('') +
        '</div>',
    )
    .join('')
  sheet(
    'bindings',
    'INPUT  /  01',
    '按键设置',
    '<div class="keyTools"><span id="bindingMessage" role="status">选择操作，再按新键。Esc 取消。</span>' +
      action('defaults', '恢复默认键位', '') +
      '</div><div class="keyList">' +
      rows +
      '</div>' +
      '<small>左右 Shift、Ctrl 通用。鼠标右键使用物品，Esc 返回，输入消息时回车发送。</small>' +
      acts(action('back', '完成')),
    (id, button) => {
      const same = button === captureButton
      stopCapture()
      if (same) return
      if (id === 'defaults') {
        bindings.load()
        save('bindings', {})
        keyboardSettings(back)
        return
      }
      captureButton = button
      button.setAttribute('aria-pressed', 'true')
      button.querySelector('kbd').textContent = '…'
      $('bindingMessage').textContent = '按下新键，或按 Esc 取消。'
    },
    () => {
      stopCapture()
      settings(back)
    },
    true,
  )
}
function settings(back) {
  const slider = (k, title, min, max, step) =>
    '<label class="row">' +
    title +
    '<input type="range" data-setting="' +
    k +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    opt[k] +
    '"><output>' +
    opt[k] +
    '</output></label>'
  const toggle = (k, title) =>
    '<label class="row">' +
    title +
    '<input type="checkbox" data-setting="' +
    k +
    '" ' +
    (opt[k] ? 'checked' : '') +
    '></label>'
  let s =
    action('bindings', '按键设置<span>更改键位　›</span>', 'choose bindLink') +
    slider('volume', '总音量', 0, 100, 1) +
    '<label class="row">麦克风<select data-setting="voiceMode">' +
    [`按住 ${label('KeyV')} 说话`, `按 ${label('KeyV')} 切换开关`, '关闭麦克风']
      .map(
        (text, i) =>
          '<option value="' + i + '" ' + (opt.voiceMode === i ? 'selected' : '') + '>' + text + '</option>',
      )
      .join('') +
    '</select></label>' +
    slider('voiceVolume', '队友语音', 0, 100, 1) +
    slider('music', '背景音乐', 0, 100, 1) +
    '<label class="row">试听配乐<select id="audition"><option value="-1">主菜单</option>' +
    score
      .map(([level, title], i) => '<option value="' + i + '">Level ' + level + ' · ' + title + '</option>')
      .join('') +
    '</select></label>' +
    slider('bright', '画面亮度', 0.65, 1.65, 0.01) +
    slider('sensitivity', '鼠标灵敏度', 0.25, 3, 0.05) +
    slider('fov', '视野角度', 55, 90, 1)
  s +=
    '<label class="row">画面精度<select data-setting="quality">' +
    [
      [1.5, '电影 · 150% / 动态反射'],
      [1.25, '极高 · 2K 材质 / 独显'],
      [1, '高 · 全分辨率'],
      [0.8, '中 · 80%'],
      [0.6, '低 · 60% 关闭反射'],
    ]
      .map(
        ([v, t]) =>
          '<option value="' + v + '" ' + (opt.quality === v ? 'selected' : '') + '>' + t + '</option>',
      )
      .join('') +
    '</select></label>'
  s +=
    toggle('motion', '步行与待机镜头晃动') +
    toggle('flicker', '灯光闪烁与闪光') +
    toggle('recording', '磁带颗粒与镜头畸变') +
    toggle('indicators', '录像时间码与状态标识') +
    '<label class="row">道具快捷栏<select data-setting="pockets">' +
    ['关闭', '拾取或切换时显示', '常显']
      .map(
        (name, i) =>
          '<option value="' + i + '" ' + (i === opt.pockets ? 'selected' : '') + '>' + name + '</option>',
      )
      .join('') +
    '</select></label>' +
    toggle('captions', '对白与危险提示')
  s += acts(
    action('reset', '恢复默认', 'secondary'),
    action('full', '切换全屏', 'secondary'),
    action('back', '完成'),
  )
  sheet(
    'settings',
    'OPTIONS',
    '游戏设置',
    s,
    (k) => {
      if (k === 'bindings') keyboardSettings(back)
      if (k === 'full') fullscreen()
      if (k === 'reset') {
        audio.track(audio.index)
        Object.assign(opt, initial)
        setSettings()
        settings(back)
      }
    },
    () => {
      audio.track(audio.index)
      back()
    },
  )
  const audition = $('audition')
  audition.value = String(Math.max(-1, audio.index))
  audition.onchange = () => audio.track(Number(audition.value), true)
  document.querySelectorAll('[data-setting]').forEach(
    (el) =>
      (el.oninput = () => {
        opt[el.dataset.setting] = el.type === 'checkbox' ? el.checked : Number(el.value)
        if (el.nextElementSibling) el.nextElementSibling.value = el.value
        setSettings(el.dataset.setting === 'quality')
      }),
  )
}
function help(back) {
  sheet(
    'help',
    'CAM 04  /  1998',
    '操作与署名',
    keys() + acts(action('source', '层级出处', 'secondary'), action('credits', '制作与授权', 'secondary')),
    (k) => {
      if (k === 'source')
        return sheet(
          'source',
          'RECORDS',
          '层级出处',
          '<div class="sourceList">' +
            episodes
              .map(
                (l) =>
                  '<div><strong>' +
                  l.title +
                  '</strong><small>' +
                  l.layer.author +
                  '　译　' +
                  l.layer.translator +
                  '</small><a target="_blank" rel="noopener" href="' +
                  l.layer.source +
                  '">中文原页</a>　<a target="_blank" rel="noopener" href="' +
                  l.layer.publicForum +
                  '">英文论坛</a>　<a target="_blank" rel="noopener" href="' +
                  l.layer.forum +
                  '">中文论坛（需登录）</a></div>',
              )
              .join('') +
            '</div><small>层级设定改编自后室中文维基，遵循 <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>。市话局剧情与谜题为原创，实体按对应条目改编。</small>',
          null,
          () => help(back),
          true,
        )
      sheet('credits', 'CREDITS', '制作与授权', credits(), null, () => help(back))
    },
    back,
    true,
  )
}
function online() {
  const opts =
    campaign.order
      .map((i, pos) =>
        !visited.has(i)
          ? ''
          : '<option value="' +
            ('route-' + i) +
            '" ' +
            (startLevel === i ? 'selected' : '') +
            '>' +
            pad(pos + 1) +
            '　' +
            episodes[i].title +
            '</option>',
      )
      .join('') +
    episodes
      .slice(10)
      .map((l, i) => '<option value="' + (10 + i) + '">独立录像　' + l.title + '</option>')
      .join('')
  sheet(
    'online',
    'LOCAL NETWORK　/　1 – 4',
    '联机游戏',
    '<label class="row">呼号<input id="name" type="text" maxlength="12" placeholder="值班员" value="' +
      esc(log.name) +
      '"></label>' +
      '<label class="row">起始章节<select id="start">' +
      opts +
      '</select></label>' +
      acts(
        action('host', '新建房间'),
        log.playing && log.save ? action('restore', '从存档开房', 'secondary') : '',
      ) +
      '<div class="rule"></div>' +
      '<small>队友加入　填写房主的局域网或蒲公英地址，以及游戏大厅的六位号。</small>' +
      '<label class="row">房主地址<input id="hostIP" placeholder="局域网或蒲公英 IPv4，可带端口" autocomplete="off"></label>' +
      '<label class="row">房间号<input id="code" type="text" maxlength="6" inputmode="numeric" autocomplete="off" placeholder="六位数字" value="' +
      esc(code) +
      '"></label>' +
      acts(action('join', '加入房间', 'secondary')),
    (k) => {
      log.name = $('name').value.trim().slice(0, 12)
      setRecord()
      code = $('code').value.trim()
      const choice = $('start').value
      startLevel = Number(choice.replace(/^route-/, ''))
      if (k === 'join' && !/^\d{6}$/.test(code)) {
        notice('请输入游戏大厅的六位房间号，蒲公英密码只在蒲公英里使用')
        return
      }
      const peer = $('hostIP')
        .value.trim()
        .replace(/^https?:\/\//, '')
        .split('/')[0]
      if (k === 'join' && peer && !/^(?:[0-9]{1,3}\.){3}[0-9]{1,3}(:[0-9]{1,5})?$/.test(peer))
        return notice('请填写房主 IPv4 和端口')
      if (
        k === 'join' &&
        peer &&
        (+peer.split(':')[1] > 65535 ||
          peer
            .split(':')[0]
            .split('.')
            .some((n) => +n > 255))
      )
        return notice('房主地址无效')
      targetHost = k === 'join' && peer ? peer + (peer.includes(':') ? '' : ':1717') : ''
      connect(
        k === 'join' ? 'join' : 'create',
        false,
        k === 'restore' ? log.level : startLevel,
        k === 'restore',
        k === 'host' && !choice.startsWith('route-'),
      )
    },
    home,
  )
  $('code').onkeydown = (e) => {
    if (e.key === 'Enter') document.querySelector('[data-a=join]').click()
  }
}
function updateLobby() {
  const isHost = state.host === id
  if (ui !== 'lobby' || !$('members') || $('members').dataset.host !== String(isHost)) {
    sheet(
      'lobby',
      'CO-OP　/　' + pad(campaign.position(state.level) + 1) + ' ' + episodes[state.level].title,
      '等待接入',
      '<div class="row">房间号<b class="roomno">' +
        state.code +
        '</b></div><div id="members" class="roster" data-host="' +
        isHost +
        '"></div><div class="rule"></div>' +
        '<small>队友填写房主地址和房间号。使用蒲公英时选虚拟网卡地址。<br>' +
        label('Enter') +
        ' 文字聊天　' +
        [`按住 ${label('KeyV')} 说话`, `按 ${label('KeyV')} 切换通话`, '麦克风已关闭'][opt.voiceMode] +
        '</small><div id="addresses"></div>' +
        acts(
          action('leave', '离开房间', 'secondary'),
          action('go', isHost ? '开始游戏' : '等待房主开始', 'primary', !isHost),
        ),
      (k) => (k === 'leave' ? home() : send('start')),
      home,
    )
    renderAddresses()
  }
  html(
    'members',
    state.players
      .map(
        (q) =>
          '<div class="row"><span>' +
          esc(q.name) +
          (q.id === id ? '　·　你' : '') +
          '</span><small>' +
          (q.id === state.host ? '房主' : '已就绪') +
          '</small></div>',
      )
      .join(''),
  )
}
function renderAddresses() {
  if ($('addresses'))
    html(
      'addresses',
      targetHost
        ? '<div class="address">' + esc(targetHost) + '</div>'
        : addresses.length
          ? addresses.map((a) => '<div class="address">' + esc(a) + '/?room=' + state.code + '</div>').join('')
          : '<small>使用房主的局域网 IP 和端口 ' + esc(location.port || '80') + '</small>',
    )
}
let targetHost = ''
function connect(type, solo, level, continuing = false, standalone = false) {
  audio.start()
  sheet('link', 'CONNECTING', '正在拨号', '<p>等待总机应答…</p>', null, home)
  const ws = (socket = new WebSocket(
    (location.protocol === 'https:' ? 'wss://' : 'ws://') +
      ((type === 'join' && targetHost) || location.host) +
      '/link',
  ))
  const timer = setTimeout(() => {
    if (socket === ws && !id) home('连接超时，请检查房主地址和端口')
  }, 9000)
  ws.onopen = () => {
    if (socket === ws)
      send(type, {
        name: log.name,
        sync: 1,
        continuous: !preview && !standalone && (!continuing || log.save?.continuous === true),
        crossroads: !preview && (!continuing || log.save?.continuous === true || log.save?.escape != null),
        radio: true,
        solo,
        level,
        code,
        tapes: log.tapes,
        save: preview || (continuing ? log.save : undefined),
      })
  }
  ws.onmessage = (evt) => {
    if (socket === ws) receive(JSON.parse(evt.data))
  }
  ws.onclose = () => {
    clearTimeout(timer)
    if (socket === ws) home('与总机的连接已断开。可以从最近的记录点继续。')
  }
}
function receive(m) {
  if (m.type === 'error') {
    home(m.message)
    return
  }
  if (m.type === 'hello') {
    id = m.id
    radio.join(m, socket.url)
    return
  }
  if (m.type === 'omen') {
    if (inGame && opt.captions && warnings[m.kind]) logLine(warnings[m.kind], 3350)
    return
  }
  if (m.type === 'line') {
    if (m.caught === id && world && state) world.caughtUntil = state.t + 0.72
    if (m.caught && m.caught !== id) audio.cue('slam')
    else audio.cue(m.sfx, m)
    if (inGame && opt.captions && (m.log != null || m.call)) logLine(m.text, m.log != null ? 11000 : 7600)
    if (inGame && m.text && !m.call && m.log == null) logLine(m.text, 4100)
    if (panel && m.text) {
      if (['relay', 'reader', 'sluice', 'xray'].includes(panel.kind) && m.sfx === 'alarm') panel.reject?.()
      const status = $('errorMsg')
      if (status && m.sfx === 'alarm') status.textContent = 'ERR  04'
    }
    if (!preview && m.log != null) {
      log.tapes |= 1 << m.log
      setRecord()
    }
    return
  }
  if (m.type === 'panel' && inGame) {
    puzzle(m)
    return
  }
  if (m.type === 'unlock') {
    audio.cue('unlock')
    if (m.text) logLine(m.text, 9000)
    if (world) world.relayTime = state?.t || 0
    if (panel && !preview) resume()
    if (map?.idx === 0 && state?.s.stage === -1)
      audio.trace(sequence(state.s.nonce), (audio.buffers.call1?.duration || 6.7) + 0.62)
    return
  }
  if (radio.receive(m)) return
  if (m.type === 'delta') {
    if (!wireState || wireState.seq + 1 !== m.seq) {
      send('resync')
      return
    }
    try {
      m = { ...applyChanges(wireState, m.edits), seq: m.seq }
    } catch {
      wireState = null
      send('resync')
      return
    }
  }
  if (m.type !== 'state') return
  wireState = m
  radio.roster(m.players)
  peers.push(m, performance.now())
  state = m
  lastMsg = performance.now()
  if (m.phase === 'lobby') {
    updateLobby()
    return
  }
  if (m.phase === 'end') {
    if (ui !== 'end' && ui !== 'archive' && ui !== 'credits') ending()
    return
  }
  const q = m.players.find((p) => p.id === id)
  if (!q) return
  if (preview && m.s.stage > preview.stage) {
    home()
    reels()
    notice('本段录像结束，已返回试玩列表。')
    return
  }
  if (map?.episode !== m.level) {
    loadFloor(m.level, q).catch((err) => {
      console.error(err)
      home('无法载入 3D 场景，请启用 WebGL 2 和硬件加速后重试。')
    })
    return
  }
  if (!player) return
  syncFloor(m)
  remember(m)
  const old = player
  player = motion.receive(map, old, q, lastMsg, inGame && ui === 'play' && !m.paused)
  if (q.backstage && !old.backstage) {
    player.yaw = 0
    player.pitch = 0
  }
  if (q.hidden != null && old.hidden == null) {
    player.yaw = map.items[q.hidden].rot + Math.PI
    player.pitch = 0
  }
  if (q.down || q.out) {
    low = false
    if (panel || ui === 'bag') resume()
  } else if (old.down > 0) {
    player.yaw = q.yaw
    player.pitch = q.pitch
  }
  if (
    panel &&
    (m.s.open || panel.stage !== m.s.stage || (panel.kind === 'bench' && m.s.field.used.includes(panel.site)))
  ) {
    resume()
    return
  }
  if (panel && panel.kind === 'switch') updateSwitches()
}
function syncFloor(m) {
  if (map.idx === 2) map.surfaceY = poolSurface(m.s, m.t)
  if (m.s.coast) map.openMask = m.s.coast.doors
  if (m.s.court) map.openDoor = m.s.court.open
  if (m.s.aerie) map.joined = m.s.aerie.turn === 1
  if (m.s.summit) map.summitTime = m.s.summit.time
  if (m.s.desert) map.desertOpen = m.s.open
  if (m.s.airport) map.boarding = m.s.open
  if (m.s.sewer) map.sewerState=m.s.sewer
  if (m.s.city) map.cityState = m.s.city
  if (m.s.town) map.townState = m.s.town
  if (m.s.farm) map.fieldState = m.s.farm
  map.setStage(m.s.stage)
  map.features.setDoors(m.s.doors)
  map.garage?.setFleet(m.s.fleet)
}
async function loadFloor(idx, q) {
  const current = ++serial
  inGame = false
  panel = null
  low = false
  overview = false
  const transfer = world?.threshold
  const reuse = transfer?.id === idx && transfer.ready && !transfer.closed
  map = reuse ? transfer.layout() : layout(idx)
  syncFloor(state)
  motion = new Prediction()
  visualTime = state.t
  player = { ...q }
  if (preview) {
    const target = map.items[preview.anchor]
    player.yaw = Math.atan2(player.x - target.x, player.z - target.z)
    player.pitch = -0.113
  } else if (valid(idx) && (state.continuous || idx < levels.length)) {
    log.playing = true
    log.level = idx
    visited.add(idx)
    log.visited = [...visited]
    if (!state.continuous) log.unlock = Math.max(log.unlock, idx)
  }
  remember(state, true)
  silenceKeys()
  unlock()
  show('home', false)
  show('hud', false)
  $('lens').className = ''
  $('subtitles').replaceChildren()
  const l = episodes[idx]
  overlay(
    'intro',
    '<article class="intro leader"><div class="kicker">TAPE ' +
      pad(campaign.position(idx) + 1) +
      '　　1998.10.17</div><h2>' +
      l.title +
      '</h2><p>' +
      controlHint(
        preview
          ? map.zones[preview.stage].task.why + '<br>' + (safety[idx] || '')
          : l.subtitle + '<br>' + (safety[idx] ?? l.intro + '<br>' + l.mission),
      ) +
      '</p><button id="enter" disabled>读带中</button></article>',
    null,
    home,
    'story',
  )
  if (!world) world = new World($('view'))
  audio.score(idx)
  const staged = reuse && (await transfer.take(idx))
  if (current !== serial || !state || ui !== 'intro') {
    staged?.retire()
    return
  }
  if (staged) {
    world.retire()
    world = staged
    syncFloor(state)
    world.resize(opt.quality)
    await world.qualityReady
  } else {
    world.resize(opt.quality)
    await world.load(map, q)
  }
  if (current !== serial || !state || ui !== 'intro') return
  if (!preview) world.threshold = new Threshold(world, state.continuous, id)
  world.draw(player, state, 0, 0.02, opt)
  show('cover', false)
  show('view')
  const b = $('enter')
  b.disabled = false
  b.textContent = '播放'
  b.onclick = () => {
    if (current !== serial) return
    audio.start()
    send('ready')
    inGame = true
    audio.cue('door')
    resume()
  }
}
function pause() {
  if (!inGame) return
  unlock()
  silenceKeys()
  send('pause', { value: true })
  remember(state, true)
  sheet(
    'pause',
    state.solo ? 'Ⅱ  PAUSE' : '●  LIVE    ' + state.code,
    map.l.title,
    acts(action('continue', '继续')) +
      acts(action('settings', '设置', 'secondary'), action('help', '操作', 'secondary')) +
      acts(
        action('leave', preview ? '退出试玩' : '返回主菜单', 'secondary'),
        action('quit', '退出游戏', 'secondary'),
      ),
    (k) => {
      if (k === 'continue') resume()
      if (k === 'quit') confirmQuit(pause)
      if (k === 'settings') settings(pause)
      if (k === 'help') help(pause)
      if (k === 'leave') home()
    },
    resume,
  )
}
function resume() {
  if (panel?.kind === 'relay') audio.stopTrace()
  ui = 'play'
  radio.screen(ui)
  backAction = null
  panel = null
  show('overlay', false)
  show('hud')
  send('pause', { value: false })
  lock()
}
function ending() {
  serial++
  unlock()
  inGame = false
  panel = null
  show('hud', false)
  show('cover')
  show('view', false)
  $('lens').className = ''
  if (!state.continuous && state.level >= 10) {
    audio.score(-1)
    audio.cue('tape')
    const c = episodes[state.level]
    return sheet(
      'end',
      'END OF TAPE',
      c.title,
      '<p>' +
        esc(epilogue[c.layer.number]) +
        '</p>' +
        acts(action('home', '收起录像')),
      () => home(),
      home,
    )
  }
  log.finished = true
  log.playing = false
  log.unlock = 9
  for (const id of campaign.order) visited.add(id)
  log.visited = [...visited]
  log.tapes |= state.tapes
  setRecord()
  audio.score(-2)
  audio.cue('tape')
  const good = tapes(state.tapes) === 10
  overlay(
    'end',
    '<article class="intro"><div class="kicker">END　/　' +
      (good ? 'DAYBREAK' : 'REDIAL') +
      '</div><h2>' +
      (good ? '天亮以前' : '无人接听') +
      '</h2><p>' +
      (good
        ? '十段录音连成一句完整的话。你睁开眼，妹妹握着你的手。病房外，窗帘被清晨的风轻轻吹开。墙上的电话终于安静了。'
        : '你从市话局走了出来。街对面的公用电话忽然响起。听筒里是你自己的声音，又在问八年前的那个问题。找齐十段录音，也许就能挂断这通电话。') +
      '</p>' +
      '<p class="hint">已撤离　·　录音 ' +
      tapes(state.tapes) +
      ' / 10　·　耗时 ' +
      left(state.elapsed) +
      '　·　信号中断 ' +
      state.deaths +
      ' 次</p>' +
      action('back', '返回主菜单', '') +
      '</article>',
    null,
    home,
    'story',
  )
}
function updateSwitches() {
  if (!$('switches')) return
  const lamps = $('switches').querySelectorAll('span')
  const bank = state.s.power
  bank.forEach((v, i) => {
    if (lamps[i]) lamps[i].className = v ? 'on' : ''
  })
}
function puzzle(m) {
  silenceKeys()
  unlock()
  panel = m
  panel.stage = state.s.stage
  if (m.kind === 'relay') {
    if (map.items[m.id]?.sector !== panel.stage) return resume()
    return relay(panel, state.s, overlay, resume, audio, send)
  }
  if (m.kind === 'xray') {
    if (map.items[m.id]?.sector !== panel.stage) return resume()
    return examine(panel, state.s, overlay, resume, audio, send)
  }
  if (m.kind === 'sluice') {
    if (map.items[m.id]?.sector !== panel.stage) return resume()
    return sluice(panel, state.s, overlay, resume, audio, send)
  }
  if (m.kind === 'reader') {
    if (map.items[m.id]?.sector !== panel.stage) return resume()
    return inspect(panel, state.s, overlay, resume, audio, send)
  }
  if (m.kind === 'bench') {
    const o = map.items[m.id]
    if (!o || o.sector !== panel.stage) return resume()
    return installBench(panel, map.zones[panel.stage].task, o, overlay, resume, audio, send)
  }
  const type = m.kind,
    mel = type === 'melody',
    sw = type === 'switch'
  let value = '',
    lim = type === 'code' ? 3 : mel ? 5 : 4
  const labels = sw
    ? ['1', '2', '3', '4']
    : mel
      ? ['低', '中', '高', '清除', '重播', '确认']
      : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '删除', '0', '确认']
  const markup = sw
    ? '<div id="switches" class="pad switches ' +
      '">' +
      labels.map((t) => action(+t - 1, '<span></span>' + t, '')).join('') +
      '</div>'
    : '<div class="screen" id="digits"></div><div class="pad">' +
      labels.map((t, i) => action(mel && i < 3 ? i + 1 : t, t, '')).join('') +
      '</div>'
  function render() {
    if (!sw)
      $('digits').textContent =
        (mel ? [...value].map((c) => ['低', '中', '高'][c - 1]).join('') : value) +
        '_'.repeat(lim - value.length)
  }
  function press(k) {
    if (sw) {
      send('solve', { id: m.id, value: Number(k) })
      return
    }
    if (k === '确认') {
      if (value.length !== lim) {
        $('errorMsg').textContent = 'ERR  0' + (lim - value.length)
        return
      }
      send('solve', { id: m.id, value })
      value = ''
    } else if (k === '删除') value = value.slice(0, -1)
    else if (k === '清除') value = ''
    else if (k === '重播') {
      const arr = state.s.clues[1].split('  ·  ')
      arr.forEach((n, i) => audio.note(['低', '中', '高'].indexOf(n) + 1, i * 0.55))
    } else if (value.length < lim && /^[0-9]$/.test(k)) {
      if (mel) {
        if (!['1', '2', '3'].includes(k)) return
        audio.note(k)
      }
      value += k
    }
    render()
  }
  sheet(
    'puzzle',
    'DAX–78     № ' + pad(map.idx + 1) + '-' + pad(m.id),
    {
      switch: '配线盘',
      code: '车库门禁',
      melody: '试音键盘',
      reverse: '倒放录音机',
    }[type],
    '<div class="machineFace">' + markup + '<small class="mono" id="errorMsg">READY</small></div>',
    press,
    resume,
  )
  $('overlay').className = 'terminal'
  panel.press = press
  if (sw) updateSwitches()
  render()
}

let watched = null
function watch(step = 0, source = state) {
  const people = source.players.filter((q) => q.id !== id && q.ready && !q.down && !q.out)
  if (!people.length) return null
  const i = Math.max(
    0,
    people.findIndex((q) => q.id === watched),
  )
  const q = people[(i + step + people.length) % people.length]
  watched = q.id
  return { ...q, spectating: true, hidden: null, concealed: q.hidden != null }
}
let selected = -1,
  bagKey = ''
function openBag() {
  if (player.down || player.out || player.hidden != null) return
  silenceKeys()
  unlock()
  selected = -1
  bagKey = ''
  renderBag()
}
function renderBag() {
  const { bag, slot } = player,
    stamp = JSON.stringify([bag, slot, selected])
  if (stamp === bagKey) {
    const meter = $('reserve')
    if (meter) meter.value = player.stamina
    return
  }
  bagKey = stamp
  overlay(
    'bag',
    kitMarkup(bag, slot, selected),
    (key) => {
      if (selected >= 0) return swapBag(Number(key))
      selected = Number(key)
      renderBag()
    },
    resume,
    'inventory',
  )
  bindKit($('overlay'), bag, slot, selected, (from, to) => {
    selected = from
    swapBag(to)
  })
  $('reserve').value = player.stamina
}
function swapBag(to) {
  if (selected >= 0) send('swap', { from: selected, to })
  else send('slot', { slot: to })
  selected = -1
  renderBag()
}
function controls() {
  const has = (k) => (held.has(k) ? 1 : 0)
  return {
    fwd: has('KeyW') - has('KeyS'),
    rise: !!(map?.l?.deep && has('Space')),
    side: has('KeyD') - has('KeyA'),
    run: !!has('ShiftLeft'),
    low: !!(has('ControlLeft') || low),
    lean: has('KeyE') - has('KeyQ'),
  }
}
let lastIdleAt = 0,
  lastYaw,
  lastPitch
function sendKeys(periodic = false) {
  if (!player || !inGame) return
  const input = controls(),
    now = performance.now()
  if (
    periodic &&
    !input.fwd &&
    !input.side &&
    !input.lean &&
    player.yaw === lastYaw &&
    player.pitch === lastPitch &&
    now - lastIdleAt < 150
  )
    return
  lastYaw = player.yaw
  lastPitch = player.pitch
  lastIdleAt = now
  send('keys', motion.input({ ...input, focus: !!opt.focus, yaw: player.yaw, pitch: player.pitch }, now))
}
document.addEventListener('keydown', (e) => {
  if (ui === 'bindings' && captureButton) {
    e.preventDefault()
    if (e.repeat || e.isComposing) return
    if (e.code === 'Escape') return stopCapture()
    const error = bindings.bind(captureButton.dataset.a, e.code)
    if (error) {
      $('bindingMessage').textContent = error
      return
    }
    save('bindings', Object.fromEntries(bindings.codes))
    stopCapture()
    return
  }
  const mapped = bindings.resolve(e.code)
  if (radio.key(e, mapped)) return
  const playing = ui === 'play' || ui === 'bag'
  const key = playing && e.code !== 'Escape' ? mapped : e.code
  if (playing && (mapped || e.code === 'Tab' || e.code === 'Space')) e.preventDefault()
  if (!key) return
  if (ui === 'bag' && !e.repeat) {
    if (key === 'KeyB' || key === 'Escape') {
      resume()
      return
    }
    if (/^Digit[123]$/.test(key)) swapBag(Number(key.slice(-1)) - 1)
    return
  }
  if (key === 'Escape') {
    if (e.repeat) return
    if (ui === 'play') pause()
    else backAction?.()
    return
  }
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return
  if (
    ['Tab', 'Space', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(key) &&
    ['play', 'intro', 'puzzle', 'home'].includes(ui)
  )
    e.preventDefault()
  if (ui === 'home') {
    if (!e.repeat && /^Digit[0-6]$/.test(key)) {
      $('buttons')
        .querySelector('[aria-keyshortcuts="' + key.slice(-1) + '"]')
        ?.click()
      return
    }
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      choose(menuIndex + (key === 'ArrowDown' ? 1 : -1))
      $('buttons').children[menuIndex].focus({ preventScroll: true })
      audio.play('gear', 0.08, 0.68, 0, 0, 0.11)
    }
    if ((key === 'Enter' || key === 'Space') && !e.repeat) {
      const focused = e.target.closest?.('.tools button')
      ;(focused || $('buttons').children[menuIndex]).click()
    }
    return
  }
  if (ui === 'intro' && (key === 'Enter' || key === 'Space')) {
    $('enter')?.click()
    return
  }
  if (ui === 'puzzle' && ['relay', 'reader', 'sluice', 'xray', 'bench'].includes(panel?.kind)) {
    if (panel.kind === 'relay' && /^Key[A-E]$/.test(key)) {
      if (!e.repeat) panel.press('ear' + (key.charCodeAt(3) - 65))
      return
    }
    const k = panel.kind === 'relay' && key === 'Backspace' ? 'undo' : keymap[key] || e.key
    if (!e.repeat || ['up', 'down', 'left', 'right'].includes(k)) panel.press(k)
    return
  }
  if (ui === 'puzzle' && panel && !e.repeat) {
    if (panel.kind === 'switch') {
      if (/^[1-4]$/.test(e.key)) panel.press(+e.key - 1)
      return
    }
    if (key === 'Enter' || key === 'NumpadEnter') panel.press('确认')
    else if (key === 'Backspace') panel.press('删除')
    else if (/^\d$/.test(e.key)) panel.press(e.key)
    return
  }
  if (ui !== 'play') return
  if (!e.repeat) {
    if (player?.spectator) {
      if (key === 'KeyQ' || key === 'ArrowLeft') watch(-1)
      if (key === 'KeyE' || key === 'ArrowRight') watch(1)
      if (key === 'KeyP') pause()
      return
    }
    if (key === 'KeyH') {
      const s = state.s
      const notes = recording(map, s) || []
      if (map.idx === 0 && notes.length) {
        audio.trace(notes)
        if (opt.captions) logLine('带底杂音　' + lineCaption(s.nonce), 4100)
      } else notes.forEach((n, i) => audio.note(n + 1, i * 0.55))
    }
    held.add(key)
    if (key === 'KeyC') low = !low
    if (key === 'KeyR') opt.focus = true
    if (key === 'KeyM') overview = !overview
    if (key === 'Space') {
      sendKeys()
      if (motion.takeOff(map, player, controls())) send('jump')
    }
    if (key === 'KeyB') {
      openBag()
      return
    }
    if (/^Digit[123]$/.test(key)) send('slot', { slot: Number(key.slice(-1)) - 1 })
    if (key === 'KeyT' && map.idx === 9) send('light')
    if (key === 'KeyG') {
      sendKeys()
      if (player.seated || player.capacitor <= 0) send('pulse')
    }
    if (key === 'KeyF') {
      sendKeys()
      const focus = focusAction(map, player, state.s)
      if (focus) {
        const { item, target } = focus
        player.gesture = { ...reachGesture(map, player, focus, visualTime), inputId: motion.sequence }
        if (item) send('pick', { pick: item.id, target })
        else send('use', { classic: held.has('ShiftLeft'), target })
      }
    }
    if (key === 'KeyJ' && state.s.redial != null) send('redial', { id: state.s.redial })
    if (key === 'KeyZ') send('ping')
    if (key === 'KeyX') send('knock')
    if (key === 'KeyP') pause()
    sendKeys()
  }
})
document.addEventListener('keyup', (e) => {
  const key = bindings.resolve(e.code)
  if (key === 'KeyV') radio.voice.release()
  if (radio.open) return
  held.delete(key)
  if (key === 'KeyR') opt.focus = false
  if (ui === 'play') {
    const k = controls()
    if ((!k.side && !k.fwd) || !k.run) audio.stopShoes()
    sendKeys()
  }
})
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) {
    ignoreLock = false
    if (ui !== 'play') unlock()
    return
  }
  if (ignoreLock) {
    ignoreLock = false
    return
  }
  if (!radio.open && ui === 'play' && inGame) pause()
})
document.addEventListener('pointerlockerror', () => {
  drag = false
})
$('view').addEventListener('mousedown', (e) => {
  if (radio.open) {
    radio.close()
    lock()
    return
  }
  if (ui === 'play') {
    drag = true
    lock()
    if (e.button === 2) {
      sendKeys()
      send('item')
    }
  }
})
document.addEventListener('mouseup', (e) => {
  drag = false
})
$('view').oncontextmenu = (e) => e.preventDefault()
function look(x, y) {
  if (radio.open || ui !== 'play' || !player || player.out || player.down) return
  if (opt.focus) {
    x *= 0.28
    y *= 0.28
  }
  player.yaw -= x
  player.pitch = Math.max(-1.39, Math.min(1.39, player.pitch - y))
}
document.addEventListener('mousemove', (e) => {
  if (ui !== 'play' || (!document.pointerLockElement && !drag)) return
  const { movementX: x, movementY: y } = e
  if (
    !Number.isFinite(x + y) ||
    Math.abs(x) > Math.max(420, innerWidth * 0.44) ||
    Math.abs(y) > Math.max(300, innerHeight * 0.43)
  )
    return
  const scale = Math.min(0.0022 * opt.sensitivity, 0.34 / Math.max(1, Math.hypot(x, y)))
  look(x * scale, y * scale)
})
window.addEventListener('blur', () => {
  stopCapture()
  silenceKeys()
  if (inGame && ui === 'play' && state?.solo) pause()
})
window.addEventListener('resize', () => world?.resize(opt.quality))
setInterval(() => {
  if (inGame && ui === 'play' && !state?.solo) sendKeys(true)
}, 1000 / 30)
let frameAt = 0
function frame(ms) {
  const dt = Math.min(0.085, (ms - frameAt) / 1000)
  frameAt = ms
  requestAnimationFrame(frame)
  if (!inGame || !player || !state || !world?.scene) return
  radio.frame(ms, held.has('Tab'))
  let travel = 0
  if (ui === 'play' && !state.paused) {
    const k = controls()
    const turn = Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft'))
    const pitch = Number(held.has('ArrowDown')) - Number(held.has('ArrowUp'))
    if (turn || pitch) look(turn * dt * 2.13, pitch * dt * 1.56)
    if (state.solo && !player.down && !player.out)
      send(
        'keys',
        motion.input({ ...k, focus: !!opt.focus, yaw: player.yaw, pitch: player.pitch, step: dt }, ms),
      )
    travel = motion.advance(map, player, k, dt)
  }
  if (ui === 'bag') renderBag()
  if (state.paused && ui !== 'play') return audio.stopMovement()
  const rendered = peers.sample(state, id, ms)
  const spectator = player.spectator ? watch(0, rendered) : null
  const serverTime = state.t + Math.max(0, Math.min(0.1, (ms - lastMsg) / 1000))
  // 镜头时钟连续前进，消除消息到达时间的抖动。切层或长时间挂起时重新同步。
  visualTime =
    Math.abs(serverTime - visualTime) > 0.35
      ? serverTime
      : visualTime + dt + Math.min(dt * 0.15, Math.max(-dt * 0.15, (serverTime - visualTime - dt) * dt * 5))
  let cameraPlayer = spectator || player
  let shot = rendered
  const bus = rendered.s.city
  if (bus?.moving && !state.paused) {
    // Apply one render-time displacement to the cabin, passengers and camera.
    // Authoritative seats and F targets stay at snapshot time.
    const dz = -bus.speed * Math.max(-0.08, Math.min(0.1, visualTime - state.t))
    const ride = q => q.transit ? { ...q, z:q.z + dz, interpolated:true } : q
    cameraPlayer = ride(cameraPlayer)
    shot = {...rendered, players:rendered.players.map(ride), s:{...rendered.s, city:{...bus,z:bus.z+dz}}}
  }
  world.draw(cameraPlayer, sceneFrame(shot, visualTime), visualTime, dt, opt)
  hud(
    map,
    player,
    state,
    held.has('Tab') && ui === 'play',
    opt.motion && state.t < world.caughtUntil,
    overview,
    opt.indicators,
    ui === 'play' && !spectator ? opt.pockets : 0,
  )
  panel?.paint?.(state.s, state.t + Math.min(0.1, (ms - lastMsg) / 1000))
  if (panel?.warn) panel.warn(state, player, map)
  if (spectator) {
    $('status').textContent =
      '观战　' + spectator.name + (spectator.concealed ? '　·　藏匿中' : '') + '　　Q / E 切换队友'
    $('status').classList.add('spectating')
  } else $('status').classList.remove('spectating')
  audio.frame(map, spectator || player, state, state.t, spectator ? undefined : travel)
}
requestAnimationFrame(frame)
const base = Date.now()
setInterval(() => {
  $('tc').textContent = '00:' + left(17 * 60 + (Math.floor((Date.now() - base) / 1000) % 2580))
}, 1000)
fetch('/addresses')
  .then((r) => r.json())
  .then((list) => {
    addresses = list
    renderAddresses()
  })
  .catch(() => {})
home()
setSettings()
if (/^\d{6}$/.test(code)) online()
