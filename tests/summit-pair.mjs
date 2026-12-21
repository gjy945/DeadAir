import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/summit', { recursive: true })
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
  await a.selectOption('#start', '20')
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
  const { footing, pocket, buried } = await import('../public/summit.js')
  const stage = (p, x, z) =>
    Object.assign(p, { x, z, baseY: footing(x, z), relocated: p.relocated + 1, yaw: 0 })
  stage(first, 860, 3361.7)
  const press = async (page, word) => {
    await page.locator('#verb').filter({ hasText: word }).waitFor({ state: 'visible' })
    await page.keyboard.press('f')
  }
  const q = g.state.summit
  await press(a, '取绳和接收机')
  await until(() => g.state.done.length === 1)
  assert.equal(q.carrier, first.id)
  const { x, z } = buried(pocket(g.state.nonce))
  stage(second, x, z + 1.7)
  await press(b, '探雪')
  await b
    .getByText(/接收机在测绘员身上/)
    .first()
    .waitFor({ timeout: 8000 })
  assert.equal(g.state.done.length, 1)
  stage(first, x + 0.7, z + 2)
  // A refused and accepted probe share a target. Wait for the server duplicate-input guard.
  await until(() => g.time - second.lastPress.at > 0.2 && !second.gesture)
  await press(b, '探雪')
  await until(() => g.state.done.length === 2)
  assert.equal(q.carrier, second.id)
  stage(first, 1120, 2521.7)
  stage(second, 1120.6, 2522)
  await press(a, '扣紧保护绳')
  await until(() => g.state.done.length === 3)
  stage(second, 1120, 2510)
  await b.keyboard.down('Control')
  await until(() => q.braced)
  stage(first, 1120, 2499)
  q.time = 610
  await a.locator('#counter').filter({ hasText: '有人收绳' }).waitFor({ state: 'visible' })
  await b.locator('#counter').filter({ hasText: '-24' }).waitFor({ state: 'visible' })
  await b.keyboard.down('Tab')
  await b.getByText('搜寻队路线', { exact: true }).waitFor()
  await b.screenshot({ path: '.work/summit/chart.jpg' })
  await b.keyboard.up('Tab')
  await b.keyboard.up('Control')
  await until(() => !q.braced)
  stage(first, 440, 2121.7)
  stage(second, 427, 2121)
  await press(a, '拉开牵索')
  await until(() => q.slide >= 0)
  await b.locator('#counter').filter({ hasText: '雪崩' }).waitFor({ state: 'visible' })
  assert.deepEqual(errors, [])
  console.log('双客户端取绳、接收机距离校验、交接、蹲下收绳、气温、路线图与雪崩同步通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
