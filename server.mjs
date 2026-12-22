import { request as playAction } from './src/actions.mjs'
import http from 'node:http'
import { fileURLToPath } from 'node:url'
import { createReadStream, statSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import { networkInterfaces } from 'node:os'
import { Frames, quota, cleanText } from './src/channel.mjs'
import { randomInt, randomBytes } from 'node:crypto'
import { WebSocketServer } from 'ws'
import { Game } from './src/game.mjs'

const root = fileURLToPath(new URL('./public/', import.meta.url))
const mime = {
  '.js': 'text/javascript;charset=utf-8',
  '.css': 'text/css',
  '.html': 'text/html;charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.hdr': 'image/vnd.radiance',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream',
  '.txt': 'text/plain;charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
}
const ips = () => [
  ...new Set(
    Object.values(networkInterfaces())
      .flat()
      .filter((a) => !a.internal && a.family === 'IPv4')
      .map((a) => a.address),
  ),
]
const direct = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])
export function serve(port = 1717, host = '0.0.0.0') {
  const rooms = new Map()
  const server = http.createServer((req, res) => {
    try {
      if (!['GET', 'HEAD'].includes(req.method)) throw Error()
      const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      if (url === '/addresses') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        res.end(JSON.stringify(ips().map((ip) => 'http://' + ip + ':' + server.address().port)))
        return
      }
      const f = resolve(root, '.' + (url === '/' ? '/index.html' : url)),
        type = mime[extname(f)]
      if (!f.startsWith(root) || !type) throw Error()
      const st = statSync(f)
      if (!st.isFile()) throw Error()
      let first = 0,
        last = st.size - 1,
        status = 200
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
      if (range) {
        first = Number(range[1])
        last = range[2] ? Math.min(last, Number(range[2])) : last
        if (first > last) {
          res.writeHead(416)
          res.end()
          return
        }
        res.setHeader('Content-Range', 'bytes ' + first + '-' + last + '/' + st.size)
        status = 206
      }
      res.writeHead(status, {
        'Content-Type': type,
        'Content-Length': last - first + 1,
        'Accept-Ranges': 'bytes',
        'Cache-Control': /\.(mp3|ogg|png|jpg|hdr|glb|bin|woff2)$/.test(f) ? 'public, max-age=86400' : 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      })
      if (req.method === 'HEAD') return res.end()
      createReadStream(f, { start: first, end: last })
        .on('error', () => res.destroy())
        .pipe(res)
    } catch {
      res.writeHead(404)
      res.end('Not found')
    }
  })
  const wss = new WebSocketServer({ server, path: '/link', maxPayload: 4096 })
  // ws 会转发底层 HTTP 的监听错误。启动器负责判断端口上是否已经有本游戏。
  wss.on('error', (err) => {
    if (server.listening) console.error('实时连接出错', err.message)
  })
  if (direct) {
    server.on('error', (err) => {
      console.error(
        err.code === 'EADDRINUSE' ? '端口 ' + port + ' 正被使用。请指定其他 PORT 后再启动。' : err.message,
      )
      process.exit(1)
    })
  }
  wss.on('connection', (ws, req) => {
    if (
      req.headers.origin &&
      !/^http:\/\/127\.0\.0\.1:17(?:1[7-9]|2[0-7])$/.test(req.headers.origin) &&
      !['http://', 'https://'].some((s) => req.headers.origin === s + req.headers.host)
    ) {
      ws.close(1008)
      return
    }
    ws.seenAt = performance.now()
    ws.on('pong', () => (ws.seenAt = performance.now()))
    ws.on('error', () => ws.terminate())
    let room, p, voice
    const chatAllowed = quota(5, 4),
      audioAllowed = quota(64, 1),
      controlAllowed = quota(6, 2)
    const send = (m) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(m))
    }
    const reject = (message) => {
      send({ type: 'error', message })
      ws.close()
    }
    ws.on('message', (buf, binary) => {
      ws.seenAt = performance.now()
      if (voice) {
        // 语音独立排队，票据只绑定到本房间已有的游戏连接。发送者编号由房主写入。
        if (
          !binary ||
          buf.length < 1 ||
          buf.length > 512 ||
          !audioAllowed() ||
          voice.radio !== ws ||
          voice.readyState !== 1
        )
          return
        const data = Buffer.allocUnsafe(4 + buf.length)
        data.writeUInt32LE(voice.playerId)
        buf.copy(data, 4)
        for (const c of room.clients.values()) {
          const out = c.radio
          if (c !== voice && out?.readyState === 1 && out.bufferedAmount < 768) out.send(data)
        }
        return
      }
      if (binary) return
      let m
      try {
        m = JSON.parse(buf)
      } catch {
        return
      }
      if (!m || typeof m !== 'object') return
      if (p) {
        if (m.type === 'chat') {
          const text = cleanText(m.text)
          if (!text) return
          if (!chatAllowed()) return send({ type: 'info', text: '发得太快，请稍等。' })
          room.emit({ type: 'chat', id: p.id, name: p.name, text })
          return
        }
        if (m.type === 'probe') {
          if (controlAllowed() && Number.isFinite(m.at)) send({ type: 'ack', at: m.at })
          return
        }
        if (m.type === 'resync') {
          if (controlAllowed()) ws.needFull = true
          return
        }
        // 有效交互立刻同步门态、拾取和动画，无须再等下一次周期快照。
        if (playAction(room.game, p, m) === true && (m.type === 'use' || m.type === 'pick'))
          room.emit(room.game.snapshot())
        return
      }
      if (m.type === 'radio') {
        room = rooms.get(String(m.code))
        const member = room?.clients.get(m.id)
        if (
          !member ||
          room.game.solo ||
          !member.ticket ||
          member.ticket !== m.ticket ||
          member.readyState !== 1
        )
          return ws.close(1008)
        voice = member
        member.radio?.close()
        member.radio = ws
        send({ type: 'listening' })
        return
      }
      if (m.type === 'create') {
        if (rooms.size >= 64) return reject('总机繁忙，请稍后重试')
        let code
        do {
          code = String(randomInt(100000, 1000000))
        } while (rooms.has(code))
        const clients = new Map()
        const frames = new Frames()
        const emit = (msg, to) => {
          if (msg.type === 'state') return frames.send(clients, msg)
          const bytes = JSON.stringify(msg)
          for (const [id, c] of clients)
            if ((!to || id === to) && c.readyState === 1) {
              if (c.bufferedAmount > 256000) c.close(1013)
              else c.send(bytes)
            }
        }
        room = {
          clients,
          emit,
          game: new Game({
            crossroads: m.crossroads === true,
            continuous: m.continuous === true,
            level: m.level,
            tapes: m.tapes,
            save: m.save,
            code,
            solo: !!m.solo,
            emit,
          }),
        }
        rooms.set(code, room)
      } else if (m.type === 'join') {
        room = rooms.get(String(m.code))
        if (!room || room.game.solo) return reject('找不到这个房间，请核对房主地址和六位房间号')
      } else return
      p = room.game.add(m.name)
      if (!p) return reject('房间已满或本次旅程已经结束')
      room.clients.set(p.id, ws)
      ws.compact = !room.game.solo && m.sync === 1
      ws.needFull = true
      ws.playerId = p.id
      if (!room.game.solo && m.radio === true) ws.ticket = randomBytes(20).toString('hex')
      send({ type: 'hello', id: p.id, ticket: ws.ticket, code: room.game.code, solo: room.game.solo })
      room.emit(room.game.snapshot())
      if (room.game.solo) room.game.input(p, { type: 'start' })
    })
    ws.on('close', () => {
      if (voice?.radio === ws) voice.radio = null
      if (!room || !p) return
      ws.radio?.close()
      ws.ticket = null
      room.clients.delete(p.id)
      room.game.drop(p.id)
      if (!room.clients.size) rooms.delete(room.game.code)
      else room.game.say(p.name + ' 离开了线路', 'click')
    })
  })
  let frame = 0
  const clock = setInterval(() => {
    frame++
    for (const room of rooms.values()) {
      room.game.tick(1 / 30)
      if (frame % 2 === 0 && (room.game.phase === 'play' || frame % 15 === 0)) room.emit(room.game.snapshot())
    }
    if (frame % 300 === 0)
      for (const c of wss.clients) {
        // 低显存设备编译下一关的着色器时可能短时阻塞，允许错过几次心跳。
        if (performance.now() - c.seenAt > 45000) c.terminate()
        else if (c.readyState === 1) c.ping()
      }
  }, 1000 / 30)
  server.on('close', () => {
    clearInterval(clock)
    wss.close()
  })
  server.listen(port, host, () => {
    if (direct) {
      const n = server.address().port
      console.log('\n  失频   /   DEAD AIR\n\n  本机    http://127.0.0.1:' + n)
      if (host === '0.0.0.0') for (const ip of ips()) console.log('  联机    http://' + ip + ':' + n)
      console.log('\n  同一网络的队友打开联机地址，输入房间号。按 Ctrl + C 停服。\n')
    }
  })
  return { server, rooms, wss }
}
if (direct) serve(Number(process.env.PORT || 1717), process.env.HOST || '0.0.0.0')
