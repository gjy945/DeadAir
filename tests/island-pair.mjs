import { posts, place, rhythm, angle } from '../public/island.js'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/beacon', { recursive: true })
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
  await a.selectOption('#start', '24')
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

  const q = g.state.island,
    s = g.state
  const stage = (p, n, x, z) =>
    Object.assign(p, place(posts[n].x + x, posts[n].z + z), {
      vy: 0,
      lift: 0,
      relocated: p.relocated + 1,
      yaw: 0,
    })
  const press = async (page, word) => {
    await page.locator('#verb').filter({ hasText: word }).waitFor({ state: 'visible', timeout: 20000 })
    await page.keyboard.press('f')
  }
  stage(first, 0, 0, 1.55)
  await press(a, '接通电台')
  await until(() => s.done.length === 1)
  assert.equal(q.carrier, first.id)
  await b.keyboard.down('Tab')
  await b.getByText('东炮台', { exact: true }).waitFor()
  await b.screenshot({ path: '.work/beacon/chart.jpg' })
  await b.keyboard.up('Tab')
  s.done = [1, 2, 3, 4, 5, 6]
  q.angle = 0
  for (const [i, p] of [first, second].entries()) {
    const o = g.map.items.find((o) => o.n === 6 && o.k === i)
    stage(p, 6, o.x - posts[6].x, o.z - posts[6].z + 1.13)
  }
  for (const [i, k] of rhythm(s.nonce).entries()) {
    await press(k ? b : a, k ? '发长讯' : '发短讯')
    await until(() => (i === 2 ? s.done.length === 7 : q.reply.length === i + 1))
    assert.equal(q.carrier, (k ? second : first).id)
    const t = g.time
    await until(() => g.time - t > 0.17)
  }
  q.angle = angle(posts[7]) + 0.65
  stage(first, 7, 0, 3.8)
  stage(second, 7, 1.2, 1.65)
  await a.waitForTimeout(1100)
  await a.screenshot({ path: '.work/beacon/pair.jpg' })
  assert.deepEqual(errors, [])
  console.log('两端接通电台、共用地图、按灯号分工回电与自动交接通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
