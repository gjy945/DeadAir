import { aimGlass } from './film-operator.mjs'
import { weights } from './weights.mjs'
import { reel, approaching } from '../public/afterimage.js'
// 单人试玩必须走独立流程，关卡上锁时也能试，且没有主线存档写入。
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
import { column, knockReady, rapCount, nightType } from '../public/night.js'
const { server, wss, rooms } = serve(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, headless: true, args: rendererFlags() })
const dir = process.env.SHOT_DIR || '.work/reels'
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
    await delay(370)
  }
  for (const idx of [0, 2, 4, 7]) {
    await click('chapters')
    await click('reels')
    await delay(350)
    if (idx === 0) await p.screenshot({ path: dir + '/reels.jpg', quality: 93 })
    await click(idx)
    await click('scene-' + { 0: 1, 2: 1, 4: 0, 7: 1 }[idx])
    await p.locator('#enter:enabled').click()
    await p.locator('#hud').waitFor({ state: 'visible' })
    const g = [...rooms.values()].find((x) => x.game.idx === idx).game
    const stage = g.state.stage
    assert.equal(g.map.zones[stage].task.type, nightType[idx])
    await p.waitForFunction(() => !!document.querySelector('#reticle').dataset.target)
    await delay(600)
    await p.screenshot({ path: dir + '/equipment-' + idx + '.jpg', quality: 93 })
    if (idx === 0) {
      await p.keyboard.down('r')
      await delay(1970)
    }
    if (idx === 2) await wait(() => column(g.time, 0) < 0.2)
    if (idx === 4) {
      const lamp = async () => {
        await p.mouse.down({ button: 'right' })
        await p.mouse.up({ button: 'right' })
        await delay(340)
      }
      await press('f')
      await wait(() => g.players[0].bag[0] === 'lamp')
      await lamp()
      await press('f')
      await lamp()
    }
    if (idx === 7) {
      await press('f')
      const n = rapCount(g.state.nonce, 0)
      await delay(505)
      await p.screenshot({ path: dir + '/hotel.jpg', quality: 94 })
      await wait(() => g.time >= g.state.field.reply.at + knockReady)
      for (let k = 1; k < n; k++) await press('f')
    }
    await press('f')
    if (idx === 4) {
      await aimGlass(p, g.state.nonce, true)
      await press('Space')
      await wait(() => g.alert > 0)
      assert.equal(g.state.stage, stage)
      await press('Escape')
      await press('f')
      await aimGlass(p, g.state.nonce)
      await p.screenshot({ path: dir + '/xray.jpg', quality: 94 })
      await press('Space')
    }
    if (idx === 2) {
      await p.locator('.sluice').waitFor()
      const [first, second] = weights(g.state.nonce)
      await press(String(second + 1))
      await press(String(first + 1))
      await press('Space')
      await wait(() => g.alert > 0)
      assert.equal(g.state.stage, stage)
      await press('Escape')
      await press('f')
      await p.locator('.sluice').waitFor()
      await press(String(first + 1))
      await press(String(second + 1))
      await press(String(first + 1))
      assert.equal(await p.locator('.hooks span').first().textContent(), '')
      assert.ok(await p.locator('.hooks span').last().textContent())
      await press('r')
      assert.equal(await p.locator('#reading').textContent(), '0')
      await press(String(first + 1))
      await press(String(second + 1))
      await delay(230)
      await p.screenshot({ path: dir + '/sluice.jpg', quality: 94 })
      await press('Space')
    }
    if (idx === 0) {
      await p.keyboard.up('r')
      await p.waitForFunction(
        () =>
          document.querySelectorAll('.exposure img').length === 12 &&
          [...document.querySelectorAll('.exposure img')].every((im) => im.naturalWidth),
      )
      const answer = reel(g.state.nonce).findIndex(approaching)
      await press('ArrowRight')
      await press('ArrowRight')
      await press(String(((answer + 1) % 4) + 1))
      await p.screenshot({ path: dir + '/reader.jpg', quality: 94 })
      await press('Space')
      await wait(() => g.alert > 0)
      assert.equal(g.state.stage, 1)
      await press('Escape')
      await press('f')
      await p.locator('.reader').waitFor()
      await press('ArrowRight')
      await press('ArrowRight')
      await press(String(answer + 1))
      await press('Space')
    }
    await wait(() => g.state.stage > stage)
    await p.locator('[data-a="0"]:visible').first().waitFor()
    await click('back')
    await click('back')
    assert.equal(await read(), before)
    console.log('通过', g.map.l.title, nightType[idx], '首台设备和退出后存档隔离')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  wss.close()
  server.closeAllConnections()
  server.close()
}
