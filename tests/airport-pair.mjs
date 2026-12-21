import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/airport', { recursive: true })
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
    b = await open('领队')
  await a.selectOption('#start', '18')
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
  g.state.airport.time = 280
  stage(first, 142, 1496.6)
  stage(second, 550, 1495.7)
  await a.locator('#verb').filter({ hasText: '领取滞留行李' }).waitFor({ state: 'visible' })
  await a.keyboard.press('f')
  await until(() => g.state.done.length === 1)
  await b.locator('#verb').filter({ hasText: '展开航班目录' }).waitFor({ state: 'visible' })
  await b.keyboard.press('f')
  await until(() => g.state.done.length === 2)
  await a.keyboard.down('Tab')
  await a.getByText('中转图', { exact: true }).waitFor()
  await a.screenshot({ path: '.work/airport/chart.jpg' })
  await a.keyboard.up('Tab')
  g.state.done = [1, 2, 3, 4, 5, 6, 7, 8]
  g.state.airport.count = 835
  for (const [i, q] of g.players.entries()) {
    q.baseY = 5.4
    stage(q, 1100 + i, 208.4)
  }
  await a.locator('#verb').filter({ hasText: '扫描登机牌' }).waitFor({ state: 'visible' })
  await a.keyboard.press('f')
  await until(() => g.state.open)
  assert.equal(g.map.boarding, true)
  assert.deepEqual(errors, [])
  console.log('双客户端失物招领、航班目录、中转图和全员登机验票通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
