// 预览片的立体声混音。使用随游戏分发的音乐、拟音和电话录音，未录制系统音频。
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const night = process.argv.includes('--night')
const edition = process.argv.includes('--edition')
const pursuit = process.argv.includes('--pursuit')
const home = pursuit ? '.work/reel23' : edition ? '.work/reel22' : night ? '.work/reel21' : '.work/reel2'
const ff =
  process.env.FFMPEG ||
  ['ffmpeg', '.work/encode/node_modules/@ffmpeg-installer/linux-x64/ffmpeg'].find(existsSync) ||
  'ffmpeg'
const run = (...args) =>
  execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 100 * 1024 * 1024 })
const { fps, count, shots } = JSON.parse(readFileSync(home + '/timeline.json'))
const at = Object.fromEntries(shots.map((s) => [s.id, s.start]))
const rate = 48000,
  total = count / fps,
  n = Math.round(total * rate)
const l = new Float32Array(n),
  r = new Float32Array(n),
  cache = new Map()
let seed = 712341
const noise = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296 - 0.5) * 2
const frac = (v) => Math.max(0, Math.min(1, v))
const sine = (v) => Math.sin(v * 2 * Math.PI)
const frames = (s) => Math.round(s * rate)
function sample(name) {
  if (!cache.has(name)) {
    const wav = run(
      '-i',
      'public/audio/' + name + (name.includes('-') ? '.mp3' : '.ogg'),
      '-t',
      '115',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-f',
      'f32le',
      '-',
    )
    cache.set(name, new Float32Array(wav.buffer, wav.byteOffset, wav.length / 4))
  }
  return cache.get(name)
}
function clip(
  name,
  start,
  gain = 1,
  pitch = 1,
  pan = 0,
  len = 120,
  offset = 0,
  attack = 0.003,
  release = 0.034,
) {
  const src = sample(name),
    base = frames(start),
    from = frames(offset)
  const dur = Math.min(frames(len), Math.floor((src.length * 0.5 - from - 1) / pitch), n - base)
  const a = frames(attack),
    b = frames(release)
  for (let j = 0; j < dur; j++) {
    const level = gain * frac(j / a) * frac((dur - j) / b)
    const k = j * pitch,
      f = k % 1,
      u = 2 * (from + Math.floor(k))
    l[base + j] += level * (1 - pan * 0.8) * (src[u] * (1 - f) + f * src[u + 2])
    r[base + j] += level * (1 + pan * 0.8) * (src[u + 1] * (1 - f) + f * src[u + 3])
  }
}
function thump(start, hz, len, level, pan = 0, end = hz, air = 0, decay = 1.5) {
  let cycle = 0,
    smoothed = 0
  const base = frames(start),
    num = Math.min(n - base, frames(len))
  for (let j = 0; j < num; j++) {
    const v = j / num
    cycle += (hz + (end - hz) * v) / rate
    smoothed += 0.22 * (noise() - smoothed)
    const value = (sine(cycle) + air * smoothed) * level * frac(j / 165) * (1 - v) ** decay
    l[base + j] += value * (1 - 0.75 * pan)
    r[base + j] += value * (1 + 0.75 * pan)
  }
}
function room(start, dur, gain, low = 50, hiss = 0.07) {
  let sm = 0,
    smoother = 0
  const t0 = frames(start)
  for (let j = 0; j < frames(dur) && t0 + j < n; j++) {
    const x = j / rate,
      k = frac(x / 0.63) * frac((dur - x) / 0.38) * gain
    sm += 0.016 * (noise() - sm)
    smoother += 0.39 * (noise() - smoother)
    const v =
      sm * 0.57 +
      hiss * smoother +
      sine(low * x + 0.013 * sine(x * 0.714)) * 0.19 +
      sine(low * 2.005 * x) * 0.073
    l[t0 + j] += v * k
    r[t0 + j] += (v + 0.048 * sine((low + 1.01) * x)) * k
  }
}
function call(k, start, volume = 0.77) {
  const name = 'call' + k
  clip(name, start, volume)
  clip(name, start + 0.102, volume * 0.094, 0.997, -0.71)
  clip(name, start + 0.176, volume * 0.106, 1.003, 0.72)
}
function walk(start, end, gain, pitch = 1) {
  clip('walking', start, gain, pitch, 0, end - start, 0, 0.186, 0.28)
}
if (pursuit) {
  room(0, total, 0.086, 50, 0.075)
  clip('long-note-two', 0, 0.35, 1, 0, at.layer4 + 0.72, 29, 1.1, 0.56)
  clip('the-hive', at.layer4, 0.29, 1, 0, total - at.layer4, 41, 0.61, 0.27)
  walk(0.1, at.layer1, 1.6, 0.94)
  for (const { idx, start, dur } of shots) {
    const hit = (when, ...args) => clip(args[0], start + when, ...args.slice(1))
    if (idx) hit(0, 'noise_01', 0.18, 0.9, 0, 0.12)
    if (idx === 1) {
      hit(0.03, 'weird_01', 0.52, 0.67, -0.21, 1.6)
      for (let i = 0; i < 8; i++) hit(2 + i * 0.24, 'land', 0.59 + i * 0.09, 0.73, i % 2 ? 0.24 : -0.2)
    } else if (idx === 2) {
      for (let i = 0; i < 4; i++) hit(0.18 + i * 0.63, 'splash_01', 0.56, 0.83 + i * 0.05, i % 2 ? -0.16 : 0.16)
    } else if (idx === 4) {
      for (let i = 0; i < 6; i++) hit(i * 0.16, 'land', 0.78, 0.84 + i * 0.056, i % 2 ? -0.16 : 0.16)
      hit(0.93, 'paper_01', 0.62, 0.52, -0.28)
      thump(start + 1.34, 91, 0.51, 0.17, 0.12, 34, 0.37)
      hit(2.3, 'metal_07', 0.28, 0.72)
    } else if (idx === 7) {
      for (let i = 0; i < 21; i++)
        hit(i * 0.128, 'paper_01', 0.05 + i * 0.015, 1.48 + 0.14 * Math.sin(i), Math.sin(i) * 0.67, 0.29)
      hit(2.27, 'switch_01', 0.58, 0.9)
    } else if (idx === 6) {
      hit(0.09, 'weird_03', 0.41, 0.62, 0.2, dur - 0.2)
      hit(1.41, 'switch_01', 0.44, 0.78)
      for (let i = 0; i < 5; i++) thump(start + 0.25 + i * 0.59, 76, 0.38, 0.09, 0, 36, 0.24)
    }
  }
} else if (edition) {
  room(0, total, 0.084, 51, 0.083)
  clip('long-note-two', 0, 0.35, 1, 0, at.breaker + 1, 29, 1.38, 1.2)
  clip('the-hive', at.breaker - 0.5, 0.27, 1, 0, total - at.breaker + 0.5, 43.15, 1.3, 0.7)
  const cue = [
    'weird_03',
    'metal_07',
    'splash_01',
    'machine_02',
    'machine_02',
    'paper_01',
    'noise_01',
    'bell_01',
    'wooden_02',
    'weird_01',
  ]
  for (const { idx, start, dur, close } of shots) {
    if (close) {
      clip(idx === 0 || idx === 5 || idx === 7 ? 'paper_01' : 'switch_01', start + 0.2, 0.51, 0.77)
      if (idx === 4) for (const k of [0.31, 1.21]) thump(start + k, 859, 0.138, 0.087, 0, 811)
      else if (idx === 9) thump(start + 0.16, 955, 1.15, 0.084, -0.33, 284)
      else clip('switch_01', start + 1.17, 0.37, 1.05)
      continue
    }
    clip(cue[idx], start + 0.06, 0.48, idx === 7 ? 0.73 : 0.57, -0.27, dur)
    thump(start + 0.09, idx === 9 ? 226 : 92, dur - 0.19, 0.133, 0.17, 32)
    if (idx === 4) for (let i = 0; i < 3; i++) thump(start + i * 0.48, 761, 0.221, 0.061, -0.41, 712)
    if (idx === 9) clip('weird_03', start + 1.03, 0.44, 0.44, 0.29, 1.42)
    for (let i = 0; i < 5; i++) {
      const delay = start + 0.29 + (i * (dur - 0.62)) / 4
      clip(
        idx === 2 ? 'splash_01' : 'land',
        delay,
        (idx === 2 ? 0.39 : 0.94) + 0.081 * i,
        i % 2 ? 0.68 : 0.84,
        (i % 2 ? 0.39 : -0.35) * (1 - i * 0.14),
        0.45,
      )
    }
    if (idx !== 2) thump(start + dur - 0.39, 61, 0.36, 0.127, 0, 26, 1.28)
  }
} else if (night) {
  room(0, total, 0.097, 50, 0.073)
  clip('long-note-two', 0, 0.41, 1, 0, at.ward, 31, 1.4, 0.57)
  clip('the-hive', at.ward, 0.25, 1, 0, total - at.ward, 45.3, 0.58, 0.31)
  clip('paper_01', 0.23, 0.51, 0.81)
  clip('switch_01', 2.18, 0.46, 0.83)
  walk(at.double, at.double + 2.8, 1.69, 0.91)
  clip('weird_03', at.double + 0.81, 0.47, 0.61, -0.19)
  thump(at.double + 1.14, 89, 2.78, 0.115, -0.11, 36)
  for (let k = 0; k < 5; k++) clip('land', at.double + 0.81 + k * 0.68, 0.82, 0.73, k % 2 ? 0.18 : -0.22)
  clip('noise_01', at.water - 0.15, 0.41, 0.79, 0, 0.28)
  room(at.water, 7.64, 0.109, 39, 0.22)
  for (let k = 0; k < 6; k++) {
    clip(
      'splash_01',
      at.water + 0.58 + k * 0.72,
      0.43 + k * 0.048,
      k % 2 ? 0.64 : 0.84,
      -0.53 + k * 0.143,
      0.53,
    )
    thump(at.water + 0.58 + k * 0.72, 93, 0.42, 0.065, 0, 37)
  }
  clip('metal_03', at.sluice + 0.78, 0.34, 0.69)
  clip('switch_01', at.films + 0.67, 0.57, 1.08)
  clip('switch_01', at.films + 1.27, 0.43, 0.81)
  clip('machine_02', at.ward, 0.42, 0.57)
  for (let i = 0; i < 3; i++) thump(at.ward + i * 0.47, 757, 0.24, 0.063, -0.41, 718)
  clip('switch_01', at.ward + 1.82, 0.53, 0.91)
  for (let i = 0; i < 5; i++) clip('land', at.ward + 1.88 + i * 0.36, 1.2 + 0.08 * i, 0.81, 0.24 - 0.08 * i)
  clip('switch_01', at.ward + 3.68, 0.62, 0.91)
  clip('wooden_02', at.door + 0.34, 0.6, 0.93)
  for (let k = 0; k < 3; k++) clip('wooden_02', at.door + 0.87 + 0.4 * k, 0.76, 0.65)
  clip('door_01', at.door + 2.37, 0.37, 0.61, -0.51)
  clip('bell_01', at.beam + 0.16, 0.49, 0.79, 0.27)
  clip('bell_01', at.beam + 0.97, 0.28, 0.75, -0.27)
  clip('switch_01', at.beam + 1.35, 0.68)
  for (let k = 0; k < 6; k++) {
    thump(at.beam + 1.44 + k * 0.45, 68, 0.44, 0.104 + k * 0.011, 0, 38, 0.42)
    clip('land', at.beam + 1.44 + k * 0.45, 1 + 0.18 * k, 0.61, k % 2 ? 0.19 : -0.16)
  }
  clip('slam_03', total - 0.54, 0.51, 0.71)
  clip('noise_01', total - 0.37, 0.46, 0.64, 0, 0.32)
} else {
  clip('long-note-two', 0, 0.464, 1, 0, 18.99, 33, 1.68, 0.317)
  clip('long-note-two', at.pool, 0.516, 1, 0, 16.76, 4.86, 1.01, 0.415)
  clip('the-hive', at.archive, 0.28, 1, 0, at.empty - at.archive, 46.87, 1.74, 0.153)
  clip('long-note-two', at.hatch, 0.236, 1, 0, 6.39, 74.1, 0.76, 0.089)
  room(0, 19, 0.094)
  room(at.pool, 4.83, 0.142, 36, 0.183)
  room(at.b2, 6.08, 0.093, 39)
  room(at.pulse, 5.8, 0.101, 60, 0.068)
  room(at.archive, 8.71, 0.112, 54, 0.237)
  room(at.portrait, 12.16, 0.081, 43)
  room(at.empty, 9.5, 0.071, 37, 0.042)
  walk(0.15, 4.5, 2.18, 0.92)
  clip('bell_01', 1.78, 0.26, 1.31, 0.56)
  clip('bell_01', 2.18, 0.23, 1.25, 0.56)
  clip('bell_01', 3.4, 0.38, 1.31, 0.32)
  clip('bell_01', 3.8, 0.32, 1.25, 0.26)
  clip('switch_01', 4.652, 0.61, 0.93)
  call(1, 4.87)
  clip('paper_01', 7.747, 1.06, 0.83, -0.18)
  clip('door_01', 9.81, 0.61, 0.84, -0.2)
  thump(10.07, 64, 1.48, 0.123, 0, 28, 0.29)
  clip('noise_01', 12.16, 0.38, 0.86)
  clip('machine_02', 12.492, 0.17, 0.77, -0.476)
  call(2, 13.45, 0.744)
  for (const [i, at] of [15.11, 15.92, 16.7, 17.42, 17.95, 18.34, 18.65].entries()) {
    thump(at, 73, 0.399, 0.054 + i * 0.013, i % 2 ? 0.34 : -0.34, 33, 0.58)
    clip('land', at, 1.15 + i * 0.2, 0.55 + 0.008 * i, i % 2 ? 0.33 : -0.31)
  }
  clip('metal_07', 18.58, 0.25, 0.6, -0.135, 0.665)
  for (let i = 0; i < 7; i++) {
    const t = at.pool + 0.163 + i * 0.656,
      gain = 0.506 + noise() * 0.137
    clip('splash_01', t, gain, 0.791 + 0.063 * noise(), i % 2 ? 0.29 : -0.33)
    clip('splash_01', t + 0.228, gain * 0.26, 0.637, i % 2 ? -0.73 : 0.73)
  }
  walk(at.b2 + 0.1, at.parked, 2.63, 0.863)
  clip('machine_02', at.parked - 0.4, 0.419, 0.69, 0.48)
  clip('slam_03', at.parked, 0.48, 0.691, 0.21)
  thump(at.parked - 0.01, 95, 1.87, 0.19, -0.2, 27, 0.37)
  clip('metal_03', at.parked + 0.84, 0.391, 0.643, -0.71)
  for (let i = 0; i < 4; i++) thump(at.pulse + 0.164 + i * 0.915, 934, 0.116, 0.054, 0.19, 930, 0.008, 0.69)
  thump(at.angel + 0.13, 42, 3.11, 0.104, 0, 58, 0.143)
  for (let i = 0; i < 5; i++) {
    const t = at.angel + 0.54 + i * 0.568
    thump(t, 58, 0.208, 0.148, -0.11, 31, 0.184)
    thump(t + 0.188, 64, 0.172, 0.115, -0.11, 37, 0.143)
  }
  walk(at.archive, at.steam, 2.49, 0.95)
  clip('wooden_02', at.archive + 0.73, 0.32, 0.866, -0.498)
  clip('door_close_02', at.archive + 2.687, 0.46, 0.75, -0.68)
  clip('noise_01', at.steam, 0.42, 0.42, -0.6)
  clip('metal_07', at.steam + 0.71, 0.29, 0.57, 0.69)
  walk(at.rush, at.portrait, 3.13, 1.31)
  for (let i = 0; i < 7; i++)
    thump(at.rush + 0.36 + i * 0.34, 82, 0.283, 0.087 + i * 0.017, noise() * 0.34, 43, 1.52)
  clip('weird_03', at.portrait - 0.78, 0.48, 0.56, 0.083)
  clip('glass_01', at.portrait - 0.14, 0.207, 0.7, -0.47)
  clip('wooden_02', at.portrait + 0.782, 0.23, 0.57, -0.28)
  clip('door_open', at.bellhop - 0.136, 0.27, 0.737, 0.477)
  for (let i = 0; i < 4; i++) {
    const k = at.bellhop + 0.15 + i * 0.843
    thump(k, 72, 0.604, 0.133, noise() * 0.27, 35, 0.243)
    clip('metal_03', k + 0.097, 0.096, 0.712, noise() * 0.36)
  }
  for (let i = 0; i < 2150; i++) {
    const t = (noise() + 1) * (at.empty - at.seats - 0.092) * 0.5 + at.seats
    thump(t, 1150 + noise() * 566, 0.092 + noise() * 0.034, 0.0061, noise(), 586, 4.8, 3.4)
  }
  clip('wooden_02', at.masks + 0.374, 0.367, 0.86, 0.61)
  clip('wooden_02', at.masks + 1.129, 0.367, 0.81, -0.33)
  clip('slam_03', at.empty - 0.038, 0.41, 0.78)
  clip('door_01', at.hatch - 0.23, 0.66, 0.833)
  clip('switch_01', at.dark - 0.026, 0.64, 0.774)
  call(6, at.dark + 0.08, 0.775)
  for (let i = 0; i < 4; i++) {
    const t = at.cut - 0.922 + i * 0.537
    thump(t, 66, 0.21, 0.113, -0.13, 29, 0.18)
    thump(t + 0.16, 56, 0.15, 0.082, 0.061, 31, 0.173)
  }
  const hit = at.end - 0.706
  clip('slam_03', hit, 0.612, 0.819)
  clip('weird_03', hit - 0.15, 0.432, 0.63)
  clip('noise_01', hit + 0.306, 0.344, 0.619, 0.2, 0.39)
  thump(hit, 89, 0.716, 0.284, 0, 24, 1.31)
  clip('switch_01', at.end, 0.48, 1.02)
  clip('bell_01', at.end + 0.894, 0.214, 1.2, 0.08)
  clip('bell_01', at.end + 1.284, 0.208, 1.14, 0.09)
  clip('bell_01', at.end + 1.816, 0.055, 0.862, -0.519)
}
const mixed = new Float32Array(n * 2)
let peak = 0,
  rms = 0
