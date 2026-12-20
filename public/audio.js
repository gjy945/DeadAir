import { echoFoot } from './night.js'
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
  walk: 'walking',
  gear: 'weapon_change',
}
for (const [key, n] of [
  ['log', 10],
  ['call', 6],
])
  for (let i = 1; i <= n; i++) samples[key + i] = key + i
// 脚跟触地由服务器行走距离驱动。逼近的每个方向独立混音，心跳只取最大威胁。
const steps = { 1: ['step', 0.71, 82], 4: ['hide', 0.62, 63], 6: ['noise', 0.53, 69], 7: ['tape', 1.31, 135] }
const signals = {
  howl: ['wail', 0.73, 191, 78, '猎犬在嚎叫，避开视线。'],
  flinch: ['gear', 0.64, 165, 86, '它在退缩，现在绕开。'],
  reach: ['gear', 0.68, 103, 55, '手臂伸过来了！'],
  miss: ['slam', 0.59, 82, 36],
  chase: ['voice', 0.47, 89, 163, '笑魇开始追了！'],
  drawn: ['noise', 0.54, 321, 177, '白眼朝着灯光移动。'],
  flock: ['tape', 1.56, 174, 208, '振翅声变近了，关灯。'],
  swarm: ['noise', 1.24, 223, 149, '离开蛾群！'],
}
export class Sound {
  constructor(options) {
    this.options = options
    this.buffers = {}
    this.index = -1
    this.next = {}
    this.cues = []
    this.feet = []
    this.lastFoot = null
  }
  start() {
    if (this.ctx) {
      this.ctx.resume()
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
    this.music = document.createElement('audio')
    this.music.loop = true
    this.music.preload = 'auto'
    this.musicGain = a.createGain()
    a.createMediaElementSource(this.music).connect(this.musicGain).connect(this.out)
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
    this.musicGain.gain.setTargetAtTime((0.33 * this.options.music) / 100, this.ctx.currentTime, 0.1)
  }
  score(idx) {
    if (!this.ctx) return
    this.speech?.stop()
    this.speech = null
    this.field.reset()
    this.volume()
    this.index = idx
    this.next = {}
    this.cues = []
    this.feet = []
    this.lastFoot = null
    const name = [1, 3, 6, 9].includes(idx) ? 'the-hive' : 'long-note-two'
    if (!this.music.src.includes(name)) this.music.src = '/audio/' + name + '.mp3'
    this.music.play().catch(() => {})
    this.reverb.gain.value = [2, 3, 8].includes(idx) ? 0.39 : 0.18
    this.hum.gain.setTargetAtTime(idx < 0 ? 0.004 : idx === 1 ? 0.019 : 0.01, this.ctx.currentTime, 0.35)
  }
  play(key, gain = 0.6, speed = 1, pan = 0, delay = 0, span = 0) {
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
    panner.connect(this.echo)
    const at = a.currentTime + delay
    if (span && b.duration / speed > span) {
      amp.gain.setTargetAtTime(0, at + span * 0.72, 0.033)
      src.start(at, Math.random() * Math.max(0, b.duration - span * speed), span * speed)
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
        for (let k = 0; k < data.count; k++) this.play('wood', 0.65, 0.65, 0, 0.53 + k * 0.4)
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
        this.tone(827, 0.31, 0.1)
        this.tone(632, 0.25, 0.06, 0.18)
        break
      case 'ok':
        this.play('gear', 0.28)
        this.tone(421, 0.38, 0.1)
        this.tone(537, 0.35, 0.09, 0.18)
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
        this.play('gong', 0.32, 0.8)
        break
      case 'click':
        this.play('click', 0.39, 1.04)
        break
      default:
        if (name) this.play(name)
    }
  }
  frame(map, p, state, t) {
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
    if (state.paused || p.down || p.out) return
    if (p.gait && p.hidden == null && due('step', [0, 0.58, 0.41, 0.288][p.gait])) {
      const vol = [0, 0.095, 0.21, 0.3][p.gait],
        rate = 0.92 + Math.random() * 0.17
      this.play(map.idx === 2 ? 'water' : [5, 8].includes(map.idx) ? 'wood' : 'step', vol, rate, 0, 0, 0.33)
      if (map.idx !== 2) this.play('walk', vol * 0.5, rate, 0, 0, 0.26)
      this.tone(71, 0.09, vol * 0.31, 0, 36)
    }
    if (![0, 2].includes(map.idx) && due('peer', 0.44))
      for (const q of state.players)
        if (q.id !== p.id && q.gait && !q.down && !q.out) playAt('step', q, 0.27, 0.87)
    if ([0, 9].includes(map.idx) && due('phone', 6.8)) {
      const dst = map.items
        .filter((o) => o.n && !state.s.done.includes(o.n))
        .sort((a, b) => len(p, a) - len(p, b))[0]
      if (dst) {
        playAt('bell', dst, 0.63, 1.32)
        playAt('bell', dst, 0.62, 1.28, 0.37)
      }
    }
    const shadow = echoFoot(state.s.after, t)
    if (shadow && this.lastFoot !== state.s.after.at + '-' + shadow.i) {
      this.lastFoot = state.s.after.at + '-' + shadow.i
      if (len(shadow, p) < 19) {
        const key = map.idx === 2 ? 'water' : [5, 7, 8].includes(map.idx) ? 'wood' : 'step'
        playAt(key, shadow, 0.31, 0.69 + 0.07 * (shadow.i % 2))
        if (shadow.i === state.s.after.path.length - 1) playAt('voice', shadow, 0.19, 0.52, 0.29)
      }
    }
    let pressure = 0
    for (const [i, actor] of [state.enemy, ...(state.echoes || [])].entries()) {
      const dist = len(actor, p)
      if (!actor.active || dist > 21) continue
      const tag = actor.intent,
        contact = actor.mode === 'hunt'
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
      if (steps[map.idx] && map.idx !== 7 && actor.foot != null && this.feet[i] !== actor.foot) {
        this.feet[i] = actor.foot
        if (actor.foot > 0 && actor.mode !== 'still' && actor.mode !== 'recoil') {
          const [key, speed, low] = steps[map.idx]
          const weight =
            ((vol * (contact ? 0.64 : 0.32)) / (1 + 0.17 * dist)) * (clear(map, p, actor) ? 1 : 0.36)
          if (map.idx === 4) this.play('step', weight * 0.63, 0.82, pan(actor), 0.086, 0.19)
          if (map.idx === 1) this.play('step', weight * 0.51, 1.06, pan(actor), 0.12, 0.16)
          this.play(key, weight, speed + (actor.foot % 2) * 0.076, pan(actor), 0, 0.37)
          this.tone(low, 0.15, 0.21 * weight, 0, 36, 'sine', pan(actor))
        }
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
