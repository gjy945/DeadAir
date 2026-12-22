import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RemoteMotion, sceneFrame } from '../public/link.js'
import { epilogue } from '../public/epilogue.js'
import { episodes } from '../public/levels.js'
import { period } from '../public/island.js'

test('独立录像都有各自的结尾，按层号匹配', () => {
  const endings = episodes.slice(10).map((e) => epilogue[e.layer.number])
  assert.ok(endings.every((s) => s?.length > 10))
  assert.equal(new Set(endings).size, endings.length)
  assert.match(epilogue[11], /井盖/)
  assert.match(epilogue[34], /热管/)
})
function frame(n, solo = true) {
  return {
    phase: 'play',
    level: 29,
    t: n / 15,
    solo,
    players: [{ id: 1, ready: true }],
    s: {
      sewer: {
        time: 100 + n / 15,
        hound: { x: n / 5, z: 0, yaw: n % 2 ? -3.12 : 3.12, mode: 'walk' },
        rats: [{ x: 1, z: n / 10 }],
        eyes: null,
      },
    },
  }
}
for (const solo of [true, false])
  test((solo ? '单人' : '多人') + ' 15 Hz 下的追击在 60 Hz 渲染中连续，交互不排队', () => {
    const motion = new RemoteMotion()
    let last
    const distances = []
    for (let i = 0; i < 39; i++) {
      const state = frame(i, solo),
        now = (1000 * i) / 15
      motion.push(state, now)
      if (i === 12) {
        const updated = structuredClone(state)
        updated.s.sewer.hound.mode = 'bite'
        updated.s.open = true
        motion.push(updated, now)
        const view = motion.sample(updated, 1, now)
        assert.ok(view.s.open)
        assert.equal(view.s.sewer.hound.mode, 'bite')
      }
      for (let j = 0; j < 4; j++) {
        const view = motion.sample(state, 1, now + (j * 1000) / 60),
          h = view.s.sewer.hound
        assert.equal(view.players[0], state.players[0])
        assert.ok(Math.abs(h.yaw) > 3.11)
        assert.equal(view.s.sewer.rats[0].z, h.x / 2)
        if (i > 10) distances.push(h.x - last)
        last = h.x
      }
      assert.deepEqual(state, frame(i, solo))
    }
    assert.ok(
      distances.every((d) => d > 0.035 && d < 0.065),
      JSON.stringify(distances),
    )
  })
test('位置跳变、失活、切层与暂停不插值', () => {
  for (const prop of [{ x: 100 }, { f: 1 }, { active: false }, { id: 9 }]) {
    const m = new RemoteMotion(),
      a = frame(1),
      b = frame(2)
    Object.assign(b.s.sewer.hound, prop)
    m.push(a, 0)
    m.push(b, 67)
    assert.equal(m.sample(b, 1, 81).s.sewer.hound, b.s.sewer.hound)
    m.push({ ...b, level: 22 }, 95)
    assert.equal(m.frames.length, 1)
  }
  const stopped = { ...frame(3), paused: true }
  assert.equal(sceneFrame(stopped, 0.25), stopped)
})
test('读档保留当地时间，旋转灯、刹车和限时航班分开处理', () => {
  const state = frame(15)
  assert.equal(sceneFrame(state, 1.055).s.sewer.time, 101.055)
  assert.equal(state.s.sewer.time, 101)
  assert.equal(sceneFrame(state, 17), state)
  const island = { t: 0, s: { island: { time: 5, angle: 0 } } }
  assert.equal(sceneFrame(island, 0.05).s.island.angle, (0.05 * 2 * Math.PI) / period)
  const city = { t: 0, s: { city: { clock: 11, brake: 0.8 } } }
  assert.equal(sceneFrame(city, 0.05).s.city.clock, 11.01)
  const airport = { t: 0, s: { airport: { time: 7 } } }
  assert.equal(sceneFrame(airport, 0.05), airport)
})
