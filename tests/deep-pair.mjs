import { stations } from '../public/deep.js'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/deep', { recursive: true })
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
  const deadline = Date.now() + 15000
  while (!fn()) {
    if (Date.now() > deadline) throw Error('超时 ' + fn.toString() + ' ' + errors)
    await new Promise((done) => setTimeout(done, 50))
  }
}
try {
  const solo = await open()
  await click(solo, 'chapters')
  await click(solo, 'side')
  await click(solo, '25')
  await solo.locator('#enter:enabled').click()
  await solo.locator('#hud').waitFor({ state: 'visible' })
  const firstGame = [...rooms.values()][0].game
  assert.ok(firstGame.solo && firstGame.map.l.deep)
  const actor = firstGame.players[0]
  await solo.keyboard.down('w')
  await until(() => actor.z < stations[0].z + 1.78)
  await solo.keyboard.up('w')
  await solo.locator('#verb').filter({ hasText: '安全绳' }).waitFor({ state: 'visible', timeout: 8000 })
  await solo.keyboard.press('f')
  await solo.keyboard.down('d')
  await until(() => firstGame.state.done.length === 1)
  await solo.keyboard.up('d')
  await solo.close()
  console.log('单人支线选关、行走、取绳和转移通过')
  const a = await open('测绘员'),
    b = await open('领队')
  await a.selectOption('#start', '25')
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
  const [first, second] = g.players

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
  await press(a, '安全绳')
  await until(() => s.done.length === 1)
  for (const p of g.players) stage(p, 1)
  await Promise.all([press(a, '放绳'), press(b, '放绳')])
  await until(() => g.players.every((p) => !p.descent && p.baseY === 0))
  await Promise.all([press(a, '缆绳'), press(b, '缆绳')])
  await until(() => g.players.every((p) => p.skiff))
  await b.keyboard.down('Tab')
  await b.locator('#brief .divers').getByText('测绘员', { exact: true }).waitFor()
  await b.waitForTimeout(500)
  await b.screenshot({ path: '.work/deep/chart.jpg' })
  await b.keyboard.up('Tab')
  await a.keyboard.down('w')
  await until(() => first.z < stations[2].z - 3)
  await a.keyboard.up('w')
  s.done = [1, 2, 3, 4, 5]
  for (const p of g.players) stage(p, 5)
  await Promise.all([press(a, '推进器'), press(b, '推进器')])
  await until(() => g.players.every((p) => p.scooter))
  await b.keyboard.down('Control')
  await until(() => second.baseY < -7)
  await b.keyboard.up('Control')
  assert.equal(first.baseY, 0)
  await b.keyboard.press('g')
  await until(() => first.capacitor > 0 && second.capacitor > 0)
  await b.screenshot({ path: '.work/deep/pair.jpg' })
  await b.keyboard.down('Space')
  await until(() => second.baseY === 0)
  await b.keyboard.up('Space')
  assert.deepEqual(errors, [])
  console.log('两端共同放绳、解缆划行、装备推进器、独立下潜、共享鸣笛和上浮通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
