import { releaseTextures } from './bitmaps.js'
import * as T from './vendor/three.module.min.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { HDRLoader } from './vendor/HDRLoader.js'
import { matchOutput } from './optics.js'
import { contactShade } from './grounding.js'

import { sky } from './town-landscape.js'
import { buildHall } from './airport-hall.js'
import {
  height as H,
  sides,
  standX,
  gateStamp,
  counters,
  minutes,
  bagColors,
  letters,
  suitcase,
  manifest,
  returnAt,
} from './airport.js'
const pi = Math.PI,
  defaultFlight = manifest(0)
export class AirportView {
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
    this.ready = this.build()
  }
  warm() {
    return this.ready
  }
  update() {}
  async build() {
    const loader = new GLTFLoader(),
      tex = new T.TextureLoader()
    const catalog =
      'aircraft-hangar baggage-tractor business-jet jet-bridge narrowbody-airliner conveyor-belt-transfer conveyor-roller-curve conveyor-roller-straight metro-platform-bench metro-platform-column empty-mall-skylight-ceiling escalator empty-mall-bench checkout-counter coffee-bar-counter data-terminal ticket-gate-row reception-desk steel-crowd-control-barrier atm-kiosk floodlight-mast empty-mall-planter glass-table-display-case blue-hand-trolley leather-banquette-bench'.split(
        ' ',
      )
    const model = async (name, folder = 'airport') => {
      const raw = (await loader.loadAsync('/' + folder + '/' + name + '.glb')).scene

      center(raw, name)
    }
    const center = (raw, name) => {
      const box = new T.Box3().setFromObject(raw, true),
        c = box.getCenter(new T.Vector3())
      raw.position.sub(new T.Vector3(c.x, box.min.y, c.z))
      const group = (this.assets[name] = new T.Group())
      group.add(raw)
      raw.traverse((o) => {
        if (!o.isMesh) return
        const m = o.material
        o.castShadow = o.receiveShadow = true

        if (m.isMeshStandardMaterial) {
          m.envMapIntensity = 0.73
          m.emissiveIntensity = 0.21
          if (/glass/i.test(m.name)) {
            Object.assign(m, {
              transparent: true,
              opacity: 0.26,
              depthWrite: false,
              roughness: 0.1,
              side: T.DoubleSide,
            })
            o.castShadow = false
          }
        }
        for (const t of Object.values(m))
          if (t?.isTexture) {
            t.anisotropy = 12
            this.textures.add(t)
          }
      })
    }
    const texture = async (file) => {
      const t = await tex.loadAsync('/airport/' + file)
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 16
      if (!file.includes('-')) t.colorSpace = T.SRGBColorSpace
      this.textures.add(t)
      this.maps[file.slice(0, -4)] = t
    }

    const [hdr, bags] = await Promise.all([
      new HDRLoader().loadAsync('/airport/sky.hdr'),
      loader.loadAsync('/models/vintage_suitcase.glb'),
      ...catalog.map((k) => model(k)),
      ...['metal', 'stone', 'runway', 'ceiling'].flatMap((k) =>
        ['', '-n', '-arm'].map((s) => texture(k + s + '.jpg')),
      ),
    ])
    for (const i of [1, 2]) {
      const raw = bags.scene.clone()
      for (const o of [...raw.children]) if (!o.name.includes('_0' + i + '_')) raw.remove(o)
      center(raw, 'case' + i)
    }
    this.textures.add(hdr)
    if (this.closed) {
      this.dispose()
      return
    }
    hdr.mapping = T.EquirectangularReflectionMapping
    sky(this, hdr, hdr)
    this.scene.fog.color.setHex(0xc4bab2)
    this.scene.fog.density = 0.00153
    this.scene.environmentIntensity = 0.305
    this.steel = this.surface('metal')
    this.steel.metalness = 0.65
    this.steel.roughness = 0.56
    this.roof = this.surface('ceiling')
    this.trim = new T.MeshStandardMaterial({ color: 0x273036, roughness: 0.38, metalness: 0.61 })
    this.glass = new T.MeshStandardMaterial({
      color: 0x799da8,
      roughness: 0.065,
      metalness: 0.37,
      transparent: true,
      opacity: 0.155,
      depthWrite: false,
      envMapIntensity: 1.8,
    })
    this.glow = new T.MeshBasicMaterial({ color: 0xffebbf })
    this.rubber = new T.MeshStandardMaterial({ color: 0x28272a, roughness: 0.68 })
    this.brass = new T.MeshStandardMaterial({ color: 0xac7931, roughness: 0.46, metalness: 0.44 })
    this.floors = []
    this.belts = []
    this.stamp = { value: this.print(256, 256) }
    buildHall(this)
    this.baggage()
    this.terminals()
    matchOutput(this.root)
    const { fill, key, rim } = this.w
    fill.color.set(0xc3d7f5)
    fill.groundColor.set(0xb09475)
    fill.intensity = 0.57
    rim.color.set(0xc5d7ed)
    rim.intensity = 0.21
    key.castShadow = true
    key.color.set(0xffce93)
    key.intensity = 3.15
    this.scene.add(key.target)
    const shadow = (this.shadow = key.shadow)
    this.scene.userData.terminalSun = shadow
    shadow.mapSize.set(4096, 4096)
    Object.assign(shadow.camera, { left: -54, right: 54, top: 54, bottom: -54, near: 1, far: 345 })
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias = 0.028
    shadow.bias = -0.000095

    shadow.radius = 2.35
  }
  belt(dir) {
    const normalMap = this.maps['metal-n'].clone()
    normalMap.repeat.set(1, 30)
    this.textures.add(normalMap)
    this.belts.push({ dir, normalMap })
    return new T.MeshStandardMaterial({ normalMap, color: 0x303033, roughness: 0.42, metalness: 0.47 })
  }
  surface(name) {
    const arm = this.maps[name + '-arm']
    return new T.MeshStandardMaterial({
      map: this.maps[name],
      normalMap: this.maps[name + '-n'],
      roughnessMap: arm,
      aoMap: arm,
      aoMapIntensity: 0.6,
      roughness: 1,
    })
  }
  box(material, x, y, z, w, h, d) {
    const geo = new T.BoxGeometry(w, h, d),
      uv = geo.attributes.uv
    for (let i = 0; i < 24; i++)
      uv.setXY(i, (uv.getX(i) * (i < 8 ? d : w)) / 3.75, (uv.getY(i) * (i >= 8 && i < 16 ? d : h)) / 3.75)
    const m = new T.Mesh(geo, material)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    this.root.add(m)
    return m
  }
  put(id, x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx) {
    const o = this.assets[id].clone()
    o.position.set(x, y, z)
    o.rotation.y = yaw
    o.scale.set(sx, sy, sz)
    this.root.add(o)
    return o
  }

  print(width, height) {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 12
    this.textures.add(t)
    return t
  }
  label(x, y, z, width, height, text, yaw = 0, back = true) {
    const map = this.print(1024, Math.round((1024 * height) / width))
    const face = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshStandardMaterial({
        map,
        roughness: 0.36,
        emissiveMap: map,
        emissive: 0xffffff,
        emissiveIntensity: 0.72,
      }),
    )
    face.rotation.y = yaw
    face.position.set(x, y, z)
    this.root.add(face)
    if (back)
      this.box(
        this.trim,
        x - 0.076 * Math.sin(yaw),
        y,
        z - 0.076 * Math.cos(yaw),
        width + 0.08,
        height + 0.08,
        0.14,
      ).rotation.y = yaw
    let prev
    const set = (line) => {
      if (prev === line) return
      prev = line
      const c = map.image,
        g = c.getContext('2d'),
        h = c.height
      g.fillStyle = '#101c22'
      g.fillRect(0, 0, 1024, h)
      g.fillStyle = '#f1ba59'
      g.fillRect(0, 0, 12, h)
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      const rows = line.split('|')
      for (let i = 0; i < rows.length; i++) {
        g.font = '600 ' + Math.floor(h * (rows.length === 1 ? 0.63 : 0.67 / rows.length)) + 'px sans-serif'
        g.fillStyle = i ? '#dce9ec' : '#ffbe50'
        g.fillText(rows[i], 520, (h * (i + 0.52)) / rows.length, 952)
      }
      map.needsUpdate = true
    }
    set(text)
    return set
  }
  board(x, y, z, w, h, text, yaw = 0) {
    const top = z > 1458 ? 13.2 : z < 240 ? H + 14 : H + 10.5
    for (const d of [-0.38, 0.38])
      this.box(
        this.trim,
        x + Math.cos(yaw) * d * w,
        (y + h * 0.5 + top) / 2,
        z - Math.sin(yaw) * d * w,
        0.046,
        top - y - h * 0.5,
        0.046,
      )
    return this.label(x, y, z, w, h, text, yaw)
  }
  baggage() {
    for (const s of [-1, 1]) {
      for (const x of [196, 200, 204]) this.put('conveyor-roller-straight', x, 0, 1500 + s * 2, pi / 2)
      for (const d of [-1, 1]) {
        this.put('conveyor-belt-transfer', 200 + d * 2.1, 0, 1515 + s * 1.45)
        this.put('conveyor-roller-curve', 200 + 6.82 * d, 0, 1500 + s * 0.82, Math.atan2(d, s), 1.54, 1, 1.54)
      }
      this.put('metro-platform-column', 200 + 4 * s, 0, 1500, 0, 1, 2.86, 1)
      const ring = new T.Mesh(
        new T.RingGeometry(1.53, 2.45, 80, 1, -pi / 2 + (s * pi) / 2, pi).rotateX(-pi / 2),
        this.rubber,
      )
      ring.rotation.y = -pi / 2
      ring.position.set(200 + 6 * s, 0.995, 1500)
      ring.receiveShadow = true
      this.root.add(ring)
    }
    const track = this.box(this.rubber, 200, 0.023, 1514, 1.97, 0.044, 16)
    track.material = this.belt(-1)
    for (const d of [-1, 1]) {
      this.box(this.steel, 200 + d * 1.06, 0.038, 1514, 0.14, 0.075, 16)
      const cap = new T.Mesh(new T.CylinderGeometry(2.36, 2.24, 0.92, 64), this.steel)
      cap.position.set(200 + d * 6, 0.47, 1500)
      cap.castShadow = cap.receiveShadow = true
      this.root.add(cap)
    }
    this.box(this.trim, 200, 0.43, 1500, 12, 0.86, 3.32)
    this.box(this.steel, 200, 0.906, 1500, 12, 0.09, 3.23)
    this.box(this.glow, 200, 0.965, 1501.54, 11.98, 0.03, 0.037)
    contactShade(this.root, 200, 0.012, 1500, 21, 7.2, 0.68, 0, true)
    this.board(200, 4.23, 1500, 6.1, 1.48, '17   行李提取  |BAGGAGE  CLAIM')
    for (const d of [-1, 1]) {
      this.box(this.trim, 200 + d * 6, 0.965, 1500, 1.62, 0.026, 2.47)
      this.box(this.brass, 200 + d * 6, 0.987, 1500, 1.6, 0.014, 0.08)
    }
    this.bags = Array.from({ length: 6 }, (_, i) => {
      const o = this.put('case' + (1 + (i % 2)), 0, 0, 0)
      const size = new T.Box3().setFromObject(o, true).getSize(new T.Vector3())
      const band = new T.MeshStandardMaterial({ color: bagColors[i % 3], roughness: 0.68 })
      const strap = this.box(band, -size.x * 0.23, size.y * 0.5, 0, 0.091, size.y + 0.006, size.z + 0.009)
      o.add(strap)
      for (const d of [-1, 1]) {
        this.label(
          0.115,
          size.y * 0.61,
          (size.z * 0.5 + 0.009) * d,
          0.204,
          0.121,
          i < 3 ? '27' : '72',
          d === 1 ? 0 : pi,
          false,
        )
        o.add(this.root.children.at(-1))
      }
      contactShade(o, 0, 0.01, 0, size.x, size.z, 0.78, 0, true)
      return o
    })
    this.put('checkout-counter', 142, 0, 1494.6)
    this.board(142, 3.5, 1495, 4.8, 1.1, '失物招领  LOST & FOUND')
    this.put('reception-desk', 550, 0, 1490.84)
    this.board(550, 4, 1493.84, 5.6, 1.4, '0   旅行社   BTA|航班目录    DIRECTORY')
    this.board(188, 4.1, 1500, 5.5, 1.1, '←   失物招领   LOST  &  FOUND')
    this.board(211, 4.1, 1500, 5.5, 1.1, '旅行社  0    /    值机   →')
    this.flights = counters.map((x, i) => {
      this.put('checkout-counter', x, 0, 1487.62)
      return this.board(x, 3.8, 1488, 4.25, 1.45, letters[i])
    })
    this.board(1100, 5.35, 1470.3, 4.5, 1.1, '↑    换乘厅    TRANSFER')
  }
  terminals() {
    this.hub = this.board(1100, H + 4.25, 893, 9.2, 1.8, '换乘厅')
    this.hands = []
    for (const [i, x] of sides.entries()) {
      this.put('data-terminal', x, H, 893.7)
      this.hands.push(this.label(x, H + 2.25, 894, 1.6, 0.66, '00 : 00'))
      this.box(this.brass, x + 6, H + 0.013, 894, 2.55, 0.024, 2.55)
      this.board(x + 6, H + 3.3, 894, 3, 0.63, '校时区   SYNC')
      this.board(x, H + 4.2, 883, 4.5, 1.12, (i ? 'W' : 'C') + '     ↑     候机厅')
      for (let j = 0; j < 3; j++) {
        const a = standX(i, j)
        this.label(a, H + 1.96, 164, 8.6, 2.15, ['B-702', 'B-207', 'B-720'][j])
        this.box(this.trim, a, (H + 1) / 2, 163.85, 0.32, H + 1, 0.32)
        const b = x + (j - 1) * 5
        this.put('glass-table-display-case', b, H, 227.25)
        this.label(b, H + 1.39, 227.25, 0.49, 0.34, letters[j], pi)
        this.label(b, H + 1.39, 227.41, 0.49, 0.34, letters[j], 0, false)
      }
      this.board(x, H + 4.8, 228, 5.5, 1.14, '改签   REBOOKING', pi)
    }
    // Alternate islands break the long sightlines without adding another locked door.
    for (const [x, z, face, text] of [
      [376, 1500, -1, '旅行社    0    ↑'],
      [692, 1500, -1, '值机    A   F   K    ↑'],
      [857, 1500, -1, '↑    换乘厅    TRANSFER'],
      [1100, 1312, 0, '↑   C    /    W'],
      [1100, 1039, 0, '↑   会面点    MEETING POINT'],
      [425, 900, 1, 'C     ↑'],
      [1710, 900, -1, 'W     ↑'],
      [845, 220, -1, 'M17     ↑'],
      [1470, 220, 1, 'M17     ↑'],
    ]) {
      this.board(x, (z < 1458 ? H : 0) + 4.5, z, 5.8, 1.2, text, (face * pi) / 2)
    }
    for (const x of sides) {
      for (const z of [775, 547, 330])
        this.board(x, H + 4.2, z, 4.9, 1.14, (x === 180 ? 'C' : 'W') + '     ↑     ' + (z - 200) + ' m')
    }
    this.gate = this.board(1100, H + 4.29, 202.5, 6.8, 1.8, 'M17')
    this.doors = [-1, 1].map((d) => this.box(this.steel, 1100 + d * 1.5, H + 1.73, 200.75, 3, 3.45, 0.12))
    this.board(1100, H + 4.25, 212, 6, 1.17, 'M17    登机口   GATE')
    for (const d of [-1, 1]) {
      this.box(this.trim, 1100 + d * 2.38, H + 1.7, 162.15, 1.19, 3.45, 0.2)
      this.box(this.glow, 1100 + d * 1.81, H + 1.7, 162.27, 0.027, 3.43, 0.01)
    }
    this.label(1100, H + 3.08, 162.1, 3.25, 0.65, 'M17     登机   BOARD')
    for (const a of this.w.map.furniture.filter((o) => !o.y && o.name === 'empty-mall-planter'))
      this.put('empty-mall-skylight-ceiling', a.x, 11.39, a.z)
  }
  frame(p, s, t = 0, dt = 0.033) {
    if (!this.shadow) return
    const f = s.airport || defaultFlight,
      n = s.done?.length || 0
    const { renderer, key } = this.w,
      sm = renderer.shadowMap
    if (!this.previous) {
      const { enabled, type, autoUpdate, needsUpdate } = sm
      this.previous = { enabled, type, autoUpdate, needsUpdate }
    }
    Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
    const x = Math.round(p.x * 8) / 8,
      z = Math.round(p.z * 8) / 8,
      y = p.baseY || 0
    key.position.set(x + 58, y + 34, z - 120)
    key.target.position.set(x, y, z)

    this.clock.value = t
    this.reflect = z <= 1458 || z >= 1470
    this.w.u.surfaceY.value = y
    if (!this.reflect) this.w.u.wet.value = 0
    for (const { dir, normalMap } of this.belts) normalMap.offset.y = (dir * t * 0.18) % 1
    if (!n) this.pickupTime = t
    this.bags.forEach((o, i) => {
      const pos = suitcase(i, f.time + (n ? t - (this.pickupTime || 0) : 0))
      o.visible = !n || i !== f.bag
      o.position.set(pos.x, 1.012, pos.z)
      o.rotation.y = pos.rot
      if (f.time >= returnAt) o.position.set(139.7 + i * 0.86, 0.01, 1495.58)
    })
    this.flights.forEach((set, i) => set('值机    ' + letters[i] + '|' + f.flights[i]))
    this.hub(
      n >= 4
        ? f.flight + '     ' + (f.wing ? 'W  →' : '←  C') + '|会面点   00 : ' + minutes[f.clock]
        : '←   C      换乘厅      W   →',
    )
    this.hands.forEach((set, i) =>
      set(n >= 4 && i === f.wing ? '00 : ' + minutes[Math.floor(f.hand)] : '—  :  —'),
    )
    this.gate(
      n >= 8 ? 'M17    ' + f.flight + '|' + (n >= 9 ? '登机中    BOARDING' : Math.ceil(f.count)) : 'M17',
    )
    this.doors.forEach(
      (o, i) =>
        (o.position.x = T.MathUtils.damp(o.position.x, 1100 + (i ? 1 : -1) * (n >= 9 ? 4.5 : 1.5), 7, dt)),
    )
    const stamp = n >= 7 ? gateStamp(f) : ''
    if (this.last !== stamp) {
      this.last = stamp
      const g = this.stamp.value.image.getContext('2d')
      g.fillStyle = 'black'
      g.fillRect(0, 0, 256, 256)
      g.font = 'bold 218px sans-serif'
      g.textAlign = 'center'
      g.fillStyle = '#ffd490'
      g.fillText(stamp, 128, 204)
      this.stamp.value.needsUpdate = true
    }
  }
  restoreShadows() {
    if (this.previous) Object.assign(this.w.renderer.shadowMap, this.previous)
    this.previous = null
  }
  dispose() {
    this.closed = true
    this.restoreShadows()
    delete this.scene.userData.terminalSun
    this.shadow?.dispose()
    releaseTextures(this.textures)
  }
}
