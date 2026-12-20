import { actionTick } from './actions.mjs'
import { inventory, setupBag } from './inventory.mjs'
import { comfortable, endPursuit } from './pace.mjs'
import { resetInstinct, pose, senses, strategy } from './instinct.mjs'
import { resetNight, nightTick, nightPlayer } from './night.mjs'
import { calls } from '../public/dialogue.js'
import { crew, pulse, strength, readStation } from './team.mjs'
import { environment, lose, setUp, signals, useFeature } from './phenomena.mjs'
import { advance, checkpoint, remote, ride, restore, safePoint, crossGate } from './operations.mjs'
import { fieldState, rng } from '../public/districts.js'
import {
  point as pointAt,
  layout,
  levels,
  path,
  flood,
  clear,
  tile,
  near,
  len,
  move,
  rescueCandidate,
  sight,
  walkable,
} from '../public/levels.js'
export const emptyKeys = () => ({ side: 0, fwd: 0, run: false, low: false })
const clamp = (n, a, b) => (Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : a)
const live = (p) => !p.out && !p.down && p.ready && p.hidden == null
const seq = [
  [2, 1, 3],
  [3, 1, 2],
]
const pick = (a) => a[Math.floor(Math.random() * a.length)]

const soundNames = ['低', '中', '高']

export class Game {
  constructor({ level = 0, tapes = 0, solo = false, code = '', save, emit = () => {} } = {}) {
    this.solo = solo
    this.code = code
    this.emit = emit
    this.phase = 'lobby'
    this.players = []
    this.nextId = 1
    this.host = 0
    this.tapes = clamp(tapes | 0, 0, 1023)
    this.time = 0
    this.deaths = 0
    this.elapsed = 0
    this.begin(Math.trunc(clamp(level, 0, levels.length - 1)))
    restore(this, save)
    if (this.state.nonce === save?.nonce) this.resumeKit = save.kit
  }
  begin(idx) {
    this.wipeAt = 0
    this.rest = new Map()
    this.openedBenches = new Set()
    this.echoes = []
    this.focus = 0
    this.map = layout(idx)
    this.map.setStage(-1)
    this.spareUntil = 0
    this.soundAt = 35 + Math.random() * 18
    this.relocate = 0
    this.distanceClock = 0
    this.gasp = 0
    this.idx = idx
    this.time = 0
    this.paused = false
    this.state = {
      stage: -1,
      anchor: -1,
      field: fieldState(),
      waiting: false,
      charge: 0,
      done: [],
      power: [0, 1, 0, 0],
      clocks: [2, 3, 12],
      clues: {},
      deadline: 0,
      open: false,
      warning: 0,
      signal: 0,
      pings: [],
      blackout: 0,
    }
    setUp(this)
    this.reseed(Math.floor(Math.random() * 4294967296))
    const far = this.map.paths.filter(
      (p) => p.i < this.map.core.w - 1 && p.j < this.map.core.h && len(p, this.map.spawn) > 17,
    )
    this.enemy = { ...pick(far), yaw: 0, mode: 'gone', active: false }
    resetInstinct(this)
    this.huntTime = 0
    this.route = []
    this.patrol = null
    this.target = null
    this.repath = 0
    this.alert = 0
    this.sleep = 9
    this.nextAlarm = 12
    this.ambush = 0
    for (const p of this.players) {
      p.taken = 0
      this.reset(p, false)
    }
  }
  reseed(nonce) {
    this.state.nonce = nonce
    resetNight(this)
    const random = rng(nonce),
      melodies = ['12313', '12132', '12331', '12321', '12213', '32312', '21233', '31132']
    this.answer =
      this.idx === 8
        ? melodies[Math.floor(random() * melodies.length)]
        : Array.from({ length: this.idx === 3 ? 3 : this.idx === 5 ? 4 : 0 }, () =>
            String(Math.floor(random() * 10)),
          ).join('')
  }
  reset(p, ready) {
    delete p.action
    delete p.fixation
    delete p.pending
    delete p.gesture
    const pos = (ready && p.safe) || safePoint(this)
    // 同一检查点交错站位，留出摄像机和背包之间的空隙。靠墙或狭窄处逐一检查碰撞。
    const slot = this.players.indexOf(p)
    const positions = [
      [-0.13, 0],
      [0.827, 0.017],
      [-0.762, 0.875],
      [0.369, 0.901],
      [-0.777, -0.813],
      [0.514, -0.825],
      [0, 0],
    ]
    const startAt = [positions[slot], ...positions].map(([x, z]) => ({ x: pos.x + x, z: pos.z + z }))
    const clearSpots = startAt.filter((p) => walkable(this.map, p.x, p.z, 0.263, false))
    const berth =
      clearSpots.find(
        (at) => !this.players.some((q) => q !== p && !q.out && q.hidden == null && len(at, q) < 0.832),
      ) ||
      clearSpots[0] ||
      pos
    Object.assign(p, {
      safe: pos,
      lastGate: -1,
      backstage: ready && this.idx === 8 && !!p.backstage,
      x: berth.x,
      z: berth.z,
      yaw: 0,
      pitch: 0,
      stamina: 1,
      lift: 0,
      vy: 0,
      boost: 0,
      chased: false,
      lean: 0,
      tired: false,
      scan: ready ? p.scan || 0 : 0,
      visitor: ready ? !!p.visitor : false,
      capacitor: Math.max(0, (this.state.charge || 0) - this.time),
      flash: 0,
      splice: 0,
      strain: 0,
      sonar: this.idx === 9,
      deaf: 0,
      light: false,
      ready,
      actionAt: null,
      solveAt: null,
      pingTime: null,
      out: false,
      spectator: false,
      down: 0,
      hidden: null,
      gait: 0,
      low: false,
      immune: 5,
      keys: emptyKeys(),
      last: this.time,
    })
  }
  add(name) {
    if (this.players.length >= (this.solo ? 1 : 4) || this.phase === 'end') return null
    const id = this.nextId++
    const p = { id, name: (typeof name === 'string' && name.trim().slice(0, 12)) || '值班员 ' + id }
    setupBag(p, id === 1 ? this.resumeKit : null)
    this.players.push(p)
    if (!this.host) this.host = id
    this.reset(p, false)
    if (this.phase === 'play' && this.state.stage >= 0 && this.players.length > 1) p.visitor = true
    this.emit({ type: 'line', text: p.name + ' 接入线路', sfx: 'click' })
    return p
  }
  drop(id) {
    this.rest.delete(id)
    this.players = this.players.filter((p) => p.id !== id)
    if (this.host === id) this.host = this.players[0]?.id || 0
    this.state.pings = this.state.pings.filter((x) => x.id !== id)
    this.echoes.length = Math.min(this.echoes.length, Math.max(0, this.players.length - 1))
    if (this.players.length && this.state.waiting) advance(this)
    this.finishFloor()
  }
  finishFloor() {
    if (this.phase !== 'play' || !this.players.length || this.players.some((p) => !p.out)) return
    if (this.players.every((q) => q.spectator)) {
      for (const p of this.players) this.reset(p, true)
      this.wipeAt = 0
      return
    }
    if (this.idx === 9) {
      this.phase = 'end'
      this.emit({ type: 'ended' })
      return
    }
    this.begin(this.idx + 1)
    this.emit({ type: 'next', level: this.idx })
  }
  say(text, sfx = 'ok', to, extra = {}) {
    this.emit({ type: 'line', text, sfx, ...extra }, to)
  }
  input(p, m) {
    if (!p) return
    if (m.type === 'start' && p.id === this.host && this.phase === 'lobby') {
      this.phase = 'play'
      this.emit({ type: 'next', level: this.idx })
    }
    if (this.phase !== 'play' || m.level !== this.idx) return
    if (m.type === 'ready') {
      p.ready = true
      return
    }
    if (m.type === 'pause' && this.solo) {
      this.paused = !!m.value
      p.keys = emptyKeys()
      return
    }
    if (!p.ready || this.paused || p.down || p.out) return
    if (m.type === 'keys') {
      p.keys = {
        fwd: clamp(m.fwd || 0, -1, 1),
        side: clamp(m.side || 0, -1, 1),
        low: !!m.low,
        run: !!m.run,
        focus: !!m.focus,
        lean: clamp(m.lean || 0, -1, 1),
      }
      p.low = p.keys.low
      p.yaw = clamp(m.yaw || 0, -1e6, 1e6)
      p.pitch = clamp(m.pitch || 0, -1.48, 1.48)
      p.last = this.time
      return
    }
    if (m.type === 'redial') {
      const s = this.state
      if (
        this.idx !== 0 ||
        p.hidden != null ||
        s.redial == null ||
        s.redial !== m.id ||
        s.ringback?.end > this.time
      )
        return
      const phone = this.map.items[s.redial]
      const pos = pointAt(phone.i, phone.j)
      if (len(p, pos) < 5) return this.say('离分机太近，回铃会暴露你。', 'lock', p.id)
      s.ringback = { ...pos, id: phone.id, end: this.time + 7.2 }
      delete s.redial
      this.say(p.name + ' 回拨了' + phone.label + '。', 'click')
      return
    }
    if (m.type === 'pulse' && p.hidden == null && !p.capacitor && this.time >= this.state.charge) {
      pulse(this, p)
    }
    if (['pick', 'slot', 'swap', 'item'].includes(m.type)) return inventory(this, p, m)
    if (m.type === 'light' && p.hidden == null) {
      if (this.idx === 9) p.sonar = !p.sonar
      else if (p.bag[p.slot] === 'lamp') inventory(this, p, { type: 'item' })
    }
    if (
      m.type === 'jump' &&
      p.hidden == null &&
      !p.low &&
      !p.lift &&
      !p.vy &&
      walkable(this.map, p.x, p.z, 0.24, false)
    ) {
      p.vy = 4.28
      p.launch = p.gait === 3 || !!(p.keys.run && !p.tired && (p.keys.side || p.keys.fwd))
      p.jumps = (p.jumps || 0) + 1
    }
    if (m.type === 'ping' && (p.pingTime == null || this.time > p.pingTime + 1)) {
      this.state.pings = this.state.pings.filter((x) => x.id !== p.id)
      const o = near(this.map, p) || p
      p.pingTime = this.time
      this.state.pings.push({ x: o.x, z: o.z, id: p.id, until: this.time + 10 })
      this.say(p.name + ' 标记了' + (o.label || '当前位置'), 'ping')
    }
    if (m.type === 'use' || m.type === 'solve') {
      // 开台动作和面板提交分别防抖，快速翻帧后的第一次冲印不能被开台吞掉。
      const clock = m.type === 'solve' && this.map.items[m.id]?.kind === 'field' ? 'solveAt' : 'actionAt'
      if (p[clock] != null && this.time < p[clock] + 0.14) return
      p[clock] = this.time
      if (m.rescue != null && (m.type !== 'use' || p.hidden != null)) return
      if (p.hidden != null) {
        p.hidden = null
        p.immune = 1
        this.say('已离开铁柜', 'door', p.id)
        return
      }
      // 两位队友同时施救时，落后的请求不能再顺手按动身边开关、进入铁柜或唤醒唱机。
      const friend = m.type === 'use' && rescueCandidate(this.map, this.players, p, m.rescue)
      if (m.rescue != null && !friend) return
      if (friend) {
        friend.down = 0
        friend.immune = 5.5
        this.alert = Math.max(1.35, this.alert)
        this.repath = 0
        this.say(p.name + ' 拉起了 ' + friend.name, 'ok')
        return
      }
      const o = near(this.map, p)
      if (!o) {
        if (m.type === 'use' && useFeature(this, p)) return
        this.say('靠近并面向设备，再按 F', 'click', p.id)
        return
      }
      if (m.type === 'solve' && m.id !== o.id) return
      this.interact(p, o, m.type === 'solve' ? m.value : undefined)
    }
  }
  panel(p, o, kind) {
    this.emit({ type: 'panel', kind, id: o.id }, p.id)
  }
  fail(text) {
    this.alert = 7
    this.state.warning = 3
    this.repath = 0
    this.say(text, 'alarm')
  }
  interact(p, o, value) {
    const s = this.state,
      n = o.n,
      done = s.done,
      l = this.map.l
    if (o.kind === 'hide') {
      if (this.players.some((q) => q.hidden === o.id)) {
        this.say('铁柜里已经有人了', 'click', p.id)
        return
      }
      p.hidden = o.id
      p.light = false
      p.gait = 0
      this.say('屏住呼吸。按 F 离开铁柜。', 'hide', p.id)
      return
    }
    if (o.kind === 'tape') {
      this.tapes |= 1 << this.idx
      this.say(l.note, 'tape', undefined, { log: this.idx })
      return
    }
    if (o.kind === 'field') return remote(this, p, o, value)
    if (o.kind === 'hub') {
      if (s.stage >= 0) return ride(this, p)
      if (l.type === 'code' && !s.open && done.length === 3) {
        if (value === undefined) return this.panel(p, o, 'code')
        if (value !== this.answer) return this.fail('尾号不符，再听一次回铃')
        checkpoint(this, p, o)
        this.unlock()
        return
      }
      return this.say('外线未通电　·　' + l.mission, 'lock', p.id)
    }
    if (o.kind === 'exit' || o.kind === 'hatch') {
      if (!s.open) {
        this.say('门锁未通电　·　' + l.mission, 'lock', p.id)
        return
      }
      if (o.kind === 'exit' && this.map.hatch) {
        const start = pointAt(11, 9)
        Object.assign(p, start, {
          backstage: true,
          safe: start,
          immune: 6,
          keys: emptyKeys(),
          gait: 0,
          splice: 0.72,
          yaw: 0,
          pitch: 0,
        })
        return this.say('', 'door', p.id)
      }
      p.out = true
      p.light = false
      p.gait = 0
      if (this.players.some((q) => !q.out)) this.say(p.name + ' 已到出口，等待其他队员', 'door')
      this.finishFloor()
      return
    }
    if (s.stage >= 0) {
      this.say('外线已通电，可前往东侧卷闸', 'click', p.id)
      return
    }
    if (l.type !== 'melody' && done.includes(n) && l.type !== 'clock') {
      this.say(s.clues[n] || '已接通这段线路', 'click', p.id)
      return
    }
    const mark = () => {
      if (!done.includes(n)) done.push(n)
      checkpoint(this, p, o)
    }
    switch (l.type) {
      case 'phone':
        mark()
        s.redial = o.id
        this.say('“' + calls[n - 1] + '”', 'phone', undefined, { call: n })
        if (done.length === 1) {
          this.alarm(p)
          this.fadeTime = this.time + 1.6
          s.blackout = 4.6

          this.say('', 'noise')
        }
        return this.unlock()
      case 'switch':
        if (n === 3) {
          if (done.length < 2) return this.say('配线盘缺少两路供电。先取齐东、西熔芯。', 'lock', p.id)
          if (value === undefined) return this.panel(p, o, 'switch')
          if (!Number.isInteger(value) || value < 0 || value > 3) return
          s.power = s.power.map((v, i) => (Math.abs(i - value) <= 1 ? 1 - v : v))
          if (!s.power.every(Boolean)) return this.say('', 'click')
        }
        mark()
        this.say(n === 3 ? '配线已恢复' : o.label + ' 已装入', 'metal')
        break
      case 'valve':
      case 'final': {
        if (seq[l.type === 'valve' ? 0 : 1][done.length] !== n) {
          s.done = []
          return this.fail('次序错误，线路已复位')
        }
        mark()
        if (l.type === 'valve') this.say(o.label + ' 阀门关闭', 'valve')
        else this.say('“' + calls[n + 2] + '”', 'phone', undefined, { call: 3 + n })
        break
      }
      case 'code':
        mark()
        s.clues[n] = o.label + '  ' + this.answer[[1, 2, 0][n - 1]]
        this.say(s.clues[n], 'ping')
        return
      case 'nurse':
        if (n !== 2 && n !== 4) return this.fail('病床上有人翻了个身……')
        mark()
        this.say(o.label + ' 已静音', 'click')
        if (done.length === 2) this.unlock()
        return
      case 'reverse':
        if (n === 3) {
          if (done.length < 2) return this.say('需要磁带 A 和 B', 'lock', p.id)
          if (value === undefined) return this.panel(p, o, 'reverse')
          if (value !== [...this.answer].reverse().join('')) return this.fail('录音机卡带了，检查倒序数字')
          mark()
        } else {
          mark()
          s.clues[n] = o.label + '  ' + this.answer.slice((n - 1) * 2, n * 2)
          this.say(s.clues[n], 'tape')
        }
        break
      case 'timer':
        if (!done.length) s.deadline = this.time + 90 - strength(this) * 5
        mark()
        this.say(o.label + ' 已供电', 'metal')
        if (done.length === 3) s.deadline = 0
        break
      case 'clock':
        checkpoint(this, p, o)
        s.clocks[n - 1] = (s.clocks[n - 1] % 12) + 1
        s.clues[n] = o.label + '  ' + s.clocks[n - 1] + ' 点'
        this.say(s.clues[n], 'click')
        s.done = [1, 2, 3].filter((i) => s.clocks[i - 1] === [5, 7, 3][i - 1])
        if (s.done.length === 3) this.unlock()
        return
      case 'melody':
        if (n === 1) {
          mark()
          s.clues[1] = [...this.answer].map((c) => soundNames[c - 1]).join('  ·  ')
          this.say('台口报时　／　H 重听', 'melody', undefined, { notes: this.answer })
          return
        }
        if (!done.length) return this.say('先去舞台播放报时', 'lock', p.id)
        if (value === undefined) return this.panel(p, o, 'melody')
        if (value !== this.answer) return this.fail('音高错误，重试一次')
        return this.unlock()
    }
    if (s.done.length === 3) this.unlock()
  }
  alarm(p, urgent = false) {
    if (
      !p ||
      p.down ||
      p.out ||
      p.hidden != null ||
      this.spareUntil > this.time ||
      (!urgent && this.time < this.ambush)
    )
      return
    const e = this.enemy
    // 来电给出了位置。只从遮挡后或镜头外的可达拐角进场，绝不改变玩家坐标或朝向。
    if (!e.active || len(e, p) > 23) {
      // 沿玩家所在的连通路径向外搜索一次。关门、卷闸和墙体会截断备选路线。
      const { count } = flood(this.map, p, null, true, 9)
      const choices = []
      for (let k = 1; k < count && choices.length < 3; k++) {
        const cell = this.map.search.queue[k]
        const q = pointAt(cell % this.map.w, Math.floor(cell / this.map.w))
        const d = len(q, p)
        if (
          d <= 7 ||
          d >= 15 ||
          this.map.district(tile(q.x), tile(q.z)) !== this.map.district(tile(p.x), tile(p.z))
        )
          continue
        if (
          this.players.some((a) => !a.out && (len(q, a) < 6 || (clear(this.map, a, q) && sight(a, q) > 0.15)))
        )
          continue
        choices.push(q)
      }
      if (choices.length) {
        Object.assign(e, choices.at(-1))
        this.route = []
        resetInstinct(this)
      }
    }
    this.ambush = this.time + 32
    this.nextAlarm = this.time + 90 + this.dice() * 47
    this.sleep = 0
    this.repath = 0
    this.target = { x: p.x, z: p.z }
    this.huntTime = 9.5
    e.active = true
    e.pursuing = p.id
    e.yaw = Math.atan2(p.x - e.x, p.z - e.z)
    this.alert = Math.max(this.alert, 2.6)
    this.say(
      [
        '电话线在身后绷紧了。绕过墙角，蹲下！',
        '猎犬听到了响声。',
        '水面裂开了。别溅水。',
        '有什么沿车道冲过来了。',
        '防火门后有密集的脚步声。',
        '纸页在找光，关掉手电。',
        '管道的巨响惊动了笑魇。',
        '一群飞蛾正在靠近。',
        '白面具动了。看着它后退。',
        '有东西学着你落脚，停下听。',
      ][this.idx],
      'creak',
    )
  }
  unlock() {
    advance(this)
  }
  // 只在全队看不到的远端拐角换线。视野内保持实走，避免怪物在镜头前突然生成。
  stalk(players, target) {
    const { map } = this
    const i = tile(target.x),
      j = tile(target.z),
      z = map.district(i, j)
    const local = []
    for (let y = j - 12; y <= j + 12; y++)
      for (let x = i - 12; x <= i + 12; x++) {
        if (map.wall(x, y) || map.district(x, y) !== z) continue
        const q = pointAt(x, y),
          d = len(q, target)
        if (d < 17 || d > 31) continue
        if (players.some((p) => len(q, p) < 15 || (len(q, p) < 48 && clear(map, p, q)))) continue
        local.push(q)
      }
    if (!local.length) return false
    const q = pick(local)
    Object.assign(this.enemy, q, { mode: 'walk', yaw: Math.atan2(target.x - q.x, target.z - q.z) })
    this.patrol = { x: target.x, z: target.z }
    this.route = []
    resetInstinct(this)
    this.huntTime = 0
    this.repath = 0
    this.relocate = this.time + 68 + Math.random() * 25
    this.distanceClock = 0
    return true
  }
  tick(dt) {
    if (this.phase !== 'play' || this.paused || !this.players.some((p) => p.ready)) return
    this.time += dt
    this.elapsed += dt
    const s = this.state
    nightTick(this)
    this.sleep -= dt
    this.alert -= dt
    s.warning = Math.max(0, s.warning - dt)
    s.signal = Math.max(0, s.signal - dt)
    s.blackout = Math.max(0, s.blackout - dt)
    if ((this.idx === 1 || this.idx === 7) && this.time > 20 && this.time % 137 < dt) {
      s.blackout = 6
      this.say('备用电源切换中，选中手电后按右键', 'slam')
    }
    if (!this.solo && this.players.every((q) => q.down || q.out) && this.players.some((q) => q.down)) {
      if (this.players.some((q) => q.out && !q.spectator)) {
        for (const p of this.players)
          if (p.down) {
            p.down = 0
            p.out = p.spectator = true
          }
        return this.finishFloor()
      }
      if (!this.wipeAt) {
        this.wipeAt = this.time + 3.2
        this.say('全员信号中断，返回最近的检查点。', 'noise')
      }
      if (this.time >= this.wipeAt) {
        for (const p of this.players) {
          this.reset(p, true)
          p.immune = 9
        }
        for (const actor of [this, ...this.echoes]) {
          actor.sleep = 12
          actor.huntTime = 0
          actor.enemy.active = false
          resetInstinct(actor)
        }
        this.wipeAt = 0
      }
      return
    }
    this.wipeAt = 0
    s.pings = s.pings.filter((x) => x.until > this.time)
    if (s.deadline && this.time >= s.deadline) {
      s.deadline = 0
      if (s.stage < 0) s.done = []
      else s.field.used = []
      this.fail('电瓶耗尽。重新接通任意一台开始计时。')
    }
    for (const p of this.players) {
      if (!p.ready) continue
      actionTick(this, p)
      if (this.state !== s || this.phase !== 'play') return
      p.capacitor = Math.max(0, p.capacitor - dt)
      p.flash = Math.max(0, p.flash - dt)
      if (p.down > 0) {
        p.down = Math.max(0, p.down - dt)
        if (!p.down) {
          if (!this.solo && this.players.some((q) => q !== p && q.ready && !q.out && !q.down)) {
            p.out = p.spectator = true
            p.chased = false
            p.keys = emptyKeys()
            this.say('救援超时　／　已切换队友视角。Q、E 切换观战。', 'noise', p.id)
            continue
          }
          this.reset(p, true)
          this.say('信号已恢复，已回到最近的安全点', 'ok', p.id)
        }
        continue
      }
      p.immune = Math.max(0, p.immune - dt)
      if (this.time - p.last > 0.45) p.keys = { ...emptyKeys(), low: p.low }
      if (p.out) continue
      p.chased =
        live(p) &&
        [this, ...this.echoes].some(
          (a) => a.enemy.active && a.enemy.mode === 'hunt' && a.enemy.pursuing === p.id,
        )
      move(this.map, p, p.keys, dt)
      crossGate(this, p)
      readStation(this, p)
      nightPlayer(this, p, dt)
      if (p.action?.settle <= this.time) {
        const door = this.map.items[p.action.id]
        if (near(this.map, p)?.id === door.id) remote(this, p, door)
        delete p.action
      }
      environment(this, p, dt)
    }
    if (s.waiting) advance(this)
    if (!signals(this)) return
    if (
      this.time >= this.soundAt &&
      ![this, ...this.echoes].some((a) => a.enemy.mode === 'hunt') &&
      !s.after &&
      !s.incident
    ) {
      this.soundAt = this.time + 51 + Math.random() * 48
      const noise = Math.random()
      if (noise < 0.36) {
        s.blackout = 4.5 + Math.random() * 3
        this.say('', 'slam')
      } else if (noise < 0.77) {
        this.say('', 'creak')
        s.warning = 1.18
      } else {
        this.say('', 'glass')
        this.alert = 3.6
      }
    }
    if (this.time >= this.nextAlarm && this.huntTime <= 0) {
      const active = this.players.filter((q) => live(q) && !q.immune && !(this.rest.get(q.id) > this.time))
      if (active.length && this.sleep <= 0) this.alarm(active[0])
    }
    crew(this, dt)
  }
  track(dt) {
    const { map, enemy: e } = this,
      l = map.l
    e.active = true
    const n = strength(this),
      owner = this.owner || this
    const others = this.players
      .filter((p) => live(p) && !p.immune && (p.id === this.focus || len(p, e) < 3.2 || !this.focus))
      .sort((a, b) => len(e, a) - len(e, b))
    if (!others.length) {
      if (this.brain.hunted) endPursuit(this)
      this.huntTime = 0
      this.brain.grasp = 0
      this.brain.swarm = 0
      pose(this, 'idle')
      e.mode = 'still'
      return
    }
    const first = others[0],
      closest = len(first, e)
    this.distanceClock = closest > 38 ? this.distanceClock + dt : 0
    if (this.state.stage >= 0 && this.distanceClock > 16 && this.time > this.relocate) {
      this.relocate = this.time + 5
      this.stalk(this.players.filter(live), others.find((p) => p.id === this.focus) || others[0])
    }
    const seen = others.find((p) => !comfortable(this, p) && senses(this, p))
    if (seen && this.time < (this.spareUntil || 0) && len(seen, e) > 2.2 && !this.state.open) {
      pose(this, 'idle')
      e.mode = 'still'
      return
    }
    if (seen) e.pursuing = seen.id
    else if (this.huntTime <= 0) e.pursuing = null
    if (seen) {
      if (this.huntTime <= 0) this.repath = 0
      this.target = { x: seen.x, z: seen.z }
      this.huntTime = Math.max(this.huntTime, 4 + this.idx * 0.13 + n * 0.64)
      this.lookUntil = this.time + this.huntTime + 3.5
    } else this.huntTime -= dt
    const chase = this.huntTime > 0 && this.target
    if (!chase && this.brain.hunted) endPursuit(this)
    if (!this.patrol || len(e, this.patrol) < 1 || this.time > (this.patrolUntil || 0)) {
      const area = map.district(tile(first.x), tile(first.z))
      const pool = area?.paths || map.paths.slice(0, 300)
      const local = pool.filter(
        (q) => len(q, first) < 32 && len(q, first) > 8 && (area || (q.i < map.core.w - 1 && q.j < map.core.h)),
      )
      this.patrol =
        local.length && (comfortable(this, first) || Math.random() > 0.16)
          ? pick(local)
          : { x: first.x, z: first.z }
      this.patrolUntil = this.time + 22 + Math.random() * 13
    }
    const plan = strategy(this, others, seen, dt)
    if (e.mode === 'hunt' && e.pursuing) this.brain.hunted = e.pursuing
    const dest = plan.dest
    if (plan.catch) {
      const p = plan.victim || others[0]
      if (!lose(owner, p, '的信号中断了', 'scare')) return
      const area = map.district(tile(p.x), tile(p.z))
      const safe = (area?.paths || map.paths).filter(
        (o) =>
          (area || (o.i < map.core.w - 1 && o.j < map.core.h)) && this.players.every((q) => len(o, q) > 16),
      )
      Object.assign(e, pick(safe) || map.exit, { active: false, mode: 'gone' })
      // 单人没有队友接应，倒地后留出足够时间走回未完成的设备。
      const alone = n === 0
      this.sleep = this.state.open ? 7 : alone ? 80 : 38
      this.spareUntil = this.time + (alone ? 104 : 62)
      this.repath = 0
      resetInstinct(this)
      this.huntTime = 0
      this.patrol = null
      return
    }
    if (plan.hold) return
    if (!seen && chase && dest === chase && len(e, chase) < 1.3) {
      e.mode = 'search'
      e.yaw += Math.cos(this.time * 2.4) * dt * 1.45
      return
    }
    this.repath -= dt
    if (!plan.direct && this.repath <= 0) {
      this.route = path(map, e, dest, true) || []
      this.repath = chase ? 0.34 : 1.32
    }
    while (this.route.length && len(e, this.route[0]) < 0.12) this.route.shift()
    const b = plan.direct || (len(e, dest) < 4.6 && clear(map, e, dest)) ? dest : this.route[0]
    if (!b) {
      e.mode = 'search'
      e.yaw += Math.sin(this.time * 2.3) * dt
      return
    }
    const step =
      dt *
      plan.speed *
      (1 + n * 0.042) *
      (chase ? (this.idx === 9 && this.state.open ? 3.62 : l.speed * 0.92 + 0.11) : 1.44)
    const scale = Math.min(1, step / Math.max(0.001, len(e, b)))
    const dx = (b.x - e.x) * scale,
      dz = (b.z - e.z) * scale
    if (dx || dz) {
      const dYaw = Math.atan2(dx, dz) - e.yaw
      e.yaw += Math.atan2(Math.sin(dYaw), Math.cos(dYaw)) * Math.min(1, dt * (chase ? 13 : 8))
    }
    const can = (x, z) => !map.wall(tile(x), tile(z)) && !map.features.closed[tile(z) * map.w + tile(x)]
    const x0 = e.x,
      z0 = e.z
    if (can(e.x + dx, e.z)) e.x += dx
    if (can(e.x, e.z + dz)) e.z += dz
    const stride = ((l.enemy === 'watch' ? 1.19 : l.enemy === 'light' ? 1.46 : 1.31) + (chase ? 0.52 : 0)) * 0.5
    this.brain.walk += Math.hypot(e.x - x0, e.z - z0) / stride
    e.foot = Math.floor(this.brain.walk)
  }
  snapshot() {
    const players = this.players.map(
      ({ keys, pending, actionAt, solveAt, last, pingTime, safe, lastGate, ...p }) => p,
    )
    return {
      type: 'state',
      phase: this.phase,
      code: this.code,
      host: this.host,
      solo: this.solo,
      level: this.idx,
      paused: this.paused,
      players,
      s: this.state,
      enemy: this.enemy,
      echoes: this.echoes.map((v) => v.enemy),
      t: this.time,
      elapsed: this.elapsed,
      tapes: this.tapes,
      deaths: this.deaths,
    }
  }
}
