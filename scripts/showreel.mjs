// 使用与游戏完全相同的 World、骨架和后处理逐帧拍摄。机位、表演与剪辑由本脚本安排。
import { shoot } from './studio.mjs'
import { writeFile, mkdir } from 'node:fs/promises'
const shots = [
  [0, 'hall', 4.6],
  [0, 'phone', 2.8],
  [0, 'paper', 2.6],
  [0, 'seam', 2.2],
  [1, 'screen', 2.6],
  [1, 'operator', 4.2],
  [2, 'pool', 4.8],
  [3, 'b2', 2.7],
  [3, 'parked', 3.4],
  [4, 'pulse', 2.6],
  [4, 'angel', 3.2],
  [5, 'archive', 3.6],
  [6, 'steam', 2.4],
  [6, 'rush', 2.7],
  [7, 'portrait', 2.8],
  [7, 'bellhop', 3.4],
  [8, 'seats', 3.3],
  [8, 'masks', 2.8],
  [8, 'empty', 2.2],
  [8, 'hatch', 1.8],
  [9, 'dark', 3.2],
  [9, 'cut', 2.4],
  [9, 'end', 3.8],
]
const test = process.argv.includes('--stills')
const dir = test ? '.work/keyframes' : '.work/reel2',
  fps = 25
const width = 1280,
  height = 720
const keep = process.argv.slice(2).filter((a) => !a.startsWith('--'))
await mkdir(dir, { recursive: true })
let count = 0,
  current = -1
