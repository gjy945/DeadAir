import { clear, walkable, len } from '../public/levels.js'

// Ground positions are shared by all clients. Never throw a pickup across a closed door.
function scatter(map, origin, n, radius, occupied) {
  for (let k = 0; k < 32; k++) {
    const angle = origin.yaw + (n + k) * 2.399963
    const r = radius * (1 - Math.floor(k / 8) * 0.22)
    const a = { x: origin.x + Math.sin(angle) * r, z: origin.z + Math.cos(angle) * r }
    if (map.space) {
      a.baseY = map.space.floor(a.x, a.z, (origin.baseY || 0) + 0.25)
      if (Math.abs(a.baseY - (origin.baseY || 0)) > 0.45) continue
    }
    if (
      walkable(map, a.x, a.z, 0.16, !!map.l.sewer, a.baseY) &&
      clear(map, origin, a) &&
      occupied.every((o) => len(a, o) > 0.23)
    )
      return a
  }
  return { x: origin.x, z: origin.z, baseY: origin.baseY }
}

export function casualty(g, p) {
  const { drops, remains } = g.state
  p.out = p.spectator = true
  p.chased = p.launch = false
  delete p.inspection
  delete p.gesture
  delete p.pending
  p.knock = null
  const parts = [{ x: p.x, z: p.z, baseY: p.baseY }]
  for (let i = 1; i < 6; i++) parts.push(scatter(g.map, p, i, i === 1 ? 0.54 : 0.79, parts))
  remains.push({ id: p.id, name: p.name, x: p.x, z: p.z, baseY: p.baseY, yaw: p.yaw, at: g.time, parts })
  for (const [slot, kind] of p.bag.entries()) {
    if (!kind) continue
    const at = scatter(g.map, p, slot, 1.09 + (slot % 3) * 0.21, drops)
    drops.push({ ...at, kind, owner: p.id, slot, id: 'lost-' + g.deaths + '-' + slot })
    p.bag[slot] = null
  }
}

// A recovered item travels with its new holder. Only unclaimed items return on a wipe.
export function reclaim(g) {
  for (const item of g.state.drops) {
    const owner = g.players.find((q) => q.id === item.owner)
    if (owner) owner.bag[item.slot] = item.kind
  }
  g.state.drops = []
  g.state.remains = []
}
