import { currents } from './deep-flow.js'
import { doorway } from './deep-door.js'
import * as T from './vendor/three.module.min.js'
import { TerrainView } from './terrain-view.js'
import { HDRLoader } from './vendor/HDRLoader.js'
import { matchOutput } from './optics.js'
import { pressure, C, spot, surface, floorY, stations, gap } from './deep.js'
import { flood, suspended } from './deep-water.js'
import { inhabitants } from './deep-life.js'

const assets = {}
for (const [dir, names] of Object.entries({
  deep: 'spear tiny lamprey cave-entrance shipwreck-bow submersible steel-drum-yellow hose-reel steam-pipe-run reef-rocks',
  coast:
    'coast-at-dusk-painting folded-towel-stack flatweave-kilim-rug fishing-landing-net rowboat fishing-trawler open-book storm-lantern coiled-guitar-cable rock-outcrop reef-rock-large',
  models:
    'chinese_tea_table chinese_armchair wooden_bookshelf_worn chinese_sofa vintage_cabinet_01 vintage_radio_transceiver cassette_player metal_toolbox old_military_compressor portable_generator',
  island: 'hanging-moss-long skeleton ship-anchor wooden-barrel',
  court: 'lying-book-stack hotel-corridor-wall-lamp',
  desert: 'coiled-rope pine-supply-crate-broken',
}))
  for (const name of names.split(' ')) assets[name] = dir
