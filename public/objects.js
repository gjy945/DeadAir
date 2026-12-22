import { supplies } from './supplies.js'
import { facingSign } from './landing.js'
import { Grounding, receiveRoomLight } from './grounding.js'
import * as T from './vendor/three.module.min.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'
import { matchOutput } from './optics.js'
import { CELL, tile, dirs, keyOf } from './levels.js'
import { random } from './surfaces.js'
import { fixture, deskKind } from './placement.js'

const pi = Math.PI
const loader = new GLTFLoader()
const current = new T.Object3D()
export function objectLocations(env) {
  const { map, idx, h } = env,
    slots = new Map()
  function at(name, x, y, z, angle = 0, scale = 1, axis = 'base', shade = 1) {
    if (!slots.has(name)) slots.set(name, [])
    slots.get(name).push({ name, x, y, z, angle, scale, axis, shade })
  }
  for (const { i, j, s, x, z } of map.obstacles) {
    const k = fixture(map.episode === 11 ? 11 : idx, s, i, j)
    if (!k) continue
    const facing = facingSign(map.at, i, j) < 0 ? pi : 0
    const u = random(i, j, 61)
    const wall = map.district(i, j)
    const dim = idx === 5 && wall?.no >= 1 ? 0.65 : 1
    const add = (asset, dx = 0, y = 0, dz = 0, angle = 0, scale = 1, orientation = 'base') => {
      at(
        asset,
        x + dx * Math.cos(facing) + dz * Math.sin(facing),
        y,
        z - dx * Math.sin(facing) + dz * Math.cos(facing),
        angle + facing,
        scale,
        orientation,
        dim,
      )
    }
    const box = (dx, y, dz, turn = 0, scale = 1) => add('cardboard_box_01', dx, y, dz, turn, scale)
    if (deskKind(k)) {
      add('metal_office_desk')
      if (k === 'projection') {
        add('vintage_video_camera', -0.474, 0.788, 0.02, 0.6, 1.88)
        add('cassette_player', 0.35, 0.788, 0.145, -0.63, 1.22, 'flat')
      } else if (k === 'exam') {
        add('industrial_microscope', 0.426, 0.789, -0.081, -0.38)
        add('medical_box', -0.473, 0.789, 0.119, 0.134, 0.96)
      } else if (k === 'clinic') {
        add('medical_box', 0.309, 0.789, -0.181, -0.401, 1.18)
        add('vintage_flashlight', -0.49, 0.788, 0.233, 0.641)
      } else if (k === 'parcel') {
        box(0.41, 0.789, -0.127, pi * 0.5 + 0.07, 1.078)
        box(-0.56, 0.789, 0.019, 0.071)
        if (u < 0.4) box(0.44, 1.157, -0.11, pi * 0.5 - 0.164, 0.811)
      } else if (k === 'recorder') {
        add('cassette_player', u - 0.44, 0.788, 0.16, (u - 0.5) * 0.41, 1.46, 'flat')
        add('vintage_flashlight', -0.66, 0.788, -0.071, 1.94)
      } else {
        if (u < 0.43 && idx !== 7) add('vintage_radio_transceiver', -0.513, 0.789, -0.043, 0.33, 0.91)
        else if (idx !== 7) box(-0.58, 0.789, -0.054, -0.06, 0.854)
        else add('vintage_suitcase', 0, 0.788, -0.1, 0, 1)
      }
    }
    switch (k) {
      case 'drums':
        for (let n = -1; n <= 1; n++) add('barrel_03', n * 0.67, 0, 0, 2.8 * u + n * 1.45)
        break
      case 'consignment':
        for (let n = -1; n <= 1; n++)
          for (const side of [-1, 1])
            for (let k = 0; k < (n === 0 ? 3 : 2); k++)
              box(n * 0.49, 0.4102 * k, side * 0.32, (u - 0.5) * 0.072 + 0.018 * k, 1.2)
        break
      case 'service':
        add('tool_cart', 0, 0, 0, (u - 0.5) * 0.134, 1.024)
        if (u < 0.31) add('metal_toolbox', 0.036, 0.923, -0.041, 0.091, 0.812)
        break
      case 'trolley':
      case 'medic':
        add('industrial_storage_cart', 0, 0, 0, 0.056 * (u - 0.5), 0.91)
        if (k === 'medic') add('medical_box', 0.271, 1.172, 0, 0.14, 0.87)
        break
      case 'wheel':
        add('wheelchair_01', 0, 0, 0, (u - 0.5) * 0.65)
        break
      case 'dynamo':
        add('portable_generator', 0, 0, 0, (u - 0.5) * 0.194, 1.4)
        break
      case 'compressor':
        add('old_military_compressor', 0, 0, 0, pi * 0.5 + (u - 0.5) * 0.11, 1.134)
        break
      case 'clock':
        add('vintage_grandfather_clock_01', 0, 0, 0, pi)
        break
      case 'chairs':
        add('chinese_armchair', -0.542, 0, 0, 0.083, 0.906)
        add('chinese_armchair', 0.531, 0, 0, -0.132, 0.905)
        break
      case 'sofa':
        add('chinese_sofa', 0, 0, 0, 0, 0.987)
        break
      case 'luggage':
        add('chinese_sofa', 0, 0, 0, 0, 0.982)
        add('vintage_suitcase', -0.027, 0.469, 0.077, 0, 0.91)
        break
      case 'library':
        add('wooden_bookshelf_worn', 0, 0, 0, 0, 1.22)
        break
      case 'cupboard':
      case 'instruments':
        add('drawer_cabinet', -0.56)
        add('drawer_cabinet', 0.56, 0, 0, 0, 0.978)
        break
      case 'store':
        for (const side of [-1, 1]) {
          add('worn_metal_rack', side * 0.49, 0, 0, 0, 1.05)
          box(side * 0.49, 0.452, 0, 0.027, 0.93)
          if (u > 0.19) box(side * 0.49, 1.481, 0, -0.036, 0.828)
        }
        break
      case 'files':
        // 绝大多数纸箱由逐排建模的钢架承托。几处留出一只细节更多的封箱。
        if (idx === 5 && u < 0.216) box(0.78, 1.415, 0.06, 0.031, 0.966)
        break
    }
  }
  if ([0, 1, 3, 4, 5, 6, 7, 8].includes(idx)) {
    // 只选空白墙。张贴区、门口和所有交互装置均留空。
    for (const p of map.paths) {
      const { i, j, x, z } = p
      if (!map.blank(i, j)) continue
      const wall = dirs.find(([a, b]) => map.at(i + a, j + b) === '#')
      if (!wall) continue
      const [a, b] = wall,
        angle = Math.atan2(-a, -b)
      const atWall = (name, y, depth, gain = 1, dyaw = 0, align = 'center') =>
        at(name, x + a * (CELL * 0.5 - depth), y, z + b * (CELL * 0.5 - depth), angle + dyaw, gain, align)
      const u = random(i, j, 101),
        period = i < map.core.w - 1 && j < map.core.h
      if (idx === 0) {
        if (u > 0.994) atWall('vintage_telephone_wall_clock', 1.731, 0.101, 1.03)
      } else if (idx === 7) {
        if ((i + 3 * j) % 7 === 3 && u > 0.33) atWall('industrial_wall_sconce', 1.933, 0.143, 1.03)
      } else if ([1, 3, 6].includes(idx)) {
        if (u < 0.036) atWall('utility_box_01', 1.373, 0.216, 0.93)
        else if (u > 0.955) atWall('power_box_01', 1.44, 0.201)
        else if ((u > 0.916 || (period && u > 0.856)) && idx !== 3)
          atWall('industrial_caged_sconce', 2.155, 0.176, 1.42)
        else if (idx === 3 && u > 0.89)
          atWall('security_camera_01', h - 0.721, 0.347, 1.106, u > 0.9 ? -0.41 : 0.34)
        else if (idx === 6 && u < 0.049) atWall('old_gas_mask', 1.683, 0.165, 0.953)
      } else if (idx === 4) {
        if (u > 0.957) atWall('security_camera_01', h - 0.39, 0.325, 1, 0.46)
      } else if (idx === 5 && u > 0.968) {
        atWall('utility_box_01', 1.402, 0.217)
      } else if (idx === 8 && u > 0.92) {
        atWall('industrial_wall_sconce', 2.17, 0.136)
      }
    }
  }
  if (idx === 7) {
    for (const l of env.lamps) {
      if (l.off || l.i % 2 === 0 || (l.i * 5 + l.j) % 3 === 1) continue
      const large = random(l.i, l.j, 71) > 0.53
      at(
        large ? 'chinese_chandelier' : 'lantern_chandelier_01',
        l.x,
        h - 0.036,
        l.z,
        random(l.i, l.j, 90) * pi,
        large ? 0.94 : 0.87,
        'top',
      )
    }
  }
  if (idx === 4) {
    // 入口两侧的空椅正对长廊。
    const p = map.obstacles.find((v) => v.i === 7 && v.j === 13)
    if (p) at('vintage_video_camera', p.x, 0.56, p.z - 0.064, 0.32, 1.325)
  }
  if (idx === 2) {
    // 检修箱底部没入水中。盖板和拾取道具共享 55 厘米的标高。
    for (const item of supplies(map))
      at('utility_box_01', item.x, 0.55, item.z, 0.47 * item.id + 0.35, 1, 'top', 0.95)
  }
  if (map.episode === 11) {
    for (const { task, slot, x, z, kind } of map.items) {
      if (kind !== 'film') continue
      if (task === 'files') at('drawer_cabinet', x, 0, z + 0.35, 0, 1.08)
      else if (task === 'call' || task === 'shade') at('power_box_01', x, 1.15, z + 0.044, 0, 1, 'center')
      else if (task === 'glass' || task === 'screen')
        at('security_camera_01', x - 0.8, 2.84, z + 0.15, 0.4, 0.9, 'center')
      else {
        at('metal_office_desk', x, 0, z + 0.405)
        if (task === 'radio') at('vintage_radio_transceiver', x, 0.789, z + 0.38, 0, 1.21)
        if (task === 'reel') at('cassette_player', x, 0.789, z + 0.42, -0.08, 1.65, 'flat')
        if (task === 'departure') at('vintage_suitcase', x, 0.789, z + 0.37, 0.1, 0.95)
        if (task === 'load' && !slot) at('vintage_suitcase', x - 0.08, 0.79, z + 0.37, 0.04, 0.86)
        if (task === 'load' && slot) at('vintage_video_camera', x, 0.789, z + 0.37, -0.41, 2.12)
        if (task !== 'wash') at('desk_lamp_arm_01', x + 0.58, 0.789, z + 0.22, -0.72, 0.85)
      }
    }
  }
  if (map.episode === 10) {
    for (const o of map.items)
      if (o.kind === 'freight') {
        at('power_box_01', o.x, 1.34, o.z - o.side * 0.035, o.rot, 0.96, 'center')
        if (o.button === 1)
          at('industrial_caged_sconce', o.x + 0.71, 2.01, o.z - o.side * 0.142, o.rot, 1.05, 'center')
      }
    const deck = map.space.slabs[1]
    at('metal_toolbox', deck.x0 + 6.38, deck.y0, deck.z0 + 0.19, 0.11, 0.81)
    const trip = map.items.find((o) => o.kind === 'isolator')
    at('power_box_01', trip.x - 0.05, deck.y0 + 1.23, trip.z - 0.055, 0, 0.87, 'center')
    at('industrial_caged_sconce', trip.x - 0.6, deck.y0 + 1.55, trip.z - 0.119, 0, 0.9, 'center')
  }
  return slots
}

