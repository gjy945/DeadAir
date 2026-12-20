// 一帧 20 ms。跨线程传输完整的单声道采样，不把本地麦克风混回扬声器。
class VoiceCapture extends AudioWorkletProcessor {
  frame = new Float32Array(960)
  used = 0
  process(inputs) {
    const mono = inputs[0]?.[0]
    if (mono)
      for (const sample of mono) {
        this.frame[this.used++] = sample
        if (this.used === 960) {
          this.port.postMessage(this.frame, [this.frame.buffer])
          this.frame = new Float32Array(960)
          this.used = 0
        }
      }
    return true
  }
}
registerProcessor('voice-capture', VoiceCapture)
