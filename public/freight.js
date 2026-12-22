// The overhead line and the walkable aisles share one survey. Coordinates are
// in floor tiles, distances along the line are in metres.
const legs = [
  [
    [26, 10],
    [51, 10],
    [51, 26],
    [84, 26],
    [84, 14],
    [122, 14],
  ],
  [
    [139, 14],
    [139, 48],
    [113, 48],
    [113, 34],
    [94, 34],
  ],
  [
    [64, 34],
    [64, 49],
    [34, 49],
    [34, 71],
    [58, 71],
  ],
  [
    [79, 71],
    [79, 55],
    [100, 55],
    [100, 71],
    [132, 71],
  ],
  [
    [140, 71],
    [140, 92],
    [114, 92],
    [114, 81],
    [78, 81],
  ],
  [
    [50, 81],
    [50, 96],
    [31, 96],
    [31, 124],
    [60, 124],
  ],
  [
    [80, 124],
    [80, 102],
    [99, 102],
    [99, 126],
    [132, 126],
  ],
  [
    [149, 126],
    [149, 5],
    [108, 5],
  ],
  [
    [58, 5],
    [58, 3],
    [26, 3],
  ],
]
export const stations = [
  ['收货磅', '卸下 5 公斤', '卸下 8 公斤', '卸下 12 公斤'],
  ['冷藏库', '回液阀', '旁通阀', '进气阀'],
  ['清点台', '敲左管', '敲中管', '敲右管'],
  ['冲洗间', '排水泵', '接地刀', '备用电源'],
  ['分拣线', '甲道', '乙道', '丙道'],
  ['静音库', '试铃', '启动拾音器', '关警铃'],
  ['配电间', '接第一相', '接第二相', '接第三相'],
  ['退件台', '盖收讫章', '核对签收人', '撕掉回执'],
]
export const line = []
export const stops = []
export const panels = []
for (const [k, leg] of legs.entries()) {
  for (const [i, j] of leg) {
    const a = line.at(-1)
    const length = a ? Math.abs(a.i - i) + Math.abs(a.j - j) : 0
    line.push({ i, j, d: (a?.d ?? 0) + length })
  }
  const p = line.at(-1)
  stops.push(p.d)
  if (k < stations.length) {
    const north = k === 7 ? 1 : -1
    for (let b = 0; b < 3; b++)
      panels.push({
        i: p.i + (b - 1) * 3,
        j: p.j + north * 3,
        side: north,
        station: k,
        button: b,
        label: stations[k][b + 1],
      })
  }
}
export function railPoint(distance, cell = 2.6) {
  const d = Math.max(0, Math.min(stops.at(-1), distance / cell))
  const k = line.findIndex((p, i) => i && p.d >= d)
  const a = line[k - 1],
    b = line[k],
    dx = Math.sign(b.i - a.i),
    dz = Math.sign(b.j - a.j)
  return { x: (a.i + 0.5 + dx * (d - a.d)) * cell, z: (a.j + 0.5 + dz * (d - a.d)) * cell, dx, dz }
}
export function freightPlan(foyer) {
  const w = 155,
    h = 134
  const grid = Array.from({ length: h }, () => Array(w).fill('#'))
  function rect(x0, z0, x1, z1, v = '.') {
    for (let j = z0; j <= z1; j++)
      for (let i = x0; i <= x1; i++) if (i >= 26 && i < w - 1 && j > 0 && j < h - 1) grid[j][i] = v
  }
  // Side passages cut across the line. They are useful for scouting, getting
  // ahead of a runaway load and breaking line of sight during a power cut.
  for (const [x, z, x2, z2] of [
    [44, 25, 46, 50],
    [76, 26, 78, 71],
    [120, 14, 122, 49],
    [32, 71, 34, 96],
    [51, 72, 53, 81],
    [92, 81, 94, 102],
    [115, 68, 117, 92],
    [128, 92, 130, 126],
    [53, 96, 55, 124],
    [139, 45, 149, 47],
    [139, 89, 149, 91],
    [34, 33, 66, 35],
    [33, 35, 35, 49],
    [85, 5, 87, 14],
    [108, 49, 110, 55],
    [78, 82, 80, 102],
    [47, 8, 49, 10],
  ])
    rect(x, z, x2, z2)
  for (let n = 1; n < line.length; n++) {
    const a = line[n - 1],
      b = line[n]
    const r = 1 + (n % 3 === 0 ? 1 : 0)
    rect(Math.min(a.i, b.i) - r, Math.min(a.j, b.j) - r, Math.max(a.i, b.i) + r, Math.max(a.j, b.j) + r)
    for (let d = a.d + 4; d < b.d - 3; d += 6) {
      const i = a.i + Math.sign(b.i - a.i) * (d - a.d),
        j = a.j + Math.sign(b.j - a.j) * (d - a.d)
      const sign = (n + d) % 5 < 2 ? -1 : 1
      const x = i + (a.i === b.i ? sign : 0) * 2,
        z = j + (a.j === b.j ? sign : 0) * 2
      rect(x - 1, z - 1, x + 1, z + 1)
      rect(x, z, x, z, 'KTPABRKPT'[(n + d) % 9])
    }
  }
  // Each stop has its own footprint, loading bays and a protected recess.
  for (const [k, leg] of legs.slice(0, -1).entries()) {
    const [i, j] = leg.at(-1),
      side = panels[k * 3].side
    const x = 8 + (k % 4),
      z = 6 + ((k * 3) % 5)
    rect(i - x, j - z, i + x, j + z)
    for (let u = -x + 1; u < x; u += 3)
      for (let v = -z + 1; v < z; v += 3) {
        if (Math.abs(v) < 2 || Math.abs(u) < 2 || (Math.abs(u) < 6 && v * side > 0)) continue
        rect(i + u, j + v, i + u, j + v, ['A', 'B', 'K', 'B', 'K', 'T', 'R', 'A'][k])
      }
    for (const sign of [-1, 1]) rect(i + sign * 6, j - 2 * side, i + sign * 6, j - 2 * side, 'P')
  }
  // Protect every rail centreline, including intersections and return track.
  for (let d = 0; d <= stops.at(-1); d++) {
    const p = railPoint(d, 1),
      i = Math.floor(p.x),
      j = Math.floor(p.z)
    rect(i - 1, j - 1, i + 1, j + 1)
  }
  // Bays flank the controls. A clear cross aisle separates the two banks.
  for (const p of panels.filter((o) => o.button === 1)) {
    for (const offset of [-5, -2, 2, 5]) {
      const x = p.i + offset,
        z = p.j + p.side
      if (grid[z][x] === '.' && grid[z + p.side]?.[x] === '.')
        grid[z][x] = ['AKTA', 'BBRT', 'KTTK', 'TBRT', 'AAKT', 'KTAK', 'RRTK', 'TATK'][p.station][
          [-5, -2, 2, 5].indexOf(offset)
        ]
    }
  }
  for (const p of panels) {
    rect(p.i - 1, p.j, p.i + 1, p.j)
    rect(p.i, p.j + p.side, p.i, p.j + p.side, '#')
    grid[p.j][p.i] = '@'
  }
  for (const [j, row] of foyer.entries()) for (let i = 0; i < 26; i++) grid[j][i] = row[i]
  for (const j of [2, 3, 9, 10]) grid[j][26] = '.'
  for (let j = 0; j < foyer.length; j++) if (![2, 3, 9, 10].includes(j)) grid[j][26] = '#'
  return grid.map((r) => r.join(''))
}

