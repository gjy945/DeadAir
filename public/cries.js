// 每个实体的第一声都是独立外部采样。切换远近只调整空间混音。
export const callsigns = [
  ['电缆扭响', 'metal', 0.86],
  ['猎犬吠叫', 'snort', 0.95],
  ['水下呛咳', 'water', 0.82],
  ['引擎嘶吼', 'clank', 0.87],
  ['重叠的咆哮', 'bones', 0.94],
  ['纸页嘶鸣', 'page', 0.8],
  ['笑声', 'ghost', 0.94],
  ['虫群尖鸣', 'wing', 1.08],
  ['舞台尖叫', 'woodFoot', 0.92],
  ['喉音回响', 'breath', 0.76],
  ['库房里的重吼', 'bones', 0.79],
  ['窗后的呜咽', 'breath', 0.89],
]
export const sustained = new Set([0, 1, 4, 6, 9, 10])
export function cry(sound, index, pan, gain) {
  const [, layer, rate] = callsigns[index]
  sound.play('cry' + index, gain * 0.83, rate, pan)
  sound.play(layer, gain * 0.48, 1, pan, 0.074, 0.82, true)
}
export function hearCry(sound, map, p, actor, i, t, pan, distance, visible) {
  if (actor.cryAt == null || actor.cryAt === sound.cries[i] || t - actor.cryAt > 0.65) return
  sound.cries[i] = actor.cryAt
  const chased = actor.cryTarget === p.id
  if (!chased && distance > 21) return
  const gain = ((chased ? 1 : 0.57) * (visible ? 1 : 0.48)) / (1 + distance * 0.047)
  cry(sound, map.l?.actor ?? map.episode ?? map.idx, pan, gain)
  if (chased && !sound.speech)
    sound.subtitle?.(
      '［' +
        (pan < -0.38 ? '左侧' : pan > 0.38 ? '右侧' : '近处') +
        '传来' +
        callsigns[map.l?.actor ?? map.episode ?? map.idx][0] +
        '］',
    )
}

// 追踪中的喉音与发现时的短啸独立。每个声源只有一个循环，方位和音量跟着实体移动。
export function stopRoar(bus, i) {
  const v = bus.roars[i]
  if (!v) return
  const t = bus.ctx.currentTime
  v.gain.gain.setTargetAtTime(0, t, 0.024)
  v.src.stop(t + 0.14)
  delete bus.roars[i]
}
export function pursue(bus, i, actor, t, dist, pan, open) {
  const buffer = bus.buffers['growl' + ([12, 13].includes(bus.index) ? 1 : bus.index)]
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
    src.start(now, (i * 0.91) % (buffer.duration || 1))
    v = bus.roars[i] = { src, gain, stereo }
  }
  const weight = ((open ? 1 : 0.3) * Math.min(1, (27 - dist) / 6)) / (1 + dist * 0.16)
  v.gain.gain.setTargetAtTime((t - actor.cryAt < 0.5 ? 0.11 : 0.44) * weight, now, 0.09)
  v.stereo.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.052)
  v.src.playbackRate.setTargetAtTime(0.92 + 0.11 * weight, now, 0.18)
}
