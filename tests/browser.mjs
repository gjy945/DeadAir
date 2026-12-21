import { samples } from '../public/audio.js'
import { plugs } from './plug.mjs'
import { aimGlass } from './film-operator.mjs'
import { weights } from './weights.mjs'
import { reel, approaching } from '../public/afterimage.js'
// 集成测试使用独立临时服务。长距离移动已由 game.test 覆盖，本脚本直接把测试角色放到各台设备前，
// 再从真实浏览器按 F、解谜、切层和检查 WebGL。运行版本不暴露调试接口。
import { chromium } from 'playwright-core'
import { choose, toKey } from './operator.mjs'
import { column, knockReady, rapCount } from '../public/night.js'
import { selectSite } from './journey.mjs'
import { serve } from '../server.mjs'
import { once } from 'node:events'
import { chrome, rendererFlags, card } from './graphics.mjs'
import { mkdirSync } from 'node:fs'
import { layers } from '../public/layers.js'
import { point, len, campaign, episodes } from '../public/levels.js'
import assert from 'node:assert/strict'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({ executablePath: chrome, headless: true, args: rendererFlags() })
const errors = []
const dir = (process.env.SHOT_DIR || '.work/checks') + '/'
mkdirSync(dir, { recursive: true })
const delay = (n) => new Promise((r) => setTimeout(r, n))
async function until(fn, desc) {
  const end = Date.now() + 18000
  while (!fn()) {
    if (Date.now() > end) throw Error('未通过 ' + desc)
    await delay(70)
  }
}
async function page() {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } })
  p.setDefaultTimeout(30000)
  p.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('未能载入声音')) errors.push(m.text().slice(0, 800))
  })
  p.on('pageerror', (e) => errors.push(e.stack))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  await p.addInitScript(() => {
    const orig = AudioContext.prototype.decodeAudioData
    window.decodedClips = 0
    AudioContext.prototype.decodeAudioData = async function (...args) {
      const b = await orig.apply(this, args)
      window.decodedClips++
      return b
    }
  })
  await p.goto(url)
  return p
}
const shot = async (p, key) => {
  await p.waitForTimeout(300)
  await p.screenshot({ path: dir + key + '.jpg', quality: 94 })
}
const click = (p, k) =>
  p
    .locator('[data-a="' + k + '"]:visible')
    .first()
    .click()