for (let j = 0; j < n; j++)
  for (const [side, ch] of [l, r].entries()) {
    const value = 0.874 * Math.tanh(1.5 * ch[j]) * frac((n - j) / 24000)
    peak = Math.max(peak, Math.abs(value))
    rms += value * value
    mixed[j * 2 + side] = value
  }
console.log('seconds', total, 'peak', peak, 'rms', 10 * Math.log10(rms / n / 2))
writeFileSync(home + '/stereo.f32', new Uint8Array(mixed.buffer))
if (!process.argv.includes('--audio-only')) {
  mkdirSync('dist', { recursive: true })
  run(
    '-framerate',
    String(fps),
    '-start_number',
    '0',
    '-i',
    home + '/%05d.jpg',
    '-f',
    'f32le',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-i',
    home + '/stereo.f32',
    '-c:v',
    'libx264',
    '-crf',
    '18',
    '-preset',
    'medium',
    '-threads',
    '5',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-metadata',
    pursuit
      ? 'title=失频 2.3 · 追逐与退避'
      : edition
        ? 'title=失频 2.2 · 十层引擎实景'
        : night
          ? 'title=失频 2.1 · 四关引擎实景'
          : 'title=失频 · 十层引擎实景',
    '-movflags',
    '+faststart',
    '-metadata',
    'comment=In-engine cinematography. Music by Kevin MacLeod (incompetech.com), Long Note Two and The Hive (CC BY 4.0). Backrooms community texts CC BY-SA 3.0. See CREDITS.md.',
    '-t',
    String(total),
    pursuit
      ? 'dist/失频-2.3-追逐实机片段.mp4'
      : edition
        ? 'dist/失频-2.2-十层实机片段.mp4'
        : night
          ? 'dist/失频-2.1-四关实机片段.mp4'
          : 'dist/失频-十层实机片段.mp4',
  )
}
