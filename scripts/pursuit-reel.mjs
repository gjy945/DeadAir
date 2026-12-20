/* global sceneData, gameView, p, draw, state, s, options, captureScene */
// 在真实地图预设镜位和输入，让 Game.track 决定追逐、退缩、抓取与扑空。
import { writeFileSync, mkdirSync } from 'node:fs'
import { shoot } from './studio.mjs'
import { Game } from '../src/game.mjs'
import { len, clear } from '../public/levels.js'
const dir = '.work/reel23',
  fps = 25,
  shots = []
mkdirSync(dir, { recursive: true })
const clamp = (x) => Math.min(1, Math.max(0, x))
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const plan = [
  [0, 0, 2.6, '走廊尽头的电流声'],
  [1, 3, 4.2, '直视只能让它退缩片刻'],
  [2, 37, 2.6, '没有脚步，只有水声'],
  [4, 109, 3.7, '长臂伸出前退开'],
  [7, 5, 3.65, '熄灯，远离蛾群'],
  [6, 2, 3.65, '关灯对视，慢慢退后'],
]
function frames(idx, seconds) {
  const g = new Game({ level: idx, solo: true }),
    q = g.add('放映')
  for (const type of ['start', 'ready']) g.input(q, { type, level: idx })
  g.time = 10
  g.map.setStage(3)
  g.state.stage = 3
  const b = g.map.spawn
  const yaw = idx === 7 ? -Math.PI * 0.5 : 0
  const range = { 1: 6.35, 4: 5.95, 6: 5.6, 7: 9.12 }[idx] || 5
  Object.assign(q, b, { yaw, immune: 0 })
  Object.assign(g.enemy, {
    x: q.x - range * Math.sin(yaw),
    z: q.z - range * Math.cos(yaw),
    yaw,
    active: idx !== 0 && idx !== 2,
  })
  if (!clear(g.map, g.enemy, q)) throw Error('镜位被遮挡 ' + idx)
  const data = []
  let last
  for (let j = 0; j < Math.round(seconds * fps); j++) {
    const t = j / fps,
      f = t / seconds,
      v = smooth(f)
    const walk =
      idx === 0 || idx === 2
        ? 2.88 * v
        : idx === 4
          ? 1.12 * smooth((t - 1.02) / 0.52)
          : idx === 6
            ? 1.01 * v
            : 0
    q.x = b.x
    q.z = b.z + (idx === 0 || idx === 2 ? -walk : walk)
    q.gait = idx === 0 || idx === 2 ? 2 : idx === 6 ? 1 : idx === 4 ? 2 : 0
    q.pitch =
      idx === 1
        ? -0.128 - 0.29 * v
        : idx === 4
          ? -0.112 - 0.22 * v
          : idx === 2
            ? -0.09 - 0.26 * v
            : idx === 7
              ? 0.033
              : -0.034
    q.yaw =
      yaw +
      (idx === 1
        ? 0.432 * (1 - smooth((t - 0.35) / 0.51))
        : idx === 6
          ? 0.498 * (1 - smooth((t - 1.04) / 0.76))
          : idx === 0 || idx === 2
            ? 0.25 - 0.54 * v
            : 0.041 * Math.sin(2 * t))
    q.light = idx === 1 || idx === 4 || (idx === 7 && t < 2.27) || (idx === 6 && t < 1.41)
    if (g.enemy.active) g.track(1 / fps)
    if (g.deaths) break
    if (g.enemy.intent !== last) {
      last = g.enemy.intent
      console.log(idx, t, last, len(q, g.enemy).toFixed(2))
    }
    data.push({
      t: g.time,
      x: q.x,
      z: q.z,
      light: q.light,
      gait: q.gait,
      yaw: q.yaw,
      pitch: q.pitch,
      enemy: { ...g.enemy },
    })
    g.time += 1 / fps
  }
  return data
}
const records = plan.map(([idx, level, seconds, title]) => ({ idx, level, title, data: frames(idx, seconds) }))
let count = 0
process.env.QUALITY = '1.25'
if (!process.argv.includes('--inspect'))
  await shoot({ width: 1536, height: 864 }, async (page) => {
    await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 1920
      canvas.height = 1080
      const ctx = canvas.getContext('2d', { alpha: false })
      window.captureScene = ({ idx, level, title, row, j }) => {
        const { enemy, t, ...camera } = row
        Object.assign(p, camera)
        state.enemy = enemy
        options.fov = idx === 6 ? 46 : idx === 1 ? 56 : idx === 7 ? 53 : 65
        if (idx === 0 || idx === 2)
          s.incident = {
            x: p.x + 0.19,
            z: p.z - 4.7,
            at: 9.56,
            end: 15.2,
            yaw: 0,
            kind: idx === 2 ? 'footfalls' : 'double',
          }
        if (j === 0) for (let k = 1; k <= 10; k++) draw(t - 0.4 + k * 0.04, 0.04)
        draw(t, 0.04)
        ctx.drawImage(gameView, 0, 0, 1920, 1080)
        ctx.save()
        ctx.shadowColor = '#000'
        ctx.shadowBlur = 9
        ctx.fillStyle = '#eee9dd'
        ctx.font = '500 28px monospace'
        ctx.fillText(
          'REC    00:' + String(Math.floor(t)).padStart(2, '0') + ':' + String(j % 25).padStart(2, '0'),
          77,
          65,
        )
        if (j % 25 < 17) {
          ctx.fillStyle = '#db4b42'
          ctx.beginPath()
          ctx.arc(53, 55, 9, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = '#f6f1e6'
        ctx.font = '600 36px sans-serif'
        ctx.fillText('Level ' + level, 63, 964)
        ctx.font = '30px sans-serif'
        ctx.fillText(title, 63, 1012)
        ctx.restore()
        return canvas.toDataURL('image/jpeg', 0.93).split(',')[1]
      }
    })
    for (const { idx, level, title, data } of records) {
      console.log(await page.evaluate(async (idx) => sceneData(idx, 3), idx))
      shots.push({ id: 'layer' + idx, idx, start: count / fps, dur: data.length / fps })
      for (const [j, row] of data.entries()) {
        const jpg = await page.evaluate((args) => captureScene(args), { idx, level, title, row, j })
        writeFileSync(dir + '/' + String(count++).padStart(5, '0') + '.jpg', Buffer.from(jpg, 'base64'))
      }
    }
    writeFileSync(dir + '/timeline.json', JSON.stringify({ shots, count, fps }))
  })