const list = []
await shoot({ width, height }, async (page) => {
  await page.evaluate(() => {
    const out = document.createElement('canvas')
    out.width = 1280
    out.height = 720
    const ctx = out.getContext('2d', { alpha: false })
    const clamp = (v) => Math.max(0, Math.min(1, v)),
      smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v))
    window.startShot = async (id, dur) => {
      const stage = ['parked', 'seam', 'empty', 'hatch'].includes(id)
        ? 8
        : ['operator', 'screen', 'pulse', 'portrait', 'paper', 'cut', 'archive', 'rush', 'dark'].includes(id)
          ? 0
          : -1
      m.setStage(stage)
      Object.assign(s, {
        stage,
        open: stage === 8,
        field: fieldState(m.zones[stage]),
        blackout: 0,
        warning: 0,
        deadline: 0,
        signal: 0,
      })
      Object.assign(p, m.spawn, {
        gait: 0,
        down: 0,
        stamina: 0.93,
        light: false,
        yaw: 0,
        pitch: -0.018,
        low: false,
        sonar: true,
      })
      Object.assign(options, { fov: 65, bright: 1, flicker: false })
      w.caughtUntil = 0
      w.handheld = new CameraRig()
      state.players = [p]
      state.enemy.active = false
      const a = m.features.list.find((o) => o.kind === { screen: 'screen', pulse: 'pulse', portrait: 'face' }[id])
      const phone = m.items.filter((q) => q.kind === 'phone').at(-1)
      const paper = m.sheets.find((q) => q.large && q.index === 0)
      const entry = m.spawn
      function aim(o, d, off = 0, h = -0.03) {
        const th = o.turn ?? o.rot
        Object.assign(p, { x: o.x + Math.sin(th) * d, z: o.z + Math.cos(th) * d, yaw: th + off, pitch: h })
      }
      if (id === 'parked') {
        Object.assign(p, { x: 315.9, z: 206.7 })
        s.fleet = m.garage.safeSpawn([p], 4)
        m.garage.setFleet(s.fleet)
      }
      window.framing = (time, dt) => {
        const v = clamp(time / dur),
          r = smooth(v),
          t = 10 + time
        const hunter = (d, ang, mode = 'hunt', off = 0) => {
          Object.assign(state.enemy, { active: true, x: p.x + off, z: p.z - d, yaw: ang, mode, pursuing: 1 })
        }
        switch (id) {
          case 'hall':
            Object.assign(p, {
              z: entry.z - 4.85 * v,
              yaw: 0.09 - 0.668 * smooth((v - 0.2) * 1.32),
              pitch: -0.003 - 0.063 * r,
              gait: 2,
            })
            break
          case 'phone':
            aim(phone, 2.48 - 1.22 * r, -0.21 + 0.23 * r, -0.09 - 0.097 * r)
            options.fov = 55
            break
          case 'paper':
            aim(paper, 1.96 - 0.76 * r, 0.08 - 0.075 * r, -0.01)
            options.fov = 55
            break
          case 'seam':
            aim(m.exit, 3.01 - 1.87 * v, 0.165 - 0.153 * r, -0.07 + 0.11 * r)
            p.gait = 2
            break
          case 'screen':
            aim(a, 2.12 - 0.52 * r, 0.164 - 0.15 * r, -0.063 + 0.069 * r)
            options.fov = 54
            break
          case 'operator': {
            p.light = true
            p.pitch = 0.021 + 0.107 * r
            p.yaw = 0.066 - 0.082 * r
            p.z = entry.z + 0.38 * r
            const run = smooth((v - 0.6) * 2.6)
            hunter(
              4.42 - 1.51 * v - 1.43 * run,
              -0.75 + 0.76 * smooth((v - 0.32) * 3.3),
              v < 0.6 ? 'search' : 'hunt',
              -0.21 + 0.22 * r,
            )
            break
          }
          case 'pool':
            Object.assign(p, {
              x: entry.x + 0.55 * v,
              z: entry.z - 4.72 * v,
              gait: 2,
              yaw: 0.35 - 0.741 * r,
              pitch: -0.094 + 0.184 * r,
            })
            break
          case 'b2':
            Object.assign(p, { z: entry.z - 3.17 * v, gait: 2, yaw: 0.165 - 0.427 * r, pitch: -0.096 + 0.099 * r })
            break
          case 'parked':
            Object.assign(p, {
              x: 315.9 - 0.5 * r,
              z: 206.7 - 1.04 * v,
              yaw: -0.26 + 0.571 * r,
              pitch: -0.066,
              light: false,
            })
            break
          case 'pulse':
            aim(a, 2.31 - 0.79 * r, -0.123 + 0.174 * r, -0.03)
            options.fov = 54
            break
          case 'angel':
            p.pitch = 0.055 + 0.055 * r
            p.light = true
            p.yaw = 0.19 - 0.19 * r
            p.z = entry.z - 1.58 * v
            p.gait = 2
            hunter(3.32 - 1.58 * v, -0.415 + 0.38 * r, 'search', 0.13)
            break
          case 'archive':
            Object.assign(p, {
              z: entry.z - 3.85 * v,
              gait: 2,
              yaw: -0.047 + 0.176 * r,
              pitch: -0.025 - 0.043 * r,
              light: true,
            })
            state.players[1] = {
              id: 2,
              name: '林秋',
              x: p.x - 0.31 + 0.28 * r,
              z: p.z - 2.79 - 0.37 * r,
              yaw: -0.11 + 0.673 * r,
              pitch: -0.137,
              gait: 2,
              low: v > 0.62,
              light: true,
              ready: true,
            }
            break
          case 'steam':
            Object.assign(p, { z: entry.z - 2.6 * v, gait: 2, yaw: 0.08 - 0.139 * r, pitch: -0.112 + 0.15 * r })
            s.deadline = 42
            break
          case 'rush':
            p.pitch = -0.074 + 0.072 * r
            p.light = true
            p.z = entry.z + 0.45 * v
            hunter(6.15 - 5.11 * v, 0.14 - 0.14 * r, 'hunt', -0.08)
            break
          case 'portrait':
            aim(a, 2.74 - 0.63 * r, 0.36 - 0.133 * r, -0.065 + 0.086 * r)
            p.light = true
            options.fov = 53
            break
          case 'bellhop':
            p.pitch = 0.012 + 0.097 * r
            p.light = v < 0.6
            p.yaw = 0.164 - 0.159 * r
            p.z = entry.z + 0.95 * r
            hunter(4.15 - 2.6 * r, 0.653 - 0.632 * r, v > 0.38 ? 'hunt' : 'walk')
            break
          case 'seats':
          case 'empty':
            Object.assign(p, {
              x: 29.9,
              z: 27.7 - 3.29 * v,
              gait: 2,
              yaw: 0.163 - 0.194 * r,
              pitch: 0.018 + 0.1 * r,
              light: false,
            })
            break
          case 'masks':
            Object.assign(p, { x: 32.52, z: 16.83 - 0.422 * v, yaw: 0.78 - 0.443 * r, pitch: 0.072, light: true })
            break
          case 'hatch':
            Object.assign(p, {
              x: 31.6 + 0.49 * v,
              z: 13.45 - 0.67 * v,
              yaw: -0.54,
              pitch: -0.195 - 0.783 * r,
              light: true,
            })
            break
          case 'dark':
            Object.assign(p, {
              z: entry.z - 2.72 * v,
              pitch: -0.111 + 0.152 * r,
              yaw: 0.241 - 0.34 * r,
              gait: 2,
              sonar: v < 0.77,
            })
            break
          case 'cut':
            Object.assign(p, {
              pitch: -0.114 + 0.183 * r,
              light: true,
              sonar: v > 0.12,
              down: time >= dur - 0.71 ? 4 : 0,
            })
            hunter(4.68 - 3.61 * clamp(v / 0.728), 0)
            if (p.down) w.caughtUntil = 10 + dur
            break
        }
        draw(t, dt)
      }
      framing(0, 0.049)
      await w.stream.warm(p)
      for (let n = 0; n < 22; n++) framing(0, 0.049)
    }
    window.capture = ({ id, time, dur, f, fps }) => {
      const v = clamp(time / dur)
      ctx.fillStyle = '#030403'
      ctx.fillRect(0, 0, 1280, 720)
      if (id === 'end') {
        ctx.save()
        ctx.globalAlpha = smooth((v - 0.13) / 0.22) * (1 - smooth((v - 0.78) / 0.21))
        ctx.textAlign = 'center'
        ctx.fillStyle = '#d5d7c9'
        ctx.font = 'bold 98px "Noto Serif CJK SC",serif'
        ctx.fillText('失 频', 640, 370)
        ctx.font = '25px monospace'
        ctx.fillText('D E A D   A I R', 640, 442)
        ctx.restore()
      } else {
        framing(time, 1 / fps)
        ctx.save()
        ctx.globalAlpha = id === 'hall' ? smooth(time / 0.54) : 1
        ctx.drawImage(gameView, 0, 0, 1280, 720)
        ctx.shadowOffsetY = 2
        ctx.shadowBlur = 4
        ctx.shadowColor = '#000'
        ctx.fillStyle = '#e6e4d9'
        ctx.font = '21px monospace'
        const two = (n) => String(n).padStart(2, '0')
        ctx.fillText(
          'REC  ' + two(Math.floor(f / fps / 60)) + ':' + two(Math.floor(f / fps) % 60) + ':' + two(f % fps),
          69,
          51,
        )
        if (f % 25 < 18) {
          ctx.fillStyle = '#df5439'
          ctx.beginPath()
          ctx.arc(49, 44, 7, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = '#f4f3e8'
        ctx.font = '500 22px "Noto Sans CJK SC",sans-serif'
        ctx.fillText(m.l.title, 42, 671)
        ctx.restore()
      }
      return out.toDataURL('image/jpeg', 0.963).split(',')[1]
    }
  })
  for (const [idx, id, dur] of shots) {
    const n = Math.round(fps * dur)
    list.push({ idx, id, start: count / fps, dur: n / fps })
    if (keep.length && !keep.includes(id)) {
      count += n
      continue
    }
    if (current !== idx) {
      console.log(await page.evaluate((i) => sceneData(i), idx))
      current = idx
    }
    await page.evaluate(([id, dur]) => startShot(id, dur), [id, dur])
    const frames = test ? [0.1, 0.78, 0.954].map((v) => Math.floor(n * v)) : Array.from({ length: n }, (_, i) => i)
    for (const f of frames) {
      const jpeg = await page.evaluate((data) => capture(data), { id, time: f / fps, dur, f: f + count, fps })
      await writeFile(
        dir + '/' + (test ? id + '-' + frames.indexOf(f) : String(f + count).padStart(5, '0')) + '.jpg',
        Buffer.from(jpeg, 'base64'),
      )
    }
    console.log(id, count, n)
    count += n
  }
})
await writeFile(dir + '/timeline.json', JSON.stringify({ fps, count, shots: list }, null, 2))
console.log(count, Math.round((count / fps) * 100) / 100 + 's')
