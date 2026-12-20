// 从解压副本启动的服务执行冷启动与续玩，不使用调试入口，也不访问外部资源。
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { chrome, rendererFlags, card } from './graphics.mjs'
const origin = process.argv[2] || 'http://127.0.0.1:1717/'
const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: [...rendererFlags(), '--no-proxy-server'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.setDefaultTimeout(55000)
  const errors = [],
    assets = new Set()
  p.on('pageerror', (e) => errors.push(e.stack || String(e)))
  p.on('request', (q) => {
    const url = new URL(q.url())
    if (['http:', 'https:'].includes(url.protocol)) {
      if (url.origin !== new URL(origin).origin) errors.push(q.url())
      assets.add(url.pathname)
    }
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await p.goto(origin)
  const press = (name) => p.locator('[data-a="' + name + '"]').click()
  const enter = async () => {
    await p.locator('#enter:enabled').waitFor()
    assert.equal(await p.locator('.leader h2').innerText(), 'Level 0 · 教学关卡')
    await p.locator('#enter').click()
    await p.waitForSelector('#hud')
  }
  await press('new')
  await enter()
  await p.keyboard.press('f')
  await p.waitForTimeout(600)
  await p.keyboard.press('b')
  await p.locator('.kit [data-item="lamp"]').waitFor()
  await p.keyboard.press('b')
  await p.mouse.down({ button: 'right' })
  await p.mouse.up({ button: 'right' })
  await p.waitForFunction(() => document.getElementById('legend').textContent.includes('◉'))
  await p.keyboard.down('w')
  await p.waitForTimeout(680)
  await p.keyboard.up('w')
  await p.waitForTimeout(420)
  if (process.argv[3]) await p.screenshot({ path: process.argv[3] })
  await p.keyboard.down('Tab')
  await p.waitForFunction(() => document.getElementById('brief').innerText.includes('营业厅'))
  await p.keyboard.up('Tab')
  await p.keyboard.press('p')
  await p.waitForFunction(() => !!JSON.parse(localStorage.getItem('da.record'))?.save)
  await p.reload()
  await press('resume')
  await enter()
  assert.ok(await p.evaluate(() => !!document.getElementById('view')?.getContext('webgl2')))
  assert.ok([...assets].some((v) => v.endsWith('.glb')))
  for (const name of ['/audio/call1.ogg', '/prints/0-0.jpg', '/tex/porcelain.png', '/world.js'])
    assert.ok(assets.has(name), name)
  assert.deepEqual(errors, [])
  console.log(
    '解压包冷启动、进入关卡、行走、手电、图纸、暂停和刷新续玩通过。请求同源资源',
    assets.size,
    '个。',
    await p.evaluate(card),
  )
} finally {
  await browser.close()
}
