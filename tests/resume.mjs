// 频繁退出后从浏览器记录重建房间。设备与时钟只经正式存档接口传递，人物重新走路。
// 数值计时由 cohort.mjs 负责。此处反复中断并改变人数，不将耗时算作正常通关成绩。
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { record, rng } from '../public/districts.js'
import { Expedition } from './expedition.mjs'
import { layers } from '../public/layers.js'
import { walkable } from '../public/levels.js'

const choice = process.argv[2] || 'rotate'
const seed = Number(process.argv[3] || 4081)
assert.ok(['rotate', '1', '2', '3', '4'].includes(choice))
const nextSize = (i) => (choice === 'rotate' ? [1, 3, 2, 4][i % 4] : Number(choice))
const result = { choice, seed, byLevel: [], count: 0, timed: 0, bytes: 0, changes: 0 }
const previousRandom = Math.random
try {
  Math.random = rng(seed)
  let game, team
  function start(previous) {
    const size = nextSize(result.count)
    const save = previous && JSON.parse(JSON.stringify(record(previous.snapshot())))
    const settings = { level: save?.level || 0, tapes: previous?.tapes ?? 0, solo: size === 1, save }
    game = new Game(settings)
    for (let i = 0; i < size; i++) {
      const player = game.add('值班员' + i)
      assert.ok(walkable(game.map, player.x, player.z), '检查点出生位置不可走')
    }
    if (previous) {
      const encoded = JSON.stringify({ type: 'create', ...settings, name: '断点复测' })
      result.bytes = Math.max(result.bytes, Buffer.byteLength(encoded))
      assert.ok(result.bytes < 4096)
      assert.deepEqual(JSON.parse(JSON.stringify(record(game.snapshot()))), save, '房间重建时存档发生变化')
      assert.equal(previous.answer, game.answer)
      if (save.remaining > 0) result.timed++
      if (size !== previous.players.length) result.changes++
    }
    team = new Expedition({ fast: true, tapes: true })
    game.input(game.players[0], { type: 'start' })
  }
  start()
  for (let i = 0; i < layers.length; i++) {
    assert.equal(game.idx, i)
    const before = game.elapsed,
      recent = new Set()
    let restart = true
    while (game.idx === i && game.phase === 'play') {
      const s = game.state
      if (game.elapsed - before > 7800) throw new Error('无法离开 ' + layers[i].label + ' ' + JSON.stringify(s))
      // 进线厅完成首次操作、八个工作区各接通第一站、打开出口后各重开一次。
      const used = s.stage < 0 ? s.done.length : s.field.used.length
      if (!recent.has(s.stage) && (used || s.open)) {
        recent.add(s.stage)
        result.count++
        start(game)
        restart = true
      }
      if (restart) {
        for (const p of game.players) game.input(p, { type: 'ready', level: i })
        restart = false
      }
      for (const [id, m] of team.decide(game.snapshot()))
        game.input(
          game.players.find((p) => p.id === id),
          m,
        )
      if (game.idx !== i || game.phase === 'end') break
      game.tick(1 / 30)
      game.tick(1 / 30)
    }
    const report = { name: layers[i].label, restored: recent.size, tapes: game.tapes }
    result.byLevel.push(report)
    assert.ok(game.tapes & (1 << i), '录音记录丢失')
    for (let sector = 0; sector <= 8; sector++) assert.ok(recent.has(sector), '未覆盖 ' + i + ' / ' + sector)
    console.log(report.name, '已恢复', report.restored, '次')
  }
  assert.equal(game.phase, 'end')
  assert.equal(game.tapes, 1023)
  assert.equal(result.timed, 1, '仅 Level 2 进线厅保存电瓶倒计时')
  console.log('complete ' + JSON.stringify(result))
} finally {
  Math.random = previousRandom
}
