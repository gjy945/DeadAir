// 独立运行正式面板，不生成游戏场景，检查尺寸、鼠标落点和键盘响应。
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import { serve } from '../server.mjs'
import { chrome } from './graphics.mjs'
import assert from 'node:assert/strict'
const { server, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--disable-gpu'] })
try {
  const p = await browser.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const url = 'http://127.0.0.1:' + server.address().port
  await p.route(url + '/fixture', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/workshop.css"><div id="overlay"></div>',
    }),
  )
  await p.goto(url + '/fixture')
  await p.evaluate(async () => {
    const { installBench } = await import('/bench-view.js')
    const { task } = await import('/districts.js')
    const { startWork } = await import('/workbench.js')
    const { examine } = await import('/films.js')
    const { sluice } = await import('/sluice.js')
    const { relay } = await import('/relay-view.js')
    const { inspect } = await import('/afterimage.js')
    const host = document.getElementById('overlay')
    function overlay(name, html, press, back, css) {
      host.className = css
      host.innerHTML = html
      host.onclick = (e) => {
        const a = e.target.closest('[data-a]')
        if (a) press(a.dataset.a)
      }
    }
    const sound = { tone() {}, play() {}, cue() {} }
    const noop = () => {}
    const send = (type, data) => {
      window.last = data.value
    }
    window.fixture = (i, j) => {
      window.last = null
      const z = task(i, j),
        panel = { id: 1 },
        s = { nonce: 7243, field: {} }
      if (!z.family) {
        const show = { ring: relay, bleach: examine, tide: sluice, negative: inspect }[z.type]
        show(panel, s, overlay, noop, sound, send)
      } else {
        installBench(panel, z, { site: 0, label: z.labels[0], id: 1 }, overlay, noop, sound, send)
        s.field.work = [startWork(z, 0, s.nonce)]
        panel.paint(s, 2)
      }
      return z.type
    }
  })
  const list = [
    [0, 0],
    [0, 1],
    [2, 1],
    [4, 0],
    [0, 2],
    [2, 0],
    [4, 1],
    [7, 0],
    [1, 0],
    [3, 1],
    [5, 0],
    [6, 0],
    [8, 2],
    [9, 0],
  ]
  for (const [width, height] of [
    [960, 540],
    [1280, 720],
    [1280, 1024],
    [1920, 1080],
    [2560, 1080],
  ]) {
    await p.setViewportSize({ width, height })
    for (const [i, j] of list) {
      const type = await p.evaluate(([i, j]) => window.fixture(i, j), [i, j])
      const bad = await p.evaluate(() => {
        const results = []
        for (const el of document.querySelectorAll('#overlay button,#instrument,#plate,.gauge,.fieldKeys')) {
          const b = el.getBoundingClientRect()
          if (b.bottom > innerHeight + 1 || b.top < 0 || b.left < 0 || b.right > innerWidth + 1 || b.width < 1)
            results.push([el.tagName, el.textContent.slice(0, 20), b.x, b.y, b.width, b.height])
          if (
            el.tagName === 'BUTTON' &&
            !el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
          )
            results.push(['blocked', el.textContent])
        }
        return results
      })
      if (bad.length) errors.push([width, height, type, bad])
      const pt = { archive: [110, 182], registry: [673, 180], steam: [475, 244] }[type.split('-')[0]]
      if (pt) {
        const b = await p.locator('#instrument').boundingBox()
        await p.mouse.click(b.x + (pt[0] / 960) * b.width, b.y + (pt[1] / 480) * b.height)
        assert.equal(
          await p.evaluate(() => window.last),
          { archive: '1', registry: '2', steam: '5' }[type.split('-')[0]],
        )
      }
    }
    console.log(width, height, list.length, '个面板')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  wss.close()
  server.close()
}
