import { incidentAt, wave } from './night.js'
import { applause } from './theatre.js'
import { len, clear } from './levels.js'
import { phaseAt, carAt } from './features.js'

// 一处声场只占一个循环噪声源和一组滤波器。移动时连续变换声像与截止频率。
function emitter(bus, noise, type, frequency, quality) {
  const a = bus.ctx,
    src = a.createBufferSource(),
    filter = a.createBiquadFilter()
  const gain = a.createGain(),
    pan = a.createStereoPanner()
  src.buffer = noise
  src.loop = true
  gain.gain.value = 0
  filter.type = type
  filter.frequency.value = frequency
  filter.Q.value = quality
  src.connect(filter).connect(gain).connect(pan)
  pan.connect(bus.out)
  pan.connect(bus.echo)
  src.start(0, Math.random() * noise.duration)
  return { gain, pan, filter }
}
function apply(voice, t, amount, pan = 0, rate = 0, time = 0.16) {
  voice.gain.gain.setTargetAtTime(amount, t, time)
  voice.pan.pan.setTargetAtTime(Math.min(1, Math.max(-1, pan)), t, time)
  if (rate) voice.filter.frequency.setTargetAtTime(rate, t, time)
}
export class FieldSound {
  constructor(bus) {
    this.bus = bus
    const a = bus.ctx
    const noise = a.createBuffer(1, a.sampleRate * 4, a.sampleRate)
    const pcm = noise.getChannelData(0)
    for (let i = 0; i < pcm.length; i++) pcm[i] = 2 * Math.random() - 1
    this.air = emitter(bus, noise, 'bandpass', 135, 0.7)
    this.hiss = emitter(bus, noise, 'highpass', 3300, 1.3)
    this.surf = emitter(bus, noise, 'lowpass', 440, 0.33)
    this.engine = emitter(bus, noise, 'bandpass', 133, 8.4)
    this.reset()
  }
  reset() {
    const time = this.bus.ctx.currentTime
    for (const voice of [this.air, this.hiss, this.surf, this.engine]) apply(voice, time, 0)
    this.last = -2
    this.cueID = null
    this.rotary = null
    this.crackle = 0
    this.note = -1
    this.alarm = 0
    this.enginePitch = 0
    this.muffled = null
  }
  incident(map, p, s, t, pan) {
    const q = incidentAt(s, t)
    if (!q) {
      this.cueID = null
      return
    }
    const age = t - q.at,
      b = this.bus,
      dir = pan(q)
    const id = map.idx + '/' + q.at
    const volume = Math.max(0.08, 1 - len(q, p) / 26) * (clear(map, p, q) ? 1 : 0.32)
    if (this.cueID !== id) {
      this.cueID = id
      this.beat = -1
      if (age < 1.4) {
        const [sample, speed, frequency] = {
          reverse: ['tape', 0.36, 109],
          double: ['voice', 0.61, 88],
          undertow: ['water', 0.41, 69],
          footfalls: ['metal', 0.46, 86],
          rounds: ['gear', 0.53, 191],
          codeRed: ['motor', 0.57, 201],
          inspection: ['bell', 0.79, 163],
          visitor: ['creak', 0.43, 104],
          breaker: ['metal', 0.51, 81],
          busbar: ['noise', 0.39, 119],
          pursuit: ['motor', 0.76, 64],
          carAlarm: ['click', 0.43, 510],
          shelves: ['creak', 0.58, 127],
          carbon: ['tape', 0.48, 77],
          blowout: ['noise', 0.69, 63],
          pressure: ['metal', 0.61, 91],
          encore: ['voice', 0.38, 218],
          understudy: ['creak', 0.61, 133],
          reflection: ['bell', 0.36, 660],
          reply: ['voice', 0.78, 188],
        }[q.kind]
        b.play(sample, 0.66 * volume, speed, dir)
        if (q.kind === 'reverse' && b.buffers.voice) {
          if (!b.buffers.backwards) {
            const v = b.buffers.voice
            const reverse = b.ctx.createBuffer(v.numberOfChannels, v.length, v.sampleRate)
            for (let k = 0; k < v.numberOfChannels; k++)
              reverse.copyToChannel(v.getChannelData(k).slice().reverse(), k)
            b.buffers.backwards = reverse
          }
          b.play('backwards', 0.29 * volume, 0.81, -dir, 0.41)
        }
        b.tone(frequency, 2.46, 0.089 * volume, 0.05, frequency * 0.39, 'sine', dir)
        if (q.kind === 'inspection') b.play('bell', 0.34 * volume, 0.75, -dir, 0.81)
        if (q.kind === 'codeRed')
          for (let i = 0; i < 3; i++) b.tone(757, 0.25, 0.054 * volume, i * 0.47, 718, 'sine', dir)
      }
    }
    const water = map.idx === 2,
      step = Math.floor((q.rippleTime ?? age) / (water ? 0.72 : 0.68))
    if (step === this.beat) return
    this.beat = step
    if (water) {
      const here = { x: q.x + Math.sin(q.yaw) * step * 0.57, z: q.z + Math.cos(q.yaw) * step * 0.57 }
      b.play('water', (0.17 + 0.36 * wave(q, t)) * volume, step % 2 ? 0.64 : 0.84, pan(here), 0, 0.47)
      b.tone(93, 0.42, 0.053 * volume, 0, 37, 'sine', pan(here))
    } else if (q.kind === 'carAlarm' || q.kind === 'reflection') {
      const parking = q.kind === 'carAlarm',
        hz = parking ? 533 : 939
      if (step % 2 === 0) {
        b.tone(hz, 0.217, 0.038 * volume, 0, parking ? 651 : 644, 'sine', dir)
        b.tone(hz * 0.97, 0.21, 0.026 * volume, parking ? 0.31 : 0.46, parking ? 631 : 570, 'sine', -dir)
      }
    } else if (q.kind === 'encore' && s.stage >= 4) {
      b.play('creak', 0.18 * volume, 0.53, dir, 0, 0.54)
    } else if (q.kind === 'encore') {
      for (let i = 0; i < 7; i++)
        b.play('noise', 0.12 * volume, 0.64 + (i % 4) * 0.087, Math.sin(i * 4.2), i * 0.082, 0.068)
    } else if (q.kind === 'pressure' || q.kind === 'breaker' || q.kind === 'shelves') {
      if (step % 3 !== 2)
        b.play(
          q.kind === 'shelves' ? 'creak' : 'metal',
          0.37 * volume,
          0.46 + step * 0.037,
          Math.cos(step * 0.52) * dir,
          0,
          0.49,
        )
    } else if (q.kind === 'reply') {
      if (step % 4 === 1) b.play('voice', 0.23 * volume, 0.55 + step * 0.018, -dir, 0, 1.25)
    } else if (q.kind === 'blowout' || q.kind === 'busbar' || q.kind === 'carbon' || q.kind === 'pursuit') {
      b.play(
        q.kind === 'pursuit' ? 'motor' : q.kind === 'carbon' ? 'tape' : 'noise',
        0.118 * wave(q, t) * volume,
        0.44 + 0.08 * Math.sin(step),
        dir,
        0,
        0.695,
      )
    } else if (q.kind === 'reverse') {
      b.play(step % 3 === 0 ? 'click' : 'step', 0.43 * volume, 0.53 + step * 0.018, -dir)
    } else if (q.kind === 'understudy' || q.kind === 'rounds' || q.kind === 'visitor' || q.kind === 'double') {
      b.play(map.idx === 4 ? 'metal' : 'step', 0.48 * volume, step % 2 ? 0.76 : 0.61, dir, 0, 0.34)
    }
  }
  frame(map, p, state, t, e, pan, due, playAt) {
    const bus = this.bus,
      ctx = bus.ctx,
      now = ctx.currentTime
    if (now - this.last < 0.073) return
    const { idx } = map
    this.last = now
    const still = state.paused || p.down || p.out
    if (still) {
      if (!this.muffled) {
        this.reset()
        this.muffled = true
        bus.musicGain.gain.setTargetAtTime((0.046 * bus.options.music) / 100, now, 0.45)
      }
      return
    }
    this.muffled = false
    this.incident(map, p, state.s, t, pan)
    let air = [0.092, 0.142, 0.027, 0.15, 0.081, 0.06, 0.19, 0.046, 0.052, 0.008][idx]
    const danger = e.active && e.mode === 'hunt' && len(e, p) < 18
    const power = state.s.blackout > 0 ? 0.32 : 1
    const rush = Math.max(0, 1 - p.stamina)
    const wobble = 0.62 + 0.3 * Math.sin(t * 0.171 + idx * 2) + 0.08 * Math.cos(t * 0.43)
    const music = [0.2, 0.21, 0.085, 0.23, 0.14, 0.2, 0.19, 0.18, 0.17, 0.055][idx]
    const gram = state.s.recordPlayer
    const level =
      music *
      (danger ? 1.57 : gram ? 0.48 : 0.72 + 0.27 * Math.sin(0.033 * t + idx) + 0.18 * Math.sin(0.079 * t))
    bus.musicGain.gain.setTargetAtTime((level * bus.options.music) / 100, now, 0.82)
    bus.hum.gain.setTargetAtTime(
      (state.s.incident?.kind === 'double'
        ? t - state.s.incident.at > 2.8
          ? 0
          : 1 + (t - state.s.incident.at) * 1.68
        : 1) *
        power *
        [0.012, 0.016, 0, 0.008, 0.007, 0.006, 0.014, 0.004, 0.003, 0][idx] *
        (1 + 0.15 * Math.sin(t * 0.49)),
      now,
      0.21,
    )
    apply(
      this.air,
      now,
      air * wobble * power + 0.044 * rush,
      Math.sin(t * 0.25) * 0.22,
      [176, 260, 300, 129, 236, 124, 301, 115, 108, 86][idx],
    )
    if (rush > 0.37 && due('pant', 1.86 - rush * 0.72)) {
      bus.play('noise', 0.029 * rush, 0.45 + Math.random() * 0.07, -0.1, 0, 0.38)
      bus.tone(93, 0.4, rush * 0.035, 0.18, 69)
    }
    let spray = 0,
      dir = 0,
      hz = 2300,
      motor = 0,
      engineX = 0,
      rpm = 206
    if (idx === 2) {
      const water = 0.063 + 0.018 * Math.sin(t * 0.9) + 0.021 * Math.cos(t * 0.32)
      apply(this.surf, now, water, 0.23 * Math.cos(t * 0.23), p.low ? 300 : 614)
      if (due('drop', 8 + Math.random() * 21))
        bus.play('water', 0.029, 0.72 + Math.random() * 0.35, Math.sin(t * 11), 0.07, 0.47)
    }
    if (idx === 9) {
      const dst = map.exit,
        distance = len(dst, p)
      const swell = 0.5 + 0.28 * Math.sin(t * 0.693) + 0.16 * Math.cos(t * 1.21) + 0.06 * Math.sin(t * 0.261)
      const volume = Math.max(0, 1 - distance / 38) * (0.149 + 0.312 * swell)
      apply(this.surf, now, volume, pan(dst), 326 + 554 * swell, 0.48)
      if (p.sonar) {
        const mark = Math.floor(t / 2.83)
        if (mark !== this.lastPing) {
          this.lastPing = mark
          bus.tone(1684, 0.145, 0.019, 0.004, 1364)
          bus.tone(1163, 0.28, 0.008, 0.061, 936)
        }
      } else this.lastPing = -1
      if (distance < 22 && due('shore', 5.8)) playAt('water', dst, 0.23, 0.59 + Math.random() * 0.132)
      if (due('ear', 14 + Math.random() * 23))
        bus.play('voice', 0.083, 0.76 + Math.random() * 0.15, Math.random() > 0.5 ? 0.94 : -0.93)
    }
    if (idx === 3 && state.s.car) {
      const a = map.features.lanes[state.s.car.id],
        car = carAt(a, state.s.car, t)
      const dist = len(p, car),
        bearing = pan(car)
      const closing = car.warning ? 0 : ((p.x - car.x) * a.dx + (p.z - car.z) * a.dz) / Math.max(0.01, dist)
      const gate = clear(map, p, car) ? 1 : 0.32
      motor = ((car.warning ? 0.74 : 2.1) * gate) / (0.86 + dist * 0.14)
      engineX = bearing
      rpm = car.warning ? 78 + Math.cos(t * 13) * 3 : 165 + Math.min(70, car.d * 5) + closing * 30
      if (due('cylinder', 0.35))
        bus.play('motor', Math.min(0.33, motor * 0.33), 0.46 + rpm * 0.0032, bearing, 0, 0.4)
      spray = Math.min(0.15, motor * 0.18)
      dir = bearing
      hz = 2610 - closing * 170
    } else if (idx === 6 || idx === 5) {
      let near = null,
        d = 14
      for (const a of map.features.list) {
        if (Math.abs(a.x - p.x) > d || Math.abs(a.z - p.z) > d) continue
        const q = len(a, p)
        if (a.prop || q >= d || phaseAt(a, t) === 'off') continue
        d = q
        near = a
      }
      if (near) {
        const on = phaseAt(near, t) === 'on'
        spray = ((on ? 0.17 : 0.052) * (clear(map, p, near) ? 1 : 0.35)) / (1 + d * 0.28)
        dir = pan(near)
        hz = idx === 5 ? 4270 : 1730
        if (idx === 5 && due('short', on ? 0.126 : 0.49))
          bus.play('click', spray * 1.83, 1.1 + Math.random() * 0.73, dir, 0, 0.16)
        if (!on && due('warning', 0.96)) playAt('metal', near, 0.141, 1.33)
      }
    } else if (idx === 7 && gram) {
      const at = gram.until - 21
      if (this.rotary !== at) {
        this.rotary = at
        this.note = -1
      }
      const d = len(p, gram),
        audible = clear(map, p, gram) ? 1 : 0.26
      const g = audible / (1 + d * 0.21),
        note = Math.floor(Math.max(0, t - at) * 3.08)
      dir = pan(gram)
      spray = 0.024 * g
      hz = 3200
      if (note !== this.note && d < 34) {
        this.note = note
        // 四小节自写三拍旋律。唱片转了一圈，唱针在同一个划痕落回。
        const n = [0, 7, 12, 15, 14, 12, 3, 10, 12, 15, 19, 17, 5, 12, 17, 20, 19, 14, -5, 2, 11, 14, 12, 7][
          note % 24
        ]
        const f = 146.83 * 2 ** (n / 12) * (1 + 0.006 * Math.sin(t * 5.1))
        bus.tone(f, 0.83, 0.061 * g, 0, f * 0.992, 'triangle', dir)
        bus.tone(f * 2.002, 0.43, 0.016 * g, 0.006, f * 1.994, 'sine', dir)
        if (note % 3 === 0) bus.tone(f * 0.5, 0.74, 0.061 * g, 0.006, f * 0.4993, 'sine', dir)
        if (note % 12 === 0) bus.play('noise', 0.05 * g, 1.56, dir, 0.02, 0.096)
      }
    } else if (idx === 8 && state.s.stage < 4 && applause(t) > 0.15 && due('claps', 1.27)) {
      for (let i = 0; i < 22; i++) {
        const offset = Math.random() * 1.18
        bus.play(
          'wood',
          0.021 + Math.random() * 0.027,
          1.16 + Math.random() * 0.9,
          Math.random() * 2 - 1,
          offset,
          0.098,
        )
      }
    }
    apply(this.engine, now, motor, engineX, rpm, 0.094)
    apply(this.hiss, now, spray, dir, hz, 0.092)
  }
}
