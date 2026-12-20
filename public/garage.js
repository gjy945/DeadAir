// 六层停车楼的回转道在平面图上展开。车位只落在最后一段，保留疏散通道。
const decks = ['B2', '1F', 'RF']
export function garageDeck(map, i, j) {
  return decks[map.district(i, j)?.no] || 'B2'
}
export function parking(map, cell) {
  const z = map.zones.at(-1),
    { w, blocked, at } = map
  const spots = [],
    occupied = new Int16Array(w * map.h)
  const inside = (i, j) => i > z.x && i < z.x + z.span && j > z.y && j < z.y + z.span
  const canPark = (i, j) =>
    inside(i, j) &&
    !map.roomAt(i, j) &&
    !map.rooms.some((r) => r.i - r.dx === i && r.j - r.dz === j) &&
    at(i, j) === '.' &&
    Math.abs(i - z.gate.i) + Math.abs(j - z.gate.j) > 4 &&
    map.items.every((o) => Math.abs(i - o.i) + Math.abs(j - o.j) > 1)
  const candidates = []
  for (let j = z.y + 1; j < z.y + z.span; j++)
    for (let i = z.x + 1; i < z.x + z.span - 1; i++) {
      if ((j - z.y) % 6 === 3 || ((i - z.x) % 6 !== 1 && (i - z.x) % 6 !== 4)) continue
      if (!canPark(i, j) || !canPark(i + 1, j)) continue
      const d = Math.abs(i - map.exit.i) + Math.abs(j - map.exit.j)
      candidates.push({ i, j, d, x: (i + 1) * cell, z: (j + 0.5) * cell })
    }
  // 暂放两格车身并用洪水填充验证最后一区。任一空格失联便取消这个车位。
  const valid = new Uint8Array(w * map.h)
  for (const p of z.paths) valid[p.j * w + p.i] = 1
  const first = map.exit.j * w + map.exit.i
  let free = z.paths.length
  const stamps = new Uint32Array(w * map.h)
  const queue = new Int32Array(free)
  const offsets = [1, -1, w, -w]
  let stamp = 0
  function count() {
    let n = 1
    queue[0] = first
    stamps[first] = ++stamp
    for (let k = 0; k < n; k++)
      for (const d of offsets) {
        const u = queue[k] + d
        if (!valid[u] || stamps[u] === stamp) continue
        stamps[u] = stamp
        queue[n++] = u
      }
    return n
  }
  for (const bay of candidates.sort((a, b) => a.d - b.d)) {
    const k = bay.j * w + bay.i
    if (!valid[k] || !valid[k + 1]) continue
    if (![k - w, k + 1 - w, k + w, k + 1 + w].some((i) => valid[i])) continue
    if (spots.some((q) => Math.abs(q.j - bay.j) === 1 && Math.abs(q.i - bay.i) < 2)) continue
    valid[k] = valid[k + 1] = 0
    if (count() !== free - 2) {
      valid[k] = valid[k + 1] = 1
      continue
    }
    bay.cells = [k, k + 1]
    bay.id = spots.length
    bay.sign = (bay.i + bay.j) % 3 === 0 ? -1 : 1
    spots.push(bay)
    free -= 2
    if (spots.length >= 94) break
  }
  let signature = null
  function setFleet(state) {
    const key = state ? state.except.join(',') : 'off'
    if (signature === key) return
    signature = key
    for (const q of spots) {
      q.on = !!state && !state.except.includes(q.id)
      for (const k of q.cells) {
        blocked[k] = +q.on
        occupied[k] = q.on ? q.id + 1 : 0
      }
    }
  }
  function safeSpawn(bodies, t) {
    return {
      at: t,
      except: spots
        .filter((q) => bodies.some((b) => Math.abs(b.x - q.x) < 2.98 && Math.abs(b.z - q.z) < 1.69))
        .map((q) => q.id),
    }
  }
  function laneClear(lane) {
    const ex = lane.x + lane.dx * lane.length,
      ez = lane.z + lane.dz * lane.length
    const x0 = Math.min(lane.x, ex),
      x1 = Math.max(lane.x, ex),
      z0 = Math.min(lane.z, ez),
      z1 = Math.max(lane.z, ez)
    return !spots.some(
      (q) => q.on && q.x >= x0 - 3.37 && q.x <= x1 + 3.37 && q.z >= z0 - 2.07 && q.z <= z1 + 2.07,
    )
  }
  return { spots, occupied, setFleet, safeSpawn, laneClear }
}
