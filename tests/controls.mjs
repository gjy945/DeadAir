// 通过主菜单和暂停菜单改键，验证实际游戏输入、HUD 与跨会话持久化。
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, args: rendererFlags() })
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 500))
  })
  page.setDefaultTimeout(90000)
  await page.goto('http://127.0.0.1:' + server.address().port)
  const click = (key) =>
    page
      .locator('[data-a="' + key + '"]:visible')
      .first()
      .click()
  await page.keyboard.press('4')
  await click('bindings')
  await page.locator('[data-a=KeyF]').waitFor()
  await page.waitForTimeout(350)
  await page.screenshot({ path: '.work/controls.jpg' })
  await click('KeyF')
  await page.keyboard.press('b')
  assert.match(await page.locator('#bindingMessage').innerText(), /背包/)
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('[data-a=KeyF] kbd').innerText(), 'F')
  for (const [id, key] of [
    ['KeyF', 'k'],
    ['KeyB', 'i'],
    ['Enter', 'y'],
    ['KeyV', 'u'],
    ['Tab', 'l'],
  ]) {
    await click(id)
    await page.keyboard.press(key)
    assert.equal(await page.locator('[data-a=' + id + '] kbd').innerText(), key.toUpperCase())
  }
  await page.reload()
  await click('settings')
  assert.match(await page.locator('[data-setting=voiceMode]').innerText(), /按住 U/)
  await click('back')
  await click('new')
  await page.locator('#enter:enabled').click()
  const g = [...rooms.values()][0].game,
    p = g.players[0]
  p.immune = g.sleep = 10000
  await page.waitForFunction(() => document.querySelector('#reticle').dataset.target === 'lamp')
  assert.equal(await page.locator('#verb kbd').innerText(), 'K')
  await page.keyboard.press('f')
  await page.waitForTimeout(240)
  assert.notEqual(p.bag[0], 'lamp')
  await page.keyboard.press('y')
  await page.locator('#radioText').fill('kily')
  await page.keyboard.press('Enter')
  assert.notEqual(p.bag[0], 'lamp')
  await page.keyboard.press('k')
  await page.waitForFunction(() => document.querySelector('#reticle').dataset.target !== 'lamp')
  assert.equal(p.bag[0], 'lamp')
  await page.keyboard.down('l')
  await page.locator('#chart').waitFor({ state: 'visible' })
  await page.keyboard.up('l')
  await page.locator('#chart').waitFor({ state: 'hidden' })
  await page.keyboard.press('i')
  await page.locator('.kit').waitFor({ state: 'visible' })
  assert.match(await page.locator('.kitTools').innerText(), /I/)
  await page.keyboard.press('i')
  await page.locator('#overlay').waitFor({ state: 'hidden' })
  await page.keyboard.press('p')
  await click('settings')
  await click('bindings')
  await click('defaults')
  assert.equal(await page.locator('[data-a=KeyF] kbd').innerText(), 'F')
  await click('back')
  await click('back')
  await click('continue')
  await page.keyboard.press('b')
  await page.locator('.kit').waitFor({ state: 'visible' })
  assert.deepEqual(errors, [])
  console.log('按键冲突、取消、持久化、HUD、聊天隔离、拾取、图纸、背包、暂停恢复默认通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
