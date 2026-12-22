import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/aerie', { recursive: true })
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
  await a.selectOption('#start', '21')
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
  const { forkSide, leaves, notes } = await import('../public/aerie.js')
  const q = g.state.aerie
  const stage = (p, x, z, baseY = 100) =>
    Object.assign(p, { x, z, baseY, vy: 0, lift: 0, relocated: p.relocated + 1, yaw: 0 })
  const press = async (page, word) => {
    await page.locator('#verb').filter({ hasText: word }).waitFor({ state: 'visible' })
    await page.keyboard.press('f')
  }
  stage(first, 1080, 2901.6)
  await press(a, '坐下听风')
  await until(() => first.transit)
  await until(() => g.state.done.length === 1)
  stage(second, 1080 + forkSide(g.state.nonce) * 307, 2550.5)
  await press(b, '听桥下')
  await until(() => g.state.done.length === 2)
  stage(first, 1080, 2378.4)
  stage(second, 1080.46, 2378.3)
  await Promise.all([press(a, '爬上木梯'), press(b, '爬上木梯')])
  await until(() => first.transit && second.transit)
  await until(() => first.baseY > 105)
  await a.screenshot({ path: '.work/aerie/climb.jpg' })
  await until(() => !first.transit && !second.transit)
  assert.equal(first.baseY, 115)
  assert.equal(g.state.done.length, 3)
  g.state.done.push(4)
  stage(first, 960, 1621, 126)
  stage(second, 960, 1622, 126)
  await press(b, '摸一摸')
  await b.keyboard.down('Tab')
  await b.getByText('云上栈道', { exact: true }).waitFor()
  await b.screenshot({ path: '.work/aerie/chart.jpg' })
  await b.keyboard.up('Tab')
  const seq = leaves(g.state.nonce)
  for (const [i, k] of seq.entries()) {
    const p = i % 2 ? first : second
    stage(p, notes[k - 1].x, 1609, 126)
    await until(() => q.beats === i + 1)
  }
  assert.equal(g.state.done.length, 5)
  stage(first, 320, 1231.7, 108)
  stage(second, 323, 1230, 108)
  await b.keyboard.down('Control')
  await until(() => second.low)
  await press(a, '松开缆绳')
  await until(() => q.turn > 0)
  await b.locator('#counter').filter({ hasText: '转桥' }).waitFor({ state: 'visible' })
  await until(() => g.map.joined)
  await b.keyboard.up('Control')
  assert.equal(g.state.done.length, 6)
  stage(first, 940, 771, 133)
  await press(a, '抓住横杆')
  await until(() => first.transit && first.z < 764)
  await a.screenshot({ path: '.work/aerie/swing.jpg' })
  await until(() => g.state.done.length === 7)
  stage(second, 1206, 275.6, 111)
  await press(b, '坐下听水声')
  await until(() => g.state.open)
  assert.deepEqual(errors, [])
  console.log('两人轮流听风、同时攀梯、开图、轮流踩板、协作转桥、攀横杆和断桥切出条件通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
