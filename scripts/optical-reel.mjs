// 固定时间步，使用实际电影档渲染每一帧。配乐取自关卡原声。无需浏览器录屏或插帧。
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { once } from 'node:events'
import { shoot } from './studio.mjs'
process.env.QUALITY = '1.5'
const fps = 24
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const shots =
  process.env.REEL === 'walk'
    ? [
        [2, 5, 'window'],
        [0, 4, 'hall'],
        [0, 4, 'ceiling'],
        [4, 4, 'hospital'],
        [0, 4, 'door'],
        [2, 5, 'arches'],
      ]
    : [
        [2, 4, 'window'],
        [0, 3, 'hall'],
        [1, 4, 'meters'],
        [5, 3, 'records'],
        [4, 4, 'ward'],
        [6, 3, 'gauge'],
        [8, 4, 'theatre'],
        [2, 5, 'arches'],
      ]
const secondsTotal = shots.reduce((sum, [, duration]) => sum + duration, 0)
mkdirSync('dist', { recursive: true })
const video = spawn(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-vcodec',
    'mjpeg',
    '-i',
    '-',
    '-ss',
    '5',
    '-i',
    'public/audio/level-37.mp3',
    '-t',
    String(secondsTotal),
    '-af',
    'afade=t=in:d=0.5,afade=t=out:st=' + (secondsTotal - 2) + ':d=2',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-c:v',
    'libx264',
    '-threads',
    '4',
    '-preset',
    'fast',
    '-crf',
    '16',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    'dist/DeadAir-' + version + '-Reflection.mp4',
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] },
)
const complete = once(video, 'close')
try {
  await shoot({ width: 1280, height: 720 }, async (page) => {
    for (const [idx, seconds, place] of shots) {
      await page.evaluate(
        async ({ idx, place }) => {
          await window.sceneData(idx)
          const { p, w, options, m, s } = window
          Object.assign(options, { bright: 0.94, fov: 70 })
          if (place === 'ceiling') Object.assign(p, window.point(10, 12))
          if (place === 'window') Object.assign(p, window.point(12, 7))
          Object.assign(p, { slot: 0, bag: [place === 'hospital' ? 'water' : 'lamp'], taken: 1, light: false })
          // 每个近景均位于可行走格内，沿柜面横移时同时改变俯仰。
          const close = {
            meters: [8, 7, 0.12, -0.29, -0.31, 0.059, true],
            records: [3, 3, -0.16, 0.21, -0.089, -0.224, true],
            ward: [2, 3, 0.14, -0.28, -0.27, -0.36, false],
            gauge: [58, 3, -0.16, 0.162, -0.2, 0.127, true],
            theatre: [10, 9, 0.38, -0.21, -0.324, 0.017, false],
          }[place]
          if (close) {
            Object.assign(p, window.point(close[0], close[1]))
            p.light = close[6]
          }
          const door = place === 'door' && m.features.doors.find((a) => a.room?.index === 0)
          if (door) {
            s.stage = door.sector
            s.doors = m.features.initialDoors.filter((n) => n !== door.number)
            m.setStage(s.stage)
            m.features.setDoors(s.doors)
            p.x = door.x - 3.35 * door.dx
            p.z = door.z - 3.35 * door.dz
            p.gesture = { kind: 'use', at: 7.19, duration: 0.62 }
          }
          if (place === 'hall') p.gesture = { kind: 'lamp', at: 7.65, duration: 0.38 }
          w.stream.update(p, 0, s.stage, true)
          await w.stream.warm(p)
          const start = { x: p.x, z: p.z }
          window.moveCamera = (t) => {
            const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
            const u = ease(t)
            if (close) {
              p.x = start.x - 0.44 + 0.88 * u
              p.z = start.z - 0.35 * u
              p.yaw = close[2] + (close[3] - close[2]) * u
              p.pitch = close[4] + (close[5] - close[4]) * ease((t - 0.11) / 0.89)
            } else if (door) {
              if (t >= 0.37 && !s.doors.includes(door.number)) {
                s.doors.push(door.number)
                m.features.setDoors(s.doors)
              }
              const step = -3.35 + 1.97 * ease(t / 0.35) + 2.54 * ease((t - 0.5) / 0.5)
              p.x = door.x + step * door.dx
              p.z = door.z + step * door.dz
              p.yaw = Math.atan2(-door.dx, -door.dz) + 0.12 * (1 - u)
              p.pitch = -0.06 - 0.27 * Math.sin(Math.PI * ease(t / 0.87))
            } else if (place === 'ceiling') {
              p.yaw = 0.12 - 0.67 * u
              p.pitch = 0.49 - 0.54 * u
            } else if (place === 'window') {
              p.x = start.x - 2.61 * ease((t - 0.2) / 0.8)
              p.z = start.z - 2.55 * ease(t / 0.8)
              p.yaw = 0.78 - 0.36 * u
              p.pitch = 0.13 - 0.34 * u
            } else {
              const dark = place === 'hall',
                clinic = place === 'hospital'
              p.x = start.x + (dark ? 0.85 : clinic ? 1.64 : -1.71) * u
              p.z = start.z - (dark ? 3.15 : clinic ? 2.58 : 3.31) * u
              p.yaw = dark ? -0.31 + 0.56 * u : clinic ? -0.28 + 0.4 * u : 0.36 - 0.67 * u
              p.pitch = dark ? 0.055 - 0.12 * u : clinic ? -0.245 + 0.23 * u : -0.26 + 0.76 * u
            }
            if (place === 'hall') p.light = t > 0.46
            p.gait =
              !close && place !== 'ceiling' && t > 0.055 && t < 0.94 && !(door && t > 0.34 && t < 0.51) ? 2 : 0
            if (!window.walkable(window.m, p.x, p.z, 0.23))
              throw Error('镜头经过障碍 ' + JSON.stringify([p.x, p.z]))
          }
        },
        { idx, place },
      )
      const total = seconds * fps
      for (let i = -20; i < total; i++) {
        const data = await page.evaluate(
          ({ i, total, fps }) => {
            window.moveCamera(Math.max(0, i / (total - 1)))
            window.draw(6 + i / fps, 1 / fps)
            return i >= 0 ? window.expose(0.965) : null
          },
          { i, total, fps },
        )
        if (data && !video.stdin.write(Buffer.from(data, 'base64'))) await once(video.stdin, 'drain')
      }
      console.log(place, total)
    }
  })
} finally {
  video.stdin.end()
}
if ((await complete)[0] !== 0) throw Error('视频编码失败')
