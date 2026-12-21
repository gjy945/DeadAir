import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { networkInterfaces } from 'node:os'
import WebSocket from 'ws'
import { serve } from '../server.mjs'

async function fixture(t) {
  const { server, rooms, wss } = serve(0)
  await once(server, 'listening')
  t.after(() => {
    for (const c of wss.clients) c.terminate()
    server.close()
  })
  const host =
    Object.values(networkInterfaces())
      .flat()
      .find((n) => !n.internal && n.family === 'IPv4')?.address || '127.0.0.1'
  const port = server.address().port
  async function connect(m, ip = host, origin = 'http://' + ip + ':' + port) {
    const socket = new WebSocket('ws://' + ip + ':' + port + '/link', { origin })
    const events = []
    const tx = (type, o = {}) => socket.send(JSON.stringify({ type, level: 0, ...o }))
    socket.on('message', (data) => events.push(JSON.parse(data)))
    await once(socket, 'open')
    socket.send(JSON.stringify(m))
    async function wait(check) {
      for (let n = 0; n < 180; n++) {
        const idx = events.findIndex(check)
        if (idx >= 0) return events.splice(idx, 1)[0]
        await new Promise((r) => setTimeout(r, 25))
      }
      throw Error('等待同步超时 ' + check + ' ' + JSON.stringify(events.at(-1)))
    }
    return { socket, tx, wait }
  }
  return { connect, host, port, rooms }
}
test('主机网卡地址可访问，资源含音频分段读取，服务目录仅限 public', async (t) => {
  const { host, port } = await fixture(t)
  const path = 'http://' + host + ':' + port
  t.diagnostic(path)
  assert.match(await (await fetch(path)).text(), /失频/)
  assert.equal((await fetch(path + '/src/game.mjs')).status, 404)
  assert.equal((await fetch(path + '/package.json')).status, 404)
  const audio = await fetch(path + '/audio/the-hive.mp3', { headers: { Range: 'bytes=700-971' } })
  assert.equal(audio.status, 206)
  assert.equal((await audio.arrayBuffer()).byteLength, 272)
  const list = await (await fetch(path + '/addresses')).json()
  if (host !== '127.0.0.1') assert.ok(list.includes(path))
})
test('真实 WebSocket 四人同房、房主权限、标记、位置、开灯、离开和补位', async (t) => {
  const { connect, rooms } = await fixture(t)
  const a = await connect({ type: 'create', name: '房主' }, '127.0.0.1')
  const { code } = await a.wait((v) => v.type === 'state')
  const join = (name) => connect({ type: 'join', name, code })
  const b = await join('乙'),
    c = await join('丙'),
    d = await join('丁')
  const full = await join('满员')
  assert.match((await full.wait((v) => v.type === 'error')).message, /满/)
  b.tx('start')
  assert.equal((await d.wait((v) => v.players?.length === 4)).phase, 'lobby')
  a.tx('start')
  const lobby = await b.wait((v) => v.phase === 'play')
  const z = lobby.players[0].z
  for (const x of [a, b, c, d]) x.tx('ready')
  a.tx('pick', { pick: 0 })
  await a.wait((v) => v.players?.[0].bag?.[0] === 'lamp')
  a.tx('item')
  a.tx('keys', { fwd: 1, run: true, yaw: 0 })
  a.tx('ping')
  const update = await c.wait((v) => v.phase === 'play' && v.players[0].z < z - 0.45 && v.players[0].light)
  assert.equal(update.s.pings[0].id, 1)
  a.socket.close()
  await d.wait((v) => v.host === 2 && v.players.length === 3)
  const e = await join('补位')
  const after = await e.wait((v) => v.players?.length === 4)
  assert.equal(after.phase, 'play')
  assert.equal(after.host, 2)
  assert.equal(rooms.size, 1)
  for (const x of [b, c, d, e]) x.socket.close()
  await new Promise((r) => setTimeout(r, 140))
  assert.equal(rooms.size, 0)
})
test('单人房间不可被其他连接加入，未知房号给出明确错误', async (t) => {
  const { connect } = await fixture(t)
  const a = await connect({ type: 'create', solo: true })
  const m = await a.wait((v) => v.phase === 'play')
  for (const code of [m.code, '000000']) {
    const b = await connect({ type: 'join', code })
    assert.match((await b.wait((v) => v.type === 'error')).message, /找不到/)
  }
})

test('桌面版以本机窗口来源加入网卡地址上的房间，拒绝外部网页来源', async (t) => {
  const { connect, port, host } = await fixture(t)
  const a = await connect({ type: 'create', name: '主窗口' }, '127.0.0.1', 'http://127.0.0.1:1717')
  const { code } = await a.wait((x) => x.type === 'state')
  const guest = await connect({ type: 'join', name: '队友', code }, host, 'http://127.0.0.1:1727')
  assert.equal((await guest.wait((x) => x.players?.length === 2)).code, code)
  const other = new WebSocket('ws://' + host + ':' + port + '/link', { origin: 'http://example.org' })
  const [reason] = await once(other, 'close')
  assert.equal(reason, 1008)
})

test('四客户端同步遗物、死亡、禁止救援、团灭和重生', async (t) => {
  const { lose } = await import('../src/phenomena.mjs')
  const { connect, rooms } = await fixture(t)
  const a = await connect({ type: 'create', crossroads: true })
  const { code } = await a.wait((m) => m.type === 'state')
  const clients = [a]
  for (let j = 0; j < 3; j++) clients.push(await connect({ type: 'join', code }))
  a.tx('start')
  for (const c of clients) {
    await c.wait((m) => m.phase === 'play')
    c.tx('ready')
  }
  await a.wait((m) => m.players?.every((p) => p.ready))
  const g = rooms.get(code).game
  const victim = g.players[0]
  victim.bag[8] = 'flare'
  victim.immune = 0
  lose(g, victim, '遇难')
  for (const c of clients) {
    const snap = await c.wait((m) => m.s?.drops?.length === 1)
    assert.ok(snap.players[0].spectator && snap.s.escape)
    assert.equal(snap.s.drops[0].kind, 'flare')
    assert.equal(snap.s.remains.length, 1)
  }
  clients[1].tx('use', { rescue: victim.id })
  await clients[1].wait((m) => m.t > 0.4)
  assert.ok(victim.spectator)
  for (const p of g.players.slice(1)) {
    p.immune = 0
    lose(g, p, '遇难')
  }
  await Promise.all(
    clients.map(async (c) => {
      const dead = await c.wait((m) => m.wipeAt > 0)
      assert.ok(dead.players.every((p) => p.spectator))
      const live = await c.wait((m) => m.t >= dead.wipeAt && !m.wipeAt)
      assert.ok(live.players.every((p) => !p.spectator && !p.out))
      assert.equal(live.players[0].bag[8], 'flare')
      assert.equal(live.s.drops.length + live.s.remains.length, 0)
    }),
  )
})
