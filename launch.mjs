import { spawn } from 'node:child_process'
import { networkInterfaces } from 'node:os'
import { serve } from './server.mjs'

const port = Number(process.env.PORT || 1717)
const host = process.env.HOST || '0.0.0.0'
const address = 'http://127.0.0.1:' + port
function open() {
  if (process.env.NO_BROWSER) return
  const [cmd, ...args] =
    process.platform === 'win32'
      ? ['rundll32.exe', 'url.dll,FileProtocolHandler', address]
      : process.platform === 'darwin'
        ? ['open', address]
        : ['xdg-open', address]
  const child = spawn(cmd, args, { detached: true, stdio: 'ignore' })
  child.once('error', () => console.log('请手动在浏览器打开 ' + address))
  child.unref()
}
const { server } = serve(port, host)
server.on('listening', () => {
  console.log('\n  失频   /   DEAD AIR     v2.18.0\n\n  本机    ' + address)
  if (host === '0.0.0.0')
    for (const iface of Object.values(networkInterfaces()).flat()) {
      if (!iface.internal && iface.family === 'IPv4')
        console.log('  联机    http://' + iface.address + ':' + port)
    }
  console.log('\n  保留此窗口。队友用浏览器打开房主联机地址，输入房间号。\n  按 Ctrl + C 停止游戏服务器。\n')
  open()
})
server.on('error', async (error) => {
  if (error.code === 'EADDRINUSE') {
    try {
      const page = await fetch(address, { signal: AbortSignal.timeout(1500) })
      if (page.ok && (await page.text()).includes('<title>失频 · DEAD AIR</title>')) {
        console.log('游戏已在运行　' + address)
        open()
        process.exit(0)
      }
    } catch {}
    console.error('端口 ' + port + ' 正被使用。请指定其他 PORT 后再启动。')
  } else console.error(error.message)
  process.exit(1)
})
