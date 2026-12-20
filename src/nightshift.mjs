import { sideHint } from '../public/nightshift.js'
import { rememberTarget } from './search.mjs'

const pairs = [
  [1, 2],
  [1, 3],
  [1, 4],
  [2, 3],
  [2, 4],
  [3, 4],
]
export function initShift(g) {
  const s = g.state
  if (g.map.episode === 10) Object.assign(s, { cells: 0, empty: 1 + (s.nonce % 3), nextCut: 43 })
  if (g.map.episode === 11) s.opaque = pairs[s.nonce % 6]
}
export function tickShift(g) {
  const s = g.state,
    t = g.time
  if (g.map.episode !== 10 || s.open) return
  if (t >= s.nextCut) {
    s.blackout = 12
    s.nextCut = t + 46
    s.empty = (s.empty % 3) + 1
    g.say('断电！未取的货箱会换位。', 'slam')
  } else if (t >= s.nextCut - 5 && s.warned !== s.nextCut) {
    s.warned = s.nextCut
    s.warning = 2
    g.say('五秒后切断市电。', 'creak')
  }
}

function disturb(g, p) {
  for (const a of [g, ...g.echoes]) {
    if (a.enemy.active && a.enemy.mode !== 'hunt') {
      rememberTarget(a, p, true)
      a.repath = 0
    }
  }
}
export function useShift(g, p, o) {
  const { map, state: s } = g,
    n = o.n
  const hint = () => g.say(sideHint(map, s), 'click', p.id)
  if (o.kind === 'exit') {
    if (s.open) return false
    if (map.episode === 10 && s.done.includes(4) && s.done.includes(5) && s.blackout > 0) {
      s.open = true
      g.say('北门已拉开，按 F 离开。', 'unlock')
    } else hint()
    return true
  }
  if (s.open || s.done.includes(n)) {
    hint()
    return true
  }
  if (map.episode === 10) {
    if (n <= 3) {
      if (s.blackout > 0 || s.empty === n || s.done.filter((i) => i <= 3).length === 2) {
        hint()
        return true
      }
      s.cells++
    } else {
      if (!s.cells) {
        hint()
        return true
      }
      s.cells--
    }
    s.done.push(n)
    if (s.done.includes(4) && s.done.includes(5) && !s.blackout) s.nextCut = Math.min(s.nextCut, g.time + 17)
    disturb(g, p)
    g.say(p.name + (n <= 3 ? ' 拆出了电芯。' : ' 接通了应急灯。') + sideHint(map, s), 'ok')
  } else if (n === 5) {
    if (s.done.length !== 2) {
      hint()
      return true
    }
    s.open = true
    s.done.push(n)
    g.say('遮光帘正在落下。北门解锁，快走！', 'unlock')
    disturb(g, p)
  } else if (s.opaque.includes(n)) {
    s.done.push(n)
    g.say(p.name + ' 取下了验收单。' + sideHint(map, s), 'tape')
  } else {
    s.warning = 3
    disturb(g, p)
    g.say('玻璃外传来了敲击声。它听到你了！', 'glass')
  }
  return true
}
