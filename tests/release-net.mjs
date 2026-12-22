import { focusAction } from '../public/interaction.js'
// Transport regression, not a walkthrough. Only the exit is driven on the
// server. Start, ready, inventory and state broadcasts cross real sockets.
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import WebSocket from 'ws'
import { serve } from '../server.mjs'
import { campaign } from '../public/levels.js'
import { applyChanges } from '../public/link.js'

const { server, rooms, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port
const clients = []
let patches = 0,
  matched = 0,
  failure
async function until(condition) {
  const deadline = performance.now() + 12000
  while (!condition()) {
    if (failure) throw failure
    assert.ok(performance.now() < deadline, '同步超时')
    await delay(12)
  }
}
async function join(code) {
  const ws = new WebSocket(origin.replace('http:', 'ws:') + '/link', { origin })
  const client = { states: new Map(), send: (body) => ws.send(JSON.stringify(body)) }
  ws.on('message', (bytes) => {
    try {
      let m = JSON.parse(bytes)
      if (m.type === 'error') throw Error(m.message)
      if (m.type === 'hello') client.hello = m
      if (m.type === 'delta') {
        assert.equal(client.frame.seq + 1, m.seq)
        m = { ...applyChanges(client.frame, m.edits), seq: m.seq }
        patches++
      }
      if (m.type !== 'state') return
      client.frame = m
      client.states.set(m.seq, m)
      if (client.states.size > 40) client.states.delete(client.states.keys().next().value)
    } catch (e) {
      failure = e
    }
  })
  ws.on('error', (err) => {
    failure = err
  })
  await once(ws, 'open')
  client.send({
    type: code ? 'join' : 'create',
    code,
    name: '队员' + (clients.length + 1),
    continuous: true,
    sync: 1,
  })
  clients.push(client)
  await until(() => client.frame)
  return client.hello.code
}
async function common(check) {
  await until(() =>
    [...clients[0].states].some(([seq, state]) => {
      if (seq <= matched || !check(state) || clients.some((c) => !c.states.has(seq))) return false
      for (const c of clients) assert.deepEqual(c.states.get(seq), state)
      matched = seq
      return true
    }),
  )
  return clients[0].states.get(matched)
}
try {
  const code = await join()
  for (let i = 1; i < 4; i++) await join(code)
  const game = rooms.get(code).game
  clients[0].send({ type: 'start' })
  for (const level of campaign.order) {
    await common((s) => s.level === level && s.phase === 'play' && s.players.length === 4)
    for (const c of clients) c.send({ type: 'ready', level })
    const live = await common((s) => s.level === level && s.players.every((p) => p.ready))
    if (level === 0) {
      const { item, target } = focusAction(game.map, live.players[0], live.s)
      assert.equal(item.kind, 'lamp')
      clients[0].send({ type: 'pick', level, pick: item.id, target })
      await common((s) => s.players[0].bag[0] === 'lamp')
    } else assert.equal(live.players[0].bag[0], 'lamp')
    for (const p of game.players.slice(1)) game.evacuate(p)
    const waiting = await common((s) => s.level === level && s.players.slice(1).every((p) => p.out))
    assert.equal(waiting.players[0].out, false)
    game.evacuate(game.players[0])
  }
  const end = await common((s) => s.phase === 'end')
  assert.ok(patches > 0)
  assert.equal(end.level, campaign.order.at(-1))
  assert.ifError(failure)
  console.log({
    chapters: campaign.order.length,
    clients: clients.length,
    patches,
    lastSequence: matched,
    phase: end.phase,
  })
} finally {
  for (const c of wss.clients) c.terminate()
  server.close()
}
