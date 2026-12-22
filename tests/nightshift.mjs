import { dockName, fileSlot, liveWire, shattering } from '../public/office.js'
import { stopMetres, finishLine, dispatchCode, railPoint } from '../public/freight.js'
// 独立服务上通过菜单、鼠标和键盘完成两盘支线。省略步行，用服务器的换位序号切到设备前。
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdir } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
import { point } from '../public/levels.js'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, args: rendererFlags() })
const dir = process.env.SHOT_DIR || '.work/shift'
await mkdir(dir, { recursive: true })
try {
  for (const level of process.env.OFFICE
    ? [11]
    : process.env.FREIGHT
      ? [10]
      : process.env.SPIRAL
        ? [13]
        : process.env.SUBURB
          ? [12]
          : [10, 11]) {
    const p = await browser.newPage({
      viewport: process.env.FULLHD ? { width: 1920, height: 1080 } : { width: 1280, height: 720 },
    })
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.stack)
    })
    p.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text())
        console.log(msg.text().slice(0, 260))
      }
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await p.addInitScript(() =>
      localStorage.setItem(
        'da.record',
        JSON.stringify({ level: 4, unlock: 6, playing: true, tapes: 1, save: { level: 4 } }),
      ),
    )
    await p.goto('http://127.0.0.1:' + server.address().port)
    const click = (k) =>
      p
        .locator('[data-a="' + k + '"]:visible')
        .first()
        .click()
    const shot = async (key) => p.screenshot({ path: dir + '/' + level + '-' + key + '.jpg', quality: 93 })
    let guest
    if (process.env.COOP) {
      await click('online')
      await p.selectOption('#start', String(level))
      await click('host')
      const code = await p.locator('.roomno').textContent()
      guest = await browser.newPage({ viewport: { width: 960, height: 540 } })
      guest.on('pageerror', (e) => errors.push(e.message))
      await guest.goto('http://127.0.0.1:' + server.address().port + '/?room=' + code)
      await guest.fill('#name', '夜班搭档')
      await guest.locator('[data-a=join]').click()
      await p.getByText('夜班搭档', { exact: true }).waitFor()
      await click('go')
      await guest.locator('#enter:enabled').click({ timeout: 50000 })
    } else {
      await click('chapters')
      await click('side')
      await click(level)
    }
    await p.locator('#enter:enabled').click({ timeout: 50000 })
    await p.waitForSelector('#hud')
    const g = [...rooms.values()].find((r) => r.game.map.episode === level).game,
      me = g.players[0]
    g.sleep = 10000
    for (const player of g.players) player.immune = 9000
    await p.keyboard.press('f')
    await delay(1100)
    await shot('entry')
    await p.keyboard.down('Tab')
    await p.waitForSelector('#chart')
    await shot('map')
    await p.keyboard.up('Tab')
    const main = p
    const use = async (s, p = main, me = g.players[p === guest ? 1 : 0]) => {
      const o =
        level === 13
          ? g.map.items.find((o) => o.n === 1 && o.channel === (g.state.nonce & 1))
          : g.map.items.find((o) => o.s === String(s))
      Object.assign(me, level === 13 ? { x: o.x, z: o.z + 1.47 } : point(o.i, o.j), {
        relocated: me.relocated + 1,
        baseY: o.baseY || 0,
        lift: 0,
        vy: 0,
      })
      if (o.task === 'screen') me.x -= 0.57
      const yaw = Math.atan2(me.x - o.x, me.z - o.z)
      if (!(await p.evaluate(() => !!document.pointerLockElement))) await p.locator('#view').click()
      await p.evaluate(
        (dx) => {
          while (dx) {
            const n = Math.max(-100, Math.min(100, dx))
            document.dispatchEvent(new MouseEvent('mousemove', { movementX: n }))
            dx -= n
          }
        },
        Math.round((me.yaw - yaw) / 0.0022),
      )
      if (o.kind === 'film') {
        const pitch =
          { radio: -0.51, reel: -0.57, wash: -0.68, departure: -0.49, load: -0.47, files: -0.14 }[o.task] ?? 0
        await p.evaluate(
          (dy) => {
            while (dy) {
              const n = Math.max(-100, Math.min(100, dy))
              document.dispatchEvent(new MouseEvent('mousemove', { movementY: n }))
              dy -= n
            }
          },
          Math.round((me.pitch - pitch) / 0.0022),
        )
      }
      await p.waitForFunction((k) => document.querySelector('#reticle').dataset.target === k, o.s)
      await delay(350)
      await p.screenshot({ path: dir + '/' + level + '-' + o.s + '.jpg', quality: 93 })
      await p.keyboard.press('f')
      await delay(690)
    }
    if (level === 13) {
      await use('I', guest)
      assert.deepEqual(g.state.done, [1])
      assert.equal(g.map.l.layer.number, 54)
      assert.equal((await p.evaluate(() => JSON.parse(localStorage.getItem('da.record')))).save.level, 4)
      assert.deepEqual(errors, [])
      await guest?.close()
      await p.close()
      console.log('楼梯间进场、开图、临海窗交互、存档隔离通过')
      continue
    }
    if (level === 12) {
      await use(1)
      assert.deepEqual(g.state.done, [1])
      if (guest) {
        await use(2 + (g.state.nonce & 1), guest)
        assert.deepEqual(g.state.done, [1])
        await use(2 + (g.state.nonce & 1))
        assert.equal(g.state.done.length, 2)
        await guest.close()
      }
      assert.equal(g.map.l.layer.number, 9)
      const record = await p.evaluate(() => JSON.parse(localStorage.getItem('da.record')))
      assert.equal(record.save.level, 4)
      assert.deepEqual(errors, [])
      await p.close()
      console.log('郊区独立进场、开图、电台交互与存档隔离通过')
      continue
    }
    if (level === 10) {
      for (const n of [1, 2, 3].filter((n) => n !== g.state.empty)) await use(n)
      assert.equal(g.state.cells, 2)
      await use(4, guest)
      await use(5)
      // 先让一人离开灯位去桥上拉闸，避免双人守灯已解锁时再次操作北门。
      assert.equal(g.state.open, false)
      await use('I', guest)
      assert.ok(g.state.blackout > 0)
      assert.equal(g.state.open, false)
      await use('X')
      assert.equal(g.state.open, false)
      // Browser fixture samples the cab and a real switch. The full walk is in shift-route.
      const freight = g.state.freight
      freight.distance = stopMetres[0]
      const station = railPoint(freight.distance)
      const face = async (x, z, yaw) => {
        Object.assign(me, { x, z, relocated: me.relocated + 1, baseY: 0, lift: 0, vy: 0 })
        await p.evaluate(
          (dx) => {
            while (dx) {
              const n = Math.max(-100, Math.min(100, dx))
              document.dispatchEvent(new MouseEvent('mousemove', { movementX: n }))
              dx -= n
            }
          },
          Math.round((me.yaw - yaw) / 0.0022),
        )
        await delay(1800)
      }
      g.state.blackout = 0
      g.state.nextCut = g.time + 46
      await face(station.x - 5, station.z + 5, -0.65)
      await shot('hoist')
      await face(station.x, station.z + 1, 0)
      await shot('weigh')
      await use('freight0-' + dispatchCode(g.state.nonce).weight)
      assert.equal(freight.stop, 1)
      if (process.env.FREIGHT) {
        freight.distance = stopMetres[1]
        const cold = railPoint(freight.distance)
        await face(cold.x + 3, cold.z - 2, 0.32)
        await shot('cold-store')
        await use('freight1-1', guest)
        assert.equal(freight.step, 1)
        await use('freight1-0')
        assert.equal(freight.stop, 2)
        freight.distance = stopMetres[2]
        const manifold = railPoint(freight.distance)
        await face(manifold.x, manifold.z, 0)
        await shot('pipes')
        for (const lane of dispatchCode(g.state.nonce).taps) await use('freight2-' + lane)
        assert.equal(freight.stop, 3)
      }
      freight.stop = 8
      freight.distance = finishLine
      g.state.blackout = 10
      await use('X')
    } else {
      await use(g.state.opaque[0])
      await use(g.state.opaque[1], guest)
      await use(5)
      const { nonce, film } = g.state
      assert.equal(g.state.open, false)
      await p.keyboard.down('Tab')
      await p.waitForSelector('#chart')
      await shot('directory')
      await p.keyboard.up('Tab')
      const visit = async (site, slot = 0) => {
        assert.equal(film.site, site)
        await use(dockName(site, slot))
      }
      await visit(0)
      if (guest) {
        const cabinet = g.map.items.find((o) => o.s === dockName(1, fileSlot(nonce)))
        Object.assign(me, point(cabinet.i, cabinet.j), { relocated: me.relocated + 1 })
        await use(cabinet.s, guest)
        assert.equal(film.holder, g.players[1].id)
        const zipper = g.map.items.find((o) => o.s === dockName(2))
        Object.assign(g.players[1], point(zipper.i, zipper.j), { relocated: g.players[1].relocated + 1 })
      } else await visit(1, fileSlot(nonce))
      await visit(2)
      assert.equal(film.holder, me.id)
      await p.keyboard.down('Control')
      await visit(2, 1)
      await p.keyboard.up('Control')
      for (const slot of [1, 0, 2]) {
        await visit(3, slot)
        if (slot === 1) {
          await delay(900)
          await shot('print')
        }
      }
      await visit(4, liveWire(nonce))
      await visit(5)
      assert.equal(film.step, 1)
      while (!shattering(g.time, film.stamp)) await delay(50)
      await p.keyboard.press('f')
      await delay(600)
      await p.keyboard.down('Control')
      await visit(6)
      await p.keyboard.up('Control')
      await visit(7)
      Object.assign(me, point(269, 7), { relocated: me.relocated + 1 })
      await delay(430)
      await p.evaluate(
        ([dx, dy]) => {
          while (dx || dy) {
            const x = Math.max(-90, Math.min(90, dx)),
              y = Math.max(-90, Math.min(90, dy))
            document.dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y }))
            dx -= x
            dy -= y
          }
        },
        [Math.round((me.yaw - Math.PI / 2) / 0.0022), Math.round((me.pitch + 0.12) / 0.0022)],
      )
      await delay(900)
      for (let k = 0; k < 60 && g.state.blackout > 0; k++) await delay(200)
      await delay(400)
      await shot('concourse')
    }
    assert.equal(g.state.open, true)
    await use('X')
    if (guest) {
      assert.equal(g.phase, 'play')
      await use('X', guest)
      await guest.close()
    }
    assert.equal(g.phase, 'end')
    await shot('end')
    const record = await p.evaluate(() => JSON.parse(localStorage.getItem('da.record')))
    assert.equal(record.level, 4)
    assert.equal(record.unlock, 6)
    assert.equal(record.save.level, 4)
    assert.deepEqual(errors, [])
    console.log(g.map.l.title, '选关、拾取、图纸、设备、北门、主线存档隔离通过')
    await p.close()
  }
} finally {
  await browser.close()
  wss.close()
  server.close()
}
