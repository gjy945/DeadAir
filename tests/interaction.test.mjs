import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { focusAction, focusUse } from '../public/interaction.js'
import { point, walkable } from '../public/levels.js'
import { Prediction } from '../public/prediction.js'

function start(level = 0, count = 1) {
  const g = new Game({ level, solo: count === 1 })
  for (let i = 0; i < count; i++) g.add('玩家' + i)
  g.input(g.players[0], { type: 'start' })
  for (const p of g.players) g.input(p, { type: 'ready', level })
  g.sleep = 999
  return g
}
function face(p, o, at = point(o.i, o.j)) {
  Object.assign(p, at, { yaw: Math.atan2(at.x - o.x, at.z - o.z), pitch: 0 })
}
function stand(p, d, k = 1.7) {
  face(p, d, { x: d.x - k * d.dx, z: d.z - k * d.dz })
}
function press(g, p, action = focusAction(g.map, p, g.state)) {
  return request(g, p, {
    level: g.map.episode,
    type: action.item ? 'pick' : 'use',
    target: action.target,
    pick: action.item?.id,
  })
}

test('95 道门从两面按下即生效，转向或跑离不撤销，门把手动画仍按原时长播放', () => {
  let doors = 0
  for (let i = 0; i < 10; i++) {
    const g = start(i),
      p = g.players[0]
    g.state.stage = 3
    g.state.open = true
    p.immune = 10000
    g.map.setStage(3)
    for (const d of g.map.features.doors) {
      doors++
      for (const k of [-1.7, 1.7]) {
        stand(p, d, k)
        const old = g.state.doors.includes(d.number)
        const focus = focusAction(g.map, p, g.state)
        assert.equal(focus?.feature, d)
        press(g, p, focus)
        assert.equal(g.state.doors.includes(d.number), !old)
        assert.equal(walkable(g.map, d.x, d.z), !old)
        assert.equal(p.gesture.at, g.time)
        assert.equal(p.gesture.duration, 0.46)
        assert.equal(p.pending, undefined)
        request(g, p, { level: i, type: 'keys', yaw: p.yaw + Math.PI, fwd: 1, run: true })
        for (let k = 0; k < 10; k++) g.tick(1 / 30)
        assert.equal(g.state.doors.includes(d.number), !old)
      }
    }
  }
  assert.equal(doors, 95)
})
test('队友的旧开门请求不会变成关门，错误目标与远程交互无效', () => {
  const g = start(0, 2),
    [p, q] = g.players
  const d = g.map.features.doors.find((d) => !g.state.doors.includes(d.number))
  stand(p, d)
  const action = focusUse(g.map, p, g.state)
  assert.equal(press(g, q, action), undefined)
  assert.equal(press(g, p, { target: 'open/9999' }), undefined)
  assert.ok(!g.state.doors.includes(d.number))
  stand(q, d)
  press(g, p, action)
  g.time += 0.5
  press(g, q, action)
  assert.ok(g.state.doors.includes(d.number))
  press(g, q)
  assert.ok(!g.state.doors.includes(d.number))
})
test('拾取、电话、进出柜子都在请求当下完成，前一个动作不锁下一次 F', () => {
  const g = start(),
    [p] = g.players
  press(g, p)
  assert.equal(p.bag[0], 'lamp')
  const phone = g.map.items.find((o) => o.kind === 'phone')
  face(p, phone)
  press(g, p)
  assert.equal(g.state.redial, phone.id)
  assert.equal(p.gesture.kind, 'phone')
  const cabinet = g.map.items.find((o) => o.kind === 'hide')
  face(p, cabinet)
  press(g, p)
  assert.equal(p.hidden, cabinet.id)
  p.yaw += Math.PI
  press(g, p)
  assert.equal(p.hidden, null)
})
test('开门优先于还没喝下的水，旧快照不打断本地伸手，确认不重播', () => {
  const g = start(),
    [p] = g.players,
    d = g.map.features.doors[0]
  stand(p, d)
  p.bag[0] = 'water'
  request(g, p, { type: 'item', level: 0 })
  assert.ok(p.pending)
  const motion = new Prediction()
  const old = { ...p, inputId: 11 }
  p.inputId = 12
  assert.ok(press(g, p))
  const reach = p.gesture
  const local = motion.receive(g.map, p, old, 0, true)
  assert.equal(local.gesture, reach)
  const ack = motion.receive(g.map, local, { ...p, gesture: { ...reach, at: 0.1 } }, 50, true)
  assert.equal(ack.gesture, reach)
  for (let j = 0; j < 40; j++) g.tick(1 / 30)
  assert.equal(p.bag[0], 'water')
  assert.equal(p.gesture, undefined)
})

test('两台联机客户端在同一轮状态下同时开门和转身，双方都收到已开门的差分', { timeout: 10000 }, async (t) => {
  const { once } = await import('node:events')
  const { default: WebSocket } = await import('ws')
  const { serve } = await import('../server.mjs')
  const { applyChanges } = await import('../public/link.js')
  const { server, wss, rooms } = serve(0, '127.0.0.1')
  t.after(() => {
    for (const c of wss.clients) c.terminate()
    server.close()
  })
  await once(server, 'listening')
  async function join(code) {
    const c = new WebSocket('ws://127.0.0.1:' + server.address().port + '/link')
    c.sendGame = (type, params) => c.send(JSON.stringify({ type, level: 0, ...params }))
    c.on('message', (buf) => {
      const msg = JSON.parse(buf)
      if (msg.type === 'hello') c.code = msg.code
      if (msg.type === 'state') c.state = msg
      if (msg.type === 'delta') c.state = { ...applyChanges(c.state, msg.edits), seq: msg.seq }
    })
    await once(c, 'open')
    c.sendGame(code ? 'join' : 'create', { code, sync: 1 })
    while (!c.code) await once(c, 'message')
    return c
  }
  const a = await join(),
    b = await join(a.code)
  const g = rooms.get(a.code).game
  a.sendGame('start')
  while (b.state?.phase !== 'play') await once(b, 'message')
  const d = g.map.features.doors.find((d) => d.room?.sector === -1 && !g.state.doors.includes(d.number))
  for (const [i, c] of [a, b].entries()) {
    c.sendGame('ready')
    stand(g.players[i], d, i ? -1.8 : 1.8)
  }
  for (const [i, c] of [a, b].entries()) {
    const p = g.players[i]
    c.sendGame('keys', { yaw: p.yaw, inputId: 1 })
    c.sendGame('use', { target: 'open/' + d.id })
    c.sendGame('keys', { yaw: p.yaw + Math.PI, fwd: 1, run: true, inputId: 2 })
  }
  for (const c of [a, b]) {
    while (!c.state.players.every((p) => p.inputId === 2)) await once(c, 'message')
    assert.ok(c.state.s.doors.includes(d.number))
    assert.ok(c.state.players.some((p) => p.gesture?.kind === 'use'))
  }
  const t0 = g.time
  while (g.time < t0 + 0.5) await once(b, 'message')
  assert.ok(g.state.doors.includes(d.number))
})
