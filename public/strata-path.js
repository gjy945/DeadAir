// 多层地图才使用这个导航图。同一个 XZ 栅格允许多个独立顶点，连边要以实体半径走完一遍。
import { separation } from './strata.js'
const pitch = 1.3
const directions = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
]
function push(heap, entry) {
  let i = heap.length
  while (i > 0) {
    const parent = (i - 1) >> 1
    if (heap[parent].cost <= entry.cost) break
    heap[i] = heap[parent]
    i = parent
  }
  heap[i] = entry
}
function pop(heap) {
  const first = heap[0],
    last = heap.pop()
  if (heap.length) {
    let i = 0
    while (2 * i + 1 < heap.length) {
      let child = 2 * i + 1
      if (child + 1 < heap.length && heap[child + 1].cost < heap[child].cost) child++
      if (heap[child].cost >= last.cost) break
      heap[i] = heap[child]
      i = child
    }
    heap[i] = last
  }
  return first
}
export function layeredPath(map, from, to, r, passage, fit) {
  const space = map.space
  const direct = (a, b) => passage(map, a, b, r)
  if (map.l?.outdoor && !fit(map, to.x, to.z, r, to.baseY || 0)) return null
  if (direct(from, to)) return [{ x: to.x, z: to.z, baseY: to.baseY || 0 }]
  // 缓存候选顶点和边，门状态变化后必须重新检查通道。
  const revision = map.getStage() + '/' + (map.features.doorRevision ?? 0) + '/' + r
  if (space.nav?.revision !== revision) space.nav = { revision, columns: new Map(), edges: new Map() }
  const { columns, edges } = space.nav
  function column(i, j) {
    const key = i + ',' + j
    if (!columns.has(key)) {
      const x = i * pitch,
        z = j * pitch
      columns.set(
        key,
        space
          .layers(x, z)
          .filter((y) => fit(map, x, z, r, y))
          .map((baseY) => ({ x, z, baseY, i, j })),
      )
    }
    return columns.get(key)
  }
  function linked(a) {
    if (edges.has(a)) return edges.get(a)
    const out = []
    for (const [u, v] of directions)
      for (const b of column(a.i + u, a.j + v))
        if (Math.abs(a.baseY - b.baseY) < 1.1 && direct(a, b)) out.push(b)
    edges.set(a, out)
    return out
  }
  const heap = [],
    costs = new Map(),
    prev = new Map()
  function visit(a, b, cost) {
    const h = cost + separation(a, b)
    if (h >= (costs.get(b) ?? Infinity)) return
    costs.set(b, h)
    prev.set(b, a)
    push(heap, { b, cost: h + separation(b, to), h })
  }
  for (let u = -1; u <= 1; u++)
    for (let v = -1; v <= 1; v++) {
      for (const b of column(Math.round(from.x / pitch) + u, Math.round(from.z / pitch) + v))
        if (direct(from, b)) visit(from, b, 0)
    }
  while (heap.length) {
    const { b, h } = pop(heap)
    if (costs.get(b) !== h) continue
    if (b === to) {
      const route = []
      for (let q = to; q !== from; q = prev.get(q)) route.push({ x: q.x, z: q.z, baseY: q.baseY || 0 })
      return route.reverse()
    }
    if (separation(b, to) < pitch * 1.8 && direct(b, to)) visit(b, to, h)
    // 郊区街口的单栋建筑宽 13 米。目标若不可达，不向整片苗圃扩散。
    if (map.l?.outdoor && h + separation(b, to) > separation(from, to) + 36) continue
    for (const n of linked(b)) visit(b, n, h)
  }
  return null
}
