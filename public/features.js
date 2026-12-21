// 稳定的实体摆放。浏览器、地形线程和房主都用相同的整数坐标重建，不传递整张地图。
import { rng } from './districts.js'
export function features(map, cell) {
  const { idx, w, h, at, paths, zones } = map
  const r = rng(99371 + idx * 3137),
    half = cell / 2
  const list = [],
    lanes = [],
    doors = [],
    byCell = new Int16Array(w * h).fill(-1)
  const nearby = Array.from({ length: w * h })
  const mark = (p, kind, dx = 0, dz = 0, extra = {}) => {
    const obj = {
      id: list.length,
      i: p.i,
      j: p.j,
      x: p.x,
      z: p.z,
      kind,
      dx,
      dz,
      turn: Math.atan2(dx, dz),
      ...extra,
    }
    list.push(obj)
    byCell[p.j * w + p.i] = obj.id
    for (let i = p.i - 1; i <= p.i + 1; i++)
      for (let j = p.j - 1; j <= p.j + 1; j++) {
        ;(nearby[j * w + i] ??= []).push(obj)
      }
    return obj
  }
  const sides = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]
  const flat = (p) =>
    at(p.i, p.j) === '.' &&
    !map.roomAt(p.i, p.j) &&
    map.gates.every((g) => Math.abs(g.i - p.i) + Math.abs(g.j - p.j) > 2)
  const key = (x, z) => Math.floor(x / cell) + Math.floor(z / cell) * w
  const cellAt = (x, z) => list[byCell[key(x, z)]]
  const touched = (x, z) => nearby[key(x, z)] || empty
  const clearSpace = (p, radius = 3) => !list.some((a) => Math.abs(a.i - p.i) + Math.abs(a.j - p.j) < radius)
  const empty = []
  // 一间内的“折返墙”成对出现。同一面墙再切一次可以回到原处。
  for (const z of zones) {
    const dots = z.paths.filter(flat)
    const byDistance = (x, y) => (a, b) => (a.i - x) ** 2 + (a.j - y) ** 2 - ((b.i - x) ** 2 + (b.j - y) ** 2)
    const slots = dots.filter((p) => sides.some(([dx, dz]) => at(p.i + dx, p.j + dz) === '#'))
    if (idx === 0 || idx === 7) {
      const count = idx === 0 ? 4 : 3
      const parts = []
      for (let k = 0; k < count; k++) {
        const point = slots
          .sort(
            byDistance(z.x + z.span * [0.32, 0.7, 0.65, 0.25][k], z.y + z.span * [0.29, 0.78, 0.27, 0.75][k]),
          )
          .find((p) => clearSpace(p, 6))
        if (!point) continue
        const [dx, dz] = sides.find(([dx, dz]) => at(point.i + dx, point.j + dz) === '#')
        parts.push(
          mark(point, idx === 0 ? 'fold' : 'gramophone', -dx, -dz, {
            sector: z.no,
            x: point.x + dx * (half - 0.1),
            z: point.z + dz * (half - 0.1),
          }),
        )
      }
      if (idx === 0) parts.forEach((a, k) => (a.pair = parts[k ^ 1].id))
    }
    if (idx === 1 || idx === 4) {
      const passages = dots.filter(
        ({ i, j }) =>
          (at(i - 1, j) === '#' && at(i + 1, j) === '#' && at(i, j - 1) === '.' && at(i, j + 1) === '.') ||
          (at(i, j - 1) === '#' && at(i, j + 1) === '#' && at(i - 1, j) === '.' && at(i + 1, j) === '.'),
      )
      for (let k = 0; k < (idx === 1 ? 7 : 5); k++) {
        const target = passages
          .sort(
            byDistance(
              z.x + (((k % 3) + 0.5) * z.span) / 3,
              z.y + ((0.5 + Math.floor(k / 3)) * z.span) / (idx === 1 ? 3 : 2),
            ),
          )
          .find((p) => clearSpace(p, 6))
        if (!target) continue
        const dx = +(at(target.i - 1, target.j) !== '#')
        const feat = mark(target, idx === 1 ? 'pipes' : 'ward', dx, 1 - dx, { sector: z.no })
        if (idx === 4) {
          feat.number = doors.length
          doors.push(feat)
        }
      }
    }
    if ((idx === 5 && z.no >= 1) || idx === 6) {
      const count = idx === 5 ? 14 : 18
      for (let k = 0; k < count; k++) {
        const point = slots
          .sort(byDistance(z.x + r() * z.span, z.y + r() * z.span))
          .find((p) => clearSpace(p, 5))
        if (!point) continue
        const [dx, dz] = sides.find(([dx, dz]) => at(point.i + dx, point.j + dz) === '#')
        mark(point, idx === 5 ? 'arc' : 'steam', -dx, -dz, { sector: z.no, offset: r() * 8 })
      }
    }
    if (idx === 3) {
      // 连续车道只取本区可通行的直线，留够两端缓冲距离，设备前不刷车。
      const choices = []
      for (const p of dots)
        for (const [dx, dz] of sides.slice(0, 2)) {
          if (at(p.i - dx, p.j - dz) === '.') continue
          let count = 0
          while (
            count < 28 &&
            at(p.i + dx * count, p.j + dz * count) === '.' &&
            !map.roomAt(p.i + dx * count, p.j + dz * count) &&
            map.district(p.i + dx * count, p.j + dz * count) === z
          )
            count++
          if (count < 7) continue
          const run = (count - 2) * cell
          const flip = r() > 0.5
          const lane = {
            x: p.x + dx * (half + (flip ? run : 0)),
            z: p.z + dz * (half + (flip ? run : 0)),
            dx: flip ? -dx : dx,
            dz: flip ? -dz : dz,
            length: run,
            sector: z.no,
          }
          choices.push(lane)
        }
      const selected = []
      for (const lane of choices.sort((a, b) => b.length - a.length)) {
        if (selected.length >= 14) break
        if (
          selected.some(
            (q) =>
              Math.abs(q.dx) === Math.abs(lane.dx) &&
              Math.abs((q.x - lane.x) * lane.dz + (q.z - lane.z) * lane.dx) < cell * 2.9,
          )
        )
          continue
        lane.id = lanes.length
        selected.push(lane)
        lanes.push(lane)
      }
      z.lanes = selected
    }
  }
  if (map.episode === 0) {
    const exit = map.exit
    mark(exit, 'breach', Math.sin(exit.rot), Math.cos(exit.rot), { sector: 7, turn: exit.rot })
  }
  // 室内陈设只选工作区入口、设备路径附近的空墙。均在装置和转门选位之后落点。
  const atmosphere = {
    1: ['screen'],
    4: ['pulse', 'screen', 'pulse'],
    5: ['screen'],
    7: ['face', 'face', 'face'],
    8: ['poster', 'corn', 'poster', 'poster', 'corn'],
    9: ['tempt'],
  }[idx]
  if (atmosphere) {
    for (const z of zones) {
      const candidates = z.paths.filter(
        (p) => flat(p) && sides.some(([dx, dz]) => at(p.i + dx, p.j + dz) === '#'),
      )
      const sites = [z.gate.entry, ...z.sites]
      for (let k = 0; k < atmosphere.length; k++) {
        const kind = atmosphere[k]
        const start = sites[(k + (idx === 9 ? 1 : 0)) % sites.length]
        let best = Infinity,
          wall = null,
          normal
        for (const p of candidates) {
          const gap = Math.hypot(p.x - start.x, p.z - start.z)
          if (gap < 5.42 || gap > 25 || !clearSpace(p, 4)) continue
          if (map.items.some((o) => Math.abs(o.i - p.i) + Math.abs(o.j - p.j) < 2)) continue
          for (const [dx, dz] of sides) {
            if (at(p.i + dx, p.j + dz) !== '#' || at(p.i - dx, p.j - dz) !== '.') continue
            let missed = 0
            const x = p.x + dx * 1.11,
              wallZ = p.z + dz * 1.11
            for (let u = 0.09; u < 0.98; u += 0.09) {
              if (
                at(
                  Math.floor((x + (start.x - x) * u) / cell),
                  Math.floor((wallZ + (start.z - wallZ) * u) / cell),
                ) === '#'
              ) {
                missed = 1
                break
              }
            }
            const rank = gap + missed * 8 + (dx * (x - start.x) + dz * (wallZ - start.z) < 2 ? 6 : 0)
            if (rank < best) {
              best = rank
              wall = p
              normal = [dx, dz]
            }
          }
        }
        if (!wall) continue
        const [dx, dz] = normal
        mark(wall, kind, -dx, -dz, {
          sector: z.no,
          prop: true,
          x: wall.x + dx * (half - 0.043),
          z: wall.z + dz * (half - 0.043),
        })
      }
    }
  }

  // 旧防火门的编号保留在前。每张门牌对应一个有实际进深的房间。
  for (const room of map.rooms) {
    const { i, j, dx, dz, sector } = room
    const f = mark({ i, j, x: (i + 0.5) * cell, z: (j + 0.5) * cell }, 'ward', dx, dz, {
      sector,
      room,
      number: doors.length,
    })
    doors.push(f)
  }
  const closed = new Uint8Array(w * h)
  let opened = [],
    doorRevision = 0
  const setDoors = (values) => {
    opened = values || []
    for (const gate of doors) {
      const i = gate.j * w + gate.i
      const state = opened.includes(gate.number) ? 0 : 1
      if (closed[i] !== state) doorRevision++
      closed[i] = state
    }
  }
  const initialDoors = doors
    .filter((d) => d.room && (d.room.index === 1 || (idx === 3 && d.room.index === 2)))
    .map((d) => d.number)
  setDoors(initialDoors)
  function hits(x, z, crawl = false) {
    const a = cellAt(x, z)
    if (!a) return false
    if (a.prop) {
      const width = a.kind === 'corn' || a.kind === 'screen' ? 0.49 : a.kind === 'pulse' ? 0.37 : 0.0
      const depth = a.kind === 'corn' ? 0.581 : a.kind === 'screen' ? 0.495 : a.kind === 'pulse' ? 0.226 : 0
      if (!depth) return false
      return (
        Math.abs((x - a.x) * a.dz - (z - a.z) * a.dx) < width && (x - a.x) * a.dx + (z - a.z) * a.dz < depth
      )
    }
    if (a.kind === 'ward') {
      const normal = Math.abs((a.x - x) * a.dx + (a.z - z) * a.dz)
      const side = Math.abs((a.x - x) * a.dz - (a.z - z) * a.dx)
      return normal < 0.13 && (closed[a.j * w + a.i] || (!!a.room && side > 0.72))
    }
    if (a.kind === 'pipes' && !crawl) return Math.abs((a.x - x) * a.dx + (a.z - z) * a.dz) < 0.48
    return false
  }
  function intersectsDoor(a, b) {
    // 门扇比射线的步进间隔更薄。用线段与门所在平面的交点判断，不依赖采样恰好落在门上。
    if (!doors.length) return false
    const minX = Math.min(a.x, b.x) - 1.31,
      maxX = Math.max(a.x, b.x) + 1.31
    const minZ = Math.min(a.z, b.z) - 1.31,
      maxZ = Math.max(a.z, b.z) + 1.31
    for (const d of doors) {
      if (d.x < minX || d.x > maxX || d.z < minZ || d.z > maxZ || (!d.room && !closed[d.j * w + d.i])) continue
      const normalA = (a.x - d.x) * d.dx + (a.z - d.z) * d.dz
      const normalB = (b.x - d.x) * d.dx + (b.z - d.z) * d.dz
      if (normalA * normalB > 0) continue
      const u = normalA === normalB ? 0.5 : normalA / (normalA - normalB)
      const lateral = (a.x + (b.x - a.x) * u - d.x) * d.dz - (a.z + (b.z - a.z) * u - d.z) * d.dx
      if (Math.abs(lateral) <= half + 0.001 && (closed[d.j * w + d.i] || Math.abs(lateral) > 0.72)) return true
    }
    return false
  }
  function interact(p) {
    const sx = -Math.sin(p.yaw),
      sz = -Math.cos(p.yaw)
    for (const a of touched(p.x, p.z)) {
      if (!['fold', 'ward', 'gramophone', 'tempt'].includes(a.kind)) continue
      const x = a.x - p.x,
        z = a.z - p.z,
        d = Math.hypot(x, z)
      if (d > 2.42 || (d > 0.1 && (x * sx + z * sz) / d < 0.44)) continue
      if (a.kind === 'ward') {
        if (Math.abs(a.dz * x - a.dx * z) > 1.28) continue
        a.label = (closed[a.j * w + a.i] ? '开门' : '关门') + '　' + (a.room?.name || '防火门')
      } else if (a.dx * x + a.dz * z > 0 || Math.abs(a.dz * x - a.dx * z) > 1.19) continue
      return a
    }
  }
  return {
    list,
    lanes,
    doors,
    initialDoors,
    byCell,
    touched,
    cellAt,
    closed,
    get doorRevision() {
      return doorRevision
    },
    setDoors,
    hits,
    interact,
    intersectsDoor,
  }
}
export function lanePosition(lane, q) {
  const d = lane.dx * (q.x - lane.x) + lane.dz * (q.z - lane.z)
  const offset = Math.abs((q.z - lane.z) * lane.dx - (q.x - lane.x) * lane.dz)
  return { d, offset }
}
export function carAt(lane, s, t) {
  const elapsed = t - s.at,
    velocity = 9.7
  const d = Math.max(0, elapsed - 2.4) * velocity
  return {
    elapsed,
    d,
    x: lane.x + lane.dx * d,
    z: lane.z + lane.dz * d,
    warning: elapsed < 2.4,
    fade: Math.min(1, Math.max(0, elapsed * 3.2), Math.max(0, (lane.length + 0.3 - d) * 0.58)),
  }
}
export function phaseAt(a, t) {
  const period = a.kind === 'arc' ? 6.1 : 8.8
  const x = (t + a.offset) % period
  return x < 1.3 ? 'warn' : x < (a.kind === 'arc' ? 2.82 : 4.56) ? 'on' : 'off'
}
export function waterDepth(x, z) {
  const q =
    Math.sin(x * 0.214 + Math.sin(z * 0.108) * 1.6) +
    Math.sin(z * 0.292 - 0.5) +
    Math.cos((x - z) * 0.29) * 0.68
  const w = Math.max(0, Math.min(1, (q - 0.53) * 0.86))
  return 0.16 + 0.7 * w * w * (3 - 2 * w)
}

