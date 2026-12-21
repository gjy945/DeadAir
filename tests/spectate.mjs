// One full WebGL client and three remote sockets on the same running server.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import WebSocket from 'ws'
import { chrome, rendererFlags } from './graphics.mjs'
import { serve } from '../server.mjs'
import { lose } from '../src/phenomena.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const base = '127.0.0.1:' + server.address().port
const browser = await chromium.launch({ executablePath: chrome, args: rendererFlags() })
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 540 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.stack)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(m.text().slice(0, 500))
    }
  })
  await page.addInitScript(() => localStorage.setItem('da.settings', JSON.stringify({ quality: 0.6 })))
  await page.goto('http://' + base + '/')
  const click = (a) => page.locator('[data-a="' + a + '"]').click()
  await click('online')
  await page.fill('#name', '林秋')
  await click('host')
  const code = await page.locator('.roomno').textContent()
  const game = rooms.get(code).game
  for (const name of ['老魏', '叶师傅', '夜班员']) {
    const ws = new WebSocket('ws://' + base + '/link')
    await once(ws, 'open')
    ws.send(JSON.stringify({ type: 'join', code, name }))
    await once(ws, 'message')
  }
  await page.getByText('夜班员', { exact: true }).waitFor()
  game.sleep = 1000
  await click('go')
  await page.locator('#enter:enabled').click({ timeout: 120000 })
  await page.waitForSelector('#hud')
  const [p, ...team] = game.players
  for (const q of team) game.input(q, { level: 0, type: 'ready' })
  await page.waitForFunction(() => document.querySelector('#verb').innerText.includes('手电'))
  await page.keyboard.press('f')
  await page.waitForFunction(() => !document.querySelector('#verb').innerText.includes('手电'))
  assert.equal(p.bag[0], 'lamp')
  for (const q of team) q.immune = 1000
  p.immune = 0
  lose(game, p, '遇难', 'scare')
  await page.waitForFunction(() => document.querySelector('#status').innerText.includes('观战'))
  const first = await page.locator('#status').innerText()
  await page.keyboard.press('e')
  await page.waitForFunction((old) => {
    const s = document.querySelector('#status').innerText
    return s.includes('观战') && s !== old
  }, first)
  console.log(first, await page.locator('#status').innerText())
  // The countdown can be shorter than one shader compile on SwiftShader.
  // Observe the actual HUD mutation even if the next automation poll is late.
  await page.evaluate(() => {
    const node = document.querySelector('#status')
    window.wipeSeen = false
    new MutationObserver(() => {
      if (node.textContent.includes('全员遇难')) window.wipeSeen = true
    }).observe(node, { subtree: true, childList: true, characterData: true })
  })
  for (const q of team) {
    q.immune = 0
    assert.ok(lose(game, q, '遇难'))
  }
  await page.waitForFunction(() => window.wipeSeen)
  await page.waitForFunction(() => document.querySelector('#status').innerText === '')
  assert.ok(!p.out && p.bag[0] === 'lamp' && game.state.remains.length === 0)
  assert.deepEqual(errors, [])
  console.log('联机拾取、观战换人、团灭倒计时和回档通过')
} finally {
  await browser.close()
  for (const ws of wss.clients) ws.terminate()
  wss.close()
  server.closeAllConnections()
  server.close()
}
