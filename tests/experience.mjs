import { chromium } from 'playwright-core'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const dir = process.env.SHOT_DIR || '.work/v24/live'
mkdirSync(dir, { recursive: true })
const { server, wss, rooms } = serve(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, headless: true, args: rendererFlags() })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errs = []
  p.on('pageerror', (e) => {
    if (!errs.length) console.log(e.stack)
    errs.push(e.message)
  })
  await p.addInitScript(() => {
    localStorage.setItem('da.settings', JSON.stringify({ quality: 1, motion: true }))
    const old = AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource = function (el) {
      const src = old.call(this, el)
      window.bgm = el
      window.analyser = this.createAnalyser()
      src.connect(window.analyser)
      return src
    }
  })
  await p.goto('http://127.0.0.1:' + server.address().port + '/')
  const wait = async (f) => {
    for (let i = 0; i < 90; i++) {
      if (f()) return
      await p.waitForTimeout(50)
    }
    throw Error('等待 ' + f)
  }
  const shot = async (name) => {
    await p.waitForTimeout(260)
    await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 94 })
  }
  const proof = await p.evaluate(async () => {
    const { printOrder } = await import('/notices.js'),
      { layout } = await import('/levels.js')
    const proof = document.createElement('canvas')
    proof.width = 1440
    proof.height = 1170
    const c = proof.getContext('2d')
    for (let i = 0; i < 10; i++) {
      const map = layout(i)
      for (let j = 0; j < 4; j++) {
        const n = i * 4 + j
        c.drawImage(printOrder(map, j - 1), (n % 8) * 180, Math.floor(n / 8) * 234, 180, 234)
      }
    }
    return proof.toDataURL('image/jpeg', 0.93)
  })
  const { writeFileSync } = await import('node:fs')
  writeFileSync(dir + '/clues.jpg', Buffer.from(proof.split(',')[1], 'base64'))
  await shot('home')
  await p.locator('#buttons [data-a=quit]').click()
  await p.locator('[data-a=cancel]').click()
  await p.evaluate(async () => {
    const { World } = await import('/world.js')
    const draw = World.prototype.draw
    const { Sound } = await import('/audio.js')
    const play = Sound.prototype.play
    window.shoes = 0
    window.calls = 0
    window.stomps = 0
    Sound.prototype.play = function (...args) {
      const src = play.apply(this, args)
      if (args[7] && src) window.shoes++
      window.bus = this
      if (args[0] === 'cry0' && src) window.calls++
      if (args[0] === 'stomp' && args[5] === 0.18 && src) window.stomps++
      return src
    }
    window.travel = []
    World.prototype.draw = function (player, state, t, dt, ...rest) {
      window.travel.push([player.x, player.z, player.lift, dt, player.gait, t])
      return draw.call(this, player, state, t, dt, ...rest)
    }
  })
  await p.locator('[data-a=new]').click()
  await p.locator('#enter:enabled').click()
  const g = [...rooms.values()][0].game,
    a = g.players[0]
  await wait(() => a.ready)
  await p.waitForTimeout(480)
  await shot('intro')
  await p.keyboard.press('f')
  await wait(() => a.gesture?.kind === 'pick')
  assert.equal(a.bag[0], null)
  await wait(() => a.bag[0] === 'lamp')
  await p.waitForTimeout(620)
  await p.mouse.down({ button: 'right' })
  await p.mouse.up({ button: 'right' })
  await wait(() => a.light)
  await shot('light')
  await p.keyboard.down('ArrowDown')
  await wait(() => a.pitch < -1.31)
  await p.keyboard.up('ArrowDown')
  await shot('lookdown')
  await p.keyboard.press('b')
  await p.locator('.kit').first().waitFor()
  await shot('bag')
  await p.locator('.kit [data-a="0"]').click()
  await p.keyboard.press('2')
  await wait(() => a.bag[1] === 'lamp' && !a.light)
  await p.keyboard.press('b')
  await p.keyboard.press('2')
  await wait(() => a.slot === 1)
  await p.keyboard.down('Control')
  await wait(() => a.low)
  await p.keyboard.up('Control')
  await p.keyboard.down('q')
  await wait(() => a.lean < -0.6)
  await p.keyboard.up('q')
  await p.keyboard.down('e')
  await wait(() => a.lean > 0.6)
  await p.keyboard.up('e')
  await p.keyboard.press('Space')
  await wait(() => a.lift > 0.3)
  await wait(() => a.landings === 1)
  const before = await p.evaluate(() => window.travel.length)
  await p.keyboard.down('Shift')
  await p.keyboard.down('w')
  await p.waitForTimeout(780)
  await p.keyboard.press('Space')
  await p.waitForTimeout(580)
  await p.keyboard.up('w')
  const shoes = await p.evaluate(() => window.shoes)
  assert.ok(shoes >= 1)
  await p.waitForTimeout(470)
  await p.keyboard.up('Shift')
  assert.equal(await p.evaluate(() => window.shoes), shoes)
  console.log('松开方向键、仍按住 Shift，未产生新脚步', shoes)
  const frames = await p.evaluate((from) => window.travel.slice(from), before)
  const run = [],
    intervals = []
  let back = 0
  for (let i = 1; i < frames.length; i++) {
    const [x, z, , dt, gait] = frames[i]
    intervals.push(dt * 1000)
    if (gait !== 3 || frames[i - 1][4] !== 3) continue
    const dz = frames[i - 1][1] - z
    if (dz < -0.002) back++
    run.push(Math.hypot(x - frames[i - 1][0], dz) / dt)
  }
  console.log('单人直线冲刺', {
    frames: frames.length,
    back,
    speed: run.map((x) => +x.toFixed(2)).slice(0, 50),
    p95ms: intervals.sort((a, b) => a - b)[Math.floor(intervals.length * 0.95)],
  })
  assert.ok(run.length > 3 && back === 0)
  assert.ok(Math.hypot(a.x - frames.at(-1)[0], a.z - frames.at(-1)[1]) < 0.12)
  await p.keyboard.press('p')
  await p.locator('#overlay [data-a=quit]').waitFor()
  await shot('pause')
  await p.locator('#overlay [data-a=quit]').click()
  await p.locator('[data-a=cancel]').click()
  await p.locator('[data-a=continue]').click()
  const snd = await p.evaluate(() => {
    const data = new Float32Array(window.analyser.fftSize)
    window.analyser.getFloatTimeDomainData(data)
    return { time: window.bgm.currentTime, peak: Math.max(...data), state: window.analyser.context.state }
  })
  console.log('BGM', snd)
  assert.ok(snd.time > 0 && snd.peak > 0 && snd.state === 'running')
  // 用玩家刚刚穿过的直道检验服务器发现、快照和浏览器里的实际声音节点。
  a.immune = 0
  g.sleep = 0
  g.rest.clear()
  Object.assign(g.enemy, { x: a.x, z: a.z + 5.4, yaw: Math.PI, active: true })
  await p.waitForFunction(
    () => window.calls > 0 && window.stomps > 0 && window.bus.roars[0]?.src.loop === true,
    null,
    { timeout: 3800 },
  )
  const voice = await p.evaluate(() => {
    const meter = window.bus.ctx.createAnalyser()
    window.bus.roars[0].stereo.connect(meter)
    window.mouth = meter
    return { calls: window.calls, steps: window.stomps }
  })
  await p.waitForFunction(
    () => {
      const signal = new Float32Array(window.mouth.fftSize)
      window.mouth.getFloatTimeDomainData(signal)
      return signal.some((x) => Math.abs(x) > 0.005)
    },
    null,
    { timeout: 1800 },
  )
  a.hidden = 1
  await p.waitForFunction(() => !window.bus.roars[0], null, { timeout: 3900 })
  console.log('发现声、追击落脚、持续声源波形和搜查停吼通过', voice)
  assert.equal(errs.length, 0)
  console.log('拾取延迟、右键手电、低头、背包换位、切换、左右探头、蹲行与跳跃落地通过。')
} finally {
  await browser.close()
  for (const c of wss.clients) c.terminate()
  server.closeAllConnections()
  server.close()
}
