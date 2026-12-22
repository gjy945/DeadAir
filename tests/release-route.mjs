// Exercise the production client and server in one browser session. We skip
// puzzle solving here. Level-specific input runs cover it separately.
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { serve } from '../server.mjs'
import { chrome, rendererFlags, card } from './graphics.mjs'
import { campaign, episodes } from '../public/levels.js'
const dir = process.env.SHOT_DIR || '.work/release30/route'
mkdirSync(dir, { recursive: true })
const { server, wss, rooms } = serve(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, args: rendererFlags() })
const errors = [],
  results = []
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  page.setDefaultTimeout(110000)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.stack)
  })
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('预读失败')) {
      errors.push(m.text())
      console.error(m.text().slice(0, 500))
    }
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.evaluate(async () => {
    const { World } = await import('/world.js')
    const load = World.prototype.load,
      draw = World.prototype.draw
    window.loaded = []
    World.prototype.load = async function (map, ...args) {
      await load.call(this, map, ...args)
      window.loaded.push(map.episode)
    }
    World.prototype.draw = function (...args) {
      draw.call(this, ...args)
      window.active = this
    }
  })
  await page.locator('[data-a=new]').click()
  for (const [i, id] of campaign.order.entries()) {
    const number = episodes[id].layer.number
    await page.locator('#enter:enabled').waitFor()
    assert.equal(await page.locator('.leader h2').innerText(), episodes[id].title)
    const game = [...rooms.values()][0].game,
      player = game.players[0]
    assert.equal(game.map.episode, id)
    await page.locator('#enter').click()
    await page.locator('#hud').waitFor({ state: 'visible' })
    if (!i) {
      console.log(await page.evaluate(card))
      await page.waitForFunction(() => document.querySelector('#reticle').dataset.target === 'lamp')
      await page.keyboard.press('f')
    }
    await page.waitForFunction((id) => {
      const log = JSON.parse(localStorage.getItem('da.record'))
      return log.save.level === id && log.save.kit.bag[0] === 'lamp'
    }, id)
    assert.equal(player.bag[0], 'lamp')
    const stat = await page.evaluate(() => {
      const w = window.active,
        gl = w.renderer.getContext(),
        log = JSON.parse(localStorage.getItem('da.record'))
      return {
        level: w.map.episode,
        gl: gl.getError(),
        lost: gl.isContextLost(),
        visited: log.visited,
        loaded: window.loaded,
        ...w.renderer.info.memory,
      }
    })
    assert.equal(stat.level, id)
    assert.equal(stat.lost, false)
    assert.equal(stat.gl, 0)
    assert.deepEqual(stat.visited, campaign.order.slice(0, i + 1))
    assert.deepEqual(stat.loaded, campaign.order.slice(0, i + 1))
    assert.deepEqual(errors, [])
    await page.locator('#view').screenshot({ path: dir + '/' + number + '.jpg', quality: 94 })
    const start = Date.now()
    const next = await page.evaluate(async () => {
      const w = window.active
      const ready = await w.threshold.prepare()
      return ready?.map.episode
    })
    assert.equal(next, campaign.next(id))
    const row = {
      number,
      preloadMs: Date.now() - start,
      geometries: stat.geometries,
      textures: stat.textures,
      gl: stat.gl,
    }
    console.log(i + 1, row)
    results.push(row)
    writeFileSync(dir + '/route.json', JSON.stringify(results, null, 2))
    game.evacuate(player)
  }
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('da.record')).finished)
  assert.equal(await page.locator('#overlay h2').innerText(), '无人接听')
  assert.deepEqual(errors, [])
  console.log('连续读带、手电、存档、全部三十关与普通结局检查通过')
} finally {
  await browser.close()
  for (const c of wss.clients) c.terminate()
  server.close()
}