const pi = Math.PI
export class DeepView extends TerrainView {
  async build() {
    const [ok, sky] = await Promise.all([
      this.loadAssets(
        'tex/hd',
        [],
        [],
        [
          'grey_plaster_02',
          'brown_leather',
          'decrepit_wallpaper',
          'concrete',
          'dirty_carpet',
          'peeling_painted_wall',
          'rusty_metal_04',
          'metal_grate_rusty',
        ],
        assets,
      ),
      new HDRLoader().loadAsync('/desert/moon.hdr'),
    ])
    if (!ok || this.closed) {
      sky.dispose()
      return
    }
    sky.mapping = T.EquirectangularReflectionMapping
    this.textures.add(sky)
    this.scene.environment = sky
    this.scene.environmentIntensity = 0.14
    this.scene.fog = new T.FogExp2(0x385461, 0.0022)
    this.daylight()
    Object.assign(this.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26 })
    this.shadow.camera.updateProjectionMatrix()
    this.sizes = {}
    for (const [key, asset] of Object.entries(this.assets))
      this.sizes[key] = new T.Box3().setFromObject(asset, true).getSize(new T.Vector3())
    this.metal = this.surface('rusty_metal_04')
    this.metal.metalness = 0.56
    this.wall = this.surface('decrepit_wallpaper')
    this.concrete = this.surface('concrete')
    this.deck = this.surface('metal_grate_rusty')
    this.lamps = []
    this.cabin()
    doorway(this)
    this.expedition()
    this.soundings()
    this.rigging()
    currents(this)
    flood(this)
    suspended(this)
    inhabitants(this)
    matchOutput(this.root)
  }
  // Dimensions use the imported bounds, independent of the artist's scene units.
  prop(id, a, size, dx = 0, dy = 0, dz = 0, rot = 0, long = false) {
    const b = this.sizes[id],
      k = size / (long ? Math.max(b.x, b.y, b.z) : b.y)
    return this.put(id, a.x + dx, a.baseY + dy, a.z + dz, rot, k)
  }
  block(m, x, y, z, w, h, d, period = 2) {
    const g = new T.BoxGeometry(w, h, d)
    const { uv, normal } = g.attributes
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        (uv.getX(i) * (Math.abs(normal.getX(i)) > 0.9 ? d : w)) / period,
        (uv.getY(i) * (Math.abs(normal.getY(i)) > 0.9 ? d : h)) / period,
      )
    const o = new T.Mesh(g, m)
    o.position.set(x, y, z)
    o.castShadow = o.receiveShadow = true
    this.root.add(o)
    return o
  }
  glow(a, color, dx, dy, dz, size = 0.085) {
    const lamp = new T.Mesh(
      new T.SphereGeometry(size, 16, 12),
      new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(1.13) }),
    )
    lamp.position.set(a.x + dx, a.baseY + dy, a.z + dz)
    this.root.add(lamp)
    this.lamps.push(lamp)
    return lamp
  }
  cabin() {
    const o = spot(0, 0, -floorY),
      y = floorY
    const carpet = this.surface('dirty_carpet')
    carpet.roughness = 0.51
    this.block(carpet, C, y - 0.083, C + 4.39, 9.9, 0.166, 8.8, 3.9)
    this.block(this.surface('grey_plaster_02'), C, y + 3.86, C + 4.38, 10, 0.18, 8.9, 3.2)
    this.block(this.wall, C, y + 1.9, C + 8.78, 10, 3.8, 0.23, 3.8)
    for (const sign of [-1, 1]) {
      this.block(this.wall, C + sign * 4.97, y + 1.9, C + 4.4, 0.23, 3.8, 8.8, 3.8)
      this.block(this.wall, C + sign * 3.02, y + 1.9, C, 3.89, 3.8, 0.24, 3.8)
      this.block(this.metal, C + sign * 1.08, y + 1.48, C + 0.12, 0.12, 2.96, 0.42)
      this.block(this.metal, C + sign * 4.79, y + 0.13, C + 4.4, 0.14, 0.26, 8.8)
      this.block(this.metal, C + sign * 3.02, y + 0.13, C + 0.15, 3.91, 0.26, 0.11)
      this.prop('hotel-corridor-wall-lamp', o, 0.5, sign * 2.44, 1.7, 0.22)
    }
    this.block(this.wall, C, y + 3.37, C, 2.2, 0.84, 0.24)
    this.block(this.metal, C, y + 2.95, C + 0.09, 2.28, 0.1, 0.45)
    this.prop('coast-at-dusk-painting', o, 1.26, 4.73, 1.1, 3.18, -pi / 2)
    this.prop('folded-towel-stack', o, 0.35, 3.74, 0.41, 3.16)
    this.prop('flatweave-kilim-rug', o, 3.37, -1.55, 0.025, 3.63, -0.16, true)
    for (let i = 0; i < 7; i++)
      this.prop(
        'lying-book-stack',
        o,
        0.15 + (i % 3) * 0.035,
        -4.3,
        0.12 + 0.5 * (i % 4),
        2.16 + (i % 2) * 0.79 + 0.12 * Math.sin(i),
        i * 0.32,
      )
    this.prop('wooden_bookshelf_worn', o, 2.65, -4.41, 0.01, 2.75, pi / 2)
    this.prop('chinese_tea_table', o, 0.56, -1.47, 0.005, 3.9, -0.27)
    this.prop('open-book', o, 0.53, -1.85, 0.577, 3.8, 0.48, true)
    this.coil = this.prop('coiled-rope', o, 0.84, -1.23, 0.57, 4.05, 0.1, true)
    this.prop('chinese_armchair', o, 1.17, -2.83, 0, 5.02, 2.05)
    this.prop('chinese_sofa', o, 1.01, 4.01, 0.015, 3.28, -1.5)
    this.prop('vintage_cabinet_01', o, 1.15, 3.46, 0.02, 0.74, 0.03)
    this.prop('lying-book-stack', o, 0.22, 3.51, 1.17, 0.76, 0.19)
    this.prop('lying-book-stack', o, 0.19, -3.52, 0, 2.16, 0.73)
    this.prop('coiled-guitar-cable', o, 0.13, 1.74, 0.02, 1.53)
    this.prop('hose-reel', o, 0.59, 1.57, 0.02, 1.23)
    this.prop('storm-lantern', o, 0.35, -1.92, 0.58, 4.21)
    this.glow(o, 0xffbd62, -1.92, 0.77, 4.21, 0.05)
    const caseLight = this.block(this.metal, C - 0.46, y + 3.07, C + 3.46, 2.13, 0.13, 0.41)
    caseLight.rotation.z = -0.069
    for (const s of [-1, 1]) {
      const tube = this.block(
        new T.MeshBasicMaterial({ color: new T.Color(1.46, 1.92, 1.62) }),
        C - 0.46,
        y + 2.99,
        C + 3.46 + s * 0.093,
        1.99,
        0.054,
        0.07,
      )
      tube.rotation.z = -0.069
      this.block(this.metal, C - 0.46 + s * 0.81, y + 3.42, C + 3.46, 0.026, 0.74, 0.026)
    }
    const bulb = new T.PointLight(0xe0fff0, 23, 13, 2)
    bulb.position.set(C - 0.46, y + 2.78, C + 3.46)
    bulb.castShadow = true
    bulb.shadow.mapSize.set(1024, 1024)
    bulb.shadow.bias = -0.00032
    bulb.shadow.normalBias = 0.016
    this.bulb = bulb
    this.root.add(bulb)
    // The doorway pierces the underside of the concrete canopy.
    const lid = this.surface('grey_plaster_02')
    lid.color.setHex(0x87999b)
    for (const sign of [-1, 1]) {
      this.block(lid, C + sign * 576.1, y - 0.165, C, 1150, 0.26, 2300, 6)
      this.block(lid, C, y - 0.165, C + sign * 576.56, 2.2, 0.26, 1150, 6)
      this.block(this.metal, C + sign * 1.12, y - 0.04, C, 0.14, 0.13, 3.2)
      this.block(this.metal, C, y - 0.04, C + sign * 1.58, 2.35, 0.13, 0.1)
    }
    const rope = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 5.3, 14), this.metal)
    rope.position.set(C + 0.7, 3.41, C - 0.56)
    this.root.add(rope)
    this.prop('steam-pipe-run', o, 6.4, -2.8, -0.89, -2.69, 0.22, true)
    this.hatchLight = new T.PointLight(0xacf6ea, 33, 15)
    this.hatchLight.position.set(C + 0.49, y - 0.64, C - 1.8)
    this.root.add(this.hatchLight)
    this.boats = Array.from({ length: 4 }, (_, i) =>
      this.prop('rowboat', stations[2], 4.41, i * 3, 0.72, 0, 0, true),
    )
  }
  expedition() {
    const a = stations[3],
      b = stations[4]
    this.prop('rock-outcrop', a, 23, 0, -1.99, -14, 1.26, true)
    for (let i = 0; i < 14; i++) {
      const t = i * 2.4,
        r = 6 + (i % 4) * 1.2
      this.prop('reef-rock-large', a, 3.2 + Math.sin(i) * 1.6, r * Math.cos(t), -1, r * Math.sin(t) - 14, t)
    }
    for (let i = 0; i < 21; i++) {
      const j = i % 7
      const id = ['chinese_sofa', 'wooden_bookshelf_worn', 'vintage_cabinet_01', 'chinese_armchair'][i % 4]
      const o = this.prop(
        id,
        a,
        2 + (i % 3) * 0.34,
        2.36 * (j - 3),
        1.34 + Math.floor(i / 7) * 1.41,
        -7.2 - (j % 2),
        i * 0.71,
        true,
      )
      o.rotation.z = Math.sin(i * 0.63) * 0.48
    }
    this.prop('wooden-barrel', a, 1.23, 0, 0.74, -1)
    this.prop('vintage_radio_transceiver', a, 0.65, 0, 1.98, -1)
    this.glow(a, 0xffad57, 0.59, 2.34, -1)
    this.prop('fishing-trawler', b, 21, 2, -3, -12, 0.22, true).rotation.z = 0.37
    this.buoys = []
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * 4.8,
        col = [0xebf2e7, 0xf8ae18, 0xdd391e][i]
      const buoy = this.prop('steel-drum-yellow', b, 1.48, dx, 0.46, 0, 0.52 * i)
      buoy.traverse((m) => {
        if (m.isMesh) {
          m.material = m.material.clone()
          m.material.color.setHex(col)
          m.material.emissive.setHex(col)
          m.material.emissiveIntensity = 0.12
        }
      })
      this.buoys.push(buoy)
      this.glow(b, col, dx, 1.99, 0, 0.144)
    }
    const c = stations[5]
    this.prop('submersible', c, 4.76, 3, 0.52, -1.3, 1.18, true)
    this.glow(c, 0xffb131, 2.51, 2.56, -1.07, 0.14)
    for (let i = 0; i < 14; i++) {
      const t = (i * pi) / 7
      const x = c.x + 13 * Math.cos(t),
        z = c.z + 13 * Math.sin(t)
      this.block(this.concrete, x, -154, z, 1.63, 21 + 6 * Math.sin(i * 7), 1.48, 3).rotation.y = t
      const rock = this.prop('reef-rocks', stations[6], 11, x - c.x, -11, z - c.z, t, true)
      rock.scale.y *= 1.91
      this.prop('hanging-moss-long', stations[6], 3, x - c.x, -0.7, z - c.z + 0.83, t)
      this.prop('reef-rock-large', stations[6], 12, x - c.x, -13, z - c.z, t, true)
      this.prop('steam-pipe-run', stations[6], 8, x - c.x, -1, z - c.z, -t + pi / 2, true)
    }
    this.prop('rock-outcrop', stations[6], 46, 0, -17, 0, 0.23, true).scale.y *= 0.66
    this.prop('steam-pipe-run', stations[6], 4, 0, -0.3, -1, 0.18, true)
    this.prop('hose-reel', stations[7], 1.11, 0.87, 0.62, -0.8)
    this.prop('shipwreck-bow', stations[8], 36, 1, -7, -15, 0.44, true).rotation.z = 0.27
    this.recorder = this.prop('cassette_player', stations[8], 0.82, 0, 1.19, -0.91, 0.32, true)
    this.prop('old_military_compressor', stations[9], 3, 0, -0.38, -2, 0.8, true)
    this.prop('submersible', stations[10], 6, 2, -1, -3, 0.69, true)
    this.ballast = this.prop('ship-anchor', stations[11], 5.4, 0, -2, -3, 1, true)
    this.prop('steel-drum-yellow', stations[11], 1.6, -0.56, 0.01, -1)
    for (const o of this.w.map.items.filter((o) => o.n === 12)) {
      const box = this.prop('metal_toolbox', o, 1.18, 0, 0.63, 0, 0.11, true)
      box.rotation.z = o.k === 2 ? 0 : 0.7 + o.k
      if (o.k !== 2) this.prop('reef-rocks', o, 0.69, 0.15, 0.2, 0.1)
    }
    const bones = this.assets.skeleton
    this.root.add(bones)
    bones.position.set(stations[12].x - 3, -5810, stations[12].z - 2)
    bones.scale.setScalar(3.9 / this.sizes.skeleton.y)
    bones.rotation.x = -0.9
    this.liftBag = this.prop('steel-drum-yellow', stations[13], 1.8, 0, 0, -1)
    this.prop('coiled-guitar-cable', stations[14], 1.32, 0, 0.38, -0.75, 0, true)
    this.prop('cave-entrance', stations[15], 11, 0, -2.6, -10.8)
    this.plug = this.prop('rock-outcrop', stations[15], 8, 0, -0.83, -1.52, 0, true)
    for (let i = 0; i < 90; i++) {
      const t = i * 2.39996,
        r = 17 + (i % 9) * 3
      const x = r * Math.cos(t),
        z = r * Math.sin(t) - 35,
        scale = 16 + (i % 7) * 4
      if (Math.abs(x) < scale * 0.66 + 8 && z > -scale * 0.65 - 20) continue
      this.prop('rock-outcrop', stations[15], scale, x, -10 + Math.sin(i * 3.49) * 12, z, t, true)
    }
    this.prop('rock-outcrop', stations[15], 53, 2, -15, -13, 1.45, true).scale.y *= 0.52
    this.prop('hanging-moss-long', stations[15], 2.5, -2.67, 2.45, -1.94, 0.9)
    this.net = this.prop('fishing-landing-net', stations[10], 4.8, 0.18, -0.49, -0.71, 1.5, true)
    this.net.rotation.z = 0.57
    this.guide = new T.PointLight(0x8ffbff, 30, 21)
    this.root.add(this.guide)
    this.beaconPools = []
    for (const [a, x, y, z, c] of [
      [stations[3], -2, 3, -4, 0xffb468],
      [stations[4], 4, 4, -7, 0xaad7e9],
      [stations[5], 3, 2, -1, 0x6edbe8],
      [stations[15], -0.6, 3, -3, 0x9de8d6],
    ]) {
      const glow = new T.PointLight(c, 73, 24, 1.78)
      glow.position.set(a.x + x, a.baseY + y, a.z + z)
      this.root.add(glow)
      this.beaconPools.push(glow)
    }
    this.local = new T.PointLight(0x99e3ff, 14, 22)
    this.root.add(this.local)
  }
  rigging() {
    // Connect the hardware to the guide rope. The ballast tether is
    // released with the anchor, independently of the permanent mooring.
    const hemp = this.surface('dirty_carpet')
    hemp.color.setHex(0xa79b80)
    const tie = (n, from, to, sag = 0.17, r = 0.028) => {
      const a = stations[n]
      const start = new T.Vector3(...from),
        end = new T.Vector3(...to)
      const mid = start.clone().lerp(end, 0.5)
      mid.y -= sag
      const path = new T.QuadraticBezierCurve3(start, mid, end)
      const cable = new T.Mesh(new T.TubeGeometry(path, 22, r, 12), hemp)
      cable.position.set(a.x, a.baseY, a.z)
      cable.castShadow = cable.receiveShadow = true
      this.root.add(cable)
      return cable
    }
    for (const k of [-1, 0, 1]) tie(4, [k * 4.8, 1.38, 0], [1, 1.7, -10], 3.6, 0.052)
    for (const n of [6, 7, 8, 9, 10, 11, 12, 13, 14]) {
      tie(n, [1.32, 1.55, 0], [0, 1, -1])
      tie(n, [1.32, 0.24, 0], [0, 0.62, -1])
    }
    tie(8, [1.32, 1.55, 0], [3.23, 6.7, -13], 1.8, 0.051)
    tie(9, [0, 1, -1], [-1.3, 0.96, -2], 0.9, 0.047)
    tie(11, [1.32, 1.6, 0], [-0.56, 1.53, -1])
    this.shackle = tie(11, [-0.56, 0.1, -1], [0, -1.39, -3], 0.33, 0.057)
    for (const z of [-1, 1]) {
      tie(12, [0, 1, 0], [z * 4.8, 0.62, 0], 0.77)
      tie(13, [0, 0.4, -1], [z * 3, -8, -2], 0.06, 0.052)
    }
    for (const n of [9, 11, 12, 13]) {
      const a = stations[n]
      const offset = n === 11 ? -12 : -9
      for (let j = 0; j < 6; j++) {
        const t = j * 2.39 + n,
          r = 4 + j * 1.71
        this.prop(
          'reef-rocks',
          a,
          8 + j * 1.35,
          r * Math.cos(t),
          offset - 2 + j * 0.42,
          r * Math.sin(t) - 5,
          t,
          true,
        )
      }
      if (n === 11) {
        this.prop('shipwreck-bow', a, 29, -8, -13, -14, -0.83, true).rotation.z = -0.44
        this.prop('steam-pipe-run', a, 9, -3, -2.45, -5, 0.35, true).rotation.z = 0.59
        this.prop('wooden-barrel', a, 1.9, -4, -3.8, -5, 0.2).rotation.z = 1.1
      }
    }
  }
  soundings() {
    this.tags = []
    const line = new T.MeshStandardMaterial({ color: 0xf4e7b2, roughness: 0.77, emissive: 0x323229 })
    const collar = new T.MeshStandardMaterial({
      color: 0xd8832d,
      roughness: 0.48,
      emissive: 0xda843b,
      emissiveIntensity: 0.74,
    })
    const geo = new T.CylinderGeometry(0.123, 0.123, 0.51, 16)
    const vector = new T.Vector3(0, 1, 0)
    for (let n = 6; n <= 14; n++) {
      const a = stations[n - 1],
        b = stations[n]
      const start = new T.Vector3(a.x + 1.32, a.baseY + 1.18, a.z)
      const end = new T.Vector3(b.x + 1.32, b.baseY + 1.18, b.z)
      const axis = end.clone().sub(start).normalize()
      const width = gap(a, b)
      const q = new T.Quaternion().setFromUnitVectors(vector, axis)
      for (let i = 0; i < width; i += 24) {
        const size = Math.min(24, width - i)
        const rope = new T.Mesh(new T.CylinderGeometry(0.047, 0.047, size, 10), line)
        rope.quaternion.copy(q)
        rope.position.copy(start).addScaledVector(axis, i + size / 2)
        this.root.add(rope)
        const marker = new T.Mesh(geo, collar)
        marker.position.copy(start).addScaledVector(axis, i)
        marker.quaternion.copy(q)
        this.root.add(marker)
        this.tags.push(marker)
        if (n >= 7 && i > 32 && i < width - 26 && Math.sin(i * 0.069 + n) > 0.09) {
          const j = i / 24 + n * 37
          const id = [
            'steel-drum-yellow',
            'metal_toolbox',
            'steam-pipe-run',
            'reef-rocks',
            'ship-anchor',
            'pine-supply-crate-broken',
          ][j % 6]
          const pos = marker.position
          const r = 8 + Math.sin(j * 1.31) * 5.6
          const obj = this.prop(
            id,
            { x: pos.x, z: pos.z, baseY: pos.y },
            0.85 + Math.abs(Math.sin(j * 7.71)) * 2.18,
            Math.cos(j) * r,
            3,
            Math.sin(j) * r,
            j,
            true,
          )
          obj.rotation.z = j * 0.81
          if (j % 4 === 1) {
            const cluster = { x: obj.position.x, z: obj.position.z, baseY: obj.position.y }
            const split = n < 10 ? 'steam-pipe-run' : 'reef-rocks'
            this.prop(split, cluster, 7 + (j % 11), 1, -3, 1.8, j, true).rotation.z = j * 0.5
            this.prop('pine-supply-crate-broken', cluster, 1.24, 1.7, -1, 2, j, true).rotation.x = j * 0.77
          }
          if (n >= 10 && j % 3 === 0)
            this.prop(
              'rock-outcrop',
              { x: pos.x, z: pos.z, baseY: pos.y },
              26 + (j % 21),
              Math.cos(j) * 33,
              -5,
              Math.sin(j) * 33,
              j,
              true,
            )
        }
      }
      this.glow(b, 0xffb75c, 1.32, 1.72, 0, 0.102)
    }
    this.glow(stations[15], 0xa1eaf3, 0, 2.48, -3, 0.28)
  }
  dispose() {
    this.doorTarget?.dispose()
    this.bulb?.shadow.dispose()
    super.dispose()
  }
  frame(p, s, t, dt = 1 / 30, options = {}, players = [p]) {
    if (!this.snow) return
    const q = s.deep || { time: t },
      d = Math.max(0, -p.baseY),
      sub = d > 0.47
    const { key, fill, rim, renderer } = this.w,
      sm = renderer.shadowMap
    if (!this.previous) {
      const { enabled, type, autoUpdate, needsUpdate } = sm
      this.previous = { enabled, type, autoUpdate, needsUpdate }
    }
    Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
    this.clock.value = t
    this.scene.userData.ocean = sub ? 1 : p.baseY <= 0 ? 2 : 0
    this.coil.visible = s.done.length === 0
    this.net.visible = s.done.length <= 10
    this.recorder.visible = s.done.length <= 8
    this.snow.visible = sub
    this.bulb.shadow.autoUpdate = false
    this.bulb.shadow.needsUpdate = p.baseY > 0 || !this.bulb.shadow.map
    this.floors[1].visible = p.baseY > surface
    this.reflect = !sub
    this.w.u.surfaceY.value = p.baseY > surface ? floorY + 0.04 : surface
    const night = T.MathUtils.smoothstep(d, 480, 4120)
    const fog = this.scene.fog
    fog.color.setHex(sub ? 0x165464 : 0x4e747b).lerp(new T.Color(0x0b2637), night)
    fog.density = sub ? 0.014 + night * 0.005 : 0.0033
    this.scene.background.copy(fog.color)
    this.air.value.set(...fog.color.clone().convertLinearToSRGB().toArray())
    key.position.set(p.x + 31, p.baseY + 42, p.z - 19)
    key.target.position.set(p.x, p.baseY, p.z)
    key.color.setHex(0x9bd8df)
    key.intensity = sub ? 0.98 - 0.83 * night : 0.52
    fill.color.setHex(0xbadce1)
    fill.groundColor.setHex(0x487481)
    fill.intensity = sub ? 0.91 - 0.67 * night : 1.12
    rim.color.setHex(0x7fc7f6)
    rim.intensity = 0.28
    this.scene.environmentIntensity = sub ? 0.15 - 0.089 * night : 0.26
    const near = this.lamps.reduce((a, b) => (pDistance(p, a) < pDistance(p, b) ? a : b))
    this.guide.position.copy(near.position)
    this.guide.position.z += 1.1
    this.guide.color.copy(near.material.color).multiplyScalar(0.47)
    this.guide.intensity = pDistance(p, near) < 24 ? (sub ? 53 : 12) : 0
    this.local.position.set(p.x + 0.32, p.baseY + 1.82, p.z + 0.4)
    this.local.intensity = sub ? (p.flash > 0 && options.flicker ? 210 : 36) : p.baseY > 0 ? 1.1 : 4.2
    const age = (i, start) => (s.done.length <= i ? 0 : Math.min(5, Math.max(0, q.time - (start ?? -6))))
    this.shackle.visible = s.done.length <= 11
    this.ballast.position.y = stations[11].baseY - 2 - 2.1 * age(11, q.dropAt) ** 2
    this.liftBag.rotation.z = -0.42 * (1 - pressure(q) / 100) * (s.done.length <= 13 ? 1 : 0)
    this.liftBag.position.y = stations[13].baseY + pressure(q) * 0.009 + 1.76 * age(13, q.liftAt) ** 2
    this.plug.visible = !s.open
    for (const [i, boat] of this.boats.entries()) {
      const a = Array.isArray(players) ? players[i] : i === 0 ? p : null
      boat.visible = !!a && !a.out && !a.down
      if (!boat.visible) {
        this.hulls.value[i].set(9e4, 9e4, 1, 0)
        continue
      }
      const afloat = a.skiff
      const phase = (a.id || i + 1) - 1
      boat.position.set(
        afloat ? a.x : a.scooter ? stations[5].x - 5 - i * 2.3 : C + i * 3,
        0.71 + 0.06 * Math.sin(t * 1.47 + phase),
        afloat ? a.z : a.scooter ? C + 2 : C - 3.14,
      )
      boat.rotation.set(0.024 * Math.sin(t * 1.12), afloat ? a.yaw : 0, 0.036 * Math.sin(t * 1.53), 'YXZ')
      this.hulls.value[i].set(
        boat.position.x,
        boat.position.z,
        Math.cos(boat.rotation.y),
        -Math.sin(boat.rotation.y),
      )
      for (const [j, name] of ['oar_L', 'oar_R'].entries()) {
        const o = boat.getObjectByName(name)
        if (o) {
          o.userData.rest ??= o.rotation.clone()
          o.rotation.copy(o.userData.rest)
          if (afloat && a.gait) {
            o.rotateY(Math.sin(t * 4.6) * (j ? -0.65 : 0.65))
            o.rotateX(0.24 * Math.cos(t * 4.6))
          }
        }
      }
    }
    for (const [i, b] of this.buoys.entries()) b.position.y = 0.46 + 0.088 * Math.sin(t * 1.14 + i)
    for (const [i, l] of this.beaconPools.entries()) l.intensity = 95 + 18 * Math.sin(t * 1.67 + i * 2)
    this.life(q, t, dt)
    this.drawDoor(p)
  }
}
const pDistance = (p, a) => Math.hypot(p.x - a.position.x, p.z - a.position.z, p.baseY + 1.5 - a.position.y)
