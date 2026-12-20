/* global layout, sceneData, p, m, state, s, options, face, draw, gameView, film, point */
// 游戏渲染器逐帧拍摄，按分镜驱动输入与房间事件时间。配音效见 mix.mjs --night。
import { shoot } from './studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = '.work/reel21',
  fps = 25,
  shots = []
mkdirSync(dir, { recursive: true })
let count = 0
await shoot({ width: 1280, height: 720 }, async (page) => {
  await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const c = canvas.getContext('2d', { alpha: false })
    window.film = (params) => {
      const { idx, close, t, T, frame, final } = params
      const v = t / T
      const ease = (x) => {
        x = Math.min(1, Math.max(0, x))
        return x * x * (3 - 2 * x)
      }
      const r = ease(v)
      const time = t + 10
      p.gait = 0
      p.light = false
      p.pitch = -0.054
      options.fov = 64
      if (close) {
        const o = window.slot
        const distance = 1.93 - 0.61 * r,
          turn = o.rot + 0.22 - 0.25 * r
        p.x = o.x + Math.sin(turn) * distance
        p.z = o.z + Math.cos(turn) * distance
        p.yaw = face(p, o)
        p.pitch = -0.127 - 0.049 * r
        options.fov = 61 - 8 * r
        if (idx === 0) p.action = { id: o.id, at: 10.41 }
        if (idx === 2) p.pitch = -0.065
        if (idx === 4) {
          p.light = t < 1.27
          if (t > 0.67) p.action = { id: o.id }
        }
        if (idx === 7 && t > 0.34) p.action = { id: o.id, at: 10.34, ready: 12.12, n: 0 }
      } else {
        const b = m.spawn
        const chase = (z, mode, angle, dx = 0) =>
          Object.assign(state.enemy, { x: p.x + dx, z: p.z - z, yaw: angle, active: true, mode, pursuing: 1 })
        if (idx === 0) {
          p.gait = 2
          p.z = b.z - 1.41 * r
          p.yaw = 0.29 - 0.31 * ease(v * 1.76)
          p.pitch = 0.017
          s.incident = { kind: 'double', at: 10.81, end: 15.5, x: b.x - 0.17, z: b.z - 5.47, yaw: 0.044 }
        }
        if (idx === 2) {
          p.z = b.z - 1.59 * r
          p.pitch = -0.045 - 0.21 * r
          p.yaw = 0.32 - 0.48 * r
          p.gait = 2
          s.incident = { kind: 'footfalls', at: 10.58, end: 21, x: b.x - 0.4, z: b.z - 6.18, yaw: 0.135 }
        }
        if (idx === 4) {
          p.yaw = 0.2 - 0.205 * ease(v * 1.72)
          p.pitch = 0.008 + 0.11 * r
          p.light = t < 1.83 || t > 3.68
          s.incident = { kind: 'codeRed', at: 10, end: 20, x: b.x - 0.3, z: b.z - 4.46, yaw: 0 }
          const dash = ease((t - 1.84) / 1.85)
          chase(
            4.4 - 3.03 * dash,
            t < 1.83 || t > 3.68 ? 'still' : 'hunt',
            -0.17 + 0.23 * dash,
            0.19 - 0.21 * r,
          )
        }
        if (idx === 7) {
          p.z = b.z + 1.55 + 0.44 * r
          p.yaw = 0.23 - 0.242 * r
          p.pitch = 0.013 + 0.088 * r
          s.incident = { kind: 'inspection', at: 10.16, end: 22, x: b.x, z: b.z - 2, yaw: 0 }
          p.light = t > 1.35
          chase(
            3.83 - 1.69 * r - 1.18 * ease((v - 0.72) / 0.28),
            t < 1.42 ? 'search' : 'hunt',
            -0.45 + 0.49 * r,
          )
        }
      }
      draw(time, 0.04)
      c.fillStyle = 'black'
      c.fillRect(0, 0, 1280, 720)
      c.globalAlpha = frame < 12 ? ease(frame / 12) : final ? 1 - ease((v - 0.94) / 0.06) : 1
      c.drawImage(gameView, 0, 0)
      c.globalAlpha = 1
      c.save()
      c.shadowColor = '#000'
      c.shadowBlur = 4
      c.shadowOffsetY = 2
      c.font = '20px monospace'
      c.fillStyle = '#efeee1'
      const pad = (n) => String(n).padStart(2, '0')
      c.fillText('REC   00:' + pad(Math.floor(frame / 25)) + ':' + pad(frame % 25), 64, 53)
      if (frame % 25 < 18) {
        c.fillStyle = '#ed4629'
        c.beginPath()
        c.arc(44, 46, 6, 0, Math.PI * 2)
        c.fill()
      }
      c.font = '500 22px "Noto Sans CJK SC",sans-serif'
      c.fillStyle = '#efece5'
      c.fillText(m.l.title, 42, 672)
      c.restore()
      return canvas.toDataURL('image/jpeg', 0.952).split(',')[1]
    }
  })
  for (const [idx, id, dur, close] of [
    [0, 'negative', 2.64, 1],
    [0, 'double', 4.2, 0],
    [2, 'water', 4.84, 0],
    [2, 'sluice', 2.92, 1],
    [4, 'films', 2.36, 1],
    [4, 'ward', 4.16, 0],
    [7, 'door', 3.28, 1],
    [7, 'beam', 4.36, 0],
  ]) {
    await page.evaluate(
      async ({ idx, close }) => {
        const { nightType } = await import('/night.js')
        const a = layout(idx),
          stage = a.zones.findIndex((z) => z.task.type === nightType[idx])
        const o = a.items.find((q) => q.kind === 'field' && q.sector === stage && q.site === 0)
        await sceneData(idx, stage, close ? point(o.i, o.j) : a.spawn)
        window.slot = o
        s.nonce = 1
      },
      { idx, close },
    )
    const n = Math.round(dur * fps)
    shots.push({ idx, id, start: count / fps, dur })
    for (let j = -6; j < n; j++) {
      const jpg = await page.evaluate((data) => film(data), {
        idx,
        close,
        t: Math.max(0, j) / fps,
        T: dur,
        frame: count,
        final: id === 'beam',
      })
      if (j >= 0)
        writeFileSync(dir + '/' + String(count++).padStart(5, '0') + '.jpg', Buffer.from(jpg, 'base64'))
    }
    console.log(id, count)
  }
})
writeFileSync(dir + '/timeline.json', JSON.stringify({ fps, shots, count }))
