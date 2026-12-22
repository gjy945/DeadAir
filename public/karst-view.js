import * as T from './vendor/three.module.min.js'
import { TerrainView } from './terrain-view.js'
import { matchOutput } from './optics.js'
import { importedEnemy } from './cast.js'
import { along, place, pillars, end, markers, squeeze, width, roof, tide, forkSide } from './karst.js'
import { shell } from './karst-shell.js'
const assets = {}
for (const [dir, list] of Object.entries({
  karst:
    'column spire limestone-boulder-flat limestone-boulder-small limestone-boulder-medium limestone-boulder-large limestone-rock-small broken-granite-boulder',
  coast: 'bracken-fern tree-fern storm-lantern open-book',
  island: 'hanging-moss-long moss-tufts skeleton mossy-rocks',
  aerie: 'wooden-footbridge',
  models:
    'dry_branches_medium_01 power_box_01 utility_box_01 portable_generator vintage_radio_transceiver cassette_player metal_toolbox wooden_picnic_table',
  desert:
    'campfire-ring camping-tent canvas-backpack-bedroll coiled-rope pine-supply-crate-broken pump-water-filter',
  deep: 'hose-reel steam-pipe-run steel-drum-yellow',
  summit: 'snow-marker-pole hiking-backpack',
}))
  for (const id of list.split(' ')) assets[id] = dir
