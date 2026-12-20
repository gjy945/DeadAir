// 将每层的主题离线渲染为立体声。尾响环绕至开头，不在游戏线程合成整首曲目。
import { execFileSync } from 'node:child_process'
import { score, trackName } from '../public/score.js'
const rate = 32000,
  table = new Float32Array(65536)
for (let i = 0; i < table.length; i++) table[i] = Math.sin((i * Math.PI) / 32768)
const sin = (x) => table[x & 65535]
for (const [idx, [, title, key, bpm, bar, bass, line]] of score.entries()) {
  const beat = 60 / bpm,
    count = Math.round(beat * bar * 32 * rate)
  const data = new Float32Array(count * 2)
  function note(at, midi, beats, gain, pan, kind) {
    let phase = 0
    const freq = (440 * 2 ** ((midi - 69) / 12) * 65536) / rate
    const first = Math.round(at * beat * rate),
      duration = Math.round(beats * beat * rate)
    // 弓弦起音全部用渐强，叠加低八度、微分音拍频和带通摩擦声。
    const bow = kind === 'bow',
      low = kind === 'bass',
      wind = kind === 'choir',
      motor = kind === 'motor'
    const a = Math.sqrt(1 - pan) * gain,
      b = Math.sqrt(1 + pan) * gain
    let state = first + idx * 1709 + 1357,
      lp = 0,
      bp = 0
    const cutoff = 0.055 + idx * 0.009
    for (let i = 0; i < duration; i++) {
      const x = i / duration
      const trem = sin(i * (motor ? 15 : 8.43) + first)
      const drift = sin(i * 1.64 + first)
      phase += freq * (1 + 0.0023 * trem + 0.0039 * drift + (wind ? 0.011 * (1 - x) : 0))
      const curve = sin(x * 32768)
      const amp = (motor ? curve * curve : curve) * (0.91 + 0.09 * drift)
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      lp += cutoff * bp
      bp += cutoff * (state / 2147483648 - 1 - lp - 0.18 * bp)
      let v = sin(phase)
      if (bow)
        v +=
          0.6 * sin(phase * 1.009) +
          0.43 * sin(phase * 2.011) +
          0.25 * sin(phase * 3) +
          0.12 * sin(phase * 5.027) +
          bp * 0.12
      else if (low) v += 0.54 * sin(phase * 2) + 0.27 * sin(phase * 2.994) + 0.26 * sin(phase * 0.501)
      else if (wind) v = 0.59 * v + 0.4 * sin(phase * 0.993) + 0.28 * sin(phase * 1.997) + 0.58 * bp
      else
        v = (0.7 * v + 0.47 * sin(phase * 1.49) + 0.32 * sin(phase * 2.006) + bp * 0.8) * (0.82 + 0.18 * trem)
      const n = 2 * ((first + i) % count)
      data[n] += a * v * amp
      data[n + 1] += b * v * amp
    }
  }
  const solo = [0, 1, 3, 6, 7].includes(idx) ? 'bow' : 'choir'
  for (let m = 0; m < 32; m++) {
    const at = m * bar,
      r = bass[m % 8],
      part = Math.floor(m / 8)
    note(at, key + r - 12, bar * 1.8, 0.182, 0, 'bass')
    note(at, key + r, bar * 1.65, 0.108, -0.49, 'bow')
    note(at + 0.09, key + 7 + (r === 1 ? -1 : 0), bar * 1.72, 0.078, 0.51, 'bow')
    if (m % 2 === 0) {
      for (const [j, [offset, tone]] of line.entries()) {
        if (part === 1 && j % 2 === 1) continue
        const n = tone + (part === 2 && j % 3 === 1 ? 5 : 0) + (m % 8 === 6 && j > 2 ? -2 : 0)
        note(at + offset, key + n - 12, 2.95, 0.117 * (j === 0 ? 1 : 0.71), 0.38 * sin(j * 15893), solo)
        if (part === 3 || idx === 2 || idx === 7) note(at + offset + 0.73, key + n, 3.95, 0.039, -0.42, 'choir')
      }
    }
    if ([1, 3, 4, 6].includes(idx)) {
      const pattern = [
        [0, 1.5, 2, 3.5],
        [0, 2, 2.5],
        [0, 0.38, 2, 2.4],
        [0, 1.5, 3, 4],
      ]
      for (const ofs of pattern[[1, 3, 4, 6].indexOf(idx)])
        note(at + ofs, key + r - 5, 0.8, 0.113, 0.17, 'motor')
    }
    if ([7, 8].includes(idx))
      for (const step of [1, 2]) {
        note(at + step, key + r + 7, 1.6, 0.061, 0.24, 'bow')
        note(at + step + 0.027, key + r + 3, 1.7, 0.057, -0.21, 'bow')
      }
    if (part === 2 || m % 8 === 7) note(at + bar * 0.4, key + r + 13, bar * 1.9, 0.055, 0.36, 'choir')
  }
  // 两侧早期反射与暗色延迟，使用循环缓冲消除段尾静音。
  for (const [delay, mix] of [
    [0.113, 0.22],
    [0.217, 0.21],
    [0.346, 0.19],
    [0.529, 0.28],
    [0.891, 0.22],
    [1.33, 0.16],
    [1.87, 0.13],
  ]) {
    const offset = Math.round(delay * rate) * 2
    const copy = data.slice()
    let left = 0,
      right = 0
    for (let i = 0; i < data.length; i += 2) {
      const n = (i + data.length - offset) % data.length
      left += 0.32 * (copy[n + 1] - left)
      right += 0.31 * (copy[n] - right)
      data[i] += left * mix
      data[i + 1] += right * mix
    }
  }
  let power = 0
  for (const x of data) power += x * x
  const gain = 0.143 / Math.sqrt(power / data.length)
  for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i] * gain)
  execFileSync(
    process.env.FFMPEG || 'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'f32le',
      '-ar',
      String(rate),
      '-ac',
      '2',
      '-i',
      'pipe:0',
      '-codec:a',
      'libmp3lame',
      '-b:a',
      '128k',
      '-metadata',
      'title=' + title,
      '-metadata',
      'artist=Dead Air',
      'public/audio/' + trackName(idx) + '.mp3',
    ],
    { input: Buffer.from(data.buffer) },
  )
  console.log(trackName(idx), title, Math.round(count / rate))
}
