import { liveWire, shattering } from './office.js'
import { tide, pattern, echoDelay, hot, steamAt, stations as sewerStations } from './sewer.js'
import {along as springDepth, lateral as springSide, steam as steamPressure, delta as stoneHeat, place as springSite} from './springs.js'
import {gap, stations, goalIndex} from './deep.js'
import {posts,angle,radius,shoreAt,wrap,tower} from './island.js'
import {shore,dist,aerial,bearing,sites} from './coast.js'
import {phone,near as courtNear,closePane} from './court.js'
import { forkSide, closeTo, crossing } from './aerie.js'
import { weatherAt, pocket, onBridge } from './summit.js'
import { climate,refuge } from './desert.js'
import { windSpeed, fieldSite, trackIndex, windDirection } from './harvest.js'
import { stops } from './city.js'
import { rushAt } from './motor-ramp.js'
import { crossingSound } from './transfer.js'
import { incidentAt, wave } from './night.js'
import { applause } from './theatre.js'
import { len, clear } from './levels.js'
import { phaseAt, carAt } from './features.js'

// SAVE THEM. Play only the key contacts, from the licensed switch recording.
const morse = [...'... .- ...- .   - .... . --     '].flatMap(c=>c===' '?[0,0]:c==='-'?[1,0,0,0]:[1,0])
// 一处声场只占一个循环录音和一组滤波器。移动时连续变换声像与截止频率。
function emitter(bus, noise, type, frequency, quality) {
  if (!noise) return null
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
  if (!voice) return
  voice.gain.gain.setTargetAtTime(amount, t, time)
  voice.pan.pan.setTargetAtTime(Math.min(1, Math.max(-1, pan)), t, time)
  if (rate) voice.filter.frequency.setTargetAtTime(rate, t, time)
}
export class FieldSound {
  constructor(bus) {
    this.bus = bus
    this.air = emitter(bus, bus.buffers.air, 'bandpass', 135, 0.7)
    this.hiss = emitter(bus, bus.buffers.hiss, 'highpass', 3300, 1.3)
    this.surf = emitter(bus, bus.buffers.surf, 'lowpass', 440, 0.33)
    this.engine = emitter(bus, bus.buffers.engine, 'bandpass', 133, 2.4)
    this.reset()
  }
  reset() {
    const time = this.bus.ctx.currentTime
    for (const voice of [this.air, this.hiss, this.surf, this.engine]) apply(voice, time, 0)
    this.knockAt = null
    this.last = -2
    this.cueID = null
    this.rotary = null
    this.crackle = 0
    this.leak?.stop()
    this.leak = null
    this.nearGate = false
    this.record?.stop()
    this.record = null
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
        const [sample, speed] = {
          reverse: ['tape', 0.36],
          double: ['voice', 0.61],
          undertow: ['water', 0.41],
          footfalls: ['metal', 0.46],
          rounds: ['gear', 0.53],
          codeRed: ['motor', 0.57],
          inspection: ['bell', 0.79],
          visitor: ['creak', 0.43],
          breaker: ['metal', 0.51],
          busbar: ['noise', 0.39],
          pursuit: ['motor', 0.76],
          carAlarm: ['click', 0.43],
          shelves: ['creak', 0.58],
          carbon: ['tape', 0.48],
          blowout: ['noise', 0.69],
          pressure: ['metal', 0.61],
          encore: ['voice', 0.38],
          understudy: ['creak', 0.61],
          reflection: ['bell', 0.36],
          reply: ['voice', 0.78],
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
        b.play('shock', 0.13 * volume, 0.91, dir, 0.05, 1.8)
        if (q.kind === 'inspection') b.play('bell', 0.34 * volume, 0.75, -dir, 0.81)
        if (q.kind === 'codeRed')
          for (let i = 0; i < 3; i++) b.play('switch', 0.38 * volume, 1.2, dir, i * 0.47)
      }
    }
    const water = map.idx === 2,
      step = Math.floor((q.rippleTime ?? age) / (water ? 0.72 : 0.68))
    if (step === this.beat) return
    this.beat = step
    if (water) {
      const here = { x: q.x + Math.sin(q.yaw) * step * 0.57, z: q.z + Math.cos(q.yaw) * step * 0.57 }
      b.play('water', (0.17 + 0.36 * wave(q, t)) * volume, step % 2 ? 0.64 : 0.84, pan(here), 0, 0.47)
      b.play('splash', 0.22 * volume, 0.89, pan(here))
    } else if (q.kind === 'carAlarm' || q.kind === 'reflection') {
      if (step % 2 === 0) b.play(q.kind === 'carAlarm' ? 'skid' : 'creak', 0.33 * volume, 0.97, dir, 0, 0.52)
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
      if (step % 4 === 0) b.play('creak', 0.31 * volume, 0.51 + step * 0.018, -dir)
    } else if (
      q.kind === 'understudy' ||
      q.kind === 'rounds' ||
      q.kind === 'visitor' ||
      q.kind === 'double'
    ) {
      if (step % 4 === 1) b.play(map.idx === 4 ? 'metal' : 'tape', 0.29 * volume, 0.54, dir, 0, 0.78)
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
    const leak = crossingSound(map, p, state)
    const near = leak && leak.distance < (this.nearGate ? 7 : 5)
    if (leak && ((!this.nearGate && near) || now >= this.nextLeak || !this.leak)) {
      this.leak?.stop()
      this.leak = bus.play(leak.sample, leak.gain, leak.rate, pan(leak.gate), 0, 3.3)
      this.nextLeak = now + 3.9 + Math.random() * 2.7
    }
    this.nearGate = near
    this.incident(map, p, state.s, t, pan)
    let air = [0.092, 0.142, 0.027, 0.15, 0.081, 0.06, 0.19, 0.046, 0.052, 0.008][idx]
    const quietBench = state.s.aerie && map.pads.some(a=>a.disc&&closeTo(p,a,3))
    if(quietBench) air *= .08
    const danger = e.active && e.mode === 'hunt' && len(e, p) < 18
    const power = state.s.blackout > 0 ? 0.32 : 1
    const rush = Math.max(0, 1 - p.stamina)
    const wobble = 0.62 + 0.3 * Math.sin(t * 0.171 + idx * 2) + 0.08 * Math.cos(t * 0.43)
    const music = [0.2, 0.21, 0.085, 0.23, 0.14, 0.2, 0.19, 0.18, 0.17, 0.055][idx]
    const gram = state.s.recordPlayer
    if (!gram && this.record) {
      this.record.stop()
      this.record = null
      this.rotary = null
    }
    const level =
      (quietBench ? .12 : 1) * music *
      (danger ? 1.57 : gram ? 0.48 : 0.72 + 0.27 * Math.sin(0.033 * t + idx) + 0.18 * Math.sin(0.079 * t))
    bus.musicGain.gain.setTargetAtTime(
      ((state.s.town?.night ? 0 : level) * bus.options.music) / 100,
      now,
      0.82,
    )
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
          bus.play('switch', 0.19, 1.34)
          bus.play('clank', 0.11, 0.96, 0, 0.08, 0.17, true)
        }
      } else this.lastPing = -1
      if (distance < 22 && due('shore', 5.8)) playAt('water', dst, 0.23, 0.59 + Math.random() * 0.132)
      if (due('ear', 14 + Math.random() * 23))
        bus.play('voice', 0.083, 0.76 + Math.random() * 0.15, Math.random() > 0.5 ? 0.94 : -0.93)
    }
    if (state.s.film) {
      const f=state.s.film
      if (map.convey?.(p,1) && due('walkMotor',1.75)) bus.play('mech',.15,.76)
      if (p.z<36 && due('apron',17)) bus.play('engine',.12,.68,Math.sin(t*.1))
      if (f.site===4 && due('filmWire',2.1)) {
        const wire=map.items.find(o=>o.task==='radio' && o.slot===liveWire(state.s.nonce))
        if (wire && len(p,wire)<32) playAt('voice',wire,1.02,.9)
      }
      if (f.site===5 && f.step) {
        const deck=map.items.find(o=>o.task==='reel')
        if (deck && len(p,deck)<22) {
          if (due('filmMotor',1.24)) playAt('record',deck,.42,.84)
          if (shattering(state.t,f.stamp) && due('filmGlass',3.2)) playAt('glass',deck,1.15,1)
        }
      }
      if (f.call>state.t && due('filmCall',2.45)) {
        const speaker=map.items.find(o=>o.task==='call')
        if (speaker) playAt('noise',speaker,.78,.72)
      }
    }
    if(state.s.sewer){
      const q=state.s.sewer
      apply(this.surf,now,.081+.117*tide(q.time),Math.sin(p.yaw)*.42,450+610*tide(q.time))
      if(due('sewerDrop',2+Math.random()*4))bus.play('water',.2,.68+Math.random()*.49,Math.sin(t*.72))
      if(q.hound&&map.space.acoustics(p,q.hound)<33){
        const chase=q.hound.mode==='hunt'
        if(due('sewerDog',chase?2.6:5.1))playAt(chase?'cry1':'growl1',q.hound,1.04,.94)
        if(q.hound.moving&&due('sewerPaws',chase?.21:.5))playAt('waterFoot',q.hound,chase?.84:.57,chase?1.32:.95)
      }
      for(const [i,e] of q.eyes.entries()) if(e.quiet<=q.time&&len(p,e)<24){
        if(due('drainGrin'+i,e.target!=null?2.7:6.4))playAt(e.target!=null?'cry6':'growl6',e,1.13,.91)
        if(e.moving&&due('drainStep'+i,e.target!=null?.34:.75)) playAt('waterFoot',e,.73,.8)
      }
      for(const [i,r] of q.rats.entries())if(len(p,r)<13&&due('claw'+i,.17+Math.random()*.23))playAt('grit',r,.46,1.64)
      if(q.tap?.until>q.time&&this.tapAt!==q.tap.until){this.tapAt=q.tap.until;playAt('clank',q.tap,.94,.78)}
      if(q.echoUntil>q.time&&this.echoAt!==q.echoUntil&&len(p,sewerStations[7])<12){
        this.echoAt=q.echoUntil
        pattern(state.s).forEach((side,i)=>bus.play('clank',.78,side<0?.65:1.24,side*.91,echoDelay(i)))
      }
      if((hot(p)||len(p,sewerStations[11])<13)&&steamAt(q.time)&&due('release',1.61))bus.play('hiss',.53,.88)
    }
    if (state.s.springs) {
      const d = springDepth(p), x = springSide(p)
      const volume = d > 1928 ? 0 : d < 26 ? .36 / (1 + .066 * Math.abs(d - 20)) : p.low ? .19 : .105
      apply(this.surf, now, volume, .42 * Math.cos(p.yaw) * Math.tanh(x), p.low ? 510 : 890)
      if (d < 40 && due('falls', 1.86)) playAt('splash', springSite(20, Math.sin(t * 3) > 0 ? 1.3 : -1.3), .34, .81)
      if (p.ascent && due('climbing', .79)) bus.play('creak', .29, 1.18)
      if (d > 30 && d < 1910 && due('springDrip', 3 + Math.random() * 4)) bus.play('water', .24, .78, Math.sin(t * .36))
      const q = state.s.springs
      if (Math.abs(d - 1350) < 30 && state.s.done.length < 7 && steamPressure(q.time) > .68 && due('vent', 3.4))
        playAt('hiss', springSite(1350), .85, .84)
      if (d > 2690 && d < 3200 && stoneHeat(d,x) > 3.6 && due('hotStone', .94))
        bus.play('grit', .49, .52 + Math.random() * .14, .42 * Math.sin(t))
    }
    if (state.s.garden) {
      const {time, hound, scream, voice, trail} = state.s.garden
      const range = map.space.acoustics(p, hound)
      const chasing = hound.mode === 'hunt'
      if (range < 45) {
        if (due('rootDog',chasing ? 2.6 : 6.7)) playAt(chasing ? 'cry1' : 'growl1',hound,1.07,.88)
        if (Math.abs(hound.last-hound.m)>.06 && due('rootPaws',chasing ? .24 : .48))
          playAt(chasing ? 'stomp' : 'wood',hound,chasing ? .8 : .58,chasing ? 1.2 : .91)
      }
      if (scream > time && map.space.acoustics(p,voice)<35 && due('sentry',1.33))
        playAt('ghost',voice,p.low ? .27 : 1.24,1.31)
      if (trail?.until>time && trail.who===p.id && due('apology',2.4)) {
        bus.play('wing',.28,1.07,Math.sin(t*2))
        bus.play('voice',.14,.94,Math.cos(t*2),.13,1.18)
      }
      if (p.basket && due('winch',1.56)) bus.play('creak',.36,.84,p.sway*.12)
      if (p.basket && p.water>0 && p.water<100 && due('drizzle',1.07)) bus.play('splash',.25,1.12)
      if (due('clump',5+Math.random()*6)) bus.play('water',p.baseY<0 ? .37 : .12,.89,Math.sin(t*.4))
    }
    if (state.s.karst) {
      const { echo, time, moths } = state.s.karst
      if (echo && time - echo.at < .5 && this.knockAt !== echo.at) {
        this.knockAt = echo.at
        const gain = .92 / (1 + map.space.acoustics(p,echo) * .094)
        const side = (echo.side || 1) * Math.cos(p.yaw) * .81
        bus.play('clank',gain,.78,pan(echo),0,.32,true)
        bus.play('clank',gain*.41,.71,-side,.106,.25,true)
        bus.play('clank',gain*.63,.69,side,echo.side?.41:.19,.38,true)
        if (echo.side) bus.play('clank',gain*.38,.61,side,.83,.44,true)
      }
      if(p.rappel && due('hemp',1.15)) bus.play('gear',.34,.76)
      if(p.sinking && due('bog',.7)) bus.play('splash',.37,.57)
      if(due('drip',3+Math.random()*6)) bus.play('water',.21,.67,Math.sin(t*.71),0,.88)
      for(const m of moths) {
        const dist = map.space.acoustics(p,m)
        if(dist<50 && due('moth'+m.home,m.mode==='hunt'?1.78:4.53))
          playAt(m.mode==='hunt'?'cry7':'wing',m,1.14,.79)
      }
    }
    if (state.s.deep) {
      const q=state.s.deep,sub=p.baseY<-.47
      const a=stations[goalIndex(p,state.s)]
      const dark=p.baseY<=-4000,threat=dark?q.beast:q.tiny
      const distance=gap(p,threat)
      apply(this.surf,now,p.baseY>0?.057:sub?.092:.18,.14*Math.sin(t*.64),sub?133:630,.18)
      if(p.baseY<=0 && !p.descent){
        if(p.scooter && p.gait){
          motor=p.gait===3?.21:.096
          rpm=p.gait===3?391:232
          spray=.062
          hz=839
        }
        if(!p.scooter&&p.gait&&due('stroke',p.skiff?1.36:.89))
          bus.play(p.skiff?'splash':'water',.26,.83,Math.sin(t*2.34)*.61,0,.59)
        if(sub&&due('mask',p.air<270?1.85:4.36))bus.play('breath',p.air<270?.49:.23,.78)
        if(p.crush>0&&due('pressure',1.4))bus.play('creak',.5,.59)
        if(sub&&distance<105&&due('deepCry',threat.mode==='hunt'?3.4:8.72))
          bus.play(dark?'growl9':'cry2',.84/(1+distance*.046),dark?.66:.83,pan(threat))
        if(a&&gap(p,a)<54&&due('buoy',4.1))playAt(p.skiff?'record':'clank',a,1.02,.72)
        for(const mate of state.players)
          if(mate.id!==p.id&&mate.gait&&!mate.out&&!mate.down&&mate.baseY<=0&&gap(mate,p)<28&&due('fin'+mate.id,1.33))
            playAt(mate.scooter?'hiss':'water',mate,.46,.79)
      }
    }
    if (state.s.island) {
      const q = state.s.island
      const d = Math.abs(shoreAt(angle(p))-radius(p.x,p.z))
      if(d<185 && due('shoal',2.4+Math.random()))bus.play('surf',.59/(1+d*.037),.84+Math.random()*.12)
      if(!q.ruined){
        const turn=wrap(angle(p)-q.angle)
        if(q.off<=q.time && turn<.48 && turn>0 && due('sweep',4))bus.play('whine',.43,.79)
        if(len(p,tower)<78 && due('heart',.85))bus.play('beat',.64/(1+len(p,tower)*.038),.84)
        if(q.music>q.time && due('stylus',2.69))playAt('record',posts[9],.86,.89)
        if(state.s.done.length===7 && len(p,posts[7])<9 && due('tap',.94))playAt('clank',posts[7],.38,.71)
        for(const [i,a] of q.shades.entries()){
          if(len(p,a)>37||a.mode==='idle')continue
          const rush=a.mode==='hunt'
          if(rush&&due('ghoul'+i,4.3))playAt('cry11',a,.78,.84)
          if(a.mode!=='grip'&&due('shamble'+i,rush?.36:.77))playAt(rush?'boots':'grit',a,rush?.81:.57,rush?.93:.76)
        }
        if(len(p,posts[0])<22) {
          const key=Math.floor(q.time*7)%morse.length
          if(this.key!==key&&morse[key])playAt('switch',posts[0],.22,.88)
          this.key=key
        }
      }
    }
    if (state.s.coast) {
      const d=Math.abs(p.z-shore(p.x))
      if(d<210&&due('breakers',3.15+Math.random()*.58))playAt('surf',{x:p.x,z:shore(p.x),baseY:0},.58,.88+Math.random()*.2)
      if(d>175&&due('canopy',7+Math.random()*6))bus.play('air',.15,.82,Math.sin(t*.28))
      if(state.s.done.length===7 && due('shortwave',2.2)){
        const a=aerial(bearing(state.s.nonce))
        if(dist(a,p)<44)playAt('voice',a,.54,.94)
      }
      if(state.s.done.length===6&&dist(p,sites[6])<24&&due('relay',6))bus.play('hiss',.13,.84)
    }
    if (state.s.court) {
      const q=state.s.court
      if(p.daze>.03 && due('falseMusic',3.8))bus.play('record',.19+p.daze*.65,.82)
      const a=closePane(map,p,q,7)
      if(a&&due('coax',2.45))playAt('voice',a,.29,.8)
      if(p.grasp>0&&due('finger',.8))bus.play('glass',.69,.78)
      if(state.s.done.length===3&&due('extension',1.4)){
        const o=map.items.find(o=>o.action==='phone'&&o.k===phone(state.s.nonce))
        if(courtNear(p,o,21))playAt('bell',o,.57,.92)
      }
      if(q.cart>=0&&q.cart<1&&due('castor',.32))bus.play('metal',.3,.84+q.cart*.4)
      for(const a of q.shades)if(a.mode==='hunt'&&courtNear(p,a,22)&&due('rushing'+a.f,.31))
        playAt('boots',a,.71,.82)
      if(p.chased&&due('corridor',3.2))bus.play('ghost',.4,.73)
    }
    if (state.s.aerie) {
      const q=state.s.aerie
      if(!quietBench && due('breeze',7+4*Math.sin(t*.088)))bus.play('air',.16,.88,Math.sin(t*.15))
      if(!quietBench && p.gait && !p.lift && due('flex',5.3))bus.play('creak',.085,.81)
      if(p.airRide && ['climb','traverse'].includes(p.airRide.type) && due('grip',.45))bus.play('wood',.19,.72)
      if(state.s.done.length===1 && len(p,{x:1080,z:2690})<27 && due('leaves',1.65)) {
        const side=forkSide(state.s.nonce)
        bus.play('swish',.41,.62,pan({x:1080+side*35,z:2690}))
      }
      if(q.turn>=0 && q.turn<1 && due('pivot',.79))playAt('creak',crossing,.62,.55)
      if(state.s.done.length===3 && len(p,{x:1590,z:2010})<48 && due('ivy',1.9))bus.play('swish',.23,.63,Math.sin(q.time*.079))
      if(state.s.done.length>=7 && p.z<298 && due('beneath',4.5))bus.play('surf',quietBench?.41:.17,.93)
    }
    if (state.s.summit) {
      const q = state.s.summit, c = weatherAt(q.time), source = map.items.find(o=>o.n===2 && o.index===pocket(state.s.nonce))
      if (due('spindrift', 3.7 - c.gust)) bus.play('air', .14 + c.wind * .027, .76 + c.gust * .34, Math.sin(t*.34))
      if (state.s.done.length === 1 && len(p, source) < 37 && due('buried', .23 + len(p,source) * .065))
        playAt('switch', source, .68, .71)
      if (onBridge(p) && p.gait && due('boards', .58)) bus.play('wood', .31, .59)
      if (q.slide >= 0 && len(p,{x:440,z:2120})<110 && due('snowfall',.67)) bus.play('grit',.64,.5,Math.sin(q.slide*.46))
      if (q.dog && !q.dog.frozen && due('snowhound',q.dog.mode==='hunt'?.48:1.4)) playAt('dog',q.dog,.54,.88)
      if (p.hypoxia > .52 && due('thinAir',2.7)) bus.play('breath',p.hypoxia*.55,.94)
    }
    if (state.s.desert) {
      const {storm,moon}=climate(state.s.desert.time)
      if (due('sirocco',storm>.25?1.9:6.5)) bus.play('air',(refuge(p)?.08:.17)+storm*.37,.78+storm*.24,Math.sin(t*.18))
      if (storm>.35&&due('sand-scour',2.5)) bus.play('grit',.18+storm*.14,.71,Math.cos(t*.8))
      if (moon>.6&&due('cold',17)) bus.play('whine',.11,.84,-.65)
      if (p.chased&&due('sand-cry',3)) bus.play('ghost',.33,.8,0)
    }
    if (state.s.airport) {
      const belt = { x: 200, z: 1500 }
      if (len(p, belt) < 32 && due('carousel', 1.95)) playAt('mech', belt, 0.86, 0.78)
      if (map.convey(p, 1)) motor = 0.16
      if (p.z < 285 && due('apron', 17)) bus.play('engine', 0.12, 0.68, Math.sin(t * 0.1))
    }
    if (state.s.city) {
      const f = state.s.city
      if (len(p, f.dog) < 32 && due('waitingDog', 8)) playAt('dog', f.dog, 0.38, 1.04)
      const grate = { x: map.items[8 + f.drain].x, z: stops[f.line] + 7 }
      if (state.s.done.length === 7 && len(p,grate)<26 && due('rainDrain', 1.9))
        playAt('water', grate, 0.98, 0.8)
      if (p.transit && f.moving) motor = 0.1 + f.speed * 0.008
    }
    if (state.s.town) {
      const f = state.s.town
      for (const [i, a] of f.actors.entries()) {
        const run = a.mode === 'chase'
        if (
          len(p, a) < 32 &&
          ['walk', 'search', 'chase'].includes(a.mode) &&
          due('toy' + i, run ? 0.235 : 0.52)
        )
          playAt(a.guard ? 'metal' : 'woodFoot', a, run ? 0.91 : 0.53, run ? 1.22 : 0.84)
      }
      if (len(p, map.items[1]) < 8 && f.beat === 4 && due('lastBeat', 2.9))
        playAt('gear', map.items[1], 0.7, 1.1)
      if (len(p, map.items[6]) < 23 && state.s.done.length >= 7 && due('ride', 1.6))
        playAt('motor', map.items[6], 0.72, 0.86)
    }
    if (state.s.farm) {
      const f = state.s.farm
      spray = 0.065 + 0.095 * windSpeed(t)
      hz = 670 + 1450 * windSpeed(t)
      dir = [0, 0.73, 0, -0.73][windDirection(state.s.nonce)]
      const pump = fieldSite(3)
      if (len(p, pump) < 36 && due('sail', 2.8 - windSpeed(t)))
        playAt(state.s.done.length >= 3 ? 'water' : 'creak', pump, 0.82, 0.7)
      if (f.dry && due('reel', 1.3)) playAt('gear', fieldSite(6), 0.59, 0.84)
      if (state.s.done.length === 6 && due('channel', 1.45)) {
        for (const [i, n] of [7, 12, 13].entries()) {
          const o = fieldSite(n)
          if (len(p, o) < 18) playAt(i === trackIndex(state.s.nonce) ? 'mech' : 'air', o, 0.92, 0.88)
        }
      }
      if (state.s.open && len(p, fieldSite(8)) < 32 && due('projector', 1.72))
        playAt('record', fieldSite(8), 0.75, 1.08)
    } else if (state.s.road) {
      const r = state.s.road
      if (r.started && !r.parked) {
        motor = 0.14 + r.speed * 0.012
        rpm = 99 + r.speed * 8
        spray = r.speed * 0.0045
        hz = 1200 + 60 * r.speed
        if (r.pressure > 0.28 && due('windowKnock', 2.9 - r.pressure * 1.9))
          bus.play('wood', r.pressure * 0.64, 0.69, -0.55)
        if (r.pressure > 0.6 && due('roadWhisper', 5.4)) bus.play('voice', 0.24, 0.78, 0.84)
      }
    } else if (idx === 3 && (state.s.car || (state.s.rush && map.ramp.contains(p.x, p.z)))) {
      const rush = state.s.rush && map.ramp.contains(p.x, p.z) ? state.s.rush : null
      const a = rush ? { dx: rush.sign, dz: 0 } : map.features.lanes[state.s.car?.id]
      const car = rush ? rushAt(rush, t) : carAt(a, state.s.car, t)
      const dist = map.space.acoustics(p, car),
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
      dir = pan(gram)
      const volume = (clear(map, p, gram) ? 1 : 0.26) / (1 + len(p, gram) * 0.21)
      spray = 0.024 * volume
      if (this.rotary !== gram.until && bus.buffers.record) {
        this.record?.stop()
        this.rotary = gram.until
        const src = (this.record = ctx.createBufferSource())
        src.buffer = bus.buffers.record
        this.recordGain = ctx.createGain()
        this.recordPan = ctx.createStereoPanner()
        src.connect(this.recordGain).connect(this.recordPan).connect(bus.musicGain)
        src.loop = true
        src.start(now, Math.max(0, 21 - (gram.until - t)) % src.buffer.duration)
        src.stop(now + Math.max(0, gram.until - t))
      }
      this.recordGain?.gain.setTargetAtTime(volume * 0.42, now, 0.08)
      this.recordPan?.pan.setTargetAtTime(dir, now, 0.08)
    } else if (idx === 8 && state.s.stage < 2 && applause(t) > 0.15 && due('claps', 4.6)) {
      bus.play('claps', 0.24, 1, 0, 0, 3.9)
    }
    apply(this.engine, now, motor, engineX, rpm, 0.094)
    apply(this.hiss, now, spray, dir, hz, 0.092)
  }
}
