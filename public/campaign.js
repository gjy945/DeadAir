// 线路按论坛的层级编号编排。存档和网络沿用稳定的 episode，章节序号只用于显示。
export const itinerary = Object.freeze([
  0, 1, 35, 3, 69, 9, 10, 94, 74, 5, 54, 109, 11, 34, 2, 4, 36, 46, 93, 63, 188, 48, 97, 7, 8, 23, 27, 37, 115,
  6,
])

export function buildRoute(episodes) {
  const index = new Map(episodes.map((episode, id) => [episode.layer.number, id]))
  if (index.size !== episodes.length) throw Error('层级编号重复')
  const order = itinerary.filter((n) => index.has(n)).map((n) => index.get(n))
  if (order.length !== episodes.length) throw Error('有层级尚未编入线路')
  const rank = new Map(order.map((id, n) => [id, n]))
  return {
    order: Object.freeze(order),
    position: (id) => rank.get(id),
    next: (id) => order[rank.get(id) + 1],
    includes: (id) => rank.has(id),
    // 2.21 的 unlock 只代表曾解锁的十个固定槽位，不能按新线路的章节号解释。
    available(log) {
      const found = new Set(Array.isArray(log.visited) ? log.visited.filter((id) => rank.has(id)) : [])
      const end = Number.isInteger(log.unlock) && log.unlock >= 0 && log.unlock < 10 ? log.unlock : 0
      for (let i = 0; i <= end; i++) found.add(i)
      if (log.playing && rank.has(log.level)) found.add(log.level)
      if (log.finished) for (const id of order) found.add(id)
      return found
    },
  }
}
