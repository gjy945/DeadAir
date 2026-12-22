import { wingWidth, wingHeight, walks } from './office.js'
import { reliefLighting, penumbra } from './relief-light.js'
import { interiorFinish } from './interior-finish.js'
import { floorField, patina } from './patina.js'
import { roomHeight } from './landing.js'
import { press, printShader } from './imprints.js'
import { substrates, stockIndex, millwork } from './stock.js'
import { wallSectionShader } from './plaster.js'
import { spillDust } from './collapse.js'
import { mosaicShader } from './natatorium.js'
import { transmission } from './window-light.js'
import { baseLayer, weathering } from './weathering.js'
import { charts, columns } from './charts.js'
import { wells } from './daylight.js'
import { indirectMap } from './radiosity.js'
import { trimMaps, trimAssets } from './trim.js'
import { noteSites, wallSlot } from './notices.js'
import * as T from './vendor/three.module.min.js'
import { CELL, tile, center, clear, len, keyOf } from './levels.js'

// 墙面、地坪、顶棚和灯色按区域配对。色值按 sRGB 编写，与相机输出一致。
export const finishes = [
  // wall, floor, wall tint, floor tint, lamp, mist, height, base bounce, fixtures
  ['Wallpaper6', 'Carpet016', 0xf1db8c, 0xbda573, 0xfff7dd, 0x857959, roomHeight[0], 0.361, 0.57],
  ['brown_brick_02', 'floor_tiles_09', 0xc4a786, 0xaba993, 0xf0f6db, 0x797b69, roomHeight[1], 0.39, 0.53],
  [
    'rounded_square_tiled_wall',
    'square_tiles',
    0xf8fffd,
    0xc1e4da,
    0xf4fffa,
    0x88aba4,
    roomHeight[2],
    0.34,
    0.39,
  ],
  ['concrete', 'concrete_floor_worn_02', 0xc9c3a9, 0xa8a58f, 0xedf0d4, 0x747967, roomHeight[3], 0.43, 0.42],
  [
    'painted_plaster_wall',
    'old_linoleum_flooring_01',
    0xd3d6bb,
    0x9ba997,
    0xe4f7d9,
    0x819582,
    roomHeight[4],
    0.39,
    0.53,
  ],
  ['grey_plaster', 'concrete_floor_worn_02', 0xd2c4a6, 0xafa18b, 0xfff6d8, 0x928467, roomHeight[5], 0.42, 0.42],
  ['grey_plaster_02', 'metal_plate_02', 0xd5be94, 0xafa28a, 0xffe8be, 0x8e7a59, roomHeight[6], 0.39, 0.51],
  ['Wallpaper10', 'Carpet015', 0xdfbf8e, 0x9b5845, 0xffebc7, 0x957659, roomHeight[7], 0.44, 0.53],
  ['wood_table_001', 'diagonal_parquet', 0xcba883, 0xb89774, 0xffebc9, 0x847364, roomHeight[8], 0.41, 0.61],
  ['grey_plaster_02', 'dirty_tiles', 0xb7b4a2, 0x928a70, 0xd4ebc6, 0x526356, roomHeight[9], 0.23, 0.53],
]
// 仓库与发电站复用部分设备，但仓库的潮湿水泥墙、磨损地坪和灯色单独取样。
const warehouse = [
  'concrete',
  'concrete_floor_worn_02',
  0xb1afa4,
  0x96938a,
  0xe2eddf,
  0x65726b,
  roomHeight[1],
  0.33,
  0.53,
]
export const materialSet = (idx, episode) => (episode === 10 ? warehouse : finishes[idx])
const ceilingType = (idx) =>
  ({
    0: 'OfficeCeiling001',
    4: 'OfficeCeiling001',
    1: 'metal_plate_02',
    2: 'long_white_tiles',
    3: 'concrete',
    5: 'grey_plaster_02',
    6: 'rusty_metal_sheet',
    7: 'dark_wood',
    8: 'dark_wood',
    9: 'grey_plaster',
  })[idx] || 'ceiling_interior'
