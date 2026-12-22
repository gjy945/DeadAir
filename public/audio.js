import { freightBeat, railPoint, crossingAt, runaway } from './freight.js'
import {isWet} from './sewer.js'
import {springFoot} from './springs.js'
import { shore } from './coast.js'
import { onBridge } from './summit.js'
import { fieldSamples } from './field-samples.js'
import { trackName, previewStart } from './score.js'
import { Footing, impact } from './footing.js'
import { hearCry, pursue, stopRoar } from './cries.js'
import { echoFoot, knockAt } from './night.js'
import { FieldSound } from './soundscape.js'
import { len, clear } from './levels.js'

// 同一个混音总线让键盘、游戏内物件和录音回放都遵从音量设置。
export const samples = {
  ...Object.fromEntries(
    fieldSamples.map((key) => [key === 'water' || key === 'wood' ? key + 'Foot' : key, 'field/' + key]),
  ),
  bell: 'bell_01',
  creak: 'door_01',
  hide: 'door_close_02',
  door: 'door_open',
  glass: 'glass_01',
  gong: 'gong_01',
  motor: 'machine_02',
  metal: 'metal_03',
  lock: 'metal_07',
  noise: 'noise_01',
  tape: 'paper_01',
  slam: 'slam_03',
  water: 'splash_01',
  click: 'switch_01',
  wail: 'weird_01',
  voice: 'weird_03',
  wood: 'wooden_02',
  step: 'land',
  gear: 'weapon_change',
}
for (const [key, n] of [
  ['log', 10],
  ['call', 6],
])
  for (let i = 1; i <= n; i++) samples[key + i] = key + i
