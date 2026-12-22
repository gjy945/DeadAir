import { releaseTextures } from './bitmaps.js'
import * as T from './vendor/three.module.min.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { HDRLoader } from './vendor/HDRLoader.js'
import { matchOutput } from './optics.js'
import { contactShade } from './grounding.js'
import { plant } from './field-landscape.js'
import {
  seed,
  fixtures,
  positionAt,
  drainingSide,
  windDirection,
  windSpeed,
  poolDistance,
} from './harvest.js'

const foliage = ['grey-alder', 'hazel-shrub', 'lombardy-poplar', 'meadow-grass-patch', 'common-reed']
const farm = [
  ...new Set(fixtures.map((q) => q[0])),
  'tied-burlap-sack',
  ...foliage,
  ...foliage.map((n) => n + '-far'),
  'farm-tractor',
  'frontier-water-trough',
  'frontier-windpump',
  'grain-silos',
  'grain-trailer',
  'hay-barn',
  'square-straw-bale',
  'tool-shed',
  'wheat-patch',
  'lod1',
  'lod2',
]
const props = [
  'metal_toolbox',
  'vintage_video_camera',
  'metal_office_desk',
  'cassette_player',
  'painted_wooden_bench',
  'portable_generator',
  'old_tyre',
  'vintage_suitcase',
  'rusted_wheel_rim_01',
  'cardboard_box_01',
  'medical_box',
  'industrial_caged_sconce',
]
const pi = Math.PI
// 从原谷仓的合并网格分出两扇门，保留原 UV 和法线。按米选面，不依赖导出器的顶点顺序。
function slidingDoors(model) {
  let body
  model.traverse((n) => {
    if (n.isMesh) body = n
  })
  const g = body.geometry,
    idx = g.index,
    parts = [[], [], []]
  const positions = Array.from({ length: g.attributes.position.count }, (_, i) =>
    new T.Vector3().fromBufferAttribute(g.attributes.position, i).multiply(body.scale).add(body.position),
  )
  for (let i = 0; i < idx.count; i += 3) {
    const ids = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]
    const pts = ids.map((n) => positions[n])
    // 资产的门洞背后是摄影用的黑色遮挡盒，移除盒体才有通往谷仓内部的视线。
    if (
      pts.every((p) => Math.abs(p.x) < 2.21 && Math.abs(p.x) > 2.18 && p.z > 2.49 && p.z < 5.01) &&
      pts.some((p) => p.z < 2.51)
    )
      continue
    const door = pts.every((p) => p.z > 4.7 && p.z < 6.1 && Math.abs(p.x) < 2.1 && p.y > 0.99 && p.y < 4.35)
    parts[door ? (pts[0].x > 0 ? 2 : 1) : 0].push(...ids)
  }
  const leaves = parts.slice(1).map((indices) => {
    const m = body.clone()
    m.geometry = g.clone()
    m.geometry.setIndex(indices)
    body.parent.add(m)
    return { mesh: m, x: m.position.x }
  })
  g.setIndex(parts[0])
  return leaves
}
function sky(view, env) {
  const scene = view.scene
  scene.environment = env
  scene.userData.meadow = true
  scene.environmentIntensity = 0.3
  scene.fog = new T.FogExp2(0xb4b7b2, 0.00147)
  const dome = new T.Mesh(
    new T.SphereGeometry(1500, 64, 32),
    new T.ShaderMaterial({
      depthWrite: false,
      side: T.BackSide,
      uniforms: { sky: { value: env }, clock: view.clock },
      vertexShader:
        'varying vec3 ray;void main(){ray=position;vec4 h=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=h.xyww;}',
      fragmentShader: `uniform sampler2D sky;uniform float clock;varying vec3 ray;
  void main(){
   vec3 d=normalize(ray);
   vec2 uv=vec2(fract(.5+atan(d.z,d.x)*.15915494+clock*.00033),.5+asin(max(0.,d.y))*.31831);
   vec3 c=texture2D(sky,uv).rgb;
   c=pow(c/(c+.65),vec3(.46));
   gl_FragColor=vec4(mix(vec3(.706,.718,.7),c,smoothstep(-.02,.14,d.y)),1.);
  }`,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = -100
  view.root.add(dome)
}
export class HarvestView {
  constructor(w) {
    Object.assign(w, { notes: [], tracked: [], effects: [], glows: [] })
    this.scene = w.scene
    this.root = new T.Group()
    this.scene.add(this.root)
    this.w = w
    this.textures = new Set()
    this.assets = {}
    this.maps = {}
    this.floors = []
    this.clock = { value: 0 }
    this.wind = { value: new T.Vector3() }
    this.ready = this.build()
  }
  warm() {
    return this.ready
  }
  update() {}
  async build() {
    const gl = new GLTFLoader(),
      loader = new T.TextureLoader()
    const load = async (name, url) => {
      const model = (await gl.loadAsync(url + name + '.glb')).scene
      model.traverse((n) => {
        if (!n.isMesh) return
        for (const tex of Object.values(n.material))
          if (tex?.isTexture) {
            tex.anisotropy = 8
            this.textures.add(tex)
          }
        n.castShadow = n.receiveShadow = true
      })
      this.assets[name] = model
    }
    const surface = async (name) => {
      const tex = await loader.loadAsync('/field/' + name + '.jpg')
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      tex.anisotropy = 12
      if (!name.includes('-')) tex.colorSpace = T.SRGBColorSpace
      this.maps[name] = tex
      this.textures.add(tex)
    }
    const wood = async (suffix) => {
      const t = await loader.loadAsync('/tex/old_wooden_floor_02' + suffix + '.jpg')
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.repeat.set(6, 3.3)
      t.anisotropy = 12
      if (!suffix) t.colorSpace = T.SRGBColorSpace
      this.maps['wood' + suffix] = t
      this.textures.add(t)
    }
    const [env] = await Promise.all([
      new HDRLoader().loadAsync('/field/cloud.hdr'),
      ...['', '-n', '-arm'].map(wood),
      ...farm.map((n) => load(n, '/field/')),
      ...props.map((n) => load(n, '/models/')),
      ...['grass_path_2', 'brown_mud_02'].flatMap((n) => ['', '-n', '-arm'].map((s) => surface(n + s))),
    ])
    this.textures.add(env)
    if (this.closed) {
      this.dispose()
      return
    }
    env.mapping = T.EquirectangularReflectionMapping
    sky(this, env)
    this.plant = plant(this)
    this.buildings()
    matchOutput(this.root)
    // 门板下沿、设备底脚共用实拍泥土的湿痕，沿世界坐标取样，拼接件不会各自重头开始。
    const treated = new Set()
    for (const id of [
      'tool-shed',
      'hay-barn',
      'farm-tractor',
      'grain-trailer',
      'grain-silos',
      'roundpole-fence',
      'steel-drum',
    ]) {
      this.assets[id].traverse((o) => {
        const mat = o.material
        if (!mat?.isMeshStandardMaterial || treated.has(mat)) return
        treated.add(mat)
        const encode = mat.onBeforeCompile
        mat.customProgramCacheKey = () => 'farm-rain'
        mat.onBeforeCompile = (program) => {
          encode(program)
          program.uniforms.trace = { value: this.maps['brown_mud_02-arm'] }
          program.vertexShader =
            'varying vec3 farmPoint;\n' +
            program.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\nfarmPoint=(modelMatrix*vec4(position,1.)).xyz;',
            )
          program.fragmentShader =
            'varying vec3 farmPoint;uniform sampler2D trace;\n' +
            program.fragmentShader
              .replace(
                '#include <map_fragment>',
                `
      #include <map_fragment>
      vec2 uvRain=vec2(farmPoint.x+farmPoint.z,farmPoint.y)*vec2(.41,.23);
      float dirt=texture2D(trace,uvRain).g;
      float waterline=1.-smoothstep(.06,.41+dirt*.47,farmPoint.y);
      diffuseColor.rgb*=mix(vec3(.77+dirt*.26),vec3(.32,.29,.22),waterline*.85);
     `,
              )
              .replace(
                '#include <roughnessmap_fragment>',
                '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor-.17*waterline+.17*(dirt-.5),.21,.96);',
              )
        }
      })
    }
    const { key, fill, rim, motes } = this.w
    motes.visible = false
    fill.color.set(0xcad5df)
    fill.groundColor.set(0x8b795d)
    fill.intensity = 0.72
    rim.color.set(0xdce7ed)
    rim.intensity = 0.31
    key.color.set(0xffeed2)
    key.castShadow = true
    this.scene.add(key.target)
    const shadow = key.shadow
    shadow.mapSize.set(3072, 3072)
    Object.assign(shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 155 })
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias = 0.018
    shadow.bias = -0.00013
    shadow.radius = 3.2
    this.shadow = shadow
    this.plant(this.w.map.spawn)
  }
  buildings() {
    const shade = (x, z, width, depth, angle, strength = 0.55) => {
      const indoors = Math.abs(x - 1094) < 8.91 && Math.abs(z - 321) < 4.91
      contactShade(this.root, x, indoors ? 0.032 : 0.009, z, width, depth, strength, angle, true)
    }
    const contact = {
      'square-straw-bale': [1.98, 1.26],
      'tied-burlap-sack': [0.63, 0.59],
      'steel-drum': [0.87, 0.87],
      'farm-tractor': [3.25, 5.4],
      'grain-trailer': [3.76, 8.46],
      wheelbarrow: [0.93, 1.82],
      'laden-wooden-handcart': [1.6, 2.9],
      'frontier-stone-well': [2.77, 2.51],
      'tool-shed': [4.66, 4.38],
      'frontier-water-trough': [2.74, 1.16],
      'grain-silos': [23, 12],
      'frontier-windpump': [3.4, 3.4],
      cardboard_box_01: [0.79, 0.74],
      portable_generator: [1.06, 0.78],
      painted_wooden_bench: [2.39, 0.79],
      metal_office_desk: [2.2, 1.22],
    }
    const place = (id, x, z, y = 0, angle = 0, size = 1) => {
      if (y < 0.05 && contact[id]) {
        const [a, b] = contact[id]
        shade(x, z, a * size, b * size, angle)
      }
      const o = this.assets[id].clone()
      if (props.includes(id)) {
        if (['old_tyre', 'rusted_wheel_rim_01'].includes(id)) o.rotation.x = pi / 2
        const bounds = new T.Box3().setFromObject(o)
        const c = bounds.getCenter(new T.Vector3())
        o.position.set(-c.x, -bounds.min.y, -c.z)
        const base = new T.Group()
        base.add(o)
        base.position.set(x, y, z)
        base.rotation.y = angle
        base.scale.setScalar(size)
        this.root.add(base)
        return base
      }
      o.position.set(x, y, z)
      o.rotation.y = angle
      o.scale.setScalar(size)
      this.root.add(o)
      return o
    }
    for (const [name, x, z, yaw] of fixtures) place(name, x, z, 0, yaw)
    for (const [x, z] of [
      [615.6, 1188.9],
      [615, 1188.72],
      [618.96, 1191.95],
      [1088, 322.4],
      [1089, 322.63],
      [1098.1, 317.3],
      [1098.6, 317.2],
      [1099, 317.6],
      [1070, 1033],
      [1070.35, 1033.53],
      [1069.7, 1033.62],
      [253.7, 711.95],
      [137, 215.6],
    ])
      place('tied-burlap-sack', x, z, 0, seed(z) * 6)
    for (const o of this.w.map.supplyList) {
      const base = place('cardboard_box_01', o.x, o.z, 0, 0.35 + o.id * 0.47 + pi / 2)
      base.scale.setY(0.481 / new T.Box3().setFromObject(base).max.y)
      const lid = place('medical_box', o.x, o.z, 0.452, 0.35 + o.id * 0.47)
      lid.scale.setY(0.098 / (new T.Box3().setFromObject(lid).max.y - 0.452))
    }
    const bale = (x, z, y = 0, a = 0) => place('square-straw-bale', x, z, y, a)
    place('farm-tractor', 626, 1183, 0, pi)
    place('grain-trailer', 626, 1190, 0, pi)
    for (let i = 0; i < 8; i++)
      bale(
        613.7 + (i % 3) * 1.29,
        1187 + (Math.floor(i / 3) % 2) * 0.8,
        Math.floor(i / 6) * 0.54,
        0.07 * seed(i),
      )
    bale(620, 1192)
    this.box = place('metal_toolbox', 620, 1192, 0.54, -0.15, 1.18)
    this.shed = place('tool-shed', 154, 976.9, -0.237)
    this.left = this.shed.getObjectByName('door_L')
    this.right = this.shed.getObjectByName('door_R')
    this.shed.traverse((n) => {
      if (n.isMesh) n.material.side = T.DoubleSide
    })
    place('cardboard_box_01', 153.93, 976, 0, 0.13, 1.26)
    this.belt = place('old_tyre', 154, 976, 0.448, 0.11, 0.62)
    place('old_tyre', 155, 976.5)
    place('old_tyre', 155, 976.4, 0.24)
    const windmill = place('frontier-windpump', 132, 202.9)
    this.rotor = windmill.getObjectByName('windpump_rotor')
    this.head = windmill.getObjectByName('windpump_head')
    place('portable_generator', 132, 205, 0, -0.13, 1.26)
    this.marks = [610, 613].map((x) => {
      const trough = place('frontier-water-trough', x, 368.5, 0, 0, 1.3)
      const water = trough.getObjectByName('water_trough_water')
      water.material.color.set(0x5e8381)
      water.material.metalness = 0.42
      water.material.roughness = 0.2
      return { water, float: place('rusted_wheel_rim_01', x, 368.5, 0.5, 0, 0.64) }
    })
    for (const x of [1087.45, 1091, 1097, 1100.55])
      for (const z of [317, 324.65]) {
        const beam = new T.Mesh(
          new T.BoxGeometry(0.22, 4.1, 0.22),
          new T.MeshStandardMaterial({ map: this.maps.wood, color: 0x94816b, roughness: 0.91 }),
        )
        beam.position.set(x, 2.02, z)
        beam.castShadow = beam.receiveShadow = true
        this.root.add(beam)
      }
    const warm = new T.PointLight(0xffbd75, 41, 10, 1.95)
    warm.position.set(1094, 3.6, 321.6)
    const cold = new T.PointLight(0xc9dfed, 2.4, 3.4, 1.8)
    cold.position.set(154, 1.99, 977.64)
    this.root.add(warm, cold)
    place('industrial_caged_sconce', 1094, 321.6, 3.75)
    place('industrial_caged_sconce', 154, 977.64, 2.05)
    for (const x of [1088.6, 1099.4]) shade(x, 325.95, 9.14, 1.46, 0, 0.67)
    for (const x of [1085.15, 1102.85]) shade(x, 321, 1.8, 12.67, 0, 0.6)
    shade(1094, 316.18, 22, 1.53, 0, 0.57)
    this.barn = place('hay-barn', 1094, 321, -1.18)
    this.barn.traverse((n) => {
      if (n.isMesh) n.material.side = T.DoubleSide
    })
    this.doors = slidingDoors(this.barn)
    const floor = new T.Mesh(
      new T.PlaneGeometry(17.95, 9.95).rotateX(-pi / 2),
      new T.MeshStandardMaterial({
        map: this.maps.wood,
        normalMap: this.maps['wood-n'],
        roughnessMap: this.maps['wood-arm'],
        roughness: 0.81,
        color: 0xa5907f,
      }),
    )
    floor.position.set(1094, 0.024, 321)
    floor.receiveShadow = true
    this.root.add(floor)
    this.flood = new T.Mesh(
      new T.PlaneGeometry(17.95, 9.95).rotateX(-pi / 2),
      new T.MeshStandardMaterial({
        color: 0x384036,
        roughness: 0.15,
        metalness: 0.42,
        normalMap: this.maps['brown_mud_02-n'],
        normalScale: new T.Vector2(0.06, 0.06),
      }),
    )
    this.flood.position.set(1094, 0.4, 321)
    this.root.add(this.flood)
    for (let i = 0; i < 31; i++) {
      const j = i % 12
      bale(1087 + (j % 3) * 1.27, 318 + Math.floor(j / 3) * 0.8, Math.floor(i / 12) * 0.542, seed(i) * 0.09)
    }
    for (let i = 0; i < 7; i++) bale(1100 + (i % 2) * 1.26, 319 + (i % 3) * 0.8, Math.floor(i / 6) * 0.54)
    bale(1094, 320)
    this.film = place('vintage_suitcase', 1094, 320, 0.54, 0.17, 0.89)
    place('grain-silos', 1068, 1027)
    place('portable_generator', 1068, 1034, 0, 0, 1.6)
    this.reel = place('rusted_wheel_rim_01', 1068, 1034, 0.92, 0, 1.2)
    place('grain-trailer', 255, 711, 0, pi / 2)
    for (const x of [252, 255, 258]) {
      bale(x, 714)
      place('cassette_player', x, 714, 0.55, seed(x) * 0.27, 1.95)
    }
    const desk = place('metal_office_desk', 836, 76, 0, pi)
    place('vintage_video_camera', 836, 76, new T.Box3().setFromObject(desk).max.y, pi, 2.2)
    place('portable_generator', 839, 76)
    for (let i = 0; i < 5; i++)
      place('painted_wooden_bench', 836 + (i % 2 ? 2.65 : -2.65), 67 + i * 1.4, 0, pi + 0.18 * seed(i))
    const cloth = new T.MeshStandardMaterial({
      map: this.w.tex.denim_fabric_05,
      roughness: 0.91,
      side: T.DoubleSide,
      color: 0xe9e0ca,
    })
    const screen = new T.Mesh(new T.PlaneGeometry(6.4, 3.8), cloth)
    screen.position.set(836, 1.91, 60)
    screen.castShadow = screen.receiveShadow = true
    this.root.add(screen)
    const pole = new T.MeshStandardMaterial({
      map: this.w.tex.rusty_metal_04,
      roughness: 0.62,
      metalness: 0.49,
    })
    for (const x of [832.84, 839.16]) {
      const upright = new T.Mesh(new T.CylinderGeometry(0.047, 0.066, 4.3, 16), pole)
      upright.castShadow = true
      upright.position.set(x, 2.15, 60)
      this.root.add(upright)
    }
    this.returned = place('vintage_suitcase', 620, 1192)
  }
  frame(p, s, t = 0, dt = 1 / 30) {
    const w = this.w,
      f = s.farm || {},
      n = s.done.length
    this.plant(p)
    this.clock.value = t
    const a = windDirection(s.nonce) * pi * 0.5
    this.wind.value.set(Math.sin(a), -Math.cos(a), windSpeed(t))
    this.reflect = poolDistance(p.x, p.z) < 42
    const shade = w.renderer.shadowMap
    if (!this.previous) {
      const { enabled, type, autoUpdate, needsUpdate } = shade
      this.previous = { enabled, type, autoUpdate, needsUpdate }
    }
    Object.assign(shade, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
    w.key.position.set(p.x - 41, 54, p.z - 34)
    w.key.target.position.set(p.x, 0, p.z)
    w.key.intensity = 1.76 + 0.29 * Math.sin(0.045 * t)
    this.scene.fog.density = 0.0015 + 0.00023 * Math.sin(0.036 * t)
    this.box.visible = n === 0
    this.belt.visible = n < 2
    this.film.visible = n < 5
    this.returned.visible = n > 0 && n < 8 && !f.carrier
    if (this.returned.visible) {
      const o = positionAt(s, n)
      this.returned.position.set(o.x, 0.012, o.z + 0.52)
    }
    this.left.rotation.y = T.MathUtils.damp(this.left.rotation.y, f.shed ? 1.59 : 0, 12, dt)
    this.right.rotation.y = -this.left.rotation.y
    for (const [i, d] of this.doors.entries()) {
      d.mesh.position.x = T.MathUtils.damp(d.mesh.position.x, d.x + (f.barn ? (i ? 2.13 : -2.13) : 0), 5, dt)
    }
    this.head.rotation.y = (-(f.vane || 0) * pi) / 2
    if (n >= 3) this.rotor.rotation.z -= dt * (0.48 + windSpeed(t) * 2.62)
    for (const [i, m] of this.marks.entries()) {
      const h = i === drainingSide(s.nonce) ? 0.19 : 0.449
      m.water.position.y = h
      m.float.position.y = (h + 0.165) * 1.3 + 0.013 * Math.sin(t * 2.8 + i)
    }
    this.flood.position.y = f.barn ? 0 : f.release ? 0.04 + 0.042 * (f.release - t) : 0.42
    this.reel.visible = !!f.dry
    if (f.dry) this.reel.rotation.y += dt * 4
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
