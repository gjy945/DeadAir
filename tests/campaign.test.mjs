import test from 'node:test'
import assert from 'node:assert/strict'
import { campaign, episodes } from '../public/levels.js'
import { buildRoute, itinerary } from '../public/campaign.js'
import { record } from '../public/districts.js'
import { Game } from '../src/game.mjs'
import { useShift } from '../src/nightshift.mjs'

test('线路按层级编排，已解锁的旧档和录音按原序号保留', () => {
  assert.equal(new Set(itinerary).size, 30)
  assert.equal(itinerary.length, 30)
  assert.deepEqual(
    campaign.order.map((i) => episodes[i].layer.number),
    itinerary.filter((n) => episodes.some((e) => e.layer.number === n)),
  )
  assert.throws(() => buildRoute([episodes[0], episodes[0]]))
  assert.deepEqual([...campaign.available({ unlock: 2 })], [0, 1, 2])
  assert.deepEqual(campaign.available({ unlock: 0, visited: [0, 10, 3, '2', -1, 444] }), new Set([0, 10, 3]))
  assert.equal(campaign.available({ finished: true }).size, episodes.length)
})
test('两人连续撤离，最后一个人离场才切换，背包跟随，卷末完结', () => {
  const g = new Game({ continuous: true, crossroads: true }),
    p = g.add('甲'),
    q = g.add('乙')
  g.phase = 'play'
  p.bag[0] = 'lamp'
  for (const id of campaign.order) {
    assert.equal(g.map.episode, id)
    assert.equal(g.phase, 'play')
    assert.equal(p.bag[0], 'lamp')
    assert.ok(!p.out && !q.out)
    g.evacuate(q)
    assert.equal(g.map.episode, id)
    g.evacuate(p)
  }
  assert.equal(g.phase, 'end')
})
test('旧档接原十卷，独立录像不覆盖连续线路', () => {
  for (const level of [0, 9, 10, 11]) {
    const g = new Game({ level }),
      p = g.add('旧档')
    g.phase = 'play'
    assert.equal(record(g.snapshot()).continuous, undefined)
    g.evacuate(p)
    if (level === 0) assert.equal(g.map.episode, 1)
    else assert.equal(g.phase, 'end')
  }
})
function shift(level) {
  const g = new Game({ level, continuous: true, crossroads: true })
  const p = g.add('夜班')
  g.reseed(0)
  p.bag[0] = 'lamp'
  const interact = (n) =>
    useShift(
      g,
      p,
      g.map.items.find((o) => o.n === n),
    )
  const save = () => JSON.parse(JSON.stringify(record(g.snapshot())))
  const resume = (data = save()) => new Game({ level, continuous: true, crossroads: true, save: data })
  return { g, interact, save, resume }
}
test('夜班库读回断电剩余时间、电芯和装备，拒绝先接电后取货及重复点位', () => {
  const { g, interact, save, resume } = shift(10)
  for (const n of [2, 4, 3]) interact(n)
  g.time = 9
  g.state.blackout = 4
  const fresh = resume()
  assert.deepEqual(fresh.state.done, [2, 4, 3])
  assert.equal(fresh.state.cells, 1)
  assert.equal(fresh.state.blackout, 4)
  assert.equal(fresh.state.nextCut, 34)
  assert.equal(fresh.add('重进').bag[0], 'lamp')
  for (const done of [[4, 3], [2, 2], [1, 2, 3], ['2'], [6]])
    assert.deepEqual(resume({ ...save(), done }).state.done, [])
})
test('办公室从种子复原窗口，伪造的窗口或提前交单不算数', () => {
  const { interact, save, resume } = shift(11)
  interact(1)
  assert.deepEqual(resume().state.done, [1])
  interact(2)
  interact(5)
  assert.equal(resume().state.open, false)
  assert.equal(resume().state.film.site, 0)
  const old = save()
  delete old.shift.film
  old.shift.open = true
  assert.ok(resume(old).state.open)
  const checkpoint = save()
  checkpoint.shift.film = { site: 4, shade: true }
  const restored = resume(checkpoint)
  assert.equal(restored.state.film.site, 4)
  assert.equal(restored.map.items[restored.state.anchor].task, 'wash')
  assert.equal(restored.state.film.holder, 0)
  assert.equal(restored.state.film.shade, true)
  checkpoint.shift.film.site = 999
  assert.equal(resume(checkpoint).state.film.site, 0)
  for (const done of [[1, 3], [1, 5], [5]]) assert.deepEqual(resume({ ...save(), done }).state.done, [])
})
