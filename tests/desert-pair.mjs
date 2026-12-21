import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/desert', { recursive: true })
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
  await a.selectOption('#start', '19')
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
  const { ground } = await import('../public/desert.js')
  const stage = (p, x, z) =>
    Object.assign(p, { x, z, baseY: ground(x, z), relocated: p.relocated + 1, yaw: 0 })
  stage(first, 920, 1761.7)
  const press = async (page, word) => {
    await page.locator('#verb').filter({ hasText: word }).waitFor({ state: 'visible' })
    await page.keyboard.press('f')
  }
  await press(a, '水壶和测绘图')
  await until(() => g.state.done.length === 1)
  stage(first, 268, 1491.7)
  stage(second, 269, 1492.2)
  await press(a, '校准罗盘')
  await until(() => g.state.done.length === 2)
  stage(first, 357.2, 751.6)
  stage(second, 360, 751.7)
  await press(a, '装满大罐')
  await until(() => g.state.desert.big === 5)
  await press(b, '5/5 L')
  await until(() => g.state.desert.small === 3)
  assert.equal(g.state.desert.big, 2)
  await b.keyboard.down('Tab')
  await b.getByText('测绘图', { exact: true }).waitFor()
  await b.screenshot({ path: '.work/desert/chart.jpg' })
  await b.keyboard.up('Tab')
  g.state.desert.time = 112
  await until(() => g.state.desert.spirits.length > 0)
  await a.locator('#counter').filter({ hasText: '沙尘暴' }).waitFor({ state: 'visible' })
  assert.deepEqual(errors, [])
  console.log('同机双客户端取图、罗盘、轮流量水、查看测绘图和沙暴同步通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
