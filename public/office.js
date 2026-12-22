// The plate is carried between departments. The plan names places but never
// highlights the correct cabinet, the live receiver or the projection angle.
export const departments = [
  ['底片登记', 0, 2, 'glass', ['登记窗'], '站到玻璃前。看倒影里自己身后的柜号。'],
  ['负片库', 1, 1, 'files', ['甲柜', '乙柜', '丙柜'], '取出登记窗里那只柜子的底片。'],
  ['装片室', 0, 0, 'load', ['暗袋拉链', '装片槽'], '关掉手电，拉开暗袋。装片槽在桌子底下。'],
  ['洗印间', 2, 0, 'wash', ['清水', '显影液', '定影液'], '让照片显出人影，过水，再把影像固定下来。'],
  ['总机室', 3, 2, 'radio', ['西线', '中线', '东线'], '三条线只有一条在放录音。听听声音从哪边来。'],
  ['录音科', 4, 1, 'reel', ['播放／暂停'], '按下播放。听到玻璃碎裂时，再按一下停住。'],
  ['留影室', 3, 0, 'screen', ['投影镜'], '蹲下，从镜子左侧看。对准取景框再按快门。'],
  ['北端廊桥', 4, 0, 'departure', ['登机闸机'], '把印好的登机牌插进闸机。小心身后的脚步。'],
].map(([name, col, row, task, labels, hint], index) => ({ index, name, col, row, task, labels, hint }))
export const annexes = [
  ['茶水间', 1, 2, 'tea'],
  ['修配室', 0, 1, 'repair'],
  ['遮光走廊', 1, 0, 'shade'],
  ['值班室', 2, 1, 'call'],
  ['更衣室', 3, 1, 'lockers'],
  ['行李间', 4, 2, 'cases'],
].map(([name, col, row, task], i) => ({
  name,
  col,
  row,
  task,
  index: i + departments.length,
  labels: task === 'shade' ? ['放下走廊百叶'] : task === 'call' ? ['广播试音'] : [],
}))
export const glassTasks = new Set(['glass', 'screen'])
export const fileSlot = (nonce) => nonce % 3
export const liveWire = (nonce) => Math.floor(nonce / 3) % 3
export const dockName = (site, slot = 0) => 'roll' + site + '-' + slot
export const wingWidth = 61,
  wingHeight = 66
export const officeCentre = (col, row) => [
  col * wingWidth + Math.floor(wingWidth / 2),
  row * wingHeight + Math.floor(wingHeight / 2),
]
export const officeStations = []
export function filmFixture(o, x, z, r) {
  if (o?.kind !== 'film') return false
  const desk = ['load', 'wash', 'radio', 'reel', 'departure'].includes(o.task)
  const width = desk ? 1.045 : o.task === 'files' ? 0.51 : 0
  return width > 0 && Math.abs(x - o.x) < width + r && z - o.z < (desk ? 0.885 : 0.73) + r
}
export const officeStart = () => ({ site: -1, step: 0, holder: 0, stamp: 0, shade: false, call: false })
// Last corridor overlaps the arrivals area of the next tape. Travellators
// share world coordinates with the moving treads and the recorded motor sound.
export const walks = [
  [197, 270, 7, -1],
  [112, 173, 4, 1],
  [25, 87, 8, -1],
]
export function officeBelt(p, dt) {
  if (p.lift || p.vy || p.baseY) return
  for (const [left, right, row, dir] of walks) {
    if (p.x > left * 2.6 && p.x < right * 2.6 && Math.abs(p.z - (row + 0.5) * 2.6) < 1.13)
      return [dir * dt * 1.18, 0]
  }
}
// These sentries exist from the first frame, including when nobody is in
// their wing. An alarm changes where they walk, never where they spawn.
export const officeSentries = [officeCentre(0, 2), officeCentre(1, 0), officeCentre(3, 1), [200, 7]]

