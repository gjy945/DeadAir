// 四个独立浏览器上下文使用同一个局域网服务。只预置选关解锁标记，进房后一律走真人输入通路。
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import { mkdir } from 'node:fs/promises'
import { setTimeout as pause } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, card, rendererFlags } from './graphics.mjs'
import { layers } from '../public/layers.js'
const { server, wss, rooms } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
const dir = process.env.SHOT_DIR || '.work/group'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: [...rendererFlags(), '--no-proxy-server'],
})
const errors = []
let guest = 0
const click = (p, name) => p.locator('[data-a="' + name + '"]').click()
const title = (p, name) => p.getByRole('heading', { name, exact: true }).waitFor()
const take = (p, name) => p.screenshot({ path: dir + '/' + name + '.jpg', quality: 95 })
const wait = async (fn, tag) => {
  const end = Date.now() + 12000
  while (!fn()) {
    if (Date.now() > end) throw Error('等待超时 ' + tag)
    await pause(40)
  }
}
async function launch(code = '', name = '') {
  const p = await browser.newPage({ viewport: { width: code ? 880 : 1280, height: code ? 495 : 720 } })
  const quality = code ? [1, 0.8, 0.6, 0.8][guest++] : 1.25
  await p.addInitScript((q) => localStorage.setItem('da.settings', JSON.stringify({ quality: q })), quality)
  p.on('pageerror', (e) => {
    if (errors.length < 8) errors.push(e.stack || e.message)
  })
  p.on('response', (e) => {
    if (e.status() >= 400) errors.push(e.url())
  })
  p.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 760))
  })
  if (!code)
    await p.addInitScript(() =>
      localStorage.setItem('da.record', JSON.stringify({ unlock: 9, level: 4, playing: false })),
    )
  await p.goto(origin + (code ? '?room=' + code : ''))
  if (code) {
    await p.locator('#code').waitFor()
    assert.equal(await p.inputValue('#code'), code)
    if (name === '老魏') {
      await p.fill('#hostIP', new URL(origin).host)
      await p.fill('#code', '12345')
      await click(p, 'join')
      assert.match(await p.locator('#notice').innerText(), /六位/)
      await p.fill('#code', code)
    }
    await p.fill('#name', name)
    await click(p, 'join')
  }
  return p
}
async function enter(p) {
  await p.locator('#enter:enabled').click({ timeout: 55000 })
  await p.waitForSelector('#hud')
  const data = await p.evaluate(() => ({
    quality: JSON.parse(localStorage.getItem('da.settings')).quality,
    hd: performance.getEntriesByType('resource').filter((i) => i.name.includes('/tex/hd/')).length,
  }))
  assert.equal(data.quality > 1, data.hd > 0)
  console.log('客户端档位、高清材质请求数', data)
}
try {
  const a = await launch()
  await click(a, 'chapters')
  await title(a, '章节选择')
  for (const [width, height] of [
    [960, 540],
    [1920, 1080],
    [1366, 768],
    [1280, 720],
  ]) {
    await a.setViewportSize({ width, height })
    await pause(320)
    const dims = await a.evaluate(() => {
      const list = Array.from(document.querySelectorAll('.chapterList .choose'))
      const parent = document.querySelector('.chapterList').parentElement
      const box = parent.getBoundingClientRect()
      return {
        visible: list.filter(
          (o) =>
            o.getBoundingClientRect().bottom <= box.bottom + 0.01 && o.getBoundingClientRect().top >= box.top,
        ).length,
        first: list[0].innerText,
        last: list.at(-1).innerText,
        inside: box.bottom <= innerHeight,
        scroll: parent.scrollHeight - parent.clientHeight,
        overflow: parent.scrollWidth - parent.clientWidth,
      }
    })
    console.log('选关窗口', width, height, dims.visible, '项，纵向多出', dims.scroll, '横向多出', dims.overflow)
    assert.equal(dims.visible, 10)
    assert.equal(dims.overflow, 0)
    assert.ok(dims.inside)
    assert.ok(dims.last.includes(layers[9].label))
    await take(a, 'chapters-' + width)
  }
  await click(a, 'back')
  await click(a, 'help')
  await click(a, 'source')
  await title(a, '层级出处')
  const links = await a.locator('.sourceList a').evaluateAll((tags) => tags.map((e) => e.href))
  assert.deepEqual(
    links,
    layers.flatMap((v) => [v.source, v.publicForum, v.forum]),
  )
  await pause(310)
  await take(a, 'forum')
  console.log('十层中文正文、英文公开讨论和中文讨论入口共', links.length, '条，地址顺序通过')
  await click(a, 'back')
  await click(a, 'back')
  await click(a, 'online')
  await a.fill('#name', '林秋')
  await a.selectOption('#start', '4')
  await click(a, 'host')
  const code = await a.locator('.roomno').textContent()
  const game = rooms.get(code).game
  const others = []
  for (const name of ['老魏', '何师傅', '夜班员']) others.push(await launch(code, name))
  const [b, c, d] = others
  await wait(() => game.players.length === 4, '组队')
  await a.getByText('夜班员', { exact: true }).waitFor()
  await take(a, 'roster')
  await click(a, 'go')
  await Promise.all([a, ...others].map(enter))
  await wait(() => game.players.every((p) => p.ready), '读带')
  assert.equal(game.idx, 4)
  console.log('四浏览器已同时读入', layers[game.idx].label, await a.evaluate(card))
  await a.keyboard.press('f')
  await wait(() => game.players[0].bag[0] === 'lamp', '拾取手电')
  const x = game.players[1].x,
    z = game.players[1].z
  await Promise.all(others.map((p) => p.keyboard.down('w')))
  await wait(() => game.players[1].z < z - 2.3, '第一组行走')
  await b.keyboard.up('w')
  await wait(() => game.players[2].z < z - 3.55, '第二组行走')
  await c.keyboard.up('w')
  await wait(() => game.players[3].z < z - 5.2, '第三组行走')
  await d.keyboard.up('w')
  assert.ok(Math.abs(game.players[1].x - x) < 0.5)
  await c.keyboard.press('c')
  await a.mouse.click(410, 235, { button: 'right' })
  await wait(() => game.players[2].low && game.players[0].light, '蹲行和手电')
  await b.keyboard.press('v')
  await Promise.all(
    [a, c, d].map((p) => p.waitForFunction(() => document.querySelector('#party').innerText.includes('老魏'))),
  )
  await take(a, 'four')
  await a.keyboard.down('Tab')
  await a.waitForFunction(() => document.getElementById('brief').innerText.includes('何师傅'))
  await pause(300)
  await take(a, 'four-map')
  await a.keyboard.up('Tab')
  // 用缩短的倒地倒计时隔离观战逻辑，切换镜头仍然使用键盘。
  const fallen = game.players[0]
  for (const q of game.players) Object.assign(q, { immune: 30, down: 0 })
  fallen.down = 0.18
  await wait(() => fallen.spectator, '救援超时')
  const target = () => a.locator('#status').innerText()
  await a.waitForFunction(() => document.querySelector('#status').innerText.includes('观战'))
  const original = await target()
  await a.keyboard.press('e')
  await a.waitForFunction(
    (v) =>
      document.querySelector('#status').innerText.includes('观战') &&
      !document.querySelector('#status').innerText.includes(v),
    original,
  )
  await pause(400)
  await take(a, 'spectate')
  console.log(original, '切换', await target())
  await a.keyboard.press('q')
  await a.waitForFunction((v) => document.querySelector('#status').innerText.includes(v), original)
  await a.close()
  await wait(() => game.players.length === 3 && game.host === game.players[0].id, '房主移交')
  const e = await launch(code, '补线员')
  await enter(e)
  await wait(() => game.players.length === 4 && game.players.at(-1).ready, '新玩家补位')
  await e.keyboard.press('v')
  await b.waitForFunction(() => document.querySelector('#party').innerText.includes('补线员'))
  await Promise.all([b, c, d, e].map((p) => p.close()))
  await wait(() => rooms.size === 0, '空房回收')
  assert.deepEqual(errors, [])
  console.log('真实键盘输入、行走、蹲行、标记、手电、房主离开、队员接手、中途补位、空房回收通过')
} catch (e) {
  console.error(errors)
  for (const ctx of browser.contexts())
    for (const p of ctx.pages()) console.error((await p.locator('body').innerText()).slice(0, 320))
  throw e
} finally {
  await browser.close()
  for (const c of wss.clients) c.terminate()
  wss.close()
  server.closeAllConnections()
  server.close()
}
