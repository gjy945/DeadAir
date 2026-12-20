// 只统计全速模拟中的真实倒地事件，房间状态与输入和正式流程一致。
import { Game } from '../src/game.mjs'
import { simulateTeam } from './cohort.mjs'
const say = Game.prototype.say
const lastDown = new Map()
let quick = 0
Game.prototype.say = function (text, sfx, to, extra) {
  const id = extra?.caught ?? extra?.fall
  if (id != null) {
    const key = this.idx + '/' + id
    if (this.elapsed - lastDown.get(key) < 15) quick++
    lastDown.set(key, this.elapsed)
  }
  return say.call(this, text, sfx, to, extra)
}
try {
  const result = simulateTeam({ n: 4, seed: Number(process.argv[2] || 1717) })
  console.log('四人通关', result.seconds, '秒，倒地', result.caught, '次，15 秒内重复倒地', quick, '次')
  console.table(result.levels.map(({ level, hunt, caught, seconds }) => ({ level, hunt, caught, seconds })))
} finally {
  Game.prototype.say = say
}
