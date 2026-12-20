// node scripts/check-migration.mjs <解压后的2.1目录>。由旧版实际生成每个站点的存档。
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { record } from '../public/districts.js'
const legacy = process.argv[2]
assert.ok(legacy, '请指定解压后的 2.1 目录')
const load = (path) => import(pathToFileURL(resolve(legacy, path)).href)
const { Game: Old } = await load('src/game.mjs')
const { fieldState, record: saveOld } = await load('public/districts.js')
let checked = 0,
  pending = 0
for (let level = 0; level < 10; level++) {
  const prev = new Old({ level, solo: true }),
    s = prev.state
  for (const zone of prev.map.zones) {
    s.stage = zone.no
    prev.map.setStage(s.stage)
    for (const site of prev.map.items.filter((o) => o.kind === 'field' && o.sector === s.stage)) {
      s.waiting = false
      s.anchor = site.id
      s.field = fieldState(zone)
      s.field.used = [site.site]
      const save = JSON.parse(JSON.stringify(saveOld(prev.snapshot())))
      const g = new Game({ level, solo: true, save })
      const a = g.map.items[g.state.anchor]
      assert.deepEqual([g.state.stage, a?.i, a?.j, a?.site], [s.stage, site.i, site.j, site.site])
      assert.deepEqual(g.state.field, { used: [site.site], work: {} })
      assert.equal(record(g.snapshot()).rev, 3)
      checked++
    }
    s.waiting = true
    s.field.used = zone.task.type === 'load' ? zone.task.pair : [0, 1, 2]
    const g = new Game({ level, solo: false, save: JSON.parse(JSON.stringify(saveOld(prev.snapshot()))) })
    assert.equal(g.state.waiting, true, '核验中存档 ' + level + '/' + s.stage)
    assert.equal(g.state.field.used.length, g.map.zones[s.stage].task.labels.length)
    pending++
  }
  console.log(prev.map.l.title, checked, pending)
}
console.log('已迁移', checked, '个站点和', pending, '个等待队员核验的分区')
