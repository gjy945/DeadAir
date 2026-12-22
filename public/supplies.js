import { annexes,officeCentre } from './office.js'
import { clear, sight, walkable, len } from './levels.js'

export const products = {
  lamp: ['手电筒', '右键开关。切换到别的物品会熄灭，趋光实体会发现你。'],
  water: ['杏仁水', '右键饮用，恢复全部体力并减轻高热、缺氧。'],
  bar: ['能量棒', '右键食用，接下来 25 秒奔跑不消耗体力。'],
  clicker: ['发条鸟', '右键向前投出。在落点发出响声，短暂引开听觉型追兵。'],
  flare: ['诱光棒', '右键投出，吸引笑魇和死亡飞蛾，已经发狂的笑魇除外。'],
}
export const validSlot = (n) => Number.isInteger(n) && n >= 0 && n < 12
export function supplies(map) {
  if (map.supplyList) return map.supplyList
  const list = []
  function add(a, kind, dx, dz, zone = -1) {
    let x = a.x + dx,
      z = a.z + dz
    if (!walkable(map, x, z, 0.1) || !clear(map, a, { x, z })) {
      x = a.x + dx * 0.42
      z = a.z + dz * 0.42
    }
    list.push({ kind, x, z, id: list.length, zone })
  }
  if (map.shaft) {
    for (const [kind, x, z, baseY = map.spawn.baseY] of [
      ['lamp', 25.25, 37.4],
      ['water', 24.75, 38.84],
      ['bar', 25.34, 38.14],
      ['clicker', 27.22, 36.4],
      ['flare', 24.66, 35.1],
      ...map.shaft.wings.map((w) => ['lamp', 22.4, 37.52, w.y]),
    ]) {
      list.push({ kind, x, z, baseY, id: list.length, zone: -1 })
    }
    return (map.supplyList = list)
  }
  add(map.spawn, 'lamp', -0.14, -1.36)
  if (map.episode === 12) {
    const o = map.items.find((o) => o.n === 6)
    add({ x: o.x - 4.8, z: o.z + 3.78 }, 'lamp', 0, 0)
  }
  add(map.spawn, 'water', 1.52, -0.59)
  add(map.spawn, 'bar', -1.84, 0.08)
  add(map.spawn, 'clicker', 0.92, 0.66)
  add(map.spawn, 'flare', -0.41, 1.28)
  if(map.episode===11)for(const room of annexes){
    const [i,j]=officeCentre(room.col,room.row)
    add({x:(i+.5)*2.6,z:(j+.5)*2.6},{tea:'water',repair:'lamp',shade:'clicker',lockers:'bar',cases:'flare',call:'water'}[room.task],.3,.44)
  }
  for (const z of map.zones) {
    add(z.gate.entry, ['water', 'bar', 'flare', 'clicker'][z.no % 4], 0.55, 0.45, z.no)
    const a = z.sites[0]
    const base = { x: (a.i + 0.5) * 2.6, z: (a.j + 0.5) * 2.6 }
    const angle = Math.atan2(a.z - base.z, a.x - base.x) + 0.31
    add(base, 'lamp', Math.cos(angle) * 0.84, Math.sin(angle) * 0.84, z.no)
  }
  // 原有拾取编号不变，三个可选旁室各散放一件消耗品。
  for (const r of map.rooms || []) {
    if (r.index < 3 || !(r.index % 2)) continue
    const [i, j] = r.pos(0, r.depth)
    const kind = ['clicker', 'bar', 'water', 'flare'][(r.sector + map.idx) % 4]
    add(
      { x: (i + 0.5) * 2.6, z: (j + 0.5) * 2.6 },
      kind,
      0.86 * r.dx + 0.47 * r.dz,
      0.86 * r.dz - 0.47 * r.dx,
      r.sector,
    )
  }
  return (map.supplyList = list)
}
export function available(p, o, stage) {
  return o.zone <= stage && !((p.taken || 0) & (1 << o.id)) && !(o.kind === 'lamp' && p.bag?.includes('lamp'))
}
export function focusItem(map, p, s) {
  if (!p.bag || p.hidden != null || p.down || p.out) return
  // 同一方向有远近两件物品时，抬头取远处，低头取脚边。
  const score = (o) =>
    sight(p, o) + 0.88 * Math.cos((p.pitch || 0) + Math.atan2(p.low ? 0.48 : 0.89, len(p, o)))
  return supplies(map)
    .concat(s.drops || [])
    .filter(
      (a) =>
        (a.owner != null || available(p, a, s.stage)) &&
        (!map.space || Math.abs((p.baseY || 0) - (a.baseY || 0)) < 1.1) &&
        len(a, p) < (a.id === 0 ? 2.65 : 2.15) &&
        sight(p, a) > 0.63 &&
        clear(map, p, a) &&
        (a.owner != null ||
          a.zone < 0 ||
          p.pitch < -0.32 ||
          (a.kind === 'lamp' && map.idx === 4 && s.stage === 0 && !p.bag.includes('lamp'))),
    )
    .sort((a, b) => score(b) - score(a))[0]
}
