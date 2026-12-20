import { operate } from './workbench.mjs'
import { attempt } from './night.mjs'
import { opened } from './phenomena.mjs'
import { beginSurvey, checked, readStation } from './team.mjs'
import { fieldState, tones } from '../public/districts.js'
import { point, tile, len } from '../public/levels.js'

// 每完成一个区，本层的下道卷帘门升起。最后一个区只开启真实的撤离口。
export function advance(game) {
  const s = game.state
  s.deadline = 0
  if (s.stage >= 0 && !s.open && !checked(game)) {
    if (!s.waiting) game.emit({ type: 'unlock', waiting: true })
    s.waiting = true
    return
  }
  s.stage++
  beginSurvey(game)
  s.open = s.stage === 8
  s.signal = 4
  s.field = fieldState(game.map.zones[s.stage])
  game.map.setStage(s.stage)
  opened(game)

  const message = s.open
    ? '安全出口已通电，全员撤离'
    : s.stage === 0
      ? '外线已通电。穿过东墙卷闸，前往' + game.map.zones[0].task.name
      : '第 ' + s.stage + ' 区已存档　·　前往' + game.map.zones[s.stage].task.name
  game.emit({ type: 'unlock', text: message })
}
export function checkpoint(game, player, obj) {
  const anchor = point(obj.i, obj.j)
  player.safe = anchor
  game.state.anchor = obj.id
}
export function remote(game, p, o, value) {
  const s = game.state,
    z = game.map.zones[o.sector],
    task = z.task,
    k = o.site,
    f = s.field
  if (o.sector < s.stage) {
    if (o.sector + 1 < s.stage) return ride(game, p)
    return game.say(z.task.flavour, 'tape', p.id)
  }
  if (o.sector !== s.stage) return game.say('这条分线尚未接通', 'lock', p.id)
  readStation(game, p)
  if (s.waiting) {
    if (checked(game)) advance(game)
    else game.say('', 'ping', p.id)
    return
  }
  const used = f.used
  const mark = () => {
    if (!used.includes(k)) used.push(k)
    checkpoint(game, p, o)
  }
  const hint = (msg, sfx = 'click', extra = {}) => game.say(msg, sfx, undefined, extra)
  const finish = () => {
    advance(game)
    hint('截听　／　' + task.flavour, 'tape')
  }
  if (used.includes(k)) return game.say('设备已完成', 'click', p.id)
  const complete = task.family ? operate(game, p, o, value) : attempt(game, p, o, task)
  if (!complete) return
  mark()
  if (used.length === task.labels.length) finish()
  else if (!task.family) hint('', 'ok')
}
export function ride(game, p) {
  const z = game.map.zones[Math.min(7, game.state.stage)]
  if (!z) return
  if (
    p.immune < 0.1 &&
    [game, ...game.echoes].some((a) => a.enemy.active && a.enemy.mode === 'hunt' && len(p, a.enemy) < 10)
  )
    return game.say('它就在附近，无法呼叫值班电梯', 'lock', p.id)
  Object.assign(p, z.gate.entry, { safe: z.gate.entry, immune: 6, gait: 0, keys: { fwd: 0, side: 0 } })
  game.say('值班电梯到站　·　' + z.task.name, 'door', p.id)
}
// 存档只持久化能由服务器重建的逻辑数据。拒绝任意坐标、显示文本和非法状态。
export function restore(game, v) {
  if (
    !v ||
    typeof v !== 'object' ||
    ![2, 3].includes(v.rev) ||
    v.level !== game.idx ||
    !Number.isInteger(v.stage) ||
    v.stage < -1 ||
    v.stage > 8
  )
    return
  const s = game.state
  const ints = (a, n, max) =>
    Array.isArray(a) && a.length === n && a.every((i) => Number.isInteger(i) && i >= 0 && i <= max)
  const unique = (a, n) =>
    Array.isArray(a) && a.length <= n && ints(a, a.length, n) && new Set(a).size === a.length
  const target = game.map.zones[v.stage]
  if (!unique(v.done, game.map.l.labels.length) || v.done.includes(0)) return
  if (!ints(v.power, 4, 1) || !ints(v.clocks, 3, 12) || v.clocks.includes(0)) return
  if (!Number.isInteger(v.anchor) || v.anchor < -9 || v.anchor >= game.map.items.length) return
  if (v.anchor >= 0) {
    const item = game.map.items[v.anchor]
    if ((item.sector ?? -1) > v.stage) return
  } else if (-2 - v.anchor > v.stage) return
  if (!Number.isInteger(v.nonce) || v.nonce < 0 || v.nonce >= 4294967296) return
  if (target) {
    const a = v.field,
      task = target.task
    if (!a || !unique(a.used, task.labels.length) || a.used.some((j) => j >= task.labels.length)) return
    // 2.1 的表盘、过期计时与灯阵已退役。保留已核验的站点和原分区位置。
    s.field = fieldState()
    s.field.used = [...a.used]
    // 旧负载题选中两路就已解决。若只差队友到场，在新版本继续核验，无需重解另外两台。
    if (v.rev === 2 && v.waiting === true && task.labels.length === 4 && a.used.length === 2)
      s.field.used = [0, 1, 2, 3]
  }
  if (
    game.idx === 4 &&
    Array.isArray(v.doors) &&
    v.doors.every((id) => Number.isInteger(id) && id >= 0 && id < game.map.features.doors.length)
  ) {
    s.doors = [...new Set(v.doors)]
    game.map.features.setDoors(s.doors)
  }
  if (target && s.field.used.length === target.task.labels.length) s.waiting = true
  if (Number.isFinite(v.charge)) s.charge = Math.max(0, Math.min(66, v.charge))
  game.reseed(v.nonce)
  Object.assign(s, {
    stage: v.stage,
    open: v.stage === 8,
    anchor: v.anchor,
    done: [...v.done],
    power: [...v.power],
    clocks: [...v.clocks],
  })
  for (const n of s.done) {
    const label = game.map.l.labels[n - 1]
    if (game.idx === 3) s.clues[n] = label + '  ' + game.answer[[1, 2, 0][n - 1]]
    if (game.idx === 5 && n < 3) s.clues[n] = label + '  ' + game.answer.slice(2 * n - 2, 2 * n)
    if (game.idx === 8 && n === 1) s.clues[1] = [...game.answer].map((k) => tones[k - 1]).join('  ·  ')
  }
  if (v.stage === -1 && game.idx === 6 && s.done.length) {
    s.deadline = Number.isFinite(v.remaining) ? Math.max(0.2, Math.min(90, v.remaining)) : 0.2
  }
  game.map.setStage(s.stage)
  if (s.open && game.map.garage) opened(game)
  game.elapsed = Number.isFinite(v.elapsed) ? Math.max(0, Math.min(1e8, v.elapsed)) : 0
  game.deaths = Number.isInteger(v.deaths) ? Math.max(0, Math.min(99999, v.deaths)) : 0
  game.sleep = 10
}
export function safePoint(game) {
  const a = game.state.anchor
  const obj = game.map.items[a]
  if (a <= -2) return game.map.zones[-2 - a].gate.entry
  return obj ? point(obj.i, obj.j) : game.map.spawn
}
export function crossGate(game, p) {
  const { map, state: s } = game
  if (s.stage < 0) return
  const i = tile(p.x),
    j = tile(p.z)
  const g = map.gateByCell[j * map.w + i]
  if (g < 0 || p.lastGate === g) return
  const gate = map.gates[g]
  p.lastGate = g
  if (g === s.stage) {
    s.anchor = -2 - g
    p.safe = gate.entry
    game.say('踏入 ' + (g + 1) + ' 区　／　' + gate.name + '　·　' + map.zones[g].task.title, 'ping', p.id)
    if ([1, 4, 6].includes(g)) {
      s.blackout = 3.8
      game.say('', 'creak')
    }
  }
}