const { sin, cos, abs, min, max, PI } = Math
const trees = (d) => d > 1740 && d < 2510
const colorAt = (d) => (trees(d) ? 0xff5537 : d > 3630 ? 0x8affb3 : d > 2920 ? 0x58ceea : 0x93cfe1)
export class KarstView extends TerrainView {
  async build() {
    const [skies] = await Promise.all([
      this.loadAssets('desert', [], ['moon'], [], assets),
      this.loadAssets('island', [], [], ['mud', 'shale', 'moss']),
      this.loadAssets('summit', [], [], ['rock']),
    ])
    if (!skies || this.closed) return
    this.scene.environment = skies[0]
    this.scene.environmentIntensity = 0.135
    this.scene.fog = new T.FogExp2(0x213542, 0.026)
    this.sizes = {}
    for (const [id, model] of Object.entries(this.assets))
      this.sizes[id] = new T.Box3().setFromObject(model, true).getSize(new T.Vector3())
    // The scans span both floor and ceiling. Keep the full originals for
    // pillars, taper a second instance towards the exposed dripstone tip.
    for (const id of ['spire', 'column']) {
      const piece = this.assets[id].clone()
      piece.updateMatrixWorld(true)
      const v = new T.Vector3()
      piece.traverse((part) => {
        if (!part.isMesh) return
        const g = (part.geometry = part.geometry.clone())
        const p = g.attributes.position,
          inverse = part.matrixWorld.clone().invert()
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(part.matrixWorld)
          const f = v.y / this.sizes[id].y
          const k = 1.42 - 1.38 * T.MathUtils.smoothstep(f, 0.32, 1)
          v.x *= k
          v.z *= k
          v.applyMatrix4(inverse)
          p.setXYZ(i, v.x, v.y, v.z)
        }
        g.computeVertexNormals()
        g.computeBoundingSphere()
      })
      this.assets[id + '-tip'] = piece
      this.sizes[id + '-tip'] = this.sizes[id]
    }
    this.daylight()
    Object.assign(this.shadow.camera, { left: -19, right: 19, bottom: -19, top: 19, near: 0.1, far: 52 })
    this.shadow.camera.updateProjectionMatrix()
    this.lights = []
    this.sources = []
    this.clusters = []
    this.actors = Array.from({ length: 4 }, (_, i) => {
      const actor = importedEnemy(this.w.map, i)
      this.root.add(actor.root)
      return actor
    })
    this.scene.userData.karst = true
    this.w.optics.u.hazeNoise.value = this.maps['mud-arm']
    shell(this)
    this.decorate()
    this.stations()
    for (let i = 0; i < 7; i++) {
      const lamp = new T.PointLight(0xffffff, 0, 25, 1.84)
      if (i === 0) {
        lamp.castShadow = true
        lamp.shadow.mapSize.set(1024, 1024)
        lamp.shadow.camera.near = 0.07
        lamp.shadow.normalBias = 0.026
        lamp.shadow.bias = -0.0004
      }
      this.root.add(lamp)
      this.lights.push(lamp)
    }
    this.near = new T.PointLight(0xd9ece4, 3.2, 9)
    this.mothLight = new T.PointLight(0xff7f45, 0, 10)
    this.root.add(this.near, this.mothLight)
    matchOutput(this.root)
    const encode = this.ground.onBeforeCompile
    this.ground.onBeforeCompile = (shader) => {
      encode(shader)
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
 #include <roughnessmap_fragment>
 vec2 gravel=vMapUv*.36;
 float wetness=texture2D(roughnessMap,gravel).g*.68+texture2D(roughnessMap,gravel.yx*.41).r*.32;
 float pool=smoothstep(.48,.66,wetness);
 roughnessFactor=mix(.84,.22,pool);
 diffuseColor.rgb*=mix(1.0,.46,pool);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
 vec3 bedNormal=normal;
 #include <normal_fragment_maps>
 normal=normalize(mix(normal,bedNormal,pool*.91));`,
        )
    }
    for (const m of [this.wet, this.peat, this.ground]) {
      const base = m.onBeforeCompile
      const surface = m === this.wet ? 'river' : m === this.peat ? 'tar' : 'gravel'
      m.onBeforeCompile = (shader) => {
        base(shader)
        const strength = surface === 'river' ? '.49' : surface === 'tar' ? '.27' : 'pool*.54'
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <fog_fragment>',
          '#include <fog_fragment>\n gl_FragColor.a = 1.0-' + strength + ';',
        )
      }
      m.customProgramCacheKey = () => 'karst-' + surface
    }
  }
  prop(id, d, dx, h, y = 0, rot = 0, long = false) {
    const a = place(d, dx),
      b = this.sizes[id],
      k = h / (long ? max(b.x, b.y, b.z) : b.y)
    return this.put(id, a.x, a.baseY + y, a.z, rot, k)
  }
  source(d, dx, h, color, power) {
    const p = place(d, dx)
    this.sources.push({ d, x: p.x, y: p.baseY + h, z: p.z, color, power })
  }
  lamp(d, x, h = 0) {
    this.prop('storm-lantern', d, x, 0.46, h, d)
    this.source(d, x + 0.31, 0.6 + h, 0xffb257, 11)
  }
  decorate() {
    let seed = 18719
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const rocks = [
      'limestone-boulder-small',
      'limestone-boulder-flat',
      'limestone-boulder-medium',
      'broken-granite-boulder',
      'limestone-boulder-large',
    ]
    for (let start = -8; start < end + 6; start += 32) {
      const base = this.root
      this.root = new T.Group()
      base.add(this.root)
      this.clusters.push({ d: start + 16, group: this.root })
      for (let d = start; d < start + 32; d += 0.79 + rand() * 2.9) {
        const side = rand() > 0.5 ? -1 : 1,
          r = width(d)
        const x = side * (r - 0.6 * rand())
        const scale = min(r * 0.64, 1.1 + rand() * 5.8)
        const chunk = this.prop(
          rocks[Math.floor(rand() * rocks.length)],
          d,
          x,
          scale,
          -scale * 0.16,
          rand() * PI,
          true,
        )
        chunk.rotation.z = side * rand() * 0.24
        const low = squeeze(d) > 0.2
        if (!low && rand() > 0.26) {
          const height = roof(d) - place(d).baseY
          const stalactite = rand() > 0.53
          const h = min(height * 0.82, 2.5 + rand() * (trees(d) ? 17 : 9))
          const column = this.prop(
            rand() > 0.5 ? 'column-tip' : 'spire-tip',
            d,
            x * (stalactite ? 0.4 + rand() * 0.62 : 0.87),
            h,
            stalactite ? height + h * 0.35 : -h * 0.35,
            rand() * PI,
          )
          if (stalactite) column.rotation.x = PI
          column.rotation.z = rand() * 0.26 - 0.13
          if (stalactite) {
            // Attach to the actual arched soffit at the chosen offset.
            const ratio = Math.min(0.99, Math.abs(column.position.x - place(d).x) / (r + 0.5))
            column.position.y = place(d).baseY + height * Math.sqrt(1 - ratio ** (2 / 0.71)) + h * 0.36
          }
          column.scale.x *= 0.76
          column.scale.z *= 0.82
          if (trees(d) && !stalactite) {
            this.prop('moss-tufts', d, x * 0.78, h * 0.47, 0.16, d, true)
            this.source(d, x * 0.72, 1.85, 0xff2e18, 31)
          }
        }
        for (let i = 0; i < 3; i++)
          this.prop(
            'limestone-rock-small',
            d + rand(),
            x * (0.36 + rand() * 0.65),
            0.08 + rand() * 0.48,
            -0.036,
            rand() * 6,
            true,
          )
        if ((d > 3550 || d < 55 || (d > 2910 && d < 3220)) && !low) {
          this.prop('bracken-fern', d, x * 0.69, 0.31 + rand(), -0.05, d)
          this.prop('mossy-rocks', d, x * 0.72, 2.2, -0.11, d, true)
          if (d > 3550) {
            this.prop('tree-fern', d, x * 0.81, 3.4 + rand() * 2, -0.25, d)
            this.prop('hanging-moss-long', d, x * 0.52, 4 + rand() * 2, roof(d) - place(d).baseY - 5.2, d)
          }
        }
      }
      this.root = base
    }
    const crimson = new Map()
    const growth = (o) =>
      o.traverse((part) => {
        if (!part.isMesh) return
        const base = part.material
        if (!crimson.has(base)) {
          const m = base.clone()
          m.color.setHex(0x9e3b29)
          m.emissive.setHex(0xff441c)
          m.emissiveMap = m.map
          m.emissiveIntensity = 1.5
          crimson.set(base, m)
        }
        part.material = crimson.get(base)
      })
    for (const [i, o] of pillars.entries()) {
      const rock = this.prop(i % 2 ? 'column' : 'spire', o.d, o.rel, o.h * 1.13, -0.07 * o.h, i)
      const taper = 0.79 + 0.23 * sin(i * 23)
      const lean = sin(i * 17) * 0.08
      rock.rotation.z = lean
      rock.scale.x = o.r * taper
      rock.scale.z = o.r * 0.86
      for (let j = 0; j < 4; j++) {
        const angle = i * 3 + j * 1.54,
          r = o.r * (0.63 + j * 0.13)
        const b = this.prop(
          rocks[(j + i) % 5],
          o.d + r * cos(angle),
          o.rel + r * sin(angle),
          o.r * (1.92 - j * 0.27),
          -0.27,
          angle,
          true,
        )
        b.rotation.x = 0.14 * sin(i * j)
      }
      if (trees(o.d)) {
        this.source(o.d, o.rel - Math.sign(o.rel) * 2.3, 2.1, 0xff542c, 107)
        const k = 2.2 + 1.43 * sin(i * 17)
        growth(this.prop('hanging-moss-long', o.d, o.rel - Math.sign(o.rel) * 0.78, k + 1, 0.28, i))
        for (let j = 0; j < 7; j++) {
          const angle = j * 2.4 + i
          const r = 1.1 + sin(7.2 * j) * 0.68
          const tufts = this.prop(
            'moss-tufts',
            o.d + r * cos(angle),
            o.rel + r * sin(angle),
            1.4 + 0.32 * sin(j),
            0.06 + 0.23 * cos(j),
            angle,
            true,
          )
          if (j % 3) growth(tufts)
        }
        this.prop('dry_branches_medium_01', o.d - 0.7, o.rel * 0.88, 3.6, -0.03, i, true)
      }
    }
    for (let d = 0; d <= end; d += 50) {
      const x = (d % 100 ? 1 : -1) * min(width(d) * 0.55, 3.4)
      if (!squeeze(d) && !(d >= 540 && d <= 680)) {
        this.prop('snow-marker-pole', d, x, 1.45, -0.06, -0.5)
        if (d % 150 === 0) this.lamp(d, x * 0.86)
      }
    }
    for (let d = 6; d < end + 7; d += 13 + rand() * 18) {
      const x = (rand() < 0.5 ? -1 : 1) * width(d) * 0.54
      this.source(d, x, min(roof(d) - place(d).baseY - 0.2, 3 + rand() * 5), colorAt(d), 54 + rand() * 85)
    }
  }
  stations() {
    const p = this.prop.bind(this)
    this.pack = p('canvas-backpack-bedroll', 10, 0, 0.73, 0, 0.32)
    p('metal_toolbox', 10.35, -0.81, 0.24, 0, -0.9)
    p('coiled-rope', 9.1, 0.83, 0.67, 0, 0.76, true)
    p('skeleton', 12, 1.71, 1.97, 0, 0.7, true)
    p('limestone-boulder-flat', 513, 0, 1.34, -0.18, 0.4)
    this.coils = []
    for (const side of [-1, 1]) {
      p('pine-supply-crate-broken', 605, side * 7, 0.56)
      this.coils.push(p('coiled-rope', 605, side * 7, 0.72, 0.5, 1, true))
      this.lamp(604, side * 8)
    }
    const reel = p('hose-reel', 778, -0.52, 1.1)
    reel.traverse((o) => {
      if (o.isMesh) {
        o.material.color.setHex(0x9b6c46)
        o.material.roughness = 0.72
      }
    })
    for (const side of [-1, 1]) {
      for (let j = 0; j < 10; j++) {
        const d = 541 + j * 1.1
        p(
          j % 2 ? 'broken-granite-boulder' : 'limestone-boulder-large',
          d,
          side * Math.sqrt(j) * 1.02,
          2.35 + Math.cos(j) * 1.2,
          -0.62,
          j * 0.82,
          true,
        )
      }
    }
    this.rope = new T.Mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(
          [
            place(778, -0.5),
            place(779.91, 0.1),
            { ...place(781.5), baseY: place(778).baseY - 0.56 },
            place(781.5),
            place(782.4),
          ].map((a) => new T.Vector3(a.x, a.baseY + 0.24, a.z)),
        ),
        180,
        0.036,
        10,
      ),
      new T.MeshStandardMaterial({ color: 0xc69355, roughness: 0.75 }),
    )
    this.root.add(this.rope)
    for (const y of [8, 25, 39, 55]) this.source(782, -1, y, 0x75cae1, 42)
    p('camping-tent', 1385, -3.3, 2.34, -0.27, 3.77)
    p('campfire-ring', 1381, 2.3, 0.26)
    p('wooden_picnic_table', 1384, 1.4, 0.88, -0.1, -0.29)
    p('power_box_01', 1380, 0, 1.01)
    p('portable_generator', 1381, -1.7, 0.83)
    p('hiking-backpack', 1384, 0.07, 0.79)
    p('pine-supply-crate-broken', 1382.77, -2.65, 0.52, -0.065, 0.51)
    p('steel-drum-yellow', 1384.3, -1.81, 0.92, -0.08, 0.38)
    p('metal_toolbox', 1383.9, 1.45, 0.22, 0.78, -0.4)
    p('coiled-rope', 1382.1, -1, 0.85, 0.014, -0.71, true)
    this.source(1384, -2.5, 1.2, 0xffae59, 12)
    p('utility_box_01', 1740, 0, 1.22)
    p('steel-drum-yellow', 1741, -1.4, 0.95)
    p('vintage_radio_transceiver', 2510, 0, 0.45)
    p('cassette_player', 2509.5, 0.44, 0.18)
    p('open-book', 2510, -0.5, 0.48, 0.06, -0.72, true)
    p('pump-water-filter', 2960, 0, 1.3)
    p('steam-pipe-run', 2963, -3.4, 4.6, 0.04, 0.47, true)
    const pier = p('wooden-footbridge', 3317, 3.9, 9, -1.18, 0.62, true)
    pier.rotation.z = -0.29
    p('pine-supply-crate-broken', 3310, 0, 0.58)
    p('open-book', 3310, 0, 0.53, 0.48, -0.4, true)
    this.slab = p('limestone-boulder-flat', 3700, 0.49, 1.31, -0.24)
    for (const a of markers) if (a.n !== 2) this.lamp(a.d - 0.47, -1.14)
    for (let i = -1; i <= 1; i += 2) {
      p('column', end, i * 2.3, 6.3, -0.47)
      p('hanging-moss-long', end, i * 1.3, 3.4, 1.83)
    }
    for (let j = 0; j < 22; j++) {
      const d = 3697 + j * 14
      const root = p('dry_branches_medium_01', d, Math.cos(j * 3) * 3, 4.3, -0.25, j, true)
      root.rotation.z = 0.46
      this.source(d, Math.sin(j) * 2, 1.2, 0x8affb8, 7.5)
    }
    // Lichen clusters are groups of loose stones. Seat them on the floor
    // against solid limestone instead of stacking the clusters in midair.
    for (const side of [-1, 1]) {
      p('limestone-boulder-large', end + 7, side * 2.1, 6.5, -0.65, side * 0.81, true)
      p('column', end + 6, side * 3.9, 10, -0.6, side)
      p('mossy-rocks', end + 5, side * 2.8, 5.5, -0.19, side * 0.32, true)
    }
    for (let i = 0; i < 6; i++) {
      const d = 1839 + 190 * i
      if (d < 2480) this.source(d, 2.6, 6.2, 0x73b8ca, 86)
    }
    this.source(end + 1, 0, 2, 0x92ffd1, 83)
  }
  frame(p, s, t, dt, options = {}) {
    if (!this.near) return
    const d = along(p),
      q = s.karst || { time: t, moths: [] },
      stage = s.done.length
    const { key, fill, rim, renderer } = this.w,
      sm = renderer.shadowMap
    if (!this.previous) {
      const { enabled, type, autoUpdate, needsUpdate } = sm
      this.previous = { enabled, type, autoUpdate, needsUpdate }
    }
    Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
    for (const { group, d: middle } of this.clusters) group.visible = abs(middle - d) < 215
    this.pack.visible = !stage
    this.slab.rotation.z = stage >= 10 ? 1.02 : 0
    this.rope.visible = stage > 3
    this.coils.forEach((o, i) => (o.visible = stage <= 2 && (forkSide(s.nonce) === 1 ? i === 1 : i === 0)))
    const wave = stage >= 8 ? 0.16 : 0.52 + tide(q) * 0.7
    for (const o of this.river) o.position.y = wave
    this.wet.normalMap.offset.y = t * 0.053
    const fog = this.scene.fog
    fog.color.setHex(trees(d) ? 0x45272a : d > 3500 ? 0x1e4036 : 0x1c313b)
    fog.density = trees(d) ? 0.032 : 0.028
    this.scene.background.copy(fog.color)
    key.position.set(p.x + 4, p.baseY + min(7, roof(d) - p.baseY - 0.3), p.z - 5)
    key.target.position.set(p.x, p.baseY, p.z)
    key.color.setHex(colorAt(d))
    key.intensity = 0.79
    fill.color.setHex(0xc6dced)
    fill.groundColor.setHex(0x7c827b)
    fill.intensity = 0.36
    rim.color.setHex(0xb4dcec)
    rim.intensity = 0.17
    this.near.position.set(p.x + 0.22, p.baseY + 1.4, p.z)
    this.near.intensity = p.light ? 0.74 : 1.73
    const list = this.sources.filter((a) => abs(a.d - d) < 50)
    for (const a of list) a.dist = Math.hypot(p.x - a.x, p.baseY + 1.4 - a.y, p.z - a.z)
    list.sort((a, b) => a.dist - b.dist)
    for (const [i, l] of this.lights.entries()) {
      const a = list[i]
      if (i < 5) {
        const u = this.w.optics.u
        u.hazeLights.value[i].set(a?.x || 0, a?.y || 0, a?.z || 0, (a?.power || 0) / 24)
        u.hazeTints.value[i].setHex(a?.color || 0)
      }
      if (!a) {
        l.intensity = 0
        continue
      }
      l.position.set(a.x, a.y, a.z)
      l.color.setHex(a.color)
      l.intensity = a.power * (options.flicker ? 1 + 0.04 * sin(6 * t + a.d) : 1)
      if (trees(a.d) && stage < 6) l.intensity *= 3
      if (a.d > 1460 && a.d < 1670 && stage >= 5) l.intensity *= 2
    }
    this.mothLight.intensity = 0
    this.actors.forEach(({ root, update }, i) => {
      const a = q.moths[i]
      root.visible = !!a && abs(d - along(a)) < 115
      if (!root.visible) return
      const hunt = a.mode === 'hunt'
      root.position.set(a.x, a.baseY + (hunt ? 0.56 : 2.9) + 0.18 * sin(t * 3 + i), a.z)
      if (abs(d - along(a)) < 38) {
        this.mothLight.position.copy(root.position)
        this.mothLight.position.y += 1.57
        this.mothLight.position.x -= 1.22
        this.mothLight.position.z += 1.4
        this.mothLight.intensity = hunt ? 7 : 3.6
      }
      root.rotation.y = a.yaw || 0
      update(a, t, dt)
    })
  }
}