export function prepare(name, scene) {
  // 部分下载项是展平摆放的零件库。只取完整的安装形态。
  if (name === 'industrial_caged_sconce') {
    const prefab = scene.getObjectByName('industrial_caged_sconce_a')
    if (prefab) scene = prefab
  }
  scene.updateWorldMatrix(true, true)
  const bounds = new T.Box3().setFromObject(scene)
  const mid = bounds.getCenter(new T.Vector3()),
    size = bounds.getSize(new T.Vector3())
  const groups = new Map()
  scene.traverse((node) => {
    if (!node.isMesh) return
    const mat = node.material
    if (!groups.has(mat)) groups.set(mat, [])
    const geo = node.geometry.clone()
    geo.applyMatrix4(node.matrixWorld)
    geo.translate(-mid.x, -mid.y, -mid.z)
    for (const attr of Object.keys(geo.attributes))
      if (!['position', 'normal', 'uv'].includes(attr)) geo.deleteAttribute(attr)
    groups.get(mat).push(geo)
  })
  const batches = []
  for (const [mat, geos] of groups) {
    const g = geos.length > 1 ? mergeGeometries(geos) : geos[0]
    if (!g) throw Error('模型合并失败 ' + name)
    if (g !== geos[0]) geos.forEach((geo) => geo.dispose())
    if (mat.map) mat.map.anisotropy = 4
    if (mat.normalScale) mat.normalScale.multiplyScalar(0.83)
    if (name === 'chinese_chandelier' || name === 'lantern_chandelier_01') {
      mat.emissiveMap = mat.map
      mat.emissive.set(0xeaa453)
      mat.emissiveIntensity = 1.41
    }
    batches.push({ geometry: g, material: mat })
  }
  return { batches, size }
}
function release(parts) {
  const textures = new Set()
  for (const { obj, geometry, material } of parts) {
    if (obj) {
      obj.removeFromParent()
      obj.dispose()
    }
    geometry.dispose()
    for (const v of Object.values(material)) if (v?.isTexture) textures.add(v)
    material.dispose()
  }
  for (const tex of textures) {
    tex.dispose()
    tex.source?.data?.close?.()
  }
}
const mixer = new T.Color()
// 熄灯层只在闪光瞬间显示彩色。保留网格和所有材质通道，把家具图集限制在 512 像素。
async function echoTextures(parts) {
  const sources = new Set()
  for (const { material } of parts)
    for (const t of Object.values(material)) if (t?.isTexture) sources.add(t.source)
  await Promise.all(
    [...sources].map(async (source) => {
      const image = source.data
      const scale = 512 / Math.max(image.width, image.height)
      if (scale >= 1) return
      source.data = await createImageBitmap(image, {
        resizeWidth: Math.round(image.width * scale),
        resizeHeight: Math.round(image.height * scale),
        resizeQuality: 'high',
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none',
      })
      image.close?.()
    }),
  )
}
// 仅道具托架走实时光影。泳池已将整座检修箱烘进池底，楼梯间的物品直接落在平台上。
export function supplyStands(map, place) {
  if (map.idx === 2 || map.shaft) return
  for (const item of supplies(map)) {
    const angle = 0.47 * item.id + 0.35
    const add = (name, y, turn, scale, height) =>
      place({ name, x: item.x, z: item.z, y, angle: angle + turn, scale, height, axis: 'base', shade: 0.91 })
    if (item.kind === 'water' || item.kind === 'bar' || (map.idx === 4 && item.kind === 'lamp')) {
      // 药箱横放在软纸箱上，底面轻微陷入压皱的箱盖。
      add('cardboard_box_01', 0, Math.PI / 2 + 0.065, 1.08, 0.481)
      add('medical_box', 0.452, 0, 1, 0.098)
    } else add('utility_box_01', 0, 0, 0.84, 0.55)
  }
}

