import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, args: rendererFlags() })
try {
  const dir = process.env.SHOT_DIR || '.work/kit'
  mkdirSync(dir, { recursive: true })
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const profile = {
    level: 0,
    playing: true,
    name: '值班员',
    save: {
      rev: 4,
      level: 0,
      stage: -1,
      done: [],
      field: { used: [] },
      nonce: 104735,
      power: [0, 1, 0, 0],
      clocks: [2, 3, 12],
      anchor: -1,
      kit: {
        bag: ['lamp', 'water', 'flare', 'bar', 'clicker', null, 'water', 'bar', null, null, 'water', null],
        slot: 0,
        taken: 31,
      },
    },
  }
  await p.goto('http://127.0.0.1:' + server.address().port + '/')
  await p.evaluate((v) => localStorage.setItem('da.record', JSON.stringify(v)), profile)
  await p.reload()
  const click = (k) =>
    p
      .locator('[data-a="' + k + '"]:visible')
      .first()
      .click()
  const key = (k) => p.keyboard.press(k)
  const wait = async (f) => {
    for (let i = 0; i < 160; i++) {
      if (f()) return
      await p.waitForTimeout(45)
    }
    throw Error('等待超时 ' + String(f) + ' ' + errors.join(','))
  }
  await click('resume')
  await p.locator('#enter:enabled').click()
  await wait(() => [...rooms.values()].some((r) => r.game.players[0].ready))
  const game = [...rooms.values()][0].game,
    a = game.players[0]
  game.sleep = 1000
  assert.equal(a.bag[0], 'lamp')
  assert.equal(await p.locator('#quick').count(), 0)
  const bar = p.locator('#pocketsHUD.on:visible')
  await bar.waitFor()
  assert.match(await bar.innerText(), /手电筒.*杏仁水.*诱光棒.*背包/s)
  await bar.waitFor({ state: 'hidden', timeout: 5500 })
  await key('2')
  await bar.waitFor()
  await p.locator('#pocketsHUD .held').filter({ hasText: '杏仁水' }).waitFor()
  await p.waitForTimeout(200)
  await p.screenshot({ path: dir + '/pockets.jpg', quality: 94 })
  await key('1')
  await wait(() => a.slot === 0)
  await key('b')
  const cell = (i) => p.locator('.kit [data-a="' + i + '"]')
  await cell(0).waitFor()
  await p.mouse.move(4, 4)
  await p.waitForTimeout(640)
  for (const [width, height] of [
    [1440, 900],
    [960, 540],
    [1280, 1024],
    [2560, 1080],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(180)
    assert.equal(await p.locator('.square').count(), 12)
    assert.ok(
      await p.locator('.square,.inspection,.kitTools,.kitTitle').evaluateAll((nodes) =>
        nodes.every((e) => {
          const r = e.getBoundingClientRect()
          return (
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            r.left >= 0 &&
            r.right <= innerWidth &&
            e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
          )
        }),
      ),
      'layout ' + width,
    )
    if (width === 1920) await p.screenshot({ path: dir + '/bag.jpg', quality: 91 })
    await cell(4).hover()
    await p.locator('.detail:visible').waitFor()
    assert.match(await p.locator('.detail').innerText(), /引开听觉型/)
    if (width === 1920) await p.screenshot({ path: dir + '/hover.jpg', quality: 90 })
    await p.mouse.move(4, 4)
    await p.locator('.condition:visible').waitFor()
  }
  await cell(3).dragTo(cell(0))
  await wait(() => a.bag[0] === 'bar' && a.bag[3] === 'lamp')
  await p.locator('.pockets [data-item="bar"]').waitFor()
  await cell(3).click({ button: 'right' })
  await wait(() => a.bag[0] === 'lamp')
  await key('2')
  await wait(() => a.slot === 1)
  await key('b')
  await p.locator('.kit').waitFor({ state: 'hidden' })
  for (const mode of ['2', '0']) {
    await key('p')
    await click('settings')
    await p.locator('[data-setting=pockets]').selectOption(mode)
    await click('back')
    await click('continue')
    await p.waitForFunction(
      (mode) => JSON.parse(localStorage.getItem('da.settings')).pockets === Number(mode),
      mode,
    )
    if (mode === '2') {
      await p.waitForTimeout(3000)
      await bar.waitFor()
    } else {
      await key('3')
      await wait(() => a.slot === 2)
      await p.locator('#pocketsHUD').waitFor({ state: 'hidden' })
    }
  }
  assert.deepEqual(errors, [])
  console.log('背包五种分辨率，悬停、拖放、右键装备、数字切换与收起通过')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
