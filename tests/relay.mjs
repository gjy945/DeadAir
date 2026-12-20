import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
import { plugs } from './plug.mjs'
import { layout } from '../public/levels.js'
import { sequence } from '../public/story.js'
import { lineCaption, soundNames, switchboard } from '../public/relay.js'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, args: rendererFlags() })
try {
  const dir = process.env.SHOT_DIR || '.work/relay'
  mkdirSync(dir, { recursive: true })
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const nonce = 104735,
    order = sequence(nonce),
    o = layout(0).zones[0].sites[order[2]]
  const profile = {
    level: 0,
    playing: true,
    name: '接线员',
    save: {
      rev: 4,
      level: 0,
      stage: 0,
      done: [1],
      field: { used: order.slice(0, 2) },
      nonce,
      power: [0, 1, 0, 0],
      clocks: [2, 3, 12],
      anchor: o.id,
    },
  }
  await p.goto('http://127.0.0.1:' + server.address().port + '/')
  await p.evaluate((v) => localStorage.setItem('da.record', JSON.stringify(v)), profile)
  await p.reload()
  const click = (k) =>
    p
      .locator('[data-a="' + k + '"]:visible')
      .first()
      .click()
  const key = (k) => p.keyboard.press(k)
  const wait = async (f) => {
    for (let i = 0; i < 160; i++) {
      if (f()) return
      await p.waitForTimeout(45)
    }
    throw Error('等待超时 ' + String(f) + ' ' + errors.join(','))
  }
  await p.evaluate(async () => {
    const { Sound } = await import('/audio.js')
    const orig = Sound.prototype.trace
    window.traces = []
    Sound.prototype.trace = function (...args) {
      orig.apply(this, args)
      window.traces.push(
        this.traceSources.map((src) => {
          const pcm = src.buffer.getChannelData(0)
          return pcm.some((x) => Math.abs(x) > 0.015)
        }),
      )
    }
  })
  let game
  async function enter() {
    await click('resume')
    await p.locator('#enter:enabled').click()
    await wait(() => [...rooms.values()].some((r) => r.game !== game && r.game.players[0].ready))
    game = [...rooms.values()].find((r) => r.game !== game && r.game.players[0].ready).game
    game.sleep = game.spareUntil = 1000
    const a = game.players[0]
    const yaw = Math.atan2(a.x - o.x, a.z - o.z)
    if (!(await p.evaluate(() => !!document.pointerLockElement))) await p.locator('#view').click()
    await p.evaluate(
      (dx) => {
        while (dx) {
          const n = Math.max(-100, Math.min(100, dx))
          document.dispatchEvent(new MouseEvent('mousemove', { movementX: n }))
          dx -= n
        }
      },
      Math.round((a.yaw - yaw) / 0.0022),
    )
    await p.waitForFunction((s) => document.querySelector('#reticle').dataset.target === s, o.s)
    await key('f')
    await p.locator('.patchbox').waitFor()
  }
  await enter()
  const src = switchboard(nonce).sources
  for (let i = 0; i < 5; i++) {
    if (i % 2) await click('ear' + i)
    else await key('abcde'[i])
    assert.ok((await p.locator('#wireNote').innerText()).includes(soundNames[src[i]]))
  }
  await key('h')
  assert.equal(await p.locator('#wireNote').textContent(), lineCaption(nonce))
  const audio = await p.evaluate(() => window.traces)
  assert.equal(audio.length, 6)
  assert.ok(audio.flat().every(Boolean) && audio.at(-1).length === 3)
  const [first, second, third] = plugs(nonce)
  const push = async (k) => click(String(k + 1))
  const pins = () => game.state.field.plugs
  await push(second)
  await push(first)
  await push(third)
  await wait(() => pins()?.length === 3)
  await click('fire')
  await wait(() => game.alert > 0 && !pins().length)
  assert.equal(game.state.stage, 0)
  await push(first)
  await wait(() => pins().length === 1)
  await key('Escape')
  await p.waitForTimeout(360)
  await key('p')
  await click('leave')
  await enter()
  assert.deepEqual(pins(), [first])
  await key('Backspace')
  await wait(() => pins().length === 0)
  await push(first)
  await key(String(second + 1))
  await push(third)
  await wait(() => pins().length === 3)
  await p.waitForTimeout(650)
  await p.screenshot({ path: dir + '/relay.jpg', quality: 95 })
  await key('Space')
  await wait(() => game.state.stage === 1)
  await p.locator('#overlay').waitFor({ state: 'hidden' })
  assert.deepEqual(errors, [])
  console.log('查线台：五路声音、原带重放、混合输入、串线报警、存档恢复、拔线、转接全部通过')
} finally {
  await browser.close()
  for (const ws of wss.clients) ws.terminate()
  wss.close()
  server.closeAllConnections()
  server.close()
}
