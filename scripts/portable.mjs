import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { mkdtemp, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { createGzip } from 'node:zlib'
import { pipeline } from 'node:stream/promises'
import { execFileSync } from 'node:child_process'
import { join, relative, resolve, dirname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { verifyWindowsIcon } from './windows-resources.mjs'

const desktop = fileURLToPath(new URL('../desktop/', import.meta.url))
const win = process.platform === 'win32'

// Compress in a single pass. Only the file index lives in JS memory.
export async function portable(root, out, version) {
  const work = await mkdtemp(join(dirname(out), '.pack-'))
  const gzip = join(work, 'payload.gz')
  const manifest = join(work, 'files.txt')
  const launcher = join(work, 'DeadAir.exe')
  const records = []
  try {
    const files = (await readdir(root, { recursive: true, withFileTypes: true }))
      .filter((f) => f.isFile())
      .map((f) => join(f.parentPath, f.name))
      .sort()
    async function* contents() {
      for (const path of files) {
        const name = relative(root, path).split(sep).join('/')
        if (/[\r\n\t]/.test(name)) throw Error('无法打包文件名 ' + name)
        const hash = createHash('sha256')
        let size = 0
        for await (const buf of createReadStream(path)) {
          hash.update(buf)
          size += buf.length
          yield buf
        }
        records.push([size, hash.digest('hex').toUpperCase(), name].join('\t'))
      }
    }
    await pipeline(contents(), createGzip({ level: 5 }), createWriteStream(gzip))
    const layout = records.join('\n') + '\n'
    const key = version + '-' + createHash('sha256').update(layout).digest('hex').slice(0, 20)
    const size = (await stat(gzip)).size
    await writeFile(manifest, key + '\n' + size + '\n' + layout)
    const compiler =
      process.env.CSC ||
      (win ? join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe') : 'mcs')
    const flags = [
      'nologo',
      'target:winexe',
      'platform:x64',
      'optimize+',
      'codepage:65001',
      'out:' + launcher,
      'resource:' + manifest + ',layout',
      'win32icon:' + join(desktop, 'icon.ico'),
    ]
    const attrs = join(work, 'Version.cs')
    await writeFile(attrs, '[assembly: System.Reflection.AssemblyVersion("' + version + '.0")]')
    execFileSync(
      compiler,
      [...flags.map((flag) => (win ? '/' : '-') + flag), join(desktop, 'Launcher.cs'), resolve(attrs)],
      { stdio: 'inherit' },
    )
    await pipeline(createReadStream(gzip), createWriteStream(launcher, { flags: 'a' }))
    verifyWindowsIcon(launcher)
    await rename(launcher, out)
    console.log(key, records.length + ' files', size + ' compressed bytes')
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}
