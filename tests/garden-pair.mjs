import { goals as stations, swingTime } from '../public/garden.js'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/garden', { recursive: true })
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
  await click(solo, '27')
  await solo.locator('#enter:enabled').click()
  await solo.locator('#hud').waitFor({ state: 'visible' })
  const firstGame = [...rooms.values()][0].game
  assert.ok(firstGame.solo && firstGame.map.l.garden)
  const actor = firstGame.players[0]
  await solo.keyboard.down('w')
  await until(() => actor.z < stations[0].z + 1.78)
  await solo.keyboard.up('w')
  await solo.locator('#verb').filter({ hasText: '空陶壶' }).waitFor({ state: 'visible', timeout: 8000 })
  await solo.keyboard.press('f')
  await solo.keyboard.down('d')
  await until(() => firstGame.state.done.length === 1)
  await solo.keyboard.up('d')
  await solo.close()
  console.log('单人选关、行走、按 F 后横移取壶通过')
  const a = await open('测绘员'),
    b = await open('领队')
  await a.selectOption('#start', '27')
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
  await press(a, '空陶壶')
  await until(() => s.done.length === 1)
  for (const p of g.players) stage(p, 1)
  await b.keyboard.press('g')
  await until(() => s.done.length === 2 && s.garden.trail)
  await b.keyboard.down('Tab')
  await b.locator('#brief .divers').getByText('测绘员', { exact: true }).waitFor()
  await b.screenshot({ path: '.work/garden/chart.jpg' })
  await b.keyboard.up('Tab')
  s.done.push(3, 4, 5, 6, 7, 8)
  for (const p of g.players) stage(p, 8)
  await Promise.all([press(a, '踏进采水篮'), press(b, '踏进采水篮')])
  await until(() => g.players.every((p) => p.basket > 0))
  await a.keyboard.down('a')
  await b.keyboard.down('d')
  await until(() => first.sway < -1 && g.players[1].sway > 1)
  await until(() => first.basket < swingTime * 0.68)
  await b.screenshot({ path: '.work/garden/pair.jpg' })
  assert.ok(first.water > 8 && !g.players[1].water)
  assert.ok(s.garden.water >= first.water)
  await a.keyboard.up('a')
  await b.keyboard.up('d')
  await until(() => g.players.every((p) => p.basket < 16))
  await until(() => g.players.every((p) => !p.basket && Math.abs(p.baseY - 154) < 0.4))
  assert.equal(s.done.length, 9)
  assert.deepEqual(errors, [])
  console.log('两端引虫、队员地图、独立摆篮接水、靠岸通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
