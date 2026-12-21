// 浏览器走实际键鼠、WebSocket 与 WebGL 路径。只用测试服务把角色放到门前。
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
  await page.locator('[data-a=new]:visible').first().click()
  await page.locator('#enter:enabled').click()
  const g = [...rooms.values()][0].game,
    p = g.players[0]
  g.sleep = 10000
  p.immune = 10000
  await page.waitForFunction(() => document.querySelector('#reticle').dataset.target === 'lamp')
  await page.keyboard.press('f')
  await page.waitForFunction(() => document.querySelector('#reticle').dataset.target !== 'lamp')
  assert.equal(p.bag[0], 'lamp')
  await page.keyboard.down('Tab')
  await page.locator('#chart').waitFor({ state: 'visible' })
  const brief = await page.locator('#brief').innerText()
  await page.keyboard.press('n')
  await page.waitForTimeout(240)
  assert.equal(await page.locator('#brief').innerText(), brief)
  assert.doesNotMatch(brief, /查看思路|再想想/)
  await page.keyboard.up('Tab')
  const d = g.map.features.doors.find((d) => d.room?.sector === -1 && !g.state.doors.includes(d.number))
  const yaw = Math.atan2(-d.dx, -d.dz)
  Object.assign(p, { x: d.x - 1.78 * d.dx, z: d.z - 1.78 * d.dz, relocated: p.relocated + 1 })
  if (!(await page.evaluate(() => !!document.pointerLockElement))) await page.locator('#view').click()
  await page.evaluate(
    (dx) => {
      while (dx) {
        const n = Math.max(-100, Math.min(100, dx))
        document.dispatchEvent(new MouseEvent('mousemove', { movementX: n }))
        dx -= n
      }
    },
    Math.round((p.yaw - yaw) / 0.0022),
  )
  await page.waitForFunction(() => document.querySelector('#reticle').dataset.target === 'ward')
  // 同一个 JS 任务中按键、松开、回头并起跑，中间没有渲染帧可以完成伸手。
  await page.evaluate(() => {
    const key = (type, code) => document.dispatchEvent(new KeyboardEvent(type, { code }))
    key('keydown', 'KeyF')
    key('keyup', 'KeyF')
    for (let i = 0; i < 14; i++) document.dispatchEvent(new MouseEvent('mousemove', { movementX: 100 }))
    key('keydown', 'KeyW')
  })
  await page.waitForFunction(() => document.querySelector('#reticle').dataset.target !== 'ward')
  await page.keyboard.up('w')
  await page.waitForTimeout(600)
  assert.ok(Math.cos(p.yaw - yaw) < -0.9)
  assert.ok(g.state.doors.includes(d.number))
  assert.deepEqual(errors, [])
  console.log('WebGL 拾取、Tab 图纸、N 无提示、F 后同帧转身起跑，门保持打开。')
} finally {
  await browser.close()
  wss.close()
  server.close()
}
