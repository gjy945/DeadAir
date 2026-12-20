import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = process.env.SHOT_DIR || '.work/afterlight'
mkdirSync(dir, { recursive: true })
await shoot({ width: 1280, height: 720 }, async (page) => {
  const shots = async (name) =>
    writeFileSync(
      dir + '/' + name + '.jpg',
      Buffer.from(
        await page.evaluate(() => {
          window.draw(7)
          return window.expose(0.95)
        }),
        'base64',
      ),
    )
  const selected = process.argv.slice(2).map(Number)
  for (let i = 0; i < 10; i++) {
    if (selected.length && !selected.includes(i)) continue
    const title = await page.evaluate(async (i) => {
      const name = await window.sceneData(i)
      const { p, draw, options } = window
      Object.assign(p, { bag: i === 9 ? [] : ['lamp', null, null], slot: 0, light: false, taken: 1 })
      Object.assign(options, { bright: 0.94, fov: 70 })
      for (let k = 0; k < 16; k++) {
        await new Promise(requestAnimationFrame)
        draw(5, 1 / 60)
      }
      return name
    }, i)
    console.log(i, title)
    await shots('entry' + i)
    if (i !== 0) {
      await page.evaluate(async () => {
        const { m, p, s, w, draw } = window
        const z = m.zones[0]
        m.setStage(0)
        s.stage = 0
        // 片内实景选取第一道卷闸后视线较长的位置，不改灯光或贴图。
        let best = -1,
          point
        for (const pos of z.paths.filter((n) => n.i % 3 === 0 && n.j % 3 === 0)) {
          for (let i = 0; i < 8; i++) {
            const yaw = (i * Math.PI) / 4 + 0.18
            let reach = 0
            for (const shift of [-0.55, -0.21, 0, 0.21, 0.55]) {
              for (let step = 1; step <= 16; step += 1.5) {
                if (m.collision(pos.x - Math.sin(yaw + shift) * step, pos.z - Math.cos(yaw + shift) * step))
                  break
                reach += shift === 0 ? 2 : 1
              }
            }
            if (reach > best) {
              best = reach
              point = { x: pos.x, z: pos.z, yaw }
            }
          }
        }
        Object.assign(p, point)
        w.stream.update(p, 6, 0, true)
        await w.stream.warm(p)
        for (let n = 0; n < 12; n++) {
          await new Promise(requestAnimationFrame)
          draw(6.4 + n / 30)
        }
      })
      await shots('inside' + i)
    }
    if (i === 0) {
      const report = await page.evaluate(() => {
        const { w, p, state, draw } = window
        p.light = true
        state.players.push({ ...p, name: 'Peer', id: 2, z: p.z - 2.4, light: false })
        Object.assign(state.enemy, { active: true, z: p.z - 4 })
        draw(6)
        const counts = { self: 0, peer: 0, monster: 0, spill: 0, overhead: 0, view: 0, room: 0 }
        const watch = (root, key) =>
          root.traverse((n) => {
            if (!n.isMesh) return
            const fn = n.onBeforeRender
            n.onBeforeRender = function (r, s, c, ...args) {
              if (c === w.rig.beam.camera) counts[key]++
              if (key === 'self' && c === w.rig.ceiling.camera) counts[p.light ? 'spill' : 'overhead']++
              if (key === 'self' && c === w.camera) counts.view++
              fn.call(this, r, s, c, ...args)
            }
          })
        watch(w.localBody, 'self')
        watch(w.actors.get(2).root, 'peer')
        watch(w.lead.root, 'monster')
        for (const unit of w.stream.units.values()) watch(unit.group, 'room')
        for (const pitch of [0, -0.55, -1.1, 0]) {
          p.pitch = pitch
          w.rig.weight = 0
          draw(6.1)
        }
        p.light = false
        draw(6.2)
        p.light = true
        draw(6.3)
        return counts
      })
      console.log(report)
      await page.evaluate(() => {
        window.state.players.length = 1
        window.state.enemy.active = false
        window.draw(7)
      })
      await shots('torch')
      assert.equal(report.self, 0)
      assert.equal(report.spill, 0)
      for (const k of ['view', 'overhead', 'peer', 'monster', 'room']) assert.ok(report[k], k)
    }
  }
})
