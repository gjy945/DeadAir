// 验证真实浏览器从菜单走连续线路。这里只跳过整关谜题，切层、保存和重连走正式网络协议。
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags, card } from './graphics.mjs'
import { campaign, episodes } from '../public/levels.js'
import { advance } from '../src/operations.mjs'
import { useShift } from '../src/nightshift.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, args: rendererFlags() })
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text().slice(0, 350))
      errors.push(m.text().slice(0, 350))
    }
  })
  page.setDefaultTimeout(90000)
  const click = (k) =>
    page
      .locator('[data-a="' + k + '"]:visible')
      .first()
      .click()
  const enter = async (n) => {
    await page.locator('#enter:enabled').waitFor()
    assert.equal(await page.locator('.leader h2').innerText(), episodes[n].title)
    await page.locator('#enter:enabled').click()
    await page.locator('#hud').waitFor({ state: 'visible' })
    console.log('读带', episodes[n].title)
  }
  await page.goto('http://127.0.0.1:' + server.address().port)
  await click('chapters')
  for (const [width, height] of [
    [960, 540],
    [1920, 1080],
    [1366, 768],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(250)
    const list = page.locator('.chapterList')
    const result = await list.evaluate((el) => ({
      width: el.scrollWidth - el.clientWidth,
      height: el.scrollHeight - el.clientHeight,
      bottom: el.getBoundingClientRect().bottom,
    }))
    console.log(width, height, result)
    assert.equal(result.width, 0)
    assert.ok(result.bottom <= height)
    assert.deepEqual(
      await list.locator('button span:nth-child(2)').allTextContents(),
      campaign.order.map((i) => episodes[i].title),
    )
  }
  await page.setViewportSize({ width: 960, height: 540 })
  await click('back')
  await page.evaluate(async () => {
    const { World } = await import('/world.js')
    window.decoded = []
    const load = World.prototype.load
    World.prototype.load = async function (map, from) {
      const result = await load.call(this, map, from)
      window.decoded.push(map.episode)
      return result
    }
  })
  await click('new')
  await enter(0)
  console.log(await page.evaluate(card))
  const g = [...rooms.values()][0].game,
    p = g.players[0]
  assert.equal(g.continuous, true)
  await page.waitForFunction(() => document.querySelector('#reticle').dataset.target === 'lamp')
  await page.keyboard.press('f')
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('da.record')).save.kit.bag[0] === 'lamp')
  g.state.stage = g.map.zones.length - 1
  advance(g)
  g.sleep = 1e4
  const gate = g.map.exit
  Object.assign(p, { x: gate.x, z: gate.z + 1.5, relocated: (p.relocated || 0) + 1, immune: 120 })
  await page.waitForFunction(() => window.decoded.includes(10))
  await page.waitForFunction(() => document.querySelector('#reticle').dataset.target === 'X')
  await page.keyboard.press('f')
  await enter(10)
  assert.deepEqual(await page.evaluate(() => window.decoded), [0, 10])
  console.log('穿过黄厅墙缝，仓库只加载一次')
  const n = g.state.empty === 1 ? 2 : 1
  useShift(
    g,
    p,
    g.map.items.find((o) => o.n === n),
  )
  await page.waitForFunction((n) => JSON.parse(localStorage.getItem('da.record')).save.done.includes(n), n)
  await page.reload()
  await click('resume')
  await enter(10)
  const fresh = [...rooms.values()].find((r) => r.game !== g).game
  assert.ok(fresh.continuous && fresh.crossroads)
  assert.equal(fresh.players[0].bag[0], 'lamp')
  assert.equal(fresh.state.cells, 1)
  assert.deepEqual(fresh.state.done, [n])
  fresh.evacuate(fresh.players[0])
  await enter(3)
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('da.record')).visited), [0, 10, 3])
  const host = fresh.players[0]
  fresh.evacuate(host)
  await enter(1)
  fresh.evacuate(host)
  await enter(14)
  await page.waitForFunction(() => document.querySelector('#reticle').dataset.target === 'drive')
  await page.keyboard.press('f')
  await page.keyboard.down('w')
  await page.waitForTimeout(1600)
  await page.keyboard.up('w')
  assert.ok(fresh.state.road.started && fresh.state.road.distance > 0)
  await page.keyboard.down('Tab')
  await page.getByText('行车记录', { exact: true }).waitFor()
  await page.keyboard.up('Tab')
  fresh.evacuate(host)
  await enter(12)
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('da.record')).save.level === 12)
  await page.keyboard.down('Tab')
  await page.waitForSelector('#chart')
  await page.keyboard.up('Tab')
  assert.equal(fresh.map.l.layer.number, 9)
  const first = fresh.map.items.find((o) => o.n === 1)
  useShift(fresh, host, first)
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('da.record')).save.done[0] === 1)
  await page.reload()
  await click('resume')
  await enter(12)
  const resumed = [...rooms.values()].find((r) => r.game !== fresh && r.game.map.episode === 12).game
  assert.deepEqual(resumed.state.done, [1])
  assert.equal(resumed.players[0].bag[0], 'lamp')
  resumed.evacuate(resumed.players[0])
  await enter(campaign.next(12))
  await page.keyboard.down('Tab')
  await page.getByText('放映队路线图', { exact: true }).waitFor()
  await page.keyboard.up('Tab')
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('da.record')).save.level === 15)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  wss.close()
  server.close()
}
