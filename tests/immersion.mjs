import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
const gallery = process.env.SHOT_POINT === 'gallery'
const dir = process.env.SHOT_DIR || (gallery ? '.work/gallery' : '.work/immersion')
mkdirSync(dir, { recursive: true })
function resident(pid) {
  const clients = new Map()
  try {
    for (const id of readdirSync('/proc/' + pid + '/fdinfo')) {
      const str = readFileSync('/proc/' + pid + '/fdinfo/' + id, 'utf8')
      const client = str.match(/drm-client-id:\s*(\d+)/)?.[1]
      if (!client) continue
      const kib = (key) =>
        Number(str.match(new RegExp('drm-(?:memory|resident)-' + key + ':\\s*(\\d+)', 'i'))?.[1] || 0)
      clients.set(client, [kib('vram'), kib('gtt')])
    }
  } catch {}
  return [0, 1].map((i) => Math.round([...clients.values()].reduce((s, v) => s + v[i], 0) / 1024))
}
await shoot({ width: 1280, height: 720 }, async (page) => {
  const session = await page.context().browser().newBrowserCDPSession()
  const pid = (await session.send('SystemInfo.getProcessInfo')).processInfo.find((p) => p.type === 'GPU')?.id
  const result = []
  const selected = gallery ? [2] : process.argv.slice(2).map(Number)
  for (const i of selected.length ? selected : [0, 4, 9]) {
    const name = await page.evaluate(
      async ({ i, gallery }) => {
        const name = await window.sceneData(i)
        const { p, w, options, draw } = window
        Object.assign(options, { bright: 0.94, fov: 70 })
        Object.assign(p, { bag: i === 9 ? [] : ['lamp'], taken: 1, slot: 0, light: false, pitch: -0.04 })
        if (gallery) {
          Object.assign(p, window.point(12, 7), { yaw: 0.56, pitch: 0.06 })
          w.stream.update(p, 0, -1, true)
          await w.stream.warm(p)
        }
        w.renderer.info.autoReset = false
        for (let k = 0; k < 42; k++) {
          await new Promise(requestAnimationFrame)
          draw(5 + k / 60, 1 / 60)
        }
        return name
      },
      { i, gallery },
    )
    const samples = []
    const timer = setInterval(() => samples.push(resident(pid)), 180)
    const stats = await page.evaluate(async () => {
      const { draw, w, p } = window
      const gl = w.renderer.getContext(),
        pix = new Uint8Array(4)
      const times = [],
        calls = []
      const center = p.yaw
      const frame = () => new Promise(requestAnimationFrame)
      let last = await frame()
      for (let k = 1; k <= 180; k++) {
        w.renderer.info.reset()
        p.yaw = center + Math.sin((k * Math.PI) / 90) * 0.295
        draw(6 + k / 60, 1 / 60)
        gl.readPixels(140, 120, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pix)
        calls.push(w.renderer.info.render.calls)
        const now = await frame()
        times.push(now - last)
        last = now
      }
      const p95 = times.slice().sort((a, b) => a - b)[170]
      return {
        fps: +(180000 / times.reduce((a, b) => a + b)).toFixed(1),
        p95: +p95.toFixed(1),
        calls: Math.round(calls.reduce((a, b) => a + b) / 180),
        textures: w.renderer.info.memory.textures,
      }
    })
    clearInterval(timer)
    const [vram, gtt] = [0, 1].map((j) => Math.max(0, ...samples.map((v) => v[j])))
    const data = { name: gallery ? name + ' · 侧窗' : name, ...stats, vram, gtt }
    result.push(data)
    console.log(data)
    const jpg = await page.evaluate(() => {
      window.draw(9)
      return window.expose(0.96)
    })
    writeFileSync(dir + '/frame' + i + '.jpg', Buffer.from(jpg, 'base64'))
    writeFileSync(dir + '/metrics.json', JSON.stringify(result, null, 2))
  }
})
