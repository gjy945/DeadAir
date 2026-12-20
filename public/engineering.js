import { shuffle, mod } from './cases.js'
const dirs = ['left', 'up', 'right', 'down']
export function neighbor(p, key, w, h) {
  const d = dirs.indexOf(key)
  if (d < 0) return -1
  const x = (p % w) + [-1, 0, 1, 0][d],
    y = Math.floor(p / w) + [0, -1, 0, 1][d]
  return x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x
}
// 随机生成树保留一条从左母排到右母排的解。局部旁路会把玩家引回旧节点。
export function conduit(no, r) {
  const w = 6,
    h = 4 + Number(no > 3),
    row = r(h)
  const trace = [w * row]
  for (let x = 0; x < w; x++) {
    const here = Math.floor(trace.at(-1) / w)
    let target = r(h)
    if (target === here) target = (target + 1) % h
    for (let j = here; j !== target; ) {
      j += Math.sign(target - j)
      trace.push(j * w + x)
    }
    if (x < w - 1) trace.push(target * w + x + 1)
  }
  const count = 1 + Math.ceil(no * 0.38)
  const porcelain = Array.from(
    { length: count },
    (_, k) => trace[Math.floor(((k + 1) * (trace.length - 1)) / (count + 1))],
  )
  const stops = Array.from({ length: w * h }, (_, i) => i).filter((i) => !trace.includes(i) && r(4) !== 0)
  return { w, h, porcelain, stops, lead: [trace[0]], end: trace.at(-1) }
}
export function wind(a, key) {
  const q = neighbor(a.lead.at(-1), key, a.w, a.h)
  if (q < 0) return 'blocked'
  if (q === a.lead.at(-2)) {
    a.lead.pop()
    return 'click'
  }
  if (a.lead.includes(q) || a.stops.includes(q)) return 'fault'
  const next = a.porcelain.find((k) => !a.lead.includes(k))
  if (q === a.end) return next === undefined ? 'ok' : 'incomplete'
  if (a.porcelain.includes(q) && q !== next) return 'incomplete'
  a.lead.push(q)
  return 'click'
}
export function hull(v, p = v.p) {
  return Array.from({ length: v.size }, (_, j) => p + j * (v.vertical ? 6 : 1))
}
export function moveCar(cars, index, step) {
  const a = cars[index],
    s = step * (a.vertical ? 6 : 1)
  const next = hull(a, a.p + s)
  if (next.some((q) => q < 0 || q > 35 || (!a.vertical && Math.floor(q / 6) !== Math.floor(a.p / 6))))
    return false
  if (cars.some((v, j) => j !== index && hull(v).some((x) => next.includes(x)))) return false
  a.p += s
  return true
}
export function garage(no, r, site) {
  // 从出口畅通的状态反向挪车，所有合法移动都可逆，保证无死局。
  const line = [
    [12, 2, 0],
    [2, 2, 1],
    [21, 3, 1],
    [4, 2, 1],
    [18, 2, 0],
    [0, 2, 0],
    [5, 2, 1],
    [25, 2, 0],
    [34, 2, 0],
  ]
  const cars = line
    .slice(0, 5 + Math.min(4, Math.floor((no + site) / 2)))
    .map(([p, size, vertical]) => ({ p, size, vertical }))
  let best = 0,
    parking
  for (let j = 0; j < 66 + no * 25; j++) {
    moveCar(cars, 1 + r(cars.length - 1), r(2) ? 1 : -1)
    const score = cars.filter((v) => v.vertical && hull(v).some((q) => q >= 14 && q <= 17)).length * 10 + r(10)
    if (score > best) {
      best = score
      parking = cars.map((v) => ({ ...v }))
    }
  }
  if (best < 10) {
    parking = line.slice(0, cars.length).map(([p, size, vertical]) => ({ p, size, vertical }))
    moveCar(parking, 1, 1)
  }
  return { cars: parking, select: 0 }
}
export function drive(a, key) {
  if (/^[1-9]$/.test(key) && a.cars[+key - 1]) {
    a.select = +key - 1
    return 'click'
  }
  const v = a.cars[a.select],
    d = dirs.indexOf(key)
  if (d < 0) return
  if (d % 2 !== v.vertical || !moveCar(a.cars, a.select, d < 2 ? -1 : 1)) return 'blocked'
  return a.cars[0].p === 16 ? 'ok' : 'gear'
}
// 每条碎片的左右切边按原底片的齿印配对，翻面也要还原。
export function strips(no, r) {
  const count = 4 + Math.floor(no / 3)
  const order = shuffle(
    Array.from({ length: count }, (_, i) => i),
    r,
  )
  if (order.every((v, k) => v === k)) order.push(order.shift())
  const marks = shuffle([18, 27, 51, 84, 63, 95, 72, 48, 56, 39], r)
  return {
    order,
    turned: order.map((_, k) => no >= 2 && (k === 0 || r(4) === 0)),
    selected: -1,
    marks: marks.slice(0, count + 1),
  }
}
export function bind(a, key) {
  if (key === 'fire') return a.order.every((x, i) => x === i && !a.turned[i]) ? 'ok' : 'fault'
  if (key === 'q' && a.selected >= 0) {
    a.turned[a.selected] = !a.turned[a.selected]
    a.selected = -1
    return 'paper'
  }
  const j = Number(key) - 1
  if (!Number.isInteger(j) || j < 0 || j >= a.order.length) return
  if (a.selected === -1) {
    a.selected = j
    return 'click'
  }
  const from = a.selected
  for (const strip of [a.order, a.turned]) [strip[from], strip[j]] = [strip[j], strip[from]]
  a.selected = -1
  return 'paper'
}
export function rotatePipe(mask) {
  return ((mask << 1) & 15) | (mask >> 3)
}
// 接头用四位表示，顺序为左、上、右、下。只检查通汽管，废管可以保留。
export function pressure(a) {
  const wet = [],
    pending = [a.source]
  let leak = null,
    exit = false
  while (pending.length) {
    const j = pending.shift()
    if (wet.includes(j)) continue
    wet.push(j)
    if (j === a.source && !(a.pipes[j] & 1)) {
      leak = j
      continue
    }
    for (let d = 0; d < 4; d++) {
      if (!(a.pipes[j] & (1 << d))) continue
      const to = neighbor(j, dirs[d], 3, 3)
      if (to < 0 && j === a.source && d === 0) continue
      if (to < 0 && j === a.exit && d === 2) {
        exit = true
        continue
      }
      if (to < 0 || !(a.pipes[to] & (1 << (d + 2) % 4))) leak = j
      else pending.push(to)
    }
  }
  return { wet, leak, ok: leak === null && exit }
}
export function manifold(no, r) {
  const plans = [
    [0, 1, 4, 5],
    [3, 0, 1, 4, 5],
    [6, 7, 4, 1, 2],
    [0, 3, 6, 7, 4, 5],
    [3, 6, 7, 8, 5, 2],
    [6, 3, 0, 1, 2, 5, 8],
    [0, 1, 4, 3, 6, 7, 8, 5],
    [0, 3, 6, 7, 4, 1, 2, 5, 8],
  ]
  const mirror = r(2)
  const path = plans[no].map((p) => (mirror ? (p % 3) + 3 * (2 - Math.floor(p / 3)) : p))
  const pipes = Array.from({ length: 9 }, () => (r(2) ? 5 : 3))
  for (const [k, j] of path.entries()) {
    const bit = (offset) => ({ '-1': 1, '-3': 2, 1: 4, 3: 8 })[offset]
    pipes[j] = (k === 0 ? 1 : bit(path[k - 1] - j)) | (k === path.length - 1 ? 4 : bit(path[k + 1] - j))
  }
  for (let j = 0; j < 9; j++) for (let turns = r(4); turns; turns--) pipes[j] = rotatePipe(pipes[j])
  const a = { pipes, source: path[0], exit: path.at(-1) }
  if (pressure(a).ok) pipes[a.source] = rotatePipe(pipes[a.source])
  return a
}
export function vent(a, key) {
  if (key === 'fire') return pressure(a).ok ? 'ok' : 'fault'
  if (!/^[1-9]$/.test(key)) return
  a.pipes[+key - 1] = rotatePipe(a.pipes[+key - 1])
  return 'metal'
}
// 舞台上三张镂空景片叠成轮廓。玩家看得到目标投影，看不到机械位置答案。
export function project(slides) {
  const heights = Array(13).fill(0)
  for (const { at, shape, reverse } of slides)
    shape.forEach((h, i) => {
      const x = at + (reverse ? shape.length - 1 - i : i)
      heights[x] = Math.max(h, heights[x])
    })
  return heights
}
export function stage(no, r) {
  const shapes = [
    [1, 3, 5, 4],
    [2, 6, 2],
    [3, 2, 1, 2],
    [1, 4, 3],
    [2, 1, 4, 6],
    [5, 1, 2],
  ]
  const slides = shuffle(shapes.slice(), r)
    .slice(0, 3)
    .map((shape, i) => ({ at: i * 4, shape, reverse: false }))
  const target = project(
    slides.map((x, i) => ({
      ...x,
      at: Math.min(13 - x.shape.length, r(3) + i * 4),
      reverse: no > 1 && !!r(2),
    })),
  )
  slides.forEach((s) => {
    s.at = r(14 - s.shape.length)
    s.reverse = !!r(2)
  })
  if (project(slides).join() === target.join()) slides.forEach((s) => (s.at = 0))
  return { slides, target, select: 0 }
}
export function direct(a, key) {
  if (/^[123]$/.test(key)) {
    a.select = +key - 1
    return 'click'
  }
  if (key === 'fire') return project(a.slides).join() === a.target.join() ? 'ok' : 'fault'
  const slide = a.slides[a.select]
  if (key === 'q') slide.reverse = !slide.reverse
  else if (key === 'left' || key === 'right')
    slide.at = mod(slide.at + (key === 'left' ? -1 : 1), 14 - slide.shape.length)
  else return
  return 'gear'
}
// 盲行依靠局部声波成像。每次探测消散后只剩走过的足迹。
export function blackBox(no, r, k, t) {
  const w = 9,
    h = 7,
    cell = w * (1 + r(5)),
    path = [cell]
  for (let x = 0; x < w - 1; x++) {
    const y = Math.floor(path.at(-1) / w),
      z = 1 + r(h - 2)
    if (x % 2 === 0)
      for (let j = y; j !== z; ) {
        j += Math.sign(z - j)
        path.push(j * w + x)
      }
    path.push(path.at(-1) + 1)
  }
  const walls = [],
    traps = []
  for (let j = 0; j < w * h; j++)
    if (!path.includes(j)) {
      if (r(8) < 5) walls.push(j)
      else if (no > 1 && r(6) < no) traps.push(j)
    }
  return { w, h, cell, exit: path.at(-1), walls, traps, trail: [cell], scan: t, radius: no > 4 ? 2.65 : 3.65 }
}
export function soundOut(a, key, t) {
  if (key === 'fire') {
    if (t - a.scan < 1.1) return 'blocked'
    a.scan = t
    return 'ping'
  }
  if (!dirs.includes(key)) return
  const q = neighbor(a.cell, key, a.w, a.h)
  if (q < 0 || a.walls.includes(q)) return 'blocked'
  if (a.traps.includes(q)) {
    a.cell = a.trail[0]
    a.trail = [a.cell]
    return 'fault'
  }
  a.cell = q
  if (!a.trail.includes(q)) a.trail.push(q)
  return q === a.exit ? 'ok' : 'step'
}
