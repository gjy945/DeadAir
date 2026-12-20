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

// 追踪中的喉音与发现时的短啸独立。每个声源只有一个循环，方位和音量跟着实体移动。
const throats = { 0: [58, 23], 1: [79, 37], 4: [49, 31], 6: [137, 19], 9: [64, 27] }
export function growl(index, rate) {
  if (!throats[index]) return
  const [base, flutter] = throats[index],
    tau = 2 * Math.PI
  const pcm = new Float32Array(4 * rate)
  let noise = 0
  for (let i = 0; i < pcm.length; i++) {
    const t = (tau * i) / pcm.length
    const breath = 0.63 + 0.23 * Math.cos(3 * t) + 0.12 * Math.sin(5 * t)
    const a = 4 * base * t + 10 * Math.sin(t) + 5 * Math.sin(4 * t) + 0.5 * Math.sin(4 * flutter * t)
    noise = 0.83 * noise + 0.27 * (Math.random() - 0.5)
    const vocal =
      Math.sin(a) +
      0.63 * Math.sin(2 * a + 0.7 * Math.sin(5 * t)) +
      0.36 * Math.sin(5 * a) +
      0.41 * Math.sin(a * 0.5)
    pcm[i] =
      breath * (0.72 + 0.24 * Math.sin(4 * flutter * t)) * Math.tanh(vocal + noise * 3 * Math.sin(t * 0.5) ** 2)
  }
  return pcm
}
export function stopRoar(bus, i) {
  const v = bus.roars[i]
  if (!v) return
  const t = bus.ctx.currentTime
  v.gain.gain.setTargetAtTime(0, t, 0.024)
  v.src.stop(t + 0.14)
  delete bus.roars[i]
}
export function pursue(bus, i, actor, t, dist, pan, open) {
  const buffer = bus.buffers['growl' + bus.index]
  if (
    !buffer ||
    !actor?.active ||
    actor.mode !== 'hunt' ||
    actor.cryTarget !== actor.pursuing ||
    actor.cryAt == null ||
    dist >= 27
  )
    return stopRoar(bus, i)
  const a = bus.ctx,
    now = a.currentTime
  let v = bus.roars[i]
  if (!v) {
    const src = a.createBufferSource(),
      gain = a.createGain(),
      stereo = a.createStereoPanner()
    src.buffer = buffer
    src.loop = true
    gain.gain.value = 0
    src.connect(gain).connect(stereo).connect(bus.out)
    src.start(now, (i * 0.91) % 4)
    v = bus.roars[i] = { src, gain, stereo }
  }
  const weight = ((open ? 1 : 0.3) * Math.min(1, (27 - dist) / 6)) / (1 + dist * 0.16)
  v.gain.gain.setTargetAtTime((t - actor.cryAt < 0.5 ? 0.11 : 0.44) * weight, now, 0.09)
  v.stereo.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.052)
  v.src.playbackRate.setTargetAtTime(0.81 + 0.23 * weight + 0.05 * Math.sin(t * 2.1 + i), now, 0.18)
}
