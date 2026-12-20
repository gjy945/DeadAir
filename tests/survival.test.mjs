import test from 'node:test'
import assert from 'node:assert/strict'
import { simulateTeam } from './cohort.mjs'
import { simulate } from './journey.mjs'

test('边探索边校验，单人和多人均从第一关走到第十关结算，不改玩家坐标和计时', (t) => {
  const runs = [1, 2, 3, 4].map((n) => {
    const r = simulateTeam({ n, seed: 1717 })
    assert.equal(r.levels.length, 10)
    assert.equal(r.levels[0].caught + r.levels[2].caught, 0)
    assert.ok(r.levels.every((x) => x.meters.length === n && x.meters.every((m) => m > 2200)))
    assert.ok(r.pulses >= 8 && r.doors >= 1 && r.dodges > 0)
    assert.ok(r.hours > 4.55 && r.hours < 6.3)
    if (n > 1) assert.ok(r.revives > 0)
    const minutes = Math.round(r.seconds / 60)
    t.diagnostic(n + ' 人用时 ' + minutes + ' 分钟，倒地 ' + r.caught + ' 次，救援 ' + r.revives + ' 次')
    return r
  })
  for (const r of runs.slice(1)) {
    assert.ok(r.caught / r.players >= runs[0].caught * 0.96, '队伍人数增加时，人均受击未显著减少')
  }
})
test('单人收齐十卷录音，另一组随机数下仍可完成全部现场操作', (t) => {
  const run = simulate({ seed: 2006, style: 'normal', tapes: true })
  assert.ok(run.hours > 4.3 && run.hours < 6.4)
  assert.ok(run.hunt > 50 && run.caught > 0 && run.meters > 30000)
  t.diagnostic('单人全收集用时 ' + run.hours + ' 小时，全程 ' + run.meters + ' 米')
})
