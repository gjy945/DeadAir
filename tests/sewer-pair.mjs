import { stations, at } from '../public/sewer.js'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/sewer', { recursive: true })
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
  await click(solo, '29')
  await solo.locator('#enter:enabled').click()
  await solo.locator('#hud').waitFor({ state: 'visible' })
  const firstGame = [...rooms.values()][0].game
  assert.ok(firstGame.solo && firstGame.map.l.sewer)
  const actor = firstGame.players[0]
  await solo.locator('#verb').filter({ hasText: '手电筒' }).waitFor({ state: 'visible' })
  await solo.keyboard.press('f')
  await until(() => actor.bag.includes('lamp'))
  await solo.keyboard.down('w')
  await until(() => actor.z < 412)
  assert.ok(actor.low)
  await solo.keyboard.up('w')
  await solo.screenshot({ path: '.work/sewer/live.jpg' })
  await solo.close()
  console.log('单人选择 Level 34、拾取手电和自动俯身通过')
  const a = await open('值班员'),
    b = await open('领队')
  await a.selectOption('#start', '29')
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
  await press(a, '测深绳')
  await a.keyboard.down('d')
  await until(() => s.done.length === 1)
  await a.keyboard.up('d')
  stage(g.players[1], 1)
  await press(b, '扳手')
  await until(() => s.done.length === 2)
  await a.keyboard.press('g')
  await until(() => s.sewer.tap?.name === first.name)
  await b.keyboard.down('Tab')
  await b.locator('#brief .divers').getByText('值班员', { exact: true }).waitFor()
  await b.locator('#brief').getByText('拦污栅', { exact: true }).waitFor()
  await b.screenshot({ path: '.work/sewer/chart.jpg' })
  await b.keyboard.up('Tab')
  Object.assign(first, at(16, 62, 1.06, 0), { relocated: first.relocated + 1, yaw: 0 })
  await a.keyboard.down('a')
  await until(() => first.x <= 64.5)
  await a.keyboard.up('a')
  await press(a, '拦污栅')
  await until(() => s.sewer.unlocked)
  await a.keyboard.down('a')
  await until(() => first.x < 62)
  await a.keyboard.up('a')
  assert.equal(s.done.length, 3)
  assert.deepEqual(errors, [])
  console.log('两端取绳和工具接力、敲管、排水图、开启栅栏并实际穿过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
