// Windows 可从项目根目录双击 打包游戏.cmd。第三方运行时按哈希校验，临时目录独立于源码。
import {
  existsSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  cpSync,
  mkdirSync,
  renameSync,
  rmSync,
  createReadStream,
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), '..'))
const win = process.platform === 'win32',
  linux = process.argv.includes('--linux')
const { version } = JSON.parse(readFileSync('package.json'))
const cache = join(homedir(), '.cache')
const root = resolve('.work', 'desktop', linux ? 'linux' : 'win')
const dest = join(root, 'resources', 'app')
const run = (bin, args, env = {}) =>
  execFileSync(bin, args, { stdio: 'inherit', env: { ...process.env, ...env } })
const list = (p) => (existsSync(p) ? readdirSync(p).map((x) => join(p, x)) : [])
const ev = '44.9.0',
  name = 'electron-v' + ev + '-' + (linux ? 'linux' : 'win32') + '-x64.zip'
const sha = linux
  ? 'ecced7ecb55697f92ca870939c5988557faa8acd8c222c232cae5913d318c8b9'
  : '88e08039d0ef359bab9f674e8051fa103bd8628ea7c5a5e1daaa610a8a0c6931'
mkdirSync('.work/desktop', { recursive: true })
mkdirSync('dist', { recursive: true })
const file =
  [
    process.env.ELECTRON_ZIP,
    ...list(join(cache, 'electron')).map((p) => join(p, name)),
    resolve('.work/desktop', name),
  ].find((p) => p && existsSync(p)) || resolve('.work/desktop', name)
if (!existsSync(file))
  run('curl', [
    '-fL',
    '--retry',
    '3',
    '-o',
    file + '.part',
    'https://github.com/electron/electron/releases/download/v' + ev + '/' + name,
  ])
const hash = createHash('sha256')
for await (const chunk of createReadStream(existsSync(file) ? file : file + '.part')) hash.update(chunk)
if (hash.digest('hex') !== sha) throw Error('Electron 文件校验失败，请检查 ' + file)
if (!existsSync(file)) renameSync(file + '.part', file)
if (!existsSync('node_modules/ws/wrapper.mjs')) throw Error('请先执行 npm ci')
if (!linux || !existsSync(join(root, 'electron'))) {
  if (!linux) rmSync(root, { recursive: true, force: true })
  mkdirSync(root, { recursive: true })
  if (win) run('tar.exe', ['-xf', file, '-C', root])
  else run('unzip', ['-qo', file, '-d', root])
  if (!linux) {
    const { brand, verifyWindowsIcon } = await import('./windows-resources.mjs')
    const exe = join(root, 'DeadAir.exe')
    brand(join(root, 'electron.exe'), exe, version)
    rmSync(join(root, 'electron.exe'))
    verifyWindowsIcon(exe)
  }
}
rmSync(dest, { recursive: true, force: true })
mkdirSync(dest, { recursive: true })
for (const f of ['public', 'src', 'server.mjs', 'node_modules/ws', 'CREDITS.md'])
  cpSync(f, join(dest, f), { recursive: true })
// 历代回归截图与预览页只用于开发。
// 公共资源完整打包，署名、攻略和测试说明仍可离线查阅。
const reference = (text) =>
  text.replace(/\]\((docs\/[^)]+?\.(?:jpg|html))\)/gi, '](https://github.com/gjy945/DeadAir/blob/main/$1)')
writeFileSync(join(dest, 'README.md'), reference(readFileSync('README.md', 'utf8')))
cpSync('docs', join(dest, 'docs'), {
  recursive: true,
  filter: (path) => !/\.(jpg|html)$/i.test(path),
})
for (const script of ['main.cjs', 'benchmark.cjs', 'preload.cjs', 'icon.png', 'icon.ico'])
  cpSync(join('desktop', script), join(dest, script))
writeFileSync(
  join(dest, 'package.json'),
  JSON.stringify({ name: 'deadair', version, type: 'module', main: 'main.cjs' }),
)
if (linux || process.argv.includes('--folder')) {
  console.log(root)
  process.exit(0)
}
const out = resolve('dist', 'DeadAir-' + version + '-Windows-x64.exe')
if (!process.argv.includes('--nsis')) {
  const { portable } = await import('./portable.mjs')
  await portable(root, out, version)
} else {
  const nsis =
    [
      process.env.MAKENSIS,
      join(process.env['ProgramFiles(x86)'] || '', 'NSIS', 'makensis.exe'),
      join(process.env.ProgramFiles || '', 'NSIS', 'makensis.exe'),
      ...list(join(cache, 'electron-builder', 'nsis-3.0.4.1')).map((p) =>
        join(p, win ? 'makensis.exe' : 'linux/makensis'),
      ),
    ].find((p) => p && existsSync(p)) || 'makensis'
  const build = createHash('sha256')
  for (const n of readdirSync(dest, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name))
    .sort()) {
    build.update(n.slice(dest.length))
    build.update(readFileSync(n))
  }
  const key = version + '-' + build.digest('hex').slice(0, 14)
  const env = nsis.endsWith('linux/makensis') ? { NSISDIR: dirname(dirname(nsis)) } : {}
  const flag = win ? '/' : '-'
  try {
    run(
      nsis,
      [
        flag + 'V2',
        flag + 'DICON=' + resolve('desktop/icon.ico'),
        flag + 'DGAME_VERSION=' + version,
        flag + 'DSOURCE=' + root,
        flag + 'DOUTPUT=' + out,
        flag + 'DBUILD=' + key,
        resolve('desktop/launcher.nsi'),
      ],
      env,
    )
  } catch (e) {
    const reason =
      e.code === 'ENOENT'
        ? '找不到 NSIS 3，请安装或设置 MAKENSIS。'
        : 'NSIS 打包失败（' + (e.signal || e.status) + '），请查看上方编译日志。'
    console.error(reason + '可直接启动目录版 ' + root)
    throw e
  }
}
const { verifyWindowsIcon } = await import('./windows-resources.mjs')
verifyWindowsIcon(out)
const bench = resolve('dist', 'DeadAir-' + version + '-Benchmark.cmd')
writeFileSync(
  bench,
  [
    '@echo off',
    'setlocal',
    'set "DEADAIR_BENCHMARK=1"',
    'start "" "%~dp0DeadAir-' + version + '-Windows-x64.exe"',
    'endlocal',
    '',
  ].join('\r\n'),
)
console.log(out, bench)
