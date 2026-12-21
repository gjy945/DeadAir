import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('.work/field', { recursive: true })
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
  const a = await open('场记'),
    b = await open('放映员')
  await a.selectOption('#start', '15')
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
  const stage = (p, z) => Object.assign(p, { x: 620, z, relocated: p.relocated + 1, yaw: 0 })
  const target = (page, name) =>
    page.waitForFunction((name) => document.querySelector('#reticle').dataset.target === name, name, {
      timeout: 16000,
    })
  stage(first, 1193.45)
  stage(second, 1195.11)
  await target(a, 'F')
  await a.keyboard.press('f')
  await until(() => g.state.farm.carrier === first.id)
  await target(b, 'handoff')
  await b.keyboard.press('f')
  await until(() => g.state.farm.carrier === second.id)
  await a.keyboard.down('Tab')
  await a.getByText('放映队路线图', { exact: true }).waitFor()
  await a.screenshot({ path: '.work/field/chart.jpg' })
  await a.keyboard.up('Tab')
  await b.close()
  await until(() => !g.state.farm.carrier)
  await target(a, 'F')
  await a.keyboard.press('f')
  await until(() => g.state.farm.carrier === first.id)
  assert.deepEqual(g.state.done, [1])
  assert.deepEqual(errors, [])
  console.log('同机双客户端取件、队员交接、查看农场图、断线重取通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
