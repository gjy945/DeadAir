import { trackName, score } from './score.js'
import { Footing, impact } from './footing.js'
import { hearCry, throat, growl, pursue, stopRoar } from './cries.js'
import { echoFoot, knockAt } from './night.js'
import { FieldSound } from './soundscape.js'
import { len, clear } from './levels.js'

// 同一个混音总线让键盘、游戏内物件和录音回放都遵从音量设置。
const samples = {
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
  submerge: ['water', 0.46, 148, 37, '水面凹下去了，离开刚才的水花！'],
  breach: ['water', 1.28, 54, 194],
  surface: ['water', 0.72, 82, 32],
  flinch: ['gear', 0.64, 165, 86, '它在退缩，现在绕开。'],
  reach: ['gear', 0.68, 103, 55, '手臂伸过来了！'],
  miss: ['slam', 0.59, 82, 36],
  chase: ['voice', 0.47, 89, 163, '笑魇开始追了！'],
  drawn: ['noise', 0.54, 321, 177, '笑魇朝着灯光移动。'],
  flock: ['tape', 1.56, 174, 208, '振翅声变近了，关灯。'],
  swarm: ['noise', 1.24, 223, 149, '离开蛾群！'],
}
export class Sound {
  footing = new Footing()
  roars = []
  stopShoes() {
    this.shoe?.stop?.()
    this.shoe = null
  }
  stopMovement() {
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
    this.echo = a.createConvolver()
    const ir = a.createBuffer(2, Math.round(a.sampleRate * 1.75), a.sampleRate)
    for (let j = 0; j < 2; j++) {
      const data = ir.getChannelData(j)
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() - 0.5) * (1 - i / data.length) ** 4
    }
    this.echo.buffer = ir
    this.reverb = a.createGain()
    this.echo.connect(this.reverb)
    this.reverb.connect(this.out)
    this.reverb.gain.value = 0.17
    // 独立合成追兵触地的低频冲击，避免隔墙的脚步与自己的跑鞋共用一段录音。
    const stomp = a.createBuffer(1, Math.ceil(a.sampleRate * 0.29), a.sampleRate)
    const body = stomp.getChannelData(0)
    let phase = 0,
      low = 0
    for (let i = 0; i < body.length; i++) {
      const t = i / a.sampleRate
      phase += (2 * Math.PI * (49 + 91 * Math.exp(-t * 41))) / a.sampleRate
      low = 0.91 * low + 0.09 * (2 * Math.random() - 1)
      body[i] = (1 - Math.exp(-t * 760)) * (0.57 * Math.sin(phase) + 0.82 * low) * Math.exp(-19 * t)
    }
    this.buffers.stomp = stomp
    this.wind = a.createBuffer(1, a.sampleRate * 1.5, a.sampleRate)
    const wind = this.wind.getChannelData(0)
    for (let i = 0; i < wind.length; i++) wind[i] = Math.random() * 2 - 1
    this.music = document.createElement('audio')
    this.music.loop = true
    this.music.preload = 'auto'
    this.musicGain = a.createGain()
    this.bed = a.createGain()
    a.createMediaElementSource(this.music).connect(this.bed).connect(this.musicGain).connect(this.out)
    this.hum = a.createGain()
    this.hum.gain.value = 0.009
    this.hum.connect(this.out)
    for (const f of [49.8, 50.12, 100, 149.8]) {
      const osc = a.createOscillator()
      osc.frequency.value = f
      osc.type = f === 100 ? 'triangle' : 'sine'
      osc.connect(this.hum)
      osc.start()
    }
    this.field = new FieldSound(this)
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
    )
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
    this.speech?.stop()
    this.speech = null
    this.field.reset()
    this.volume()
    this.jumps = this.landings = 0
    this.air = 0
    this.fright = false
    this.clueUntil = 0
    this.scoreAt = 0
    this.index = idx
    if (idx >= 0 && !this.buffers['cry' + idx]) {
      const pcm = throat(idx, this.ctx.sampleRate)
      const b = this.ctx.createBuffer(1, pcm.length, this.ctx.sampleRate)
      b.copyToChannel(pcm, 0)
      this.buffers['cry' + idx] = b
      const bed = growl(idx, this.ctx.sampleRate)
      if (bed) {
        const loop = this.ctx.createBuffer(1, bed.length, this.ctx.sampleRate)
        loop.copyToChannel(bed, 0)
        this.buffers['growl' + idx] = loop
      }
    }
    this.next = {}
    this.cries = []
    this.cues = []
    this.feet = []
    this.lastFoot = null
    this.duck = 1
    this.bed.gain.setTargetAtTime(1, this.ctx.currentTime, 0.13)
    this.track(idx)
    this.reverb.gain.value = [2, 3, 8].includes(idx) ? 0.39 : 0.18
    this.hum.gain.setTargetAtTime(idx < 0 ? 0.004 : idx === 1 ? 0.019 : 0.01, this.ctx.currentTime, 0.35)
  }
  track(idx) {
    if (!this.ctx) return
    const file = '/audio/' + trackName(idx) + '.mp3'
    if (!this.music.src.endsWith(file)) this.music.src = file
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
  speak(key) {
    if (!this.ctx) return
    this.speech?.stop()
    this.speech = this.play(key, 0.91, 0.993, 0, 0.27)
    const spoken = this.speech
    if (spoken)
      spoken.onended = () => {
        if (this.speech === spoken) this.speech = null
      }
    if (!this.speech)
      this.loaded.then(() => {
        if (this.buffers[key]) this.speak(key)
      })
  }
  tone(f, d = 0.15, g = 0.09, delay = 0, end = f, wave = 'sine', pan = 0) {
    if (!this.ctx) return
    const a = this.ctx,
      osc = a.createOscillator(),
      amp = a.createGain(),
      t = a.currentTime + delay
    osc.frequency.value = f
    osc.type = wave
    osc.frequency.exponentialRampToValueAtTime(end, t + d)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(g, t + 0.012)
    amp.gain.exponentialRampToValueAtTime(0.00001, t + d)
    osc.connect(amp)
    if (Math.abs(pan) > 0.001) {
      const pos = a.createStereoPanner()
      pos.pan.value = Math.max(-1, Math.min(1, pan))
      amp.connect(pos)
      pos.connect(this.out)
      pos.connect(this.echo)
    } else {
      amp.connect(this.out)
      amp.connect(this.echo)
    }
    osc.start(t)
    osc.stop(t + d + 0.03)
  }
  note(n, at = 0) {
    if (this.ctx) this.clueUntil = this.ctx.currentTime + at + 0.95
    this.tone([330, 440, 660][n - 1], 0.74, 0.23, at)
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
        this.tone(57, 1.68, 0.078, 0.14, 96, 'triangle')
        break
      case 'impact':
        this.play('slam', 0.85, 0.59)
        this.play('glass', 0.43, 0.83, 0.28, 0.031)
        this.tone(118, 0.74, 0.29, 0.01, 33)
        break
      case 'splice':
        this.play('tape', 0.41, 1.68)
        this.play('noise', 0.37, 0.36, 0.6, 0.05, 0.72)
        this.tone(2510, 0.31, 0.047, 0.08, 124, 'triangle')
        break
      case 'curtain':
        for (let i = 0; i < 10; i++)
          this.play('hide', 0.139, 0.74 + Math.random() * 0.74, Math.random() * 2 - 1, Math.random() * 0.74)
        this.play('gong', 0.28, 0.58, 0.14, 0.43)
        break
      case 'pulse':
        this.play('click', 0.8, 0.79)
        this.tone(91, 0.25, 0.14, 0.01, 30)
        this.tone(1550, 1.4, 0.034, 0.075, 6150, 'triangle')
        break
      case 'scare':
        this.play('slam', 0.7, 0.76)
        this.play('wail', 0.6, 0.65)
        this.tone(130, 0.9, 0.32, 0, 28, 'sawtooth')
        break
      case 'alarm':
        this.play('glass', 0.4, 0.7)
        this.tone(141, 1.1, 0.1, 0, 89, 'sawtooth')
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
  gasp(gain, delay, duration, hz) {
    const a = this.ctx,
      src = a.createBufferSource(),
      f = a.createBiquadFilter(),
      amp = a.createGain(),
      at = a.currentTime + delay
    src.buffer = this.wind
    f.type = 'bandpass'
    f.Q.value = 1.12
    f.frequency.setValueAtTime(hz, at)
    f.frequency.exponentialRampToValueAtTime(hz * 0.49, at + duration)
    amp.gain.setValueAtTime(0, at)
    amp.gain.linearRampToValueAtTime(gain, at + duration * 0.26)
    amp.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    src.connect(f).connect(amp).connect(this.out)
    src.start(at, Math.random() * 0.24, duration)
  }
  // 追击用连续变速的低弦与摩擦噪声。淡入时避开第一声嘶吼。
  surge(idx) {
    const ctx = this.ctx,
      t = ctx.currentTime
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      amp = ctx.createGain()
    const root = 440 * 2 ** ((score[idx][2] - 69) / 12)
    src.buffer = this.wind
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(root * 1.3, t)
    filter.frequency.exponentialRampToValueAtTime(root * 3.7, t + 0.42)
    filter.Q.value = 2.2
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(0.56, t + 0.24)
    amp.gain.linearRampToValueAtTime(0, t + 0.51)
    src.connect(filter).connect(amp).connect(this.musicGain)
    src.start(t, Math.random() * 0.56, 0.52)
    const bow = ctx.createOscillator()
    bow.type = 'sawtooth'
    bow.frequency.value = root * 0.5
    bow.connect(filter)
    bow.start(t)
    bow.stop(t + 0.52)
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
    if (chase && !this.fright) this.scoreAt = t + 0.32
    this.fright = chase
    if (chase && t >= this.scoreAt) {
      this.surge(map.idx)
      this.scoreAt = t + Math.max(0.31, 28 / score[map.idx][3])
    }
    if (this.jumps !== (p.jumps || 0)) {
      this.jumps = p.jumps || 0
      this.stopShoes()
      this.play('step', 0.43, 1.42, 0, 0, 0.086, true, true)
      this.gasp(0.18, 0, 0.34, 1210)
    }
    if (this.landings !== (p.landings || 0)) {
      this.landings = p.landings || 0
      this.play(map.idx === 2 ? 'water' : 'step', 0.76, 0.71, 0, 0, 0.154, true, true)
      this.tone(92, 0.19, 0.17, 0, 37)
    }
    const dt = Math.min(0.14, Math.max(0, t - (this.previous ?? t)))
    this.previous = t
    this.air = Math.min(1, Math.max(0, this.air + dt * (p.gait === 3 && travel !== 0 ? 0.28 : -0.14)))
    if (this.air > 0.21 && due('pant', 1.78 - this.air * 0.87)) {
      this.gasp(0.145 * this.air, 0, 0.45, 1340)
      this.gasp(0.23 * this.air, 0.4, 0.62, 809)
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
    const playAt = (key, q, gain, rate = 1, offset = 0) =>
      this.play(key, (gain * (clear(map, p, q) ? 1 : 0.44)) / (1 + len(p, q) * 0.2), rate, pan(q), offset)
    const e =
      [state.enemy, ...(state.echoes || [])].filter((q) => q.active).sort((a, b) => len(p, a) - len(p, b))[0] ||
      state.enemy
    this.field.frame(map, p, state, t, e, pan, due, playAt)
    if (state.paused || p.down || p.out) return this.stopMovement()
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
    if (state.s.rattle?.end > t && due('rattle', 0.44)) playAt('bell', state.s.rattle, 0.7, 1.75)
    if (travel === 0 || !p.gait || p.lift || p.hidden != null) this.stopShoes()
    if (this.footing.sample(p, t, travel)) {
      const vol = [0, 0.12, 0.33, 0.56][p.gait]
      this.stopShoes()
      this.shoe = this.play(
        map.idx === 2 ? 'water' : [5, 8].includes(map.idx) ? 'wood' : 'step',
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
      if (q.id !== p.id && this.footing.sample(q, t))
        playAt(map.idx === 2 ? 'water' : 'step', q, [0, 0.075, 0.24, 0.39][q.gait], 0.87)
    if ([0, 9].includes(map.idx) && due('phone', 6.8)) {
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
        this.tone(396, 0.245, 0.052, delay, 404, 'triangle', pan(call))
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
      const dist = len(actor, p)
      if (!actor.active) continue
      if (actor.cryAt != null && actor.cryAt !== this.cries[i])
        hearCry(this, map, p, actor, i, t, pan(actor), dist, clear(map, p, actor))
      const contact = actor.mode === 'hunt'
      if (contact || this.roars[i])
        pursue(this, i, actor, t, dist, pan(actor), dist < 27 && clear(map, p, actor))
      if (actor.foot !== this.feet[i]) {
        this.feet[i] = actor.foot
        if (actor.foot > 0 && dist < 30 && actor.mode !== 'still')
          impact(this, map.idx, actor.foot, contact, dist, pan(actor), clear(map, p, actor))
      }
      if (dist > 21) continue
      const tag = actor.intent
      const vol = i === 0 || actor === e ? 1 : 0.65
      const cue = signals[tag]
      if (cue && t - actor.since < 0.39 && this.cues[i] !== actor.since) {
        this.cues[i] = actor.since
        const [key, speed, hz, end, caption] = cue
        const gain = (vol * (clear(map, p, actor) ? 1 : 0.38)) / (1 + 0.21 * dist)
        this.play(key, 0.74 * gain, speed, pan(actor), 0, 0.83)
        this.tone(hz, 0.48, 0.13 * gain, 0, end, 'triangle', pan(actor))
        if (caption && dist < 13 && due('caption', 3.65) && !this.speech) this.subtitle?.(caption)
      }
      if (map.idx === 7 && due('wings' + i, contact ? 0.18 : 0.38)) {
        const gain = (0.28 * vol * (clear(map, p, actor) ? 1 : 0.25)) / (1 + 0.18 * dist)
        this.play('tape', gain, 1.52, pan(actor), 0, 0.22)
        this.tone(158, 0.18, gain * 0.18, 0.04, 135, 'triangle', pan(actor))
      }
      if (contact) pressure = Math.max(pressure, Math.max(0, 1 - dist / 16) * (clear(map, p, actor) ? 1 : 0.51))
    }
    if (pressure > 0.04 && due('beat', 0.86 - 0.49 * pressure)) {
      this.tone(79, 0.14, 0.036 + 0.22 * pressure, 0, 42)
      this.tone(63, 0.17, 0.025 + 0.15 * pressure, 0.193 - 0.068 * pressure, 38)
      if (map.idx !== 7 && pressure > 0.57 && due('breathe', 2.4)) playAt('voice', e, 0.39, 0.65)
    }
    if (due('machine', 15 + Math.random() * 18) && [1, 6].includes(map.idx)) this.play('motor', 0.13, 0.7)
    if (![2, 9].includes(map.idx) && due('strange', 27 + Math.random() * 37) && t > 9) {
      const key = ['creak', 'wail', 'metal', 'voice', 'slam'][Math.floor(Math.random() * 5)]
      this.play(key, 0.09, 0.56 + Math.random() * 0.45, Math.random() * 2 - 1)
    }
  }
}
