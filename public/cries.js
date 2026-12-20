// 基频、嘶叫顶音、时长、喉振、环境叠音、叠音速率。每层仅合成一次。
const voices = [
  [94, 344, 0.93, 28, 'metal', 0.61],
  [151, 514, 1.08, 44, 'wail', 0.77],
  [74, 208, 1.21, 17, 'water', 0.63],
  [57, 264, 0.89, 39, 'motor', 1.15],
  [83, 307, 1.17, 41, 'hide', 0.56],
  [185, 563, 0.92, 24, 'tape', 0.74],
  [288, 746, 0.78, 14, 'voice', 1.2],
  [234, 652, 1.05, 61, 'noise', 1.48],
  [143, 482, 1.24, 9, 'wood', 0.56],
  [86, 326, 1.13, 33, 'voice', 0.48],
]
export function throat(index, rate) {
  const [root, peak, duration, flutter] = voices[index]
  const pcm = new Float32Array(Math.round(rate * duration))
  let phase = 0,
    breath = 0
  const tau = 2 * Math.PI
  for (let i = 0; i < pcm.length; i++) {
    const x = i / pcm.length,
      t = i / rate
    const pitch = root + (peak - root) * Math.min(1, x * 6) * Math.pow(1 - x, 1.7)
    phase += (tau * pitch * (1 + 0.065 * Math.sin(t * 47) + 0.037 * Math.sin(t * flutter * tau))) / rate
    const rasp = Math.sin(t * flutter * tau + 0.31 * Math.sin(phase * 0.5))
    breath = breath * 0.68 + (Math.random() - 0.5) * 0.55
    const vibrating =
      Math.sin(phase + 0.45 * Math.sin(phase * 0.5)) +
      Math.sin(phase * 2.013) * 0.42 +
      Math.sin(phase * 3.98) * 0.28
    const envelope = Math.min(1, x * 35) * Math.pow(1 - x, 0.82) * (0.72 + 0.28 * rasp)
    pcm[i] = Math.tanh(vibrating * 0.94 + breath * 1.7 + Math.sin(phase * 0.5) * 0.8) * envelope
  }
  return pcm
}
export function cry(sound, index, pan, gain) {
  const [, , , , layer, rate] = voices[index]
  const key = 'cry' + index
  const shift = 0.97 + Math.random() * 0.06
  sound.play(key, gain * 0.74, shift, pan)
  sound.play(layer, gain * 0.58, rate * shift, pan, 0.035, 0.86)
  sound.play(key, gain * 0.21, 0.69 * shift, pan * 0.68, index === 9 ? 0.34 : 0.123)
}
export function hearCry(sound, map, p, actor, i, t, pan, distance, visible) {
  if (actor.cryAt == null || actor.cryAt === sound.cries[i] || t - actor.cryAt > 0.65) return
  sound.cries[i] = actor.cryAt
  const chased = actor.cryTarget === p.id
  if (!chased && distance > 21) return
  const gain = ((chased ? 1 : 0.57) * (visible ? 1 : 0.48)) / (1 + distance * 0.047)
  cry(sound, map.idx, pan, gain)
  if (chased && !sound.speech)
    sound.subtitle?.('［' + (pan < -0.38 ? '左侧' : pan > 0.38 ? '右侧' : '近处') + '传来一声尖啸］')
}
