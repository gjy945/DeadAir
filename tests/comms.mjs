import { chromium } from 'playwright-core'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { chrome, rendererFlags } from './graphics.mjs'
const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port + '/'
const browser = await chromium.launch({
  executablePath: chrome,
  args: [
    ...rendererFlags(),
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--no-proxy-server',
  ],
})
const errors = []
async function page() {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.on('pageerror', (e) => {
    console.error(e.message.slice(0, 180))
    errors.push(e.message)
  })
  p.setDefaultTimeout(12000)
  await p.addInitScript(() => {
    localStorage.setItem('da.settings', JSON.stringify({ quality: 0.6 }))
    window.captured = []
    window.played = 0
    const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (options) => {
      const stream = await get(options)
      captured.push(...stream.getTracks())
      if (window.delay) await new Promise((resolve) => setTimeout(resolve, 600))
      return stream
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (
        this.buffer?.length === 960 &&
        this.buffer.sampleRate === 48000 &&
        this.buffer.getChannelData(0).some((x) => Math.abs(x) > 0.005)
      )
        window.played++
      return start.apply(this, args)
    }
  })
  await p.goto(origin)
  return p
}
const click = (p, name) => p.locator('[data-a="' + name + '"]').click()
const enter = async (p) => {
  await p.locator('#enter:enabled').click({ timeout: 60000 })
  await p.waitForSelector('#hud')
}
const stopped = (p) =>
  p.waitForFunction(
    () =>
      !document.querySelector('#radioMic').textContent &&
      captured.length &&
      captured.every((t) => t.readyState === 'ended'),
  )
