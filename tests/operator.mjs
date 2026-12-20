// 只读取玩家可见的盘面，每次返回一个手动操作。数值不写回服务器。
import { wire, parking, file, valves, silhouette, navigate } from './solutions.mjs'
import { pulses } from '../public/clinic.js'
export function route(start, actions, go, done, signature = JSON.stringify) {
  const todo = [[start, []]],
    seen = new Set([signature(start)])
  for (const [item, path] of todo) {
    if (done(item)) return path
    for (const key of actions) {
      const next = go(item, key)
      if (!next) continue
      const id = signature(next)
      if (seen.has(id)) continue
      seen.add(id)
      todo.push([next, [...path, key]])
    }
    if (todo.length > 36000) throw Error('搜索范围异常')
  }
  throw Error('该状态无解 ' + JSON.stringify(start))
}
export function choose(task, a, t) {
  if (!a) return
  switch (task.family) {
    case 'grid':
      return wire(a)
    case 'lot':
      return parking(a)
    case 'archive':
      return file(a)
    case 'steam':
      return valves(a)
    case 'stage':
      return silhouette(a)
    case 'sonar':
      return navigate(a, t)
    case 'film':
      return a.flip
        ? '1'
        : a.angle
          ? a.angle > 0
            ? 'q'
            : 'e'
          : a.y
            ? a.y > 0
              ? 'up'
              : 'down'
            : a.x
              ? a.x > 0 !== a.reverse
                ? 'left'
                : 'right'
              : 'fire'
    case 'lock': {
      const plan = route(
        a.water,
        [0, 1, 2, 3, 4, 5, 6, 7, 8],
        (v, k) => {
          const i = Math.floor(k / 3),
            j = k % 3,
            b = v.slice()
          if (i === j || (a.oneWay && (i + 1) % 3 !== j)) return
          const n = Math.min(b[i], a.cap[j] - b[j], a.step || 99)
          b[i] -= n
          b[j] += n
          return b
        },
        (v) => v.join() === a.target.join(),
      )
      const i = Math.floor(plan[0] / 3),
        j = plan[0] % 3
      return String(1 + (a.from < 0 ? i : a.from !== i ? a.from : j))
    }
    case 'ecg':
      if (a.bpm !== a.hz) return a.hz > a.bpm ? 'left' : 'right'
      if (pulses(a, t).some((q) => q.beat && q.i !== a.last && Math.abs(q.at - t) < 0.155)) return 'fire'
      return
    case 'registry': {
      const i = a.slips.findIndex((v) => {
        const w = a.book.find((y) => v.room === y.room)
        if (task.no === 7)
          return v.day === a.date && v.name === w.name && v.teeth === w.teeth && w.day === v.day
        if (task.no === 3) return v.day < a.date
        return v.name !== w.name || v.teeth !== w.teeth
      })
      if (i < 0) throw Error('找不到宾客')
      return i === a.stamp ? 'fire' : String(i + 1)
    }
    default:
      throw Error(task.family)
  }
}
export const toKey = (k) => ({ up: 'w', down: 's', left: 'a', right: 'd', fire: 'Space', reset: 'r' })[k] || k
