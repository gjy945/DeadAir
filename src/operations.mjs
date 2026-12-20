import { mechanism } from './search.mjs'
import { matches, films } from '../public/films.js'
import { balanced, masses } from '../public/sluice.js'
import { reason, sequence } from '../public/story.js'
import { reel, approaching } from '../public/afterimage.js'
import { startBench } from './pace.mjs'
import { operate } from './workbench.mjs'
import { attempt } from './night.mjs'
import { opened } from './phenomena.mjs'
import { beginSurvey, readStation } from './team.mjs'
import { fieldState, tones } from '../public/districts.js'
import { point, tile, len } from '../public/levels.js'

// 每完成一个区，本层的下道卷帘门升起。最后一个区只开启真实的撤离口。
export function advance(game) {
  const s = game.state
  s.deadline = 0
  s.stage++
  beginSurvey(game)
  s.open = s.stage === game.map.zones.length
  s.signal = 4
  s.field = fieldState(game.map.zones[s.stage])
  game.map.setStage(s.stage)
  opened(game)
  const source = game.players.find((p) => p.ready && !p.down && !p.out && p.hidden == null)
  // 远处卷闸开启也会惊动追兵；使用闸机的位置，避免锁定另一位队员。
  const gate = s.open ? game.map.exit : game.map.zones[s.stage]?.gate.entry
  if (source && gate) mechanism(game, source, gate)

  const message = reason(game.map, s)
  if (game.map.zones[s.stage]?.task.type === 'ring')
    game.say('电话正在转接。按 H 重听回铃。', 'melody', undefined, {
      notes: sequence(s.nonce)
        .map((n) => n + 1)
        .join(''),
    })
  game.emit({ type: 'unlock', text: message })
}
export function checkpoint(game, player, obj) {
  const anchor = point(obj.i, obj.j)
  player.safe = anchor
  game.state.anchor = obj.id
  mechanism(game, player, anchor)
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
  const used = f.used
  const mark = () => {
    if (!used.includes(k)) used.push(k)
    checkpoint(game, p, o)
  }
  const hint = (msg, sfx = 'click', extra = {}) => game.say(msg, sfx, undefined, extra)
  const finish = () => {
    advance(game)
    hint('', 'tape')
  }
  if (used.includes(k)) return game.say('设备已完成', 'click', p.id)
  if (task.type === 'ring') {
    if (sequence(s.nonce)[used.length] !== k) {
      game.alert = 7
      game.alarm(p, true)
      return hint('串线了。有人听见你了，快躲！已接通的分机仍然有效。', 'slam')
    }
    s.redial = o.id
    hint(['低', '中', '高'][k] + '音分机已接通', 'melody', { notes: String(k + 1) })
  }
  if (task.type === 'bleach') {
    if (value === undefined) {
      if (!f.developed) {
        if (!attempt(game, p, o, task)) return
        f.developed = true
        checkpoint(game, p, o)
        hint('胶片上有六处金属影。', 'tape')
      }
      startBench(game, p, o)
      return game.panel(p, o, 'xray')
    }
    if (!f.developed || !Number.isInteger(value) || value < 0 || value >= 6) return
    if (!matches(s.nonce, value)) {
      game.fail('金属片擦过玻璃，惊动了门外的东西。')
      game.alarm(p, true)
      return
    }
    hint('线圈上刻着 ' + films(s.nonce).bpm + '。把它带到监护室。', 'ping')
  }
  if (task.type === 'tide') {
    if (value === undefined) {
      if (!f.latched) {
        if (!attempt(game, p, o, task)) return
        f.latched = true
        checkpoint(game, p, o)
        hint('旁通阀卡住了。配重箱的锁弹开了。', 'gear')
      }
      startBench(game, p, o)
      return game.panel(p, o, 'sluice')
    }
    if (
      !f.latched ||
      !Array.isArray(value) ||
      value.length !== 2 ||
      value[0] === value[1] ||
      !value.every((k) => Number.isInteger(k) && k >= 0 && k < masses.length)
    )
      return
    if (!balanced(s.nonce, value)) {
      game.fail('配重失衡，回流震动了池底。')
      game.alarm(p, true)
      return
    }
    hint('铁闸落底，水面下露出一角投影片。', 'valve')
  }
  if (task.type === 'negative') {
    if (value === undefined) {
      if (!f.exposed) {
        if (!attempt(game, p, o, task)) return
        f.exposed = true
        checkpoint(game, p, o)
        game.say('冲印机吐出了四路底片。', 'tape')
      }
      startBench(game, p, o)
      return game.panel(p, o, 'reader')
    }
    if (!f.exposed || !Number.isInteger(value) || value < 0 || value > 3) return
    if (!approaching(reel(s.nonce)[value])) {
      game.fail('废片。走廊里的电话响了。')
      game.alarm(p, true)
      return
    }
    game.say('它把一封退信留在了镜头下面。', 'tape')
  }
  const complete =
    task.type === 'bleach' ||
    task.type === 'tide' ||
    task.type === 'negative' ||
    task.type === 'ring' ||
    (task.family ? operate(game, p, o, value) : attempt(game, p, o, task))
  if (!complete) return
  mark()
  if (used.length === task.labels.length) finish()
  else if (!task.family) hint('', 'ok')
}
export function ride(game, p) {
  const z = game.map.zones[Math.min(game.map.zones.length - 1, game.state.stage)]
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
  // 旧版站号已改变，保留层级、随机种子与相对进度，复位到对应地点入口。
  if (v && [2, 3].includes(v.rev) && Number.isInteger(v.stage) && v.stage >= -1 && v.stage <= 8) {
    const stage = v.stage < 0 ? -1 : Math.floor((v.stage * game.map.zones.length) / 8)
    v = {
      ...v,
      rev: 4,
      stage,
      done: game.idx === 0 ? (stage < 0 ? [] : [1]) : v.done,
      anchor: stage < 0 ? -1 : -2 - Math.min(stage, game.map.zones.length - 1),
      field: fieldState(),
      doors: [],
    }
  }
  if (
    !v ||
    typeof v !== 'object' ||
    v.rev !== 4 ||
    v.level !== game.idx ||
    !Number.isInteger(v.stage) ||
    v.stage < -1 ||
    v.stage > game.map.zones.length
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
  if (!Number.isInteger(v.anchor) || v.anchor < -1 - game.map.zones.length || v.anchor >= game.map.items.length)
    return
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
    if (task.type === 'bleach' && a.developed === true) s.field.developed = true
    if (task.type === 'tide' && a.latched === true) s.field.latched = true
    if (task.type === 'negative' && a.exposed === true) s.field.exposed = true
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
    open: v.stage === game.map.zones.length,
    anchor: v.anchor,
    done: [...v.done],
    power: [...v.power],
    clocks: [...v.clocks],
  })
  if (game.idx === 0 && Number.isInteger(v.redial)) {
    const phone = game.map.items[v.redial]
    if (
      (phone?.kind === 'phone' && s.done.includes(phone.n)) ||
      (phone?.kind === 'field' &&
        phone.sector === 0 &&
        (s.stage > 0 || (s.stage === 0 && s.field.used.includes(phone.site))))
    )
      s.redial = phone.id
  }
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
    game.say(reason(map, s), 'ping', p.id)
    if ([1, 4, 6].includes(g)) {
      s.blackout = 3.8
      game.say('', 'creak')
    }
  }
}
