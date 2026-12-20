import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { score, trackName } from '../public/score.js'
import { chrome } from './graphics.mjs'
const game = serve(0, '127.0.0.1')
await once(game.server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox', '--disable-gpu'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:' + game.server.address().port + '/')
  await page.evaluate(async () => {
    const { Sound } = await import('/audio.js')
    const orig = Sound.prototype.start
    Sound.prototype.start = function () {
      orig.call(this)
      if (window.mix) return
      window.mix = this
      window.meter = this.ctx.createAnalyser()
      this.musicGain.connect(window.meter)
    }
  })
  await page.locator('[data-a=settings]').click()
  await page.evaluate(async () => {
    const s = window.mix
    await s.loaded
    // 连续点选录音会触发前一段的 onended，不应让旧回调关闭新的对白。
    for (const [prefix, count] of [
      ['call', 6],
      ['log', 10],
    ]) {
      for (let i = 1; i <= count; i++) {
        const key = prefix + i
        s.speak(key)
        const current = s.speech
        if (!current || !s.speechBed || current.buffer !== s.buffers[key]) throw Error(key + ' 未正常播放')
        const samples = current.buffer.getChannelData(0)
        let power = 0
        for (const x of samples) power += x * x
        if (current.buffer.duration < 3 || Math.sqrt(power / samples.length) < 0.01)
          throw Error(key + ' 过短或过轻')
        await new Promise((r) => setTimeout(r, 45))
        if (s.speech !== current) throw Error(key + ' 被旧录音截断')
      }
    }
    s.trace([0, 2, 3])
    if (s.speech || s.speechBed || s.traceSources.length !== 4) throw Error('重听线索未能停止对白或底噪')
    s.stopTrace()
    s.clueUntil = 0
  })
  console.log('16 段对白的解码、电平、切换与重听线索通过')
  const sample = () =>
    page.evaluate(async () => {
      const data = new Float32Array(window.meter.fftSize)
      let total = 0
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => setTimeout(r, 54))
        window.meter.getFloatTimeDomainData(data)
        for (const x of data) total += x * x
      }
      return Math.sqrt(total / data.length / 8)
    })
  for (const [i, [level, name]] of score.entries()) {
    await page.selectOption('#audition', String(i))
    await page.waitForFunction(
      (file) => window.mix.music.currentSrc.endsWith(file) && window.mix.music.currentTime > 1.35,
      trackName(i) + '.mp3',
    )
    const rms = await sample()
    assert.ok(rms > 0.012 && rms < 0.4)
    console.log('Level', level, name, 'RMS', rms.toFixed(3))
  }
  await page.evaluate(() => {
    const s = window.mix
    s.actionSound({ idx: 7 }, {}, 1, () => false, { field: { reply: { at: 0 } } })
    if (s.duck !== 0.35) throw Error('敲门时音乐没有降低')
    s.actionSound({ idx: 7 }, {}, 6, () => false, { field: {} })
    if (s.duck !== 1) throw Error('音乐没有恢复')
    s.speech = { stop() {} }
    s.actionSound({ idx: 7 }, {}, 8, () => false, { field: {} })
    if (s.duck !== 0.35) throw Error('录音时没有降低音乐')
    s.speech = null
    s.actionSound({ idx: 7 }, { chased: true }, 9, () => false, { field: {} })
    s.actionSound({ idx: 7 }, { chased: true }, 10, () => false, { field: {} })
  })
  const slider = page.locator('[data-setting=music]')
  await slider.press('Home')
  await page.waitForTimeout(890)
  assert.ok((await sample()) < 0.0005)
  await slider.press('End')
  assert.ok((await sample()) > 0.01)
  await page.locator('#overlay [data-a=back]').last().click()
  await page.waitForFunction(() => window.mix.music.currentSrc.endsWith('long-note-two.mp3'))
  assert.deepEqual(errors, [])
  console.log('试听、线索让音、追击、静音、恢复与返回通过')
} finally {
  await browser.close()
  game.server.closeAllConnections()
  game.server.close()
}
