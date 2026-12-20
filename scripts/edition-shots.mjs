/* global layout, sceneData, p, m, state, s, options, face, w, draw, expose */
// 用游戏的场景、实体、道具和相机渲染。仅设置镜位及房间时钟，不修改素材。
import { shoot } from './studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const output = process.env.SHOT_DIR || 'docs/v23'
mkdirSync(output, { recursive: true })
const width = Number(process.env.WIDTH || 1536)
await shoot({ width, height: (width * 9) / 16 }, async (page) => {
  for (const [index, level, stage, kind] of [
    [0, 0, 5, 'double'],
    [2, 37, 4, 'footfalls'],
    [4, 109, 3, 'codeRed'],
    [7, 5, 5, 'inspection'],
    [1, 3, 2, 'breaker'],
    [3, 35, 2, 'pursuit'],
    [5, 115, 5, 'carbon'],
    [6, 2, 2, 'blowout'],
    [8, 74, 5, 'understudy'],
    [9, 6, 2, 'reflection'],
  ]) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(String(index))) continue
    console.log(
      await page.evaluate(async ({ index, stage }) => await sceneData(index, stage), { index, stage }),
    )
    for (const shot of ['room', 'omen', ...([1, 4, 6, 7].includes(index) ? ['face'] : []), 'device']) {
      const data = await page.evaluate(
        async ({ kind, index, shot }) => {
          Object.assign(p, m.spawn, { pitch: -0.037, yaw: -0.23, light: false })
          state.enemy.active = false
          s.nonce = 557
          delete s.incident
          options.fov = 65
          options.flicker = true
          if (index === 9 || index === 6 || index === 5) p.light = true
          if (shot === 'omen') {
            if (index === 7) p.z += 1.65
            s.incident = { kind, x: p.x + 0.12, z: p.z - (index === 2 ? 5.7 : 5.06), at: 8, end: 18, yaw: 0 }
            p.yaw = -0.044
            p.pitch = index === 2 ? -0.21 : 0
            if (index === 4 || index === 7)
              Object.assign(state.enemy, {
                active: true,
                x: p.x,
                z: p.z - (index === 7 ? 3.18 : 4.14),
                yaw: 0,
                mode: index === 4 ? 'still' : 'search',
              })
          }
          if (shot === 'face') {
            Object.assign(state.enemy, {
              active: true,
              x: p.x - 0.07,
              z: p.z - (index === 4 ? 2.46 : index === 6 ? 1.52 : 1.96),
              yaw: 0.16,
              mode: index === 0 ? 'search' : 'hunt',
              intent: { 1: 'howl', 4: 'tumble', 6: 'drawn', 7: 'flock' }[index],
              bearing: 0.15,
              since: 9.86,
            })
            p.yaw = 0.043
            p.pitch = index === 1 ? -0.435 : index === 4 ? -0.33 : index === 6 ? -0.043 : 0.04
            p.light = true
            options.fov = index === 6 ? 39 : 54
          }
          if (shot === 'device') {
            const o = m.items.find((a) => a.kind === 'field' && a.sector === s.stage && a.site === 0)
            p.x = o.x + Math.sin(o.rot + 0.14) * 1.56
            p.z = o.z + Math.cos(o.rot + 0.14) * 1.56
            p.yaw = face(p, o)
            p.pitch = index === 2 ? -0.042 : -0.131
            p.light = index !== 2
            options.fov = 56
            await w.stream.warm(p)
          }
          for (let k = 0; k < 16; k++) draw(9.88 + k * 0.048, 0.048)
          return expose(0.948)
        },
        { kind, index, shot },
      )
      writeFileSync(output + '/level-' + level + '-' + shot + '.jpg', Buffer.from(data, 'base64'))
    }
  }
})
