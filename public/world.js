import { liveWire, shattering } from './office.js'
import { OfficeGlass } from './office-glass.js'
import { SewerView } from './sewer-view.js'
import { SpringView } from './springs-view.js'
import { GardenView } from './garden-view.js'
import { KarstView } from './karst-view.js'
import { DeepView } from './deep-view.js'
import { IslandView } from './island-view.js'
import { CoastView } from './coast-view.js'
import { CourtView } from './court-view.js'
import { AerieView } from './aerie-view.js'
import { SummitView } from './summit-view.js'
import { DesertView } from './desert-view.js'
import { AirportView } from './airport-view.js'
import { CityView } from './city-view.js'
import { TownView } from './town-view.js'
import { HarvestView } from './harvest-view.js'
import { HighwayView } from './highway-view.js'
import { makeRamp } from './motor-view.js'
import { ShaftView } from './shaft-view.js'
import { separation } from './strata.js'
import { horizon } from './horizon.js'
import { Exterior } from './exterior.js'
import { catwalk } from './catwalk.js'
import { stocks } from './film-stock.js'
import { cycle, shortcut } from './escape.js'
import { importedEnemy, loadCast, releaseCast, technician } from './cast.js'
import { fabricGrid } from './patina.js'
import { slideBody } from './pursuit-space.js'
import { elevation } from './landing.js'
import { NearField } from './near-field.js'
import { firstPerson } from './first-person.js'
import { aftermath } from './aftermath.js'
import { furnish } from './loot.js'
import { statusLight } from './instruments.js'
import { echoFoot, incidentAt, wave, encounters } from './night.js'
import { billPhotos } from './carnival.js'
import { Security } from './security.js'
import { preloadRoll } from './contact.js'
import { receiveRoomLight } from './grounding.js'

import { GLTFLoader } from './vendor/GLTFLoader.js'
import { Furniture } from './objects.js'
import { theatre, deck } from './theatre.js'
import { traffic, stranded } from './sedan.js'
import { CameraRig } from './motion.js'
import { LightingRig, lightingUniforms } from './shadows.js'
import { Stream } from './stream.js'
import * as T from './vendor/three.module.min.js'
import { lighting, surfaces, random } from './surfaces.js'
import { PoolPass } from './waterline.js'
import { waterDepth, poolSurface } from './features.js'
import { len, clear, walkable } from './levels.js'

import { Optics, matchOutput } from './optics.js'

const pi = Math.PI
const lerp = (a, b, f) => a + (b - a) * f
function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d'),
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [s, v] of [
    [0, 1],
    [0.08, 0.72],
    [0.27, 0.29],
    [0.5, 0.102],
    [1, 0],
  ])
    g.addColorStop(s, 'rgba(255,255,255,' + v + ')')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(canvas)
}
function clean(obj) {
  obj.traverse((m) => {
    if (m.isInstancedMesh) m.dispose()
    if (m.isSkinnedMesh) m.skeleton?.dispose()
    if (m.geometry && !m.isSprite) m.geometry.dispose()
    if (m.material) {
      if (m.userData.lantern) for (const t of Object.values(m.material)) if (t?.isTexture) t.dispose()
      if (m.material.map?.isCanvasTexture) m.material.map.dispose()
      m.material.dispose()
    }
  })
  obj.removeFromParent()
}
function model(scene, tex, u, map, variant = 0) {
  const idx = u.level.value
  const { root, head, front, feet = [], update } = importedEnemy(map, variant)
  scene.add(root)
  root.visible = false
  const contacts = []
  if (![2, 7].includes(idx)) {
    const shadow = new T.Mesh(
      new T.PlaneGeometry(2.58, 2.43),
      new T.MeshBasicMaterial({
        map: glowTexture(),
        color: 0x070504,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
      }),
    )
    shadow.rotation.x = -pi / 2
    shadow.position.y = 0.008
    root.add(shadow)
    for (const foot of feet) {
      const patch = new T.Mesh(shadow.geometry, shadow.material.clone())
      patch.rotation.x = -pi / 2
      patch.scale.set(0.26, 0.37, 1)
      root.add(patch)
      contacts.push({ foot, patch })
    }
  }
  matchOutput(root)
  receiveRoomLight(root, u, idx)

  return {
    root,
    head,
    front,
    update(p, cam, t, dt) {
      const cold = !root.visible || Math.hypot(p.x - root.position.x, p.z - root.position.z) > 3
      root.visible = true
      const k = cold ? 1 : 1 - Math.exp(-dt * 19)
      if (cold) {
        root.position.set(p.x, root.position.y, p.z)
        if (map.space) root.position.baseY = p.baseY || 0
      } else slideBody(map, root.position, (p.x - root.position.x) * k, (p.z - root.position.z) * k)
      const yaw = p.intent === 'reach' ? p.bearing : p.yaw
      const diff = yaw - root.rotation.y
      root.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * k
      // 透过门框或立柱露出半边身体时，先侧肩，再转头。只改变骨架，不操纵玩家镜头。
      let side = 0
      const d = len(cam.position, root.position)
      if (!cold && d > 1.5 && d < 14) {
        const acrossX = ((cam.position.z - root.position.z) * 0.325) / d
        const acrossZ = ((root.position.x - cam.position.x) * 0.325) / d
        const ray = (sign) =>
          clear(map, cam.position, { x: root.position.x + sign * acrossX, z: root.position.z + sign * acrossZ })
        side = Number(ray(1)) - Number(ray(-1))
      }
      update(p, t, dt, side, root.position)
      for (const { foot, patch } of contacts) {
        foot.getWorldPosition(patch.position)
        root.worldToLocal(patch.position)
        patch.material.opacity = 0.82 * Math.exp(-Math.max(0, patch.position.y - 0.068) * 8)
        patch.position.y = 0.012
        patch.visible = !p.impact && patch.material.opacity > 0.008
      }
    },
  }
}

