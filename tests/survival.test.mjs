import { recordPace } from './route-pace.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { simulateTeam } from './cohort.mjs'
import { simulate } from './journey.mjs'

test('分头探索和共享进度，单人和多人均从第一关走到第十关结算，不改玩家坐标和计时', (t) => {
  const runs = [1, 2, 3, 4].map((n) => {
    const r = simulateTeam({ n, seed: 1717 })
    assert.equal(r.levels.length, 10)
    assert.ok(
      r.levels.every((l) => l.hunt > 0),
      '十层都必须实际发生追逐',
    )
    assert.ok(r.levels.every((x) => x.meters.length === n && x.meters.some((m) => m > 145)))
    assert.ok(r.pulses >= 1 && r.levels.every((l) => l.wait === 0))
    assert.ok(r.hours > 0.4 && r.hours < 4)
    if (n > 1) assert.ok(r.caught > 0 && r.revives === 0)
    for (const l of r.levels) recordPace(l.level, n, l.seconds)
    const minutes = Math.round(r.seconds / 60)
    t.diagnostic(n + ' 人用时 ' + minutes + ' 分钟，倒地 ' + r.caught + ' 次，救援 ' + r.revives + ' 次')
    return r
  })
  assert.deepEqual(
    runs.map((r) => r.players),
    [1, 2, 3, 4],
  )
})
test('单人收齐十卷录音，另一组随机数下仍可完成全部现场操作', (t) => {
  const run = simulate({ seed: 2006, style: 'normal', tapes: true })
  assert.ok(run.hours > 0.4 && run.hours < 4)
  assert.ok(run.hunt > 50 && run.caught > 0 && run.meters > 3000)
  t.diagnostic('单人全收集用时 ' + run.hours + ' 小时，全程 ' + run.meters + ' 米')
})
