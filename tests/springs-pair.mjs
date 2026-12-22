import { goals as stations, place, along } from '../public/springs.js'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/springs', { recursive: true })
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
  if (!name) return p
  await click(p, 'online')
  await p.fill('#name', name)
  return p
}
const until = async (fn) => {
  const deadline = Date.now() + 35000
  while (!fn()) {
    if (Date.now() > deadline) throw Error('超时 ' + fn.toString() + ' ' + errors)
    await new Promise((done) => setTimeout(done, 50))
  }
}
try {
  const solo = await open()
  await click(solo, 'chapters')
  await click(solo, 'side')
  await click(solo, '28')
  await solo.locator('#enter:enabled').click()
  await solo.locator('#hud').waitFor({ state: 'visible' })
  const firstGame = [...rooms.values()][0].game
  assert.ok(firstGame.solo && firstGame.map.l.springs)
  const actor = firstGame.players[0]
  await solo.keyboard.down('w')
  await until(() => actor.z < stations[0].z + 1.78)
  await solo.keyboard.up('w')
  await solo.locator('#verb').filter({ hasText: '最后一页' }).waitFor({ state: 'visible', timeout: 8000 })
  await solo.keyboard.press('f')
  await solo.keyboard.down('d')
  await until(() => firstGame.state.done.length === 1)
  await solo.keyboard.up('d')
  await solo.close()
  console.log('单人选关、行走、按 F 后横移翻开值班簿通过')
  const a = await open('值班员'),
    b = await open('领队')
  await a.selectOption('#start', '28')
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
  const g = [...rooms.values()].find((r) => !r.game.solo).game
  const [first] = g.players

  const s = g.state
  const stage = (p, n) =>
    Object.assign(p, {
      x: stations[n].x,
      z: stations[n].z + 1.55,
      baseY: stations[n].baseY,
      vy: 0,
      lift: 0,
      relocated: p.relocated + 1,
      yaw: 0,
    })
  const press = async (page, word) => {
    await page.locator('#verb').filter({ hasText: word }).waitFor({ state: 'visible', timeout: 20000 })
    await page.keyboard.press('f')
  }
  stage(first, 0)
  await press(a, '最后一页')
  await until(() => s.done.length === 1)
  for (const p of g.players) Object.assign(p, place(16.3), { relocated: p.relocated + 1 })
  await press(b, '底片')
  await until(() => s.done.length === 2)
  await a.keyboard.press('g')
  await until(() => s.springs.probe?.degrees === 32.2)
  await b.keyboard.down('Tab')
  await b.locator('#brief .divers').getByText('值班员', { exact: true }).waitFor()
  await b
    .locator('#brief')
    .getByText(/上次测温/)
    .waitFor()
  await b.screenshot({ path: '.work/springs/chart.jpg' })
  await b.keyboard.up('Tab')
  for (const p of g.players) stage(p, 2)
  await press(a, '翻进')
  await until(() => first.ascent > 0)
  await a.keyboard.down('s')
  await press(b, '翻进')
  await until(() => g.players.every((p) => p.ascent > 0))
  await a.keyboard.up('s')
  await until(() => g.players.every((p) => p.ascent === 0))
  assert.ok(g.players.every((p) => Math.abs(along(p) - 26) < 0.05))
  assert.equal(s.done.length, 3)
  assert.deepEqual(errors, [])
  console.log('两端接力显影、测温、值班簿、分别攀瀑、途中松键转身通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
