import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { serve } from '../server.mjs'

const exec = promisify(execFile)
const start = (port) =>
  exec(process.execPath, [fileURLToPath(new URL('../launch.mjs', import.meta.url))], {
    env: { ...process.env, HOST: '127.0.0.1', NO_BROWSER: '1', PORT: String(port) },
    timeout: 5000,
  })

test('重复启动时连接原来的游戏并退出第二个进程', async (t) => {
  const { server } = serve(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const { stdout, stderr } = await start(server.address().port)
  assert.match(stdout, /游戏已在运行/)
  assert.equal(stderr, '')
  assert.ok(server.listening)
})

test('端口被其他应用占用时给出中文提示，原有服务保持运行', async (t) => {
  const server = createServer((req, res) => res.end('Another application'))
  t.after(() => server.close())
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = server.address().port
  await assert.rejects(start(port), (err) => {
    assert.equal(err.code, 1)
    assert.match(err.stderr, /请指定其他 PORT/)
    assert.doesNotMatch(err.stderr, /Unhandled/)
    return true
  })
  assert.equal(await (await fetch('http://127.0.0.1:' + port)).text(), 'Another application')
})
