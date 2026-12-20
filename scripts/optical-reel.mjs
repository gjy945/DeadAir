// 固定时间步，使用实际电影档渲染每一帧。配乐取自关卡原声。无需浏览器录屏或插帧。
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { once } from 'node:events'
import { shoot } from './studio.mjs'
process.env.QUALITY = '1.5'
const fps = 24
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
    '18',
    '-af',
    'afade=t=in:d=0.5,afade=t=out:st=16:d=2',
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
    'dist/DeadAir-2.11.0-Reflection.mp4',
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] },
)
const complete = once(video, 'close')
try {
  await shoot({ width: 1280, height: 720 }, async (page) => {
    for (const [idx, seconds, place] of [
      [2, 5, 'window'],
      [0, 4, 'hall'],
      [4, 4, 'hospital'],
      [2, 5, 'arches'],
    ]) {
      await page.evaluate(
        async ({ idx, place }) => {
          await window.sceneData(idx)
          const { p, w, options } = window
          Object.assign(options, { bright: 0.94, fov: 70 })
          if (place === 'window') Object.assign(p, window.point(12, 7))
          Object.assign(p, { slot: 0, bag: ['lamp'], taken: 1, light: false })
          w.stream.update(p, 0, -1, true)
          await w.stream.warm(p)
          const start = { x: p.x, z: p.z }
          window.moveCamera = (t) => {
            const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
            const u = ease(t)
            if (place === 'window') {
              p.x = start.x - 2.61 * ease((t - 0.2) / 0.8)
              p.z = start.z - 2.55 * ease(t / 0.8)
              p.yaw = 0.78 - 0.36 * u
              p.pitch = 0.13 - 0.34 * u
            } else {
              const dark = place === 'hall',
                clinic = place === 'hospital'
              p.x = start.x + (dark ? 0.85 : clinic ? 1.64 : -1.71) * u
              p.z = start.z - (dark ? 3.15 : clinic ? 2.58 : 3.31) * u
              p.yaw = dark ? -0.31 + 0.56 * u : clinic ? -0.28 + 0.4 * u : 0.36 - 0.56 * u
              p.pitch = dark ? 0.055 - 0.12 * u : clinic ? -0.245 + 0.23 * u : -0.26 + 0.32 * u
            }
            p.gait = t > 0.055 && t < 0.94 ? 2 : 0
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
