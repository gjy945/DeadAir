// 检验解法只使用盘面可读数据，不访问地图生成路径。
import { neighbor, project, pressure, rotatePipe, hull } from '../public/engineering.js'
const keys = ['left', 'up', 'right', 'down']
export function wire(a) {
  function dfs(trail) {
    const p = trail.at(-1)
    if (p === a.end) return []
    const need = a.porcelain.find((q) => !trail.includes(q)) ?? a.end
    const candidates = keys.map((k) => [k, neighbor(p, k, a.w, a.h)])
    const dist = (q) =>
      Math.abs((need % a.w) - (q % a.w)) + Math.abs(Math.floor(need / a.w) - Math.floor(q / a.w))
    candidates.sort((a, b) => dist(a[1]) - dist(b[1]))
    for (const [key, q] of candidates) {
      if (
        q < 0 ||
        a.stops.includes(q) ||
        trail.includes(q) ||
        (q !== need && (a.porcelain.includes(q) || q === a.end))
      )
        continue
      const path = dfs([...trail, q])
      if (path) return [key, ...path]
    }
  }
  const path = dfs(a.lead)
  return path ? path[0] : 'reset'
}
export function parking(a) {
  const todo = [[a.cars.map((v) => v.p), null]],
    seen = new Set()
  for (const [positions, first] of todo) {
    const id = positions.join()
    if (seen.has(id)) continue
    seen.add(id)
    if (positions[0] === 16) return a.select === first[0] ? first[1] : String(first[0] + 1)
    const fill = Array(36).fill(-1)
    a.cars.forEach((v, i) => {
      for (const q of hull(v, positions[i])) fill[q] = i
    })
    for (const [i, v] of a.cars.entries())
      for (const sign of [1, -1]) {
        const d = sign * (v.vertical ? 6 : 1),
          p = positions[i] + d,
          edge = sign > 0 ? p + (v.size - 1) * d : p
        if (fill[edge] !== -1 || (!v.vertical && Math.floor(positions[i] / 6) !== Math.floor(edge / 6)))
          continue
        const updated = positions.slice()
        updated[i] = p
        todo.push([
          updated,
          first || [i, v.vertical ? (sign > 0 ? 'down' : 'up') : sign > 0 ? 'right' : 'left'],
        ])
      }
  }
  throw Error('堵车 ' + JSON.stringify(a))
}
export function file(a) {
  const j = a.order.findIndex((v, i) => v !== i || a.turned[i])
  if (j < 0) return 'fire'
  if (a.selected < 0) return String(j + 1)
  if (a.selected !== j) return String(a.selected + 1)
  if (a.turned[j]) return 'q'
  return String(a.order.indexOf(j) + 1)
}
export function valves(a) {
  if (pressure(a).ok) return 'fire'
  // 从入口沿气流试配弯头和直管，只考虑相连的方向。
  function go(at, side, trail) {
    if (trail.includes(at)) return
    let mask = a.pipes[at]
    for (let k = 0; k < 4; k++, mask = rotatePipe(mask)) {
      if (!(mask & (1 << side))) continue
      const out = Math.log2(mask ^ (1 << side))
      const next = neighbor(at, keys[out], 3, 3)
      const more =
        at === a.exit && out === 2 ? [] : next === -1 ? null : go(next, (out + 2) % 4, [...trail, at])
      if (more) return [...Array(k).fill(String(at + 1)), ...more]
    }
  }
  return go(a.source, 0, [])[0]
}
export function silhouette(a) {
  if (project(a.slides).join() === a.target.join()) return 'fire'
  const possible = a.slides.map((s) => {
    const list = []
    for (const reverse of [false, true])
      for (let at = 0; at <= 13 - s.shape.length; at++) {
        const v = { ...s, at, reverse }
        if (project([v]).every((h, i) => h <= a.target[i])) list.push(v)
      }
    return list
  })
  for (const u of possible[0])
    for (const v of possible[1])
      for (const w of possible[2]) {
        if (project([u, v, w]).join() !== a.target.join()) continue
        for (const [j, s] of [u, v, w].entries()) {
          const q = a.slides[j]
          if (q.at === s.at && s.reverse === q.reverse) continue
          if (a.select !== j) return String(j + 1)
          if (q.reverse !== s.reverse) return 'q'
          return q.at < s.at ? 'right' : 'left'
        }
      }
  throw Error('投影无解')
}
export function navigate(a, t) {
  const queue = [[a.cell, []]],
    seen = new Set([a.cell])
  for (const [p, path] of queue) {
    if (p === a.exit) return t - a.scan > 2.7 ? 'fire' : path[0]
    for (const key of keys) {
      const q = neighbor(p, key, a.w, a.h)
      if (q >= 0 && !a.walls.includes(q) && !a.traps.includes(q) && !seen.has(q)) {
        seen.add(q)
        queue.push([q, [...path, key]])
      }
    }
  }
  throw Error('盲区无解')
}
