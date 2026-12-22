import { glassTasks, walks } from './office.js'
import { remnants, remnantSite } from './remnants.js'
import { switchboard, drawers, cot, reservoir } from './workshop-props.js'
import { damagedWall, exposeWall } from './plaster.js'
import { breach, ceilingLoss } from './collapse.js'
import { upperSash } from './overgrowth.js'
import { fanlight, traces } from './daylight.js'
import { contactShade } from './grounding.js'
import { instruments } from './instruments.js'
import { fixture, deskKind } from './placement.js'
import { filingCabinet, looseFiles, hotelLamp, wallDetail, overhead, bookcase } from './interiors.js'
import { theatreStructure } from './theatre.js'
import { garageDeck } from './garage.js'
import { sedan } from './sedan.js'
import { bathe, poolWall } from './baths.js'
import * as T from './vendor/three.module.min.js'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'
import { CELL, center, dirs } from './levels.js'
import { materialSet, random, rgb } from './surfaces.js'

const steel = 0x706e65,
  brass = 0x9f7846,
  iron = 0x353839,
  rubber = 0x171819,
  ivory = 0xc7bd9d,
  red = 0xbb2416,
  darkred = 0x6e1914,
  brown = 0x694535
const hardwareMetals = new Set([steel, brass, iron, 0xad8050, 0x747570, 0x858578])
function hardwareFinish(color, w, h, d) {
  if (hardwareMetals.has(color)) return 'machined'
  if (Math.max(w, h, d) <= 0.21 || [0x1b1c1e, rubber, red, darkred, 0x90543a].includes(color)) return 'bakelite'
  return false
}
const half = CELL / 2
const num = (i) => String(i).padStart(2, '0')
function local(b, x, z, a = 0) {
  const c = Math.cos(a),
    s = Math.sin(a)
  function at(fn) {
    return (u, y, v, w, h, d, col, turn = 0, rz = 0, rx = 0, lit = false, shade = null) =>
      fn(x + c * u + s * v, y, z - s * u + c * v, w, h, d, col, a + turn, rz, rx, lit, shade)
  }
  const rounded = (x, y, z, w, h, d, col, ry, rz, rx, lit, shade) => {
    const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(0.069, Math.min(w, h, d) * 0.28))
    b.mesh(g, x, y, z, 1, 1, 1, col, ry, rz, rx, lit, shade)
    g.dispose()
  }
  return {
    box: at(b.box),
    round: at(rounded),
    cyl: at(b.cyl),
    mesh: (geo, u, y, v, w, h, d, col, ry = 0, rz = 0, rx = 0, lit = false) =>
      b.mesh(geo, x + c * u + s * v, y, z - s * u + c * v, w, h, d, col, a + ry, rz, rx, lit),
    coords: (u, v) => [x + c * u + s * v, z - s * u + c * v],
  }
}
function wire(b, pts, r, color) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)))
  const tube = new T.TubeGeometry(curve, Math.min(100, pts.length * 4), r, 6, false)
  b.mesh(tube, 0, 0, 0, 1, 1, 1, color)
  tube.dispose()
}
export function label(
  text,
  x,
  y,
  z,
  width,
  height,
  angle,
  fg = 0xe8dec4,
  bg = 0x293531,
  scene,
  sub = '',
  opacity = 1,
) {
  if (scene.labels) {
    scene.labels.push([text, x, y, z, width, height, angle, fg, bg, sub, opacity])
    return
  }
  const canvas = document.createElement('canvas')
  const enamel = bg !== null && width > 0.55 && height >= 0.18
  const w = (canvas.width = enamel ? (width > 1.25 ? 896 : 512) : width < 0.12 ? 64 : width < 1 ? 256 : 512),
    h = (canvas.height = Math.max(48, Math.floor((w * height) / width)))
  const c = canvas.getContext('2d')
  const css = (n) => '#' + n.toString(16).padStart(6, '0')
  if (bg !== null) {
    c.fillStyle = css(bg)
    c.fillRect(0, 0, w, h)
    c.strokeStyle = css(fg)
    c.lineWidth = enamel ? w / 350 : 2
    const margin = enamel ? Math.min(w * 0.025, h * 0.077) : 7
    c.strokeRect(margin, margin, w - 2 * margin, h - 2 * margin)
  }
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = css(fg)
  c.font =
    'bold ' +
    Math.min(h * (sub ? 0.43 : 0.61), w / (Math.max(1, text.length) * 0.83)) +
    'px "Microsoft YaHei",sans-serif'
  c.fillText(text, w / 2, h * (sub ? 0.4 : 0.53), w * 0.86)
  if (sub) {
    c.font = 'bold ' + Math.min(34, h * 0.17) + 'px monospace'
    c.fillText(sub, w / 2, h * 0.756, w * 0.86)
  }
  if (enamel) {
    // 局部脱釉和螺丝锈水按牌的位置生成，重新加载分块时痕迹不变。
    const seed = x * 17 + z * 23 + y
    for (let i = 0; i < 360; i++) {
      const u = random(i, seed),
        v = random(i, seed, 1)
      const length = 1 + random(i, seed, 2) ** 6 * 11
      c.fillStyle = i % 3 ? '#2b170d2e' : '#f6e5ce41'
      const edge = i % 5 === 0
      const row = edge ? (i % 2 ? v ** 3 * 8 : h - 1 - v ** 3 * 8) : v * h
      c.fillRect(u * w, row, length, edge ? 2.4 : 1)
    }
    const r = Math.max(2, Math.min(w * 0.0072, h * 0.028))
    for (const px of [w * 0.034, w * 0.966])
      for (const py of [h * 0.155, h * 0.845]) {
        const bleed = c.createLinearGradient(px, py, px, py + r * 6)
        bleed.addColorStop(0, '#6a3719af')
        bleed.addColorStop(1, '#4c230300')
        c.fillStyle = bleed
        c.fillRect(px - r, py, r * 2, r * 6)
        const rim = c.createRadialGradient(px - r * 0.43, py - r * 0.44, 0, px, py, r * 1.67)
        for (const [t, color] of [
          [0, '#faf2d3'],
          [0.47, '#948263'],
          [0.6, '#483728'],
          [0.69, '#140c09'],
          [1, '#22140d00'],
        ])
          rim.addColorStop(t, color)
        c.fillStyle = rim
        c.fillRect(px - 2 * r, py - 2 * r, 4 * r, 4 * r)
        c.save()
        c.translate(px, py)
        c.rotate(random(px, py, seed) * Math.PI)
        c.fillStyle = '#201a15'
        c.fillRect(-0.8 * r, -r * 0.16, r * 1.6, r * 0.32)
        c.restore()
      }
    const edge = c.createLinearGradient(0, 0, 0, h)
    edge.addColorStop(0, '#291f1542')
    edge.addColorStop(0.2, '#291f1500')
    edge.addColorStop(0.79, '#291f1500')
    edge.addColorStop(1, '#261e154d')
    c.fillStyle = edge
    c.fillRect(0, 0, w, h)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const params = { map: tex, transparent: true, opacity, depthWrite: false }
  const m = new T.Mesh(
    new T.PlaneGeometry(width, height),
    enamel
      ? new T.MeshStandardMaterial({
          ...params,
          roughness: 0.57,
          metalness: 0.12,
          emissive: 0xffffff,
          emissiveMap: tex,
          emissiveIntensity: 0.23,
        })
      : new T.MeshBasicMaterial(params),
  )
  m.position.set(x, y, z)
  m.rotation.y = angle
  scene.add(m)
  return m
}
export function dress(b, env, scene) {
  const { h, map, idx } = env,
    [wall, floor, wc, fc] = materialSet(idx, map.episode)
  const wallRgb = rgb(wc),
    floorRgb = rgb(fc),
    ceilRgb = rgb(
      idx === 0
        ? 0xe3cc8b
        : idx === 7 || idx === 8
          ? 0xcab693
          : [1, 3, 6, 9].includes(idx)
            ? 0xbebca9
            : 0xddd9bd,
    )
  const tracked = [],
    glows = []
  const factory = [1, 3, 6, 9].includes(idx)
  if (idx === 2) bathe(b, env, glows)
  for (const { i, j, x, z } of map.paths.concat(map.obstacles)) {
    if (map.episode === 11 && j < 14) {
      for (const [start, end, row, dir] of walks)
        if (j === row && i >= start && i < end) {
          for (const side of [-1, 1]) {
            const edge = z + side * 1.164
            b.box(x, 0.034, edge, CELL - 0.014, 0.068, 0.128, steel, 0, 0, 0, 'machined')
            b.box(x, 0.072, edge, CELL - 0.04, 0.012, 0.058, iron)
            if (i % 4 === 0)
              b.box(x, 0.082, edge, 0.08, 0.009, 0.028, dir < 0 ? 0x90d087 : 0xd18949, 0, 0, 0, true)
          }
          if (i % 10 === 2)
            for (const side of [-1, 1]) {
              b.box(x, 0.006, z + side * 0.18, 0.49, 0.012, 0.038, 0xb19e63, -side * dir * 0.816)
            }
        }
    }
    const area = map.district(i, j)
    const room = map.roomAt(i, j)
    const color = room ? (room.index + idx) % 4 : area && idx !== 0 ? (area.no + idx) % 4 : 0
    const burn = idx === 5 && area?.no >= 1
    const wallShade = burn
      ? wallRgb.map((c, k) => c * [0.87, 0.79, 0.68][k])
      : color === 0
        ? wallRgb
        : wallRgb.map(
            (v, k) =>
              v *
              [
                [1, 1, 1],
                [0.84, 0.91, 0.89],
                [1.04, 0.88, 0.75],
                [0.78, 0.8, 0.83],
              ][color][k],
          )
    const fault = random(i, j, 41),
      loss = breach(env, i, j, fault)
    b.surface(
      1,
      x,
      0,
      z,
      0,
      1,
      0,
      CELL,
      CELL,
      burn ? floorRgb.map((v) => v * 0.677) : floorRgb,
      idx === 0 ? 2.25 : idx === 7 ? 2.74 : 3.85,
      loss,
    )
    if (!env.sky?.[map.w * j + i])
      b.surface(2, x, h, z, 0, -1, 0, CELL, CELL, burn ? ceilRgb.map((v) => v * 0.81) : ceilRgb, 2.6, loss)
    for (const [a, c] of dirs) {
      if (map.at(i + a, j + c) !== '#') continue
      if (idx === 3 && i === 65 && (j === 74 || j === 75) && a === -1) continue
      const px = x + a * half,
        pz = z + c * half,
        rot = Math.atan2(-a, -c)
      const doorway = room?.i === i && room.j === j
      const tools = local(b, px, pz, rot)
      const seed = random(i, j, 111 + a + c * 5)
      const well = env.wells.panes.get(j * map.w + i)
      const windowHere = well && well[0] === a && well[1] === c
      if (windowHere) fanlight(tools, h, idx, seed)
      if (windowHere && idx === 2 && c === -1) upperSash(b, tools, i, j, h, seed)
      if (idx === 2 && c === -1) poolWall(b, tools, i, j, seed)
      const indoors =
        room &&
        room.dx * a + room.dz * c === 0 &&
        map.blank(i, j) &&
        (i - room.i) * room.dx + (j - room.j) * room.dz === Math.min(room.depth, 1 + (room.index % 2))
      const broken = !doorway && damagedWall(env, i, j, a, c, seed, indoors || windowHere)
      const damage = broken ? exposeWall(b, tools, idx, rot, seed) : null
      b.surface(
        0,
        px,
        h / 2,
        pz,
        -a,
        0,
        -c,
        CELL,
        h,
        wallShade,
        idx === 2 ? 2.4 : idx === 1 ? 1.67 : 3.1,
        0,
        damage,
      )
      if (doorway) continue
      if (!broken && (indoors || windowHere || seed > 0.916))
        traces(tools, idx, seed, indoors ? room : null, b, rot)
      if (idx === 2 || windowHere || indoors) continue
      const { box, cyl, coords } = tools
      box(
        0,
        0.07,
        0.023,
        CELL,
        0.14,
        0.046,
        factory ? iron : idx === 4 ? 0x435956 : idx === 0 ? 0x877754 : 0x524130,
      )
      box(0, 0.147, 0.028, CELL, 0.015, 0.054, idx === 0 ? 0x9a865a : steel)
      if (idx === 0 || idx === 7) {
        box(0, 0.094, 0.049, CELL, 0.079, 0.012, idx === 0 ? 0x786344 : 0x624531, 0, 0, 0, 'timber')
        box(0, 0.025, 0.052, CELL, 0.041, 0.023, 0x443927, 0, 0, 0, 'timber')
        box(0, h - 0.074, 0.021, CELL, 0.012, 0.048, 0x786849, 0, 0, 0, 'timber')
      }
      if (!factory) box(0, h - 0.035, 0.018, CELL, 0.07, 0.036, 0x8b7e68)
      if ((idx === 4 && map.episode !== 11) || idx === 7 || idx === 8) {
        box(0, 0.9, 0.033, CELL, 0.105, 0.066, idx === 4 ? 0x60807a : 0x533528)
        box(0, 0.97, 0.038, CELL, 0.025, 0.08, steel)
      }
      if (idx === 8 && a !== 0 && map.blank(i, j)) {
        for (let k = 0; k < 5; k++) box(-1.25 + k * 0.52, h / 2, 0.07, 0.082, h, 0.14, 0x392120)
        box(0, 3, 0.18, 1.5, 0.2, 0.34, 0x9f805a)
      }
      if (factory && c === 0) {
        const side = idx === 2 ? 0.58 : h - 0.5
        for (let k = 0; k < 2; k++)
          cyl(
            0,
            side + k * 0.24,
            0.17,
            0.145,
            CELL,
            0.145,
            k === 0 ? (idx === 6 ? 0x884531 : 0x737b74) : 0x644638,
            0,
            Math.PI / 2,
          )
        if ((j + 2 * i) % 3 === 1) {
          const offset = 0.31 + 0.42 * random(i, j, 27)
          for (let k = 0; k < 2; k++) {
            const y = side + k * 0.24
            for (const u of [-0.028, 0.028])
              cyl(offset + u, y, 0.17, 0.211, 0.039, 0.211, 0x4d4841, 0, Math.PI / 2)
            cyl(offset - 0.19, y, 0.17, 0.149, 0.083, 0.149, k ? 0x8b7750 : 0x687865, 0, Math.PI / 2)
          }
        }
        box(-0.65, side + 0.12, 0.17, 0.065, 0.45, 0.245, iron)
      }
      if (!factory && random(i, j, 10) > 0.81) {
        box(0.79, 0.37, 0.012, 0.115, 0.126, 0.03, ivory)
        for (const u of [0.768, 0.812]) box(u, 0.38, 0.03, 0.013, 0.036, 0.007, iron)
      }
      const roll = random(i, j, a * 37 + c * 14)
      if (broken || wallDetail(tools, map, i, j, a, c, h, roll)) continue
      if (idx === 3 && roll < 0.16 && map.blank(i, j)) {
        const [xx, zz] = coords(0, 0.07)
        label(garageDeck(map, i, j), xx, 1.82, zz, 1.8, 0.8, rot, 0x8a877d, null, scene, '', 0.75)
      }
    }
    if (idx === 2) continue
    // T 型龙骨的下沿比板面低，斜看时能看到真实侧壁。破口使用独立的残框。
    if ((idx === 0 || idx === 4) && !loss) {
      for (let rib = 0; rib < 4; rib++) {
        const offset = rib * 0.65 - 1.3
        b.box(x + offset, h - 0.006, z, 0.019, 0.013, CELL, 0xa69c77, 0, 0, 0, 'machined')
        b.box(x, h - 0.005, z + offset + 0.325, CELL, 0.011, 0.018, 0xafa584, 0, 0, 0, 'machined')
      }
    }
    overhead(b, env, i, j, x, z)
    if (loss) ceilingLoss(b, idx, x, z, h, loss, random(i, j, 238))
    if (factory && i % 3 === 0 && !(map.space && j === 13 && i >= 7 && i <= 17)) {
      for (let k = -1; k <= 1; k++)
        b.cyl(x + 0.88 + k * 0.22, h - 0.31, z, 0.17, CELL, 0.17, k === 1 ? 0x90311a : steel, 0, 0, Math.PI / 2)
      b.box(x + 0.88, h - 0.425, z, 0.87, 0.042, 0.083, iron)
      for (const s of [-1, 1]) b.box(x + 0.88 + s * 0.407, h - 0.215, z, 0.025, 0.43, 0.035, iron)
    }
    if (
      random(i, j, 15) > 0.937 &&
      !factory &&
      map.at(i, j) === '.' &&
      (idx !== 0 || !env.lamps.some((l) => l.i === i && l.j === j))
    ) {
      b.box(x, h - 0.027, z, 0.61, 0.058, 0.6, 0x575952)
      for (let k = 0; k < 9; k++) b.box(x, h - 0.06, z + 0.05 * k - 0.2, 0.54, 0.03, 0.023, 0x232624)
    }
    const site = remnantSite(map, i, j, random(i, j, 14))
    if (site && !loss) {
      const angle = random(i, j, 97) * 1.7 - 0.85
      remnants(local(b, x + site[0], z + site[1], angle), idx, random(i, j, 9))
    }
  }
  // 转角柱子
  for (const o of map.obstacles) {
    const { i, j, x, z, s } = o
    const { box, cyl, round } = local(b, x, z, 0)
    const furnishing = fixture(map.episode === 11 ? 11 : idx, s, i, j)
    if (furnishing) {
      if (furnishing === 'files') filingCabinet(local(b, x, z, 0), i, j, idx, map)
      else if (furnishing === 'library') bookcase(local(b, x, z, 0), i, j, map)
      else if (deskKind(furnishing)) looseFiles(local(b, x, z, 0), i, j, idx, map, furnishing)
      continue
    }
    if (s === 'P') {
      const r = idx === 3 ? 0.48 : idx === 0 ? 0.61 : 0.59
      for (const [dx, dz] of dirs) {
        b.surface(0, x + dx * r, h / 2, z + dz * r, dx, 0, dz, r * 2, h, wallRgb, 3.1)
      }
      if (idx === 2) continue
      box(0, 0.09, 0, 2 * r + 0.065, 0.18, 2 * r + 0.065, idx === 0 ? 0x827453 : iron)
      box(0, h - 0.09, 0, 2 * r + 0.08, 0.18, 2 * r + 0.08, idx === 0 ? 0xad9e7e : steel)
      if (idx === 3) {
        box(0, 1.3, 0, 2 * r + 0.01, 0.23, 2 * r + 0.01, 0xdeb142)
        label(garageDeck(map, i, j), x, 1.8, z + r + 0.015, 0.71, 0.49, 0, 0x9a9686, null, scene)
      }
    }
    if (s === 'R') {
      box(0, 1.174, 0, 2.39, 2.347, idx === 1 ? 1.32 : 1.431, iron)
      for (const side of [-1, 1]) {
        const face = local(b, x, z, side === 1 ? 0 : Math.PI)
        if (idx === 1) switchboard(face, random, i, j + side)
        else drawers(face, random, i, j, side)
      }
    }
    if (s === 'T') {
      box(0, 0.84, 0, 2.22, 0.086, 1.23, brown)
      for (const t of [-1, 1]) box(0.84 * t, 0.42, 0, 0.41, 0.83, 1.14, 0x4a4033)
      round(0.3, 1.18, 0, 0.66, 0.57, 0.59, ivory)
      box(0.3, 1.18, 0.31, 0.56, 0.46, 0.03, rubber)
      box(0.3, 1.18, 0.334, 0.49, 0.395, 0.025, 0x1a2623)
      box(0.3, 0.91, 0.458, 0.64, 0.048, 0.26, 0xa49f86)
      for (let k = 0; k < 4; k++)
        box(-0.73, 0.91 + k * 0.042, -0.12, 0.35, 0.04, 0.44, k % 2 ? brown : ivory, 0.04 * k)
    }
    if (s === 'B') cot(local(b, x, z), idx === 7, random(i, j, 52))
    if (s === 'O' && idx !== 2) reservoir(local(b, x, z), i, j, h, random(i, j, 33))
    if (s === 'A' && (idx !== 8 || i >= map.core.w - 1)) {
      for (const dx of [-0.82, 0, 0.82]) {
        box(dx, 0.38, 0, 0.68, 0.18, 0.68, 0x80251d)
        box(dx, 0.79, 0.37, 0.68, 0.9, 0.19, 0x70231e, 0, 0, 0.1)
        box(dx, 0.19, 0, 0.49, 0.38, 0.39, rubber)
        box(dx + 0.35, 0.65, 0, 0.092, 0.08, 0.79, brown)
      }
    }
    if (s === 'K' && map.at(i - 1, j) !== 'K') {
      const color = random(i, j) > 0.5 ? 0x3f494e : 0x806f61
      sedan(b, x + 1.3, z, color)
    }
  }
  for (const l of env.lamps) {
    if (idx === 2 || idx === 9) continue
    const { x, z, red: em, off } = l
    if (idx === 7) {
      hotelLamp(local(b, x, z), h, l, glows)
      continue
    }
    if (idx === 8) {
      const far = l.i < map.core.w - 1
      const mid = far && l.i > 5 && l.i < 17 && l.j >= 3 && l.j < 23
      b.cyl(x, h - 0.114, z, 0.441, 0.226, 0.441, mid ? iron : brass)
      b.cyl(x, h - 0.231, z, 0.37, 0.025, 0.37, off ? iron : mid ? 0xeaa16a : 0xffdc9d, 0, 0, 0, !off)
      if (!off) glows.push([x, h - 0.28, z, 0xffbd74, 1.63, mid ? 0.165 : 0.282])
      continue
    }
    const y = h - (factory && !(map.space && l.j === 13 && l.i >= 7 && l.i <= 17) ? 0.27 : 0.052)
    const { box } = local(b, x, z, 0)
    if (idx === 0) {
      // 薄边嵌入式灯盘，三条乳白扩散罩和两道细隔片。
      box(0, h - 0.026, 0, 1.3, 0.05, 0.65, 0xada58b)
      box(0, h - 0.052, 0, 1.246, 0.012, 0.596, 0x796f54)
      for (let k = -1; k <= 1; k++)
        box(
          0,
          h - 0.061,
          k * 0.185,
          1.205,
          0.016,
          0.177,
          off ? 0xb0a985 : 0xfffbe2,
          0,
          0,
          0,
          off ? false : 'prism',
        )
      for (const d of [-1, 1]) {
        box(d * 0.617, h - 0.059, 0, 0.023, 0.041, 0.589, 0x807963)
        box(0, h - 0.069, d * 0.093, 1.215, 0.016, 0.009, 0x978863)
      }
      if (!off) glows.push([x, h - 0.11, z, 0xfff6cf, 1.73, 0.126])
      continue
    }
    if (factory) for (const a of [-0.51, 0.51]) box(a, h - 0.12, 0, 0.021, 0.24, 0.021, iron)
    box(0, y, 0, 1.31, 0.094, 0.637, 0x858379)
    box(0, y - 0.052, 0, 1.254, 0.027, 0.579, 0x3b3b36)
    const lit = em ? 0xffae76 : l.fluorescent || idx === 1 || idx === 4 ? 0xecfff9 : 0xfff9de
    box(0, y - 0.073, 0, 1.221, 0.02, 0.532, off ? 0x707469 : em ? 0xf84924 : 0xffedc3, 0, 0, 0, !off)
    for (let k = -1; k <= 1; k++)
      box(0, y - 0.09, k * 0.17, 1.2, 0.024, 0.122, off ? steel : lit, 0, 0, 0, off ? false : 'prism')
    for (const a of [-1, 1]) {
      box(a * 0.606, y - 0.082, 0, 0.036, 0.066, 0.556, 0x605c50)
      box(0, y - 0.11, a * 0.087, 1.179, 0.035, 0.013, 0x878574)
    }
    if (factory) for (let k = -3; k <= 3; k++) box(k * 0.16, y - 0.127, 0, 0.009, 0.032, 0.541, 0x62635e)
    if (!off)
      glows.push([
        x,
        y - 0.205,
        z,
        em ? 0xf79260 : idx === 4 || idx === 1 || idx === 2 ? 0xe1f7da : 0xffedc6,
        2.32,
        0.38,
      ])
  }
  // 各层的固定地标。从入口就能认出不同的楼层，标牌也和地图上的地点一一对应。
  function sign(i, j, y, width, text, sub, face = 0x304341) {
    const x = center(i),
      z = j * CELL
    b.box(x, y, z, width + 0.08, 0.58, 0.13, iron)
    for (const dx of [-1, 1]) b.box(x + dx * width * 0.38, (h + y) / 2, z, 0.022, h - y, 0.022, steel)
    label(text, x, y, z + 0.069, width, 0.522, 0, 0xe0d5b1, face, scene, sub, 0.91)
  }
  if (map.landmarks && map.l.type !== 'shift') {
    if (idx === 1) {
      sign(9, 8, 2.65, 2.18, '主配线架　↑', 'M D F   /   02')
      for (let j = 0; j < 6; j++) {
        const dz = center(9) + j * 0.083
        wire(
          b,
          [
            [center(9) - 1.33, 2.72, dz],
            [center(9) - 0.94, 2.47 + j * 0.042, dz],
            [center(9), 2.23 + j * 0.09, dz + 0.36],
            [center(9) + 1.31, 2.88, dz],
          ],
          0.016,
          j % 2 ? rubber : darkred,
        )
      }
    }
    if (idx === 3) {
      sign(11, 11, 2.48, 3.1, '←　甲区　　乙区　→', 'B 2    /    P A R K I N G', 0x233137)
      for (let i = 0; i < 4; i++) {
        const x = center(11),
          z = center(12 - i * 3)
        b.box(x, 0.012, z, 0.13, 0.008, 1.22, 0xa99b77)
        for (const s of [-1, 1]) b.box(x + s * 0.159, 0.012, z - 0.44, 0.13, 0.008, 0.57, 0xa99b77, s * 0.74)
      }
    }
    if (idx === 4) {
      const x = center(10),
        z = 11 * CELL
      b.box(x, 1.71, z + 0.041, 2.39, 0.69, 0.082, 0x325b52)
      b.box(x - 0.86, 1.71, z + 0.094, 0.39, 0.12, 0.021, ivory)
      b.box(x - 0.86, 1.71, z + 0.094, 0.12, 0.39, 0.021, ivory)
      label(
        '夜 间 急 诊',
        x + 0.215,
        1.71,
        z + 0.101,
        1.65,
        0.53,
        0,
        0xd2ddca,
        null,
        scene,
        'N I G H T   C L I N I C',
      )
    }
    if (idx === 5) {
      sign(11, 12, 2.47, 2.08, '录 音 档 案', '1 9 9 0  —  1 9 9 8', 0x49362a)
      for (const o of map.landmarkObstacles || map.obstacles)
        if (o.s === 'R' && o.i % 4 === 2) {
          label('库 ' + num(o.j), o.x, 2.04, o.z + 0.636, 0.54, 0.22, 0, 0xc6b38e, 0x3f3023, scene)
        }
    }
    if (idx === 6) {
      const x = center(1),
        z = 11 * CELL
      label('危　险', x, 1.69, z + 0.091, 1.04, 0.49, 0, 0xdbc997, 0x751a0f, scene, 'HIGH VOLTAGE')
      for (let j = 0; j < 11; j++)
        b.box(x - 1 + j * 0.2, 0.84, z + 0.09, 0.099, 0.38, 0.012, j % 2 ? 0xe29829 : rubber, 0, -0.4)
    }
    if (idx === 7) {
      const x = center(11),
        z = CELL * 13
      b.box(x, 1.72, z + 0.035, 2.28, 0.89, 0.07, 0x744724)
      label(
        '邮 电 招 待 所',
        x,
        1.72,
        z + 0.077,
        2.18,
        0.81,
        0,
        0xeac891,
        0x49261f,
        scene,
        '←  301     /     302  ·  303  →',
      )
      for (const d of [-1, 1]) {
        const xx = x + d * 1.87
        b.box(xx, 1.7, z + 0.08, 0.19, 0.45, 0.16, brown)
        b.cyl(xx, 1.91, z + 0.25, 0.49, 0.32, 0.49, 0xdeb279, 0, 0, 0, true)
        b.cyl(xx, 1.74, z + 0.25, 0.49, 0.027, 0.49, brown)
        glows.push([xx, 1.94, z + 0.53, 0xffb057, 1.6, 0.51])
      }
    }
    if (idx === 8) theatreStructure(b, h, scene, glows, label)
    if (idx === 9) {
      for (let j = 3; j <= 15; j += 3) {
        const x = center(11),
          z = center(j)
        for (const side of [-1, 1]) {
          b.box(x + 1.27 * side, h - 0.075, z + 0.332, 0.191, 0.148, 0.944, 0x534d3f)
          b.box(x + 1.27 * side, h - 0.162, z + 0.332, 0.144, 0.038, 0.929, 0x252621)
          for (let k = 0; k < 6; k++) {
            b.cyl(x + 1.263 * side, h - 0.195, z + 0.13 * k, 0.094, 0.087, 0.094, 0x423934)
            b.cyl(x + 1.263 * side, h - 0.239, z + 0.13 * k, 0.081, 0.023, 0.081, 0x8d795c)
          }
        }
        for (let k = 0; k < 6; k++) {
          const dz = z + 0.13 * k,
            depth = 2.39 + random(j, k) * 0.65
          wire(
            b,
            [
              [x - 1.263, h - 0.233, dz],
              [x - 0.8, depth + 0.19, dz + 0.2],
              [x + 0.21, depth, dz - 0.18],
              [x + 1.263, h - 0.233, dz],
            ],
            0.026,
            k === 2 ? 0x812218 : rubber,
          )
        }
      }
      sign(11, 11, 2.13, 2.02, '零 号 总 机', '0 0 : 1 7 : 0 0', 0x612016)
    }
  }
  for (const sign of map.markers || []) {
    if (idx === 2 || idx === 9) continue
    const { i, j, zone, name, style } = sign
    const x = center(i),
      z = center(j)
    const num = String(zone + 1).padStart(2, '0')
    const side = (i + j) % 3 === 0 ? Math.PI / 2 : 0
    const y = Math.min(h - 0.43, 2.57)
    const { box, cyl, coords } = local(b, x, z, side)
    const paint = idx === 0 ? 0x776444 : [0x4c6456, 0x813427, 0x484d52, 0x645a39][(idx + zone) % 4]
    for (const t of [-1, 1]) {
      box(t * 0.69, (y + h) / 2, 0, 0.022, h - y, 0.022, iron)
      const [xx, zz] = coords(0, t * 0.053)
      label(num + '   ' + name, xx, y, zz, 1.86, 0.385, side + (t === 1 ? 0 : Math.PI), 0xebdfba, paint, scene)
    }
    box(0, y, 0, 1.93, 0.46, 0.1, iron)
    if (['ward', 'counter', 'office', 'cells'].includes(style)) {
      box(0, y - 0.244, 0, 1.88, 0.026, 0.12, 0x97865a)
      for (let k = 0; k < 5; k++) box(0.53 + k * 0.061, y + 0.23, 0, 0.027, 0.035, 0.07, rubber)
    } else {
      for (let k = -1; k < 2; k++) cyl(0.76 * k, h - 0.23, 0, 0.055, 0.37, 0.055, steel)
    }
  }
  for (const o of map.items) {
    if (o.kind === 'isolator' || o.kind === 'hatch' || (o.kind === 'exit' && map.episode === 0)) continue
    const fixture = local(b, o.x, o.z, o.rot)
    const { coords } = fixture
    // 仪表、电话和播放器按零件分配底材，显示屏、灯泡和手工指定的材质优先。
    const component =
      (fn) =>
      (u, y, v, w, h, d, color, turn = 0, rz = 0, rx = 0, finish, shade) =>
        fn(u, y, v, w, h, d, color, turn, rz, rx, finish || hardwareFinish(color, w, h, d), shade)
    const box = component(fixture.box),
      cyl = component(fixture.cyl),
      round = component(fixture.round)
    const tag = (txt, y, v, w, d, fg, bg, sub = '') => {
      const [x, z] = coords(0, v)
      if (bg !== null && w > 0.4) {
        const [sx, sz] = coords(0, v - 0.006)
        contactShade(scene, sx, y - 0.012, sz, w * 1.42, d * 1.59, 0.36, o.rot)
      }
      return label(txt, x, y, z, w, d, o.rot, fg, bg, scene, sub)
    }
    const cable = (pts, r, col) =>
      wire(
        b,
        pts.map(([u, y, v]) => {
          const [x, z] = coords(u, v)
          return [x, y, z]
        }),
        r,
        col,
      )
    if (o.free) box(0, 1.2, -0.15, 1.39, 2.4, 0.26, steel)
    let t = { o }
    tracked.push(t)
    if(o.kind==='freight'){
      box(0,1.24,.17,.28,.26,.15,steel)
      for(const x of [-.1,.1])for(const y of [1.145,1.335])round(x,y,.255,.014,.014,.011,iron)
      tag(o.label,1.88,.08,1.08,.248,ivory,iron)
      continue
    }
    if (o.kind === 'exit' || o.kind === 'hub') {
      const guest = idx === 7 || idx === 8
      const hardware = guest ? brass : steel
      const enamel = [
        0x83785e, 0x60776e, 0x648584, 0x645f55, 0x92a9a1, 0x727065, 0x675a4b, 0x754939, 0x664539, 0x494c48,
      ][idx]
      const finish = guest ? 'timber' : 'machined'
      box(0, 1.18, 0, 1.67, 2.36, 0.25, iron)
      for (const u of [-0.362, 0.362]) {
        const side = Math.sign(u)
        box(u, 1.117, 0.137, 0.712, 2.22, 0.079, enamel, 0, 0, 0, finish)
        box(u, 1.13, 0.18, 0.63, 2.11, 0.02, enamel, 0, 0, 0, finish)
        box(u, 1.64, 0.203, 0.344, 0.47, 0.057, hardware)
        box(u, 1.64, 0.234, 0.305, 0.433, 0.016, rubber)
        // 嵌条的四条内边压住玻璃，玻璃与密封圈相差两毫米。
        for (const sign of [-1, 1]) {
          box(u + sign * 0.161, 1.64, 0.238, 0.014, 0.457, 0.018, hardware)
          box(u, 1.64 + sign * 0.225, 0.238, 0.314, 0.012, 0.018, hardware)
          for (const y of [1.435, 1.64, 1.845])
            cyl(u + sign * 0.161, y, 0.248, 0.008, 0.003, 0.008, iron, 0, 0, Math.PI / 2)
          round(u + sign * 0.259, 1.015, 0.221, 0.076, 0.115, 0.084, iron)
        }
        round(u, 1.02, 0.273, 0.598, 0.061, 0.051, hardware)
        for (const y of [0.33, 1.09, 1.98]) {
          box(side * 0.708, y, 0.184, 0.061, 0.122, 0.018, hardware)
          cyl(side * 0.723, y, 0.205, 0.029, 0.137, 0.029, hardware)
        }
        box(u, 0.197, 0.194, 0.615, 0.218, 0.009, hardware)
        for (const sign of [-1, 1])
          for (const y of [0.105, 0.29])
            cyl(u + sign * 0.29, y, 0.201, 0.011, 0.004, 0.011, iron, 0, 0, Math.PI / 2)
      }
      if (o.kind === 'hub') {
        box(0, 2.52, 0.044, 1.23, 0.32, 0.16, iron)
        tag(idx === 3 ? '门 禁  /  电 梯' : '值 班 电 梯', 2.52, 0.135, 1.15, 0.27, 0xceffda, 0x106049)
      }
      round(0.938, 1.32, 0.009, 0.25, 0.42, 0.16, iron)
      box(0.938, 1.32, 0.094, 0.217, 0.386, 0.014, steel)
      box(0.938, 1.45, 0.105, 0.166, 0.079, 0.017, rubber)
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 3; i++) {
          const x = 0.88 + i * 0.059,
            y = 1.185 + j * 0.061
          round(x, y, 0.108, 0.051, 0.047, 0.016, rubber)
          round(x, y, 0.119, 0.042, 0.036, 0.016, ivory)
        }
      t.led = coords(0.94, 0.127)
      t.y = 1.45
      continue
    }
    if (o.kind === 'hide') {
      const [x, z] = coords(0, 0.213)
      contactShade(scene, x, 0.006, z, 1.47, 1.04, 0.53, o.rot, true)
      box(0, 1.064, 0.166, 0.85, 2.125, 0.58, idx === 0 ? 0x716349 : 0x50584c)
      box(0, 1.074, 0.47, 0.775, 2.02, 0.048, idx === 0 ? 0x958866 : 0x838b77)
      for (let i = 0; i < 6; i++) box(0, 1.65 + i * 0.052, 0.51, 0.47, 0.025, 0.04, rubber)
      box(-0.286, 1.07, 0.528, 0.049, 0.24, 0.09, steel)
      tag('更 衣 柜', 1.38, 0.51, 0.48, 0.16, 0xddd9bc, iron)
      continue
    }
    if (o.kind === 'film' && !glassTasks.has(o.task)) {
      const { task, slot } = o
      const desk = ['load','wash','radio','reel','departure'].includes(task)
      if (desk) {
        if(task==='wash'){
          // Darkroom trays are enamel-lined with a separate wet centre.
          box(0,.8,.38,1.1,.024,.53,0x404139)
          for(const z of [.123,.636])box(0,.854,z,1.1,.1,.019,0xafa897)
          for(const x of [-.54,.54])box(x,.854,.38,.02,.1,.5,0xafa897)
          box(0,.874,.38,1.06,.009,.49,[0x586f6c,0x503722,0x827860][slot],0,0,0,'machined')
          box(.04,.88,.39,.33,.006,.24,0xbeb9a4,.18)
          t.print=new T.Mesh(new T.PlaneGeometry(.30,.208),new T.ShaderMaterial({
            uniforms:{photo:{value:null},contrast:{value:0}},
            vertexShader:`varying vec2 st;
              void main(){st=vec2(1.-uv.x,uv.y*.76+.16);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
            fragmentShader:`varying vec2 st;
              uniform sampler2D photo;uniform float contrast;
              void main(){
                float luma=dot(texture2D(photo,st).rgb,vec3(.27,.68,.05));
                gl_FragColor=vec4(vec3(.69,.48,.31)*mix(.62,smoothstep(.003,.29,luma),contrast),1.);
              }`
          }))
          t.print.position.set(o.x+.04,.886,o.z+.39)
          t.print.rotation.set(-Math.PI/2,.18,0,'YXZ')
          t.print.visible=false
          scene.add(t.print)
        }
        if(task==='load'&&slot===1){
          box(0,.5,.65,.71,.24,.15,iron)
          box(0,.5,.73,.56,.063,.018,rubber)
        }
      }
      if(task==='radio'||task==='reel'){
        const dot = new T.Mesh(new T.SphereGeometry(.031,16,10),new T.MeshStandardMaterial({color:0x352e21}))
        dot.position.set(o.x,1.46,o.z+.036)
        scene.add(dot)
        t.pilot=dot
      }
      if (task==='files'){
        box(0,1.46,.7,.43,.123,.028,iron)
        tag(o.label,1.46,.718,.399,.106,ivory,iron)
        for(const y of [.56,1.14])for(const x of [-.21,.065,.268]){
          box(x,y,.37,.175,.33,.29,0x796b52,.025*x)
          box(x,y,.52,.135,.058,.01,ivory)
        }
      }else if(task==='wash') tag(o.label,.851,.65,.352,.072,ivory,0x5a2d23)
      else if(task==='radio') tag(o.label,1.35,.035,.32,.088,iron,ivory)
      else if(!desk)tag(o.label,1.65,.045,.56,.139,ivory,iron)
      continue
    }
    if (o.kind === 'shift' || o.kind === 'film') {
      // 现场装置的固定部分仍走场景批处理。只让变化的封条、货箱、玻璃与百叶帘单独绘制。
      const frame = new T.Group()
      frame.position.set(o.x, 0, o.z)
      frame.rotation.y = o.rot
      scene.add(frame)
      const slab = (group, x, y, z, w, h, d, col, emissive = 0) => {
        const m = new T.Mesh(
          new T.BoxGeometry(w, h, d),
          new T.MeshStandardMaterial({ color: col, roughness: 0.49, metalness: 0.21, emissive }),
        )
        m.position.set(x, y, z)
        m.castShadow = m.receiveShadow = true
        group.add(m)
        return m
      }
      if (map.episode === 10 && o.n <= 3) {
        const crate = (t.crate = new T.Group())
        frame.add(crate)
        box(0, 0.058, 0.159, 1.03, 0.11, 0.59, iron)
        for (let k = 0; k < 6; k++)
          slab(crate, 0, 0.17 + k * 0.111, 0.147, 0.89, 0.106, 0.49, k % 2 ? 0x775233 : 0x66482e)
        for (const x of [-0.32, 0.32]) slab(crate, x, 0.459, 0.149, 0.049, 0.69, 0.51, 0x46443f)
        slab(crate, 0, 0.705, 0.406, 0.256, 0.19, 0.012, 0xb78242, 0x472a09)
        label('封　存', 0, 0.704, 0.414, 0.221, 0.104, 0, 0x2a2216, 0xc0985e, crate)
        tag(o.label, 1.39, 0.015, 0.85, 0.257, ivory, iron)
        continue
      }
      if (map.episode === 11 && o.n <= 4) {
        t.pane = slab(frame, 0, 1.59, 0, 1.89, 1.81, 0.056, 0x172127)
        for (const x of [-0.965, 0.35, 0.965]) box(x, 1.59, 0.048, 0.06, 1.88, 0.132, steel)
        for (const y of [0.66, 1.97, 2.52]) box(0, y, 0.056, 2, 0.062, 0.116, steel)
        box(0, 0.585, 0.083, 2.14, 0.11, 0.325, ivory)
        t.blind = slab(frame, 0, 2.5, 0.138, 1.99, 1.87, 0.037, 0x454a41)
        t.blind.scale.y = 0.02
        for (let i = 0; i < 18; i++) box(0, 2.54 + i * 0.008, 0.168, 2, 0.007, 0.061, iron)
        if (o.task === 'glass') {
          t.plates = ['甲', '乙', '丙'].map((letter) => {
            const sheet = label(
              '原片　' + letter + '柜',
              -1.47,
              2.16,
              2.65,
              1.6,
              0.44,
              Math.PI,
              0x2c2621,
              0xebe2bd,
              frame,
            )
            sheet.scale.x = -1
            sheet.visible = false
            return sheet
          })
        }
        if (o.task === 'screen') {
          for (const edge of [-1, 1]) {
            box(-0.6 + edge * 0.196, 1.055, 0.041, 0.008, 0.37, 0.01, brass)
            box(-0.6, 1.055 + edge * 0.185, 0.041, 0.4, 0.009, 0.01, brass)
          }
          t.crosshair = label('＋', -0.6, 1.055, 1.94, 0.34, 0.34, Math.PI, 0xffdbaa, null, frame)
          t.crosshair.visible = false
        }
        tag(o.label, 0.48, 0.092, 0.67, 0.162, ivory, iron)
        continue
      }
      if (map.episode === 10) {
        box(0, 2.32, 0, 0.87, 0.32, 0.29, iron)
        t.lamp = slab(frame, 0, 2.32, 0.161, 0.79, 0.211, 0.081, 0x6b7769)
      }
    }
    const zone = o.kind === 'field' ? map.zones[o.sector] : null
    const role = zone?.task.type
    const phone = role === 'ring' || o.kind === 'phone' || o.kind === 'final'
    const tape = o.kind === 'tape' || o.kind === 'reverse' || (o.kind === 'melody' && o.n === 1)
    // 灯盘在设备外壳与背墙之间形成的短软影。沿局部墙面坐标绘制，可以贴合朝向不同的装置。
    const contact = (dx, y, w, h, alpha) => {
      const [x, z] = coords(dx, -0.109)
      contactShade(scene, x, y, z, w, h, alpha, o.rot)
    }
    contact(0.044, 1.28, phone ? 0.83 : 1.07, tape ? 0.81 : 1.085, 0.68)
    if (phone) contact(-0.185, 0.49, 0.32, 0.56, 0.56)
    if (instruments(role, t, scene, { box, cyl, round, cable, coords, tag }, zone?.task)) {
      // 现场设备沿用墙牌和灯座。
    } else if (phone) {
      const col = idx === 0 ? 0x90543a : red
      round(0, 1.39, -0.043, 0.47, 0.69, 0.169, idx === 0 ? 0x5b392a : darkred)
      round(0, 1.41, 0.055, 0.44, 0.62, 0.134, col)
      round(0.049, 1.396, 0.126, 0.219, 0.28, 0.029, iron)
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 4; j++) {
          const u = -0.013 + i * 0.063,
            y = 1.305 + j * 0.061
          round(u, y, 0.159, 0.048, 0.044, 0.036, 0xdbc590)
          const [x, z] = coords(u, 0.179)
          label('123456789*0#'[(3 - j) * 3 + i], x, y, z, 0.037, 0.038, o.rot, 0x2f271a, null, scene)
        }
      for (const s of [-1, 1])
        for (const k of [-1, 1]) {
          cyl(s * 0.181, 1.41 + k * 0.24, 0.122, 0.013, 0.009, 0.013, steel, 0, 0, Math.PI / 2)
          box(s * 0.181, 1.41 + k * 0.24, 0.128, 0.011, 0.002, 0.003, rubber, 0, s * 0.6)
        }
      tag('P.T.T.   MODEL  78', 1.186, 0.125, 0.234, 0.046, 0x413222, 0xb59968)
      for (let j = 0; j < 5; j++) box(0.04, 1.581 + 0.017 * j, 0.127, 0.207, 0.009, 0.017, darkred)
      for (const y of [1.52, 1.63]) box(-0.16, y, 0.157, 0.094, 0.041, 0.126, col)
      const cord = [[-0.17, 1.15, 0.044]]
      for (let k = 0; k < 48; k++)
        cord.push([-0.18 + 0.016 * Math.sin(k * 2), 1.13 - 0.009 * k, 0.129 + 0.016 * Math.cos(k * 2)])
      cord.push([-0.214, 0.63, 0.142], [-0.23, 0.7, 0.147])
      cable(cord, 0.011, rubber)
      round(-0.236, 0.544, 0.167, 0.088, 0.348, 0.087, col, 0, -0.15)
      for (const side of [-1, 1]) {
        cyl(-0.236 + side * 0.023, 0.544 + side * 0.14, 0.211, 0.14, 0.125, 0.14, col, 0, 0, Math.PI / 2)
        cyl(-0.236 + side * 0.023, 0.544 + side * 0.14, 0.279, 0.109, 0.02, 0.109, darkred, 0, 0, Math.PI / 2)
        for (let k = 0; k < 9; k++) {
          const a = (k * Math.PI * 2) / 9
          cyl(
            -0.236 + side * 0.023 + Math.cos(a) * 0.033,
            0.544 + side * 0.14 + Math.sin(a) * 0.033,
            0.29,
            0.009,
            0.004,
            0.009,
            rubber,
            0,
            0,
            Math.PI / 2,
          )
        }
      }
    } else if (o.kind === 'valve') {
      cyl(0, h * 0.5, 0.003, 0.22, h, 0.22, steel)
      cyl(0, 1.31, 0.1, 0.29, 0.39, 0.29, iron, 0, 0, Math.PI / 2)
      const ring = []
      for (let i = 0; i <= 20; i++)
        ring.push([Math.cos((i * Math.PI) / 10) * 0.346, 1.31 + Math.sin((i * Math.PI) / 10) * 0.346, 0.32])
      cable(ring, 0.037, red)
      for (let i = 0; i < 3; i++) box(0, 1.31, 0.322, 0.65, 0.04, 0.04, red, 0, (i * Math.PI) / 3)
    } else if (o.kind === 'clock') {
      const dial = local(b, o.x, o.z, o.rot)
      const rim = new T.CylinderGeometry(0.5, 0.5, 1, 96)
      dial.mesh(rim, 0, 1.39, 0.02, 0.76, 0.16, 0.76, brown, 0, 0, Math.PI / 2, 'timber')
      dial.mesh(rim, 0, 1.39, 0.106, 0.668, 0.021, 0.668, ivory, 0, 0, Math.PI / 2, 'card')
      dial.mesh(rim, 0, 1.39, 0.164, 0.036, 0.026, 0.036, brass, 0, 0, Math.PI / 2, 'machined')
      rim.dispose()
      const bezel = new T.TorusGeometry(0.341, 0.009, 10, 96)
      dial.mesh(bezel, 0, 1.39, 0.111, 1, 1, 1, brass, 0, 0, 0, 'machined')
      bezel.dispose()
      for (let k = 0; k < 60; k++) {
        if (k % 5 === 0) continue
        const angle = (k * Math.PI) / 30
        box(Math.cos(angle) * 0.31, 1.39 + Math.sin(angle) * 0.31, 0.123, 0.013, 0.004, 0.003, rubber, 0, angle)
      }
      for (let k = 0; k < 12; k++)
        box(
          Math.cos((k * Math.PI) / 6) * 0.295,
          1.39 + Math.sin((k * Math.PI) / 6) * 0.295,
          0.123,
          0.05,
          0.012,
          0.012,
          rubber,
          0,
          (k * Math.PI) / 6,
        )
      box(0, 1.539, 0.14, 0.013, 0.28, 0.018, iron)
      const [x, z] = coords(0, 0.16)
      t.hand = new T.Group()
      const hand = new T.Mesh(
        new T.BoxGeometry(0.032, 0.216, 0.017),
        new T.MeshBasicMaterial({ color: 0x40140f }),
      )
      hand.position.y = 0.098
      t.hand.add(hand)
      t.hand.position.set(x, 1.39, z)
      t.hand.rotation.order = 'YXZ'
      t.hand.rotation.y = o.rot
      scene.add(t.hand)
    } else if (tape) {
      round(0, 1.38, 0, 0.59, 0.435, 0.207, rubber)
      box(0, 1.39, 0.104, 0.55, 0.386, 0.023, 0x77786d)
      box(0, 1.437, 0.125, 0.39, 0.197, 0.027, iron)
      for (const t of [-0.1, 0.1]) {
        cyl(t, 1.44, 0.15, 0.16, 0.036, 0.16, ivory, 0, 0, Math.PI / 2)
        cyl(t, 1.44, 0.175, 0.067, 0.036, 0.067, rubber, 0, 0, Math.PI / 2)
      }
      for (let k = 0; k < 6; k++)
        box(-0.188 + k * 0.075, 1.253, 0.14, 0.064, 0.061, 0.06, k === 0 ? red : ivory)
    } else {
      round(0, 1.364, -0.021, 0.695, 0.799, 0.203, iron)
      for (const side of [-1, 1])
        for (const y of [1.037, 1.697]) {
          cyl(side * 0.279, y, 0.128, 0.026, 0.012, 0.026, steel, 0, 0, Math.PI / 2)
          box(side * 0.279, y, 0.134, 0.017, 0.003, 0.002, rubber, 0, y * side * 3.6)
        }
      box(0, 1.364, 0.095, 0.629, 0.745, 0.05, o.kind === 'nurse' ? ivory : steel)
      box(0, 1.55, 0.13, 0.457, 0.162, 0.035, rubber)
      for (let k = 0; k < 4; k++) {
        box(-0.18 + k * 0.12, 1.24, 0.158, 0.089, 0.186, 0.06, iron)
        const x = -0.18 + k * 0.12
        round(x, 1.24, 0.202, 0.061, 0.119, 0.053, k === 0 ? red : ivory, 0, 0, -0.34)
        for (let f = -2; f <= 2; f++)
          box(
            x,
            1.217 + f * 0.009,
            0.238 - f * 0.0032,
            0.049,
            0.0022,
            0.004,
            k === 0 ? darkred : 0x85775c,
            0,
            0,
            -0.34,
          )
        box(x, 1.311, 0.19, 0.028, 0.002, 0.003, 0xae9e82)
        box(x, 1.169, 0.19, 0.006, 0.006, 0.003, 0x998870)
      }
      cyl(0, 2.21, -0.044, 0.056, 1.4, 0.056, steel)
      if (idx === 5 || idx === 1 || idx === 6)
        cable(
          [
            [0, 0.99, 0],
            [0, 0.64, 0.055],
            [-0.16, 0.1, 0.19],
            [-0.62, 0.021, 0.3],
            [-0.9, 0.017, 0.73],
            [-1.16, 0.016, 0.007],
          ],
          0.019,
          rubber,
        )
    }
    if (role !== 'knock') {
      box(0, 1.955, -0.085, 0.838, 0.246, 0.072, iron)
      tag(
        o.label,
        1.955,
        -0.045,
        0.82,
        0.231,
        idx === 0 ? 0xd8c79e : 0xf6e6ba,
        idx === 0 ? 0x624936 : o.kind === 'tape' ? 0x62381c : darkred,
      )
    }
    cyl(0, 1.799, -0.059, 0.086, 0.125, 0.086, iron, 0, 0, Math.PI / 2)
    cyl(0, 1.799, 0.005, 0.069, 0.02, 0.069, steel, 0, 0, Math.PI / 2)
    t.led = coords(0, 0.022)
    t.y = 1.799
  }
  return { tracked, glows }
}
