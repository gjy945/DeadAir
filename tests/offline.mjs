// 对本地游戏服务逐个核对发行素材、流式音频片段和 Markdown 内的相对链接。
import { readdir, readFile } from 'node:fs/promises'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const base = fileURLToPath(new URL('../', import.meta.url))
const root = join(base, 'public')
const origin = new URL(process.argv[2] || 'http://127.0.0.1:1717/')
assert.equal(origin.hostname, '127.0.0.1')
const content = {
  '.css': 'text/css',
  '.glb': 'model/gltf-binary',
  '.js': 'text/javascript',
  '.txt': 'text/plain',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
}
let count = 0,
  total = 0,
  media = 0,
  links = 0,
  images = 0
async function* files(dir) {
  for (const f of await readdir(dir, { withFileTypes: true })) {
    if (f.isDirectory()) yield* files(join(dir, f.name))
    else if (f.isFile()) yield join(dir, f.name)
  }
}
for await (const path of files(root)) {
  const url = new URL(relative(root, path).split(sep).map(encodeURIComponent).join('/'), origin)
  const expected = await readFile(path)
  const r = await fetch(url)
  assert.equal(r.status, 200, url.href)
  assert.equal(r.headers.get('Content-Type')?.split(';')[0], content[extname(path)], url.href)
  assert.equal(Number(r.headers.get('Content-Length')), expected.length, url.href)
  const result = Buffer.from(await r.arrayBuffer())
  assert.ok(expected.equals(result), url.pathname + ' 内容不同')
  count++
  total += expected.length
  if (['.ogg', '.mp3'].includes(extname(path))) {
    const start = Math.floor(expected.length / 3)
    const end = Math.min(expected.length - 1, start + 1366)
    const frag = await fetch(url, { headers: { Range: 'bytes=' + start + '-' + end } })
    assert.equal(frag.status, 206)
    assert.equal(frag.headers.get('Content-Range'), 'bytes ' + start + '-' + end + '/' + expected.length)
    assert.ok(
      expected.subarray(start, end + 1).equals(Buffer.from(await frag.arrayBuffer())),
      url.pathname + ' 音轨分段不同',
    )
    media++
  }
}
console.log('静态文件', count, '个', total, '字节，逐一核对服务响应和本地源文件。音频分段读取', media, '个。')
const docs = [join(base, 'README.md'), join(base, 'CREDITS.md')]
for await (const p of files(join(base, 'docs'))) {
  if (p.endsWith('.md')) docs.push(p)
}
for (const p of docs) {
  const md = await readFile(p, 'utf8')
  for (const m of md.matchAll(/(!?)\[[^\]]*\]\(([^)]+)\)/g)) {
    const ref = m[2].split('#')[0]
    if (!ref || /^https?:\/\//.test(ref)) continue
    const target = resolve(dirname(p), decodeURIComponent(ref))
    assert.ok(target.startsWith(base), '引用了未打包的文件 ' + target)
    const b = await readFile(target)
    assert.ok(b.length > 0, target)
    if (m[1]) {
      images++
      if (target.endsWith('.jpg')) assert.equal(b.readUInt16BE(0), 0xffd8)
    }
    links++
  }
}
assert.ok(links >= 30 && images >= 20)
console.log(docs.length, '份说明，', links, '个本地引用，含', images, '张预览图，全部存在。')