const text = async (p, msg) => {
  await p.keyboard.press('Enter')
  await p.locator('#radioText').waitFor()
  await p.keyboard.insertText(msg)
  await p.keyboard.press('Enter')
}
try {
  const a = await page(),
    b = await page()
  await click(b, 'settings')
  await b.selectOption('[data-setting=voiceMode]', '1')
  await b.getByRole('button', { name: '完成' }).click()
  await click(a, 'online')
  await a.fill('#name', '林秋')
  await click(a, 'host')
  const code = await a.locator('.roomno').textContent()
  await click(b, 'online')
  await b.fill('#name', '小周')
  await b.fill('#code', code)
  await click(b, 'join')
  await b.locator('.roomno').waitFor()
  await a.waitForFunction(() => document.querySelector('#radioStats').textContent.includes('ms'))
  await text(a, '水房 <img src=x> 走这边')
  await b.locator('#radioRecent').getByText('水房 <img src=x> 走这边', { exact: false }).waitFor()
  assert.equal(await b.locator('#radioLog img').count(), 0)
  await b.keyboard.press('Enter')
  await b.keyboard.type('vb123')
  await b.locator('#radioText').dispatchEvent('keydown', { code: 'Enter', isComposing: true, bubbles: true })
  assert.equal(await b.inputValue('#radioText'), 'vb123')
  await b.keyboard.press('Escape')
  assert.equal(await b.evaluate(() => captured.length), 0)
  assert.equal(await b.locator('#radioLog div').count(), 1)
  console.log('大厅聊天、中文输入、取消、文本转义通过')
  await a.keyboard.down('v')
  await b.waitForFunction(
    () => played > 2 && document.querySelector('#radioPeers').textContent.includes('林秋'),
  )
  assert.equal(await a.evaluate(() => played), 0)
  await a.keyboard.up('v')
  await stopped(a)
  await b.keyboard.press('v')
  await a.waitForFunction(() => played > 2)
  assert.ok(await b.evaluate(() => captured.at(-1).readyState === 'live'))
  await b.keyboard.press('v')
  await stopped(b)
  console.log('双向 Opus 解码非静音，按住、切换和关闭通过')
  await b.keyboard.press('v')
  await b.waitForFunction(() => captured.at(-1).readyState === 'live')
  await b.evaluate(() => window.dispatchEvent(new Event('blur')))
  await stopped(b)
  await a.evaluate(() => (window.delay = true))
  await a.keyboard.down('v')
  await a.waitForFunction(() => captured.length >= 2)
  await a.keyboard.up('v')
  await stopped(a)
  const member = rooms.get(code).clients.get(2)
  const prev = member.radio
  prev.terminate()
  await text(a, '语音重连时也能聊天')
  await b.locator('#radioRecent').getByText('语音重连时也能聊天', { exact: false }).waitFor()
  for (let i = 0; i < 80 && (!member.radio || member.radio === prev); i++) await b.waitForTimeout(80)
  assert.ok(member.radio && member.radio !== prev)
  const count = await a.evaluate(() => played)
  await b.keyboard.press('v')
  await a.waitForFunction((n) => played > n, count)
  await b.keyboard.press('v')
  await stopped(b)
  console.log('独立语音连接断开并重连，文字及游戏连接保持在线')
  await click(a, 'go')
  await Promise.all([enter(a), enter(b)])
  await a.keyboard.press('Enter')
  await a.keyboard.type('wfbzv')
  assert.equal(await a.inputValue('#radioText'), 'wfbzv')
  assert.equal(rooms.get(code).game.state.pings.length, 0)
  await a.keyboard.press('Enter')
  await b.waitForFunction(() => document.querySelector('#radioLog').textContent.includes('wfbzv'))
  await text(a, '我去水房，你们先别接电话。')
  await b.locator('#radioRecent').getByText('我去水房', { exact: false }).waitFor()
  if (process.env.SHOT_DIR) {
    await text(b, '好，我去机房。')
    await text(a, '听见脚步就躲起来。')
    await b.locator('#radioRecent').getByText('听见脚步', { exact: false }).waitFor()
    await b.screenshot({ path: process.env.SHOT_DIR + '/recent.jpg' })
  }
  assert.equal(
    await b.locator('#radioRecent').evaluate((el) => getComputedStyle(el).backgroundColor),
    'rgba(0, 0, 0, 0)',
  )
  await b.keyboard.press('Enter')
  assert.equal(
    await b.locator('#radioLog').evaluate((el) => getComputedStyle(el).backgroundColor),
    'rgba(0, 0, 0, 0)',
  )
  if (process.env.SHOT_DIR) await b.screenshot({ path: process.env.SHOT_DIR + '/chat.jpg' })
  await b.keyboard.press('Escape')
  await b.keyboard.press('z')
  await b.waitForFunction(() => document.querySelector('#radio').dataset.screen === 'play')
  await b.waitForTimeout(350)
  assert.equal(rooms.get(code).game.state.pings.length, 1)
  await a.close()
  await b.close()
  console.log('失焦、延后授权、局内输入隔离、标记通过')
  const solo = await page()
  await solo.evaluate(() =>
    localStorage.setItem('da.record', JSON.stringify({ unlock: 9, level: 5, playing: true })),
  )
  await solo.reload()
  await click(solo, 'resume')
  await enter(solo)
  await text(solo, '退信处')
  await solo.locator('#radioRecent').getByText('退信处', { exact: false }).waitFor()
  if (process.env.SHOT_DIR) await solo.screenshot({ path: process.env.SHOT_DIR + '/solo.jpg' })
  await solo.keyboard.down('v')
  await solo.waitForFunction(() => document.querySelector('#radioMic').textContent.includes('本机试麦'))
  await solo.keyboard.up('v')
  await stopped(solo)
  assert.equal(await solo.evaluate(() => played), 0)
  await solo.locator('#radioRecent div').waitFor({ state: 'detached', timeout: 9000 })
  await solo.keyboard.press('Enter')
  await solo.locator('#radioLog').getByText('退信处', { exact: false }).waitFor()
  await solo.keyboard.press('Escape')
  assert.deepEqual(errors, [])
  console.log('单人便笺与本机试麦通过')
} finally {
  await browser.close()
  for (const ws of wss.clients) ws.terminate()
  server.close()
}
