// node tests/duration-report.mjs > route.md
// Report elapsed simulation time, never the machine's test runtime.
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { itinerary } from '../public/campaign.js'
import assert from 'node:assert/strict'
const root = fileURLToPath(new URL('.', import.meta.url))
const scripts = readdirSync(root).filter(
  (file) => file.endsWith('.test.mjs') && readFileSync(root + file, 'utf8').includes('recordPace('),
)
const output = execFileSync(
  process.execPath,
  ['--test', '--test-reporter=tap', ...scripts.map((file) => root + file)],
  {
    encoding: 'utf8',
    env: { ...process.env, DA_ROUTE_TIMES: '1' },
    maxBuffer: 8 * 1024 ** 2,
  },
)
const rows = new Map(itinerary.map((level) => [level, [[], [], [], []]]))
for (const match of output.matchAll(/^# DA_ROUTE (\d+) (\d+) ([\d.]+)/gm)) {
  const [, layer, count, elapsed] = match.map(Number)
  assert.ok(rows.has(layer) && count >= 1 && count <= 4 && elapsed > 0)
  rows.get(layer)[count - 1].push(elapsed)
}
function format(seconds) {
  const n = Math.round(seconds)
  return Math.floor(n / 60) + '′' + String(n % 60).padStart(2, '0') + '″'
}
const report = [
  '# 2.22.8 路线时长',
  '',
  '固定路线脚本模拟，按游戏内经过时间统计，包含倒地和重试。原十关使用种子 1717。Level 1 和 4 按种子 1717 的已知目标冲刺，保留正常体力、追兵和撤离判定。仓库队员跟车同行，依次处理沿途故障和八处停靠点。办公室队员带片盒同行，脚本已知柜号和录音位置，会避光、蹲下装片并等到碎玻璃声时停带。未测试真人分头行动的最短用时。其余采用各关专项测试的路线。Level 188 同时测试近道和常规路线。真人初见、找路和队友沟通耗时尚未实测。',
  '',
  '目标为每关 20–30 分钟。Level 54 沿梯道步行，避犬和操作绞盘时冲刺。Level 9 用种子 1717 沿街追踪电台，双人组在去第三台电台时改走次近的横街，避开猎犬。',
  '',
  '| 层级 | 单人 | 双人 | 三人 | 四人 | 脚本结果 |',
  '|---|---:|---:|---:|---:|---|',
]
let met = 0,
  short = 0,
  unknown = 0
for (const [level, samples] of rows) {
  const all = samples.flat()
  const complete = samples.every((t) => t.length > 0)
  assert.ok(complete, '计时样本丢失 Level ' + level)
  const status = !complete
    ? '待测'
    : Math.min(...all) < 1200
      ? '偏短'
      : Math.max(...all) > 1800
        ? '偏长'
        : '达标'
  if (!complete) unknown++
  else if (status === '达标') met++
  else if (status === '偏短') short++
  const cells = samples.map((t) =>
    t.length ? [...new Set([Math.min(...t), Math.max(...t)].map(format))].join('–') : '—',
  )
  report.push('| Level ' + level + ' | ' + cells.join(' | ') + ' | ' + status + ' |')
}
report.push(
  '',
  '有 ' + met + ' 关的四种人数脚本均在目标内，' + short + ' 关存在短路线，' + unknown + ' 关缺少完整计时。',
  '',
  '在项目根目录执行 `node tests/duration-report.mjs` 可重新生成这张表。',
)
console.log(report.join('\n'))
