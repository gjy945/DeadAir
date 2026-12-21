import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/highway', { recursive: true })
const browser = await chromium.launch({ executablePath: chrome, args: rendererFlags() })
const errors = []
const click = (p, key) => p.locator('[data-a="' + key + '"]').click()
const open = async (name) => {
  const p = await browser.newPage({ viewport: { width: 1152, height: 648 } })
  p.on('pageerror', (e) => errors.push(e.message))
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
  const a = await open('司机'),
    b = await open('副驾')
  await a.selectOption('#start', '14')
  await click(a, 'host')
  await b.fill('#code', await a.locator('.roomno').textContent())
  await click(b, 'join')
  await b.locator('.roomno').waitFor()
  await click(a, 'go')
  await Promise.all(
    [a, b].map(async (p) => {
      await p.locator('#enter:enabled').click()
      await p.waitForFunction(() => document.querySelector('#reticle').dataset.target === 'drive')
    }),
  )
  const g = [...rooms.values()][0].game
  const [driver, passenger] = g.players,
    r = g.state.road
  await a.keyboard.press('f')
  await until(() => r.driver === driver.id)
  await a.keyboard.down('w')
  await until(() => r.speed > 5)
  await a.keyboard.up('w')
  await b.waitForFunction(() => document.querySelector('#counter').textContent.includes('报路'))
  await b.keyboard.press('z')
  await until(() => passenger.pingTime != null)
  await a.screenshot({ path: '.work/highway/driver-ui.jpg' })
  await b.screenshot({ path: '.work/highway/rider-ui.jpg' })
  await a.close()
  await until(() => r.driver === passenger.id)
  await b.keyboard.down('w')
  await until(() => r.speed > 12)
  await b.keyboard.up('w')
  await b.waitForFunction(() => document.querySelector('#counter').textContent.includes('驾驶'))
  assert.deepEqual(errors, [])
  console.log('同机两浏览器点火、同步、副驾报路、房主断线后继续驾驶通过，里程', r.distance)
} finally {
  await browser.close()
  wss.close()
  server.close()
}
