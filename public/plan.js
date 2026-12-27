import { label as bindLabel } from './bindings.js'
import { departments, annexes, officeCentre } from './office.js'
import { line, railPoint, stopMetres, freightReady } from './freight.js'
import { sewerChart } from './sewer-chart.js'
import { springChart } from './springs-chart.js'
import { gardenChart } from './garden-chart.js'
import { karstChart } from './karst-chart.js'
import { deepChart } from './deep-chart.js'
import { islandChart } from './island-chart.js'
import { coastChart } from './coast-chart.js'
import { courtChart } from './court-chart.js'
import { aerieChart } from './aerie-chart.js'
import { summitChart } from './summit-chart.js'
import { desertChart } from './desert-chart.js'
import { airportChart } from './airport-chart.js'
import { cityChart } from './city-chart.js'
import { townChart } from './town-chart.js'
import { farmChart } from './field-chart.js'
import { deckNames } from './motor-ramp.js'
import { floorNumber, deckY, landings, stationNames, turns } from './spiral.js'
import { roadAt } from './villas.js'
import { escapeHint, shortcut } from './escape.js'
import { lineCaption } from './relay.js'
import { reason, recording, waveform } from './story.js'
import { esc } from './text.js'
import { tile, CELL, len } from './levels.js'
const fmt = (n) => ('0' + n).slice(-2)
const loc = (map, p) => map.district(tile(p.x), tile(p.z))?.no ?? -1
const label = (n) => (n < 0 ? '进线厅' : fmt(n + 1) + ' 区')
const palette = {
  ink: '#4b554e',
  shaft: '#52615c',
  paper: '#e8dcbd',
  red: '#9a341e',
  cyan: '#1e5550',
  amber: '#ffc961',
  pale: '#fff7e3',
}
function background(map, z, full) {
  const { core, span } = map
  const area = map.zones[z]
  const x0 = full ? -1 : area ? area.x - 1 : -1,
    y0 = full ? -1 : area ? area.y - 1 : -1
  const w = full ? map.w + 2 : area ? span + 3 : core.w + 2,
    h = full ? map.h + 2 : area ? span + 3 : core.h + 2
  const u = Math.max(4, Math.floor(1280 / Math.max(w, h)))
  const sheet = document.createElement('canvas')
  sheet.width = u * w
  sheet.height = u * h
  const g = sheet.getContext('2d')
  const x = (i) => Math.round((i - x0 + 0.5) * u),
    y = (j) => Math.round((j - y0 + 0.5) * u)
  g.fillStyle = palette.ink
  g.fillRect(0, 0, w * u, h * u)
  const belongs = (i, j) => full || (map.district(i, j)?.no ?? -1) === z || map.gateByCell[j * map.w + i] >= 0
  g.fillStyle = palette.paper
  for (const a of map.paths) {
    if (a.i < x0 || a.i >= x0 + w || a.j < y0 || a.j >= y0 + h || !belongs(a.i, a.j)) continue
    if (map.l.outdoor) g.fillStyle = roadAt(a, CELL) ? '#a69882' : '#d8d8bc'
    g.fillRect((a.i - x0) * u, (a.j - y0) * u, u, u)
  }
  for (const a of map.obstacles) {
    if (a.i < x0 || a.i >= x0 + w || a.j < y0 || a.j >= y0 + h || !belongs(a.i, a.j)) continue
    g.fillStyle = '#848577'
    g.fillRect((a.i - x0) * u, (a.j - y0) * u, u, u)
    g.fillStyle = palette.shaft
    g.fillRect((a.i - x0 + 0.14) * u, (a.j - y0 + 0.14) * u, u * 0.72, u * 0.72)
  }
  if (!full) {
    g.lineWidth = 1.3
    g.strokeStyle = '#0c414223'
    g.beginPath()
    for (let i = 1; i < w; i += 6) {
      g.moveTo(i * u, 0)
      g.lineTo(i * u, h * u)
    }
    for (let j = 1; j < h; j += 6) {
      g.moveTo(0, j * u)
      g.lineTo(w * u, j * u)
    }
    g.stroke()
  }
  return { x0, y0, u, x, y, sheet, w, h }
}
function symbol(g, x, y, size, name, bg, fore = palette.pale, square = false) {
  g.save()
  g.translate(x, y)
  g.fillStyle = bg
  g.strokeStyle = '#161811cd'
  g.lineWidth = 2
  g.beginPath()
  if (square) g.rect(-size * 1.1, -size, size * 2.2, size * 2)
  else g.arc(0, 0, size, 0, Math.PI * 2)
  g.fill()
  g.stroke()
  g.font = 'bold ' + Math.floor(size * 1.28) + 'px sans-serif'
  g.fillStyle = fore
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(name, 0, 1)
  g.restore()
}
const planCache = new WeakMap()
function stairChart(el, map, p, state) {
  const floor = floorNumber(p),
    wing = map.shaft.wings.find((w) => w.floor === floor)
  const title = (n) => 'B' + fmt(n)
  el.width = 1152
  el.height = 752
  const g = el.getContext('2d')
  const x = (v) => v * 20,
    y = (v) => (v - 7.25) * 20
  g.fillStyle = palette.ink
  g.fillRect(0, 0, el.width, el.height)
  g.fillStyle = palette.paper
  for (const s of [...map.shaft.panels, ...map.shaft.treads]) {
    if (s.x0 < 24 ? s.y0 !== wing?.y : Math.abs(s.y0 - deckY(floor)) > 6.25) continue
    g.fillRect(x(s.x0), y(s.z0), (s.x1 - s.x0) * 20, (s.z1 - s.z0) * 20)
  }
  if (wing) {
    g.fillStyle = palette.ink
    for (const { c } of wing.rooms)
      for (const side of [-1, 1]) g.fillRect(x(c + side * 2.6) - 26, y(36.9), 52, 5)
  }
  g.fillStyle = palette.paper
  g.textAlign = 'center'
  g.font = 'bold 68px monospace'
  g.fillText(title(floor), x(39), y(26))
  g.font = '24px sans-serif'
  g.fillText('顺时针下楼', x(39), y(28.5))
  g.fillStyle = palette.ink
  for (const [cx, cz, arrow] of [
    [26, 26, '↑'],
    [39, 13, '→'],
    [52, 26, '↓'],
    [39, 39, '←'],
  ])
    g.fillText(arrow, x(cx), y(cz) + 8)
  for (const o of map.items)
    if (o.baseY === wing?.y)
      symbol(g, x(o.x), y(o.z), 12, o.n === 8 ? '出' : state.s.done.includes(o.n) ? '✓' : '•', palette.red)
  for (const q of [...(state.s.remains || []), ...(state.s.pings || [])])
    if (floorNumber(q) === floor)
      symbol(g, x(q.x), y(q.z), 14, q.danger ? '!' : '×', palette.amber, palette.ink)
  for (const q of [...state.players.filter((q) => q.id !== p.id), p]) {
    if (q.out || floorNumber(q) !== floor) continue
    g.save()
    g.translate(x(q.x), y(q.z))
    g.rotate(-q.yaw)
    symbol(g, 0, 0, 18, '↑', q === p ? palette.red : palette.cyan)
    g.restore()
  }
  const list = [...landings, turns]
    .map(
      (f, i) =>
        '<li><b>' +
        title(f) +
        '</b>' +
        stationNames[i] +
        (state.s.done.includes(i + 1) ? '　✓' : f === floor ? '　◀' : '') +
        '</li>',
    )
    .join('')
  const team = state.players
    .filter((q) => q.id !== p.id)
    .map((q) => '<div>' + esc(q.name) + '<em>' + (q.out ? '已离开' : title(floorNumber(q))) + '</em></div>')
    .join('')
  return (
    '<div class="filemark">防汛值班室　／　54</div><h2>' +
    title(floor) +
    ' 楼梯间</h2><ol>' +
    list +
    '</ol><aside>' +
    team +
    '</aside>'
  )
}
function motorChart(el, map, p, state) {
  const floor = (q) => Math.round((q.baseY || 0) / 4)
  const f = floor(p)
  const x = (v) => 55 + (v - 119.6) * 15,
    z = (v) => 50 + (v - 171.6) * 15
  el.width = 856
  el.height = 764
  const g = el.getContext('2d')
  g.fillStyle = palette.ink
  g.fillRect(0, 0, el.width, el.height)
  g.fillStyle = palette.paper
  for (const a of map.space.slabs) {
    if (a.y0 !== f * 4 && a.y1 !== f * 4) continue
    g.fillRect(x(a.x0), z(a.z0), (a.x1 - a.x0) * 15, (a.z1 - a.z0) * 15)
  }
  if (!f) g.fillRect(x(163.7), z(192.4), 105, 78)
  g.font = 'bold 72px monospace'
  g.textAlign = 'center'
  g.fillText(deckNames[f], x(141.7), z(193.7))
  g.font = '24px sans-serif'
  g.fillText('西侧回转道', x(141.7), z(197))
  g.fillStyle = palette.ink
  g.fillText(f === 5 ? '下行 →' : '← 上行', x(141.7), z(176.5))
  if (!f) g.fillText('车库', x(166.4), z(195.4))
  for (const o of map.ramp.stations)
    if (floor(o) === f) symbol(g, x(o.x), z(o.z), 17, o.slot ? '车' : '电', palette.cyan)
  for (const q of [...(state.s.remains || []), ...(state.s.pings || [])])
    if (floor(q) === f && map.ramp.contains(q.x, q.z))
      symbol(g, x(q.x), z(q.z), 14, q.danger ? '!' : '×', palette.amber, palette.ink)
  for (const q of [...state.players.filter((q) => q.id !== p.id), p]) {
    if (q.out || floor(q) !== f || !map.ramp.contains(q.x, q.z)) continue
    g.save()
    g.translate(x(q.x), z(q.z))
    g.rotate(-q.yaw)
    symbol(g, 0, 0, 18, '↑', q === p ? palette.red : palette.cyan)
    g.restore()
  }
  const list = ['B1　维修推车', '2F　拆车区', 'RF　屋顶停车场']
    .map((name, i) => '<li>' + name + (state.s.repair > i ? '　✓' : '') + '</li>')
    .join('')
  const team = state.players
    .filter((q) => q.id !== p.id)
    .map(
      (q) =>
        '<div>' +
        esc(q.name) +
        '<em>' +
        (q.out ? '已离开' : map.ramp.contains(q.x, q.z) ? deckNames[floor(q)] : '地下车库') +
        '</em></div>',
    )
    .join('')
  return (
    '<div class="filemark">停车楼　／　35</div><h2>' +
    deckNames[f] +
    ' 回转道</h2><ol>' +
    list +
    '</ol><aside>' +
    team +
    '</aside>'
  )
}
function roadChart(el, state, p) {
  const r = state.s.road
  if (el.width !== 770) el.width = 770
  if (el.height !== 450) el.height = 450
  const g = el.getContext('2d')
  g.fillStyle = '#d5cdb3'
  g.fillRect(0, 0, 770, 450)
  g.font = '21px monospace'
  g.textAlign = 'center'
  g.fillStyle = '#3b423b'
  g.fillText('外 环 公 路　 /　里 程 桩', 385, 70)
  for (let i = 0; i <= 30; ++i) {
    g.fillStyle = '#504e43'
    g.fillRect(55 + i * 22, 208, 2, i % 5 ? 13 : 24)
    if (!(i % 5)) g.fillText(i + ' km', 55 + i * 22, 264)
  }
  g.fillRect(55, 183, 660, 22)
  g.fillStyle = '#cfc8ac'
  for (let i = 0; i < 60; i++) g.fillRect(55 + i * 11, 193, 7, 2)
  const x = 55 + Math.min(r.distance / 1000, 30) * 22
  g.fillStyle = '#943623'
  g.fillRect(x - 3, 148, 6, 68)
  g.fillText('▼', x, 150)
  g.fillText(r.turn ? '隧道　' + Math.floor(r.tunnel) + ' m' : (r.distance / 1000).toFixed(2) + ' km', 385, 353)
  const role =
    !r.driver || p.id === r.driver
      ? `${bindLabel('KeyW')} 加速　${bindLabel('KeyS')} 刹车　${bindLabel('KeyA')} / ${bindLabel('KeyD')} 转向<br>${bindLabel('KeyF')} 点火或切换车灯　${bindLabel('KeyG')} 除雾`
      : `${bindLabel('KeyZ')} 报路　${bindLabel('KeyF')} 除雾<br>停车后按 ${bindLabel('KeyF')} 换人驾驶`
  return (
    '<div class="filemark">外环　／　69</div><h2>行车记录</h2><small>车损　' +
    r.damage +
    ' / 3</small><div class="clues">' +
    role +
    '</div>'
  )
}
export function showMap(el, map, p, state, full, pad, tapes, left) {
  if(state.s.sewer) return sewerChart(el,state,p)
  if(state.s.springs) return springChart(el,state,p)
  if(state.s.garden) return gardenChart(el,state,p)
  if(state.s.karst) return karstChart(el,state,p)
  if(state.s.deep) return deepChart(el,state,p)
  if (state.s.island) return islandChart(el, state, p, map)
  if (state.s.coast) return coastChart(el, state, p, map)
  if (state.s.court) return courtChart(el, state, p, map)
  if (state.s.aerie) return aerieChart(el, state, p, map)
  if (state.s.summit) return summitChart(el, state, p)
  if (state.s.desert) return desertChart(el, state, p)
  if (state.s.airport) return airportChart(el, state, p)
  if (state.s.city) return cityChart(el, state, p)
  if (state.s.town) return townChart(el, state, p)
  if (state.s.farm) return farmChart(el, state, p)
  if (state.s.road && !state.s.road.parked) return roadChart(el, state, p)
  if (map.ramp?.contains(p.x, p.z)) return motorChart(el, map, p, state)
  if (map.shaft) return stairChart(el, map, p, state)
  const current = loc(map, p)
  let bg = planCache.get(map)
  if (!bg || bg.full !== full || (!full && bg.current !== current)) {
    bg = { ...background(map, current, full), current, full }
    planCache.set(map, bg)
  }
  const { x0, y0, x, y, u, w, h, sheet } = bg
  if (el.width !== sheet.width) el.width = sheet.width
  if (el.height !== sheet.height) el.height = sheet.height
  const g = el.getContext('2d')
  g.drawImage(sheet, 0, 0)
  const s = state.s,
    stage = s.stage,
    task = map.zones[stage]?.task,
    f = s.field
  const area = map.zones[current],
    way = area?.next || (!area && map.gates[0])
  const r = full ? 13 : Math.max(14, Math.min(25, u * 0.64))
  if (s.freight) {
    g.save()
    g.lineWidth = Math.max(1.5, u * 0.28)
    g.strokeStyle = '#b5792c'
    g.setLineDash([u * 1.7, u * 0.43])
    g.beginPath()
    for (const pt of line) g.lineTo(x(pt.i), y(pt.j))
    g.stroke()
    g.restore()
    for (const [index, d] of stopMetres.slice(0, -1).entries()) {
      const q = railPoint(d, 1)
      symbol(
        g,
        x(q.x - 0.5),
        y(q.z - 0.5),
        r * 0.83,
        String(index + 1),
        s.freight.stop > index ? '#657261' : palette.cyan,
      )
    }
    if (freightReady(s)) {
      const q = railPoint(s.freight.distance / CELL, 1)
      symbol(g, x(q.x - 0.5), y(q.z - 0.5), r, '货', palette.red)
    }
  }
  if (s.film) {
    g.save()
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = 'bold 17px "Microsoft YaHei",sans-serif'
    for (const room of [...departments, ...annexes, { name: '前台', col: 2, row: 2, index: -1 }]) {
      const [i, j] = officeCentre(room.col, room.row)
      const current = room.index === (s.film.holder ? s.film.site : Math.max(-1, s.film.site - 1))
      const cx = x(i),
        cy = y(j - 9)
      const width = g.measureText(room.name).width + 14
      g.fillStyle = current ? palette.red : palette.shaft
      g.fillRect(cx - width / 2, cy - 12, width, 24)
      g.fillStyle = palette.pale
      g.fillText(room.name, cx, cy)
    }
    g.restore()
    if (s.film.site < 0) {
      for (const o of map.items)
        if (o.kind === 'shift') {
          symbol(g, x(o.i), y(o.j), 10, s.done.includes(o.n) ? '✓' : o.n === 5 ? '闸' : o.n, palette.red)
        }
    } else if (!s.open) {
      const dock = map.items[s.anchor]
      const carrier = state.players.find((q) => q.id === s.film.holder)
      if (!carrier && dock) symbol(g, x(dock.i), y(dock.j), 13, '片', palette.red)
      if (carrier)
        symbol(g, x(carrier.x / CELL - 0.5) + 17, y(carrier.z / CELL - 0.5) - 17, 10, '片', palette.red)
    }
    if (s.open) symbol(g, x(map.exit.i), y(map.exit.j), 13, '出', palette.red)
  } else if (full && !map.l.outdoor && !s.freight) {
    for (const z of map.zones) {
      const k = z.no
      g.fillStyle = k > stage ? '#475044da' : k === stage ? '#db983e63' : '#375b536a'
      g.fillRect(x(z.x), y(z.y), z.span * u, z.span * u)
      const cx = x(z.x + z.span * 0.5),
        cy = y(z.y + z.span * 0.5)
      symbol(
        g,
        cx,
        cy,
        24,
        pad(k + 1),
        k === stage ? '#9f381c' : k < stage ? palette.cyan : '#353b37',
        palette.pale,
        true,
      )
    }
    symbol(
      g,
      x(map.core.w * 0.5 - 1),
      y(map.core.h * 0.5 - 1),
      19,
      '厅',
      stage < 0 ? palette.red : palette.cyan,
    )
  } else
    for (const o of map.items) {
      if (o.kind === 'freight') continue
      if (o.i < x0 || o.i >= x0 + w || o.j < y0 || o.j >= y0 + h || loc(map, o) !== current) continue
      let done = s.done.includes(o.n) || (o.s === 'D' && state.tapes & (1 << map.idx))
      if (o.kind === 'field') done = stage > o.sector || (stage === o.sector && f.used.includes(o.site))
      const [char, c] =
        o.s === 'U'
          ? ['闩', s.open ? palette.cyan : palette.red]
          : o.s === 'X'
            ? [map.idx === 8 ? '梯' : '出', palette.cyan]
            : o.s === 'H'
              ? ['柜', '#53584e']
              : o.s === 'G'
                ? [map.idx === 3 && stage < 0 ? '锁' : '梯', '#194666']
                : o.s === 'D'
                  ? ['带', '#295468']
                  : [o.kind === 'field' ? o.site + 1 : o.n, palette.red]
      if (shortcut(map, s, o)) {
        symbol(g, x(o.i), y(o.j), r, '出', palette.cyan)
        continue
      }
      if (o.id === s.redial || (o.id === s.ringback?.id && s.ringback.end > state.t)) {
        symbol(g, x(o.i), y(o.j), r, '☎', o.id === s.redial ? palette.cyan : palette.red)
        continue
      }
      symbol(g, x(o.i), y(o.j), o.s === 'H' ? r * 0.81 : r, done ? '✓' : char, done ? '#657261' : c)
    }
  if (map.ramp && (full || current === 2)) symbol(g, x(65), y(74), r, '坡', palette.cyan)
  if (!full && map.garage && s.fleet) {
    g.save()
    g.fillStyle = '#823824'
    g.strokeStyle = '#c0ab85'
    g.lineWidth = 1
    for (const b of map.garage.spots)
      if (b.on && b.i >= x0 && b.i < x0 + w && b.j >= y0 && b.j < y0 + h) {
        g.fillRect(x(b.i) - 0.43 * u, y(b.j) - 0.4 * u, u * 1.85, 0.8 * u)
        g.strokeRect(x(b.i) - 0.16 * u, y(b.j) - 0.33 * u, u * 0.89, 0.66 * u)
      }
    g.restore()
  }
  for (const gate of map.gates) {
    if (!full && gate !== way && gate !== area?.gate) continue
    const active = stage >= gate.no
    const next = full ? gate.no === stage : gate === way
    const arrow = gate.dx > 0 ? '→' : gate.dx < 0 ? '←' : gate.dz > 0 ? '↓' : '↑'
    symbol(
      g,
      x(gate.i),
      y(gate.j),
      full ? 13 : r + 1,
      active ? arrow : '闸',
      active ? (next ? '#ffca6d' : '#255754') : '#4c392c',
      next && active ? '#322516' : '#fff4cc',
      true,
    )
  }
  if (full && s.open) {
    symbol(g, x(map.exit.i), y(map.exit.j), 21, map.hatch ? '梯' : '出', palette.cyan)
    if (map.hatch) symbol(g, x(map.hatch.i), y(map.hatch.j), 18, '闩', palette.cyan)
  }
  for (const body of s.remains || []) {
    if (!full && loc(map, body) !== current) continue
    const left = s.drops.filter((item) => item.owner === body.id).length
    symbol(g, x(body.x / CELL - 0.5), y(body.z / CELL - 0.5), r, left ? '物' : '×', palette.red)
  }
  for (const q of state.s.pings) {
    if (q.danger) {
      symbol(g, x(q.x / CELL - 0.5), y(q.z / CELL - 0.5), 18, '!', '#d43f27')
      continue
    }
    g.strokeStyle = '#ff5b25'
    g.lineWidth = 4
    g.beginPath()
    g.arc(x(q.x / CELL - 0.5), y(q.z / CELL - 0.5), r * 1.7, 0, Math.PI * 2)
    g.stroke()
  }
  for (const q of [...state.players.filter((a) => a.id !== p.id), p]) {
    if (q.out) continue
    g.save()
    g.translate(x(q.x / CELL - 0.5), y(q.z / CELL - 0.5))
    g.rotate(-q.yaw)
    g.fillStyle = q.down ? '#b92715' : q === p ? '#ec9132' : q.chased ? '#cf6b27' : '#3bc6b8'
    g.strokeStyle = '#282315'
    g.lineWidth = 3.5
    const a = full ? 19 : r * 1.16
    g.beginPath()
    g.moveTo(0, -a)
    g.lineTo(a * 0.72, a * 0.84)
    g.lineTo(0, a * 0.51)
    g.lineTo(-a * 0.72, a * 0.84)
    g.closePath()
    g.fill()
    g.stroke()
    g.restore()
  }
  if (!full)
    for (const a of map.features.list) {
      if (a.sector !== current) continue
      if (a.kind === 'ward') {
        const shut = map.features.closed[a.j * map.w + a.i]
        g.strokeStyle = shut ? '#812e19' : '#164437'
        g.lineWidth = shut ? 5 : 3
        g.beginPath()
        g.moveTo(x(a.i - 0.45 * a.dz), y(a.j - 0.45 * a.dx))
        g.lineTo(x(a.i + 0.45 * a.dz), y(a.j + 0.45 * a.dx))
        g.stroke()
      } else if (['fold', 'gramophone', 'pipes'].includes(a.kind)) {
        g.fillStyle = '#786239'
        g.font = 'bold ' + Math.round(r * 1.11) + 'px serif'
        g.textAlign = 'center'
        g.fillText(a.kind === 'pipes' ? '≡' : a.kind === 'fold' ? '?' : '♪', x(a.i), y(a.j) + 5)
      }
    }
  const info =
    s.film?.site >= 0
      ? departments
          .slice(Math.max(0, s.film.site - 2), s.film.site + 1)
          .map(
            (room) =>
              '<li><b>' +
              pad(room.index + 1) +
              '</b>' +
              room.name +
              (room.index < s.film.site ? '　✓' : '') +
              '</li>',
          )
          .join('')
      : full && map.zones.length
        ? map.zones
            .map(
              (z) => '<li><b>' + pad(z.no + 1) + '</b>' + z.task.name + (z.no < stage ? '　✓' : '') + '</li>',
            )
            .join('')
        : (!area ? map.l.labels : area.task.labels)
            .map((name, i) => {
              const done = !area
                ? s.done.includes(i + 1)
                : current < stage || (current === stage && f.used.includes(i))
              return '<li><b>' + pad(i + 1) + '</b>' + name + (done ? '　✓' : '') + '</li>'
            })
            .join('')
  // 抄到的设备读数只留在随身图纸上。这张纸不写解法或行动指令。
  const readings = !area
    ? map.idx === 7
      ? s.clocks.map((v, i) => map.l.labels[i] + '　' + v)
      : map.idx === 8
        ? []
        : Object.values(s.clues)
    : current === stage
      ? [task.title]
      : []
  const tones = recording(map, s)
  readings.unshift(reason(map, s))
  if (s.escape && !area) readings.unshift(escapeHint(map, s))
  const heading = map.l.type === 'shift' ? map.l.place : full ? '总平面图' : !area ? '进线厅' : area.task.name
  const team = state.solo
    ? ''
    : state.players
        .map((q) => {
          const scan =
            area && current === stage
              ? area.sites.map((a) => (q.scan & (1 << a.site) ? '●' : '○')).join(' ')
              : ''
          return (
            '<div>' +
            esc(q.name) +
            '<em>' +
            (q.spectator
              ? '遇难'
              : q.out
                ? '已撤离'
                : q.down
                  ? '× ' + Math.ceil(q.down) + 's'
                  : q.chased
                    ? '被追击'
                    : q.id === s.film?.holder
                      ? '携带片盒'
                      : q.visitor
                        ? '—'
                        : scan || Math.round(len(q, p)) + ' m') +
            '</em></div>'
          )
        })
        .join('')
  return (
    '<div class="filemark">市话局　／　' +
    pad(map.l.layer.number) +
    '-' +
    pad(current + 2) +
    '</div>' +
    '<h2>' +
    heading +
    '</h2><small>' +
    map.l.title +
    '</small><ol>' +
    info +
    '</ol>' +
    (readings.length
      ? '<div class="clues">' +
        readings.map((v) => esc(v)).join('<br>') +
        (tones
          ? (map.idx === 0 ? '<br>带底杂音　' + lineCaption(s.nonce) + '<br>' : waveform(tones)) + 'H　重听'
          : '') +
        '</div>'
      : '') +
    (team ? '<aside>' + team + '</aside>' : '') +
    '<div class="filefoot">录音带 ' +
    pad(tapes(state.tapes)) +
    ' / 10</div>'
  )
}
