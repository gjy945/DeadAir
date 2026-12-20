// 私有回环端口，无调试传送、无访问生产房间。房主与三名队员走真实 WebSocket 通路。
// node tests/soak.mjs 7200 4 1      秒数、人数、起始章节下标
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { serve } from '../server.mjs'
import { Expedition } from './expedition.mjs'
import { layers } from '../public/layers.js'
import assert from 'node:assert/strict'

const seconds = Number(process.argv[2] || 60),
  count = Number(process.argv[3] || 4),
  start = Number(process.argv[4] || 0)
assert.ok(seconds > 0 && seconds <= 18000 && count >= 1 && count <= 4)
const { server, wss } = serve(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port
let frame,
  stopped = false,
  first = 0,
  previous = 0,
  lastReport = 0,
  maxDelay = 0
let tx = 0,
  rx = 0,
  slow = 0,
  aligned = 0,
  fault = null,
  revives = 0,
  largest = 0
const clients = new Map(),
  frames = new Map(),
  checks = [],
  now = () => performance.now() / 1000
// 可选的应用层往返延迟测试。房主回环直连，来宾收发各增加半程时延、抖动与每 45 秒一次的短暂停顿。
// WebSocket 消息保持有序。仅用于本机模拟，不代替公网或蒲公英的实测。
const rtt = Number(process.env.SIMULATE_RTT || 0),
  pipes = new Map()
let holds = 0
function deliver(id, up, fn) {
  if (!rtt || !first || id === 1) return fn()
  const time = performance.now(),
    elapsed = time / 1000 - first
  const key = id * 2 + Number(up)
  let pipe = pipes.get(key)
  if (!pipe) {
    pipe = { queue: [], cycle: 0, active: false }
    pipes.set(key, pipe)
  }
  const cycle = Math.floor(elapsed / 45)
  const stall = !up && id === count && cycle > pipe.cycle
  if (stall) holds++
  pipe.cycle = cycle
  const ms = Math.max(0, rtt * 0.5 + 10 * Math.sin(0.031 * time + 0.772 * key) + 4 * Math.sin(0.517 * time))
  const at = Math.max(time + ms + (stall ? 630 : 0), pipe.queue.at(-1)?.at || 0)
  pipe.queue.push({ at, fn })
  function pump() {
    if (stopped) return
    try {
      while (pipe.queue.length && pipe.queue[0].at <= performance.now() + 0.5) pipe.queue.shift().fn()
      if (pipe.queue.length) setTimeout(pump, Math.max(1, pipe.queue[0].at - performance.now()))
      else pipe.active = false
    } catch (e) {
      fault = e
      done()
    }
  }
  if (!pipe.active) {
    pipe.active = true
    pump()
  }
}
const metric = () => {
  const time = now() - first
  return {
    rtt,
    holds,
    real: Math.round(time),
    rounds: Math.round(frame?.elapsed || 0),
    level: layers[frame?.level || 0].label,
    sector: frame?.s.stage,
    bytes: rx,
    packets: tx,
    matched: aligned,
    rate: +(aligned / (time || 1)).toFixed(2),
    late: slow,
    gap: Math.round(maxDelay * 1000),
    down: frame?.deaths,
    revives,
    doors: team.doors,
    signals: team.pulses,
    memory: Math.round(process.memoryUsage().rss / 1048576),
    maxHeap: Math.round(largest / 1048576),
  }
}
const team = new Expedition({
  fast: !process.argv.includes('--normal'),
  tapes: true,
  checkpoint: (f) => {
    const q = { seconds: Math.round(now() - first), level: layers[f.level].number, stage: f.s.stage }
    checks.push(q)
    console.log('checkpoint', JSON.stringify(q))
  },
})
let done
const complete = new Promise((resolve) => {
  done = resolve
})
function transmit(id, body) {
  const ws = clients.get(id)
  deliver(id, true, () => {
    if (ws?.readyState === 1) {
      ws.send(JSON.stringify(body))
      tx++
    }
  })
}
function handle(id, data) {
  rx += data.byteLength
  const msg = JSON.parse(data)
  if (msg.type === 'error') throw Error(msg.message)
  if (id === 1 && msg.text?.includes('拉起了')) revives++
  if (msg.type !== 'state' || msg.phase !== 'play') return
  const key = msg.level + '-' + msg.t
  if (!msg.players.every((p) => p.ready)) {
    if (!msg.players.find((p) => p.id === id).ready) transmit(id, { type: 'ready', level: msg.level })
    return
  }
  // 比对同一逻辑帧的完整快照（不是仅比较位置）。
  const bin = frames.get(key) || { seen: new Set(), data }
  assert.ok(bin.data.equals(data), '房间数据分歧 ' + key)
  bin.seen.add(id)
  frames.set(key, bin)
  if (bin.seen.size < count) return
  frames.delete(key)
  assert.ok(frames.size < 35, '积压过多')
  aligned++
  frame = msg
  const q = now()
  if (previous > 0) {
    maxDelay = Math.max(maxDelay, q - previous)
    if (q - previous > 0.22) slow++
  }
  previous = q
  for (const [who, body] of team.decide(msg)) transmit(who, body)
  if (q - lastReport > 60) {
    lastReport = q
    largest = Math.max(largest, process.memoryUsage().heapUsed)
    console.log('net', JSON.stringify(metric()))
  }
}
async function join(body) {
  const c = new WebSocket(origin.replace('http:', 'ws:') + '/link', { origin })
  await once(c, 'open')
  return await new Promise((resolve, reject) => {
    let id
    c.on('message', (data) => {
      if (stopped) return
      try {
        if (!id) {
          const hello = JSON.parse(data)
          if (hello.type !== 'hello') throw Error(JSON.stringify(hello))
          id = hello.id
          clients.set(id, c)
          return
        }
        if (!first) {
          const received = JSON.parse(data)
          if (received.type === 'state') resolve(received)
          return
        }
        deliver(id, false, () => handle(id, data))
      } catch (e) {
        fault = e
        reject(e)
        done()
      }
    })
    c.on('error', (e) => {
      fault = e
      reject(e)
      done()
    })
    c.on('close', () => {
      if (!stopped) {
        fault = new Error('意外断开')
        done()
      }
    })
    c.send(JSON.stringify(body))
  })
}
let endTimer, watch
try {
  const room = await join({ type: 'create', level: start, name: '实测甲' })
  for (let k = 2; k <= count; k++) await join({ type: 'join', code: room.code, name: '实测' + k })
  first = now()
  endTimer = setTimeout(done, seconds * 1000)
  watch = setInterval(() => {
    if (now() - (previous || first) > 6) {
      fault = new Error('超过六秒未收到同步帧')
      done()
    }
  }, 2000)
  transmit(1, { type: 'start' })
  await complete
  if (fault) throw fault
  assert.ok(frame && aligned > seconds * 11, '实际联机同步率过低')
  if (seconds >= 120) assert.ok(checks.length >= 2, '未完成进线厅')
  console.log(
    'complete',
    JSON.stringify({
      time: new Date().toISOString(),
      count,
      start,
      style: team.fast ? 'fast' : 'normal',
      ...metric(),
      checks,
    }),
  )
} finally {
  stopped = true
  clearInterval(watch)
  clearTimeout(endTimer)
  for (const c of clients.values()) c.close()
  for (const c of wss.clients) c.terminate()
  server.close()
}
