import { shuffle, mod } from './cases.js'

const offset = (r) => (1 + r(3)) * (r(2) ? 1 : -1)
export function developer(no, r) {
  const x = offset(r),
    y = no ? offset(r) : 0
  return {
    x,
    y,
    angle: no >= 3 ? offset(r) : 0,
    flip: no === 3 || no === 7,
    skew: no === 5 || no === 7,
    reverse: no === 6 || no === 7,
  }
}
export function align(a, key) {
  if (key === 'fire') return a.x || a.y || a.angle || a.flip ? 'fault' : 'ok'
  if (key === '1') a.flip = !a.flip
  if (key === 'q' || key === 'e') a.angle = mod(a.angle + (key === 'e' ? 1 : -1) + 4, 9) - 4
  const u = key === 'left' ? -1 : key === 'right' ? 1 : 0,
    v = key === 'up' ? -1 : key === 'down' ? 1 : 0
  a.x = mod(a.x + u * (a.reverse ? -1 : 1) + v * Number(a.skew) + 5, 11) - 5
  a.y = mod(a.y + v + 5, 11) - 5
  return 'click'
}

// 水量守恒。由真实可达图选目标；单向模式只允许甲→乙→丙→甲。
export function pour(a, from, to) {
  const v = a.water
  if (from === to || (a.oneWay && to !== (from + 1) % 3)) return false
  const n = Math.min(v[from], a.cap[to] - v[to], a.step || 100)
  if (n === 0) return false
  v[from] -= n
  v[to] += n
  return true
}
export function reservoir(no, r, k) {
  const cap = shuffle(
    [
      [7, 4, 3],
      [8, 5, 3],
      [9, 7, 4],
      [11, 6, 5],
      [10, 7, 3],
      [8, 6, 5],
      [9, 5, 4],
      [11, 8, 5],
    ][no].slice(),
    r,
  )
  const a = { cap, water: [0, 0, 0], from: -1, oneWay: no >= 6, step: no === 3 ? 2 : no === 5 ? 1 : 0 }
  const tap = cap.indexOf(Math.max(...cap))
  a.water[tap] = cap[tap]
  if (no === 4) a.water[(tap + 1) % 3] = 1
  const queue = [{ v: a.water, depth: 0 }],
    seen = new Set([a.water.join()])
  for (const { v, depth } of queue)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const next = { ...a, water: v.slice() }
        if (!pour(next, i, j) || seen.has(next.water.join())) continue
        seen.add(next.water.join())
        queue.push({ v: next.water, depth: depth + 1 })
      }
  const far = Math.min(queue.at(-1).depth, 2 + Math.floor(no / 2) + (k % 2))
  const valid = queue.filter((x) => x.depth === far)
  a.target = valid[r(valid.length)].v.slice()
  return a
}
export function sluice(a, key) {
  if (!['1', '2', '3'].includes(key)) return
  const k = Number(key) - 1
  if (a.from === -1) {
    if (!a.water[k]) return 'dry'
    a.from = k
    return 'click'
  }
  const from = a.from
  a.from = -1
  if (from === k) return 'click'
  if (!pour(a, from, k)) return 'dry'
  return a.water.every((v, i) => v === a.target[i]) ? 'ok' : 'water'
}
export function monitor(no, r, k, t) {
  const bpm = [0, 70, 50, 80, 75, 85, 60, 100][no] + r(3) * 5
  const pattern = ['', '1111', '1011', '1101', '1010', '10010', '01101', '10111'][no]
  return {
    bpm,
    hz: bpm + offset(r) * 5,
    pattern,
    start: t,
    required: 2 + Number(no >= 4),
    hits: 0,
    last: -10,
    spacing: no === 2 ? 1.53 : no === 7 ? 0.86 : 1.14 + (k % 2) * 0.06,
    irregular: no === 3 || no >= 5,
  }
}
// 波峰时刻、缺搏和异位搏动由声音、显示器、服务端共同使用。
export function crest(a, i) {
  const beat = a.pattern[mod(i, a.pattern.length)] === '1'
  return { at: a.start + 1.25 + i * a.spacing + (a.irregular && i % 2 === 1 ? -0.14 : 0), beat, i }
}
export function pulses(a, t) {
  const index = Math.floor((t - a.start - 1.25) / a.spacing)
  return Array.from({ length: 9 }, (_, k) => crest(a, index + k - 3)).filter((x) => x.i >= 0)
}
export function pace(a, key, t) {
  if (key === 'left' || key === 'right') {
    a.hz = Math.max(35, Math.min(135, a.hz + (key === 'right' ? 5 : -5)))
    return 'click'
  }
  if (key !== 'fire') return
  const p = pulses(a, t).find((x) => Math.abs(x.at - t) < 0.335)
  if (p && p.i === a.last) return
  if (a.hz !== a.bpm) return 'rate'
  if (!p?.beat) {
    a.hits = 0
    return 'fault'
  }
  a.last = p.i
  return ++a.hits >= a.required ? 'ok' : 'ping'
}

const surnames = '宋沈季韩魏顾朱骆陆秦徐林杨蒋',
  given = ['如兰', '成', '之初', '文华', '康', '夏', '云生', '敏', '长林', '小梅', '春芳', '安']
export const ordersHotel = [
  '找出姓名与底册不符的那张餐券。',
  '',
  '找出住进空房的客人。',
  '只有一张房券昨夜就已到期。',
  '找出姓名与所报房间不匹配的客人。',
  '有一把钥匙齿纹和底册不同。',
  '两人报了同一房号。留下底册上的那位，退回另一张。',
  '只收回今天到期且姓名、房号、钥匙都正确的那张。',
]
export function ledger(no, r, k) {
  const names = shuffle([...surnames], r),
    base = 200 + r(3) * 100
  const date = 17 + k
  const book = Array.from({ length: 5 }, (_, i) => ({
    name: names[i] + given[r(given.length)],
    room: base + 3 + i * 3 + r(3),
    teeth: Array.from({ length: 6 }, () => r(4)).join(''),
    day: date + 1 + r(4),
  }))
  const slips = book.slice(0, 4).map((row) => ({ ...row })),
    suspect = r(4)
  const bad = slips[suspect],
    extra = book[4]
  if (no === 0) bad.name = extra.name
  if (no === 2) book[suspect].name = '空房'
  if (no === 3) bad.day = date - 1
  if (no === 4) bad.room = extra.room
  if (no === 5) bad.teeth = ((+bad.teeth[0] + 1) % 4) + bad.teeth.slice(1)
  if (no === 6) bad.room = slips[(suspect + 1) % 4].room
  if (no === 7) {
    bad.day = date
    book[suspect].day = date
    const other = slips[(suspect + 1) % 4]
    other.day = date
    other.name = extra.name
    const fake = slips[(suspect + 2) % 4]
    fake.day = date
    fake.teeth = ((+fake.teeth[0] + 1) % 4) + fake.teeth.slice(1)
  }
  return { date, book, slips: shuffle(slips, r), notice: ordersHotel[no], stamp: -1 }
}
export function inspect(a, key, no) {
  if (/^[1-4]$/.test(key)) {
    a.stamp = +key - 1
    return 'click'
  }
  if (key !== 'fire' || a.stamp < 0) return
  const slip = a.slips[a.stamp],
    row = a.book.find((x) => x.room === slip.room)
  const verified = row.name === slip.name && row.teeth === slip.teeth
  const good =
    no === 7 ? verified && slip.day === a.date && row.day === a.date : no === 3 ? slip.day < a.date : !verified
  if (good) return 'ok'
  a.stamp = -1
  return 'fault'
}
