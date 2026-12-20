// 单人试玩必须走独立流程，关卡上锁时也能试，且没有主线存档写入。
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
import { choose, toKey } from './operator.mjs'
const { server, wss, rooms } = serve(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, headless: true, args: rendererFlags() })
const dir = process.env.SHOT_DIR || '.work/benches'
mkdirSync(dir, { recursive: true })
const errors = []

try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text())
  })
  await p.goto('http://127.0.0.1:' + server.address().port + '/')
  await p.evaluate(() =>
    localStorage.setItem(
      'da.record',
      JSON.stringify({ unlock: 1, level: 0, tapes: 1, name: '试听', playing: true }),
    ),
  )
  await p.reload()
  const read = () => p.evaluate(() => localStorage.getItem('da.record'))
  const before = await read()
  const click = (k) =>
    p
      .locator('[data-a="' + k + '"]:visible')
      .first()
      .click()
  const delay = (n) => p.waitForTimeout(n)
  const wait = async (f) => {
    for (let i = 0; i < 175; i++) {
      if (f()) return
      await delay(55)
    }
    throw Error('未达到预期状态')
  }
  const press = async (k) => {
    await p.keyboard.press(k)
    await delay(280)
  }
  const levels = process.argv.slice(2).map(Number)
  for (const idx of levels.length ? levels : [0, 2, 4, 7, 1, 3, 5, 6, 8, 9]) {
    await click('chapters')
    await click('reels')
    await delay(420)
    if (idx === 0) await p.screenshot({ path: dir + '/selection.jpg' })
    await click(idx)
    await delay(450)
    if (idx === 0) await p.screenshot({ path: dir + '/regions.jpg' })
    const n = [2, 0, 0, 1, 1, 0, 0, 0, 2, 0][idx]
    await click('scene-' + n)
    await p.locator('#enter:enabled').click()
    await p.locator('#hud').waitFor({ state: 'visible' })
    const g = [...rooms.values()].find((x) => x.game.idx === idx).game
    const stage = g.state.stage,
      z = g.map.zones[stage]
    assert.equal(stage, n)
    await p.waitForFunction(() => !!document.querySelector('#reticle').dataset.target)
    await delay(800)
    await p.screenshot({ path: dir + '/device-' + idx + '.jpg', quality: 95 })
    await press('f')
    await p.locator('#instrument').waitFor({ timeout: 4000 })
    await delay(470)
    await p.screenshot({ path: dir + '/bench-' + idx + '.jpg', quality: 95 })
    const line = p.locator('.case p')
    const controls = await line.textContent()
    await p.keyboard.press('h')
    assert.notEqual(await line.textContent(), controls)
    await click('hint')
    assert.equal(await line.textContent(), controls)
    const began = Date.now()
    while (g.state.stage === stage && !g.state.field.used.includes(0)) {
      if (Date.now() - began > 17000 || errors.length)
        throw Error('操作失败 ' + JSON.stringify([errors.slice(-2), idx, g.state.field]))
      const key = choose(z.task, g.state.field.work?.[0], g.time)
      if (key) await press(toKey(key))
      else await delay(48)
    }
    await p.locator('#instrument').waitFor({ state: 'hidden' })
    await p.locator('[data-a="0"]').first().waitFor()
    await p.keyboard.press('Escape')
    await delay(400)
    await p.keyboard.press('Escape')
    await delay(400)
    assert.equal(await read(), before)
    console.log('通过', g.map.l.title, z.task.type, '实机按键、关台与主线存档隔离')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  wss.close()
  server.closeAllConnections()
  server.close()
}
