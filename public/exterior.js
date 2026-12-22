import { releaseTextures } from './bitmaps.js'
import { HouseLight } from './house-light.js'
import * as T from './vendor/three.module.min.js'
import { HDRLoader } from './vendor/HDRLoader.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'
import { prepare, supplyStands } from './objects.js'
import { center, CELL, len } from './levels.js'
import { matchOutput } from './optics.js'
import { lampSignal } from './suburb.js'
import { weather, distantLights } from './estate-finish.js'
import { nightSky } from './moon.js'
import { homes, lanterns } from './villas.js'

import {
  estatePlan,
  asphalt,
  plaster,
  pavement,
  tile,
  grass,
  brick,
  wood,
  metal,
  parquet,
} from './estate-plan.js'
const props = [
  'chinese_console_table',
  'hanging_picture_frame_01',
  'standing_picture_frame_02',
  'desk_lamp_arm_01',
  'modular_metal_gutter',
  'trashbag',
  'fire_hydrant',
  'painted_wooden_bench',
  'garden_hose_wall_mounted_01',
  'planter_pot_clay',
  'wooden_picnic_table',
  'chinese_tea_table',
  'chinese_cabinet',
  'plastic_thermos',
  'dry_branches_medium_01',
  'vintage_cabinet_01',
  'old_bed_frame',
  'vintage_video_camera',
  'cassette_player',
  'lod/tree_small_02',
  'tree_small_02',
  'shrub_02',
  'grass_medium_01',
  'street_lamp_01',
  'street_lamp_02',
  'metal_trash_can',
  'television_02',
  'vintage_grandfather_clock_01',
  'wooden_bookshelf_worn',
  'chinese_sofa',
  'power_box_01',
  'vintage_radio_transceiver',
  'chinese_armchair',
  'cardboard_box_01',
  'medical_box',
  'utility_box_01',
]
const paint = new T.TextureLoader()
export async function surface(name) {
  const [map, normalMap, arm, height] = await Promise.all(
    ['', '-n', '-arm', '-height'].map(async (suffix) => {
      const m = await paint.loadAsync('/tex/hd/' + name + suffix + '.jpg')
      m.wrapS = m.wrapT = T.RepeatWrapping
      m.anisotropy = 12
      return m
    }),
  )
  map.colorSpace = T.SRGBColorSpace
  const m = new T.MeshStandardMaterial({
    map,
    normalMap,
    roughnessMap: arm,
    aoMap: arm,
    bumpMap: height,
    normalScale: new T.Vector2(0.78, 0.78),
    aoMapIntensity: 0.77,
    side: T.FrontSide,
  })
  if (name === parquet) m.roughness = 1.18
  if (name === metal) {
    m.metalnessMap = arm
    m.metalness = 0.68
  }
  return [name, m]
}
// 用真实高度和两种尺度的粗糙度采样分离碎石、薄水膜与积水。反射缓冲存的是显示色。
function wetRoad(m, u) {
  m.customProgramCacheKey = () => 'street-rain-1'
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      wet: u.wet,
      mirrorVP: u.mirrorVP,
      mirrorTex: u.mirrorTex,
      relief: { value: m.bumpMap },
    })
    shader.vertexShader =
      'varying vec3 roadPos;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nroadPos=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
    shader.fragmentShader =
      'varying vec3 roadPos; uniform sampler2D relief,mirrorTex; uniform mat4 mirrorVP; uniform float wet;\n' +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      vec2 st=vMapUv;
      float micro=texture2D(relief,st).r;
      float dips=texture2D(relief,st*.244+.37).r;
      float grain=texture2D(roughnessMap,st*.417).g;
      float edge=abs(fract(st.y*1.1)-.5)*1.3;
      float puddle=1.-smoothstep(.42,.574, .47*micro+.34*dips+.19*grain-.12*edge);
      roughnessFactor=mix(roughnessFactor*.76,.084,puddle);
      diffuseColor.rgb*=mix(.75,.28,puddle);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      normal=normalize(mix(normal,nonPerturbedNormal,puddle*.94));
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      if(wet>0.){
        vec4 h=mirrorVP*vec4(roadPos,1.);
        vec3 wn=inverseTransformDirection(normal,viewMatrix);
        vec2 p=h.xy/h.w*.5+.5+wn.xz*.061;
        vec2 edgeFade=smoothstep(vec2(.0),vec2(.035),min(p,1.-p));
        vec3 reflection=pow(textureLod(mirrorTex,p,roughnessFactor*7.).rgb,vec3(2.2));
        float grazing=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),4.);
        float f=mix(.061,.91,grazing)*(.17+.83*puddle);
        outgoingLight=mix(outgoingLight,reflection,f*edgeFade.x*edgeFade.y);
      }
      #include <opaque_fragment>
    `,
        )
        .replace('#include <colorspace_fragment>', 'gl_FragColor=sRGBTransferOETF(gl_FragColor);')
  }
}
// 聚光灯的阴影视锥是方锥，远角能超出实际光程数倍。只略过整个包围盒都在光程外的批次。
// 在回调内恢复实例数，月光、积水倒影和主画面仍绘制完整批次。
const shadowBounds = new T.Box3()
function beforeShadow(renderer, mesh, camera, lightCamera) {
  const range = lightCamera.userData.reach
  if (!range) return
  shadowBounds.copy(mesh.boundingBox).applyMatrix4(mesh.matrixWorld)
  if (shadowBounds.distanceToPoint(lightCamera.position) > range + 0.1) mesh.count = 0
}
function afterShadow(renderer, mesh) {
  mesh.count = mesh.instanceMatrix.count
}
function batch(scene, mat, placements, lights) {
  const matrix = new T.Object3D()
  for (const { geometry, material } of mat.batches) {
    if (material.transparent && !material.name.includes('glass')) {
      material.transparent = false
      material.alphaTest = 0.43
      material.side = T.DoubleSide
      material.depthWrite = true
    }
    if (material.name.includes('frame') && material.name.endsWith('glass')) {
      material.transparent = true
      material.opacity = 0.16
      material.depthWrite = false
    }
    if (material.name.includes('bulb') || material.name.endsWith('_light')) material.emissiveIntensity = 0
    const mesh = new T.InstancedMesh(geometry, material, placements.length)
    placements.forEach(([x, y, z, angle, scale, height], i) => {
      matrix.position.set(x, y + (height ?? mat.size.y * scale) * 0.5, z)
      matrix.rotation.y = angle
      matrix.scale.set(scale, height ? height / mat.size.y : scale, scale)
      matrix.updateMatrix()
      mesh.setMatrixAt(i, matrix.matrix)
    })
    if (material.name === 'street_lamp_01_bulb') {
      material.emissive.set(0xffffff)
      material.emissiveIntensity = 1
      // 每只灯泡独立响应同一信号，包括镜面中的远灯和断电。
      const bulb = material
      bulb.customProgramCacheKey = () => 'street-bulb'
      bulb.userData.encoded = true
      bulb.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;')
          .replace('#include <colorspace_fragment>', 'gl_FragColor=sRGBTransferOETF(gl_FragColor);')
      }
      placements.forEach(([x, , z], index) => {
        const lamp = lights.find((q) => q.x === x && q.z === z)
        Object.assign(lamp, { mesh, index })
        mesh.setColorAt(index, bulb.color)
      })
    }
    mesh.receiveShadow = true
    mesh.castShadow = !material.transparent
    if (mesh.castShadow) {
      mesh.computeBoundingBox()
      mesh.onBeforeShadow = beforeShadow
      mesh.onAfterShadow = afterShadow
    }
    scene.add(mesh)
  }
}
export class Exterior {
  constructor(w) {
    this.w = w
    this.root = new T.Group()
    this.floors = []
    this.lights = []
    this.bulbColor = new T.Color()
    this.textures = new Set()
    this.disposed = false
    w.scene.add(this.root)
    Object.assign(w, { notes: [], tracked: [], effects: [], glows: [] })
    this.ready = this.build()
  }
  warm() {
    return this.ready
  }
  update() {}
  async build() {
    const w = this.w,
      { map, scene } = w
    const loader = new GLTFLoader()
    const [sky, clouds, materials, models] = await Promise.all([
      new HDRLoader().loadAsync('/tex/hd/moon.hdr'),
      new HDRLoader().loadAsync('/tex/hd/clouds.hdr'),
      Promise.all([asphalt, plaster, pavement, tile, grass, brick, wood, metal, parquet].map(surface)),
      Promise.all(
        props.map(async (n) => {
          const { scene } = await loader.loadAsync('/models/' + n + '.glb')
          if (n === 'metal_trash_can') scene.remove(...scene.children.slice(0, 4))
          if (n === 'fire_hydrant') scene.remove(...scene.children.slice(0, 5))
          const child =
            n === 'modular_metal_gutter'
              ? scene.getObjectByName(n)
              : n === 'dry_branches_medium_01'
                ? scene.children[0]
                : n === 'grass_medium_01'
                  ? scene.children[1]
                  : n === 'shrub_02'
                    ? scene.children[0]
                    : scene
          return [n, prepare(n, child)]
        }),
      ),
    ])
    this.textures.add(sky)
    this.textures.add(clouds)
    const assets = Object.fromEntries(models),
      mats = Object.fromEntries(materials)
    for (const m of [...Object.values(mats), ...models.flatMap(([, a]) => a.batches.map((b) => b.material))])
      for (const v of Object.values(m)) if (v?.isTexture) this.textures.add(v)
    if (this.disposed) {
      this.dispose()
      return
    }
    sky.mapping = T.EquirectangularReflectionMapping
    scene.environment = sky
    mats[parquet].envMap = sky
    mats[parquet].envMapIntensity = 0.004
    scene.environmentIntensity = 0.049
    this.root.add(nightSky(sky, clouds, w.u.clock))
    scene.backgroundIntensity = 0.072
    scene.userData.valley = true
    const haze = w.optics.u,
      mask = new Uint8Array(map.w * map.h).fill(255)
    for (const { i, j } of homes)
      for (let z = j - 2; z <= j + 2; z++) for (let x = i - 2; x <= i + 2; x++) mask[z * map.w + x] = 0
    const t = new T.DataTexture(mask, map.w, map.h, T.RedFormat)
    t.needsUpdate = true
    this.textures.add(t)
    haze.hazeMap.value = t
    haze.hazeNoise.value = mats[plaster].bumpMap
    haze.townSize.value.set(map.w * CELL, map.h * CELL)
    scene.backgroundRotation.y = scene.environmentRotation.y = 1.57
    scene.fog.color.setRGB(0.137, 0.182, 0.225)
    const shadows = w.renderer.shadowMap
    const { enabled, type, autoUpdate, needsUpdate } = shadows
    this.previousShadows = { enabled, type, autoUpdate, needsUpdate }
    Object.assign(shadows, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: false })
    w.env.localLights = () => []
    w.key.castShadow = true
    scene.add(w.key.target)
    const moon = w.key.shadow
    moon.mapSize.set(3072, 3072)
    Object.assign(moon.camera, { top: 30, bottom: -30, left: -30, right: 30, near: 1, far: 130 })
    moon.camera.updateProjectionMatrix()
    moon.normalBias = 0.032
    moon.bias = -0.00017
    w.torch.castShadow = true
    w.torch.shadow.mapSize.set(1536, 1536)
    w.torch.shadow.normalBias = 0.018
    w.torch.shadow.bias = -0.00036
    w.torch.shadow.camera.near = 0.16
    const groups = new Map(),
      slots = new Map()
    const place = (name, x, y, z, yaw = 0, scale = 1, height) => {
      const key = name + '_' + Math.floor(z / 45) + '_' + Math.floor(x / 45)
      if (!slots.has(key)) slots.set(key, { name, placements: [] })
      slots.get(key).placements.push([x, y, z, yaw, scale, height])
    }
    supplyStands(map, (p) => place(p.name, p.x, p.y, p.z, p.angle, p.scale, p.height))
    mats.glass = new T.MeshStandardMaterial({
      color: 0x283541,
      metalness: 0.36,
      roughness: 0.47,
      roughnessMap: mats[metal].roughnessMap,
      normalMap: mats[plaster].normalMap,
      normalScale: new T.Vector2(0.044, 0.044),
      envMapIntensity: 3.4,
    })
    mats.frost = new T.MeshStandardMaterial({
      color: 0x445568,
      roughness: 0.33,
      normalMap: mats[plaster].normalMap,
      normalScale: new T.Vector2(0.15, 0.15),
      emissiveMap: mats[plaster].map,
      emissive: 0x6488ac,
      emissiveIntensity: 0.46,
    })
    const box = (name, x, y, z, a, b, c, span = 2, angle = 0, axis = 'y') => {
      const g = new T.BoxGeometry(a, b, c)
      const uv = g.attributes.uv
      for (let k = 0; k < uv.count; k++) {
        const face = k >> 3
        uv.setXY(
          k,
          (uv.getX(k) * (face === 0 ? c : a) + x * 0.17 + z * 0.08) / span,
          (uv.getY(k) * (face === 1 ? c : b) + y * 0.14) / span,
        )
      }
      if (angle)
        g.applyMatrix4(
          new T.Matrix4().makeRotationAxis(
            new T.Vector3(+(axis === 'x'), +(axis === 'y'), +(axis === 'z')),
            angle,
          ),
        )
      g.translate(x, y, z)
      if (!groups.has(name)) groups.set(name, [])
      groups.get(name).push(g)
    }
    estatePlan(map, center, CELL, box, place)
    for (const [i, j] of lanterns) {
      const x = center(i),
        z = center(j)
      place('street_lamp_01', x, 0.058, z, 0, 1.24)
      const glow = new T.Sprite(
        new T.SpriteMaterial({
          map: w.glow,
          blending: T.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          fog: true,
        }),
      )
      glow.position.set(x, 4.15, z)
      glow.scale.setScalar(4)
      this.root.add(glow)
      this.lights.push({ x, z, glow })
    }
    const pixels = new Float32Array(map.w * map.h * 4)
    this.field = new T.DataTexture(pixels, map.w, map.h, T.RGBAFormat, T.FloatType)
    this.textures.add(this.field)
    for (const [k, [i, j]] of lanterns.entries()) {
      const lamp = this.lights[k]
      lamp.cells = []
      for (let a = -3; a <= 3; a++)
        for (let b = -3; b <= 3; b++) {
          const offset = 4 * ((j + b) * map.w + i + a)
          if (Math.hypot(a, b) > 3.2) continue
          if (pixels[offset + 3] && pixels[offset + 3] <= 1 + a * a + b * b) continue
          pixels.set([lamp.x, lamp.z, 0, 1 + a * a + b * b], offset)
          lamp.cells.push(offset)
        }
    }
    for (const lamp of this.lights) {
      lamp.cells = lamp.cells.filter(
        (k) => pixels[k] === Math.fround(lamp.x) && pixels[k + 1] === Math.fround(lamp.z),
      )
    }
    this.pool = Array.from({ length: 5 }, () => {
      const light = new T.SpotLight(0xffc286, 0, 17, 1.31, 0.56, 1.82)
      light.castShadow = true
      light.shadow.mapSize.set(1024, 1024)
      light.shadow.normalBias = 0.027
      light.shadow.bias = -0.00018
      light.shadow.camera.near = 0.24
      this.root.add(light.target)
      this.root.add(light)
      return light
    })
    for (const [name, gs] of groups) {
      const mesh = new T.Mesh(mergeGeometries(gs), mats[name])
      for (const g of gs) g.dispose()
      mesh.receiveShadow = true
      mesh.castShadow = name !== asphalt && name !== grass
      this.root.add(mesh)
      if (name === asphalt || name === grass) this.floors.push(mesh)
    }
    this.houses = new HouseLight(this.root, w)
    this.localShadows = [...this.pool, this.houses.window, w.torch]
    for (const light of this.localShadows) light.shadow.camera.userData.reach = light.distance
    for (const { name, placements } of slots.values()) {
      if (name !== 'tree_small_02') {
        batch(this.root, assets[name], placements, this.lights)
        continue
      }
      const lod = new T.LOD()
      const [x, , z] = placements[0]
      lod.position.set(x, 0, z)
      for (const long of [false, true]) {
        const group = new T.Group()
        group.position.set(-x, 0, -z)
        batch(group, assets[long ? 'lod/' + name : name], placements)
        lod.addLevel(group, long ? 74 : 0, 0.09)
      }
      this.root.add(lod)
    }
    matchOutput(this.root)
    wetRoad(mats[asphalt], w.u)
    for (const [name, depth] of [
      [plaster, 0.006],
      [brick, 0.013],
      [pavement, 0.009],
      [tile, 0.017],
      [wood, 0.006],
      [parquet, 0.004],
      [metal, 0.004],
      [grass, 0.008],
    ]) {
      weather(mats[name], mats[metal].roughnessMap, depth, ![grass, wood, metal, parquet].includes(name))
    }
    distantLights(mats[pavement], this.field, 'estatePos', CELL)
    distantLights(mats[asphalt], this.field, 'roadPos', CELL)
    this.frame(map.spawn, {}, 0)
    shadows.needsUpdate = false
  }
  frame(p, s, t) {
    const { fill, rim, key, scene } = this.w
    this.houses.frame(p, s, t)
    key.position.set(p.x + 18.33, 12.77, p.z - 48.66)
    key.target.position.set(p.x, 0, p.z)
    key.intensity = 0.79
    key.color.setHex(0x97bdff)
    fill.color.setHex(0x96bbe4)
    fill.groundColor.setHex(0x6b6569)
    fill.intensity = 0.32
    rim.intensity = 0.065
    scene.fog.density = 0.00186 + 0.00028 * Math.sin(t * 0.093)
    for (const [i, l] of this.lights.entries()) {
      const { strength, amber } = lampSignal(i, s, t)
      l.strength = strength
      l.amber = amber
      l.glow.material.color.setHex(amber ? 0xffb25c : 0xaad7ff)
      l.glow.material.opacity = strength * 0.96
      l.mesh.setColorAt(l.index, this.bulbColor.copy(l.glow.material.color).multiplyScalar(strength * 3.8))
      l.mesh.instanceColor.needsUpdate = true
    }
    const visible = this.lights.slice().sort((a, b) => len(p, a) - len(p, b))
    const cutoff = len(p, visible[this.pool.length])
    const pixels = this.field.image.data
    for (const q of this.lights) {
      const gain = T.MathUtils.smoothstep(cutoff - len(p, q), 0, 5)
      q.gain = gain
      const intensity = q.strength * (1 - gain) * (q.amber ? 1 : -1)
      for (const k of q.cells) pixels[k + 2] = intensity
    }
    this.field.needsUpdate = true
    for (const [i, l] of this.pool.entries()) {
      const q = visible[i]
      l.position.set(q.x + 0.24, 3.88, q.z + 0.07)
      l.target.position.set(q.x, 0, q.z)
      l.color.copy(q.glow.material.color)
      l.intensity = q.strength * q.gain * 132
      this.w.optics.u.hazeLights.value[i].set(q.x, 4.12, q.z, q.strength * q.gain)
      this.w.optics.u.hazeTints.value[i].copy(l.color)
    }
    // 光源和角色都已就位。倒影与主视图共享这一次更新，手电深度预绘不再生成上帧的阴影。
    for (const light of this.localShadows) {
      light.shadow.autoUpdate = light.intensity > 0 || !light.shadow.map
    }
    this.w.renderer.shadowMap.needsUpdate = true
  }
  dispose() {
    this.disposed = true
    if (this.w.stream === this) {
      if (this.previousShadows) Object.assign(this.w.renderer.shadowMap, this.previousShadows)
      this.w.optics.u.hazeMap.value = this.w.optics.u.hazeNoise.value = null
      this.w.key?.shadow.dispose()
      this.w.torch?.shadow.dispose()
    }
    for (const l of this.pool || []) l.shadow.dispose()
    this.houses?.dispose()
    releaseTextures(this.textures)
  }
}