const poolScans = new Set(['rounded_square_tiled_wall', 'square_tiles', 'long_white_tiles'])
const averages = {
  brown_brick_02: 0.591,
  floor_tiles_09: 0.43,
  dark_wood: 0.214,
  diagonal_parquet: 0.45,
  dirty_carpet: 0.184,
  Carpet015: 0.428,
  Carpet016: 0.692,
  ceiling_interior: 0.45,
  blue_floor_tiles_01: 0.61,
  decrepit_wallpaper: 0.47,
  concrete_floor_worn_02: 0.5,
  concrete: 0.5,
  painted_worn_brick: 0.73,
  painted_plaster_wall: 0.73,
  grey_plaster: 0.6,
  grey_plaster_02: 0.55,
  wood_table_001: 0.2,
  old_wooden_floor_02: 0.32,
  rusty_metal_sheet: 0.51,
  peeling_painted_wall: 0.57,
  metal_plate_02: 0.32,
  dirty_tiles: 0.22,
  floor_tiles_08: 0.6,
  old_linoleum_flooring_01: 0.65,
}
export const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]
export const random = (i, j, k = 0) => {
  const r = Math.sin(i * 127.1 + j * 311.7 + k * 37.41) * 43758.5453123
  return r - Math.floor(r)
}
export async function surfaces(idx, ultra = false, shared = {}, episode = idx) {
  const loader = new T.TextureLoader()
  const tex = {}
  tex.imprints = press(ultra)
  const names = [
    ...new Set([
      ...materialSet(idx, episode).slice(0, 2),
      ceilingType(idx),
      ...substrates,
      ...(idx === 0 ? ['decrepit_wallpaper', 'dirty_carpet'] : []),
      ...(idx === 7 ? ['peeling_painted_wall'] : []),
      ...(episode === 10 ? ['metal_grate_rusty'] : []),
      ...(episode === 14 ? ['asphalt_02', 'concrete'] : []),
      'denim_fabric_05',
      'brown_leather',
      'rust_coarse_01',
      'leather_white',
      'rusty_metal_04',
    ]),
  ]
  const substrate = async (name) => {
    const tex = await loader.loadAsync('/tex/age/' + name + '.jpg')
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = 8
    return tex
  }
  const wallAge = ultra ? substrate(baseLayer[idx]) : null
  const floorAge = ultra && ![2, 8].includes(idx) ? substrate('cracked_concrete_02') : null
  // 仓库和办公室只共享设备及材质，建筑面排列和灯位有各自的烘焙图。
  const atlasIndex = episode === 10 || episode === 11 ? episode : idx
  const atlas = shared.irradiance ?? loader.loadAsync('/lighting/' + atlasIndex + '.jpg')
  const face = loader.loadAsync('/tex/porcelain.png')
  const carp = idx === 2 ? (shared.carp ?? loader.loadAsync('/tex/carp.png')) : null
  const outside = idx === 2 ? (shared.outside ?? loader.loadAsync('/autumn-park.jpg')) : null
  const peeling =
    idx === 7 ? null : loader.loadAsync((ultra ? '/tex/hd/' : '/tex/') + 'peeling_painted_wall.jpg')
  await Promise.all(
    names.flatMap((name) =>
      trimAssets.includes(name)
        ? [trimMaps(loader, name, tex, shared, T.RepeatWrapping)]
        : ['', '-n', '-arm', ...(ultra ? ['-height'] : [])].map(async (suff) => {
            const t = await loader.loadAsync(
              (ultra || name === 'asphalt_02' || poolScans.has(name) ? '/tex/hd/' : '/tex/') +
                name +
                suff +
                '.jpg',
            )
            t.wrapS = t.wrapT = T.RepeatWrapping
            t.anisotropy = ultra ? (suff === '-height' ? 4 : 16) : 4
            tex[name + suff] = t
          }),
    ),
  )
  if (outside) {
    tex.carp = await carp
    tex.carp.anisotropy = 16
    tex.outside = await outside
    tex.outside.wrapS = T.RepeatWrapping
    tex.outside.anisotropy = 8
  }
  if (peeling) {
    tex.spall = await peeling
    tex.spall.wrapS = tex.spall.wrapT = T.RepeatWrapping
    tex.spall.anisotropy = ultra ? 8 : 2
  }
  tex.wallAge = (await wallAge) || tex.rusty_metal_04.clone()
  tex.floorAge = (await floorAge) || tex.rusty_metal_04.clone()
  tex.irradiance = await atlas
  tex.irradiance.flipY = false
  tex.irradiance.generateMipmaps = false
  tex.irradiance.minFilter = tex.irradiance.magFilter = T.LinearFilter
  tex.mask = await face
  tex.mask.colorSpace = T.SRGBColorSpace
  tex.mask.anisotropy = ultra ? 16 : 4
  if (!ultra)
    for (const name of names) {
      if (trimAssets.includes(name)) continue
      // 与 ARM 共用同一个源，极高档加载后可单独替换高度场。
      tex[name + '-height'] = tex[name + '-arm'].clone()
    }
  return tex
}
export function lighting(map) {
  if (map.l.outdoor || map.shaft || map.l.highway || map.l.farmland || map.l.town || map.l.city || map.l.airport || map.l.desert || map.l.sewer || map.l.springs || map.l.garden || map.l.karst || map.l.deep || map.l.island || map.l.coast || map.l.court || map.l.aerie || map.l.summit)
    return {
      map,
      idx: map.idx,
      h: 7,
      lamps: [],
      fog: [0.16, 0.21, 0.25],
      wells: { field: new Uint8Array(map.w * map.h) },
      localLights: () => [],
    }
  const [, , , , light, mist, h, ambient, density] = materialSet(map.idx, map.episode)
  const hue = rgb(light),
    fog = rgb(mist),
    lamps = []
  const { idx, spawn } = map
  map.sheets = noteSites(map)
  const occupied = new Set(map.sheets.map((p) => p.i + map.w * p.j))
  map.blank = (i, j) => !occupied.has(i + map.w * j) && wallSlot(map, i, j)
  const cells = new Array(map.w * map.h),
    sky = idx === 2 ? new Uint8Array(map.w * map.h) : null
  for (const chunk of map.chunks.values()) chunk.lamps = []
  for (const p of map.paths) {
    const { i, j } = p,
      ax = Math.abs(i - spawn.i),
      near = p.j === spawn.j - 1 && ax === 0
    const lobby = idx === 0 && i >= 5 && i <= 13 && j >= 3 && j <= 13
    const entrance =
      lobby && [408, 510, 605, 612, 708, 812, 906, 910, 1108, 1111, 1209, 1306].includes(100 * j + i)
    if (lobby && !entrance) continue
    if (map.episode === 10 && j === 13 && i >= 9 && i <= 15) continue
    const main = p.j === spawn.j && ax === 0
    const room = map.roomAt(i, j)
    if (room && room.i === i && room.j === j) continue
    const centerLight =
      room &&
      i === room.i + room.dx * Math.ceil(room.depth / 2) &&
      j === room.j + room.dz * Math.ceil(room.depth / 2)
    if (idx === 2) {
      const lobby = i < map.core.w - 1 && j < map.core.h
      const aperture = lobby
        ? ((i === 9 || i === 10 || i === 11) && (j === 15 || j === 14)) ||
          ((i === 13 || i === 14) && (j === 9 || j === 10)) ||
          (i === 12 && j === 3) ||
          ((i === 13 || i === 14 || i === 15) && (j === 19 || j === 18)) ||
          (i === 3 && j % 4 === 1) ||
          (i === 21 && j % 3 === 0)
        : (random(Math.floor(i / 2), j, 3.6) > 0.84 && i % 5 !== 0) || (i % 6 === 1 && j % 6 === 2)
      if (!aperture && !centerLight) continue
      sky[j * map.w + i] = 1
    } else if (!near && !entrance && !centerLight && (main || random(i, j, idx + 0.1) > density * 0.62))
      continue
    const region = map.district(i, j)
    const seats = idx === 8 && !region && i > 5 && i < 17 && j > 5 && j < 23
    const cast = random(Math.floor(i / 5), Math.floor(j / 5), 12 + idx)
    const outage = !!region && cast < 0.14
    const off = idx !== 2 && !centerLight && (random(i, j, idx + 2) < 0.115 || outage) && !near && !entrance
    const red = !room && (idx === 9 || idx === 6 || idx === 1) && random(i, j, 12) > 0.77
    const fluorescent = region && (region.no + idx) % 3 === 1 && ![0, 2, 6, 7, 8].includes(idx)
    const temp =
      idx === 5 && region?.no >= 1
        ? [1, 0.84, 0.63]
        : idx === 3
          ? random(i, j, 173) < 0.68
            ? [1, 0.88, 0.67]
            : random(i, j, 84) < 0.5
              ? [0.79, 0.904, 0.88]
              : [0.84, 0.93, 0.74]
          : fluorescent
            ? [0.81, 0.96, 1]
            : region && region.no % 3 === 2 && idx !== 0
              ? [1, 0.77, 0.56]
              : hue
    const l = {
      ...p,
      off,
      red,
      energy:
        idx === 0
          ? off
            ? 0
            : 0.49 + 0.67 * random(i, j, 0)
          : idx === 2
            ? 1.21
            : off
              ? 0
              : (seats ? 0.48 : 1) * (0.55 + 0.67 * random(i, j, idx)) * (near ? 1.02 : 1) * (red ? 0.89 : 1),
      tint: idx === 2 ? [0.802, 0.93, 1.0] : red ? [1, 0.65, 0.43] : temp,
      fluorescent,
    }
    if (map.episode === 11) {
      const wing = Math.floor(i / wingWidth) + 5 * Math.floor(j / wingHeight)
      // Red safelights in the two processing rooms. Warm sodium in the mail
      // aisles gives way to cold fluorescent strips at the boarding bridge.
      const darkroom = j >= 14 && (wing === 0 || wing === 2) && Math.abs(j - wingHeight / 2) < 16
      if (darkroom) {
        l.tint = [1, 0.205, 0.092]
        l.red = true
        l.energy *= 0.77
      } else {
        l.tint =
          j < 14
            ? [0.76, 0.86, 1]
            : wing === 4 || wing === 9
              ? [0.72, 0.86, 1]
              : [5, 8, 10, 11].includes(wing)
                ? [1, 0.81, 0.58]
                : [0.83, 0.94, 0.85]
        l.energy *= 0.73 + 0.24 * cast
      }
    }
    if (room && idx !== 2) {
      const cast = room.index % 4
      l.tint = [
        [1, 0.94, 0.81],
        [0.88, 0.96, 0.84],
        [1, 0.87, 0.67],
        [0.86, 0.932, 0.96],
      ][cast]
      l.energy *= centerLight ? 1.12 : 0.69
    }
    lamps.push(l)
    if (!off) cells[j * map.w + i] = l
    map.chunks.get(keyOf(Math.floor(i / map.stride), Math.floor(j / map.stride))).lamps.push(l)
  }
  const indirect = indirectMap(
    map,
    cells,
    rgb(materialSet(idx, map.episode)[2]),
    rgb(materialSet(idx, map.episode)[3]),
  )
  const cache = new Map()
  function localLights(i, j) {
    const key = keyOf(i, j)
    if (cache.has(key)) return cache.get(key)
    const local = []
    for (let u = Math.max(0, i - 3); u <= i + 3 && u < map.w; u++)
      for (let v = j - 3; v <= j + 3; v++) {
        const l = cells[v * map.w + u]
        if (l && (u - i) ** 2 + (v - j) ** 2 <= 11 && clear(map, l, { x: center(i), z: center(j) }))
          local.push(l)
      }
    cache.set(key, local)
    return local
  }
  // 采样点紧贴实体边缘而非整格中心，防止细柱下面出现一整块黑色方格。
  const reach = idx === 0 ? 4 : 3
  const irradiance = new Map()
  function sample(x, z) {
    const u = Math.round(x * 2.31),
      v = Math.round(z * 2.31),
      key = u + v * 8192
    if (irradiance.has(key)) return irradiance.get(key)
    const i = tile(x),
      j = tile(z),
      list = []
    for (let a = Math.max(i - reach, 0); a < map.w && a <= i + reach; a++)
      for (let b = j - reach; b <= j + reach; b++) {
        const l = cells[b * map.w + a]
        if (!l) continue
        const dx = x - l.x,
          dz = z - l.z
        if (dx * dx + dz * dz > (idx === 0 ? 100 : 66)) continue
        let visible = true
        const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.48)
        for (let step = 1; step < steps; step++) {
          const px = x - (dx * step) / steps,
            pz = z - (dz * step) / steps
          const item = map.at(tile(px), tile(pz))
          if (item === '#' || ('PORK'.includes(item) && map.collision(px, pz))) {
            visible = false
            break
          }
        }
        if (visible) list.push(l)
      }
    if (irradiance.size > 62000) irradiance.clear()
    irradiance.set(key, list)
    return list
  }
  function bake(x, y, z, nx, ny, nz) {
    const i = tile(x + nx * 0.03),
      j = tile(z + nz * 0.03),
      local = sample(x + nx * 0.035, z + nz * 0.035)
    const fx = x / CELL - i,
      fz = z / CELL - j
    const bounced = indirect((x + nx * 0.035) / CELL, (z + nz * 0.035) / CELL)
    let corner = 1
    for (const [u, v, d] of [
      [-1, 0, fx],
      [1, 0, 1 - fx],
      [0, -1, fz],
      [0, 1, 1 - fz],
    ]) {
      if (d < 0.51 && (nx === 0 || !u) && (nz === 0 || !v) && map.at(i + u, j + v) === '#')
        corner *= 0.48 + 0.52 * (1 - Math.exp(-Math.max(0, d) * 7.7))
    }
    if (ny === 0)
      corner *=
        (0.48 + 0.52 * (1 - Math.exp(-Math.max(0, y) * 3))) *
        (0.69 + 0.31 * (1 - Math.exp(-Math.max(0, h - y) * 5)))
    if (idx === 0) {
      // 面光源近似。限制灯下的峰值，让受光地毯和浅色墙面向背光面回填漫反射。
      let key = 0,
        reflected = 0,
        spill = 0
      for (const l of local) {
        const dx = l.x - x,
          dz = l.z - z,
          dy = h - 0.14 - y
        const lateral = dx * dx + dz * dz
        const d2 = lateral + dy * dy
        const fade = Math.max(0, 1 - lateral / 100)
        const incidence = Math.max(0, (nx * dx + ny * dy + nz * dz) / Math.sqrt(1.6 + d2))
        if (ny < 0) spill += l.energy * Math.exp(-lateral * 0.94)
        const flux = (l.energy * fade) / (1 + 0.206 * d2)
        key += flux * (ny < 0 ? 0.17 : (0.09 + 0.91 * incidence) * (0.56 + 0.44 * Math.min(1, dy * 0.81)))
        reflected += (l.energy * fade) / (1 + 0.073 * lateral)
      }
      const bounce =
        ambient * (ny < 0 ? 0.72 : ny === 0 ? 0.6 : 0.58) + 0.134 * (1 - Math.exp(-reflected * 0.43))
      const energy = bounce + 1.12 * (1 - Math.exp(-key * 1.08)) + 0.21 * spill
      const pillar =
        ny !== 0 && map.at(i, j) === 'P'
          ? Math.max(0, Math.max(Math.abs(x - center(i)), Math.abs(z - center(j))) - 0.61)
          : 5
      const ao = (0.28 + 0.72 * corner) * (1 - 0.39 * Math.exp(-pillar * 3.2))
      return [
        (energy + 0.046 * bounced[0]) * ao,
        (energy * 0.976 - 0.008 + 0.046 * bounced[1]) * ao,
        (energy * 0.87 - 0.013 + 0.046 * bounced[2]) * ao,
      ]
    }
    const bounce =
      ambient *
      (idx === 2
        ? 0.53 + 0.27 * Math.min(1, local.length * 0.5)
        : 0.49 + 0.14 * Math.min(1, local.length * 0.5))
    let r = hue[0] * bounce,
      g = hue[1] * bounce,
      b = hue[2] * bounce
    for (const l of local) {
      const dx = l.x - x,
        dz = l.z - z,
        dy = h - 0.11 - y
      const horizontal = dx * dx + dz * dz
      const dist = Math.sqrt(horizontal + dy * dy + 0.18)
      const front = nx * dx + ny * dy + nz * dz
      if (front < -0.025 && ny >= 0) continue
      const f =
        l.energy *
        (ny === 0 ? 0.94 : 1.02) *
        (ny < 0
          ? 0.68 / (1 + 1.14 * horizontal)
          : (((0.23 + (0.77 * Math.max(0, front)) / dist) *
              (0.3 + Math.min(0.64, dy * 0.71)) *
              (1 + Math.max(0, h - 3) * 0.24) *
              2.17) /
              (1 + dist * dist * 0.259)) *
            Math.max(0, 1 - horizontal / 65))
      r += l.tint[0] * f
      g += l.tint[1] * f
      b += l.tint[2] * f
    }
    if (ny > 0) {
      const object = map.at(i, j)
      if (object === 'P') {
        const dx = Math.max(0, Math.abs(x - center(i)) - 0.51),
          dz = Math.max(0, Math.abs(z - center(j)) - 0.51)
        corner *= 0.37 + 0.63 * (1 - Math.exp(-Math.hypot(dx, dz) * 3.8))
      } else if (
        object === 'T' ||
        object === 'B' ||
        object === 'K' ||
        object === 'R' ||
        object === 'A' ||
        object === 'O'
      ) {
        corner *= 0.58 + 0.42 * Math.min(1, Math.hypot(x - center(i), z - center(j)) * 0.76)
      }
    }
    if (idx === 2) {
      const pickX = x + (h - y) * 0.64,
        pickZ = z - (h - y) * 0.34
      const sunny = sky[tile(pickZ) * map.w + tile(pickX)]
      const tint = Math.max(0, ny * 0.76 + nx * 0.46 - nz * 0.21)
      const indirect = (ny < 0 ? 0.084 : 0.052) * (1 + 1.1 * (1 - y / h))
      const sun = sunny ? Math.pow(tint, 0.74) * 0.13 : 0
      r = r * 0.84 + sun + indirect * 0.16
      g = g * 0.91 + sun * 0.9 + indirect
      b = b * 0.94 + sun * 0.74 + indirect * 1.08
    }
    // 天窗井壁高于室内吊顶，越靠近磨砂玻璃，受光越强。
    if (idx === 2 && y > h) {
      const well = 0.67 + 0.29 * Math.min(1, (y - h) / 1.62)
      return [well * 0.96, well, well * 0.99]
    }
    const ao = 0.32 + 0.68 * corner
    const gain = idx === 2 ? 0.137 : 0.334
    const linear = [r, g, b]
    for (let c = 0; c < 3; c++) {
      const direct = Math.max(0, linear[c] - hue[c] * bounce)
      const diffuse = hue[c] * bounce + gain * bounced[c]
      linear[c] = ao * (diffuse + 0.929 * (1 - Math.exp(-direct * 1.46)))
    }
    return linear
  }
  return {
    map,
    h,
    idx,
    lamps,
    hue,
    fog,
    bake,
    localLights,
    sky,
    atlas: charts(map, sky, h),
    wells: wells(map, random),
  }
}
const vert = `
uniform int level, kind;
uniform float surfaceY;
attribute vec3 illumination;
attribute vec2 radianceUV;
attribute vec3 tint;
attribute vec4 condition;
varying vec2 vUv,bakedUV;
varying vec4 damage;
varying vec3 pos, norm, light, base;
void main(){
  bakedUV=radianceUV;vUv=uv;pos=position;norm=normal;light=illumination;base=tint;
  damage=condition;
  if(level==2 && kind==1)pos.y+=surfaceY;
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`
const fragment = `
varying vec2 vUv,bakedUV;
varying vec4 damage;
varying vec3 pos, norm, light, base;
uniform float ultra,cinema,surfaceY;
uniform int waterPass;
uniform sampler2D outsideTex,spallTex,irradianceTex,failureTex;
uniform sampler2D heightTex,colorTex,normTex,armTex,mirrorTex,oxideTex,oxideN,oxideArm;
uniform mat4 submergedVP,mirrorVP,ceilingMatrix,torchMatrix;
uniform sampler2D ceilingDepth,torchDepth,skylights,windowGrid;
uniform vec2 floorSize;
uniform vec3 keyLamp,torchSource,practicalTints[5],scout,scoutAim;
uniform vec4 practicals[5];
uniform float keyPower,throwShadow,scoutPower,autoLamp;
uniform vec3 autoSource,autoDir;
uniform vec3 fog, aim;
uniform float mistDensity;
uniform vec4 crossing;
uniform vec3 peers[3],rays[3];
uniform int beamCount;
uniform float clock, flash, sceneLight, exposure, mean, alarm, wet, flicker, grain, emergency, roomHeight;
uniform int level, kind, stock, episode;
uniform mat4 entryPlane;
uniform vec4 entryLight;
uniform vec4 omen,undertow,wake[12],afterStep,beacon,blackoutCenter,workLamp,cargoLamp;
uniform float alternate;
uniform vec2 drift;
${floorField}
float sat(float a){return clamp(a,0.,1.);}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
${reliefLighting}
float occluded(sampler2D map,mat4 view,vec3 p,vec3 n,vec3 origin,float stepSize){
  vec4 h=view*vec4(p+n*.009,1.);
  if(h.w<.01)return 0.;
  vec3 uv=h.xyz/h.w*.5+.5;
  if(uv.z>1.||uv.z<=0.)return 0.;
  float edge=max(abs(uv.x-.5),abs(uv.y-.5));
  if(edge>.499)return 0.;
  vec3 v=normalize(origin-p);
  float fade=1.-smoothstep(.40,.485,edge);
  float angle=dot(n,v);
  float bias=.000065+.00068*(1.-max(0.,angle))/max(.25,h.w);
  ${penumbra}
  float sum=0.;
  vec2 curl=vec2(.45,.15);
  for(int j=0;j<17;j++){
    if(j>=9&&ultra<.5)break;
    vec2 s=uv.xy+curl*(stepSize*(.4+float(j)*mix(.26,.092,ultra)));
    float limit=texture2D(map,s).r;
    sum+=smoothstep(bias,bias*1.7,uv.z+dot(s-uv.xy,slope)-limit);
    curl=mat2(-.7374,-.6755,.6755,-.7374)*curl;
  }
  return sum*(fade/(9.+8.*ultra))*smoothstep(.02,.25,angle);
}
// 用两张透视深度图剔除被墙、家具和骨骼挡住的光路。每个样点只做一次深度比较。
float visibleAir(sampler2D depthMap, mat4 projection, vec3 p){
  vec4 clip=projection*vec4(p,1.);
  if(clip.w<=.085)return 0.;
  vec3 uv=clip.xyz/clip.w*.5+.5;
  float r=max(abs(uv.x-.5),abs(uv.y-.5));
  if(r>=.5||uv.z>=1.)return 0.;
  return (1.-smoothstep(.38,.5,r))*smoothstep(-.00023,.00012,texture2D(depthMap,uv.xy).r-uv.z);
}
vec3 lightInAir(vec3 ray,float dist){
  float span=min(12.,dist);
  float offset=.16+.68*hash(gl_FragCoord.xy);
  float ceiling=0.,beam=0.;
  float cone=smoothstep(.849,.996,dot(aim,ray));
  float steps=cinema>.5?28.:12.;
  for(int i=0;i<28;i++){
    if(float(i)>=steps)break;
    float h=(float(i)+offset)*span/steps;
    vec3 p=cameraPosition+ray*h;
    vec3 delta=keyLamp-p;
    if(keyPower>.01&&delta.y>0.){
      float r2=dot(delta,delta);
      float spot=smoothstep(.16,.92,delta.y*inversesqrt(.001+r2));
      if(spot>.01)ceiling+=spot*visibleAir(ceilingDepth,ceilingMatrix,p)/(1.+.41*r2);
    }
    if(throwShadow>.5&&cone>.002)beam+=visibleAir(torchDepth,torchMatrix,p)*smoothstep(.13,.8,h)/(1.+h*h*.19);
  }
  vec3 hue=level==2||level==4||level==3?vec3(.61,.87,1.):level==6||level==7||level==8?vec3(1.,.61,.32):vec3(1.,.94,.63);
  float density=level==6?1.63:level==3?1.37:level==2?.69:1.;
  return (span/steps)*density*(hue*ceiling*keyPower*.078+vec3(.93,.96,1.)*beam*cone*.017);
}
// 水下折射与池砖。方向波叠加缓慢的长浪；波面法线同时扰动光带与倒影。
float poolDepth(vec2 p) {
  float q=sin(p.x*.214+sin(p.y*.108)*1.6)+sin(p.y*.292-.5)+cos((p.x-p.y)*.29)*.68;
  float w=clamp((q-.53)*.86,0.,1.);
  return .16+.7*w*w*(3.-2.*w);
}
float wave(vec2 p,float t) {
  float a=dot(p,vec2(.81,.59))*4.68+sin(t*.68+p.x*2.2)*.64;
  return sin(a+.67*t)*.0058+sin(dot(p,vec2(-6.3,8.4))+.95*t+.56*sin(a))*.0037+
    sin(dot(p,vec2(17.,3.6))-1.173*t+.43*sin(5.*p.y))*.0011+sin(p.y*23.+.93*t+a*.48)*.00073;
}
float caustic(vec2 p,float t){
  vec2 a=p*5.1;
  a+=.54*cos(a.yx*1.11+t*.6)+.28*sin(a.xy*1.91-t*.69);
  float k=sin(a.x+t*.7)+cos(a.y-t*.39)+sin(a.x*.7+a.y*.86+t*.451);
  return .41*exp(-abs(k)*10.)+.22*exp(-abs(k-.68)*8.)+.12*sin(k*2.63);
}
${transmission}
// 与墙上的窗扇共用尺寸。光柱按观察射线积分，局部坐标以窗下沿为原点。
vec3 sideLight(vec3 p, vec3 normal){
  vec2 cell=floor(p.xz/2.6);
  vec4 rec=texture2D(windowGrid,(cell+.5)/floorSize);
  if(rec.w<.001)return vec3(0.);
  vec2 axis=floor(rec.xy*255.+.5)-1.;
  vec2 q=p.xz-(cell+.5)*2.6;
  float reach=1.3-dot(q,axis)+floor(rec.z*255.+.5)*2.6;
  float low=level==2?1.27:1.16;
  float height=roomHeight-.328-low;
  vec2 win=vec2(dot(q,vec2(axis.y,-axis.x)),p.y-low+reach*(level==2?.51:.43));
  float edge=min(1.07-abs(win.x),min(win.y,height-win.y));
  float mask=smoothstep(-.023,.013+reach*.012,edge);
  vec2 stepSize=vec2(.354,height/(level==2?7.:4.));
  vec2 bars=abs(fract(win/stepSize+.5)-.5)*stepSize;
  float glass=smoothstep(.012,.032+reach*.011,min(bars.x,bars.y));
  float light=mask*(.08+.92*glass+.1*cinema*(1.-glass))*(1.-smoothstep(level==2?6.:4.,level==2?10.4:7.8,reach));
  if(cinema>.5 && light>.001) {
    float x=dot(p.xz,vec2(-axis.y,axis.x));
    vec2 grid=vec2(-win.x,win.y)/stepSize+vec2(floor(x/2.6)*8.,0.);
    light*=throughPane(x,win.y,grid,reach)*shutter(-win.x,height-win.y,height,rec.w,reach);
  }
  float diff=max(0.,dot(normal,vec3(axis.x,.54,axis.y)));
  float indirect=exp(-reach*.64)*smoothstep(-1.76,.21,edge)*(1.-smoothstep(.91,1.3,abs(win.x)));
  return vec3(light,light*diff,indirect);
}
// 墙面圆角马赛克、池底方砖、顶棚条砖的扫描都自带砖缝。法线与釉色用同一组坐标。
vec2 poolUV(vec2 p){
  return p*(kind==1?.262:kind==2?.384:.328);
}
vec3 ceramic(vec2 plane,out vec2 bevel,out float glaze){
  vec2 st=poolUV(plane);
  vec2 dx=dFdx(st),dy=dFdy(st);
  vec3 pigment=textureGrad(colorTex,st,dx,dy).rgb;
  vec3 arm=textureGrad(armTex,st,dx,dy).rgb;
  float relief=ultra>.5?textureGrad(heightTex,st,dx,dy).r:arm.r;
  float recessed=1.-smoothstep(.52,.94,arm.r);
  vec2 normal=textureGrad(normTex,st,dx,dy).rg*2.-1.;
  bevel=normal*(kind==2?.53:.68);
  vec3 white=kind==1?vec3(.41,.372,.334):kind==2?vec3(.805,.778,.714):vec3(.522,.465,.396);
  vec3 clay=pigment/white;
  vec3 neutral=vec3(dot(clay,vec3(.26,.6,.14)));
  vec3 porcelain=mix(neutral,clay,.58);
  // 水下的白灰沿凹缝积存，抑制原扫描上的棋盘反差，近看仍保留细粒和缺口。
  if(kind==1){
    float silt=texture2D(oxideTex,plane*vec2(.17,.12)+.31).g;
    porcelain=mix(porcelain,vec3(.78,.84,.79),.29+.23*silt);
    recessed*=.68;
  }
  float wear=texture2D(oxideTex,plane*vec2(.18,.073)).r;
  glaze=clamp(.125+.41*arm.g+.27*recessed+.072*(wear-.42),.108,.83);
  float enamel=clamp(.84+relief*.22-.33*recessed,.51,1.1);
  return mix(vec3(.92,.946,.924),porcelain,kind==2?.88:.82)*enamel;
}
float roofPane(vec2 st,float blur){
  vec2 bar=abs(fract(st*vec2(4.,2.)+.5)-.5)*vec2(.65,1.3);
  float open=smoothstep(.012,.043+blur,min(bar.x,bar.y));
  float tint=textureLod(oxideTex,st*vec2(.63,.97),2.4+blur*21.).r;
  return (.035+.965*open)*clamp(.63+.54*tint+.26*hash(floor(st*vec2(4.,2.))),.52,1.12);
}
void main(){
  if(level==2 && waterPass==1 && pos.y<surfaceY-.001) discard;
  vec3 dir=pos-cameraPosition;
  float d=length(dir);
  vec3 ray=dir/d;
  vec3 n=normalize(norm),albedo=base;
  vec2 uv=vUv;
  vec2 reliefVis=vec2(1.);
  float gloss=.02;
  float rough=.85,metal=.0,contact=1.;
  vec3 nm=vec3(0.,0.,1.);
  float poolHeight=.0,spindrift=.0;
  vec2 bedPoint=pos.xz;
  if(level==2&&(kind<3||kind==5)){
    vec3 absN=abs(n);
    bool xMajor=absN.x>absN.z;
    vec2 plane=absN.y>.7?pos.xz:(xMajor?pos.zy:pos.xy);
    vec2 bevel=vec2(0.);
    float glaze=.3;
    if(kind==1){
      poolHeight=poolDepth(pos.xz)+surfaceY;
      float a=wave(pos.xz,clock);
      vec2 grad=(vec2(wave(pos.xz+vec2(.017,0.),clock),wave(pos.xz+vec2(0.,.017),clock))-a)/.017;
      // 交替落水的步点与三圈衰减波前，法线同时改变池底折射和天花反射。
      if(omen.w>0.){
        vec2 side=vec2(-drift.y,drift.x);
        for(int i=0;i<3;i++){
          float k=floor(omen.z/.72)-float(i), age=omen.z-k*.72;
          vec2 delta=pos.xz-omen.xy-drift*min(7.,k*.57)-side*(mod(k,2.)-.5)*.32;
          float radius=length(delta),r=radius-age*1.27;
          grad+=omen.w*delta/max(.09,radius)*cos(r*28.)*exp(-10.*r*r-1.42*age)*.33*step(0.,k);
        }
      }
      for(int i=0;i<12;i++){
        float age=clock-wake[i].z;
        if(age>=0.&&age<2.35){
          vec2 delta=pos.xz-wake[i].xy;
          float radius=length(delta);
          float r=radius-age*1.54;
          if(age<.69 && radius<.82){
            float crest=radius-.081-age*.72;
            float bubbles=textureLod(oxideTex,delta*3.87+vec2(wake[i].z*.12,age*.21),1.).r;
            spindrift+=abs(wake[i].w)*exp(-282.*crest*crest-4.1*age)*smoothstep(.33,.66,bubbles);
          }
          grad+=abs(wake[i].w)*delta/max(.09,radius)*cos(r*24.)*exp(-9.*r*r-1.61*age)*.27;
        }
      }
      // 由溺影的位置和房间时钟驱动。下潜时收拢，破水时向外推开。
      if(undertow.w!=0.){
        vec2 v=pos.xz-undertow.xy;
        float d=length(v), age=undertow.z;
        float r=d-(undertow.w<0.?max(.12,2.2-2.15*age):.31+min(1.8,age*2.6));
        grad+=v/max(.08,d)*cos(r*17.)*exp(-4.8*r*r)*undertow.w*.49;
      }
      n=normalize(vec3(-grad.x*.94,1.,-grad.y*.94));
      vec3 rd=refract(ray,n,.751);
      vec2 bottom=pos.xz+rd.xz*(poolHeight/max(.36,-rd.y));
      float depth=poolHeight/max(.42,-rd.y);
      bedPoint=bottom;
      vec3 tiles=ceramic(bottom,bevel,glaze);
      vec3 attenuation=exp(-vec3(1.46,.54,.44)*depth);
      albedo=tiles*vec3(.607,.737,.756)*attenuation+vec3(.046,.161,.177)*(1.-attenuation);
      albedo*=1.+caustic(bottom+grad*.27,clock)*.56;
      if(omen.w>0.){
        vec2 q=bottom-omen.xy-drift*min(7.,omen.z*.79);
        float r=length(q);
        albedo*=1.+.15*omen.w*exp(-.62*r)*cos(14.*r-clock*3.);
      }
      rough=.089+.065*min(1.,length(grad)*4.);gloss=.45;contact=.94;
    }else{
      albedo=ceramic(plane,bevel,glaze);
      vec3 dnx=absN.y>.7?vec3(bevel.x,0.,bevel.y):(xMajor?vec3(0.,bevel.y,bevel.x):vec3(bevel.x,bevel.y,0.));
      if(kind==0 || kind==2 || kind==5){
        vec3 tu=absN.y>.7||!xMajor?vec3(1.,0.,0.):vec3(0.,0.,1.);
        vec3 tv=absN.y>.7?vec3(0.,0.,1.):vec3(0.,1.,0.);
        vec2 tileUV=poolUV(plane);
        reliefVis=scanLight(tileUV,dFdx(tileUV),dFdy(tileUV),tu,tv,n,.0039,d);
      }
      n=normalize(n+dnx);
      float nearWater=1.-smoothstep(0.,2.52,pos.y-surfaceY);
      float waterGlow=caustic(plane*.87+pos.xz*.17,clock);
      albedo*=1.+(vec3(-.26,.018,.024)+vec3(.245,.38,.35)*waterGlow)*nearWater;
      albedo*=.82+.18*smoothstep(.022,.19,pos.y-surfaceY);
      float lime=texture2D(oxideTex,plane*vec2(.34,.79)).g;
      float salt=(1.-smoothstep(.015,.16,abs(pos.y-.26-lime*.12)))*smoothstep(.16,.65,lime);
      float band=(1.-smoothstep(.0,.012,abs(pos.y-1.2)-.075))*(1.-absN.y);
      albedo*=mix(vec3(1.),vec3(.18,.56,.59),band*.84);
      albedo=mix(albedo,vec3(.37,.335,.221),salt*.47);
      float wash=texture2D(oxideTex,plane*vec2(.53,.063)).g;
      float scum=smoothstep(.35,.71,lime*.68+wash*.55);
      float skirt=1.-smoothstep(1.295,1.307,pos.y);
      albedo*=mix(vec3(1.),vec3(.48,.749,.702),skirt*.83);
      albedo*=mix(vec3(1.),vec3(.51,.404,.307),scum*(.24+.61*skirt));
      rough=clamp(glaze+.078*lime+.34*salt-.124*nearWater,.11,.79);
      gloss=.11+.28*(1.-rough)+.08*nearWater;
    }
  }else if((level==0 && kind<3)||(level==7 && kind<2)||(level==4 && kind==2)){
    ${interiorFinish}
  }else if(kind<3){
    vec3 tu=abs(n.x)>.5?vec3(0.,0.,-n.x):vec3(abs(n.z)>.5?n.z:1.,0.,0.);
    vec3 tv=cross(n,tu);
    // 近处的侧视光线穿过实测高度场，最后一步用交点两侧的高度差插值。
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    float relief=0.;
    if(ultra>.5 && d<7.5 && kind!=2){
      float ndv=max(.24,dot(n,-ray));
      float amp=(level==1&&kind==0?.018:kind==1?.0065:.0078)*(1.-smoothstep(3.1,7.5,d));
      vec2 travel=amp*vec2(dot(ray,tu),dot(ray,tv))/ndv;
      vec2 offset=uv-travel*.47;
      float layer=0.,err=1.,prev=1.;
      float layers=cinema>.5?26.:12.;
      for(int k=0;k<26;k++){
        if(float(k)>=layers)break;
        prev=err;
        err=1.-textureGrad(heightTex,offset,dx,dy).r-layer;
        if(err<=0.)break;
        offset+=travel/(layers-1.);
        layer+=1./(layers-1.);
      }
      float edge=clamp(-err/max(.0001,prev-err),0.,1.);
      uv=offset-travel*edge/(layers-1.);
      relief=(.5-layer+edge/(layers-1.))*(1.-smoothstep(3.1,7.5,d));
    }
    float depthUV=kind==2?.0031:level==1&&kind==0?.018:kind==1?.0065:.0078;
    reliefVis=scanLight(uv,dx,dy,tu,tv,n,depthUV,d);
    vec3 sampleColor=textureGrad(colorTex,uv,dx,dy).rgb;
    float lum=dot(sampleColor,vec3(.32,.53,.15));
    albedo*=mix(vec3(1.),clamp(mix(vec3(lum),sampleColor,.18)/mean,.51,1.42),kind==2?.32:.68);
    vec3 arm=textureGrad(armTex,uv,dx,dy).rgb;
    rough=clamp(arm.g,.12,1.);
    metal=arm.b;
    contact=mix(.4,1.,arm.r);
    nm=textureGrad(normTex,uv,dx,dy).xyz*2.-1.;
    contact*=1.+.27*relief;
    n=normalize(n+(.27+.125*ultra)*(nm.r*tu+nm.g*tv));
    vec2 wearUV=uv*.37+vec2(1.13,2.71);
    float stains=texture2D(oxideTex,wearUV).g;
    float fine=texture2D(oxideTex,uv*3.77).g;
    albedo*=clamp(.87+stains*.21+fine*.11,.80,1.08);
    // 烟渍、滴水与磨损使用建筑世界坐标，打散近处容易察觉的重复纹理。
    vec2 wetUV=abs(norm.y)>.5?pos.xz:vec2(abs(norm.x)>.5?pos.z:pos.x,pos.y);
    float dampMask=texture2D(oxideTex,wetUV*vec2(.118,.21)).r;
    float pores=texture2D(oxideTex,wetUV*vec2(.69,.13)+.23).g;
    float change=smoothstep(.48,.95,dampMask*.74+pores*.57);
    albedo*=mix(vec3(1.05,1.04,1.01),vec3(.68,.65,.55),change*.24);
    if(kind==0){
      float u=abs(norm.x)>.5?pos.z:pos.x;
      // 同一张墙纸跨楼层复用时，让不同位置的渗水、返碱高度和磨损都不一样。
      float run=texture2D(oxideTex,vec2(u*.72,pos.y*.087+sin(u*.81)*.032)).g;
      float seep=smoothstep(.32,.73,stains+.31*run-.17*fine);
      float damp=seep*(1.-smoothstep(.11,.6+seep*.9,pos.y))+
        smoothstep(.54,.82,run*.64+.48*stains)*smoothstep(roomHeight-1.38,roomHeight,pos.y);
      albedo*=mix(vec3(1.),vec3(.52,.465,.397),min(.32,damp*.33));
      rough=mix(rough,.27,sat(damp*.26));
      if(level==5){
        // 火舌沿卷宗架背墙上升，灰痕积在顶板与墙交界处。
        float burn=smoothstep(.37,.68,.62*pores+.51*stains+.25*run);
        float smoke=smoothstep(roomHeight-1.3*burn-.19,roomHeight,pos.y);
        albedo*=mix(vec3(1.),vec3(.31,.251,.214),burn*smoke);
        rough=mix(rough,.92,smoke);
      }
      if(level==1||level==6){
        float seam=abs(fract(u/2.6+.25)-.5);
        float drip=(1.-smoothstep(.02,.11,seam))*smoothstep(.25,.67,run+fine*.26);
        float pipe=abs(roomHeight-pos.y-.37);
        float wet=drip*smoothstep(.0,.46,pos.y)*smoothstep(.0,.61,roomHeight-pos.y);
        albedo*=mix(vec3(1.),vec3(.43,.35,.22),wet*.79);
        contact*=1.-.39*(1.-smoothstep(.11,.49,pipe))*abs(norm.x);
        rough=mix(rough,.262,wet);
        if(episode==10){
          float waterline=.97+.042*run+.018*fine;
          float stain=1.-smoothstep(waterline-.028,waterline+.021,pos.y);
          float oldPaint=stain*(1.-smoothstep(.39,.78,.58*pores+.42*fine+.17*run));
          albedo*=mix(vec3(1.),vec3(.39,.55,.55),oldPaint);
          albedo*=1.-.31*stain*(1.-smoothstep(.01,.19,abs(pos.y-waterline)));
          albedo*=1.-.26*smoothstep(.43,.72,run*.68+pores*.48)*smoothstep(1.1,3.6,pos.y);
          rough=mix(rough,.49,.48*oldPaint);
        }else if(level==1) {
          float mortar=abs(fract(pos.y/.093)-.5);
          float joint=abs(fract(u/.247+.5*mod(floor(pos.y/.093+.5),2.))-.5);
          float brick=smoothstep(.024,.078,min(mortar,joint*2.5));
          albedo*=mix(.76+.14*pores,1.,mix(1.,brick,1.-smoothstep(2.,7.,d)));
        }
      }
      if(episode==11){
        float panel=fract(u*.537);
        float trim=1.-smoothstep(.001,.006,min(panel,1.-panel));
        vec3 aged=vec3(.51,.44,.32);
        if(pos.z<36.4) aged=vec3(.29,.37,.43);
        albedo*=mix(aged,vec3(1.),smoothstep(.78,.795,pos.y));
        albedo*=1.-.24*trim*(1.-smoothstep(0.,.795,pos.y));
      }else if(level==4||level==3||level==9){
        float line=level==3?1.23:1.05;
        if(pos.y<line)albedo*=level==3?vec3(.52,.50,.53):level==9?vec3(.65,.23,.19):vec3(.36,.57,.52);
        if(abs(pos.y-line)<.041||abs(pos.y-line-.108)<.013)albedo*=level==3?vec3(1.25,.76,.13):vec3(.32,.37,.32);
      }
      albedo*=.69+.31*smoothstep(.05,.6,pos.y);
      float streak=texture2D(oxideTex,vec2(u*2.64,pos.y*.16)).r;
      float longMark=smoothstep(.32,.89,streak)*(1.-smoothstep(.02,1.,roomHeight-pos.y+pores-.38));
      albedo*=1.-longMark*.12;
      float leakLine=(1.-smoothstep(.015,.08,abs(pos.y-.24-.18*pores-.13*run)))*change;
      albedo*=1.-leakLine*.075;
      if(level==4){
        float sheet=fract(u/1.3+.147);
        float split=(1.-smoothstep(.002,.008,min(sheet,1.-sheet)))*(.25+.6*change);
        albedo*=1.-split*.5;
      }
    }
    if(kind==1){
      float rubbed=texture2D(oxideTex,pos.xz*.235).r;
      float stain=smoothstep(.31,.81,dampMask*.63+rubbed*.53+pores*.11);
      albedo*=mix(vec3(1.),vec3(.62,.66,.60),stain*.22);
      // 低处积水、养护蜡和混凝土磨面。法线和反射清晰度同时受湿膜影响。
      float film=smoothstep(level==3?.34:.31,level==3?.56:.72,.58*dampMask+.28*rubbed+.29*pores);
      gloss=.12;
      if(episode==10){
        float tread=abs(mod(pos.x+.21,5.2)-2.6);
        float rubber=1.-smoothstep(.042,.141,abs(tread-.68)+.052*pores);
        float soak=smoothstep(.29,.73,.61*dampMask+.31*pores+.24*stains);
        albedo*=1.-.24*soak-.18*rubber;
        float span=1.-smoothstep(12.7,13.7,abs(pos.x-32.5));
        float shadow=span*(1.-smoothstep(.58,1.61,abs(pos.z-35.1)));
        contact*=1.-shadow*.6;
        albedo*=1.-shadow*.27;
        rough=mix(.79,.224,soak)*(1.-.19*rubber);
        gloss=.094+.236*soak;
        n=normalize(mix(n,vec3(0.,1.,0.),.42*soak));
      }else if(level==4||level==1){
        vec2 tc=pos.xz/(level==4?.48125:.55);
        vec2 tile=fract(tc)-.5, edge=.5-abs(tile);
        float joint=min(edge.x,edge.y);
        float aa=clamp(fwidth(joint),.001,.06);
        float lip=1.-smoothstep(.002-aa,.013+aa,joint);
        float finish=hash(floor(tc));
        vec2 bevel=sign(tile)*(1.-smoothstep(vec2(.006),vec2(.031+aa),edge));
        n=normalize(mix(vec3(0.,1.,0.),n,.37)+vec3(bevel.x,0.,bevel.y)*.137);
        albedo*=(1.-lip*.22)*(.943+.102*finish);
        rough=level==4?mix(.22,.48,.44*finish+.56*(1.-film)):mix(.32,.63,rubbed);
        rough=mix(rough,.84,lip);
        gloss=(level==4?.32:.185)*(1.-lip);
        metal=.014;
      }else if(level==8){
        // 交错木条沿各自的纹理方向反射，漆膜在人走过的过道被磨薄。
        vec2 grain=vec2(pos.x+pos.z,pos.x-pos.z)*.7071;
        vec2 board=floor(grain/.78);
        if(mod(board.x+board.y,2.)>.5) grain=grain.yx;
        float fibre=texture2D(oxideTex,grain*vec2(.13,3.2)).g;
        float path=1.-smoothstep(.57,1.74,abs(pos.x-29.9));
        albedo*=.87+.285*fibre;
        rough=clamp(.212+.19*fibre+.191*path,.25,.59);
        gloss=.317-.094*path;
      }else if(level==5){
        float track=abs(fract(pos.x/2.6)-.5);
        float polish=1.-smoothstep(.06,.37,track+.24*pores);
        rough=mix(.739,.397,polish);
        gloss=.095+.135*polish;
        albedo*=.87+.125*polish+.103*pores;
      }else if(level==6){
        vec2 panel=pos.xz/vec2(1.3,.65);
        vec2 margin=abs(fract(panel+.5)-.5)*vec2(1.3,.65);
        float lip=1.-smoothstep(.002,.008+fwidth(panel.y)*.3,min(margin.x,margin.y));
        float oil=smoothstep(.38,.66,.57*pores+.69*dampMask);
        rough=mix(.574,.238,oil)+.21*lip;
        metal=.45;gloss=.23+.14*oil;
        albedo*=vec3(.95,.949,.918)*(1.-.36*lip-.18*oil);
      }else if(level==3){
        if(cinema>.5){
          // 地坪低洼处积水，薄水膜将水泥凹凸填平，积水边缘仍保留轮胎印。
          vec2 bay=pos.xz*vec2(.094,.151);
          float sink=texture2D(oxideTex,bay+.763).r;
          float pool=smoothstep(.391,.473,.74*sink+.26*pores+.138*rubbed);
          film=max(film,pool);
          albedo*=1.-.23*pool;
          contact*=1.-.143*pool;
        }
        rough=mix(.775,.137,film);
        gloss=.065+.45*film;
        if(cinema>.5)rough=mix(rough,.088,film*film);
        n=normalize(mix(n,vec3(0.,1.,0.),.18+.77*film));
        albedo*=1.-.18*film;
        vec2 stripe=abs(fract(pos.xz/vec2(5.2,7.8)+vec2(0.,.15))-.5);
        if(stripe.x>.491&&stripe.y<.28)albedo+=vec3(.36,.31,.17)*lum*smoothstep(.19,.52,fine);
        float groove=min(abs(fract(pos.x/5.2)-.5),abs(fract(pos.z/5.2)-.5));
        albedo*=1.-.28*(1.-smoothstep(.0005,.0019+fwidth(groove),groove));
      }
    }
    if(kind==2){
      vec2 f=abs(fract(pos.xz/.65)-.5)*.65;
      float seam=min(f.x,f.y);
      float aa=min(.014,max(.0008,fwidth(seam)));

      if(level==7||level==8)albedo*=.77+.23*smoothstep(.002,.045,seam);
      float leak=smoothstep(.45,.81,texture2D(oxideTex,pos.xz*.159).g+.24*fine);
      albedo*=mix(vec3(1.),vec3(.63,.52,.36),leak*.18);

    }
  }else if(kind==3){
    vec3 weights=abs(n);
    vec2 projUV=weights.x>weights.z?pos.zy:pos.xy;
    if(weights.y>.65)projUV=pos.xz;
    projUV*=.86;
    vec3 spot=texture2D(oxideTex,projUV).rgb;
    vec3 arm=texture2D(oxideArm,projUV).rgb;
    vec3 oxide=texture2D(oxideN,projUV).xyz*2.-1.;
    float paint=smoothstep(.09,.38,base.r-base.g);
    float damage=smoothstep(.058,.287,spot.r-spot.g)*(.7-.52*paint);
    albedo=base*(.804+spot.g*.478);
    albedo=mix(albedo,spot*vec3(.84,.69,.54),damage*(level==7?.09:.17));
    n=normalize(n+vec3(oxide.x,oxide.y,oxide.x)*(level==7?.049:.083+.13*damage));
    contact=.53+.47*arm.r;
    rough=clamp(.23+arm.g*.64-.17*paint,.18,.9);
    metal=arm.b*.42;
    gloss=.084+.16*paint;
    if(level==8 && pos.z<15.64 && pos.z>7.77 && abs(pos.y-.72)<.033 && abs(n.y)>.9){
      float fibre=texture2D(oxideTex,pos.xz*vec2(.174,5.)).g;
      albedo=base*(.79+.49*fibre);
      rough=.23+.217*fibre;gloss=.38;metal=0.;
    }else if(level==2 && base.b>base.r+.04){
      rough=.155+arm.g*.158;metal=.82;gloss=.48;
    }else{
      albedo=mix(albedo,base,.4);
      albedo=mix(albedo,vec3(dot(albedo,vec3(.3,.59,.11))),.14);
      rough=mix(.79,rough,.28);
      metal*=.52;
      gloss*=.55;
    }
  }
  if(kind==0 || kind==5){
    vec2 wallUV=vec2(abs(norm.x)>.5?pos.z:pos.x,pos.y);
    vec3 flake=texture2D(oxideTex,wallUV*vec2(.312,.178)+.447).rgb;
    float split=texture2D(oxideTex,wallUV*vec2(1.117,.193)).g;
    float leak=texture2D(oxideTex,wallUV*vec2(.132,.27)).r;
    float end=1.-smoothstep(.0,.87,min(roomHeight-pos.y,pos.y));
    float field=.39*leak+.41*flake.r+.28*split+.132*end;
    float run=texture2D(oxideTex,wallUV*vec2(.081,.32)+.137).g;
    float damage=smoothstep(.384,.714,run*.73+leak*.41)*(.35+.65*end);
    albedo*=mix(vec3(1.),vec3(.589,.507,.436),damage);
    if(level==2){
      float glaze=smoothstep(1.89,2.01,pos.y+.12*split);
      albedo=mix(albedo,vec3(.72,.689,.565)*(.55+.47*run+.25*split),glaze*.69);
      rough=mix(rough,.773,glaze);
    }
    float exposed=smoothstep(.698,.741,field);
    float lip=smoothstep(.661,.697,field)-exposed;
    albedo*=1.-lip*.28;
    albedo=mix(albedo,flake*vec3(.77,.674,.571),exposed*(level==0?.41:.69));
    rough=mix(rough,.91,exposed);
    contact*=1.-.21*end*split;
  }
  // 返潮从地脚、顶板接缝及排水带开始。让实测裂纹只在局部脱层。
  if(cinema>.5 && (kind==0 || kind==5 || kind==2 || kind==1)){
    bool above=kind==2;
    bool under=kind==1;
    vec2 surface=(above||under)?pos.xz:vec2(abs(norm.x)>.5?pos.z:pos.x,pos.y);
    vec2 seed=vec2(float(level)*.413,float(level)*.762)+.12*floor((pos.x+pos.z-surface.x)*.3846)*vec2(float(!above&&!under),0.);
    vec2 q=surface+seed;
    vec3 patina=texture2D(oxideTex,q*vec2(.087,.13)).rgb;
    float dust=texture2D(oxideTex,q*.38+.7).g;
    float wetArea=smoothstep(.22,.58,.84*patina.r+.26*dust-.33*patina.b);
    float runoff=texture2D(oxideTex,q*vec2(1.89,.123)+.317).g;
    if(under){
      if(level!=2){
        // 地坪与短绒只在局部泛黄，细小污点不跟随相机。
        float scuff=texture2D(oxideTex,q*vec2(.97,1.17)).r;
        float rim=smoothstep(.33,.5,patina.g*.61+dust*.36+scuff*.23);
        float stain=(1.-smoothstep(.165,.31,dust))*(.24+.72*wetArea);
        float mark=.18*stain+.39*wetArea*(1.-rim)*(.38+scuff);
        albedo*=1.-vec3(.74,.92,1.08)*mark;
      }
    }else{
      float edge=above?0.:1.-smoothstep(.0,.92,min(pos.y,roomHeight-pos.y));
      float delamination=smoothstep(.19,.53,wetArea*.42+.36*edge+.245*dust-.12*runoff);
      vec2 scale=vec2(.293,.333);
      vec3 chip=texture2D(spallTex,q*scale+.031*patina.rg).rgb;
      float fissure=1.-smoothstep(.355,.568,chip.r);
      float breakOff=(1.-smoothstep(.094,.183,chip.r-chip.g))*delamination;
      float dampSeam=delamination*(.72*fissure+.26*runoff+.32*(1.-dust));
      float strength=above?(level==0?.24:.47):(level==0?.44:level==7?.36:.89);
      if(level==2)strength*=mix(.43,1.,smoothstep(1.68,2.04,pos.y));
      albedo*=1.-min(.76,dampSeam*strength)*vec3(.87,.94,1.);
      albedo=mix(albedo,vec3(.429,.368,.304)*(.58+.82*dust),breakOff*strength);
      rough=mix(rough,.92,breakOff*strength);
    }
  }
  ${weathering}
  ${patina}
  float defect=damage.x;
  ${spillDust}
  ${millwork}
  ${mosaicShader}
  ${wallSectionShader}
  ${printShader}
  float incidence=max(.0,dot(-ray,n));
  float cone=dot(aim,ray);
  float hotspot=pow(max(0.,cone),43.);
  float torch=flash*(.45*smoothstep(.83,.97,cone)+1.75*hotspot+.026)*
      (.23+.77*incidence)/(1.+.056*d*d);
  torch*=mix(.36,1.,smoothstep(.45,2.85,d));
  torch*=.92+.08*cos(acos(clamp(cone,-1.,1.))*47.);
  if(throwShadow>.5 && torch>.004)torch*=1.-.87*occluded(torchDepth,torchMatrix,pos,normalize(norm),torchSource,.00196);
  torch*=mix(.43,1.,reliefVis.y);
  vec3 tint=vec3(1.,.962,.87)*torch;
  // 从已绘制的灯光深度反推第一处命中面。复用同一帧的遮挡，不从 CPU 回读像素。
  if(ultra>.5 && throwShadow>.5 && d<10.){
    float depthZ=texture2D(torchDepth,vec2(.5)).r;
    float reach=.085*22./max(.085,22.-depthZ*(22.-.085));
    vec3 centerRay=normalize(cameraPosition+aim*5.4-torchSource);
    vec3 delta=torchSource+centerRay*max(.0,reach-.19)-pos;
    float range2=dot(delta,delta);
    float hit=max(.0,dot(n,delta)*inversesqrt(range2+.04));
    vec3 bounce=level==2?vec3(.48,.803,.819):level==4?vec3(.67,.814,.658):
                level==0?vec3(1.,.748,.356):vec3(.93,.696,.461);
    float fall=(1.-smoothstep(5.,9.,reach))*(1.-smoothstep(8.,10.,d));
    tint+=flash*hit*bounce*fall*.365/(1.+range2*1.93);
  }
  if(scoutPower>.001){
    vec3 toWall=pos-scout;
    float fall=dot(toWall,toWall);
    float coneLamp=dot(normalize(toWall),scoutAim);
    float value=smoothstep(.887,.991,coneLamp)*max(.05,dot(n,-normalize(toWall)))/(1.+fall*.33);
    tint+=vec3(2.4,1.33,.44)*scoutPower*value;
  }
  for(int i=0;i<3;i++){
    if(i>=beamCount)break;
    vec3 rd=pos-peers[i];
    vec3 facing=normalize(rd);
    float lamp=smoothstep(.84,.988,dot(facing,rays[i]))*max(0.,dot(n,-facing));
    tint+=vec3(1.,.924,.746)*lamp*1.35/(1.+.095*dot(rd,rd));
  }
  // 静态辐照度由实际场景离线追踪。灯罩辉光和移动光源仍在后面叠加。
  vec3 diffuseLight=light;
  if(kind<3){
    vec3 encoded=texture2D(irradianceTex,bakedUV).rgb;
    vec3 energy=1.5*encoded*encoded/max(vec3(.035),1.-encoded*encoded);
    float lift=level==0?.16:level==2?.124:level==9?.178:.135;
    float conversion=level==2?.83:level==8?.78:level==0?.91:1.03;
    vec3 indirect=vec3(lift)+.92*(1.-exp(-conversion*energy));
    // 保留背光处偏冷的反弹光。仅重分配建筑面上的烘焙照度，不压暗手电、窗光和最终声呐。
    if(level!=9){
      float irradiance=dot(energy,vec3(.24,.68,.08));
      float indirectOnly=1.-smoothstep(.045,.89,irradiance);
      float shadeWeight=level==2?.34:level==7?.78:1.;
      vec3 shade=mix(vec3(1.),vec3(.64,.716,.79),indirectOnly*shadeWeight);
      vec3 sunlit=vec3(1.064,1.045,1.021);
      vec3 balance=mix(shade,sunlit,smoothstep(.72,1.81,irradiance));
      indirect*=mix(vec3(1.),balance,.46+.29*ultra+.25*cinema);
    }
    if(level==0)indirect*=vec3(1.,.98,.902);
    if(level==2)indirect*=vec3(.842,.972,1.01);
    if(kind==2)indirect+=light*.24;
    float strength=level==9?.31:level==2?.54:level==0?.76:level==7?.72:.81;
    diffuseLight=mix(light,indirect,strength*(.62+.21*ultra+.17*cinema));
  }
  vec3 lamps=diffuseLight*sceneLight;
  vec3 shaftLight=vec3(0.);
  if(level!=9 && kind!=4){
    vec3 windowRay=sideLight(pos+norm*.018,n);
    vec3 hue=(level==4||level==1||level==3)?vec3(.69,.843,1.):vec3(1.,.736,.434);
    lamps+=sceneLight*hue*(windowRay.y*1.76+windowRay.z*.47);
    if(ultra>.5 && (level!=0 || cinema>.5)){
      float lengthRay=min(13.,d);
      float sum=0.;
      float slices=cinema>.5?22.:6.;
      for(int k=0;k<22;k++){
        if(float(k)>=slices)break;
        vec3 sampleAt=cameraPosition+ray*((float(k)+.5)*lengthRay/slices);
        sum+=sideLight(sampleAt,vec3(0.)).x;
      }
      shaftLight=hue*sceneLight*((cinema>.5?(level==2?.085:level==0?.061:.107):.0582)*lengthRay*sum/slices);
    }
  }
  if(level==2 && kind!=4) {
    vec2 projected=pos.xz+(roomHeight-pos.y)*vec2(.61,-.27);
    vec2 cell=projected/2.6;
    vec2 sunlightUV=floor(cell)+.5+(smoothstep(.008,.053,fract(cell))-.5)*(1.-smoothstep(.07,.16,fract(cell)))+
      smoothstep(.943,.992,fract(cell))*.5;
    float sun=texture2D(skylights,sunlightUV/floorSize).r;
    float softSun=texture2D(skylights,cell/floorSize).r;
    float weight=clamp(dot(n,normalize(vec3(.61,1.,-.27))),0.,1.);
    float roofExit=texture2D(skylights,(cell+vec2(.38,-.168))/floorSize).r;
    sun*=.31+.69*roofExit;
    float penumbra=.014+max(0.,roomHeight-pos.y)*.006+min(.08,length(fwidth(projected)));
    float glass=roofPane(cell,penumbra);
    vec3 radiance=vec3(1.18,.925,.659)*(sun*(.108+1.16*glass)+softSun*.121)*weight;
    float breadth=clamp(1.-abs(.47-pos.y)*.45,0.,1.);
    lamps=lamps*vec3(1.075,1.026,1.)+sceneLight*(radiance+vec3(.023,.051,.048)*breadth);
    if(cinema>.5){
      // Skylight dirt stays on the pane as its projection crosses the tile
      // joints. Separate the warmer key from the cooler, shaded arcade.
      float scale=texture2D(oxideTex,projected*.207+vec2(.17,.3)).g;
      float salt=texture2D(oxideTex,projected*vec2(.72,.057)).r;
      float clean=smoothstep(.16,.69,scale*.7+salt*.46);
      float exposed=smoothstep(.025,.75,glass*sun*weight);
      lamps*=mix(vec3(.65,.725,.785),vec3(1.14,1.033,.94),exposed);
      lamps+=sceneLight*radiance*mix(.03,.78,clean);
    }
    if(kind==1)lamps=lamps*.87+vec3(.025,.035,.032);
    // 逐步投向屋顶。顶上有 1.62 米深的采光井，光线还必须穿过上口。
    float pathLength=min(24.,d);
    float count=cinema>.5?52.:ultra>.5?15.:8.;
    float stepLength=pathLength/count;
    float integral=0.;
    float jitter=.23+.54*hash(gl_FragCoord.xy);
    for(int k=0;k<52;k++){
      if(float(k)>=count)break;
      vec3 q=cameraPosition+ray*stepLength*(float(k)+jitter);
      vec2 at=(q.xz+(roomHeight-q.y)*vec2(.61,-.27))/2.6;
      float gap=textureLod(skylights,at/floorSize,0.).r;
      if(gap>.02){
        float exitPane=textureLod(skylights,(at+vec2(.38,-.168))/floorSize,0.).r;
        float drift=textureLod(oxideTex,q.xz*.08+q.y*.06+vec2(clock*.003,0.),3.).g;
        integral+=gap*(.14+.86*exitPane)*roofPane(at,.018)*(.54+.81*drift);
      }
    }
    shaftLight+=vec3(1.,.849,.643)*integral*stepLength*(cinema>.5?.057:.037)*sceneLight;
  }else if(level==0){
    vec2 bay=pos.xz/2.6;
    vec2 corner=floor(bay*.5), f=smoothstep(vec2(.0),vec2(1.),fract(bay*.5));
    float bank=mix(mix(hash(corner),hash(corner+vec2(1.,0.)),f.x),
                   mix(hash(corner+vec2(0.,1.)),hash(corner+vec2(1.,1.)),f.x),f.y);
    lamps*=.754+.431*bank;
    if(cinema>.5 && kind<3){
      float tube=smoothstep(.19,.76,bank);
      lamps*=mix(vec3(.66,.72,.73),vec3(1.08,1.047,.963),tube);
    }
    if(kind<3){
      float source=dot(lamps,vec3(.3,.59,.11));
      float cone=smoothstep(.179,.731,source);
      lamps*=mix(vec3(.881,.91,.94),vec3(1.226,1.201,1.168),cone);
    }
    if(kind==1)lamps*=.92+.087*clamp(dot(light,vec3(.37,.47,.16)),.0,1.);
    if(omen.w>0.)lamps*=1.-omen.w*(.18+.72*smoothstep(-1.,.55,cos(length(pos.xz-omen.xy)*.91-omen.z*1.8+bank*.3)));
  }else if(level==4){
    float shade=.5+.5*sin(pos.x*.59+pos.z*.617);
    lamps*=mix(vec3(.67,.81,.91),vec3(1.12,1.089,.94),shade);
    float kick=1.-smoothstep(.0,1.3,pos.y);
    lamps+=sceneLight*vec3(.001,.044,.031)*kick*(.5+.5*shade);
    if(omen.w>0.){
       vec2 relative=pos.xz-omen.xy;
       float sweep=dot(relative,vec2(cos(omen.z*1.51),sin(omen.z*1.51)))/max(.15,length(relative));
       float shutter=.29+.71*smoothstep(.19,.92,abs(sweep));
       tint+=vec3(.73,.13,.065)*omen.w*(.14+shutter/(1.+.014*dot(relative,relative)));
    }
  }else if(level==7){
    float rim=.5+.5*cos((pos.x+pos.z)*1.207);
    lamps*=mix(vec3(.96,.88,.81),vec3(1.045,1.015,.966),rim);
    lamps+=vec3(.008,.017,.033)*(1.-rim);
    float sconce=exp(-pow(abs(pos.y-1.75),2.)*1.21);
    lamps*=.84+.22*sconce+.1*rim;
    lamps+=sceneLight*vec3(.08,.043,.016)*rim*sconce;
    if(omen.w>0.){
       float slat=dot(pos.xz-omen.xy,drift)+pos.y*.85-omen.z*.93;
       tint+=vec3(.41,.218,.073)*omen.w*pow(.5+.5*cos(slat*3.),8.);
    }
  }
  // 桥架、档案架与舞台遮扉截光。条带固定在世界坐标，避免跟着镜头滑动。
  if(level==1||level==6||level==5){
    float reach=clamp((roomHeight-pos.y)*.31,.0,1.);
    float span=level==5?.68:level==1?.393:.51;
    float projected=(pos.x+.33*pos.z+.39*pos.y)/span;
    float shutter=smoothstep(.045,.12+.14*reach,abs(fract(projected)-.5));
    float fall=.5+.5*cos(pos.z*1.23-pos.y*.34);
    lamps*=1.-reach*(1.-shutter)*fall*.145;
    if(level==5)lamps*=mix(vec3(.74,.84,.96),vec3(1.12,1.05,.91),fall);
    if(level==6)lamps+=sceneLight*vec3(.061,.022,.004)*fall*(1.-reach);
    if(omen.w>0.){
      float cut=dot(pos.xz-omen.xy,drift)-omen.z*1.47;
      float surge=exp(-abs(cut)*.63)*omen.w;
      if(level==1) tint+=mix(vec3(.12,.33,.56),vec3(.76,.226,.052),alternate)*surge;
      if(level==5) lamps*=1.-omen.w*(alternate*.45+.45*(1.-shutter)*sin(cut));
      if(level==6)tint+=vec3(.47,.14,.034)*surge*(.51+.49*alternate);
    }
  }else if(level==3){
    lamps*=mix(vec3(.74,.92,1.08),vec3(1.04,1.02,.92),smoothstep(.12,2.4,pos.y));
    if(omen.w>0.){
      vec2 q=pos.xz-omen.xy;
      float crosslane=dot(q,vec2(-drift.y,drift.x))+.31*sin(omen.z*.87);
      float along=dot(q,drift);
      float width=.24+max(along,.0)*.101;
      float beam=exp(-pow(abs(abs(crosslane)-.79)/width,2.)-abs(pos.y-.63)*1.24);
      tint+=mix(vec3(1.1,1.,.74),vec3(1.,.081,.01),alternate)*beam*omen.w*smoothstep(-.33,1.,along);
    }
  }else if(level==8){
    vec2 marks=mod(pos.xz+vec2(pos.y*.48,0.)+vec2(3.9,2.6),vec2(7.8,5.2))-vec2(3.9,2.6);
    float stage=exp(-dot(marks,marks)*.58);
    lamps*=.68+.49*stage;
    if(pos.z<23. && pos.z>6. && abs(pos.x-29.9)<15.){
      float h=max(0.,4.744-pos.y);
      float lampID=clamp(floor((pos.x-29.9)/(3.4+.08*h)+.5),-3.,3.);
      vec2 axis=vec2(29.9+lampID*(3.4+.08*h),14.41+.411*h);
      float beam=1.-smoothstep(.32+.138*h,.36+.344*h,length(pos.xz-axis));
      tint+=vec3(.88,.512,.216)*beam*sceneLight;
    }
    tint+=vec3(.12,.059,.012)*stage*sceneLight;
    if(omen.w>0.){
      vec2 q=pos.xz-omen.xy-drift*(2.+sin(omen.z));
      tint+=vec3(.61,.38,.21)*(1.-smoothstep(.51,1.44,length(q)))*omen.w;
    }
  }
  float keyVisible=1.;
  if(keyPower>.01&&kind!=4){
    float blockage=occluded(ceilingDepth,ceilingMatrix,pos,normalize(norm),keyLamp,.0042);
    float strength=min(1.,keyPower)*(1.-smoothstep(1.,7.9,length(keyLamp-pos)));
    keyVisible=1.-strength*(1.-(1.-blockage)*reliefVis.x);
    lamps*=mix(level==0?.56:.48,1.,keyVisible);
  }
  if(level==3&&autoLamp>.001){
    vec3 rail=vec3(-autoDir.z,0.,autoDir.x);
    for(int side=0;side<2;side++){
      vec3 to=pos-autoSource-rail*(side==1?.573:-.573);
      float dist=length(to);
      vec3 forward=normalize(to);
      float spot=smoothstep(.86,.985,dot(autoDir,forward));
      float cutoff=1.-smoothstep(.24,.61,to.y);
      float nm=.16+.84*max(0.,dot(-forward,n));
      lamps+=autoLamp*vec3(1.,.824,.537)*spot*cutoff*nm*7.46/(1.+dist*dist*.136);
    }
  }
  lamps*=1.-.06*flicker*sin(pos.z*2.);
  lamps=mix(lamps,lamps*vec3(1.4,.27,.18),alarm);
  // 灯盘反射与近距离手电反射分别使用表面粗糙度，法线也影响漫反射。
  vec3 bulb=vec3(0.);
  vec3 sheen=vec3(0.), scatter=vec3(0.);
  if(kind!=4&&d<23.){
    for(int i=0;i<5;i++){
      vec4 source=practicals[i];
      if(source.w<=0.)break;
      // 遮挡只作用于对应灯盘的高光，邻灯和环境反射仍可见。
      if(distance(source.xyz,keyLamp)<.35)source.w*=keyVisible;
      vec3 incident=source.xyz-pos;
      float len2=dot(incident,incident);
      vec3 l=normalize(incident);
      float ndl=dot(l,n);
      float weight=source.w/(.64+len2);
      bulb+=l*weight;
      if(ndl>0.){
        // 矩形灯罩的镜像投影沿地面拉长，粗糙处高光更宽更弱。
        if(kind==1 && gloss>.06 && level!=2){
          vec3 reflected=reflect(ray,n);
          vec2 delta=incident.xz-reflected.xz*incident.y/max(.075,reflected.y);
          vec2 spread=vec2(.63,.23)+rough*vec2(.58,.26);
          vec2 err=max(abs(delta)-spread,vec2(0.));
          float tail=exp(-dot(err,err)/(.062+rough*rough*(1.9+.096*len2)));
          float gain=(.12+.56*pow(1.-max(.0,dot(n,-ray)),2.))*(1.-rough);
          sheen+=practicalTints[i]*source.w*tail*gain*gloss*1.64;
        }
        float tight=mix(122.,12.,rough);
        vec3 h=normalize(l-ray);
        float scale=pow(max(0.,dot(n,h)),tight)*(1.-.8*rough);
        if(ultra>.5){
          // GGX 粗糙度分布和 Smith 几何衰减。湿漆的窄高光随视角移动。
          float Nh=max(0.,dot(n,h)),Nv=max(.035,dot(n,-ray));
          float a=max(.12,rough*rough),a2=a*a;
          float f=Nh*Nh*(a2-1.)+1.;
          float D=a2/(3.14159*f*f);
          float k=(rough+1.)*(rough+1.)*.125;
          float G=Nv*ndl/((Nv*(1.-k)+k)*(ndl*(1.-k)+k));
          vec3 F=mix(vec3(.04),albedo,metal);
          F+=(1.-F)*pow(1.-clamp(dot(l,h),.0,1.),5.);
          sheen+=practicalTints[i]*source.w*min(vec3(.49),D*G*F/(4.*Nv+.001))*(1.8/(1.+len2*.22));
          scale*=.63;
        }
        sheen+=practicalTints[i]*source.w*scale*(gloss*.62+.072+.14*metal)*(.48+1.34/(1.+len2*.24));
      }
      vec3 lm=source.xyz-cameraPosition;
      float along=clamp(dot(lm,ray),0.,d);
      float radius=length(ray*along-lm);
      scatter+=practicalTints[i]*source.w*.034*exp(-radius*radius*.87)*smoothstep(.9,2.7,along);
    }
  }
  // 混合可见光源方向，走过两个灯盘的中线时，压纹的受光侧平滑过渡。
  float directWeight=smoothstep(.0,.048,length(bulb))*(1.-smoothstep(15.,23.,d));
  bulb/=max(.0001,length(bulb));
  vec3 halfV=normalize(bulb-ray+vec3(0.,.00001,0.));
  float slope=max(0.,dot(n,bulb))-max(0.,dot(normalize(norm),bulb));
  slope*=directWeight;
  float shininess=mix(108.,7.,rough*rough);
  float spec=directWeight*pow(max(0.,dot(n,halfV)),shininess);
  float fresnel=.035+.965*pow(1.-min(1.,incidence),5.);
  float kSpec=(1.-rough*.75)*(.05+gloss+.28*metal+fresnel*.23);
  if(level==0){sheen*=kind==1?.22:.48;scatter*=.75;kSpec*=kind==1?.23:.63;}
  // 粗糙织物在掠射角下呈宽而暗的纤维反光，不产生抛光地面的白点。
  if(kind==1 && (level==0 || level==7)){
    float fuzz=pow(1.-clamp(incidence,.0,1.),3.)*rough;
    sheen*=.37;
    kSpec*=.36;
    lamps+=diffuseLight*sceneLight*fuzz*(.12+.11*contact);
  }
  vec3 color=albedo*(lamps*(1.+slope*.79)+tint)*contact;
  color+=kSpec*contact*(spec*lamps+(.08+.86*pow(incidence,shininess))*torch);
  color+=(sheen*contact+scatter)*sceneLight;
  if(cinema>.5&&level!=9&&kind!=4){
    // 手电和局部光源保持高光细节，降低背光区域的环境填充。
    float key=dot(diffuseLight,vec3(.3,.58,.12));
    float spill=smoothstep(.18,.87,key);
    float gain=mix(.72,1.083,spill);
    gain=mix(gain,1.,smoothstep(.04,.64,torch+dot(shaftLight,vec3(.4,.5,.1))));
    color*=mix(vec3(.903,.971,1.03),vec3(1.035,1.012,.979),spill)*gain;
    if(level==0){
      float down=abs(pos.y-roomHeight);
      float cushion=0.;
      vec3 localLux=vec3(.0);
      // 根据固定灯位采样，玩家转身或最近的五盏灯换位时，地面的亮斑不会跳变。
      vec2 center=floor(pos.xz/2.6)+.5;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 cell=center+vec2(float(i),float(j));
        vec2 offset=cell*2.6-pos.xz;
        float energy=texture2D(skylights,cell/floorSize).r*1.275;
        cushion+=energy*exp(-dot(offset,offset)*.379)*(.57+.43*abs(n.y));
        // 矩形灯盘的近场照度。天花板被灯罩外沿照亮，靠墙的一面留有软衰减。
        if(energy>.001 && kind<3){
          vec2 delta=offset-clamp(offset,vec2(-.59,-.256),vec2(.59,.256));
          vec3 incoming=vec3(delta.x,roomHeight-.102-pos.y,delta.y);
          float r2=dot(incoming,incoming);
          float lambert=max(.0,dot(n,normalize(incoming)));
          float spill=kind==2?.42:kind==1?1.78:1.21;
          float link=(1.-smoothstep(2.2,3.81,length(offset)))*energy*lambert/(.62+r2);
          vec3 temperature=mix(vec3(.987,1.,.887),vec3(1.,.843,.61),hash(cell));
          localLux+=temperature*spill*link*(distance(keyLamp.xz,pos.xz+offset)<.36?keyVisible:1.);
        }
      }
      float direct=dot(diffuseLight,vec3(.29,.58,.13));
      color*=.756+.265*smoothstep(.26,.83,direct);
      color+=albedo*(vec3(.21,.19,.13)*cushion*(.83+.18*exp(-down))+localLux)*sceneLight*contact;
    }
  }
  if(level==7&&scoutPower>.05){
     // 沿视线积分提灯的半透明光锥，视线在实体墙面截止。
     vec3 origin=cameraPosition-scout;
     float distanceToLamp=length(origin);
     float volume=.0;
     for(int i=0;i<6;i++){
       float h=clamp(distanceToLamp-3.+float(i)*1.12,0.,d);
       vec3 q=origin+ray*h;
       float depth=dot(q,scoutAim);
       float radial=length(q-depth*scoutAim);
       volume+=(1.-smoothstep(.09,max(.1,.42*depth),radial))*step(.1,depth)*step(h+.01,d)/(1.+depth*depth*.28);
     }
     color+=vec3(.126,.076,.031)*volume*scoutPower;
  }
  if(kind==1&&wet>.01){
    vec4 proj=mirrorVP*vec4(pos,1.);
    vec2 uv2=proj.xy/proj.w*.5+.5;
    float travel=1.;
    if(cinema>.5){
      // 镜面 pass 在 A 通道存物体至镜面占整条光路的比例。接触点的反射不漂，
      // 远处窗格由真实的反射向量决定偏折。用齐次坐标避免掠射角下求长距离交点。
      travel=textureLod(mirrorTex,uv2,.85).a;
      vec3 optical=normalize(mix(vec3(0.,1.,0.),n,level==2?.37:.122));
      vec3 bounce=reflect(ray,optical);
      vec4 outgoing=mirrorVP*vec4(bounce*d,0.);
      vec4 hit=mix(proj,outgoing,travel);
      vec2 delta=.5*hit.xy/max(.01,hit.w)+.5-uv2;
      float extent=level==2?.069:.033;
      uv2+=delta*inversesqrt(1.+dot(delta,delta)/(extent*extent));
    }else uv2+=n.xz*(level==2?.04:.028);
    vec3 reflection=texture2D(mirrorTex,clamp(uv2,.003,.997)).rgb;
    float slick=level==2?1.:smoothstep(.18,.71,texture2D(oxideTex,pos.xz*.23+.33).r);
    if(cinema>.5){
      // 反射核按视角拉长。水波保留清晰倒影，干燥的地坪只保留宽光带。
      float cone=rough*rough*(.42+.58*incidence)*(.165+1.17*travel);
      vec2 radius=vec2(.019,.069)*cone;
      // 取锥足迹的短轴估计 mip，防止远处的反射灯带碎成离散亮点。
      float lod=clamp(log2(1.+cone*21.),0.,5.);
      vec2 turn=vec2(.307,.952);
      vec3 imageSum=textureLod(mirrorTex,uv2,lod).rgb*2.;
      for(int k=0;k<14;k++){
        vec2 delta=turn*radius*sqrt((float(k)+.5)/14.);
        imageSum+=textureLod(mirrorTex,clamp(uv2+delta,.002,.998),lod).rgb;
        turn=mat2(-.73737,.67549,-.67549,-.73737)*turn;
      }
      reflection=imageSum/16.;
    }
    if(level==2){
      float coast=clamp(.04+.94*pow(1.-incidence,3.1),.095,.94);
      if(cinema>.5){
        float path=poolHeight/max(.3,incidence);
        color*=mix(vec3(.988,.958,.942),vec3(.63,.743,.759),1.-exp(-.96*path));
        coast=.119+.84*pow(1.-incidence,2.78);
      }
      if(ultra>.5){
        // 泳池地面没有开裂贴图，复用其纹理单元。相机投影随探头滚转，水线的偏移趋于零。
        vec4 waterClip=submergedVP*vec4(pos,1.);
        vec2 screen=.5+.5*waterClip.xy/max(.01,waterClip.w);
        vec4 hull=textureLod(failureTex,screen,.0);
        float h=clamp((hull.a-.25)/.75,.0,.91);
        vec4 distorted=submergedVP*vec4(pos.x+n.x*h*.31,pos.y,pos.z+n.z*h*.31,1.);
        vec2 delta=.5+.5*distorted.xy/max(.01,distorted.w)-screen;
        vec4 bent=textureLod(failureTex,clamp(screen+delta,0.,1.),.0);
        vec4 leg=mix(hull,bent,smoothstep(.05,.21,bent.a));
        float cover=smoothstep(.015,.218,leg.a);
        color=mix(color,leg.rgb*(.78+.28*caustic(pos.xz,clock))+.113*color,cover);
      }
      color=mix(color,reflection*vec3(.924,.977,.993),wet*coast);
      color=mix(color,vec3(.78,.878,.844),.53*min(1.,spindrift));
      color+=reflection*(cinema>.5?.032:.07);
    }else{
      vec2 blur=vec2(.002,.016)*rough*rough;
      if(ultra>.5&&cinema<.5)reflection=reflection*.44+.28*(texture2D(mirrorTex,clamp(uv2+blur,.003,.997)).rgb+texture2D(mirrorTex,clamp(uv2-blur,.003,.997)).rgb);
      float weight=(1.-smoothstep(.36,.85,rough))*(.45+.55*slick)*(.29+.71*pow(1.-incidence,2.));
      if(cinema>.5){
        weight=(1.-smoothstep(.29,.81,rough))*(.63+.37*slick)*(.306+.68*pow(1.-incidence,2.16));
        if(level==3) weight=max(weight,(1.-smoothstep(.113,.32,rough))*(.42+.46*pow(1.-incidence,1.7)));
        float streak=smoothstep(.54,.98,max(reflection.r,max(reflection.g,reflection.b)));
        color+=reflection*streak*wet*(1.-rough)*.18;
      }
      color=mix(color,reflection,wet*weight);
    }
  }
  if(kind==4)color=base*(1.-.22*flicker)*mix(vec3(1.),vec3(.14,.11,.09),emergency);
  if(level==2 && kind==4 && pos.y>roomHeight+1.5 && norm.y<-.9){
    vec2 skyUV=vec2(.52,.91)+ray.xz*.146;
    vec3 sky=textureLod(outsideTex,skyUV,1.73).rgb;
    float film=texture2D(oxideTex,pos.xz*vec2(.56,.19)).r;
    float salt=texture2D(oxideTex,pos.zx*.92).g;
    float cloud=smoothstep(.22,.68,film*.61+salt*.64);
    vec3 pane=mix(sky*vec3(1.34,1.16,1.06),vec3(1.,.97,.83),.68);
    color=pane*(.94+.34*cloud)*(.91+.12*hash(floor(pos.xz*vec2(1.53846,.76923))));
  }
  if(kind==4&&vUv.y>11.5){
    // 三管乳白扩散罩。端头发黑，光栅沿灯具局部轴布置，远处逐渐滤掉窄条。
    vec2 sheet=abs(vUv-vec2(.5,12.5));
    float side=1.-smoothstep(.075,.49,sheet.y);
    float socket=smoothstep(.404,.495,sheet.x);
    float speck=texture2D(oxideTex,pos.xz*vec2(2.23,2.15)).r;
    float grey=texture2D(oxideTex,pos.xz*vec2(.178,.452)).g;
    float burn=smoothstep(.4,.86,.73*grey+.48*speck+.32*socket);
    float lens=cos(sheet.y*144.51)*(1.-smoothstep(.004,.043,fwidth(sheet.y)));
    color*=(.817+.312*side+.048*lens)*(1.-socket*(.14+.12*grey));
    color*=1.-vec3(.128,.184,.26)*burn;
  }
  if(kind==4&&omen.w>0.){
    color*=1.-.76*omen.w;
    if(level==4)color+=vec3(.65,.018,.008)*omen.w;
  }
  if(entryLight.w>0. && kind!=4){
    // 门框内沿收到较窄的一束光，地面和两侧的墙只有低亮度的漫射。
    vec3 q=(entryPlane*vec4(pos,1.)).xyz;
    if(q.z>-.22 && q.z<3.6 && abs(q.x)<2.2){
      bool torn=episode==0;
      vec2 halfWindow=torn?vec2(.26,1.27):vec2(.145,.209);
      vec2 edge=abs(vec2(abs(q.x)-(torn?0.:.362),q.y))-halfWindow;
      float radius=length(max(edge,vec2(0.)));
      float rim=(1.-smoothstep(.0,.145,radius))*(1.-smoothstep(.0,.148,abs(q.z)));
      float bounce=(1.-smoothstep(.23,3.44,length(q)))*smoothstep(-.13,.27,q.z);
      float pool=exp(-radius*radius/(.08+.61*q.z*q.z));
      float roughEdge=texture2D(oxideTex,q.xy*2.).g;
      color+=entryLight.rgb*entryLight.w*(.093*rim*(.63+roughEdge)+albedo*bounce*(.049+.19*pool));
    }
  }
  if(episode==11 && kind==1 && pos.z<36.4){
    ${walks
      .map(
        ([a, b, j, dir]) => `
    if(pos.x>${(a * 2.6).toFixed(2)} && pos.x<${(b * 2.6).toFixed(2)} && abs(pos.z-${((j + 0.5) * 2.6).toFixed(2)})<1.13){
      float side=abs(pos.z-${((j + 0.5) * 2.6).toFixed(2)});
      float stepEdge=fract((pos.x-clock*(${dir}.0)*1.18)*2.5);
      float tread=.16+.18*smoothstep(.01,.06,stepEdge)+.11*cos(pos.z*117.);
      color=mix(color*vec3(.75,.91,1.)*tread+vec3(.019),vec3(.48,.31,.087),smoothstep(1.02,1.055,side));
    }`,
      )
      .join('')}
  }
  if(episode==11 && workLamp.w>0. && kind<3){
    vec2 office=pos.xz/2.6;
    float band=mod(office.x,12.);
    float leak=smoothstep(.0,.27,band)*(1.-smoothstep(5.55,5.8,band));
    if(office.y>=14. && office.x>=${wingWidth * 0.7} && office.x<=${wingWidth * 2.32} && office.y<${wingHeight * 0.86}){
      float slats=smoothstep(.24,.78,.5+.5*cos(12.7*pos.x+1.72*pos.z+3.6*pos.y));
      color+=albedo*vec3(.91,.78,.53)*leak*(.32+slats*.73)*workLamp.w;
    }
  }
  if(episode==10 && cargoLamp.w>0.){
    vec3 delta=cargoLamp.xyz-pos;
    float r=length(delta);
    float power=(1.-smoothstep(.7,6.4,r))*max(0.,dot(n,delta/max(.001,r)))/(.7+r*r);
    vec3 h=normalize(delta/max(.001,r)+normalize(cameraPosition-pos));
    color+=vec3(1.,.57,.20)*power*cargoLamp.w*(albedo*2.6+.26*pow(max(dot(h,n),0.),31.));
  }
  if(episode==10 && workLamp.w>.0 && (kind==0 || kind==2)){
    // 同一盏检修灯照到电箱和墙上。灯罩护圈压暗局部，箱体背面留一圈接触阴影。
    vec3 lamp=workLamp.xyz-pos;
    float r=length(lamp);
    float incidence=max(0.,dot(n,lamp/max(r,.001)));
    float bands=1.-.125*pow(.5+.5*cos(38.*lamp.y/max(.15,r)),8.);
    float power=(1.-smoothstep(.25,1.72,r))*incidence/(.17+r*r);
    color+=albedo*vec3(.33,.215,.106)*bands*power*workLamp.w;
  }
  if(episode==10 && kind==0 && norm.z>.9){
    vec2 shadow=abs(pos.xy-workLamp.xy-vec2(.58,-.34))-vec2(.145,.217);
    color*=1.-.51*(1.-smoothstep(.0,.095,length(max(shadow,vec2(.0)))))*(1.-smoothstep(.33,.48,abs(pos.z-workLamp.z)));
  }
  if(level==6&&blackoutCenter.w>.002){
    float r=distance(pos.xz,blackoutCenter.xz);
    float cut=blackoutCenter.w*(1.-smoothstep(1.2,8.7,r));
    color*=1.-cut*(kind==4?.945:.88-.18*min(1.,flash));
  }
  if(level==0&&kind==0&&omen.w>0.&&alternate<.5){
    // 余光里的细小隆起在正视时消退。只落在墙面上。
    float away=1.-smoothstep(.78,.962,dot(aim,ray));
    vec2 wall=vec2(abs(norm.x)>.5?pos.z:pos.x,pos.y);
    vec2 cell=vec2(2.1,1.31);
    vec2 id=floor(wall/cell);
    vec2 insect=mod(wall,cell)-cell*.5-vec2(.51*sin(id.x+clock*1.78),.24*cos(id.y+clock*2.13));
    insect.y+=.023*sin(insect.x*32.+clock*4.);
    float mark=length(insect*vec2(13.,39.));
    color*=1.-away*omen.w*(.67*exp(-mark*mark)-.18*exp(-pow(abs(mark-1.43),2.)*7.));
  }
  if(beacon.w>.0){
    vec3 delta=beacon.xyz-pos;
    float rr=dot(delta,delta);
    color+=vec3(1.,.54,.17)*beacon.w*max(.055,dot(n,normalize(delta)))*albedo/(.074+rr);
  }
  if(afterStep.w>.0){
     vec2 dp=pos.xz-afterStep.xy;
     float radius=length(dp);
     float shadow=exp(-dot(dp,dp)*.36)*afterStep.w;
     color*=1.-shadow*(kind==4?.84:.49);
     if(kind==1&&level==2){
        float ring=radius-.07-afterStep.z*1.62;
        color+=vec3(.31,.47,.56)*exp(-ring*ring*530.)*afterStep.w;
     }
  }
  if(ultra>.5&&level!=9&&kind!=4&&(keyPower>.01||throwShadow>.5)){
    color+=lightInAir(ray,d);
  }
  if(kind==4&&vUv.y<11.5&&level!=9&&abs(norm.y)<.01){
    vec2 pane=vec2(pos.x+pos.z,pos.y);
    float dirt=texture2D(oxideTex,pane*vec2(.43,.219)).g;
    float streak=texture2D(oxideTex,pane*vec2(.163,.09)).r;
    float veil=texture2D(oxideTex,pane*vec2(.408,.082)).g;
    float smearMask=smoothstep(.47,.79,.56*veil+.42*streak+.23*dirt);
    if(vUv.x>.5 && cinema>.5){
      color*=oldPane(ray,smearMask,vec2(dirt,streak)-.45);
    }
    color*=(.89+.27*dirt)*mix(vec3(1.),vec3(.461,.414,.33),smearMask*.82);
  }
  if(crossing.z>.5&&level==2&&kind==1){
    float rho=length(pos.xz-crossing.xy);
    float crest=fract(rho*.74-clock*.64);
    color+=vec3(.047,.11,.12)*smoothstep(.83,.98,crest)*(1.-smoothstep(.7,6.,rho));
  }
  if(crossing.w>.5){
    if(level==4)color=color*vec3(.91,.62,.61)+vec3(.12,.02,.012);
    if(level==6)color+=vec3(.085,.042,.015)*(1.-smoothstep(.2,2.8,pos.y));
    if(level==8){
      float offset=pos.x-29.9-21.*sin(clock*3.14159/3.);
      float cone=1.-smoothstep(.1,2.8,abs(offset+pos.y*.45));
      color+=vec3(.63,.52,.38)*cone;
    }
  }
  color+=shaftLight;
  color*=exposure;
  if(level!=2 && kind!=4){
    vec3 high=max(vec3(0.),color-.69);
    color=min(color,vec3(.69))+.28*(1.-exp(-3.57*high));
  }
  if(level==2&&kind!=4){
    vec3 highlight=max(color-.485,vec3(0.));
    color=min(color,vec3(.485))+.515*(1.-exp(-highlight*1.81));
    color=mix(color,vec3(dot(color,vec3(.30,.55,.15))),.074);
  }
  if(level==6||level==3){
    vec3 mid=cameraPosition+ray*min(5.7,d*.65);
    float plume=texture2D(oxideTex,mid.xz*.096+vec2(clock*.031,mid.y*.11)).g;
    float steam=level==6?.16+.34*omen.w*(1.-alternate):.115+.12*omen.w;
    float low=1.-smoothstep(.2,2.2,mid.y);
    color=mix(color,level==6?vec3(.59,.53,.46):vec3(.34,.406,.43),steam*low*plume*smoothstep(.72,7.,d));
  }
  color=clamp(color,0.,1.28);
  color=mix(color,1.-.21*exp(-max(color-.79,vec3(0.))*4.76),step(.79,color));
  // 保留雾后的纵深差异。末层可见范围仍由声呐控制。
  float opticalDepth=d*mistDensity;
  float veil=level==9?smoothstep(26.,36.,d):.81*(1.-exp(-opticalDepth*.46));
  color=mix(color,fog*(.62+.21*sceneLight),veil);
  color+=(hash(gl_FragCoord.xy+floor(clock*21.))-.5)*grain;
  // 离屏主画面的 alpha 为镜面遮罩。哑光、地毯、灯管与已做平面反射的地面不参与屏幕空间追踪。
  float mirrorMask=0.;
  if(cinema>.5 && level!=9 && d<18.){
    if((kind==0||kind==5)&&(level==2||level==4||level==7||level==8)){
      float coat=level==2?.74:level==4?.46:.31;
      mirrorMask=coat*(1.-smoothstep(1.19,level==2?2.35:1.38,pos.y));
    } else if(kind==3){
      mirrorMask=clamp(.21+.58*metal-.13*rough,0.,.68);
    }
    mirrorMask*=1.-smoothstep(10.,18.,d);
  }
  float mask=1.-mirrorMask;
  if(cinema>.5 && waterPass==1){
    mask=max(0.,pos.y-surfaceY)/max(.05,pos.y-cameraPosition.y);
  }
  gl_FragColor=vec4(color,mask);
}`
export function batches(env, tex, uniforms, scene) {
  const data = Array.from({ length: 6 + substrates.length }, () => ({
    position: [],
    normal: [],
    uv: [],
    tint: [],
    illumination: [],
    idx: [],
  }))
  const kinds = [...materialSet(env.idx, env.map?.episode).slice(0, 2), ceilingType(env.idx)]
  function vertex(kind, x, y, z, nx, ny, nz, u, v, col, illum) {
    const a = data[kind]
    a.position.push(x, y, z)
    a.normal.push(nx, ny, nz)
    a.uv.push(u, v)
    a.tint.push(...col)
    a.illumination.push(...(illum || env.bake(x, y, z, nx, ny, nz)))
  }
  function surface(kind, x, y, z, nx, ny, nz, width, height, shade, size, loss = 0, damage = null) {
    const a = data[kind],
      start = a.position.length / 3
    const chart = env.atlas.lookup(x, z, nx, ny, nz)
    if (chart === undefined) throw Error('丢失光照坐标 ' + [x, z, nx, ny, nz])
    const lightUV = (a.radianceUV ??= [])
    const aperture = kind === 2 && loss !== 0
    const count = aperture ? 8 : 6,
      high = ny ? count : Math.ceil(height * 2.5)
    // 同一建筑面顶点共享检修口编号，用于放置破口和正下方粉尘。
    const code = damage || [loss, 0, 0, 0]
    const condition = (a.condition ??= [])
    const ux = ny !== 0 ? 1 : nz,
      uz = -nx
    for (let j = 0; j <= high; j++)
      for (let i = 0; i <= count; i++) {
        const across = width * (i / count - 0.5),
          up = height * (j / high - 0.5)
        const px = x + ux * across,
          py = y + (ny === 0 ? up : 0),
          pz = z + uz * across - ny * up
        const s = ux * px + uz * pz,
          t = ny ? -pz * ny : py
        vertex(kind, px, py, pz, nx, ny, nz, s / size, t / size, shade)
        condition.push(...code)
        lightUV.push(
          ((chart % columns) * 32 + 1.5 + (29 * i) / count) / (32 * columns),
          (Math.floor(chart / columns) * 32 + 1.5 + (29 * j) / high) / (32 * env.atlas.rows),
        )
        if (i < count && j < high) {
          if (aperture && i >= 2 + loss && i < 6 + loss && j >= 3 && j < 5) continue
          const b = start + i + j * (count + 1)
          a.idx.push(b, b + 1, b + count + 1, b + count + 1, b + 1, b + count + 2)
        }
      }
  }
  // 道具合并为普通和自发光两个绘制批次，避免机柜与灯具带来大量独立绘制。
  const cube = new T.BoxGeometry(),
    round = new T.CylinderGeometry(0.5, 0.5, 1, 12)
  const mat = new T.Matrix4(),
    v = new T.Vector3(),
    n = new T.Vector3(),
    q = new T.Quaternion()
  function mesh(geo, x, y, z, w, h, d, col, ry = 0, rz = 0, rx = 0, lit = false, shade = null) {
    const printed = Number.isInteger(lit?.print),
      mapped = printed || lit === 'mosaic' || lit === 'form',
      finish = lit === 'paper' ? 6 : lit === 'form' ? 8 : 0
    const k = stockIndex.get(lit) ?? (lit === 'ceramic' ? 5 : lit && !mapped && !finish ? 4 : 3),
      a = data[k],
      start = a.position.length / 3
    const color = typeof col === 'number' ? rgb(col) : col
    q.setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    mat.compose(v.set(x, y, z), q, n.set(w, h, d))
    const { position, normal } = geo.attributes
    const fixed = lit === true || lit === 'prism' ? [1, 1, 1] : shade
    const panels = k === 3 || k >= 6 ? (a.condition ??= []) : null
    const phase = panels ? random(x + z * 0.032, y + z, 54) : 0
    const stretch = geo !== cube && (w !== h || w !== d)
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(mat)
      n.fromBufferAttribute(normal, i)
      if (panels) {
        if (geo === cube) {
          const width = n.x !== 0 ? d : w
          const height = n.y !== 0 ? d : h
          panels.push(
            (geo.attributes.uv.getX(i) - 0.5) * width,
            (geo.attributes.uv.getY(i) - 0.5) * height,
            width * 0.5,
            height * 0.5,
          )
        } else panels.push(0, 0, 0, 0)
      }
      if (stretch) n.set(n.x / (w || 1), n.y / (h || 1), n.z / (d || 1)).normalize()
      n.applyQuaternion(q)
      vertex(
        k,
        v.x,
        v.y,
        v.z,
        n.x,
        n.y,
        n.z,
        lit === 'prism'
          ? geo.attributes.uv.getX(i)
          : mapped
            ? geo.attributes.uv.getX(i) + (printed ? lit.print * 2 : 0)
            : lit === 'pane'
              ? 1
              : phase,
        lit === 'prism'
          ? 12 + geo.attributes.uv.getY(i)
          : mapped
            ? (printed ? 10 : finish || 2) + geo.attributes.uv.getY(i)
            : finish,
        color,
        fixed,
      )
    }
    if (geo.index) for (const index of geo.index.array) a.idx.push(start + index)
    else for (let i = 0; i < position.count; i++) a.idx.push(start + i)
  }
  const box = (...args) => mesh(cube, ...args)
  const cyl = (...args) => mesh(round, ...args)
  function pack() {
    cube.dispose()
    round.dispose()
    return data.map((raw) => {
      const arrays = {}
      for (const k of Object.keys(raw))
        arrays[k] =
          k === 'idx'
            ? raw.position.length > 196605
              ? new Uint32Array(raw[k])
              : new Uint16Array(raw[k])
            : new Float32Array(raw[k])
      return arrays
    })
  }
  function finish(arrays = pack()) {
    const all = []
    for (let k = 0; k < arrays.length; k++) {
      const a = arrays[k],
        kind = k >= 6 ? 3 : k,
        name = substrates[k - 6] || kinds[k] || kinds[0],
        g = new T.BufferGeometry()
      if (!a.idx.length) continue
      for (const attr of ['position', 'normal', 'uv', 'tint', 'illumination'])
        g.setAttribute(attr, new T.BufferAttribute(a[attr], attr === 'uv' ? 2 : 3))
      if (a.condition) g.setAttribute('condition', new T.BufferAttribute(a.condition, 4))
      g.setAttribute('radianceUV', a.radianceUV ? new T.BufferAttribute(a.radianceUV, 2) : g.getAttribute('uv'))
      g.setIndex(new T.BufferAttribute(a.idx, 1))
      const mat = new T.ShaderMaterial({
        uniforms: {
          ...uniforms,
          kind: { value: kind },
          episode: { value: env.map?.episode ?? env.idx },
          stock: { value: k >= 6 ? k - 5 : 0 },
          mean: { value: averages[name] ?? 0.5 },
          roomHeight: { value: env.h },
          heightTex: { value: tex[name + '-height'] ?? tex[name + '-arm'] },
          armTex: { value: k === 3 ? tex.imprints : (tex[name + '-spec'] ?? tex[name + '-arm']) },
          irradianceTex: { value: tex.irradiance },
          outsideTex: { value: tex.outside || tex.rusty_metal_04 },
          spallTex: { value: tex.spall || tex.peeling_painted_wall },
          failureTex:
            env.idx === 2 && k === 1 ? uniforms.submerged : { value: k === 1 ? tex.floorAge : tex.wallAge },
          oxideTex: { value: tex.rusty_metal_04 },
          oxideN: { value: tex['rusty_metal_04-n'] },
          oxideArm: {
            value:
              env.idx === 0 && k === 0
                ? tex.decrepit_wallpaper
                : env.idx === 0 && k === 1
                  ? tex.dirty_carpet
                  : env.idx === 7 && k === 0
                    ? tex.wood_table_001
                    : tex['rusty_metal_04-arm'],
          },
          colorTex: { value: k === 3 && tex.carp ? tex.carp : tex[name] },
          normTex: { value: tex[name + '-n'] },
        },
        vertexShader: vert,
        fragmentShader: fragment,
      })
      mat.defaultAttributeValues.condition = [0, 0, 0, 0]
      const m = new T.Mesh(g, mat)
      m.userData.surface = kind
      if (kind === 0 || kind === 3) m.layers.enable(4)
      g.computeBoundingSphere()
      scene.add(m)
      all.push(m)
    }
    cube.dispose()
    round.dispose()
    return all
  }
  return { box, cyl, surface, finish, mesh, pack }
}
