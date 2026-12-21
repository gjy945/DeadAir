import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/city', { recursive: true })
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
  const a = await open('乘客'),
    b = await open('售票员')
  await a.selectOption('#start', '17')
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
  const stage = (p, x, z) => Object.assign(p, { x, z, relocated: p.relocated + 1, yaw: 0 })
  stage(first, 150, 1550.6)
  const kiosk = g.map.items[1 + g.state.city.paper]
  stage(second, kiosk.x, 1550.6)
  await a.locator('#verb').filter({ hasText: '改线通知' }).waitFor({ state: 'visible' })
  await a.keyboard.press('f')
  await until(() => g.state.done.length === 1)
  await b.locator('#verb').filter({ hasText: g.state.city.ssid }).waitFor({ state: 'visible' })
  await b.keyboard.press('f')
  await until(() => g.state.done.length === 2)
  await a.keyboard.down('Tab')
  await a.getByText('临时改线', { exact: true }).waitFor()
  await a.screenshot({ path: '.work/city/chart.jpg' })
  await a.keyboard.up('Tab')
  g.state.done = [1, 2, 3, 4, 5, 6]
  for (const [q, page] of [
    [first, a],
    [second, b],
  ]) {
    stage(q, 1551.18, g.state.city.z - 3.5)
    await page.locator('#verb').filter({ hasText: '上车' }).waitFor({ state: 'visible' })
    await page.keyboard.press('f')
    await until(() => q.transit)
  }
  await a.locator('#verb').filter({ hasText: '停车铃' }).waitFor({ state: 'visible' })
  await a.keyboard.press('f')
  await until(() => g.state.city.bell)
  assert.deepEqual(errors, [])
  console.log('双客户端改线通知、报亭核对、公交图、同时乘车、停车铃通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
