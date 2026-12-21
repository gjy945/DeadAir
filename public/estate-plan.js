import { facingSign } from './landing.js'
import { rng } from './districts.js'
import { homes, avenues, crossStreets, floorY, upper } from './villas.js'
const pi = Math.PI
export const parquet = 'diagonal_parquet',
  pavement = 'concrete_pavement_02',
  grass = 'grass_ground',
  asphalt = 'asphalt_02',
  plaster = 'white_plaster_rough_01',
  tile = 'grey_roof_tiles_02'
export const brick = 'brown_brick_02',
  wood = 'dark_wood',
  metal = 'rusty_metal_04'

// 服务端和客户端在相同顺序消费随机数，渲染与碰撞只维护一套布置坐标。
export function estatePlan(map, center, CELL, box, place) {
  const rand = rng(9221)
  const cx = center(80),
    width = map.w * CELL,
    depth = map.h * CELL
  box(grass, cx, -0.13, depth * 0.5, width + 500, 0.18, depth + 500, 3.4)
  for (const i of avenues) {
    const x = center(i)
    box(asphalt, x, -0.075, depth * 0.5, 7.8, 0.15, depth - 12, 4.6)
    for (const side of [-1, 1]) {
      for (let j = 3; j < map.h - 3; j++) {
        const z = center(j)
        if (crossStreets.some((k) => Math.abs(k - j) <= 1)) continue
        box(pavement, x + side * 5.18, 0.012, z, 2.52, 0.092, 2.595, 2.72)
        box(pavement, x + side * 3.97, 0.028, z, 0.18, 0.132, 2.59, 1.6)
        if (j % 4 === 0) box(metal, x + side * 3.75, 0.005, z, 0.26, 0.01, 0.58, 0.6)
        if (j % 8 === 0)
          place('dry_branches_medium_01', x + side * (3.53 - rand()), 0.005, z, rand() * 6, 0.4 + rand() * 0.38)
        if (j % 22 === 1) place('fire_hydrant', x + side * 5.87, 0.06, z, rand() * 6)
        if (homes.some((h) => h.i === i + side * 6 && Math.abs(j - h.j) < 1.55)) continue
        if (j % 5 === 1) place('shrub_02', x + side * (7 + rand()), -0.08, z, rand() * 6, 0.52 + rand() * 0.58)
        for (let k = 0; k < 3; k++)
          place(
            'grass_medium_01',
            x + side * (6.68 + rand() * 2),
            -0.056,
            z + rand() - 0.5,
            rand() * 6,
            1.2 + rand() * 1.25,
          )
      }
    }
  }
  for (const j of crossStreets)
    for (const [l, r] of [
      [12, 80],
      [80, 148],
    ]) {
      const x = center((l + r) / 2),
        z = center(j),
        span = (r - l) * CELL
      box(asphalt, x, -0.075, z, span - 7.8, 0.15, 7.8, 4.6)
      for (const side of [-1, 1]) {
        box(pavement, x, 0.012, z + side * 5.18, span - 12.93, 0.092, 2.53, 2.74)
        box(pavement, x, 0.028, z + side * 3.97, span - 12.94, 0.132, 0.18)
        for (let k = 0; k < 3; k++) {
          const u = x - 52 + k * 49 + rand() * 8
          place('painted_wooden_bench', u, 0.06, z + side * 5.89, side > 0 ? pi : 0, 1.23)
          place('trashbag', u + 1.3, 0.07, z + side * 5.7, rand() * pi)
          place('wooden_picnic_table', u + 3, -0.04, z + side * 11, rand() * pi)
        }
      }
    }
  // 干道之间是可穿行的苗圃，用树行和纵横道路区分方向。
  for (let i = 0; i < map.w; i += 4)
    for (let j = 0; j < map.h; j += 5) {
      const x = center(i) + rand() * 4,
        z = center(j) + rand() * 5
      if (
        avenues.some((a) => Math.abs(center(a) - x) < 7.8) ||
        crossStreets.some((a) => Math.abs(center(a) - z) < 7.8)
      )
        continue
      if (homes.some((h) => Math.abs(x - center(h.i)) < 9 && Math.abs(z - center(h.j)) < 9)) continue
      if (rand() > 0.37) place('tree_small_02', x, -0.18, z, rand() * 6, 1.4 + rand() * 1.7)
      else place('shrub_02', x, -0.1, z, rand() * 6, 0.5 + rand())
    }
  for (const side of [-1, 1]) {
    for (let z = 2.6; z < depth - 2.6; z += 3.12) {
      const x = side < 0 ? 2.6 : width - 2.6
      box(wood, x, 0.8, z, 0.15, 1.65, 0.16)
      for (const y of [0.41, 1.18]) box(wood, x, y, z + 1.56, 0.14, 0.18, 3.14)
    }
    for (let x = 2.6; x < width - 2.6; x += 2.6) {
      const z = side < 0 ? 2.6 : depth - 2.6
      if (side < 0 && Math.abs(x + 1.3 - cx) < 1.3) continue
      box(wood, x, 0.59, z, 0.13, 1.41, 0.14)
      for (const y of [0.38, 0.91]) box(wood, x + 1.3, y, z, 2.61, 0.14, 0.13)
      if (rand() < 0.36)
        place('tree_small_02', x, -0.2, z + side * rand() * 15, rand() * 6, 1.34 + rand() * 1.38)
    }
  }
  for (let k = 0; k < 175; k++)
    place('grass_medium_01', cx + (rand() - 0.5) * 19, -0.061, rand() * 6.45, rand() * 6, 1 + rand() * 1.74)
  // 北端篱笆后仍有成片过膝的草，路面在草里消失。
  const verge = rng(9)
  for (let k = 0; k < 1900; k++) {
    const u = (verge() - 0.5) * 71
    place('grass_medium_01', cx + u, -0.065, -verge() * 16, verge() * 6, 3.7 + verge() * 2.8)
  }
  for (const { i, j, radio, stucco, storey, f } of homes) {
    const x = center(i),
      z = center(j),
      wall = stucco ? plaster : brick
    const h = storey ? 6.34 : stucco ? 3.68 : 3.3
    const part = (mat, u, y, v, a, b, c, r = 2) => box(mat, x + f * u, y, z + v, a, b, c, r)
    part(parquet, 0, -0.047, 0, 13.02, 0.106, 13.02, 3.6)
    part(plaster, 0, h + 0.05, 0, 13.02, 0.1, 13.02, 3)
    part(pavement, 7.78, -0.015, 0, 2.62, 0.07, 2.59)
    for (const d of [-1, 1]) {
      part(wall, 0, h / 2, d * 5.2, 7.8, h, 2.6, 3)
      for (const base of storey ? [0, floorY] : [0]) {
        part(wood, 0, base + 0.092, d * 3.867, 7.8, 0.18, 0.072)
        part(wood, 0, base + 0.187, d * 3.848, 7.8, 0.028, 0.058)
        part(wood, 0, base + 3.054, d * 3.836, 7.8, 0.091, 0.132)
        // 雾面玻璃透出室外天光，实木百叶和窗台压在内墙面上。
        const offset = d === 1 ? 0.38 : base ? 0.38 : -1.98
        if (!base && d === -1 && storey) continue
        part('frost', offset, base + 1.73, d * 3.87, 1.92, 1.66, 0.034)
        for (const side of [-1, 1]) {
          part(wood, offset + side * 0.961, base + 1.73, d * 3.812, 0.097, 1.79, 0.14)
          part(wood, offset, base + 1.73 + side * 0.842, d * 3.81, 1.98, 0.081, 0.16)
        }
        part(wood, offset, base + 1.72, d * 3.8, 0.054, 1.68, 0.08)
        part(wood, offset, base + 0.856, d * 3.75, 2.16, 0.095, 0.33)
        for (let k = 0; k < 10; k++) {
          if (k === 6 && (i + j) % 3 === 0) continue
          box(wood, x + f * offset, base + 2.5 - k * 0.102, z + d * 3.74, 1.9, 0.037, 0.109, 1.2, d * 0.53, 'x')
        }
      }
      const gap = d === 1 ? 0 : -2.6
      for (const s of [-1, 1]) {
        const length = 5.2 - s * gap
        const v = gap + s * (1.3 + length * 0.5)
        part(wall, d * 5.2, h / 2, v, 2.6, h, length, 2.96)
        part(pavement, d * 6.5, 0.258, v, 0.085, 0.51, length, 2.4)
        part(wood, d * 3.88, 0.081, v, 0.061, 0.162, length)
      }
      part(wall, d * 5.2, (h + 2.56) / 2, gap, 2.6, h - 2.56, 2.6, 3)
      for (const s of [-1, 1]) part(wood, d * 6.49, 1.32, gap + s * 1.33, 0.21, 2.66, 0.14)
      part(wood, d * 6.49, 2.595, gap, 0.21, 0.16, 2.81)
      for (const v of d === 1 ? [-3.66, 3.66] : [1.17, 4.31]) {
        part('glass', d * 6.514, 1.73, v, 0.046, 1.69, 2.38)
        for (const a of [-1, 1]) {
          part(wood, d * 6.58, 1.73, v + a * 1.21, 0.14, 1.84, 0.096)
          part(wood, d * 6.58, 1.73 + a * 0.873, v, 0.14, 0.103, 2.54)
        }
        part(pavement, d * 6.6, 0.82, v, 0.35, 0.1, 2.74)
        part(wood, d * 6.58, 2.06, v, 0.1, 0.065, 2.36)
        for (let b = -2; b <= 2; b++) part(metal, d * 6.58, 1.73, v + b * 0.402, 0.042, 1.69, 0.032)
        if (!stucco)
          for (let a = 0; a < 5; a++) part(wood, d * 6.61, 1.1 + 0.162 * a, v + 0.6, 0.09, 0.12, 1.15)
      }
      const slope = stucco ? 0.33 : 0.26
      box(
        tile,
        x + 3.54 * d,
        h + 3.54 * Math.tan(slope),
        z,
        7.21 / Math.cos(slope),
        0.155,
        14.05,
        2.45,
        -d * slope,
        'z',
      )
      for (let a = 0; a < 17; a++) {
        const span = (16.5 - a) * 0.83
        part(wall, 0, h + (0.5 + a) * 0.412 * Math.tan(slope), d * 6.33, span, 0.42 * Math.tan(slope), 0.34, 3)
      }
      part(wood, d * 6.91, h - 0.025, 0, 0.23, 0.24, 14.13)
      part(wood, 0, h - 0.094, d * 6.63, 13.9, 0.23, 0.24)
      part(metal, 6.59, h * 0.5, d * 6.24, 0.128, h, 0.13)
      part(wood, 7.78, 1.27, d * 1.61, 0.195, 2.54, 0.19)
      part(pavement, 7.78, 0.154, d * 1.61, 0.34, 0.36, 0.34)
    }
    // 连续斜板负责碰撞，踏步和实木扶手按相同端点放样。
    if (storey) {
      part(parquet, 1.07, floorY - 0.06, 0, 5.66, 0.12, 7.8, 2.8)
      for (const side of [-1, 1]) part(parquet, -2.83, floorY - 0.06, side * 3.225, 2.14, 0.12, 1.35, 2.8)
      for (let a = 0; a < 19; a++) {
        const y = (floorY * (a + 0.5)) / 19,
          v = 2.55 - ((a + 0.5) * 5.1) / 19
        part(wood, -2.67, y - 0.096, v, 1.82, 0.192, 0.275, 1.3)
        if (a % 2 === 0) part(wood, -1.76, y + 0.47, v, 0.055, 0.94, 0.058)
      }
      box(wood, x - f * 1.76, floorY * 0.5 + 0.95, z, 0.083, 0.075, 6.03, 1.5, Math.atan2(floorY, 5.1), 'x')
      part(wood, -1.76, floorY + 0.9, 0, 0.074, 0.08, 5.12)
      for (let a = -8; a <= 8; a++) part(wood, -1.76, floorY + 0.45, a * 0.31, 0.035, 0.91, 0.036)
      part(plaster, 6.5, 4.65, 0, 0.2, 3.02, 3.05)
      // 二楼的雨棚、铸铁栏杆、斜撑和窄檐。
      part(pavement, 7.48, 3.09, 0, 2.14, 0.186, 7.68)
      for (let a = -16; a <= 16; a++) part(metal, 8.49, 3.69, a * 0.235, 0.045, 1.1, 0.05)
      for (const y of [3.38, 4.18]) part(metal, 8.49, y, 0, 0.085, 0.075, 7.67)
      for (const v of [-3.76, 3.76]) part(metal, 7.49, 4.18, v, 2.05, 0.081, 0.074)
      const prop = radio % 2 ? 'old_bed_frame' : 'vintage_cabinet_01'
      place(prop, x + f * 2.62, floorY, z + 2.77, pi)
      place('chinese_armchair', x + f * 0.24, floorY, z + 2.81, pi - 0.18)
      place('cardboard_box_01', x + f * 3.22, floorY, z - 2.55, 0.19)
    }
    for (const offset of storey ? [0, floorY] : [0]) {
      for (const v of [-3.92, 0.38, 4.06]) {
        // 朝侧巷的凸窗，压住山墙整片材质的重复。
        if (!offset && v === 0.38 && !stucco) continue
        for (const d of [-1, 1]) {
          part('glass', v, offset + 1.7, d * 6.515, 1.98, 1.66, 0.045)
          for (const s of [-1, 1]) {
            part(wood, v + s, offset + 1.7, d * 6.55, 0.085, 1.76, 0.13)
            part(wood, v, offset + 1.7 + s * 0.838, d * 6.55, 2.1, 0.105, 0.16)
          }
          for (let a = -1; a <= 1; a++) part(metal, v + a * 0.494, offset + 1.7, d * 6.59, 0.048, 1.64, 0.068)
          part(wood, v, offset + 2.01, d * 6.592, 1.92, 0.057, 0.068)
          part(pavement, v, offset + 0.82, d * 6.61, 2.34, 0.105, 0.35)
        }
      }
    }
    for (const side of [-1, 1]) {
      for (let k = -4; k <= 4; k++)
        place('modular_metal_gutter', x + side * 7.02, h - 0.181, z + k * 1.545, (side * pi) / 2, 1.03)
    }
    if (storey) {
      for (const v of [-3.3, 0, 3.3]) {
        part('glass', 6.56, 4.64, v, 0.048, 1.94, 2.36)
        for (const s of [-1, 1]) {
          part(wood, 6.592, 4.64, v + s * 1.19, 0.14, 2.04, 0.092)
          part(wood, 6.592, 4.64 + s * 0.99, v, 0.14, 0.085, 2.48)
        }
        part(wood, 6.61, 4.64, v, 0.12, 1.91, 0.065)
        part(pavement, 6.64, 3.613, v, 0.36, 0.12, 2.55)
      }
    }
    place('garden_hose_wall_mounted_01', x + f * 6.72, 0.64, z - 5.44, (f * pi) / 2)
    if (stucco) place('painted_wooden_bench', x + f * 7, -0.025, z + 3.81, (f * pi) / 2, 1.3)
    place('planter_pot_clay', x + f * 7.67, 0.0, z + 2.37, 0.16, 1.77)
    place('shrub_02', x + f * 7.67, 0.25, z + 2.37, 1, 0.54)
    if (j % 2 === 0)
      for (let n = 0; n < 3; n++)
        place(
          'trashbag',
          x + f * (7.17 + rand() * 0.48),
          -0.047,
          z - 3.19 - n * 0.55,
          rand() * pi,
          0.83 + rand() * 0.31,
        )
    if (!storey) place('chinese_cabinet', x + f * 3.54, 0.01, z + 2.77, (-f * pi) / 2)
    place('hanging_picture_frame_01', x - f * 1.56, 1.47, z + 3.86, pi, 1.2)
    if (storey) place('hanging_picture_frame_01', x - f * 2.56, 3.03, z - 3.86, 0, 1.37)
    if (radio !== 4 && radio !== 5) {
      place('chinese_tea_table', x + f * 2.43, 0.01, z + 1.15, rand() * 0.27)
      place('plastic_thermos', x + f * 2.53, 0.51, z + 1.03, rand() * pi)
    }
    part(tile, 7.37, 2.7, 0, 2.24, 0.18, 4.15)
    part(wood, 8.29, 2.53, 0, 0.16, 0.21, 4.1)
    part(tile, 0, h + 7.04 * Math.tan(stucco ? 0.33 : 0.26), 0, 0.25, 0.18, 14.27)
    place('street_lamp_02', x + f * 6.79, 1.37, z + 1.83, (f * pi) / 2, 0.67)
    place('metal_trash_can', x + f * 7.13, 0.01, z - 2.23, rand() * 3)
    if (radio) {
      const o = map.items.find((o) => o.n === radio)
      const level = upper(radio) ? floorY : 0
      if (radio === 4) place('power_box_01', o.x, 0.79, o.z + 0.071, 0, 1.48)
      else {
        place('chinese_console_table', x, level + 0.01, z - 3.56, 0, 1.226)
        place('standing_picture_frame_02', x - 0.79, level + 0.82, z - 3.57, -1.31)
        if (radio % 2) place('desk_lamp_arm_01', x + 0.79, level + 0.82, z - 3.58, -pi / 2, 0.79)
        place(
          { 5: 'television_02', 6: 'vintage_video_camera', 7: 'cassette_player', 8: 'cassette_player' }[
            radio
          ] || 'vintage_radio_transceiver',
          o.x,
          level + 0.82,
          o.z + 0.24,
          0,
          radio === 5 ? 0.83 : 1.41,
        )
      }
    }
    if (!radio) place('chinese_armchair', x, 0.01, z - 3, pi * 0.18)
    for (let a = 0; !storey && a < 2 + (radio % 4); a++)
      place(
        'cardboard_box_01',
        x - f * (3.3 - 0.3 * rand()),
        0.01 + 0.37 * Math.floor(a / 3),
        z + 1.56 + 0.84 * (a % 3),
        rand() * 0.25,
      )
  }
  for (const o of map.obstacles)
    if (o.s !== 'P')
      place(
        { T: 'chinese_sofa', O: 'vintage_grandfather_clock_01', R: 'wooden_bookshelf_worn' }[o.s],
        o.x,
        0.01,
        o.z,
        facingSign(map.at, o.i, o.j) < 0 ? pi : 0,
        o.s === 'R' ? 1.22 : 1,
      )
}
// 半宽、半深、实高。忽略草叶和线缆等柔性部件。主家具在网格内已有可落脚轮廓。
const solidProps = {
  tree_small_02: [0.092, 0.092, 2.1],
  fire_hydrant: [0.14, 0.14, 0.8],
  painted_wooden_bench: [0.56, 0.23, 0.87],
  wooden_picnic_table: [1.07, 1.39, 0.75],
  metal_trash_can: [0.25, 0.25, 0.9],
  chinese_cabinet: [0.61, 0.27, 2.85],
  chinese_tea_table: [0.4, 0.4, 0.5],
  old_bed_frame: [0.44, 0.98, 1.2],
  vintage_cabinet_01: [0.99, 0.32, 2.24],
  chinese_armchair: [0.4, 0.38, 1.54],
  cardboard_box_01: [0.19, 0.24, 0.34],
  chinese_console_table: [0.85, 0.165, 0.66],
  planter_pot_clay: [0.12, 0.12, 0.22],
}
export function estateCollision(map, center, cell) {
  const bins = new Map()
  const key = (x, z) => Math.floor(z / cell) * map.w + Math.floor(x / cell)
  function put(x, y, z, a, b, h, yaw) {
    const d = Math.hypot(a, b) + 0.45,
      cos = Math.cos(yaw),
      sin = Math.sin(yaw)
    const piece = { x, y, z, a, b, top: y + h, cos, sin }
    for (let i = Math.floor((x - d) / cell); i <= Math.floor((x + d) / cell); i++)
      for (let j = Math.floor((z - d) / cell); j <= Math.floor((z + d) / cell); j++) {
        const k = j * map.w + i
        if (!bins.has(k)) bins.set(k, [])
        bins.get(k).push(piece)
      }
  }
  estatePlan(
    map,
    center,
    cell,
    () => {},
    (name, x, y, z, yaw = 0, scale = 1) => {
      const dims = solidProps[name]
      if (dims) put(x, y, z, dims[0] * scale, dims[1] * scale, dims[2] * scale, yaw)
    },
  )
  for (const h of homes) {
    const x = center(h.i),
      z = center(h.j)
    for (const side of [-1, 1]) {
      put(x + 7.78 * h.f, 0, z + 1.61 * side, 0.115, 0.115, 2.54, 0)
      // 门洞上方是承重墙，二层不能从门楣穿出去。
      put(x + side * 5.2 * h.f, 2.56, z + (side === 1 ? 0 : -2.6), 1.3, 1.3, 4, 0)
    }
  }
  return (x, z, y, height = 1.81, r = 0) => {
    const items = bins.get(key(x, z))
    if (!items) return false
    for (const p of items) {
      if (y >= p.top || y + height <= p.y) continue
      const u = x - p.x,
        v = z - p.z
      if (Math.abs(u * p.cos - v * p.sin) < p.a + r && Math.abs(u * p.sin + v * p.cos) < p.b + r) return true
    }
    return false
  }
}
