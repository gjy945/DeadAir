import { releaseTextures } from './bitmaps.js'
import * as T from './vendor/three.module.min.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { HDRLoader } from './vendor/HDRLoader.js'
import { matchOutput } from './optics.js'
import { contactShade } from './grounding.js'
import { homes, deck, darkAt, terrain } from './town.js'
import { landscape, sky, bridge } from './town-landscape.js'
function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d'),
    r = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [stop, a] of [
    [0, 1],
    [0.063, 0.84],
    [0.15, 0.38],
    [0.46, 0.092],
    [1, 0],
  ])
    r.addColorStop(stop, 'rgba(255,255,255,' + a + ')')
  c.fillStyle = r
  c.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(canvas)
}
const pi = Math.PI
const props = ['vintage_video_camera', 'cassette_player', 'vintage_suitcase', 'vintage_radio_transceiver']
const grove = ['grey-alder-far', 'hazel-shrub-far', 'meadow-grass-patch-far', 'lombardy-poplar-far']
const distance = (a, x, z) => Math.hypot(a.x - x, a.z - z)
const tint = (day, night, t) => new T.Color(day).lerp(new T.Color(night), t)
export class TownView {
  constructor(w) {
    Object.assign(w, { notes: [], tracked: [], effects: [], glows: [] })
    this.w = w
    this.scene = w.scene
    this.root = new T.Group()
    w.scene.add(this.root)
    this.assets = {}
    this.maps = {}
    this.textures = new Set()
    this.shade = { value: 0 }
    this.clock = { value: 0 }
    this.lamps = []
    this.doors = []
    this.toys = []
    this.ready = this.build()
  }
  warm() {
    return this.ready
  }
  update() {}
  async build() {
    const gl = new GLTFLoader(),
      tex = new T.TextureLoader(),
      hdr = new HDRLoader()
    const catalog = [
      'armchair',
      'round-brass-mirror',
      'camera-tripod',
      'framed-mountain-photo',
      'bakers-awning-stall',
      'brass-candelabra',
      'brass-wall-sconce',
      'carousel',
      'castle-curtain-wall-straight',
      'cloth-merchants-stall',
      'cracked-marble-bench',
      'crimson-hanging-banner',
      'double-bed',
      'dungeon-stone-pillar',
      'empty-statue-plinth',
      'ferris-wheel',
      'gatehouse',
      'gold-funerary-mask',
      'grand-piano',
      'great-hall-oak-roof-bay',
      'knightly-longsword',
      'marble-altar',
      'nordic-house-wall-door',
      'nordic-house-wall-window',
      'nordic-house-wall',
      'nutcracker-soldier',
      'oak-throne',
      'oak-trestle-table',
      'park-bench',
      'quadruped-robot',
      'red-wooden-house-chimney',
      'red-wooden-house-gable-wall',
      'red-wooden-house-roof-section',
      'round-tower',
      'stone-water-basin-bamboo-spout',
      'street-lamp',
      'wall-clock',
      'wardrobe',
      'water-tower',
      'wildflower-patch',
    ]
    const model = async (id, folder) => {
      const a = (await gl.loadAsync('/' + folder + '/' + id + '.glb')).scene
      a.traverse((o) => {
        if (!o.isMesh) return
        o.castShadow = o.receiveShadow = true
        for (const t of Object.values(o.material))
          if (t?.isTexture) {
            t.anisotropy = 12
            this.textures.add(t)
          }
      })
      if (props.includes(id)) {
        const bounds = new T.Box3().setFromObject(a),
          c = bounds.getCenter(new T.Vector3())
        a.position.set(-c.x, -bounds.min.y, -c.z)
        const parent = new T.Group()
        parent.add(a)
        this.assets[id] = parent
      } else this.assets[id] = a
    }
    const texture = async (id, suffix) => {
      const wood = id === 'wood',
        file = wood ? '/tex/old_wooden_floor_02' : '/town/' + id
      const t = await tex.loadAsync(file + suffix + '.jpg')
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 12
      if (!suffix) t.colorSpace = T.SRGBColorSpace
      if (wood) t.repeat.set(2, 1.4)
      this.textures.add(t)
      this.maps[id + suffix] = t
    }
    const [day, night] = await Promise.all([
      hdr.loadAsync('/town/day.hdr'),
      hdr.loadAsync('/town/night.hdr'),
      ...catalog.map((n) => model(n, 'town')),
      ...props.map((n) => model(n, 'models')),
      ...grove.flatMap((n) => [model(n, 'field'), model(n.replace('-far', ''), 'field')]),
      ...['wood', 'grass', 'paving', 'rock'].flatMap((n) => ['', '-n', '-arm'].map((s) => texture(n, s))),
    ])
    for (const t of [day, night]) {
      t.mapping = T.EquirectangularReflectionMapping
      this.textures.add(t)
    }
    if (this.closed) {
      this.dispose()
      return
    }
    this.day = day
    this.night = night
    sky(this, day, night)
    landscape(this)
    bridge(this)
    this.glow = new T.SpriteMaterial({
      map: glowTexture(),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      color: 0xffac56,
      opacity: 0,
    })
    this.wood = this.surface('wood')
    this.cottages()
    this.locations()
    this.castle()
    this.textures.add(this.glow.map)
    for (const a of this.lamps.filter((o) => o.power > 12)) {
      const glow = new T.Sprite(this.glow)
      glow.position.set(a.x, a.y + 0.27, a.z)
      glow.scale.setScalar(3.18)
      this.root.add(glow)
    }
    matchOutput(this.root)
    this.weather()
    this.lights = Array.from({ length: 5 }, () => {
      const lamp = new T.PointLight(0xffbf75, 0, 13, 1.8)
      this.root.add(lamp)
      return lamp
    })
    const { key } = this.w
    key.castShadow = true
    this.scene.add(key.target)
    const shadow = (this.shadow = key.shadow)
    shadow.mapSize.set(3072, 3072)
    Object.assign(shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 174 })
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias = 0.018
    shadow.bias = -0.00012
    shadow.radius = 3.2
  }
  surface(id) {
    const m = this.maps
    return new T.MeshStandardMaterial({
      map: m[id],
      normalMap: m[id + '-n'],
      roughnessMap: m[id + '-arm'],
      roughness: 0.94,
      envMapIntensity: 0.78,
    })
  }
  add(id, x, y, z, angle = 0, k = 1) {
    const o = this.assets[id].clone()
    o.position.set(x, y, z)
    o.rotation.y = angle
    o.scale.setScalar(k)
    this.root.add(o)
    return o
  }
  floor(x, y, z, width, depth, mat) {
    const m = new T.Mesh(new T.PlaneGeometry(width, depth).rotateX(-pi / 2), mat)
    m.position.set(x, y, z)
    m.receiveShadow = true
    this.root.add(m)
    return m
  }
  shadeAt(x, y, z, w, d, opacity = 0.58) {
    contactShade(this.root, x, y + 0.009, z, w, d, opacity, 0, true)
  }
  cottages() {
    const put = this.add.bind(this)
    for (const [i, [x, z]] of homes.entries()) {
      this.floor(x, 0.015, z, 6, 4, this.wood)
      this.shadeAt(x, 0, z, 9.8, 6.9)
      for (const a of [-2, 0, 2]) {
        put('red-wooden-house-roof-section', x + a, 2.8, z)
        put(a === 0 ? 'nordic-house-wall-window' : 'nordic-house-wall', x + a, 0, z - 2, pi)
        const front = put(a === 0 ? 'nordic-house-wall-door' : 'nordic-house-wall-window', x + a, 0, z + 2)
        if (!a) this.doors.push(front.getObjectByName('door'))
      }
      for (const d of [-1, 1]) {
        for (const b of [-1, 1])
          put(b === 1 ? 'nordic-house-wall-window' : 'nordic-house-wall', x + d * 3, 0, z + b, (d * pi) / 2)
        put('red-wooden-house-gable-wall', x + d * 3, 2.8, z, (d * pi) / 2)
      }
      put('red-wooden-house-chimney', x + (i % 2 ? 1 : -1) * 2.26, 2.79, z - 2.22)
      put('wardrobe', x + 2.24, 0.02, z - 1.54)
      if (i % 3 !== 2) put('framed-mountain-photo', x - 1.57, 1.65, z - 1.86, 0, 1.7)
      else put('round-brass-mirror', x - 1.57, 1.53, z - 1.86, 0, 0.94)
      put('wall-clock', x + 0.66, 1.9, z - 1.84, 0, 1.33)
      put('brass-wall-sconce', x + 1.13, 0.04, z - 1.87)
      this.lamps.push({ x: x + 1.13, y: 1.94, z: z - 1.42, power: 3.2 })
      this.shadeAt(x + 2.24, 0.018, z - 1.48, 1.9, 1.43)
      if (i === 6) {
        put('oak-trestle-table', x, 0.02, z - 1.32)
        for (let j = -1; j <= 1; j++) put('cassette_player', x + j, 0.8, z - 1.11, 0.02, 1.35)
      } else {
        if (i === 4 || i % 7 === 1) put('grand-piano', x - 1.68, 0.016, z - 0.23, 0, 0.89)
        else if (i % 3 === 0) put('double-bed', x - 1.59, 0.016, z - 0.69)
        else {
          put('armchair', x - 1.82, 0.016, z - 0.31, 0.36 + i * 0.06, 1.18)
          put('vintage_suitcase', x - 1.54, 0.02, z + 0.73, i * 0.81)
        }
        this.shadeAt(x - 1.69, 0.02, z - 0.34, 3, 3.8)
      }
      put('armchair', x + 2.23, 0.02, z + 1.18, -2.48 + (i % 5) * 0.14)
      this.shadeAt(x + 2.23, 0.02, z + 1.18, 1.5, 1.61)
      const sign = i % 2 ? 1 : -1
      put('street-lamp', x + sign * 4.48, 0, z + 3.32, (-sign * pi) / 2, 0.72)
      this.lamps.push({ x: x + sign * 3.19, y: 5.02, z: z + 3.32, power: 37 })
      if (i % 3 !== 1) {
        put('park-bench', x - 1.82, 0, z + 2.65, 0.07)
        this.shadeAt(x - 1.82, 0, z + 2.65, 2.95, 1.24)
      }
    }
  }
  locations() {
    const put = this.add.bind(this)
    put('stone-water-basin-bamboo-spout', 702, 0, 1590, 0, 1.6)
    this.photo = put('framed-mountain-photo', 702, 0.691, 1590.04, 0.12, 0.91)
    this.photo.rotation.x = -1.49
    this.shadeAt(702, 0, 1590, 2.31, 3.15)
    for (const sign of [-1, 1]) {
      put('park-bench', 702 + sign * 5, 0, 1591, (-sign * pi) / 2)
      this.shadeAt(702 + sign * 5, 0, 1591, 1.4, 3)
      put('street-lamp', 702 + sign * 6, 0, 1589, (-sign * pi) / 2, 0.84)
      this.lamps.push({ x: 702 + sign * 4.5, y: 5.89, z: 1589, power: 54 })
    }
    put('water-tower', 1132, 0, 798)
    put('camera-tripod', 1132, 0, 805)
    this.mirror = put('round-brass-mirror', 1132, 1.49, 805.11, 0, 1.18)
    this.mirror.traverse((o) => {
      if (o.isMesh) o.material.envMapIntensity = 1.4
    })
    put('oak-trestle-table', 205, 0, 1014)
    put('vintage_video_camera', 205, 0.78, 1014, -0.53, 1.55)
    put('vintage_suitcase', 206.17, 0.78, 1014, 0.21, 0.76)
    put('empty-statue-plinth', 702, 0, 559, 0, 0.71)
    put('vintage_radio_transceiver', 702, 0.85, 559, 0, 1.6)
    for (const [x, z] of [
      [498, 1150],
      [862, 662],
      [697, 1230],
      [376, 904],
      [920, 1491],
    ])
      put('armchair', x, terrain(x, z), z, x * 0.1, 1.45)
    this.beam = new T.Mesh(
      new T.CylinderGeometry(0.025, 0.34, 1, 10, 1, true),
      new T.MeshBasicMaterial({
        color: 0xffdd93,
        blending: T.AdditiveBlending,
        transparent: true,
        opacity: 0.23,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    )
    this.root.add(this.beam)
    for (let i = 0; i < 7; i++) {
      const guard = i === 6
      const o = put(guard ? 'quadruped-robot' : 'nutcracker-soldier', 0, 0, 0, 0, guard ? 1.91 : 5.8)
      const shadow = new T.Group()
      this.root.add(shadow)
      contactShade(shadow, 0, 0.012, 0, guard ? 1.9 : 1.26, guard ? 2.56 : 1.19, 0.63, 0, true)
      this.toys.push({
        o,
        shadow,
        jaw: o.getObjectByName('jaw'),
        legs: ['FL', 'FR', 'RL', 'RR'].map((id) => o.getObjectByName('thigh_' + id)),
        head: o.getObjectByName('head'),
      })
    }
  }
  castle() {
    const y = deck,
      put = this.add.bind(this)
    const stone = this.surface('paving')
    const paving = this.floor(702, y, 175, 118, 130, stone)
    const uv = paving.geometry.attributes.uv
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * 34, uv.getY(j) * 38)
    const base = new T.Mesh(new T.BoxGeometry(118, 5, 130), this.surface('rock'))
    base.position.set(702, y - 2.52, 175)
    this.root.add(base)
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 16; i++)
        put(
          'castle-curtain-wall-straight',
          702 + 57 * sign,
          y - 1,
          sign > 0 ? 239 - i * 8 : 111 + i * 8,
          (sign * pi) / 2,
        )
      for (let i = 0; i < 6; i++)
        put('castle-curtain-wall-straight', 702 + sign * (10 + i * 8), y - 1, 236, sign > 0 ? 0 : pi)
      for (const z of [113, 235]) put('round-tower', 702 + sign * 56, y - 3, z, (sign * pi) / 2)
      for (const z of [178, 151, 128])
        put('crimson-hanging-banner', 702 + sign * 54, y + 5, z, (-sign * pi) / 2, 1.9)
    }
    for (let i = 0; i < 14; i++) put('castle-curtain-wall-straight', 646 + i * 8, y - 1, 112)
    const gate = put('gatehouse', 702, y - 0.2, 229)
    gate.getObjectByName('portcullis').position.y = 5.1
    const wheel = put('ferris-wheel', 730, y, 184)
    this.wheel = wheel.getObjectByName('wheel')
    this.gondolas = Array.from({ length: 24 }, (_, i) =>
      wheel.getObjectByName('gondola_' + String(i + 1).padStart(2, '0')),
    )
    const ride = put('carousel', 677, y, 190)
    this.ride = ['canopy', 'platform'].map((n) => ride.getObjectByName(n))
    put('empty-statue-plinth', 727, y, 195)
    put('wall-clock', 727, y + 0.72, 195.65, 0, 2.7)
    for (const [j, [x, z, rot]] of [
      [668, 217, 0.44],
      [659, 198, 1.3],
      [670, 165, 0.64],
      [745, 208, -0.92],
      [722, 216, -0.27],
      [735, 143, -1.2],
    ].entries()) {
      put(j % 2 ? 'cloth-merchants-stall' : 'bakers-awning-stall', x, y, z, rot, 1.48)
      this.shadeAt(x, y, z, 5.2, 3.2)
    }
    for (const x of [691, 713])
      for (const z of [207, 182, 158]) {
        put('cracked-marble-bench', x, y, z, x === 691 ? 1.42 : -1.28, 1.4)
        this.shadeAt(x, y, z, 2.4, 4.9)
      }
    for (const x of [696, 700, 704, 708])
      for (const z of [127.4, 134.6]) {
        put('dungeon-stone-pillar', x, y, z, 0, 1.06).scale.y = 0.78
        this.shadeAt(x, y, z, 2.1, 2.1)
      }
    put('marble-altar', 702, y, 117.17, 0, 1.22)
    for (const x of [696, 708]) put('crimson-hanging-banner', x, y + 5.3, 135.3, 0, 1.2)

    put('oak-trestle-table', 718, y, 157)
    for (const i of [-1, 0, 1]) {
      put('nordic-house-wall-window', 718 + i * 0.48, y + 0.78, 157, 0, 0.16)
      put('red-wooden-house-roof-section', 718 + i * 0.48, y + 1.22, 157, 0, 0.16)
    }
    this.tank = put('water-tower', 717, y + 0.78, 157, 0, 0.093)
    for (let i = -2; i < 2; i++) put('great-hall-oak-roof-bay', 704 + i * 4, y - 0.52, 131)
    for (const s of [-1, 1]) {
      put('crimson-hanging-banner', 702 + s * 1.36, y + 6.41, 117.79, 0, 2.11)
      put('brass-candelabra', 702 + s * 1.4, y + 0.78, 135, 0, 1.6)
      this.lamps.push({ x: 702 + s * 1.4, y: y + 1.94, z: 135, power: 8.4 })
    }
    put('oak-throne', 702, y, 131, 0, 1.45)
    put('oak-trestle-table', 702, y, 135)
    this.king = put('gold-funerary-mask', 702, y + 0.79, 135)
    this.sword = put('knightly-longsword', 702.87, y + 1.38, 135)
    this.sword.rotation.x = pi / 2
    put('armchair', 702, y, 137, pi)
    this.shadeAt(702, y, 131, 3, 3)
    this.shadeAt(702, y, 135, 5, 1.65)
  }
  weather() {
    const treated = new Set()
    for (const id of Object.keys(this.assets)) {
      if (
        !/house|tower|castle|gatehouse|stall|pillar|wardrobe|throne|trestle|bench|lamp|nutcracker|quadruped/.test(
          id,
        )
      )
        continue
      this.assets[id].traverse((o) => {
        if (!o.isMesh || treated.has(o.material)) return
        const m = o.material,
          encode = m.onBeforeCompile
        treated.add(m)
        m.customProgramCacheKey = () => 'town-wear-' + id
        m.onBeforeCompile = (shader) => {
          encode(shader)
          shader.uniforms.oxide = { value: this.maps.rock }
          shader.vertexShader =
            'varying vec3 woodPos; varying float houseSeed;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\nwoodPos=(modelMatrix*vec4(position,1.)).xyz;houseSeed=floor(modelMatrix[3].x*.011)+floor(modelMatrix[3].z*.009);',
            )
          shader.fragmentShader =
            'varying vec3 woodPos; varying float houseSeed; uniform sampler2D oxide;\n' +
            shader.fragmentShader
              .replace(
                '#include <map_fragment>',
                `#include <map_fragment>
 vec2 ss=vec2(woodPos.x+woodPos.z,woodPos.y+woodPos.z*.17);
 float wear=texture2D(oxide,ss*.21).g;
 ${
   id.includes('house')
     ? `
 float paint=smoothstep(.01,.08,diffuseColor.r-diffuseColor.g*1.52);
 float lum=dot(diffuseColor.rgb,vec3(.33,.54,.13));
 float dye=fract(sin(houseSeed)*131.48);
 vec3 colour=mix(vec3(.49,1.11,1.04),vec3(1.56,1.28,.67),step(.48,dye));
 diffuseColor.rgb=mix(diffuseColor.rgb,colour*lum,paint*.76*step(.28,dye));
 diffuseColor.rgb*=1.-.34*smoothstep(2.32,2.72,woodPos.y)*(1.-smoothstep(2.78,2.88,woodPos.y));
 `
     : ''
 }

 float feet=1.-smoothstep(0.,.78,abs(woodPos.y-(woodPos.y>100.?132.:0.)));
 float dust=smoothstep(.045,.22,wear+.04*texture2D(oxide,ss*1.4).r);
 diffuseColor.rgb*=mix(vec3(.67,.63,.54),vec3(1.04),dust)*(1.-feet*(.19+.41*(1.-dust)));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.25,.60,.15))),.18);`,
              )
              .replace(
                '#include <roughnessmap_fragment>',
                '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor-.13*feet+.06*dust,.16,.97);',
              )
        }
      })
    }
  }
  frame(p, s, t = 0, dt = 0.1) {
    if (!this.shadow) return
    const f = s.town || { doors: [], actors: [], size: 1 },
      w = this.w,
      y = p.baseY || 0
    this.clock.value = t
    this.plant(p)
    this.reflect = distance(p, 702, 1590) < 39 && Math.abs(y) < 1.5
    const night = (this.shade.value = darkAt(t))
    this.glow.opacity = 0.58 * night
    this.scene.environment = night > 0.69 ? this.night : this.day
    this.scene.environmentIntensity = night > 0.69 ? 0.39 : 0.29 * (1 - night * 0.92)
    this.scene.fog.color.copy(tint(0xaebbc3, 0x101824, night))
    this.scene.fog.density = 0.00096 + 0.00124 * night
    w.fill.color.copy(tint(0xd8e6ff, 0x819bc2, night))
    w.fill.groundColor.copy(tint(0x967b58, 0x342c39, night))
    w.fill.intensity = 0.74 - 0.43 * night
    w.rim.color.set(0x97b2cc)
    w.rim.intensity = 0.36 - 0.17 * night
    w.key.position.set(p.x - 46, y + 32, p.z + 28)
    w.key.target.position.set(p.x, y, p.z)
    w.key.color.copy(tint(0xffe6bd, 0x899fbd, night))
    w.key.intensity = 2.26 - night * 1.89
    const sm = w.renderer.shadowMap
    if (!this.previous) {
      const { enabled, type, autoUpdate, needsUpdate } = sm
      this.previous = { enabled, type, autoUpdate, needsUpdate }
    }
    Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
    const lamps = this.lamps.slice().sort((a, b) => distance(p, a.x, a.z) - distance(p, b.x, b.z))
    this.lights.forEach((light, j) => {
      const a = lamps[j]
      light.position.set(a.x, a.y, a.z)
      const fade = 1 - T.MathUtils.smoothstep(distance(p, a.x, a.z), 10, 19)
      light.intensity =
        fade *
        a.power *
        (a.y > deck ? (s.done.length >= 8 ? 1 : 0.21) : a.power < 12 ? 0.85 : night) *
        (0.98 + 0.02 * Math.sin(t * 13 + a.x))
      const haze = w.optics.u
      haze.hazeLights.value[j].set(a.x, a.y, a.z, a.power > 12 ? light.intensity / 40 : 0)
      haze.hazeTints.value[j].copy(light.color)
    })
    this.doors.forEach((o, i) => {
      o.rotation.y = T.MathUtils.damp(o.rotation.y, f.doors.includes(i) ? -1.61 : 0, 14, dt)
    })
    this.wing.visible = !!f.bridge
    this.beam.visible = s.done.length >= 5
    if (this.beam.visible) {
      const a = new T.Vector3(1132, 1.49, 805.11),
        b = new T.Vector3(702, 1, 559)
      this.beam.position.lerpVectors(a, b, 0.5)
      this.beam.scale.y = a.distanceTo(b)
      this.beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), a.sub(b).normalize())
    }
    this.photo.visible = !s.done.length
    this.mirror.rotation.y = T.MathUtils.damp(this.mirror.rotation.y, f.mirror ? 0.22 : -1.17, 9, dt)
    this.wheel.rotation.z = t * 0.063
    for (const car of this.gondolas) car.rotation.z = -t * 0.063
    for (const part of this.ride) part.rotation.y = s.done.length >= 7 ? t * 0.46 : 0
    this.tank.visible = f.prop !== 1
    this.tank.position.x = 717 + (f.prop || 0)
    this.king.scale.setScalar(3.8 * f.size)
    this.king.rotation.y = 0.16 * Math.sin(t)
    this.king.position.y = deck + 0.78
    this.toys.forEach(({ o, shadow, head, legs, jaw }, i) => {
      const a = f.actors[i]
      o.visible = shadow.visible = !!a
      if (a && !a.guard) {
        const scale = 0.62 + 5.18 * night
        o.scale.setScalar(scale)
        shadow.scale.setScalar(scale / 5.8)
      }
      if (!o.visible) return
      const walk = a.mode === 'chase' || a.mode === 'walk' || a.mode === 'search'
      const phase = (a.guard ? t : Math.floor(t * 9) / 9) * (a.mode === 'chase' ? 14 : 7)
      const k = walk ? Math.sin(phase) : 0
      const motion = distance(o.position, a.x, a.z) > 4 ? 1 : 1 - Math.exp(-dt * 28)
      o.position.lerp(new T.Vector3(a.x, a.baseY + 0.066 * Math.abs(k), a.z), motion)
      o.rotation.y = a.yaw
      o.rotation.z = k * 0.058
      shadow.position.set(o.position.x, a.baseY, o.position.z)
      if (jaw) jaw.rotation.x = -Math.abs(k) * 0.47
      if (head) {
        head.rotation.y = 0.17 * Math.sin(t * 3)
        legs.forEach((leg, j) => (leg.rotation.x = (j === 0 || j === 3 ? k : -k) * 0.48))
      }
    })
  }
  restoreShadows() {
    if (this.previous) Object.assign(this.w.renderer.shadowMap, this.previous)
    this.previous = null
  }
  dispose() {
    this.closed = true
    this.restoreShadows()
    this.shadow?.dispose()
    releaseTextures(this.textures)
  }
}
