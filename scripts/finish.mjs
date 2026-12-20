// 完成一个开发分支。只快进已测试的提交，任何并发改动都交由 Git 拒绝。
import { execFileSync } from 'node:child_process'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readdirSync } from 'node:fs'
process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), '..'))
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const clean = () => {
  if (git('status', '--porcelain')) throw Error('请先提交本分支的改动。')
}
clean()
const branch = git('branch', '--show-current')
if (!branch || branch === 'main') throw Error('只允许在开发分支上运行。')
const commit = git('rev-parse', 'HEAD')
const url = git('remote', 'get-url', '--push', 'origin')
git('fetch', '--no-tags', url, 'refs/heads/main')
const base = git('rev-parse', 'FETCH_HEAD')
for (const ref of [base, 'main']) {
  if (git('merge-base', ref, commit) !== git('rev-parse', ref))
    throw Error('请先把 main 的更新合入当前分支，解决冲突后再运行。')
}
git('diff', '--check', base, commit)
const tests = readdirSync('tests')
  .filter((f) => f.endsWith('.test.mjs'))
  .map((f) => 'tests/' + f)
if (!tests.length) throw Error('没有找到测试。')
execFileSync(process.execPath, ['--test', ...tests], { stdio: 'inherit' })
clean()
if (git('rev-parse', 'HEAD') !== commit || git('branch', '--show-current') !== branch)
  throw Error('测试期间分支发生变化，已停止。')
git('push', '--atomic', 'origin', commit + ':refs/heads/' + branch, commit + ':refs/heads/main')
if (git('ls-remote', url, 'refs/heads/main').split(/\s/)[0] !== commit)
  throw Error('远端 main 发生变化，请重新核对。')
git('switch', 'main')
git('merge', '--ff-only', commit)
console.log('已验证并快进 main 到', commit)