export class World {
  constructor(canvas, previous) {
    this.renderer =
      previous?.renderer ??
      new T.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      })
    this.renderer.autoClear = true
    this.camera = new T.PerspectiveCamera(71, 1, 0.045, 1000)
    this.camera.rotation.order = 'YXZ'
    this.mirror = new T.PerspectiveCamera()
    this.actors = new Map()
    this.optics = new Optics()
    this.glow = glowTexture()
    if (previous) {
      this.ultra = previous.ultra
      this.cinema = previous.cinema
      this.camera.aspect = previous.camera.aspect
      this.camera.updateProjectionMatrix()
    } else this.resize()
  }
  resize(scale = 1) {
    const w = innerWidth,
      h = innerHeight
    const ultra = scale > 1,
      changed = ultra !== this.ultra
    this.ultra = ultra
    this.cinema = scale >= 1.5
    if (this.scene && this.rig && this.u?.cinema) this.configureReflections()
    const ratio = ultra
      ? Math.min(devicePixelRatio * scale, 4096 / w, 2304 / h)
      : Math.min(devicePixelRatio, 1.45, 2000 / w) * scale
    this.renderer.setPixelRatio(ratio)
    if (changed && this.scene) {
      this.qualityReady = Promise.all([this.replaceSurfaces(ultra), this.near?.quality(ultra)]).catch((e) =>
        console.error('切换贴图失败', e),
      )
    }
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  // 动态反射与表面贴图分开切换。两个高画质档共用贴图，切换时不必重新解码。
  configureReflections() {
    const idx = this.map.idx,
      cinema = this.cinema,
      ultra = this.ultra
    this.u.cinema.value = +cinema
    this.u.mirrorTex.value = null
    const key = cinema ? 4096 : ultra ? 2048 : 896
    const beam = cinema ? 3072 : ultra ? 1536 : 768
    this.rig.ceiling.image.setSize(key, key)
    this.rig.beam.image.setSize(beam, beam)
    this.rig.weight = 0
    this.pool?.configure(ultra, cinema)
    const mirror =
      this.map.l.coast ||
      this.map.l.sewer ||
      this.map.l.springs ||
      this.map.l.garden ||
      this.map.l.karst ||
      this.map.l.deep ||
      this.map.l.island ||
      this.map.l.desert ||
      this.map.l.airport ||
      this.map.l.town ||
      this.map.l.farmland ||
      this.map.l.highway ||
      this.map.l.outdoor ||
      [2, 3, 4].includes(idx) ||
      (cinema && [1, 5, 6, 8].includes(idx))
    if (!mirror || this.map.shaft || this.map.l.city) {
      this.rt?.dispose()
      this.rt = null
      this.u.wet.value = 0
      return
    }
    const width = cinema ? 2880 : ultra ? 1536 : idx === 4 ? 480 : 768
    if (!this.rt) this.rt = new T.WebGLRenderTarget(width, (width * 9) / 16)
    else this.rt.setSize(width, (width * 9) / 16)
    // 反射的粗糙度控制模糊锥。换档时先释放旧的单层附件再创建 mip 链。
    this.rt.texture.generateMipmaps = cinema
    this.rt.texture.minFilter = cinema ? T.LinearMipmapLinearFilter : T.LinearFilter
  }
  async replaceSurfaces(ultra) {
    const map = this.map,
      tex = this.tex,
      seq = (this.swapSeq = (this.swapSeq || 0) + 1)
    if (this.hdLoaded === ultra) return
    const next = await surfaces(map.idx, ultra, tex, map.episode)
    if (seq !== this.swapSeq || tex !== this.tex || !this.scene || ultra !== this.ultra) {
      for (const [key, t] of Object.entries(next)) if (t !== tex[key]) t.dispose()
      return
    }
    // 材质、已装载分块和后续工作线程共用原 Texture 引用。新图全部解码后一次替换。
    for (const [name, t] of Object.entries(tex)) {
      const fresh = next[name]
      if (fresh === t) continue
      t.dispose()
      t.source = fresh.source
      t.anisotropy = fresh.anisotropy
      t.wrapS = fresh.wrapS
      t.wrapT = fresh.wrapT
      t.needsUpdate = true
    }
    this.hdLoaded = ultra
    this.u.ultra.value = Number(ultra)
  }
  dispose() {
    this.threshold?.dispose()
    this.threshold = null
    this.tear = null
    releaseCast(this.map?.cast)
    this.circuit?.dispose()
    this.circuit = null
    this.rig?.dispose()
    this.rig = null
    this.furniture?.dispose()
    this.furniture = null
    this.officeGlass?.dispose()
    this.officeGlass = null
    this.pool?.dispose()
    this.pool = null
    this.near?.dispose()
    this.near = null
    this.probe?.dispose()
    this.probe = null
    this.stream?.dispose()
    this.stream = null
    if (this.paperStock) for (const t of this.paperStock.values()) t.dispose()
    this.paperStock = null
    this.roll = null
    this.bills = null
    if (this.scene) clean(this.scene)
    this.scene = null
    if (this.tex) for (const t of Object.values(this.tex)) t.dispose()
    this.actors.clear()
    this.optics.reset()
    this.sunGrid?.dispose()
    this.sideGrid?.dispose()
    this.rt?.dispose()
    this.rt = null
  }
  retire() {
    this.dispose()
    this.optics.dispose()
    this.glow.dispose()
  }
  async load(map, from = map.spawn) {
    this.dispose()
    const ticket = (this.ticket = (this.ticket || 0) + 1)
    const loadedHD = this.ultra
    const [tex, roll, bills, lantern, cast] = await Promise.all([
      surfaces(map.idx, this.ultra, {}, map.episode),
      preloadRoll(map.idx),
      map.idx === 8 ? billPhotos() : [],
      new GLTFLoader().loadAsync('/models/vintage_flashlight.glb'),
      loadCast(map),
    ])
    lantern.scene.traverse((node) => {
      if (!node.material) return
      node.userData.lantern = true
      node.material.color.multiplyScalar(0.62)
      node.material.envMapIntensity = 0.86
    })
    if (ticket !== this.ticket) {
      releaseCast(cast)
      clean(lantern.scene)
      Object.values(tex).forEach((t) => t.dispose())
      return
    }
    this.hdLoaded = loadedHD
    this.tex = tex
    this.roll = roll
    this.bills = bills
    this.paperStock = new Map()
    this.map = map
    this.camera.far = horizon(map)
    this.camera.updateProjectionMatrix()
    map.cast = cast
    cast.lantern = lantern
    const scene = (this.scene = new T.Scene()),
      env = (this.env = lighting(map)),
      idx = map.idx
    scene.userData.lobby = idx === 0
    const fog = new T.Color(...env.fog).convertSRGBToLinear()
    scene.background = fog
    scene.userData.occlusion = idx === 7
    const stock = (scene.userData.stock = stocks[map.episode ?? idx])
    scene.fog = new T.FogExp2(fog, stock[1] * 0.42)
    this.rt = null
    this.sunGrid = new T.DataTexture(fabricGrid(env), map.w, map.h, T.RGBAFormat, T.UnsignedByteType)
    this.sunGrid.magFilter = this.sunGrid.minFilter = T.LinearFilter
    this.sunGrid.needsUpdate = true
    this.sideGrid = new T.DataTexture(env.wells.field, map.w, map.h)
    this.sideGrid.needsUpdate = true
    const u = (this.u = {})
    for (const [k, v] of Object.entries({
      ...lightingUniforms(),
      ultra: Number(this.ultra),
      cinema: +this.cinema,
      level: idx,
      skylights: this.sunGrid,
      windowGrid: this.sideGrid,
      floorSize: new T.Vector2(map.w, map.h),
      omen: new T.Vector4(),
      beacon: new T.Vector4(),
      blackoutCenter: new T.Vector4(),
      entryPlane: new T.Matrix4(),
      entryLight: new T.Vector4(0, 0, 0, 0),
      workLamp: new T.Vector4(0, 0, 0, 0),
      cargoLamp: new T.Vector4(0, 0, 0, 0),
      afterStep: new T.Vector4(),
      undertow: new T.Vector4(0, 0, 0, 0),
      waterPass: 0,
      surfaceY: 0,
      submerged: null,
      submergedVP: new T.Matrix4(),
      wake: Array.from({ length: 12 }, () => new T.Vector4(0, 0, -10, 0)),
      drift: new T.Vector2(),
      alternate: 0,
      autoLamp: 0,
      autoSource: new T.Vector3(),
      autoDir: new T.Vector3(),
      clock: 0,
      flash: 0,
      emergency: 0,
      aim: new T.Vector3(),
      fog: env.fog,
      exposure: 1,
      mistDensity: stock[1],
      crossing: new T.Vector4(),
      alarm: 0,
      peers: Array.from({ length: 3 }, () => new T.Vector3()),
      rays: Array.from({ length: 3 }, () => new T.Vector3()),
      beamCount: 0,
      wet: 0,
      mirrorVP: new T.Matrix4(),
      mirrorTex: null,
      grain: idx === 0 ? 0.003 : 0.013,
      sceneLight: 1,
      flicker: 0,
    }))
      u[k] = { value: v }
    this.circuit =
      !map.l.sewer && !map.l.springs && !map.l.garden && !map.l.karst && !map.l.deep && !map.l.island && !map.l.coast && !map.l.court && !map.l.aerie && !map.l.summit && !map.l.desert && !map.l.airport && !map.l.city && !map.l.town && !map.l.farmland && !map.l.outdoor && !map.shaft && [1, 4, 5].includes(idx)
        ? new Security(this, from.id)
        : null
    this.theatre = idx === 8 ? theatre(this) : null
    this.traffic = idx === 3 ? traffic(this) : null
    this.parking = idx === 3 ? stranded(this) : null
    this.rampView = map.ramp ? makeRamp(this) : null
    this.pack = []
    this.pool = idx === 2 ? new PoolPass(this) : null
    this.rig = new LightingRig(this)
    this.configureReflections()
    const furniture = (this.furniture =
      map.l.outdoor || map.shaft || map.l.highway || map.l.sewer || map.l.springs || map.l.garden || map.l.karst || map.l.deep || map.l.island || map.l.coast || map.l.court || map.l.aerie || map.l.summit || map.l.desert || map.l.airport || map.l.city || map.l.town || map.l.farmland
        ? null
        : new Furniture(this))
    if (map.episode === 11) this.officeGlass = new OfficeGlass()
    this.bridge = map.episode === 10 ? catwalk(this) : null
    this.stream = map.l.sewer ? new SewerView(this) : map.l.springs ? new SpringView(this) : map.l.garden ? new GardenView(this) : map.l.karst ? new KarstView(this) : map.l.deep ? new DeepView(this) : map.l.island ? new IslandView(this) : map.l.coast ? new CoastView(this) : map.l.court ? new CourtView(this) : map.l.aerie ? new AerieView(this) : map.l.summit ? new SummitView(this) : map.l.desert ? new DesertView(this) : map.l.airport ? new AirportView(this) : map.l.city ? new CityView(this) : map.l.town
      ? new TownView(this)
      : map.l.farmland
        ? new HarvestView(this)
        : map.l.highway
          ? new HighwayView(this)
          : map.shaft
            ? new ShaftView(this)
            : map.l.outdoor
              ? new Exterior(this)
              : new Stream(this)
    this.stream.update(from, 0, map.getStage(), true)
    this.aftermath = aftermath(scene, map, u)
    this.stock = furnish(scene, map, false, lantern.scene)
    this.localBody = new T.Group()
    scene.add(this.localBody)
    this.own = firstPerson(this.localBody, tex, glowTexture(), lantern.scene, cast)
    receiveRoomLight(this.own.suit.root, u)
    this.pool?.include(this.own.suit)
    this.enemy = model(scene, tex, u, map)
    this.pool?.include(this.enemy)
    this.suspense = 0
    this.beacon = new T.Group()
    this.beacon.add(
      new T.Mesh(new T.SphereGeometry(0.044, 16, 12), new T.MeshBasicMaterial({ color: 0xffdc97 })),
    )
    this.beacon.add(new T.PointLight(0xffac56, 4.6, 4, 1.7))
    this.beacon.visible = false
    scene.add(this.beacon)
    this.caughtUntil = 0
    this.fill = new T.HemisphereLight(0xffedcd, 0x474141, 1.34)
    scene.add(this.fill)
    const key = (this.key = new T.DirectionalLight(0xffe5bf, 1.54))
    key.position.set(7, 10, 3)
    scene.add(key)
    this.rim = new T.DirectionalLight(0xaae1ff, 0.94)
    this.rim.position.set(-4, 3, -6)
    scene.add(this.rim)
    this.torch = new T.SpotLight(0xffe4c4, 39, 16, 0.49, 0.78)
    scene.add(this.torch, this.torch.target)
    // 光束中的浮尘使用同一个点云，细小颗粒在低照度和手电照射下更明显。
    const dust = new T.BufferGeometry(),
      coords = []
    for (let i = 0; i < 360; i++)
      coords.push((random(i, 1) - 0.5) * 13, (random(i, 2) - 0.5) * 4, (random(i, 3) - 0.5) * 13)
    dust.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    this.motes = new T.Points(
      dust,
      new T.PointsMaterial({
        color: 0xffe2b1,
        transparent: true,
        depthWrite: false,
        opacity: 0.1,
        size: 0.009,
      }),
    )
    this.motes.frustumCulled = false
    scene.add(this.motes)
    this.handheld = new CameraRig()
    this.camera.position.set(from.x, 1.61 + (from.baseY || 0), from.z)
    this.camera.rotation.set(0, 0, 0, 'YXZ')
    matchOutput(scene)
    if (idx !== 9) this.near = new NearField(this, this.localBody.getObjectByName('local-equipment'))
    await Promise.all([this.stream.warm(from), furniture?.ready, this.near?.quality(loadedHD)])
    if (ticket !== this.ticket || scene !== this.scene) return
    furniture?.update(from)
    if (!map.l.sewer && !map.l.springs && !map.l.garden && !map.l.karst && !map.l.deep && !map.l.island && !map.l.coast && !map.l.court && !map.l.aerie && !map.l.summit && !map.l.desert && !map.l.airport && !map.l.city && !map.l.town && !map.l.farmland && !map.l.outdoor && !map.shaft && !map.l.highway) {
      // 每层只采样一次实景，柜门、护目镜与搪瓷等按粗糙度取预过滤反射。
      const probe = (this.probe = new T.WebGLCubeRenderTarget(this.cinema ? 256 : 64, {
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
      }))
      const view = new T.CubeCamera(0.06, 37, probe)
      view.position.copy(this.camera.position)
      this.enemy.root.visible = this.torch.visible = false
      view.update(this.renderer, scene)
      scene.environment = probe.texture
      scene.environmentIntensity = idx === 9 ? 0.038 : 0.23
    }
    if (loadedHD !== this.ultra)
      await Promise.all([this.replaceSurfaces(this.ultra), this.near?.quality(this.ultra)])
    this.renderer.compile(scene, this.camera)
    furniture?.primeGlass(this.camera, this.torch)
    if (idx !== 9) {
      this.torch.visible = true
      this.renderer.compile(scene, this.camera)
      this.circuit?.prime(from)
      this.torch.visible = false
    }
  }
  // 只提交入口相机视锥内的实体，不绘制第二套手臂、HUD、摄像机后处理或追兵。
  renderEntrance(lens, target, t, visitor) {
    const { renderer, scene, map, u, localBody } = this
    const previous = renderer.getRenderTarget()
    const actor = localBody.visible,
      torch = this.torch.visible,
      dust = this.motes.visible
    const state = (this.entranceState ??= { done: [], nonce: 0, stage: -1, open: false, doors: [], opaque: [] })
    try {
      localBody.visible = false
      this.torch.visible = false
      this.motes.visible = false
      u.clock.value = t
      u.aim.value.set(0, 0, -1)
      this.stock({ ...map.spawn, bag: visitor?.bag }, state, t)
      this.stream.frame?.(map.spawn, state, t, undefined, undefined, lens)
      renderer.setRenderTarget(target)
      renderer.render(scene, lens)
    } finally {
      this.stream.restoreShadows?.()
      this.motes.visible = dust
      this.torch.visible = torch
      localBody.visible = actor
      renderer.setRenderTarget(previous)
    }
  }
  draw(p, state, t, dt, options) {
    if (!this.scene) return
    const { u, camera: cam, scene, env, renderer, map } = this
    if (this.pool) u.surfaceY.value = poolSurface(state.s, t)
    this.stream.update(p, dt, state.s.stage ?? map.getStage())
    this.furniture?.update(p)
    this.bridge?.(state.s, dt, state.t, options.flicker)
    this.stock(p, state.s, t)
    this.aftermath(state.s, t)
    const k = 1 - Math.exp(-12 * dt),
      lunge = options.motion && t < this.caughtUntil
    this.theatre?.(p, state.s, t)
    this.traffic?.(p, state.s, t)
    this.parking?.(p, state.s, t, dt, options)
    this.rampView?.(p, state.s, t)
    for (const effect of this.effects || []) effect(p, state.s, t, dt, options)
    const qEvent = incidentAt(state.s, t),
      amount = wave(qEvent, t),
      age = qEvent ? t - qEvent.at : 0
    const spectral = ['double', 'rounds', 'visitor', 'understudy'].includes(qEvent?.kind)
    const shadow = echoFoot(state.s.after, t)
    if (shadow)
      u.afterStep.value.set(shadow.x, shadow.z, shadow.age, shadow.strength * (options.flicker ? 1 : 0.28))
    else u.afterStep.value.w = 0
    u.omen.value.set(qEvent?.x || 0, qEvent?.z || 0, qEvent?.rippleTime ?? age, amount * (spectral ? 0.57 : 1))
    u.alternate.value = Number(qEvent?.kind === encounters[map.idx][1])
    u.drift.value.set(Math.sin(qEvent?.yaw || 0), Math.cos(qEvent?.yaw || 0))
    const lure = state.s.beacon
    this.beacon.visible = !!lure && lure.end > t
    if (this.beacon.visible) {
      this.beacon.position.set(lure.x, (lure.baseY || 0) + 0.12, lure.z)
      u.beacon.value.set(lure.x, (lure.baseY || 0) + 0.12, lure.z, Math.min(1, (lure.end - t) * 3))
    } else u.beacon.value.w = 0
    const entities = [state.enemy, ...(state.echoes || [])]
    let nearest = 0,
      distToEnemy = Infinity,
      danger = false
    for (const [i, e] of entities.entries()) {
      if (!e.active) continue
      const d = map.space ? separation(p, e) : len(p, e)
      if (d < distToEnemy) {
        nearest = i
        distToEnemy = d
      }
      if (d < 12 && e.mode === 'hunt') danger = true
    }
    const lead = entities[nearest]
    if (map.idx === 2) {
      const signal = lead.active && distToEnemy < 22 && clear(map, p, lead)
      const age = Math.max(0, t - lead.since)
      const force =
        lead.intent === 'submerge'
          ? -1
          : lead.intent === 'breach'
            ? 1
            : lead.intent === 'surface'
              ? Math.max(0, 1 - age)
              : 0
      u.undertow.value.set(lead.x, lead.z, age || 0, signal ? force : 0)
    }
    const dim = map.idx === 6 && lead.active && distToEnemy < 18 && clear(map, p, lead)
    const penumbra = u.blackoutCenter.value
    if (dim) {
      penumbra.x = lead.x
      penumbra.z = lead.z
    }
    penumbra.w += ((dim ? 1 : 0) - penumbra.w) * (1 - Math.exp(-dt * 3))
    let pressure = 0
    for (const e of entities) {
      if (!e.active || e.mode !== 'hunt' || separation(e, p) > 16) continue
      const close = 1 - Math.min(1, Math.max(0, (separation(e, p) - 1.1) / 14.9))
      pressure = Math.max(pressure, close * (clear(map, p, e) ? 1 : 0.46))
    }
    this.suspense ??= 0
    this.suspense += (pressure - this.suspense) * (1 - Math.exp(-dt * (pressure > this.suspense ? 4.6 : 1.15)))
    cam.position.x = p.x
    cam.position.z = p.z
    if (p.hidden != null) {
      const o = map.items[p.hidden]
      cam.position.x = o.x + Math.sin(o.rot) * 0.63
      cam.position.z = o.z + Math.cos(o.rot) * 0.63
    }
    const filming = this.handheld.sample(cam, p, t, dt, options, lunge, danger)
    if (map.l.town && p.hidden != null) cam.position.y += elevation(p)
    if (p.hidden == null && !p.down && !lunge) {
      cam.position.y += elevation(p)
      if (map.l.deep && p.skiff) cam.position.y += .63 + (options.motion ? .055 * Math.sin(t*1.47+p.id-1) : 0)
      if (map.l.deep && p.descent > 0) cam.rotation.x -= Math.sin(Math.PI*p.descent/1.7)*1.32
      const lean = p.lean || 0
      let offset = 0
      for (let i = 1; lean && i <= 9; i++) {
        const a = i * 0.055 * lean
        if (!walkable(map, p.x + Math.cos(p.yaw) * a, p.z - Math.sin(p.yaw) * a, 0.115, p.low, elevation(p)))
          break
        offset = a
      }
      cam.position.x += Math.cos(p.yaw) * offset
      cam.position.z -= Math.sin(p.yaw) * offset
      cam.rotation.z -= offset * 0.29
    }
    if (map.l.sewer && cam.position.z >= 13.52) cam.position.y = Math.min(cam.position.y, .91)
    if (map.idx === 2 && !p.baseY)
      cam.position.y = Math.max(0.46 + u.surfaceY.value, cam.position.y - waterDepth(p.x, p.z))
    if (map.idx === 8) cam.position.y += deck(p.x, p.z)
    if (p.spectating) {
      // 从被观战者肩后做逐步防碰撞检测。隔墙的房间不能通过观战看到。
      const yaw = p.yaw
      let d = 0
      for (let k = 1; k <= 33; k++) {
        const x = p.x + Math.sin(yaw) * k * 0.08,
          z = p.z + Math.cos(yaw) * k * 0.08
        if (!walkable(map, x, z, 0.18, false, elevation(p)) || !clear(map, p, { x, z, baseY: p.baseY })) break
        d = k * 0.08
      }
      this.orbit = p.id !== this.watchId ? d : Math.min(d, (this.orbit || 0) + dt * 4)
      this.watchId = p.id
      cam.position.x = p.x + Math.sin(yaw) * this.orbit
      cam.position.z = p.z + Math.cos(yaw) * this.orbit
      cam.position.y = Math.min(
        map.space
          ? Math.min(
              elevation(p) + 2.33,
              map.space.headroom(cam.position.x, cam.position.z, elevation(p)) - 0.12,
            )
          : 2.33,
        cam.position.y + 0.4 + 0.11 * this.orbit,
      )
      cam.rotation.set(-0.245, yaw, 0, 'YXZ')
    } else this.watchId = null
    filming.pressure = this.suspense
    if (options.motion && !lunge && !options.focus) {
      cam.rotation.z += this.suspense * 0.009 * Math.sin(t * 5.6 + Math.sin(t * 2))
      cam.position.y += this.suspense * 0.008 * Math.sin(t * 6.17)
    }
    filming.rewind = qEvent?.kind === 'reverse' && options.flicker ? amount : 0
    filming.echo = qEvent?.kind === 'reflection' ? amount : 0
    filming.dark = map.idx === 9
    filming.sonar = p.sonar !== false && !(p.deaf > 0)
    filming.intensity = Math.min(1, (p.strain || 0) * 0.83)
    filming.seam = options.flicker
      ? Math.max(
          p.splice || 0,
          spectral
            ? 0.27 * Math.max(0, 1 - Math.min(Math.abs(age - 0.35), Math.abs(qEvent.end - t - 0.2)) * 4)
            : 0,
        )
      : 0
    filming.reveal = lunge ? 1 : options.flicker ? (p.flash || 0) * 3 : 0
    this.pack.slice(entities.length).forEach((m) => {
      if (m) m.root.visible = false
    })
    this.pack[0] = this.enemy
    for (let i = 1; i < entities.length; i++) {
      if (entities[i].active && !this.pack[i]) {
        this.pack[i] = model(scene, this.tex, u, map, i)
        this.pool?.include(this.pack[i])
      }
    }
    this.lead = this.pack[nearest] || this.enemy
    for (let i = 0; i < this.pack.length; i++) {
      const m = this.pack[i],
        q = entities[i]
      if (!m) continue
      if (!q?.active) {
        m.root.visible = false
        continue
      }
      m.update(lunge && m === this.lead ? { ...q, impact: true } : q, cam, t, dt)
      m.root.position.y = map.space
        ? m.root.position.baseY || 0
        : map.idx === 8
          ? deck(q.x, q.z)
          : u.surfaceY.value
    }
    const goalFov = lunge
      ? Math.max(67, options.fov)
      : p.scopeUntil > (state.s.aerie?.time ?? state.s.court?.time ?? state.s.coast?.time ?? state.s.island?.time) ? 38
      : options.focus
        ? Math.max(16, options.fov * 0.286)
        : options.fov + (options.motion ? (p.gait === 3 ? 5 : 0) + this.suspense * 3.6 : 0)
    const fov = (this.smoothFov =
      (this.smoothFov ?? goalFov) + (goalFov - (this.smoothFov ?? goalFov)) * (1 - Math.exp(-dt * 10)))
    for (const sheet of this.notes || []) {
      const dist = cam.position.distanceTo(sheet.pos)
      sheet.node.visible = true
      sheet.painted.emissiveIntensity =
        (options.focus && dist < 8 ? 0.47 : 0.146) * (state.s.blackout > 0 && !p.light ? 0.12 : 1)
      if (sheet.print) sheet.print.lift.emissiveIntensity = sheet.painted.emissiveIntensity * 1.09
    }
    if (Math.abs(cam.fov - fov) > 0.02) {
      cam.fov = lerp(cam.fov, fov, k)
      cam.updateProjectionMatrix()
    }
    const aim = cam.getWorldDirection(u.aim.value)
    const flick =
      options.flicker &&
      map.idx !== 2 &&
      (t % 17.4 < 0.25 || (danger && t % 3.2 < 0.28)) &&
      Math.sin(t * 57) > -0.14
    this.pool?.update(
      state.players.map((q) => (q.id === p.id && !p.spectator ? p : q)),
      t,
    )
    u.clock.value = t
    u.flash.value =
      map.idx === 9 ? 0 : (p.light ? 1 : 0) + (p.flash > 0 && options.flicker ? (2.3 * p.flash) / 0.26 : 0)
    u.flicker.value = flick ? 1 : 0
    u.exposure.value = options.bright * scene.userData.stock[0]
    const r = state.s.escape
    const mark = r && map.idx === 2 && r.step < 3 ? map.items.find((o) => o.n === [2, 3, 1][r.step]) : null
    u.crossing.value.set(
      mark?.x || 0,
      mark?.z || 0,
      mark ? 1 : 0,
      r && r.step < 2 && cycle(map.idx, state.t) && (map.idx === 4 || r.step > 0) ? 1 : 0,
    )
    const dark = Math.min(1, (state.s.blackout || 0) * 1.5)
    u.emergency.value = dark
    if (map.episode === 11) u.workLamp.value.w = state.s.film?.shade ? 0 : 1

    u.alarm.value =
      state.s.warning > 0 || (map.idx === 9 && state.s.open) || (map.idx === 6 && state.s.deadline > 0)
        ? 0.46 + (options.flicker ? Math.sin(t * 4) * 0.29 : 0)
        : 0
    u.sceneLight.value = (flick ? 0.86 : 1 + 0.01 * Math.sin(10 * t)) * (1 - dark * 0.84)
    this.motes.position.set(p.x + Math.sin(t * 0.18), (p.baseY || 0) + 1.73 + Math.sin(t * 0.29) * 0.42, p.z)
    this.motes.rotation.y = t * 0.013
    this.motes.material.opacity = p.light ? 0.28 : dark ? 0.022 : 0.075
    this.torch.position.copy(cam.position).addScaledVector(aim, p.spectating ? 0 : 0.34)
    this.torch.target.position.copy(cam.position).addScaledVector(aim, 4)
    this.torch.visible = map.idx !== 9 && (!!p.light || !!(p.flash && options.flicker))
    for (const g of this.glows) g.visible = !g.userData.fixture || dark < 0.5
    for (const r of this.tracked) {
      const { o } = r,
        ok = shortcut(map, state.s, o)
          ? true
          : o.kind === 'exit'
            ? state.s.open
            : o.kind === 'hub'
              ? state.s.stage >= 0
              : o.kind === 'field'
                ? state.s.stage > o.sector ||
                  (state.s.stage === o.sector && state.s.field.used.includes(o.site))
                : o.kind === 'tape'
                  ? state.tapes & (1 << map.idx)
                  : state.s.done.includes(o.n)
      if (r.crate)
        r.crate.visible =
          !ok && !state.s.blackout && state.s.empty !== o.n && state.s.done.filter((n) => n <= 3).length < 2
      if (r.lamp) r.lamp.material.emissive.setHex(ok ? 0x42ff97 : 0x39190a)
      if (r.pane) {
        const safe = o.kind === 'film' || state.s.opaque.includes(o.n)
        const covered = o.kind !== 'film' && (state.s.open || state.s.done.includes(5))
        r.pane.material.emissive.setHex(safe ? 0x010301 : 0xe2ecd8)
        r.pane.material.roughness = safe ? 0.16 : 0.43
        r.blind.scale.y += ((covered ? 1 : 0.02) - r.blind.scale.y) * (1 - Math.exp(-dt * 3))
        r.blind.position.y = 2.54 - r.blind.scale.y * 0.935
      }
      if (r.print) {
        const f = state.s.film
        const onPaper = (f?.site === 3 && (f.step > 0 || o.slot === 1)) || f?.site > 3
        r.print.visible = !!this.officeGlass?.negative && onPaper
        if (r.print.visible) {
          const uniforms = r.print.material.uniforms
          uniforms.photo.value = this.officeGlass.negative.texture
          const developed = f.site > 3 || f.step > 0
          uniforms.contrast.value += ((developed ? 1 : 0) - uniforms.contrast.value) * (1 - Math.exp(-dt * 2))
        }
      }
      if (r.pilot) {
        const f = state.s.film
        const active =
          f?.site === o.site &&
          (o.task === 'radio' ? o.slot === liveWire(state.s.nonce) : f.step && shattering(state.t, f.stamp))
        r.pilot.material.emissive.setHex(active && Math.sin(state.t * 8) > -0.35 ? 0xff982e : 0x060401)
      }
      if (r.dot) {
        const signal = statusLight(r, p, state.s, t, this.ultra)
        const ringing = state.s.ringback?.id === o.id && state.s.ringback.end > t && Math.sin(t * 12) > 0
        const col = ringing ? 0xff781a : ok ? 0x6affa8 : o.kind === 'tape' ? 0x8acafa : signal
        r.dot.material.color.setHex(col)
        r.halo.material.color.setHex(col)
        r.halo.material.opacity = ringing ? 1 : ok ? 0.4 : 0.67 + 0.26 * Math.sin(t * 4)
      }
      if (r.hand) {
        const hour = state.s.clocks[o.n - 1]
        r.hand.rotation.z = (-hour * pi) / 6
      }
    }
    if (lunge) {
      // 被侧后方扑倒时，追兵仍然留在原来的方位与门墙遮挡后。
      const k = Math.max(0, Math.min(1, 1 - (this.caughtUntil - t) / 0.72))
      this.torch.intensity = Math.min(3.1, Math.max(0.12, distToEnemy ** 2 * 1.42))
      filming.panic = 1
      filming.seam = options.flicker ? 0.45 * Math.max(0, (k - 0.76) / 0.24) : 0
    } else {
      this.torch.intensity =
        (p.flash > 0 && options.flicker ? p.flash * 34 : 0) +
        Math.min(30, Math.max(1.7, Math.pow(distToEnemy - 0.31, 2) * 2.27))
    }
    this.own(
      p,
      cam,
      t,
      dt,
      options,
      (p.baseY || 0) + (map.idx === 8 ? deck(p.x, p.z) : map.idx === 2 && !p.baseY ? -waterDepth(p.x, p.z) : 0),
    )
    u.beamCount.value = 0
    for (const q of state.players)
      if (q.id !== p.id || p.spectating) {
        if (q.id !== p.id && q.light && q.ready && !q.down && !q.out && len(q, p) < 20 && clear(map, p, q)) {
          const j = u.beamCount.value++
          u.peers.value[j].set(
            q.x,
            elevation(q) +
              (q.low ? 0.95 : 1.38) +
              (map.idx === 8 ? deck(q.x, q.z) : this.pool && !q.baseY ? -waterDepth(q.x, q.z) : 0),
            q.z,
          )
          u.rays.value[j].set(
            -Math.sin(q.yaw) * Math.cos(q.pitch),
            Math.sin(q.pitch),
            -Math.cos(q.yaw) * Math.cos(q.pitch),
          )
        }
        if (!this.actors.has(q.id)) {
          const actor = technician(scene, q.name, q.id, map.cast, glowTexture())
          receiveRoomLight(actor.root, u)
          this.pool?.include(actor)
          this.actors.set(q.id, actor)
        }
        const peer = this.actors.get(q.id)
        peer.update(q, cam, t, dt)
        // 擦身时相机不穿入队友的头盔、收录机和肩部。
        if (!q.down && len(cam.position, peer.root.position) < 0.544 && (!map.l.deep || Math.abs(p.baseY - q.baseY) < 1.9)) peer.root.visible = false
        peer.root.position.y =
          elevation(q) +
          (map.idx === 8
            ? deck(q.x, q.z)
            : this.pool && !q.baseY
              ? -waterDepth(peer.root.position.x, peer.root.position.z)
              : 0)
      }
    for (const [id, m] of this.actors)
      if ((id === p.id && !p.spectating) || !state.players.some((q) => q.id === id)) {
        clean(m.root)
        this.actors.delete(id)
      }
    u.scoutPower.value = 0
    if (amount > 0)
      u.sceneLight.value *= 1 - amount * [0.36, 0.49, 0.17, 0.36, 0.49, 0.44, 0.31, 0.41, 0.52, 0.1][map.idx]
    this.threshold?.frame(state.s, t, p)
    if (!map.l.sewer && !map.l.springs && !map.l.garden && !map.l.karst && !map.l.deep && !map.l.island && !map.l.coast && !map.l.court && !map.l.aerie && !map.l.summit && !map.l.desert && !map.l.airport && !map.l.city && !map.l.town && !map.l.farmland) this.rig.update(p, lead, t, dt, options)
    this.stream.frame?.(p, state.s, t, dt, options, map.l.deep || map.l.garden ? state.players : undefined)
    this.circuit?.update(p, t, dt, options)
    if (map.l.highway) cam.getWorldDirection(aim)
    if (!map.l.highway || state.s.road?.parked) this.near?.update(p, dt)
    if (this.rt && options.quality >= 0.8 && ((!map.l.sewer && !map.l.springs && !map.l.garden && !map.l.karst && !map.l.deep && !map.l.island && !map.l.coast && !map.l.court && !map.l.aerie && !map.l.summit && !map.l.desert && !map.l.airport && !map.l.city && !map.l.town && !map.l.farmland) || this.stream.reflect)) {
      // 旅馆地毯和医院地板的漫反射较强。复用上一帧的投影矩阵和反射纹理，快速转头时实时刷新。
      const refresh =
        map.l.highway ||
        map.idx === 2 ||
        this.ultra ||
        !u.mirrorTex.value ||
        t < this.mirrorTime ||
        t - this.mirrorTime >= 1 / 30 ||
        (this.mirror.position.x - cam.position.x) ** 2 +
          (this.mirror.position.z - cam.position.z) ** 2 +
          (this.mirror.position.y + cam.position.y) ** 2 >
          0.09 ||
        !this.mirrorDirection ||
        aim.dot(this.mirrorDirection) < 0.998
      if (refresh) {
        this.mirrorTime = t
        ;(this.mirrorDirection ??= new T.Vector3()).copy(aim)
        const mc = this.mirror
        mc.copy(cam)
        mc.position.y = 2 * u.surfaceY.value - cam.position.y
        // 镜头随探头倾斜时，镜像相机保留相同的滚转。浪尖偏折时还能采到屏幕外的光。
        mc.up.set(0, 1, 0).applyQuaternion(cam.quaternion)
        mc.up.y *= -1
        if (this.cinema) {
          mc.zoom *= 0.8
          mc.updateProjectionMatrix()
        }
        mc.lookAt(mc.position.x + aim.x, mc.position.y - aim.y, mc.position.z + aim.z)
        mc.updateMatrixWorld()
        if (map.l.sewer || map.l.springs) this.stream.clipMirror(mc)
        u.mirrorVP.value.multiplyMatrices(mc.projectionMatrix, mc.matrixWorldInverse)
        for (const f of this.stream.floors) f.visible = false
        u.mirrorTex.value = null
        const { suit, equipment } = this.own
        const held = equipment.visible,
          shade = suit.shadow.visible
        const previousTarget = renderer.getRenderTarget()
        equipment.visible = false
        suit.reveal(true)
        suit.shadow.visible = false
        u.wet.value = 0
        try {
          this.pool?.render(renderer, cam)
          u.waterPass.value = 1
          renderer.setRenderTarget(this.rt)
          renderer.render(scene, mc)
        } finally {
          u.waterPass.value = 0
          suit.reveal(false)
          suit.shadow.visible = shade
          equipment.visible = held
          renderer.setRenderTarget(previousTarget)
          for (const f of this.stream.floors) f.visible = true
        }
        u.mirrorTex.value = this.rt.texture
      }
      u.wet.value =
        map.idx === 2
          ? state.s.open
            ? 0.16 + state.s.signal * 0.187
            : 0.91
          : this.cinema
            ? [0, 0.51, 0, 0.89, 0.78, 0.32, 0.63, 0, 0.47, 0][map.idx]
            : map.idx === 4
              ? 0.52
              : 0.64
    } else u.wet.value = 0
    this.officeGlass?.render(this, state.s)
    this.optics.render(renderer, scene, cam, options.quality, t, options, filming)
  }
}
