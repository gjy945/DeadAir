import { test } from 'node:test'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import WebSocket from 'ws'
import { serve } from '../server.mjs'
import { Game } from '../src/game.mjs'
import { Frames, cleanText } from '../src/channel.mjs'
import { changes, applyChanges, RemoteMotion } from '../public/link.js'

test('房间文字、语音归属、限流、断线和票据隔离', { timeout: 10000 }, async (t) => {
  const { server, wss } = serve(0, '127.0.0.1')
  t.after(() => {
    for (const ws of wss.clients) ws.terminate()
    server.close()
  })
  await once(server, 'listening')
  const open = async () => {
    const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/link')
    ws.log = []
    ws.on('message', (buf, binary) => ws.log.push(binary ? buf : JSON.parse(buf)))
    ws.say = (m) => ws.send(JSON.stringify(m))
    ws.until = async (kind) => {
      const find = () => ws.log.find((v) => (kind === 'audio' ? Buffer.isBuffer(v) : v.type === kind))
      while (!find()) await once(ws, 'message')
      return find()
    }
    await once(ws, 'open')
    return ws
  }
  const player = async (name, code, solo = false) => {
    const ws = await open()
    ws.say({ name, code, solo, type: code ? 'join' : 'create', radio: true, sync: 1 })
    ws.info = await ws.until('hello')
    return ws
  }
  const a = await player('甲'),
    b = await player('乙', a.info.code),
    c = await player('丙'),
    solo = await player('丁', null, true)
  assert.ok(!solo.info.ticket)
  assert.equal(cleanText('  \n\t '), '')
  a.say({ type: 'chat', id: b.info.id, name: '伪造', text: ' 水房\n' + '啊'.repeat(180) })
  assert.deepEqual(await b.until('chat'), {
    type: 'chat',
    id: a.info.id,
    name: '甲',
    text: '水房 ' + '啊'.repeat(157),
  })
  for (let i = 0; i < 10; i++) a.say({ type: 'chat', text: '短消息' })
  assert.match((await a.until('info')).text, /太快/)
  const listen = async (info, deny = false) => {
    const ws = await open()
    ws.say({ ...info, type: 'radio' })
    if (deny) assert.equal((await once(ws, 'close'))[0], 1008)
    else await ws.until('listening')
    return ws
  }
  await listen({ ...a.info, ticket: b.info.ticket }, true)
  await listen({ ...a.info, code: c.info.code }, true)
  const x = await listen(a.info),
    y = await listen(b.info),
    z = await listen(c.info)
  x.send(Buffer.alloc(513))
  x.send(Buffer.from([9, 8, 7]))
  const packet = await y.until('audio')
  assert.equal(packet.readUInt32LE(), a.info.id)
  assert.deepEqual([...packet.subarray(4)], [9, 8, 7])
  const closed = once(x, 'close')
  a.close()
  await closed
  await listen(a.info, true)
  assert.ok(
    !x.log.some(Buffer.isBuffer) && !z.log.some(Buffer.isBuffer) && !c.log.some((m) => m.type === 'chat'),
  )
})
test('差分还原、删除与慢连接单独补全', () => {
  const a = { players: [{ id: 1, bag: ['1', '2'], down: true }], s: { old: true } },
    b = { players: [{ id: 1, bag: [null, '2'] }], s: {} }
  assert.deepEqual(applyChanges(a, changes(a, b)), b)
  assert.equal(a.players[0].bag[0], '1')
  const frames = new Frames()
  const client = (compact) => ({
    compact,
    readyState: 1,
    bufferedAmount: 0,
    send(data) {
      this.last = JSON.parse(data)
    },
  })
  const fast = client(true),
    slow = client(true),
    legacy = client(false),
    peers = [fast, slow, legacy]
  const state = { type: 'state', fixed: 'a'.repeat(512), tick: 0 }
  frames.send(peers, state)
  slow.bufferedAmount = 9000
  frames.send(peers, { ...state, tick: 1 })
  assert.equal(fast.last.type, 'delta')
  assert.equal(slow.last.tick, 0)
  assert.equal(legacy.last.tick, 1)
  slow.bufferedAmount = 0
  frames.send(peers, { ...state, tick: 2 })
  assert.equal(slow.last.tick, 2)
  assert.equal(fast.last.type, 'delta')
})
test('十关四人运动，逐帧还原原始游戏状态并比较发送量', () => {
  let raw = 0,
    total = 0
  for (let level = 0; level < 10; level++) {
    const game = new Game({ level, code: '456789' })
    const people = ['甲', '乙', '丙', '丁'].map((name) => game.add(name))
    game.input(people[0], { type: 'start', level })
    for (const p of people) game.input(p, { type: 'ready', level })
    const stream = new Frames()
    let decoded
    const client = {
      readyState: 1,
      compact: true,
      bufferedAmount: 0,
      send(data) {
        total += Buffer.byteLength(data)
        const m = JSON.parse(data)
        if (m.type === 'state') {
          delete m.seq
          decoded = m
        } else decoded = applyChanges(decoded, m.edits)
      },
    }
    for (let i = 1; i <= 90; i++) {
      for (let j = 0; j < 2; j++) {
        for (const p of people)
          game.input(p, {
            type: 'keys',
            level,
            inputId: i * 2 + j,
            run: p.id === 2,
            fwd: 1,
            yaw: i / 18 + p.id,
          })
        game.tick(1 / 30)
      }
      const s = game.snapshot()
      stream.send([client], s)
      const before = JSON.stringify(s)
      raw += Buffer.byteLength(before)
      assert.deepEqual(decoded, JSON.parse(before))
    }
  }
  console.log({ raw, total, saved: ((1 - total / raw) * 100).toFixed(1) + '%' })
  assert.ok(total < raw * 0.65)
})
test('队友插值不影响自己，抖动期间不会倒退，重定位立即生效', () => {
  const peers = new RemoteMotion()
  let last = -1
  for (let n = 0; n < 20; n++) {
    const now = (n * 1000) / 15 + (n % 2) * 25
    const remote = { id: 2, ready: true, x: n * 0.15, z: 0, yaw: 0 }
    const state = { phase: 'play', t: n / 15, players: [{ id: 1 }, remote] }
    peers.push(state, now)
    for (let i = 0; i < 3; i++) {
      const view = peers.sample(state, 1, now + i * 13)
      assert.equal(view.players[0], state.players[0])
      assert.ok(view.players[1].x >= last)
      last = view.players[1].x
    }
    if (n === 19) {
      assert.ok(last < remote.x)
      const next = {
        ...state,
        t: state.t + 1 / 15,
        players: [state.players[0], { ...remote, x: 18, relocated: 1 }],
      }
      peers.push(next, now + 67)
      assert.equal(peers.sample(next, 1, now + 69).players[1].x, 18)
    }
  }
})
