import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/court', { recursive: true })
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
  await a.selectOption('#start', '22')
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

  const q = g.state.court,
    s = g.state
  const stage = (p, x, z, baseY = 0) =>
    Object.assign(p, { x, z, baseY, vy: 0, lift: 0, relocated: p.relocated + 1, yaw: 0 })
  const press = async (page, word) => {
    await page.locator('#verb').filter({ hasText: word }).waitFor({ state: 'visible', timeout: 15000 })
    await page.keyboard.press('f')
  }
  stage(first, 160, 179.5)
  await press(a, '捡起摄像机')
  await until(() => s.done.length === 1)
  assert.equal(q.carrier, first.id)
  stage(second, 148, 187.5)
  await press(b, '推开木门')
  await until(() => g.map.openDoor)
  stage(first, 148, 187.4)
  await press(a, '拉上木门')
  await until(() => !g.map.openDoor)
  await press(b, '推开木门')
  await until(() => g.map.openDoor)
  // Place clients at the apparatus for the next checks. No changes to their view or movement after F.
  s.done = [1, 2, 3, 4, 5, 6, 7]
  stage(first, 156.96, 65.56, 16)
  stage(second, 163.04, 65.56, 16)
  await press(a, '遮光开关')
  await until(() => q.lights === 6)
  await press(b, '遮光开关')
  await until(() => s.done.length === 8)
  assert.equal(q.lights, 0)
  assert.equal(q.carrier, second.id)
  await b.keyboard.down('Tab')
  await b.getByText('暗房', { exact: true }).waitFor()
  await b.screenshot({ path: '.work/court/chart.jpg' })
  await b.keyboard.up('Tab')
  stage(first, 170.4, 65.3, 16)
  await press(a, '显影液')
  await until(() => s.done.length === 9)
  stage(first, 162, 148.54, 20)
  stage(second, 164, 148.54, 20)
  await press(a, '架好摄像机')
  await until(() => q.armed && q.blind > 0.15)
  await a.screenshot({ path: '.work/court/pair.jpg' })
  await until(() => s.done.length === 10)
  assert.deepEqual(errors, [])
  console.log('双人开关门、相机交接、暗房灯、显影、楼层图与背对观察窗通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
