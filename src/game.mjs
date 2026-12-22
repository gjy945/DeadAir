import {officeSentries} from '../public/office.js'
import { railPoint, freightReady } from '../public/freight.js'
import { sewerTick,tapPipe,useSewer } from './sewer.mjs'
import { springTick,measure,useSpring } from './springs.mjs'
import { gardenTick,guide,useGarden } from './garden.mjs'
import { karstTick,knock as knockStone,useKarst } from './karst.mjs'
import { deepTick,deepPulse,useDeep,resetDiver } from './deep.mjs'
import { islandTick, useIsland } from './island.mjs'
import { coastTick, useCoast } from './coast.mjs'
import { courtTick, useCourt } from './court.mjs'
import { aerieTick, useAerie } from './aerie.mjs'
import { summitTick, useSummit } from './summit.mjs'
import { desertTick, useDesert } from './desert.mjs'
import { airportTick, useAirport } from './airport.mjs'
import { cityTick, useCity } from './city.mjs'
import { townTick, useTown } from './town.mjs'
import { farmTick, useFarm } from './harvest.mjs'
import { report } from '../public/highway.js'
import { driveUse, demist, roadTick } from './highway.mjs'
import { destination } from '../public/transfer.js'
import { pump } from '../public/features.js'
import { stairHunt, shaftPack } from './spiral.mjs'
import { reclaim } from './casualties.mjs'
import { startEscape, escapeTick } from './escape.mjs'
import { shortcut } from '../public/escape.js'
import { sentries } from '../public/suburb.js'
import { initShift, tickShift, useShift, restoreShift } from './nightshift.mjs'
import { acquire, intercept, knock, spot } from './cover.mjs'
import { bodyFits, slideBody } from '../public/pursuit-space.js'
import { dazzle, visible } from './perception.mjs'
import { flee, patrol, rememberTarget, investigate, listen, depart, waypoint } from './search.mjs'
import { actionTick } from './actions.mjs'
import { inventory, setupBag } from './inventory.mjs'
import { comfortable, endPursuit } from './pace.mjs'
import { resetInstinct, senses, strategy } from './instinct.mjs'
import { resetNight, nightTick, nightPlayer } from './night.mjs'
import { calls } from '../public/dialogue.js'
import { crew, pulse, strength, readStation } from './team.mjs'
import { environment, lose, setUp, signals, useFeature } from './phenomena.mjs'
import { useMotor } from './motor.mjs'
import { advance, checkpoint, remote, ride, restore, safePoint, crossGate } from './operations.mjs'
import { fieldState, rng } from '../public/districts.js'
import {
  sight,
  point as pointAt,
  layout,
  episodes,
  clear,
  tile,
  near,
  len,
  move,
  jump,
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

export const pursuitPace = Object.freeze({
  wire: 4.22,
  gallop: 5.36,
  wake: 3.12,
  axle: 3.68,
  tumble: 4.56,
  ash: 4.1,
  chase: 4.95,
  flock: 4.28,
  mask: 5.18,
  charge: 4.67,
  stalk: 4.35,
})
const soundNames = ['低', '中', '高']

export class Game {
  constructor({
    crossroads = false,
    continuous = false,
    level = 0,
    tapes = 0,
    solo = false,
    code = '',
    save,
    emit = () => {},
  } = {}) {
    this.continuous = continuous === true
    this.crossroads = crossroads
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
    this.begin(Math.trunc(clamp(level, 0, episodes.length - 1)))
    if (this.map.l.type !== 'shift') restore(this, save)
    else if (this.continuous) restoreShift(this, save)
    if (save) startEscape(this, save)
    if (save && this.idx === 2) pump(this.map, this.state, this.time, true)
    if (this.state.nonce === save?.nonce) this.resumeKit = save.kit
  }
  begin(idx) {
    this.wipeAt = 0
    this.rest = new Map()
    this.reading = new Map()
    this.openedBenches = new Set()
    this.echoes = []
    this.focus = 0
    this.map = layout(idx)
    this.map.setStage(-1)
    this.spareUntil = 0
    this.soundAt = 35 + Math.random() * 18
    this.gasp = 0
    this.idx = this.map.idx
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
      drops: [],
      remains: [],
      blackout: 0,
    }
    if (this.idx === 2) pump(this.map, this.state, this.time, true)
    setUp(this)
    this.reseed(Math.floor(Math.random() * 4294967296))
    startEscape(this)
    const far = this.map.l.outdoor
      ? [pointAt(...sentries[0])]
      : this.map.paths.filter(
          (p) =>
            p.i < this.map.core.w - 1 &&
            p.j < this.map.core.h &&
            len(p, this.map.spawn) > 17 &&
            (!this.map.space || bodyFits(this.map, p.x, p.z)),
        )
    this.enemy = { ...(this.state.film?pointAt(...officeSentries[0]):pick(far)), yaw: 0, mode: 'gone', active: false }
    resetInstinct(this)
    if (this.map.shaft) shaftPack(this)
    this.huntTime = 0
    this.route = []
    this.patrol = null
    this.target = null
    this.repath = 0
    this.alert = 0
    this.sleep = 9
    this.ambush = 0
    for (const p of this.players) {
      p.taken = 0
      this.reset(p, false)
    }
  }
  reseed(nonce) {
    this.state.nonce = nonce
    resetNight(this)
    initShift(this)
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
    delete p.scopeUntil
    delete p.undertow
    for(const k of ['air','tar','skiff','scooter','descent','crush','ropeX','ropeZ','ascent','gripX','gripY','gripZ','basket','sway','water','ringing','wasLit','takeX','takeZ','ropeY','rappel','sinking'])delete p[k]
    delete p.pinned
    delete p.grasp
    delete p.daze
    delete p.airRide
    delete p.lastDeck
    delete p.hypoxia
    delete p.arrest
    delete p.exposure
    delete p.fixation
    delete p.inspection
    delete p.originalAt
    delete p.echoAt
    delete p.pending
    delete p.lastPress
    p.launch = false
    delete p.gesture
    const pos = (ready && !this.state.freight?.distance && !(this.state.film?.site >= 0) && p.safe) || safePoint(this)
    // 同一检查点交错站位，留出摄像机和背包之间的空隙。靠墙或狭窄处逐一检查碰撞。
    if (this.map.l.deep) resetDiver(p,pos)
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
    const clearSpots = startAt.filter((p) => walkable(this.map, p.x, p.z, 0.263, !!this.map.l.sewer, pos.baseY || 0))
    const berth =
      clearSpots.find(
        (at) => !this.players.some((q) => q !== p && !q.out && q.hidden == null && len(at, q) < 0.832),
      ) ||
      clearSpots[0] ||
      pos
    Object.assign(p, {
      transit: false,
      seated: !!this.map.l.highway && !this.state.road.parked,
      safe: pos,
      lastGate: -1,
      backstage: ready && this.idx === 8 && !!p.backstage,
      x: berth.x,
      z: berth.z,
      yaw: 0,
      pitch: 0,
      stamina: 1,
      relocated: (p.relocated || 0) + 1,
      frameMove: false,
      credit: 0.15,
      baseY: pos.baseY || 0,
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
      knockUntil: 0,
      knock: null,
      out: false,
      spectator: false,
      down: 0,
      hidden: null,
      gait: 0,
      low: !!this.map.l.sewer,
      immune: 5,
      keys: emptyKeys(),
      last: this.time,
    })
  }
  add(name) {
    if (
      this.wipeAt ||
      (this.phase === 'play' && this.players.length && this.players.every((q) => q.out)) ||
      this.players.length >= (this.solo ? 1 : 4) ||
      this.phase === 'end'
    )
      return null
    const id = this.nextId++
    const p = { id, name: (typeof name === 'string' && name.trim().slice(0, 12)) || '值班员 ' + id }
    setupBag(p, id === 1 ? this.resumeKit : null)
    this.players.push(p)
    if (!this.host && this.state.farm && this.state.done.length && !this.state.open)
      this.state.farm.carrier = p.id
    if (!this.host) this.host = id
    this.reset(p, false)
    if (this.phase === 'play' && this.state.stage >= 0 && this.players.length > 1) p.visitor = true
    this.emit({ type: 'line', text: p.name + ' 接入线路', sfx: 'click' })
    return p
  }
  drop(id) {
    this.rest.delete(id)
    this.reading.delete(id)
    this.players = this.players.filter((p) => p.id !== id)
    if (this.host === id) this.host = this.players[0]?.id || 0
    this.state.pings = this.state.pings.filter((x) => x.id !== id)
    if (!this.map.l.outdoor && !this.map.shaft && !this.state.film)
      this.echoes.length = Math.min(this.echoes.length, Math.max(0, this.players.length - 1))
    if (this.players.length && this.state.waiting) advance(this)
    this.finishFloor()
  }
  finishFloor() {
    if (this.phase !== 'play' || !this.players.length || this.players.some((p) => !p.out)) return
    if (this.players.every((q) => q.spectator)) {
      if (!this.wipeAt) {
        this.wipeAt = this.time + 3.2
        this.say('全员遇难，返回最近的存档点。', 'noise')
      }
      if (this.time < this.wipeAt) return
      reclaim(this)
      if (this.state.escape) {
        this.state.escape.hold = 0
        delete this.state.escape.actor
      }
      const at = safePoint(this)
      for (const p of this.players) {
        p.safe = at
        p.backstage = false
        this.reset(p, true)
        p.immune = 9
      }
      for (const actor of [this, ...this.echoes]) {
        actor.sleep = 12
        actor.huntTime = actor.alert = actor.gasp = 0
        actor.enemy.active = false
        actor.enemy.mode = 'gone'
        actor.route = []
        resetInstinct(actor)
      }
      this.wipeAt = 0
      return
    }
    const next = destination(this.map.episode, this.continuous)
    if (next === undefined) {
      this.phase = 'end'
      this.emit({ type: 'ended' })
      return
    }
    this.begin(next)
    this.emit({ type: 'next', level: this.map.episode })
  }
  say(text, sfx = 'ok', to, extra = {}) {
    this.emit({ type: 'line', text, sfx, ...extra }, to)
  }
  input(p, m, focus) {
    if (!p) return
    if (m.type === 'start' && p.id === this.host && this.phase === 'lobby') {
      this.phase = 'play'
      this.emit({ type: 'next', level: this.map.episode })
    }
    if (this.phase !== 'play' || m.level !== this.map.episode) return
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
      if (this.solo && p.frameMove && (!Number.isSafeInteger(m.inputId) || m.inputId <= p.inputId)) return
      p.keys = {
        fwd: clamp(m.fwd || 0, -1, 1),
        side: clamp(m.side || 0, -1, 1),
        rise: !!m.rise,
        low: !!m.low,
        run: !!m.run,
        focus: !!m.focus,
        lean: clamp(m.lean || 0, -1, 1),
      }
      if (!p.vy && !p.lift) p.low = !!this.map.l.sewer && p.z>=13.5 || p.keys.low && !(this.map.l.deep && p.baseY<=0)
      p.yaw = clamp(m.yaw || 0, -1e6, 1e6)
      p.pitch = clamp(m.pitch || 0, -1.48, 1.48)
      if (Number.isSafeInteger(m.inputId)) p.inputId = m.inputId
      p.last = this.time
      if (this.solo && Number.isSafeInteger(m.inputId) && Number.isFinite(m.step) && m.step > 0) {
        p.frameMove = true
        const dt = Math.min(0.085, m.step, p.credit)
        p.credit -= dt
        if (dt > 0) move(this.map, p, p.keys, dt)
      }
      return
    }
    if (p.seated) {
      if (
        m.type === 'ping' &&
        p.id !== this.state.road.driver &&
        (p.pingTime == null || this.time > p.pingTime + 2)
      ) {
        const cue = report(this.state)
        if (cue) {
          this.say(p.name + '　' + cue, 'ping')
          p.pingTime = this.time
        }
      }
      if (m.type === 'pulse') return demist(this, p)
      if (m.type === 'use' && focus?.o?.kind === 'drive') return driveUse(this, p)
      return
    }
    if (this.map.l.sewer) {
      if (m.type === 'pulse') return tapPipe(this,p)
      if (m.type === 'use') return focus?.o && useSewer(this,p,focus.o)
      if (m.type === 'solve') return
    }
    if (this.map.l.springs) {
      if (m.type === 'pulse') return measure(this,p)
      if (m.type === 'use') return focus?.o && useSpring(this,p,focus.o)
      if (m.type === 'solve') return
    }
    if (this.map.l.garden) {
      if (m.type === 'pulse') return guide(this,p)
      if (m.type === 'use') return focus?.o && useGarden(this,p,focus.o)
      if (m.type === 'solve') return
    }
    if (this.map.l.karst) {
      if (m.type === 'pulse') return knockStone(this,p)
      if (m.type === 'use') return focus?.o && useKarst(this,p,focus.o)
      if (m.type === 'solve') return
    }
    if (this.map.l.deep) {
      if (m.type === 'pulse') return deepPulse(this,p)
      if (m.type === 'use') return focus?.o && useDeep(this,p,focus.o)
      if (m.type === 'solve') return
    }
    if (this.map.l.island && (m.type === 'use' || m.type === 'solve')) {
      if (m.type === 'use' && focus?.o) return useIsland(this, p, focus.o)
      return
    }
    if (this.map.l.coast && (m.type === 'use' || m.type === 'solve')) {
      if (m.type === 'use' && focus?.o) return useCoast(this, p, focus.o)
      return
    }
    if (this.map.l.court && (m.type === 'use' || m.type === 'solve')) {
      if (m.type === 'use' && focus?.o) return useCourt(this, p, focus.o)
      return
    }
    if (this.map.l.aerie && (m.type === 'use' || m.type === 'solve')) {
      if (m.type === 'use' && focus?.o) return useAerie(this, p, focus.o)
      return
    }
    if (this.map.l.summit && (m.type === 'use' || m.type === 'solve')) {
      if (m.type === 'use' && focus?.o) return useSummit(this, p, focus.o)
      return
    }
    if (this.map.l.desert && (m.type === 'use' || m.type === 'solve')) {
      if (m.type === 'use' && focus?.o) return useDesert(this, p, focus.o)
      return
    }
    if (this.map.l.airport && (m.type === 'use' || m.type === 'solve')) {
      if (m.type === 'use' && focus?.o) return useAirport(this, p, focus.o)
      return
    }
    if (this.map.l.city && (m.type === 'use' || m.type === 'solve')) {
      if (m.type === 'use' && focus?.o) return useCity(this, p, focus.o)
      return
    }
    if (this.map.l.town && (m.type === 'use' || m.type === 'solve')) {
      if (m.type === 'use' && focus?.o) return useTown(this, p, focus.o)
      return
    }
    if (this.map.l.farmland && (m.type === 'use' || m.type === 'solve')) {
      if (m.type === 'use' && focus?.o) return useFarm(this, p, focus.o)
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
    if (['pick', 'slot', 'swap', 'item'].includes(m.type)) return inventory(this, p, m, focus?.item)
    if (m.type === 'light' && p.hidden == null) {
      if (this.idx === 9) {
        p.sonar = !p.sonar
        p.echoAt = this.time
      } else if (p.bag[p.slot] === 'lamp') inventory(this, p, { type: 'item' })
    }
    if (m.type === 'jump') jump(this.map, p, p.keys)
    if (m.type === 'knock') return knock(this, p)
    if (m.type === 'ping' && (p.pingTime == null || this.time > p.pingTime + 1)) {
      this.state.pings = this.state.pings.filter((x) => x.id !== p.id)
      const threat = spot(this, p)
      const o = threat || near(this.map, p) || p
      p.pingTime = this.time
      this.state.pings.push({
        x: o.x,
        z: o.z,
        ...(this.map.space ? { baseY: o.baseY || 0 } : {}),
        id: p.id,
        danger: !!threat,
        label: threat ? '目击追兵' : o.label || '',
        until: this.time + (threat ? 5 : 10),
      })
      this.say('', 'ping')
    }
    if (m.type === 'use' || m.type === 'solve') {
      // 面板提交独立防抖。F 在按下时按目标去重，连着操作两台设备互不影响。
      if (!focus) {
        const clock = m.type === 'solve' ? 'solveAt' : 'actionAt'
        if (p[clock] != null && this.time < p[clock] + 0.14) return
        p[clock] = this.time
      }
      if (m.rescue != null) return
      if (p.hidden != null) {
        p.hidden = null
        p.immune = 1
        this.say('已离开铁柜', 'door', p.id)
        return
      }
      const o = focus ? focus.o : near(this.map, p)
      if (!o) {
        if (m.type === 'use' && useFeature(this, p, focus?.feature)) return
        this.say('靠近并面向设备，再按 F', 'click', p.id)
        return
      }
      if (m.type === 'solve' && m.id !== o.id) return
      this.interact(p, o, m.type === 'solve' ? m.value : undefined, m.classic === true)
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
  interact(p, o, value, classic = false) {
    const s = this.state,
      n = o.n,
      done = s.done,
      l = this.map.l
    if (o.kind === 'motor') return value === undefined && useMotor(this, p, o)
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
    if (l.type === 'shift' && useShift(this, p, o)) return
    if (!classic && value === undefined && shortcut(this.map, s, o)) return this.evacuate(p)
    if (o.kind === 'tape') {
      p.originalAt = this.time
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
          relocated: (p.relocated || 0) + 1,
          baseY: 0,
          lift: 0,
          vy: 0,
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
      return this.evacuate(p)
    }
    if (s.stage >= 0) {
      this.say(l.type === 'valve' ? '入口阀都关了。' : '外线已通电，可前往东侧卷闸', 'click', p.id)
      return
    }
    if (l.type !== 'melody' && done.includes(n) && l.type !== 'clock') {
      this.say(l.type === 'valve' ? '这只阀已经关了。' : s.clues[n] || '已接通这段线路', 'click', p.id)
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
          return this.fail(l.type === 'valve' ? '次序不对，阀门全弹开了。' : '次序错误，线路已复位')
        }
        mark()
        if (l.type === 'valve')
          this.say(o.label + ' 阀关了。' + (done.length === 1 ? '脚下开始冒水了。' : ''), 'valve')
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
  evacuate(p) {
    p.out = true
    p.light = p.chased = false
    p.gait = 0
    if (this.players.some((q) => !q.out)) this.say(p.name + ' 已撤离，等待其他队员', 'door')
    this.finishFloor()
  }
  alarm(p, urgent = false) {
    if (
      !p ||
      p.down ||
      p.out ||
      p.hidden != null ||
      this.brain.fleeUntil > this.time ||
      this.spareUntil > this.time ||
      (!urgent && this.time < this.ambush)
    )
      return
    const e = this.enemy
    // 警报只传递声源位置，追兵从原地赶来。
    this.route = []
    this.ambush = this.time + 32
    this.sleep = 0
    this.repath = 0
    rememberTarget(this, p, true)
    e.active = true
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
  tick(dt) {
    if (this.phase !== 'play' || this.paused || !this.players.some((p) => p.ready)) return
    this.time += dt
    this.elapsed += dt
    const s = this.state
    if (!this.solo && this.players.every((q) => q.out)) return this.finishFloor()
    this.wipeAt = 0
    if (this.map.l.sewer) sewerTick(this,dt)
    else if (this.map.l.springs) springTick(this,dt)
    else if (this.map.l.garden) gardenTick(this,dt)
    else if (this.map.l.karst) karstTick(this,dt)
    else if (this.map.l.deep) deepTick(this,dt)
    else if (this.map.l.island) islandTick(this, dt)
    else if (this.map.l.coast) coastTick(this, dt)
    else if (this.map.l.court) courtTick(this, dt)
    else if (this.map.l.aerie) aerieTick(this, dt)
    else if (this.map.l.summit) summitTick(this, dt)
    else if (this.map.l.desert) desertTick(this, dt)
    else if (this.map.l.airport) airportTick(this, dt)
    else if (this.map.l.city) cityTick(this, dt)
    else if (this.map.l.town) townTick(this, dt)
    else if (this.map.l.farmland) farmTick(this)
    else if (this.map.l.highway) roadTick(this, dt)
    else if (!this.map.shaft) nightTick(this)
    if (this.state !== s) return
    this.sleep -= dt
    this.alert -= dt
    s.warning = Math.max(0, s.warning - dt)
    if (this.idx === 2) pump(this.map, s, this.time)
    s.signal = Math.max(0, s.signal - dt)
    s.blackout = Math.max(0, s.blackout - dt)
    if (this.map.l.type === 'shift' && !this.map.l.highway && !this.map.l.farmland && !this.map.l.town && !this.map.l.city && !this.map.l.airport && !this.map.l.desert && !this.map.l.summit && !this.map.l.aerie && !this.map.l.sewer && !this.map.l.springs && !this.map.l.garden && !this.map.l.karst && !this.map.l.deep && !this.map.l.island && !this.map.l.coast && !this.map.l.court)
      tickShift(this, dt)
    else if ((this.idx === 1 || this.idx === 7) && this.time > 20 && this.time % 137 < dt) {
      s.blackout = 6
      this.say('备用电源切换中，选中手电后按右键', 'slam')
    }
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
      if (p.knock && this.time - p.knock.at > 2.4) p.knock = null
      p.capacitor = Math.max(0, p.capacitor - dt)
      p.flash = Math.max(0, p.flash - dt)
      if (p.down > 0) {
        p.down = Math.max(0, p.down - dt)
        if (!p.down) {
          this.reset(p, true)
          this.say('信号已恢复，已回到最近的安全点', 'ok', p.id)
        }
        continue
      }
      p.immune = Math.max(0, p.immune - dt)
      if (this.time - p.last > 0.45) p.keys = { ...emptyKeys(), low: p.low }
      if (p.out) continue
      p.credit = Math.min(0.22, p.credit + dt)
      if (!p.frameMove || this.time - p.last > 0.45) move(this.map, p, p.keys, dt)
      if (this.map.l.highway || this.map.l.farmland || this.map.l.town || this.map.l.city || this.map.l.airport || this.map.l.desert || this.map.l.summit || this.map.l.aerie || this.map.l.sewer || this.map.l.springs || this.map.l.garden || this.map.l.karst || this.map.l.deep || this.map.l.island || this.map.l.coast || this.map.l.court) continue
      crossGate(this, p)
      readStation(this, p)
      nightPlayer(this, p, dt)
      if (p.action?.settle <= this.time) {
        const door = this.map.items[p.action.id]
        if (door?.sector === s.stage) remote(this, p, door)
        delete p.action
      }
      environment(this, p, dt)
    }
    if (this.map.l.highway || this.map.l.farmland || this.map.l.town || this.map.l.city || this.map.l.airport || this.map.l.desert || this.map.l.summit || this.map.l.aerie || this.map.l.sewer || this.map.l.springs || this.map.l.garden || this.map.l.karst || this.map.l.deep || this.map.l.island || this.map.l.coast || this.map.l.court) return
    escapeTick(this, dt)
    if (s.waiting) advance(this)
    if (!signals(this)) return
    if (
      this.map.l.type !== 'shift' &&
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
    if (this.map.shaft) stairHunt(this, dt)
    else crew(this, dt)
    for (const p of this.players) {
      p.chased =
        live(p) &&
        [this, ...this.echoes].some(
          (a) => a.enemy.active && a.enemy.mode === 'hunt' && a.enemy.pursuing === p.id,
        )
    }
  }
  track(dt) {
    const { map, enemy: e } = this,
      l = map.l
    e.active = true
    const n = strength(this),
      owner = this.owner || this
    // 捕获后按原有巡逻路线走出人群。即使另一名队员在脚边拾取遗物，也不能马上转身再扑。
    const b0 = this.brain
    if (b0.withdraw && this.time >= b0.withdraw.until) b0.withdraw = null
    const others = b0.withdraw
      ? []
      : this.players.filter((p) => live(p) && !p.immune).sort((a, b) => len(e, a) - len(e, b))
    // 复活保护、首次安全读题仍有效。警报冷却只拦截远处声源，不遮挡眼前的目标。
    if ((this.map.l.actor ?? this.map.episode) === 1 && dazzle(this, others)) {
      depart(this)
      flee(this)
    }
    const escaping = b0.fleeUntil > this.time
    const detected = (p) => !(this.reading.get(p.id) > this.time && comfortable(this, p)) && senses(this, p)
    // 追逐中保留仍看得见的原目标，避免两名队员交错时反复换人。
    const seen = !escaping && acquire(this, others, detected)
    if (seen) {
      if (this.idx === 5 && (seen.light || seen.flash > 0)) b0.lightTrail = this.time + 2.4
      rememberTarget(this, seen)
      if (others[0] !== seen) {
        others.splice(others.indexOf(seen), 1)
        others.unshift(seen)
      }
    } else if (!escaping && (this.huntTime > 0 || this.time >= (this.spareUntil || 0))) listen(this, others)
    if (this.idx === 8)
      e.watcher =
        others.find(
          (p) => len(p, e) < 15 && sight(p, e) > 0.927 && Math.abs(p.pitch) < 0.78 && visible(map, e, p, true),
        )?.id ?? null
    if (!n) b0.watchedUntil = 0
    else if (e.watcher) b0.watchedUntil = this.time + 0.28
    const distracted =
      (this.idx === 0 && this.state.ringback?.end > this.time) ||
      ([0, 1, 2, 3, 4, 9].includes(this.idx) &&
        this.state.rattle?.end > this.time &&
        len(e, this.state.rattle) < 24) ||
      ([6, 7].includes(this.idx) &&
        this.state.beacon?.end > this.time &&
        len(e, this.state.beacon) < 21 &&
        clear(map, e, this.state.beacon))
    let plan
    // 已发动的扑击、诱饵和对视反应优先。其余情况下只追最后一次感知的位置。
    if (escaping) {
      e.mode = 'walk'
      if (e.intent !== 'flee') {
        e.intent = 'flee'
        e.since = this.time
      }
      if (len(e, b0.escape) < 0.65) flee(this)
      plan = { dest: b0.escape, speed: 2.65 }
    } else if (
      others.length &&
      (seen ||
        (this.idx === 3 && b0.brake > this.time) ||
        e.watcher ||
        (this.idx === 8 && n && b0.watchedUntil > this.time) ||
        distracted ||
        b0.dive ||
        b0.grasp ||
        b0.rest > this.time ||
        (this.idx === 6 &&
          this.huntTime > 0 &&
          b0.rage <= this.time &&
          others.some(
            (p) =>
              len(p, e) < 15 &&
              visible(map, e, p, true) &&
              Math.cos(p.yaw - Math.atan2(p.x - e.x, p.z - e.z)) > 0.927,
          )))
    ) {
      if (!this.patrol) patrol(this)
      plan = strategy(this, others, seen, dt)
      if (!this.huntTime && b0.hunted) endPursuit(this)
    } else {
      b0.dive = null
      plan = investigate(this, dt)
      if (this.idx === 5 && plan.tracking && !b0.heard) {
        // 焦纸先扑向灯灭前留下的位置。余光消失后缓慢搜查。
        const afterglow = b0.lightTrail > this.time
        plan.speed = afterglow ? 1.4 : 0.54
        if (!afterglow) e.mode = 'search'
        e.intent = afterglow ? 'afterglow' : 'drift'
      }
      if (this.idx === 9 && this.huntTime) {
        const victim = others.find((p) => p.id === e.pursuing && len(e, p) < 0.94 && clear(map, e, p))
        if (victim) {
          plan.catch = true
          plan.victim = victim
        }
        if (plan.tracking) {
          e.intent = 'reverb'
          plan.speed = 1.11
        }
      }
    }
    if (plan.catch && !plan.victim && !seen && !['breach', 'rush', 'swarm'].includes(e.intent))
      plan.catch = false
    const chase = this.huntTime > 0 && this.target
    if (e.mode === 'hunt' && e.pursuing) {
      b0.hunted = e.pursuing
    }
    const acquired =
      seen || (this.idx === 9 && plan.tracking && others.find((p) => p.id === e.pursuing && len(e, p) < 19))
    if (
      acquired &&
      e.pursuing === acquired.id &&
      !['answer', 'distracted', 'lure', 'curtain'].includes(e.intent)
    ) {
      if ((b0.vocalTarget !== acquired.id || b0.reacquire) && this.time >= (b0.vocalAt || 0)) {
        e.cryAt = this.time
        e.cryTarget = acquired.id
        b0.vocalTarget = acquired.id
        b0.vocalAt = this.time + 1.45
        b0.reacquire = false
      }
    }
    if (b0.inspectUntil) b0.reacquire = true
    intercept(this, seen, plan)
    const dest = plan.dest
    if (plan.catch) {
      const p = plan.victim || others[0]
      if (!lose(owner, p, '的信号中断了', 'scare')) return
      // 捕获后也从当前位置走开。恢复期不追击远处的复活者。
      this.sleep = 0.65
      this.spareUntil = this.time + (n === 0 ? 104 : 62)
      resetInstinct(this)
      depart(this)
      if (n) this.brain.withdraw = { until: this.time + 10 }
      e.mode = 'walk'
      return
    }
    if (plan.hold) return
    const b = waypoint(this, dest, dt)
    if (!b) {
      if (plan.tracking) b0.stuck = (b0.stuck || 0) + dt
      else this.patrolUntil = 0
      e.mode = 'search'
      e.yaw += Math.sin(this.time * 2.3) * dt
      return
    }
    // Speeds in m/s for ordinary pursuit. Keep wind-ups, charges and distractions separate.
    const baseSpeed = chase ? (this.idx === 9 && this.state.open ? 3.62 : l.speed * 0.92 + 0.11) : 1.44
    let speed = (chase && !plan.tracking && pursuitPace[e.intent]) || plan.speed * baseSpeed
    if (map.episode === 10 && freightReady(this.state)) {
      const cab = railPoint(this.state.freight.distance)
      if (len(e, cab) < 6 && clear(map, e, cab)) speed *= this.state.blackout ? 0.65 : 0.38
    }
    if (map.episode === 10 && this.state.blackout > 0) {
      const underLamp = map.items.some(
        (o) => o.n >= 4 && this.state.done.includes(o.n) && len(o, e) < 5 && clear(map, e, o),
      )
      speed *= underLamp ? 0.34 : 1.22
    }
    if (map.episode === 11 && chase && seen) speed *= sight(seen, e) < -0.18 ? 1.26 : 0.87
    const step = dt * speed * (1 + n * 0.042)
    const scale = Math.min(1, step / Math.max(0.001, len(e, b)))
    const dx = (b.x - e.x) * scale,
      dz = (b.z - e.z) * scale
    if (dx || dz) {
      const dYaw = Math.atan2(dx, dz) - e.yaw
      e.yaw += Math.atan2(Math.sin(dYaw), Math.cos(dYaw)) * Math.min(1, dt * (chase ? 13 : 8))
    }
    const x0 = e.x,
      z0 = e.z
    slideBody(map, e, dx, dz)
    if (plan.tracking) b0.stuck = Math.hypot(e.x - x0, e.z - z0) < 0.0001 ? (b0.stuck || 0) + dt : 0
    const stride = ((l.enemy === 'watch' ? 1.19 : l.enemy === 'light' ? 1.46 : 1.31) + (chase ? 0.52 : 0)) * 0.5
    this.brain.walk += Math.hypot(e.x - x0, e.z - z0) / stride
    e.foot = Math.floor(this.brain.walk)
  }
  snapshot() {
    const players = this.players.map(
      ({ keys, credit, pending, lastPress, actionAt, solveAt, last, pingTime, safe, lastGate, ...p }) => p,
    )
    // One shared snapshot for the party. Include an advance margin beyond the 110 m render radius.
    let s = this.state
    if (s.desert?.spirits.length) {
      const spirits = s.desert.spirits.filter(a => a.live && players.some(p => Math.hypot(a.x - p.x, a.z - p.z) < 145))
      s = { ...s, desert: { ...s.desert, spirits } }
    }
    return {
      type: 'state',
      phase: this.phase,
      code: this.code,
      host: this.host,
      solo: this.solo,
      continuous: this.continuous,
      level: this.map.episode,
      paused: this.paused,
      players,
      s,
      enemy: this.enemy,
      echoes: this.echoes.map((v) => v.enemy),
      t: this.time,
      elapsed: this.elapsed,
      tapes: this.tapes,
      wipeAt: this.wipeAt,
      deaths: this.deaths,
    }
  }
}
