/* global sceneData,gameView,p,m,s,state,options,draw,film,board */
// 前半段按键经过正式设备规则，后半段在引擎内调度镜位、角色和灯光。
import { shoot } from './studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { choose } from '../tests/operator.mjs'
import { startWork, handleWork } from '../public/workbench.js'
import { layout } from '../public/levels.js'
const dir = '.work/reel22',
  fps = 25,
  shots = []
mkdirSync(dir, { recursive: true })
let count = 0
process.env.QUALITY = '1.25'
await shoot({ width: 1536, height: 864 }, async (page) => {
  await page.evaluate(async () => {
    const { renderInstrument, photoFor } = await import('/bench-art.js')
    const c = document.createElement('canvas')
    c.width = 1920
    c.height = 1080
    const ctx = c.getContext('2d', { alpha: false })
    const panel = document.createElement('canvas')
    ctx.scale(1.5, 1.5)
    panel.width = 1680
    panel.height = 840
    let photo
    window.board = async (task) => {
      photo = null
      if (['film', 'archive'].includes(task.family)) {
        photo = photoFor(task, () => {})
        await photo.decode()
      }
    }
    window.film = ({ idx, t, frame, task, data, kind, ratio }) => {
      const v = ratio,
        q = v * v * (3 - 2 * v)
      const b = m.spawn
      const time = t + 10
      const water = idx === 2,
        lobby = idx === 0,
        brute = idx === 6 || idx === 9
      const z = idx === 7 ? b.z + 1.64 : b.z
      Object.assign(p, b, {
        z: z - (water || lobby ? 1.44 * q : 0),
        yaw: 0.196 - 0.23 * q,
        pitch: water ? -0.065 - 0.21 * q : brute ? -0.027 - 0.079 * q : 0.008 + 0.095 * q,
        gait: water || lobby ? 2 : 0,
        light: idx === 4 ? t < 0.91 || t > 2.37 : idx !== 2 && idx !== 0 && t > 0.61,
      })
      options.fov = 66 - 9 * q
      options.flicker = true
      s.nonce = 284
      s.incident = {
        kind,
        x: b.x - 0.14,
        z: z - (water ? 4.63 : lobby ? 5.6 : 4.37),
        yaw: 0.064,
        at: 9.87,
        end: 18,
      }
      if (!water && !lobby) {
        const u = idx === 4 ? Math.min(1, Math.max(0, (t - 0.91) / 1.46)) : v
        const dist = (brute ? 4.8 : 4.04) - (brute ? 2.71 : 2.55) * u
        Object.assign(state.enemy, {
          active: true,
          x: p.x - 0.18 + 0.23 * q,
          z: z - dist,
          yaw: -0.34 + 0.38 * q,
          mode: idx === 4 && p.light ? 'still' : v < 0.31 ? 'search' : 'hunt',
          pursuing: 1,
        })
      }
      if (!data) draw(time, 0.04)
      ctx.fillStyle = '#090b0a'
      ctx.fillRect(0, 0, 1280, 720)
      if (data) {
        renderInstrument(panel.getContext('2d'), task, data, time, photo)
        ctx.drawImage(panel, 80, 74, 1120, 560)
      } else ctx.drawImage(gameView, 0, 0, 1280, 720)
      ctx.save()
      ctx.shadowColor = '#000'
      ctx.shadowBlur = 5
      ctx.shadowOffsetY = 2
      ctx.font = '19px monospace'
      ctx.fillStyle = '#eeeadd'
      const pad = (n) => String(n).padStart(2, '0')
      ctx.fillText('REC   00:' + pad(Math.floor(frame / 25)) + ':' + pad(frame % 25), 67, 48)
      if (frame % 25 < 18) {
        ctx.fillStyle = '#e45132'
        ctx.beginPath()
        ctx.arc(46, 41, 6, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.font = '500 22px "Noto Sans CJK SC",sans-serif'
      ctx.fillStyle = '#f1ede6'
      ctx.fillText(m.l.title, 44, 678)
      ctx.textAlign = 'right'
      if (data) ctx.fillText(task.title, 1224, 678)
      ctx.restore()
      const fade = frame < 9 ? 1 - frame / 9 : idx === 9 && !data ? Math.max(0, (v - 0.86) / 0.14) : 0
      if (fade > 0) {
        ctx.fillStyle = 'rgba(0,0,0,' + fade + ')'
        ctx.fillRect(0, 0, 1280, 720)
      }
      return c.toDataURL('image/jpeg', 0.944).split(',')[1]
    }
  })
  for (const [idx, kind] of [
    [0, 'double'],
    [2, 'footfalls'],
    [4, 'codeRed'],
    [7, 'inspection'],
    [1, 'breaker'],
    [3, 'pursuit'],
    [5, 'carbon'],
    [6, 'blowout'],
    [8, 'encore'],
    [9, 'reflection'],
  ]) {
    const stage = [5, 2, 4, 2, 3, 2, 2, 5, 2, 2][idx],
      task = layout(idx).zones[stage].task
    await page.evaluate(
      async ({ idx, stage, task }) => {
        await sceneData(idx, stage)
        await board(task)
      },
      { idx, stage, task },
    )
    const a = startWork(task, 0, 284, 10)
    for (const close of [true, false]) {
      const n = close ? 41 : idx === 4 || idx === 2 || idx === 0 || idx === 7 ? 84 : 63
      shots.push({ id: close ? task.family : kind, idx, start: count / fps, dur: n / fps, close })
      let done = false
      for (let j = close ? 0 : -8; j < n; j++) {
        const t = Math.max(0, j / fps)
        if (close && j % 8 === 6 && !done) {
          const key = choose(task, a, 10 + t)
          if (key) done = handleWork(task, a, key, 10 + t) === 'ok'
        }
        const out = await page.evaluate((payload) => film(payload), {
          idx,
          t,
          frame: count,
          task,
          data: close ? a : null,
          kind,
          ratio: Math.max(0, j) / (n - 1),
        })
        if (j >= 0)
          writeFileSync(dir + '/' + String(count++).padStart(5, '0') + '.jpg', Buffer.from(out, 'base64'))
      }
    }
    console.log(kind, count)
  }
})
writeFileSync(dir + '/timeline.json', JSON.stringify({ fps, shots, count }))
