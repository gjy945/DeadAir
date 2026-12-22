import { releaseTextures } from './bitmaps.js'
import * as T from './vendor/three.module.min.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { HDRLoader } from './vendor/HDRLoader.js'
import { matchOutput } from './optics.js'
import { contactShade } from './grounding.js'
import { importedEnemy } from './cast.js'
import { sky } from './town-landscape.js'
import { streetscape, district, overpass } from './city-streets.js'
import { traffic, pole, busX, stops, lines, kiosks, papers, drains, terminus } from './city.js'

const pi = Math.PI
export class CityView {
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
      'anti-slip-manhole-cover apartment-block apartment-room bicycle-parking-set black-steel-street-bollard bus-stop city-bicycle city-litter-bin city-street-lamp city-taxi concrete-planter delivery-van elevated-expressway-straight fire-hydrant glass-bus-shelter housing-facade-window korean-apartment-tower newsstand-kiosk non-step-city-bus noodle-kiosk office-tower pedestrian-guardrail-straight pencil-building street-gully-grate traffic-cone traffic-light traffic-signal-mast concrete-utility-pole drink-vending-machine-red ginkgo-tree motor-scooter mailbox-row louvred-wall-vent ac-unit-on-wall-bracket'.split(
        ' ',
      )
    const model = async (name, folder = 'city') => {
      const raw = (await loader.loadAsync('/' + folder + '/' + name + '.glb')).scene
      const box = new T.Box3().setFromObject(raw, true),
        c = box.getCenter(new T.Vector3())
      raw.position.sub(new T.Vector3(c.x, box.min.y, c.z))
      const group = (this.assets[name] = new T.Group())
      group.add(raw)
      raw.traverse((o) => {
        if (!o.isMesh) return
        const m = o.material
        o.castShadow = o.receiveShadow = true
        if (/glass/.test(m.name)) {
          Object.assign(m, {
            transparent: true,
            depthWrite: false,
            opacity: name === 'non-step-city-bus' ? 0.22 : 0.28,
            roughness: 0.095,
            metalness: 0.24,
            side: T.DoubleSide,
            envMapIntensity: 1.65,
          })
          m.color.set(0x93b2b8)
          o.castShadow = false
        } else if (m.isMeshStandardMaterial) {
          m.envMapIntensity = 0.82
          m.emissiveIntensity = 0.14
          if (name === 'office-tower' || name === 'korean-apartment-tower') {
            m.roughness = 0.52
            m.metalness = 0.18
            m.envMapIntensity = 1.12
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
      const t = await tex.loadAsync((file.startsWith('grass') ? '/town/' : '/city/') + file)
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 16
      if (!file.includes('-')) t.colorSpace = T.SRGBColorSpace
      this.textures.add(t)
      this.maps[file.slice(0, -4)] = t
    }
    const [day, hdr] = await Promise.all([
      new HDRLoader().loadAsync('/town/day.hdr'),
      new HDRLoader().loadAsync('/city/sky.hdr'),
      ...catalog.map((k) => model(k)),
      ...['asphalt', 'pier', 'paving', 'grass'].flatMap((k) =>
        ['', '-n', '-arm'].map((a) => texture(k + a + '.jpg')),
      ),
      model('water-tower', 'town'),
      model('industrial_caged_sconce', 'models'),
      model('hazel-shrub-far', 'field'),
      model('grey-alder-far', 'field'),
      model('lombardy-poplar-far', 'field'),
    ])
    this.textures.add(day)
    this.textures.add(hdr)
    if (this.closed) {
      this.dispose()
      return
    }
    hdr.mapping = T.EquirectangularReflectionMapping
    sky(this, day, day)
    this.scene.environment = hdr
    this.scene.fog.color.setHex(0xc2c8c8)
    this.scene.fog.density = 0.00103
    this.scene.environmentIntensity = 0.26
    this.concrete = this.surface('pier')
    this.trims = new T.MeshStandardMaterial({ color: 0x676755, roughness: 0.54, metalness: 0.65 })
    streetscape(this)
    district(this)
    overpass(this)
    this.stations()
    this.dog = importedEnemy(this.w.map)
    this.root.add(this.dog.root)
    this.contact = new T.Group()
    this.root.add(this.contact)
    contactShade(this.contact, 0, 0.012, 0, 1.2, 2, 0.58, 0, true)
    matchOutput(this.root)
    const { key, fill, rim } = this.w
    fill.color.set(0xc3d7f5)
    fill.groundColor.set(0xb09475)
    fill.intensity = 0.73
    rim.color.set(0xc5d7ed)
    rim.intensity = 0.21
    key.castShadow = true
    key.color.set(0xffe3b6)
    key.intensity = 3.28
    this.scene.add(key.target)
    const shadow = (this.shadow = key.shadow)
    shadow.mapSize.set(4096, 4096)
    Object.assign(shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: 1, far: 345 })
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias = 0.028
    shadow.bias = -0.000095
    shadow.radius = 2.65
    this.captureGlass()
  }
  // Capture only the street and its lights. Keep the player, HUD and the sky HDR out of the probe's material list.
  captureGlass() {
    const { renderer, key, fill, rim } = this.w
    const probe = (this.probe = new T.WebGLCubeRenderTarget(256, {
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      colorSpace: T.SRGBColorSpace,
    }))
    const camera = new T.CubeCamera(0.14, 490, probe)
    camera.position.set(150, 1.8, 1554)
    key.position.set(31, 155, 1490)
    key.target.position.set(150, 0, 1554)
    const hidden = this.scene.children.filter(
      (o) => o.visible && ![this.root, key, key.target, fill, rim].includes(o),
    )
    const shadows = renderer.shadowMap.enabled
    try {
      hidden.forEach((o) => (o.visible = false))
      renderer.shadowMap.enabled = false
      camera.update(renderer, this.scene)
    } finally {
      hidden.forEach((o) => (o.visible = true))
      renderer.shadowMap.enabled = shadows
    }
    this.root.traverse((o) => {
      const m = o.material
      if (!m?.isMeshStandardMaterial || !/glass|office|stainless/.test(m.name)) return
      m.envMap = probe.texture
      m.envMapIntensity = /glass/.test(m.name) ? 0.84 : 0.47
      m.needsUpdate = true
    })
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
  sign(x, y, z, yaw, width, height, text) {
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 192
    const g = canvas.getContext('2d')
    g.fillStyle = '#163f40'
    g.fillRect(0, 0, 768, 192)
    g.fillStyle = '#eddfbd'
    g.fillRect(9, 9, 750, 5)
    g.font = 'bold 94px sans-serif'
    g.textAlign = 'center'
    g.fillText(text, 384, 134, 718)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 12
    this.textures.add(map)
    const panel = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshStandardMaterial({ map, roughness: 0.57 }),
    )
    panel.position.set(x, y, z)
    panel.rotation.y = yaw
    panel.receiveShadow = true
    this.root.add(panel)
    return panel
  }
  timetable(x, y, z, yaw) {
    const c = document.createElement('canvas')
    c.width = 480
    c.height = 788
    const g = c.getContext('2d')
    g.fillStyle = '#cec4a2'
    g.fillRect(0, 0, 480, 788)
    g.fillStyle = '#823929'
    g.fillRect(0, 0, 480, 124)
    g.fillStyle = '#e1d9c2'
    g.font = 'bold 63px sans-serif'
    g.fillText('11　市内线', 38, 85)
    g.font = 'bold 34px sans-serif'
    g.fillStyle = '#263524'
    g.fillText('首班  06:10　末班  21:30', 24, 194)
    g.fillRect(46, 244, 8, 328)
    for (const [i, name] of ['市立医院', '东　站', ...lines].entries()) {
      const t = 259 + 78 * i
      g.fillStyle = i ? '#263524' : '#823929'
      g.beginPath()
      g.arc(50, t, 13, 0, Math.PI * 2)
      g.fill()
      g.fillText(name, 84, t + 14)
    }
    g.fillRect(26, 630, 432, 3)
    g.font = '29px sans-serif'
    g.fillText('改线期间请在东站换乘', 33, 685)
    g.fillText('下车请提前按铃', 33, 738)
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 16
    this.textures.add(map)
    const frame = new T.Mesh(
      new T.BoxGeometry(0.81, 1.33, 0.038),
      new T.MeshStandardMaterial({ map, roughness: 0.68 }),
    )
    frame.position.set(x, y, z)
    frame.rotation.y = yaw
    frame.receiveShadow = true
    this.root.add(frame)
  }
  stations() {
    this.put('glass-bus-shelter', 146, 0, 1548)
    this.put('drink-vending-machine-red', 147.3, 0, 1542.55, -0.19)
    this.put('ac-unit-on-wall-bracket', 147.48, 2.3, 1542.37)
    this.put('mailbox-row', 141, 0, 1544, 0.23)
    this.put('motor-scooter', 153, 0, 1547.86, -0.89)
    this.put('concrete-utility-pole', 153.2, 0, 1543.9, pi * 0.5)
    this.put('ginkgo-tree', 139.9, -0.14, 1547, 0.7, 1.12)
    this.put('ginkgo-tree', 159.5, -0.14, 1546.8, 1.4, 1.18)
    for (const [x, z, w, d] of [
      [146, 1548, 6.7, 2.9],
      [150, 1549, 0.72, 0.7],
      [143, 1549, 2.3, 1.6],
      [156, 1545, 4.5, 4.4],
      [147.3, 1542.55, 2.1, 1.8],
      [153, 1547.86, 2.7, 2.1],
      [153.2, 1543.9, 1.2, 1.4],
      [130, 1092, 4.5, 3.7],
      [1549, terminus - 1, 3.5, 5.3],
      ...kiosks.map((x) => [x, 1548.3, 4.7, 3.6]),
    ])
      contactShade(this.root, x, 0.012, z, w, d, 0.57, 0, true)
    this.put('city-litter-bin', 142.97, 0, 1548.55, 0.21)
    this.put('city-bicycle', 143.7, 0, 1549.44, -1.4)
    this.put('bus-stop', 150, 0, 1549, pi)
    this.timetable(147.53, 1.29, 1547.72, 0)
    this.timetable(1549, 1.23, terminus - 3.36, pi)

    this.sign(1220, 11.39, 837.62, 0, 0.52, 0.3, '北 ↑')
    this.sign(150, 2.45, 1549.095, 0, 0.46, 0.26, '11 路')
    this.sign(150, 1.63, 1549.095, 0, 0.45, 0.25, '改　线')
    this.sign(167, 2.7, 1546.45, 0, 2.8, 0.45, '候车室')
    this.sign(146, 2.19, 1548.85, 0, 2.55, 0.48, '市立医院　南门')
    this.put('bicycle-parking-set', 156, 0, 1545, -pi * 0.5)
    this.put('noodle-kiosk', 130, 0, 1092, pi)
    this.put('apartment-room', 167, 0, 1544.3)
    this.put('city-bicycle', 133.2, 0, 1093, 0.5)
    for (const [i, x] of kiosks.entries()) {
      this.put('newsstand-kiosk', x, 0, 1548.3)
      this.sign(x, 2.23, 1549.22, 0, 2.6, 0.53, papers[i] + '　零售')
    }
    this.put('traffic-light', pole[0], 0, pole[1], pi * 0.5)
    this.signal = this.box(
      new T.MeshStandardMaterial({ emissive: 0xbb260a }),
      pole[0],
      2.2,
      pole[1],
      0.6,
      0.17,
      0.6,
    )
    this.towers = [1110, 1290].map((x, i) => {
      const t = this.put('water-tower', x, 0, 650, 0, 4.2)
      const y = new T.Box3().setFromObject(t, true).max.y
      const bulb = new T.Mesh(
        new T.SphereGeometry(2.12, 24, 16),
        new T.MeshBasicMaterial({ color: i ? 0xff9732 : 0x49caff }),
      )
      bulb.position.set(x, y + 0.4, 650)
      this.root.add(bulb)
      return bulb
    })
    this.bus = this.put('non-step-city-bus', busX, 0, terminus, pi)
    this.busSign = this.sign(0, 2.62, 5.37, 0, 1.45, 0.31, '11　 北堤')
    // sign faces the front of the bus in local coordinates.
    this.bus.add(this.busSign)
    this.doors = ['a', 'b'].map((a) => this.bus.getObjectByName('door_front_' + a))
    contactShade(this.bus, 0, 0.014, 0, 4.2, 14, 0.64, 0, true)
    this.put('glass-bus-shelter', 1549, 0, terminus - 1, pi / 2)
    for (const [i, z] of [terminus, ...stops].entries()) {
      this.put('bus-stop', 1549, 0, z - 6, pi * 0.5)
      this.sign(1549.17, 2.54, z - 6, pi * 0.5, 1.65, 0.49, i ? lines[i - 1] : '东站')
      if (i > 1) for (const x of drains) this.put('street-gully-grate', x, -0.337, z + 7)
    }
    this.cars = traffic(0).map((a) => {
      const car = this.put(a.van ? 'delivery-van' : 'city-taxi', a.x, 0, a.z, a.sign > 0 ? 0 : pi)
      contactShade(car, 0, 0.015, 0, 3.8, 7.7, 0.68, 0, true)
      return car
    })
  }
  frame(p, s, t = 0, dt = 0.033, options, lens = this.w.camera) {
    if (!this.shadow) return
    const f = s.city || { clock: 0, z: terminus, dog: { x: 130, z: 1090, yaw: pi }, line: 1, brake: 0 }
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
    key.position.set(x - 119, y + 155, z - 64)
    key.target.position.set(x, y, z)
    this.cull(lens, key)
    this.bus.position.z = f.z
    this.doors.forEach(
      (door, i) =>
        (door.rotation.y = T.MathUtils.damp(door.rotation.y, f.moving ? 0 : (i ? 1 : -1) * 1.45, 9, dt)),
    )
    const a = f.dog,
      model = this.dog.root
    model.position.set(a.x, 0, a.z)
    model.rotation.y = a.yaw
    this.dog.update(a, t, dt)
    this.contact.position.copy(model.position)
    this.contact.rotation.y = a.yaw
    this.towers.forEach((o, i) => {
      o.visible = i + 1 === f.line
      o.scale.setScalar(1 + 0.12 * Math.sin(t * 4.7))
    })
    this.signal.material.emissive.set(f.brake === 1 ? 0x1ee466 : f.brake ? 0xffb330 : 0xbb260a)
    traffic(f.clock).forEach((c, i) => (this.cars[i].position.z = c.z))
  }
  restoreShadows() {
    if (this.previous) Object.assign(this.w.renderer.shadowMap, this.previous)
    this.previous = null
  }
  dispose() {
    this.closed = true
    this.restoreShadows()
    this.shadow?.dispose()
    this.probe?.dispose()
    releaseTextures(this.textures)
  }
}
