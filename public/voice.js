import { label as bindLabel } from './bindings.js'
const codec = { codec: 'opus', sampleRate: 48000, numberOfChannels: 1 }
export class Voice {
  constructor(opt, notify, indicator) {
    this.opt = opt
    this.notify = notify
    this.indicator = indicator
    this.incoming = new Map()
    this.serial = 0
    this.lastMeter = 0
  }
  join(m, url) {
    this.leave()
    this.solo = m.solo
    this.account = m
    this.url = url
    if (!m.solo && m.ticket && window.AudioDecoder) this.connect()
  }
  connect() {
    const { ticket, id, code } = this.account
    const ws = (this.socket = new WebSocket(this.url))
    ws.binaryType = 'arraybuffer'
    ws.onopen = () => ws.send(JSON.stringify({ type: 'radio', ticket, id, code }))
    ws.onmessage = (e) => {
      if (this.socket !== ws) return
      if (typeof e.data === 'string') {
        this.ready = JSON.parse(e.data).type === 'listening'
        return
      }
      if (e.data.byteLength <= 4 || e.data.byteLength > 516 || !this.opt.voiceVolume || !this.opt.volume) return
      const sender = new DataView(e.data).getUint32(0, true)
      this.play(sender, new Uint8Array(e.data, 4))
    }
    ws.onclose = () => {
      if (this.socket !== ws) return
      const lost = this.ready
      this.stop()
      this.ready = false
      this.socket = null
      if (lost) this.notify('语音断开，正在重连。文字和游戏仍可用。')
      this.retry = setTimeout(() => this.connect(), 2500)
    }
  }
  context() {
    if (!this.ctx) {
      this.ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' })
      this.volume = this.ctx.createGain()
      this.volume.connect(this.ctx.destination)
      this.settings()
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    return this.ctx
  }
  settings() {
    if (this.volume) this.volume.gain.value = (this.opt.volume * this.opt.voiceVolume) / 10000
    if (this.wanted && this.opt.voiceMode !== this.mode) this.stop()
  }
  play(id, packet) {
    const ctx = this.context()
    let stream = this.incoming.get(id)
    if (!stream) {
      stream = { end: 0, stamp: 0 }
      const close = () => {
        if (this.incoming.get(id) === stream) this.incoming.delete(id)
      }
      stream.decoder = new AudioDecoder({
        error: close,
        output: (frame) => {
          try {
            if (this.incoming.get(id) !== stream || frame.numberOfFrames > 5760) return
            const now = ctx.currentTime
            // 只保留短暂的语音预缓冲。迟到的 TCP 突发包不能越积越长。
            if (stream.end > now + 0.16) return
            const sound = ctx.createBuffer(1, frame.numberOfFrames, frame.sampleRate)
            frame.copyTo(sound.getChannelData(0), { planeIndex: 0, format: 'f32-planar' })
            const source = ctx.createBufferSource()
            source.buffer = sound
            source.connect(this.volume)
            if (stream.end < now + 0.004) stream.end = now + 0.047
            source.start(stream.end)
            stream.end += sound.duration
            this.indicator(id, true)
          } finally {
            frame.close()
          }
        },
      })
      stream.decoder.configure(codec)
      this.incoming.set(id, stream)
    }
    if (stream.decoder.decodeQueueSize < 6)
      stream.decoder.decode(
        new EncodedAudioChunk({ type: 'key', timestamp: stream.stamp++ * 20000, data: packet }),
      )
  }
  roster(players) {
    for (const [id, stream] of this.incoming)
      if (!players.some((q) => q.id === id)) {
        if (stream.decoder.state !== 'closed') stream.decoder.close()
        this.incoming.delete(id)
      }
  }
  press() {
    if (this.opt.voiceMode === 2) {
      this.notify('麦克风已禁用，可在设置中开启。')
      return
    }
    if (this.wanted) {
      if (this.mode === 1) this.stop()
      return
    }
    if (
      !window.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia ||
      !window.AudioWorkletNode ||
      (!this.solo && (!window.AudioEncoder || !window.AudioDecoder))
    ) {
      this.notify('请用本机 EXE 进入房间，浏览器远程 HTTP 地址无法使用麦克风。')
      return
    }
    if (!this.solo && !this.ready) {
      this.notify('语音线路尚未接通，请确认房主和队友版本一致。')
      return
    }
    this.mode = this.opt.voiceMode
    this.wanted = true
    const n = ++this.serial
    this.indicator(0, '正在接通麦克风…')
    this.start(n).catch((e) => {
      if (n !== this.serial) return
      this.stop()
      this.notify(
        e.name === 'NotAllowedError'
          ? '麦克风权限被拒绝，请检查系统和浏览器权限。'
          : '无法打开麦克风，请检查录音设备与占用情况。',
      )
    })
  }
  release() {
    if (this.mode === 0) this.stop()
  }
  async start(n) {
    const ctx = this.context()
    const media = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    })
    if (n !== this.serial) {
      media.getTracks().forEach((t) => t.stop())
      return
    }
    this.media = media
    media.getAudioTracks()[0].onended = () => {
      if (n === this.serial) {
        this.stop()
        this.notify('录音设备已断开。')
      }
    }
    this.worklet ??= ctx.audioWorklet.addModule('/voice-worklet.js').catch((e) => {
      if (this.ctx === ctx) this.worklet = null
      throw e
    })
    await this.worklet
    if (n !== this.serial) return
    if (!this.solo) {
      this.encoder = new AudioEncoder({
        output: (chunk) => {
          if (
            n !== this.serial ||
            !this.ready ||
            this.socket?.readyState !== 1 ||
            this.socket.bufferedAmount > 512
          )
            return
          const bytes = new Uint8Array(chunk.byteLength)
          chunk.copyTo(bytes)
          this.socket.send(bytes)
        },
        error: () => {
          if (n === this.serial) {
            this.stop()
            this.notify('麦克风编码失败。')
          }
        },
      })
      this.encoder.configure({ ...codec, bitrate: 24000 })
    }
    let stamp = 0,
      tail = 0
    this.capture = new AudioWorkletNode(ctx, 'voice-capture', { channelCount: 1, channelCountMode: 'explicit' })
    this.capture.port.onmessage = ({ data }) => {
      if (n !== this.serial) return
      let sum = 0
      for (const f of data) sum += f * f
      const rms = Math.sqrt(sum / data.length)
      const now = performance.now()
      if (now - this.lastMeter > 75) {
        this.lastMeter = now
        const bars = Math.min(8, Math.round(Math.sqrt(rms) * 19))
        this.indicator(
          0,
          (this.solo ? '本机试麦' : '队伍通话') +
            '　' +
            '▮'.repeat(bars) +
            '·'.repeat(8 - bars) +
            (this.mode === 1 ? `　${bindLabel('KeyV')} 关闭` : `　松开 ${bindLabel('KeyV')} 关闭`),
        )
      }
      if (rms > 0.006) tail = 16
      if (this.solo || tail-- <= 0 || this.encoder.encodeQueueSize > 3) return
      const frame = new AudioData({
        format: 'f32',
        sampleRate: 48000,
        numberOfFrames: 960,
        numberOfChannels: 1,
        timestamp: stamp++ * 20000,
        data,
      })
      this.encoder.encode(frame)
      frame.close()
    }
    this.source = ctx.createMediaStreamSource(media)
    this.source.connect(this.capture).connect(ctx.destination)
  }
  stop() {
    this.serial++
    this.wanted = false
    this.media?.getTracks().forEach((t) => t.stop())
    if (this.capture) {
      this.capture.port.close()
      this.capture.disconnect()
    }
    this.source?.disconnect()
    if (this.encoder && this.encoder.state !== 'closed') this.encoder.close()
    this.capture = this.encoder = this.media = this.source = null
    this.indicator(0, '')
  }
  leave() {
    this.stop()
    clearTimeout(this.retry)
    this.socket?.close()
    this.account = this.socket = null
    this.ready = false
    this.worklet = null
    this.roster([])
    this.ctx?.close().catch(() => {})
    this.ctx = this.volume = null
  }
}