export function filmHint(s) {
  const f = s.film
  if (s.open) return '沿廊桥往西走。逆行的步道旁有边道，北门在尽头。'
  if (!f || f.site < 0)
    return s.done.length === 2
      ? '两份验收单齐了。回南侧总闸落帘。'
      : '黑窗前按 F，或站远些用手电照住验收章。已验 ' + s.done.length + ' / 2'
  const room = departments[f.site]
  if (!f.holder) return '去' + (departments[f.site - 1]?.name || '遮光总闸') + '取回片盒。'
  if (f.site === 3 && !f.shade && !f.step) return '沿北走廊避光去洗印间。漏光处蹲下走，也可以拉百叶。'
  return room.name + '　' + room.hint
}
export const reelFrame = (t, stamp) => (((t - stamp) % 7) + 7) % 7
export const shattering = (t, stamp) => reelFrame(t, stamp) >= 2.6 && reelFrame(t, stamp) < 5.4
export function glare(p) {
  const i = p.x / 2.6,
    j = p.z / 2.6
  return j >= 14 && i >= wingWidth * 0.7 && i <= wingWidth * 2.32 && j < wingHeight * 0.86 && i % 12 < 5.8
}
export function filmStatus(s, p, t) {
  const f = s.film,
    room = departments[f.site]
  if (!room || s.open) return ''
  if (!f.holder) return filmHint(s)
  if (f.site === 5 && f.step) return shattering(t, f.stamp) ? '▸　玻璃碎裂' : '▸　磁带转动'
  if (f.holder !== p.id) return room.name + '　／　同伴携带片盒'
  if (f.site === 3 && !f.shade && glare(p))
    return p.low && !p.light ? '避开了漏光' : p.light ? '漏光！关手电，蹲下' : '漏光！蹲下'
  return '片盒　／　' + room.name
}
// The front office sits inside a through route. Each annex has its own
// asymmetric pair of service corridors, a work floor and walk-in side rooms.
export function officePlan(reception) {
  const dx = wingWidth,
    dy = wingHeight,
    cols = 5,
    rows = 3
  const grid = Array.from({ length: dy * rows + 1 }, () => Array(dx * cols + 1).fill('#'))
  const rect = (x, y, w, h, ch = '.') => {
    for (let j = y; j < y + h; j++) grid[j].fill(ch, x, x + w)
  }
  const hub = officeCentre
  officeStations.length = 0
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const [x, y] = hub(col, row),
        n = row * cols + col
      const bend = (n % 2 ? 1 : -1) * (12 + ((n * 7) % 12))
      const gap = (n % 3 ? 1 : -1) * (12 + ((n * 3) % 10))
      // Cross-links between wings have staggered sightlines and two approaches.
      if (col + 1 < cols) {
        rect(x - 1, y - 1, 14, 3)
        rect(x + 10, y + Math.min(bend, 0) - 1, 3, Math.abs(bend) + 3)
        rect(x + 10, y + bend - 1, dx - 18, 3)
        rect(x + dx - 11, y + Math.min(bend, 0) - 1, 3, Math.abs(bend) + 3)
        rect(x + dx - 11, y - 1, 13, 3)
        const h = y + bend
        // A staggered typing pool, a two-sided mail run and records rooms.
        if (row === 0) {
          rect(x + 19, h - 4, 24, 10)
          for (const k of [20, 25, 31, 40])
            for (const z of [-3, 3]) grid[h + z][x + k] = k === 31 ? 'P' : n % 2 ? 'T' : 'R'
          if (col === 1) rect(x + 21, h - 2, 20, 1, '#')
        } else if (row === 1) {
          rect(x + 18, h - 6, 23, 12)
          for (let k = 20; k <= 38; k += 3)
            for (const z of [-4, -3, -2, 2, 3]) grid[h + z][x + k] = n % 2 ? 'R' : z === 2 ? 'T' : 'P'
        } else {
          rect(x + 23, h - 5, 16, 10)
          for (const k of [24, 28, 35, 37]) for (const z of [-4, 3]) grid[h + z][x + k] = k % 2 ? 'R' : 'T'
          rect(x + 31, h - 2, 1, 5, '#')
        }
      }
      if (row + 1 < rows) {
        rect(x - 1, y, 3, 14)
        rect(x + Math.min(gap, 0) - 1, y + 11, Math.abs(gap) + 3, 3)
        rect(x + gap - 1, y + 11, 3, dy - 20)
        rect(x + Math.min(gap, 0) - 1, y + dy - 12, Math.abs(gap) + 3, 3)
        rect(x - 1, y + dy - 12, 3, 13)
        const v = x + gap
        rect(v - 5, y + 23, 11, 18)
        if (col === 2) {
          rect(v - 6, y + 30, 14, 7)
          for (const k of [24, 28, 37, 39]) for (const b of [-4, 3]) grid[y + k][v + b] = k === 28 ? 'P' : 'T'
        } else {
          for (const k of [25, 30, 35, 39]) grid[y + k][v + (n % 2 ? -3 : 3)] = n % 3 ? 'R' : 'T'
          rect(v + (n % 2 ? 1 : -2), y + 26, 2, 12, '#')
          for (const k of [27, 31, 35]) grid[y + k][v + (n % 2 ? 4 : -4)] = n % 2 ? 'T' : 'R'
        }
      }
    }
  for (const room of [...departments, ...annexes]) {
    const { col, row, index: n, labels } = room
    const [x, y] = hub(col, row)
    const w = 8 + (n % 3),
      h = 7 + (n % 4)
    rect(x - w, y - h, w * 2 + 1, h * 2 + 1)
    // Keep the glazing's back wall solid while northbound traffic bypasses it.
    rect(x - 4, y - 6, 9, 1, '#')
    for (const side of [-1, 1]) {
      if ([0, 3, 6, 9].includes(n)) {
        for (let a = -3; a <= 4; a += 3)
          for (const b of [4, 6]) grid[y + a][x + side * b] = a === 0 ? 'P' : 'T'
      } else if ([1, 7, 13].includes(n)) {
        for (const b of [3, 6])
          for (let a = -4; a <= 4; a++) if (a !== side * 2 && a !== 0) grid[y + a][x + side * b] = 'R'
      } else {
        rect(x + side * 5, y - 5, 1, 9, '#')
        for (const k of [-2, 3]) grid[y + k][x + side * 5] = '.'
        for (const k of [-4, 0, 4]) grid[y + k][x + side * 7] = k ? 'T' : 'R'
      }
      if (n % 2 === 0) grid[y + 5][x + side * 3] = 'P'
      if (n % 4 === 1) rect(x + side * 5 - 2, y + 6, 5, 1, '#')
    }
    if (['files', 'wash', 'reel', 'load', 'radio', 'glass', 'screen', 'departure'].includes(room.task)) {
      rect(x - 8, y - 6, 17, 1, '#')
      rect(x - 8, y - 5, 17, 1)
      rect(x - 10, y - 7, 2, 6)
      rect(x + 9, y - 7, 2, 6)
    }
    grid[y - 5][x - 7] = 'H'
    if (room.task === 'screen' || room.task === 'glass') rect(x - 3, y - 5, 7, 7)
    if (room.task === 'lockers') for (let b = -4; b <= 4; b += 2) grid[y - 5][x + b] = 'H'
    for (const [slot, label] of labels.entries()) {
      const i = x + (slot - (labels.length - 1) * 0.5) * 4,
        j = y - 5
      grid[j][i] = '%'
      officeStations.push({ i, j, site: n, slot, label, task: room.task, s: dockName(n, slot) })
    }
    if (room.task === 'departure') rect(x + 5, 7, 3, y - 6)
  }
  const [x, y] = hub(2, 2)
  for (const [j, row] of reception.entries())
    for (const [i, v] of [...row].entries()) grid[y - 10 + j][x - 13 + i] = v === 'X' ? '.' : v
  // Two shortcuts around the original sealed-off lift shaft.
  for (const side of [-1, 1]) {
    rect(x + side * 13 - 2, y - 1, 5, 2)
    rect(x + side * 15 - 1, y - 23, 3, 46)
    rect(x + side * 13 - 2, y + (side === 1 ? -14 : 14) - 1, 6, 3)
  }
  rect(x - 1, y - 12, 3, 3)
  // The short passage above the obsolete north door must lead back to the foyer.
  rect(x + 1, y - 7, 1, 6)
  // Former staff link, then an open departure lounge, security and baggage.
  rect(182, 6, 103, 4)
  rect(254, 4, 24, 8)
  rect(175, 3, 20, 10)
  rect(102, 3, 75, 4)
  rect(85, 1, 26, 11)
  rect(18, 7, 73, 4)
  rect(5, 1, 17, 12)
  grid[1][10] = 'X'
  for (const i of [259, 264, 268, 273, 277]) grid[5][i] = 'T'
  for (const i of [187, 191, 194]) {
    grid[4][i] = 'P'
    grid[10][i] = 'R'
  }
  for (const i of [118, 126, 137, 143, 157, 169]) grid[6][i] = 'T'
  for (let i = 91; i < 108; i += 4) {
    for (const j of [3, 6, 9]) grid[j][i] = j === 3 ? 'P' : 'T'
  }
  for (const i of [13, 16, 19]) for (const j of [3, 5, 10]) grid[j][i] = 'T'
  for (const [i, j] of [
    [271, 9],
    [184, 12],
    [97, 1],
    [14, 12],
  ])
    grid[j][i] = 'H'
  return grid.map((r) => r.join(''))
}