export class Furniture {
  constructor(world) {
    this.world = world
    this.stock = []
    this.contacts = new Grounding(world)
    this.oldI = this.oldJ = -1
    this.ready = this.build()
  }
  async build() {
    const { world: w } = this
    const locations = objectLocations(w.env),
      group = new T.Group()
    w.scene.add(group)
    supplyStands(w.map, (p) => {
      if (!locations.has(p.name)) locations.set(p.name, [])
      locations.get(p.name).push(p)
    })
    const available = [...locations]
    const order = async () => {
      while (!this.closed && available.length) {
        const [name, places] = available.shift()
        const { scene } = await loader.loadAsync('/models/' + name + '.glb')
        const { batches, size } = prepare(name, scene)
        if (w.map.idx === 9 && !this.closed) await echoTextures(batches)
        if (this.closed) {
          release(batches)
          return
        }
        const span = w.map.stride * CELL
        for (const p of places) {
          p.chunk = keyOf(Math.floor(p.x / span), Math.floor(p.z / span))
          const y = placeObject(p, size)
          const l = w.env.bake(p.x, y, p.z, 0, 1, 0)
          const a = p.shade * (name.includes('chandelier') ? 1.227 : 0.951)
          p.rgb = l.map((c) => a * Math.min(1.51, Math.max(0.16, 0.19 + c * 1.11)))
        }
        for (const b of batches) {
          // 贴图随 GLB 解码分批上传，避免靠近时临时上传整组法线、颜色和粗糙度贴图。
          for (const t of Object.values(b.material)) if (t?.isTexture) w.renderer.initTexture(t)
          const mesh = new T.InstancedMesh(b.geometry, b.material, places.length)
          mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
          // 第一帧就声明实例颜色。远处分区首次出现的模型也能在读关时编译带颜色的程序。
          mesh.setColorAt(0, mixer.setRGB(1, 1, 1))
          mesh.instanceColor.setUsage(T.DynamicDrawUsage)
          mesh.name = name
          mesh.frustumCulled = false
          mesh.count = 0
          mesh.visible = false
          group.add(mesh)
          b.obj = mesh
        }
        this.stock.push({ name, places, batches })
        this.oldI = -1
      }
    }
    await Promise.all([order(), order(), order(), order()])
    if (this.closed) return
    matchOutput(group)
    receiveRoomLight(group, w.u)
  }
  // 三维引擎对透明双面玻璃要分两次绘制。用离屏小画面走一遍正式的照明与材质路径。
  primeGlass(camera, torch) {
    const { renderer, scene } = this.world
    const pieces = this.stock.flatMap((v) => v.batches.map((b) => b.obj)).filter((o) => o.material.transparent)
    if (!pieces.length) return
    const saved = pieces.map((o) => [o.visible, o.count, o.layers.mask])
    const lights = [],
      layer = 28,
      target = new T.WebGLRenderTarget(8, 8)
    const lens = camera.clone(),
      previous = renderer.getRenderTarget(),
      lit = torch.visible
    lens.layers.set(layer)
    scene.traverse((o) => {
      if (o.isLight) {
        lights.push([o, o.layers.mask])
        o.layers.enable(layer)
      }
    })
    try {
      for (const o of pieces) {
        o.layers.enable(layer)
        o.visible = true
        o.count = Math.max(1, o.count)
      }
      renderer.setRenderTarget(target)
      for (const on of [true, false]) {
        torch.visible = on
        renderer.render(scene, lens)
      }
    } finally {
      renderer.setRenderTarget(previous)
      target.dispose()
      torch.visible = lit
      for (const [obj, mask] of lights) obj.layers.mask = mask
      pieces.forEach((o, i) => {
        ;[o.visible, o.count, o.layers.mask] = saved[i]
      })
    }
  }
  update(p) {
    const i = tile(p.x),
      j = tile(p.z)
    if (i === this.oldI && j === this.oldJ) return
    this.oldI = i
    this.oldJ = j
    this.contacts.update(p)
    for (const { places, batches } of this.stock) {
      let count = 0
      for (const site of places) {
        if (this.world.stream?.view && !this.world.stream.view.has(site.chunk)) continue
        mixer.fromArray(site.rgb)
        for (const b of batches) {
          b.obj.setMatrixAt(count, site.mat)
          b.obj.setColorAt(count, mixer)
        }
        count++
      }
      for (const { obj } of batches) {
        obj.visible = !!count
        obj.count = count
        if (!count) continue
        obj.instanceMatrix.needsUpdate = true
        obj.instanceColor.needsUpdate = true
      }
    }
  }
  dispose() {
    this.closed = true
    for (const v of this.stock) release(v.batches)
    this.stock.length = 0
  }
}

// 离线光照与运行时实例共用同一组轴向、中心和比例。
export function placeObject(p, size) {
  const flat = p.axis === 'flat'
  const height = p.height ?? (flat ? size.z : size.y) * p.scale
  const y = p.y + height * (p.axis === 'base' || flat ? 0.5 : p.axis === 'top' ? -0.5 : 0)
  current.position.set(p.x, y, p.z)
  current.rotation.set(flat ? -pi / 2 : 0, p.angle, 0, 'YXZ')
  current.scale.set(p.scale, p.height ? p.height / size.y : p.scale, p.scale)
  current.updateMatrix()
  p.mat = current.matrix.clone()
  return y
}