async function enter(p) {
  await p.locator('#enter:enabled').click()
  await p.locator('#hud').waitFor({ state: 'visible' })
}
try {
  const a = await page()
  await a.setViewportSize({ width: 1440, height: 810 })
  await shot(a, 'menu')
  await a.setViewportSize({ width: 960, height: 540 })
  await click(a, 'settings')
  await a.locator('[data-setting=quality]').selectOption('0.8')
  await click(a, 'back')
  // 这条测试专门走 2.21 的十卷路线，验证旧档能读到结局。
  await a.evaluate(() =>
    localStorage.setItem(
      'da.record',
      JSON.stringify({ level: 0, unlock: 0, playing: true, save: { level: 0, rev: 4, stage: -1 } }),
    ),
  )
  await a.reload()
  await click(a, 'resume')
  await a.locator('#enter:enabled').waitFor()
  assert.equal(await a.locator('.leader h2').innerText(), layers[0].label)
  console.log('WebGL 2', await a.evaluate(card))
  await shot(a, 'leader')
  await enter(a)
  let g = [...rooms.values()][0].game,
    me = g.players[0]
  assert.ok(g.solo)
  await a.waitForFunction((count) => window.decodedClips === count, Object.keys(samples).length)
  const lamp = async () => {
    await a.mouse.down({ button: 'right' })
    await a.mouse.up({ button: 'right' })
    await delay(310)
  }
  await a.keyboard.press('f')
  await until(() => me.bag[0] === 'lamp', '拾取手电')
  const start = { x: me.x, z: me.z }
  await a.keyboard.down('w')
  await until(() => len(start, me) > 0.6, 'W 前进')
  await a.keyboard.up('w')
  await lamp()
  await until(() => me.light, '手电')
  await a.keyboard.press('c')
  await until(() => me.low, '蹲行')
  await a.keyboard.press('c')
  await lamp()
  await a.keyboard.down('Tab')
  await a.locator('#chart').waitFor({ state: 'visible' })
  await shot(a, 'map')
  const brief = await a.locator('#brief').innerText()
  await a.keyboard.press('n')
  assert.equal(await a.locator('#brief').innerText(), brief)
  assert.doesNotMatch(brief, /查看思路|再想想/)
  await a.keyboard.press('m')
  await a.waitForFunction(() => document.getElementById('brief').innerText.includes('总平面图'))
  await shot(a, 'overview')
  await a.keyboard.press('m')
  await a.keyboard.up('Tab')
  await a.keyboard.press('p')
  await until(() => g.paused, '单人暂停')
  await click(a, 'settings')
  await shot(a, 'settings')
  await click(a, 'back')
  await click(a, 'continue')
  await until(() => !g.paused, '取消暂停')
  console.log('菜单、视角、全部采样解码、移动、手电、蹲行、地图、暂停设置通过')
  async function use(s) {
    const o = g.map.items.find((x) => x.s === String(s))
    // 测试直接换机位也要带上与电梯、切入墙纸相同的换位序号。
    Object.assign(me, point(o.i, o.j), { relocated: me.relocated + 1, baseY: 0, lift: 0, vy: 0 })
    g.sleep = 10000
    me.immune = 10000
    const yaw = Math.atan2(me.x - o.x, me.z - o.z)
    // 合成相对鼠标输入，以服务端收到的朝向验证视角。
    if (!(await a.evaluate(() => !!document.pointerLockElement))) await a.locator('#view').click()
    await a.evaluate(
      (dx) => {
        while (dx) {
          const n = Math.max(-100, Math.min(100, dx))
          document.dispatchEvent(new MouseEvent('mousemove', { movementX: n }))
          dx -= n
        }
      },
      Math.round((me.yaw - yaw) / 0.0022),
    )
    await until(() => Math.cos(me.yaw - yaw) > 0.98, '朝向 ' + s)
    await a.waitForFunction((target) => document.querySelector('#reticle').dataset.target === target, o.s)
    await delay(195)
    const type = o.kind === 'field' && g.map.zones[o.sector].task.type
    const press = async () => {
      await a.keyboard.press('f')
      await delay(370)
    }
    if (type === 'negative') {
      await a.keyboard.down('r')
      await delay(2000)
    }
    if (type === 'bleach') {
      if (!me.light) await lamp()
      await delay(240)
      await press()
      await lamp()
      await delay(240)
    }
    if (type === 'knock') {
      await press()
      const count = rapCount(g.state.nonce, o.site)
      await delay(knockReady * 1000 + 90)
      for (let k = 1; k < count; k++) await press()
    }
    if (type === 'tide') await until(() => column(g.time, o.site) < 0.21, '潮位')
    await a.keyboard.press('f')
    if (type === 'bleach') {
      await aimGlass(a, g.state.nonce)
      await shot(a, 'xray')
      await a.keyboard.press('Space')
    }
    if (type === 'tide') {
      await a.locator('.sluice').waitFor()
      for (const k of weights(g.state.nonce)) await a.keyboard.press(String(1 + k))
      await delay(550)
      await shot(a, 'sluice')
      await a.keyboard.press('Space')
    }
    if (type === 'negative') {
      await delay(390)
      await a.keyboard.up('r')
      await a.waitForFunction(
        () =>
          document.querySelectorAll('.exposure img').length === 12 &&
          [...document.querySelectorAll('.exposure img')].every((im) => im.naturalWidth),
      )
      for (const k of [
        'ArrowRight',
        'ArrowRight',
        String(1 + reel(g.state.nonce).findIndex(approaching)),
        'Space',
      ])
        await a.keyboard.press(k)
    }
    if (type === 'knock') await delay(1050)
    await delay(485)
  }
  const orders = [
    [1],
    [1, 2, 3],
    [2, 1, 3],
    [1, 2, 3],
    [2, 4],
    [1, 2, 3],
    [1, 3, 2],
    [1, 2, 3],
    [1, 2],
    [3, 1, 2],
  ]
  for (let i = 0; i < 10; i++) {
    assert.equal(g.idx, i)
    if (i !== 0) await enter(a)
    g.sleep = 10000
    await shot(a, 'level' + (i + 1))
    assert.equal(await a.locator('#task,#prompt').count(), 0)
    assert.equal(await a.locator('#legend kbd').count(), 0)
    assert.ok((await a.locator('#reticle').count()) === 1)
    for (const key of orders[i]) {
      await use(key)
      if (i === 1 && key === 3) {
        await a.locator('#switches').waitFor()
        await shot(a, 'switch')
        await click(a, '0')
        await delay(300)
        await click(a, '2')
      }
      if (i === 3 && key === 3) await use('G')
      if (((i === 3 || i === 5) && key === 3) || (i === 8 && key === 2)) {
        await a.locator('#digits').waitFor()
        const answer = i === 5 ? [...g.answer].reverse().join('') : g.answer
        for (const v of answer) await a.keyboard.press(v)
        await a.keyboard.press('Enter')
      }
      if (i === 7) {
        for (let r = 1; r < [3, 4, 3][key - 1]; r++) {
          await a.keyboard.press('f')
          await delay(360)
        }
      }
    }
    await until(() => g.state.stage === 0, '外线解锁 ' + i)
    await a.locator('#overlay').waitFor({ state: 'hidden' })
    await use('G')
    await until(() => len(me, g.map.zones[0].gate.entry) < 1, '电梯接驳')
    if (i === 0) {
      await a.keyboard.press('j')
      await until(() => g.state.ringback?.end > g.time && g.state.redial == null, '远程回拨')
      await a.keyboard.down('Tab')
      await a.locator('#chart').waitFor({ state: 'visible' })
      await shot(a, 'sector')
      await a.keyboard.up('Tab')
      await a.keyboard.press('p')
      await until(() => g.paused, '暂停存档')
      await click(a, 'leave')
      await click(a, 'resume')
      await enter(a)
      const old = g
      await until(
        () => [...rooms.values()].some((room) => room.game !== old && room.game.players[0]?.ready),
        '读取存档',
      )
      g = [...rooms.values()].find((room) => room.game !== old && room.game.players[0]?.ready).game
      me = g.players[0]
      assert.equal(g.state.stage, 0)
      assert.deepEqual(g.state.done, old.state.done)
      g.sleep = 1e6
    }
    let steps = 0
    while (!g.state.open) {
      if (++steps > 45) throw Error('本层未能推进 ' + i + '/' + g.state.stage)
      const n = g.state.stage,
        z = g.map.zones[n],
        task = z.task,
        f = g.state.field
      const o = selectSite(z, f, me, g.map, g.state.nonce)
      const prev = f.used.length
      if (me.low) {
        await a.keyboard.press('c')
        await until(() => !me.low, '站起')
      }
      await use(o.s)
      if (task.type === 'ring' && prev === 2) {
        await a.locator('.patchbox').waitFor()
        await a.keyboard.press('a')
        for (const k of plugs(g.state.nonce)) await a.keyboard.press(String(k + 1))
        await until(() => f.plugs.length === 3, '三路接线')
        await shot(a, 'relay')
        await a.keyboard.press('Space')
      }
      if (task.family) {
        await a.locator('#instrument').waitFor()
        if (o.site === 0) await shot(a, task.type)
        let guard = 0
        while (g.state.stage === n && !f.used.includes(o.site) && ++guard < 230) {
          const key = choose(task, f.work?.[o.site], g.time)
          if (key) await a.keyboard.press(toKey(key))
          await delay(key ? 205 : 66)
        }
        await a.locator('#overlay').waitFor({ state: 'hidden' })
      }
      await until(
        () => g.state.stage > n || f.used.length !== prev,
        '接通 ' + i + '/' + n + ' ' + o.s + ' ' + task.type,
      )
      if (g.state.stage > n) console.log('通过分区', i + 1, n + 1, task.type)
    }
    await until(() => g.state.open, '出口解锁 ' + i)
    await a.locator('#overlay').waitFor({ state: 'hidden' })
    await use('X')
    if (i === 8) {
      await until(() => me.backstage, '乘电梯返回空剧场')
      await use('U')
    }
    await until(() => g.idx === i + 1 || g.phase === 'end', '进入下一层')
    console.log('浏览器第 ' + (i + 1) + ' 层通过')
  }
  await a.getByRole('heading', { name: '无人接听' }).waitFor()
  await shot(a, 'ending')
  await click(a, 'back')
  const record = await a.evaluate(() => JSON.parse(localStorage.getItem('da.record')))
  assert.ok(record.finished && record.unlock === 9)
  await a.reload()
  await click(a, 'chapters')
  await shot(a, 'chapters')
  assert.equal(await a.locator('.chapterList button:disabled').count(), 0)
  const names = await a.locator('.chapterList button span:nth-child(2)').allTextContents()
  assert.deepEqual(
    names,
    campaign.order.map((i) => episodes[i].title),
  )
  console.log('选关使用十个官方 Level 编号和中文名称')
  await click(a, 'back')
  const b = await page()
  await click(a, 'online')
  await a.fill('#name', '甲')
  await a.selectOption('#start', 'route-4')
  assert.equal(await a.locator('#start option').count(), episodes.length + 2)
  await click(a, 'host')
  await a.locator('.roomno').waitFor()
  const code = await a.locator('.roomno').textContent()
  await b.goto(url + '/?room=' + code)
  await b.fill('#name', '乙')
  await click(b, 'join')
  await a.getByText('乙', { exact: true }).waitFor()
  await click(a, 'go')
  await enter(a)
  await enter(b)
  const room = rooms.get(code).game
  await until(() => room.players.every((p) => p.ready), '两台浏览器都准备好')
  assert.equal(room.idx, 4)
  room.sleep = 10000
  await b.keyboard.press('z')
  await a.waitForFunction(() => document.querySelector('#party').innerText.includes('乙'))
  await b.keyboard.press('f')
  await until(() => room.players[1].bag[0] === 'lamp', '队友拾取手电')
  await b.mouse.down({ button: 'right' })
  await b.mouse.up({ button: 'right' })
  await until(() => room.players[1].light, '队友手电同步')
  await b.keyboard.down('w')
  await delay(780)
  await b.keyboard.up('w')
  await shot(a, 'coop')
  await b.close()
  await until(() => room.players.length === 1, '断开清理')
  await a.close()
  console.log('双浏览器开房、加入、同层显示、队友标记、手电与离开通过')
  assert.deepEqual(errors, [])
} catch (e) {
  console.error(errors)
  for (const ctx of browser.contexts())
    for (const p of ctx.pages()) {
      console.error((await p.locator('body').innerText()).slice(0, 900))
      await shot(p, 'error')
    }
  throw e
} finally {
  await browser.close()
  for (const c of wss.clients) c.terminate()
  server.close()
}
