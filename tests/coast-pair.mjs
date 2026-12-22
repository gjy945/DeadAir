import { sites, place, pattern, channel, stationHz } from '../public/coast.js'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/coast', { recursive: true })
const browser = await chromium.launch({ executablePath: chrome, args: rendererFlags() })
const errors = []
const click = (p, key) => p.locator('[data-a="' + key + '"]').click()
const open = async (name) => {
  const p = await browser.newPage({ viewport: { width: 1152, height: 648 } })
  p.on('pageerror', (e) => {
    console.error(e.stack?.slice(0, 320))
    errors.push(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.setDefaultTimeout(60000)
  await p.goto(origin)
  await click(p, 'online')
  await p.fill('#name', name)
  return p
}
const until = async (fn) => {
  const deadline = Date.now() + 15000
  while (!fn()) {
    if (Date.now() > deadline) throw Error('超时 ' + fn.toString() + ' ' + errors)
    await new Promise((done) => setTimeout(done, 50))
  }
}
try {
  const a = await open('测绘员'),
    b = await open('领队')
  await a.selectOption('#start', '23')
  await click(a, 'host')
  await b.fill('#code', await a.locator('.roomno').textContent())
  await click(b, 'join')
  await b.locator('.roomno').waitFor()
  await click(a, 'go')
  await Promise.all(
    [a, b].map(async (p) => {
      await p.locator('#enter:enabled').click()
      await p.locator('#hud').waitFor({ state: 'visible' })
    }),
  )
  const g = [...rooms.values()][0].game
  const [first, second] = g.players

  const q = g.state.coast,
    s = g.state
  const stage = (p, n, x, z) =>
    Object.assign(p, place(sites[n].x + x, sites[n].z + z), {
      vy: 0,
      lift: 0,
      relocated: p.relocated + 1,
      yaw: 0,
    })
  const press = async (page, word) => {
    await page.locator('#verb').filter({ hasText: word }).waitFor({ state: 'visible', timeout: 20000 })
    await page.keyboard.press('f')
  }
  stage(first, 0, 0, 1.55)
  await press(a, '打开防水箱')
  await until(() => s.done.length === 1)
  assert.equal(q.carrier, first.id)
  stage(second, 2, 0, -4.5)
  await press(b, '推门')
  await until(() => g.map.openMask === 4)
  stage(first, 2, 0, -4.4)
  await press(a, '关门')
  await until(() => !g.map.openMask)
  await press(b, '推门')
  await until(() => g.map.openMask === 4)
  s.done = [1, 2]
  const k = channel(s.nonce)
  stage(second, 2, (1.5 - k) * 1.55, 3.4)
  await press(b, '收听 ' + stationHz[k])
  await until(() => s.done.length === 3)
  assert.equal(q.carrier, second.id)
  await b.keyboard.down('Tab')
  await b.getByText('退潮湾', { exact: true }).waitFor()
  await b.screenshot({ path: '.work/coast/chart.jpg' })
  await b.keyboard.up('Tab')
  s.done = [1, 2, 3, 4, 5, 6]
  const code = pattern(s.nonce)
  stage(first, 6, -0.915, 3.55)
  stage(second, 6, 0.915, 3.55)
  for (const [j, bit] of code.entries()) {
    await press(bit ? b : a, bit ? '发送长讯' : '发送短讯')
    await until(() => (j === 2 ? s.done.length === 7 : q.reply.length === j + 1))
    const at = g.time
    await until(() => g.time - at > 0.17)
  }
  s.done = [1, 2, 3, 4]
  stage(first, 4, 0, 3.1)
  stage(second, 4, 1.42, 1.1)
  await a.waitForTimeout(1100)
  await a.screenshot({ path: '.work/coast/pair.jpg' })
  assert.deepEqual(errors, [])
  console.log('双客户端开关门、收音机、地图交接和分工回电通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
