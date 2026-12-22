import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { portable } from '../scripts/portable.mjs'

const tmp = await mkdtemp(join(tmpdir(), 'Dead Air 验证-'))
try {
  const input = join(tmp, '源文件'),
    output = join(tmp, '发布.exe'),
    dest = join(tmp, '验收')
  const dir = '资料 测试'
  await mkdir(join(input, dir), { recursive: true })
  const contents = new Map([
    ['DeadAir.exe', Buffer.from('launcher file')],
    [dir + '/空文件', Buffer.alloc(0)],
    [dir + '/树冠.txt', Buffer.from('树梢有风。'.repeat(33000))],
  ])
  for (const [name, bytes] of contents) await writeFile(join(input, name), bytes)
  await portable(input, output, '2.22.3')
  function run(path) {
    const args = ['--extract', path]
    const r =
      process.platform === 'win32'
        ? spawnSync(output, args)
        : spawnSync(process.env.MONO || 'mono', [output, ...args])
    if (r.error) throw r.error
    return r.status
  }
  assert.equal(run(dest), 0)
  assert.equal(run(dest), 1, 'existing destination should never be overwritten')
  for (const [name, bytes] of contents) assert.deepEqual(await readFile(join(dest, name)), bytes)
  const original = await readFile(output)
  const bad = Buffer.from(original)
  bad[bad.length - 40] ^= 0xf9
  for (const data of [bad, original.subarray(0, original.length - 99)]) {
    await writeFile(output, data)
    assert.equal(run(join(tmp, 'corrupt')), 1)
    assert.ok(!(await readdir(tmp)).some((name) => name.startsWith('corrupt')))
  }
  console.log('中文、空文件、跨缓冲区、已有目录、损坏与截断包检查通过')
} finally {
  await rm(tmp, { recursive: true, force: true })
}