// 水泵房的零点是初始水面，池底、人物和墙上的水垢均固定在世界坐标。
// 关进水阀时支路倒灌，井水分流后逐步回落。老存档只凭机关进度还原静态水位。
export function poolTarget(s) {
  if (s.stage < 0) return [0, 0.085, 0.17, 0.3][s.done?.length ?? 0] ?? 0
  if (s.stage === 0) return 0.3
  if (s.stage === 1) return s.field?.latched ? 0.11 : 0.165
  return 0
}
export function poolSurface(s, t) {
  const f = s.poolFlow
  if (!f) return poolTarget(s)
  const u = Math.max(0, Math.min(1, (t - f.at) / f.seconds))
  return f.from + (f.to - f.from) * u * u * (3 - 2 * u)
}
// 仅在目标改变时向联机快照写入一条曲线。途中扳回阀门也从当前高度起步。
export function pump(map, s, t, reset = false) {
  const to = poolTarget(s)
  if (reset || !s.poolFlow || s.poolFlow.to !== to) {
    const from = reset || !s.poolFlow ? to : poolSurface(s, t)
    s.poolFlow = { from, to, at: t, seconds: 1.4 + Math.abs(to - from) * 24 }
  }
  map.surfaceY = poolSurface(s, t)
}
export function immersion(map, p) {
  if (p.baseY) return 0
  return Math.max(0, waterDepth(p.x, p.z) + (map.surfaceY || 0) - (p.lift || 0))
}