export const stopMetres = stops.map((n) => n * 2.6)
export const freightReady = (s) => s.done.includes(4) && s.done.includes(5)
export const finishLine = stopMetres.at(-1)
export const runaway = (k) => k === 4 || k === 7
export function dispatchCode(seed) {
  const pick = (n) => (seed >>> n) % 3
  return {
    weight: pick(1),
    taps: [pick(3), (pick(3) + 1 + ((seed >>> 8) & 1)) % 3, pick(10)],
    track: pick(13),
    phase: pick(17),
  }
}
const letters = ['甲', '乙', '丙']
export function cargoClue(s) {
  const f = s.freight,
    code = dispatchCode(s.nonce)
  switch (f.stop) {
    case 0:
      return '限重 40 公斤，秤上显示 ' + (40 + [5, 8, 12][code.weight]) + ' 公斤。'
    case 1:
      return f.step ? '压力降下来了。冷凝液还在积着。' : '压力表顶到红线了，别再进气。'
    case 2:
      return '留意三根管子的回声，照顺序敲回去。　' + f.step + '/3'
    case 3:
      return f.step ? '地线通了。水位还在涨。' : '水里有电。泵壳上贴着接地标志。'
    case 4:
      return '货签尾号 ' + (12 + code.track) + '。甲收 12，乙收 13，丙收 14。'
    case 5:
      return f.recording ? '熄灯，别走动。' : '拾音器里有第二个人的脚步，录一段静音。'
    case 6:
      return '缺相。按顺时针补齐三相，从第' + (code.phase + 1) + '相开始。已接 ' + f.step + ' 相。'
    case 7:
      return f.step ? '上面是你的签名。作废的回执不能留。' : '回执上的字还没干。谁签的？'
    default:
      return '回北门，停电时拉闸。'
  }
}
export function freightStatus(s, p) {
  const f = s.freight
  if (!f || !freightReady(s)) return ''
  if (f.distance >= finishLine) return '吊箱已送回　停电时拉开北门'
  if (f.distance >= stopMetres[f.stop]) return stations[f.stop][0] + '　' + cargoClue(s)
  const q = railPoint(f.distance),
    dx = q.x - p.x,
    dz = q.z - p.z,
    d = Math.hypot(dx, dz)
  const dir = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? '东' : '西') : dz > 0 ? '南' : '北'
  const name = stations[f.stop]?.[0] || '北门'
  const zone = crossingAt(f)
  if (zone && d <= 14) return zone.sign + '　' + zone.cue
  if (runaway(f.stop) && d < 15) return '吊箱失速　沿轨抄近路去' + name + '接车'
  if (runaway(f.stop)) return name + '接车　吊箱在' + dir + '面 ' + Math.ceil(d) + ' 米'
  if (d > 10) return '吊箱在' + dir + '面 ' + Math.ceil(d) + ' 米　靠近黄灯送车'
  if (s.blackout > 0) return '停电　照亮吊箱，或跟紧备用灯'
  return name + '　' + Math.ceil(stopMetres[f.stop] - f.distance) + ' 米'
}

// Four different hazards affect the carrier in transit. Each interval is a
// physical strip of track, so the group can withdraw, scout or hand over.
export const crossings = [
  { leg: 1, at: 426, span: 19, sign: '冷媒泄漏', cue: '贴近地面，蹲着送车' },
  { leg: 2, at: 746, span: 22, sign: '震动报警', cue: '松开冲刺，脚步放轻' },
  { leg: 3, at: 1080, span: 17, sign: '光电联锁', cue: '照向吊箱，没手电就贴近箱底' },
  { leg: 6, at: 1954, span: 18, sign: '逆相牵引', cue: '退到吊箱后面，从后面跟车' },
]
export function crossingAt(f) {
  return crossings.find(
    (zone) => zone.leg === f.stop && f.distance >= zone.at - 8 && f.distance < zone.at + zone.span,
  )
}

// A single server-time phase drives both the lamp and the spatial recording.
export function freightBeat(s, t) {
  if (s.freight?.stop !== 2 || s.freight.distance !== stopMetres[2]) return
  const n = Math.floor(t / 0.82)
  if (n % 6 >= 3 || t - n * 0.82 > 0.44) return
  return { button: dispatchCode(s.nonce).taps[n % 6], id: n }
}