const signals = {
  submerge: ['splash', 0.83, '水面凹下去了，离开刚才的水花！'],
  breach: ['water', 1.16],
  surface: ['surf', 1.2],
  flinch: ['snort', 0.94, '趁它退缩，用手电对准脸连照三次。'],
  flee: ['whine', 0.89, '猎犬逃开了，趁现在离开。'],
  reach: ['bones', 0.8, '手臂伸过来了！'],
  miss: ['smack', 0.8],
  rev: ['engine', 1.3, '侧移，别留在车道上！'],
  brake: ['skid', 0.92],
  afterglow: ['swish', 1.12, '纸页正扑向刚才的亮处。'],
  chase: ['growl6', 0.9, '笑魇开始追了！'],
  drawn: ['ghost', 0.9, '笑魇朝着灯光移动。'],
  flock: ['wing', 1.1, '振翅声变近了，关灯。'],
  swarm: ['wing', 1.4, '离开蛾群！'],
  curtain: ['creak', 0.92, '盯住它，别移开视线。'],
}
export class Sound {
  footing = new Footing()
  roars = []
  glare = []
  stopShoes() {
    this.shoe?.stop?.()
    this.shoe = null
  }
  stopMovement() {
    this.pant?.stop()
    this.pant = null
    this.stopShoes()
    this.footing.tracks.clear()
    this.roars.forEach((_, i) => stopRoar(this, i))
  }
  constructor(options) {
    this.options = options
    this.buffers = {}
    this.index = -1
    this.next = {}
    this.cries = []
    this.tapped = null
    this.cues = []
    this.feet = []
    this.lastFoot = null
  }
  start() {
    if (this.ctx) {
      this.ctx.resume()
      if (this.music?.paused) this.music.play().catch(() => {})
      return
    }
    const a = (this.ctx = new AudioContext())
    this.out = a.createGain()
    const limiter = a.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.ratio.value = 6
    this.out.connect(limiter)
    limiter.connect(a.destination)
    // 只有录音参与混音。墙面早期反射只延迟已播放的采样。
    this.echo = a.createDelay()
    this.echo.delayTime.value = 0.083
    this.reverb = a.createGain()
    this.echo.connect(this.reverb).connect(this.out)
    this.reverb.gain.value = 0.17
    this.music = document.createElement('audio')
    this.music.loop = true
    this.music.preload = 'auto'
    this.musicGain = a.createGain()
    this.bed = a.createGain()
    a.createMediaElementSource(this.music).connect(this.bed).connect(this.musicGain).connect(this.out)
    this.hum = a.createGain()
    this.hum.gain.value = 0.009
    this.hum.connect(this.out)
    this.volume()
    this.loaded = Promise.all(
      Object.entries(samples).map(async ([k, v]) => {
        try {
          const res = await fetch('/audio/' + v + '.ogg')
          this.buffers[k] = await a.decodeAudioData(await res.arrayBuffer())
        } catch {
          console.warn('未能载入声音', v)
        }
      }),
    ).then(() => {
      const src = a.createBufferSource()
      if (this.buffers.hum) {
        src.buffer = this.buffers.hum
        src.loop = true
        src.connect(this.hum)
        src.start()
      }
      this.field = new FieldSound(this)
    })
    this.score(-1)
  }
  volume() {
    if (!this.ctx) return
    this.out.gain.setTargetAtTime(this.options.volume / 100, this.ctx.currentTime, 0.06)
    this.musicGain.gain.setTargetAtTime((1.08 * this.options.music) / 100, this.ctx.currentTime, 0.1)
  }
  stopTrace() {
    for (const src of this.traceSources || []) src.stop()
    this.traceSources = []
  }
  trace(notes, delay = 0) {
    if (!this.ctx) return
    this.stopTrace()
    if (!delay) this.stopSpeech()
    this.clueUntil = this.ctx.currentTime + delay + notes.length * 1.34
    notes.forEach((n, i) => {
      const at = delay + i * 1.34
      const [key, rate, level] = [
        ['water', 1.14, 0.97],
        ['motor', 0.81, 0.91],
        ['tape', 1.01, 1.1],
        ['step', 0.85, 0.94],
        ['slam', 0.92, 0.68],
      ][n]
      const src = this.play(key, level, rate, 0, at, 1.03, true)
      if (src) this.traceSources.push(src)
      if (n === 3) {
        const foot = this.play('step', level, 0.93, 0.11, at + 0.42, 0.48, true)
        if (foot) this.traceSources.push(foot)
      }
    })
  }
  score(idx) {
    if (!this.ctx) return
    this.stopTrace()
    this.stopMovement()
    this.stopSpeech()
    this.field?.reset()
    this.volume()
    this.jumps = this.landings = 0
    this.listenerId = null
    this.glare = []
    this.clueUntil = 0
    this.index = idx
    this.next = {}
    this.cries = []
    this.cues = []
    this.feet = []
    this.lastFoot = null
    this.duck = 1
    this.bed.gain.setTargetAtTime(1, this.ctx.currentTime, 0.13)
    this.track(idx)
    this.reverb.gain.value = [2, 3, 8, 26].includes(idx) ? 0.39 : 0.18
    this.hum.gain.setTargetAtTime(idx < 0 ? 0.004 : idx === 1 ? 0.019 : 0.01, this.ctx.currentTime, 0.35)
  }
  track(idx, audition = false) {
    if (!this.ctx) return
    const file = '/audio/' + trackName(idx) + '.mp3'
    const changed = !this.music.src.endsWith(file)
    if (changed) this.music.src = file
    if (audition && previewStart(idx)) this.music.currentTime = previewStart(idx)
    if (!audition && this.previewing && !changed) this.music.currentTime = 0
    this.previewing = audition
    this.music.play().catch(() => {})
  }
  play(key, gain = 0.6, speed = 1, pan = 0, delay = 0, span = 0, fixed = false, dry = false) {
    const a = this.ctx,
      b = this.buffers[key]
    if (!a || !b) return
    const src = a.createBufferSource(),
      amp = a.createGain(),
      panner = a.createStereoPanner()
    src.buffer = b
    src.playbackRate.value = speed
    amp.gain.value = gain
    panner.pan.value = Math.max(-1, Math.min(pan, 1))
    src.connect(amp).connect(panner)
    panner.connect(this.out)
    if (!dry) panner.connect(this.echo)
    const at = a.currentTime + delay
    if (span && b.duration / speed > span) {
      amp.gain.setTargetAtTime(0, at + span * 0.72, 0.033)
      src.start(at, fixed ? 0 : Math.random() * Math.max(0, b.duration - span * speed), span * speed)
    } else src.start(at)
    return src
  }
  stopSpeech() {
    this.pendingSpeech = null
    this.speech?.stop()
    this.speechBed?.stop()
    this.speech = this.speechBed = null
  }
  speak(key) {
    if (!this.ctx) return
    this.stopSpeech()
    const spoken = this.play(key, 0.91, 1, 0, 0.27)
    if (!spoken) {
      this.pendingSpeech = key
      this.loaded.then(() => {
        if (this.pendingSpeech === key && this.buffers[key]) this.speak(key)
      })
      return
    }
    this.speech = spoken
    this.speechBed = this.play(
      key.startsWith('call') ? 'hiss' : 'air',
      0.052,
      1,
      0,
      0,
      spoken.buffer.duration + 0.38,
    )
    spoken.onended = () => {
      if (this.speech !== spoken) return
      this.speechBed?.stop()
      this.speech = this.speechBed = null
    }
  }
  note(n, at = 0) {
    if (this.ctx) this.clueUntil = this.ctx.currentTime + at + 0.95
    this.play('chime', 0.44, [0.72, 1, 1.42][n - 1], 0, at, 0.64, true)
  }
  cue(name, data = {}) {
    if (!this.ctx) return
    if (data.log != null) this.speak('log' + (data.log + 1))
    if (data.call) this.speak('call' + data.call)
    switch (name) {
      case 'wood':
        this.play('wood', 0.46, 1.06)
        break
      case 'answerDoor':
        this.play('wood', 0.51, 0.93)

        break
      case 'ignition':
        this.play('gear', 0.44, 0.6)
        this.play('motor', 0.37, 0.72, 0, 0.11, 1.76)
        this.play('cry3', 0.42, 1, 0, 0.14)
        break
      case 'impact':
        this.play('slam', 0.85, 0.59)
        this.play('glass', 0.43, 0.83, 0.28, 0.031)
        this.play('smack', 0.65, 0.82)
        break
      case 'splice':
        this.play('tape', 0.41, 1.68)
        this.play('noise', 0.37, 0.36, 0.6, 0.05, 0.72)
        this.play('swish', 0.24, 1.2)
        break
      case 'curtain':
        for (let i = 0; i < 10; i++)
          this.play('hide', 0.139, 0.74 + Math.random() * 0.74, Math.random() * 2 - 1, Math.random() * 0.74)
        this.play('gong', 0.28, 0.58, 0.14, 0.43)
        break
      case 'pulse':
        this.play('click', 0.8, 0.79)
        this.play('switch', 0.39, 0.89)
        this.play('hiss', 0.18, 0.91, 0, 0.075, 0.24)
        break
      case 'scare':
        this.play('slam', 0.7, 0.76)
        this.play('wail', 0.6, 0.65)
        this.play('shock', 0.5, 0.92, 0, 0, 1.25)
        break
      case 'alarm':
        this.play('glass', 0.4, 0.7)
        this.play('clank', 0.61, 0.92)
        break
      case 'ping':
        this.play('noise', 0.31, 0.86, 0, 0, 0.32)
        this.play('click', 0.48, 0.79, 0, 0.15)
        break
      case 'ok':
        this.play('gear', 0.28)
        this.play('lock', 0.34, 0.83, 0, 0.13)
        break
      case 'phone':
        this.play('hide', 0.65, 1.35)
        this.play('noise', 0.21, 0.87)
        break
      case 'tape':
        this.play('tape')
        this.play('noise', 0.22, 0.68)
        break
      case 'valve':
        this.play('creak', 0.6, 0.7)
        this.play('water', 0.48, 0.75)
        break
      case 'melody':
        ;[...(data.notes || '')].forEach((n, i) => this.note(n, i * 0.55))
        break
      case 'unlock':
        this.play('door', 0.53, 0.72)
        this.play('motor', 0.34, 0.78, 0, 0.16, 1.2)
        break
      case 'click':
        this.play('click', 0.39, 1.04)
        break
      default:
        if (name) this.play(name)
    }
  }
  actionSound(map, p, t, due, s, travel) {
    const chase = !!p.chased
    const duck =
      this.speech ||
      (s.field.reply && t - s.field.reply.at < 3.5) ||
      s.ringback?.end > t ||
      this.clueUntil > this.ctx.currentTime
        ? 0.35
        : chase
          ? 0.71
          : 1
    if (duck !== this.duck) {
      this.duck = duck
      this.bed.gain.setTargetAtTime(duck, this.ctx.currentTime, duck < 1 ? 0.09 : 0.55)
    }
    if (this.listenerId !== p.id) {
      this.listenerId = p.id
      this.jumps = p.jumps || 0
      this.landings = p.landings || 0
      this.pant?.stop()
      this.pant = null
    }
    if (this.jumps !== (p.jumps || 0)) {
      this.jumps = p.jumps || 0
      this.stopShoes()
      this.play(
        (map.shaft || map.l?.aerie) ? 'woodFoot' : map.episode === 10 && p.baseY > 0 ? 'clank' : 'step',
        0.43,
        1.42,
        0,
        0,
        0.086,
        true,
        true,
      )
    }
    if (this.landings !== (p.landings || 0)) {
      this.landings = p.landings || 0
      this.play(
        (map.shaft || map.l?.aerie) ? 'woodFoot' : map.episode === 10 && p.baseY > 0 ? 'clank' : map.idx === 2 ? 'water' : 'step',
        0.76,
        0.71,
        0,
        0,
        0.154,
        true,
        true,
      )
    }
    // Only the stamina lockout after an empty bar warrants audible recovery.
    if (!p.tired || p.stamina <= 0 || p.chased || p.lift > 0 || p.gait === 3) {
      this.pant?.stop()
      this.pant = null
    } else if (!this.pant) {
      this.pant = this.play('breath', 0.52, 0.94, 0, 0, 2.12, true, true)
    }
  }
  frame(map, p, state, t, travel) {
    if (!this.ctx) return
    const due = (key, interval) => {
      if ((this.next[key] || 0) > t) return false
      this.next[key] = t + interval
      return true
    }
    const pan = (q) =>
      ((q.x - p.x) * Math.cos(p.yaw) - (q.z - p.z) * Math.sin(p.yaw)) / Math.max(0.1, len(p, q))
    const distance = (q) => map.space?.acoustics(p, q) ?? len(p, q)
    const playAt = (key, q, gain, rate = 1, offset = 0) =>
      this.play(key, (gain * (clear(map, p, q) ? 1 : 0.44)) / (1 + distance(q) * 0.2), rate, pan(q), offset)
    const e =
      [state.enemy, ...(state.echoes || [])]
        .filter((q) => q.active)
        .sort((a, b) => distance(a) - distance(b))[0] || state.enemy
    this.field?.frame(map, p, state, t, e, pan, due, playAt)
    if (map.shaft && !state.paused && !p.down && !p.out) {
      const c = state.s.cable
      if (c && this.tapped !== c.at) {
        this.tapped = c.at
        const radio = map.items.find((o) => o.n === 6)
        for (let i = 1; i <= c.count; i++) {
          const wait = c.at + i * 0.56 - t
          if (wait >= -0.08) playAt('wood', radio, 1.52, 0.73, Math.max(0, wait))
        }
      }
      if (due('undertow54', 3.8)) {
        const orb = map.items.find((o) => o.n === 7)
        if (!state.s.done.includes(7) && distance(orb) < 15) playAt('water', orb, 1.08, 0.72)
        if (p.gait > 1) this.play('creak', 0.16, 0.72, -0.34)
      }
    }
    if (map.episode === 12 && !state.paused && !p.down && !p.out) {
      const key = state.s.replyKey
      if (key && this.tapped !== key.at) {
        this.tapped = key.at
        const post = map.items.find((o) => o.n === 10 + ((state.s.nonce >>> 4) & 1))
        for (let i = 1; i <= key.count; i++) {
          const wait = key.at + i * 0.49 - t
          if (wait >= -0.08) playAt('wood', post, 1.36, 0.83, Math.max(0, wait))
        }
      }
      if (due('street', 6.4)) {
        const radio = map.items.find((o) => o.n === 1)
        if (!state.s.done.length && len(p, radio) < 30) playAt('tape', radio, 0.94, 0.75)
        if (!state.s.open) this.play('water', 0.054, 0.72, Math.cos(t * 0.12), 0, 0.43)
      }
    }
    if (state.paused || p.down || p.out) return this.stopMovement()
    if (state.s.freight) {
      const f = state.s.freight
      const q = railPoint(f.distance)
      if (distance(q) < 22) {
        if (f.moving && due('trolley', runaway(f.stop) ? 1.6 : 3.4))
          playAt('metal', q, 0.26, runaway(f.stop) ? 1.28 : 0.74)
        if (crossingAt(f)?.leg === 1 && due('coolant', 1.8)) playAt('hiss', q, 0.54, 0.8)
        const beat = freightBeat(state.s, t)
        if (beat && this.lastPipe !== beat.id) {
          this.lastPipe = beat.id
          const pipe = map.items.find((o) => o.station === 2 && o.button === beat.button)
          playAt('clank', pipe, 1.36, 0.72 + beat.button * 0.21)
        }
      }
    }
    if (map.features?.doors && due('roomTone', 0.75)) {
      const gate = map.features.doors.find(
        (d) =>
          d.room &&
          d.sector <= state.s.stage &&
          d.room.index % 2 === 0 &&
          !state.s.doors?.includes(d.number) &&
          len(p, d) < 6.2,
      )
      if (gate && due('behindDoor', 11 + gate.room.index)) {
        const key = ['tape', 'motor', 'water', 'metal', 'wood', 'tape', 'motor', 'wood', 'tape', 'metal'][
          map.idx
        ]
        playAt(key, gate, 0.24, 0.65 + 0.041 * gate.room.index)
      }
    }
    this.actionSound(map, p, t, due, state.s, travel)
    const route = state.s.escape
    if (route && map.episode === 2 && route.step < 3 && due('ripple', 2.6)) {
      const source = map.items.find((o) => o.n === [2, 3, 1][route.step])
      if (source) playAt('water', source, 0.74, 0.85)
    }
    if (route && map.episode === 6 && route.step === 1 && t % 9 >= 5 && due('pipePressure', 2))
      this.play('hiss', 0.28, 0.8, 0, 0, 1.9)

    const reply = state.s.field.reply
    if (map.idx === 7 && reply) {
      const beat = knockAt(reply, t)
      const door = map.items[reply.id]
      if (beat && beat.age < 0.26 && len(p, door) < 14 && this.lastKnock !== reply.at + '-' + beat.i) {
        this.lastKnock = reply.at + '-' + beat.i
        if (!beat.side) {
          playAt('wood', door, 0.89, 0.67)
          playAt('metal', door, 0.21, 1.52, 0.04)
        } else {
          const level = 0.5 / (1 + len(p, door) * 0.23)
          this.play('wood', level, 1.18, beat.side * 0.91)
          this.play('wood', level * 0.39, 0.9, beat.side * 0.46, 0.113)
        }
      }
    }
    for (const q of state.players) {
      const noise = q.knock
      if (!noise || t - noise.at > 0.65 || t < noise.at - 0.15 || !due('knock-' + q.id, 1)) continue
      playAt('metal', noise, 0.93, 1.1)
      playAt('clank', noise, 0.75, 0.94, 0.185)
    }
    if (state.s.rattle?.end > t && due('rattle', 0.44))
      playAt(
        map.shaft ? 'wood' : state.s.rattle.tv ? 'cry1' : 'bell',
        state.s.rattle,
        0.7,
        state.s.rattle.tv ? 0.93 : 1.75,
      )
    const swimming = map.l?.deep && (p.baseY <= 0 || p.descent > 0)
    if (swimming || travel === 0 || !p.gait || p.lift || p.hidden != null) this.stopShoes()
    if (!swimming && this.footing.sample(p, t, travel)) {
      const vol = [0, 0.12, 0.33, 0.56][p.gait]
      this.stopShoes()
      this.shoe = this.play(
        map.l?.sewer ? (isWet(p)?'waterFoot':'grit') : map.l?.springs ? springFoot(p) : map.l?.garden ? 'woodFoot' : map.l?.karst ? 'grit' : map.l?.deep ? 'waterFoot' : map.l.island ? (p.baseY < 0.25 ? 'waterFoot' : 'grit') : map.l.coast ? (p.z < shore(p.x)+2 ? 'waterFoot' : 'grit') : (map.l.summit || map.l.desert) && !map.shaft && !(map.l.summit && onBridge(p)) ? 'grit' : (map.shaft || map.l.summit || map.l.aerie)
          ? 'woodFoot'
          : map.episode === 10 && p.baseY > 0
            ? 'clank'
            : map.idx === 2
              ? 'waterFoot'
              : [5, 8].includes(map.idx)
                ? 'woodFoot'
                : map.idx === 4
                  ? 'tile'
                  : 'boots',
        vol,
        0.88 + Math.random() * 0.19,
        0,
        0,
        0.15,
        true,
        true,
      )
    }
    for (const q of state.players)
      if (q.id !== p.id && !(map.l?.deep && (q.baseY <= 0 || q.descent > 0)) && this.footing.sample(q, t))
        playAt(
          (map.shaft || map.l?.aerie) ? 'woodFoot' : map.episode === 10 && q.baseY > 0 ? 'clank' : map.l?.sewer ? (isWet(q)?'waterFoot':'grit') : map.l?.springs ? springFoot(q) : map.l?.garden ? 'woodFoot' : map.l?.karst ? 'grit' : map.l?.deep ? 'waterFoot' : map.l.island ? (q.baseY < 0.25 ? 'waterFoot' : 'grit') : map.l.coast ? (q.z < shore(q.x)+2 ? 'waterFoot' : 'grit') : map.idx === 2 ? 'waterFoot' : 'boots',
          q,
          [0, 0.075, 0.24, 0.39][q.gait],
          0.87,
        )
    if ([0, 9].includes(map.episode) && due('phone', 6.8)) {
      const dst = map.items
        .filter((o) => o.n && !state.s.done.includes(o.n))
        .sort((a, b) => len(p, a) - len(p, b))[0]
      if (dst) {
        playAt('bell', dst, 0.63, 1.32)
        playAt('bell', dst, 0.62, 1.28, 0.37)
      }
    }
    if (map.idx === 0 && state.s.stage === 0) {
      for (const phone of map.zones[0].sites) {
        if (state.s.field.used.includes(phone.site) || len(p, phone) > 19) continue
        if (!due('extension' + phone.site, 5.7 + phone.site * 0.9)) continue
        if (this.ctx.currentTime > this.clueUntil)
          playAt(['water', 'motor', 'tape'][phone.site], phone, 0.58, [1.14, 0.81, 1.01][phone.site])
      }
    }
    const call = state.s.ringback
    if (call?.end > t && due('callback', 1.6)) {
      for (const delay of [0, 0.31]) {
        playAt('bell', call, 0.95, 1.09, delay)
        this.play('switch', 0.12, 1, pan(call), delay)
      }
    }
    const shadow = echoFoot(state.s.after, t)
    if (shadow && this.lastFoot !== state.s.after.at) {
      this.lastFoot = state.s.after.at
      if (len(shadow, p) < 19) {
        playAt('tape', shadow, 0.23, 0.53)
        playAt('voice', shadow, 0.19, 0.52, 0.31)
      }
    }
    let pressure = 0
    const actors = [state.enemy, ...(state.echoes || [])]
    this.roars.forEach((_, i) => {
      if (!actors[i]?.active) stopRoar(this, i)
    })
    for (const [i, actor] of actors.entries()) {
      const dist = distance(actor)
      if (!actor.active) continue
      if (actor.cryAt != null && actor.cryAt !== this.cries[i])
        hearCry(this, map, p, actor, i, t, pan(actor), dist, clear(map, p, actor))
      const contact = actor.mode === 'hunt'
      if (contact || this.roars[i])
        pursue(this, i, actor, t, dist, pan(actor), dist < 27 && clear(map, p, actor))
      if (actor.foot !== this.feet[i]) {
        this.feet[i] = actor.foot
        if (actor.foot > 0 && dist < 30 && actor.mode !== 'still')
          impact(
            this,
            map.idx,
            actor.foot,
            contact,
            dist,
            pan(actor),
            clear(map, p, actor),
            map.episode === 10 && actor.baseY > 0,
          )
      }
      if (dist > 21) continue
      const tag = actor.intent
      const vol = i === 0 || actor === e ? 1 : 0.65
      const cue = signals[tag]
      if (cue && t - actor.since < 0.39 && this.cues[i] !== actor.since) {
        this.cues[i] = actor.since
        const [key, speed, caption] = cue
        const gain = (vol * (clear(map, p, actor) ? 1 : 0.38)) / (1 + 0.21 * dist)
        this.play(key, 0.74 * gain, speed, pan(actor), 0, 0.83)

        if (caption && dist < 13 && due('caption', 3.65) && !this.speech) this.subtitle?.(caption)
      }
      if (
        map.idx === 1 &&
        actor.glareAt != null &&
        this.glare[i] !== actor.glareAt &&
        t - actor.glareAt < 0.4
      ) {
        this.glare[i] = actor.glareAt
        if (actor.fear) this.play('snort', 0.62 / (1 + 0.12 * dist), actor.fear === 1 ? 1 : 1.26, pan(actor))
      }
      if (map.idx === 7 && due('wings' + i, contact ? 0.18 : 0.38)) {
        const gain = (0.28 * vol * (clear(map, p, actor) ? 1 : 0.25)) / (1 + 0.18 * dist)
        this.play('wing', gain, contact ? 1.2 : 0.92, pan(actor), 0, 0.28)
      }
      if (contact) pressure = Math.max(pressure, Math.max(0, 1 - dist / 16) * (clear(map, p, actor) ? 1 : 0.51))
    }
    if (pressure > 0.04 && due('beat', 0.86 - 0.49 * pressure)) {
      this.play('beat', 0.15 + 0.42 * pressure, 0.95 + 0.31 * pressure, 0, 0, 0.49, true, true)
      if (map.idx !== 7 && pressure > 0.57 && due('breathe', 2.4)) playAt('ghost', e, 0.36, 0.9)
    }
    if (!map.l?.outdoor && due('machine', 15 + Math.random() * 18) && [1, 6].includes(map.idx))
      this.play('motor', 0.13, 0.7)
    if (![2, 9].includes(map.idx) && due('strange', 27 + Math.random() * 37) && t > 9) {
      const key = ['creak', 'wail', 'metal', 'voice', 'slam'][Math.floor(Math.random() * 5)]
      this.play(key, 0.09, 0.56 + Math.random() * 0.45, Math.random() * 2 - 1)
    }
  }
}
