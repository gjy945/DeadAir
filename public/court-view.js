import * as T from './vendor/three.module.min.js'
import { TerrainView } from './terrain-view.js'
import { matchOutput } from './optics.js'
import { contactShade } from './grounding.js'
import { importedEnemy } from './cast.js'
import { label } from './props.js'
import { C, point, haunted, hour, phone, floorNo, near, central, table, withinCourt, names } from './court.js'
import { paint, courtLight } from './court-surfaces.js'
const PI = Math.PI
const catalog =
  'plaster-window-lining-2-m white-roller-blind wooden-venetian-blind abandoned-hospital-gurney wooden-interior-door lying-book-stack celadon-bud-vase covered-drain-channel-2-m framed-mountain-photo framed-seascape-photo oak-trestle-table hotel-corridor-wall-lamp white-light-switch wall-exhaust-fan louvred-wall-vent potted-aspidistra abandoned-instrument-trolley torn-hospital-privacy-screen paint-tray laundry-basket'.split(
    ' ',
  )
const props =
  'vintage_video_camera vintage_telephone_wall_clock cassette_player wheelchair_01 drawer_cabinet painted_wooden_bench medical_box security_camera_01'.split(
    ' ',
  )
const dir = (r, d) => [Math.sin(r) * d, Math.cos(r) * d]
const calc = (o, x, z) => [
  o.x + Math.cos(o.rot) * x + Math.sin(o.rot) * z,
  o.z - Math.sin(o.rot) * x + Math.cos(o.rot) * z,
]
const metal = (color, roughness = 0.48, metalness = 0.59) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
const light = (c, k = 1) => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k })
export class CourtView extends TerrainView {
  async build() {
    const skies = await this.loadAssets(
      'court',
      catalog,
      ['high', 'low'],
      ['white', 'damp', 'moss', 'path', 'rim', 'rain', 'wood', 'ward'],
      {
        ...Object.fromEntries(props.map((k) => [k, 'models'])),
        'wall-clock': 'town',
        'camera-tripod': 'desert',
      },
    )
    if (!skies) return
    this.daylight()
    this.scene.fog = new T.FogExp2(0xa3b1b4, 0.0052)
    this.scene.background = skies[0]
    this.scene.backgroundIntensity = 0.59
    this.scene.environment = skies[1]
    this.redLight = { value: 0 }
    this.mat = {
      wall: paint(this, 'white', 2.08),
      stain: paint(this, 'damp', 2.43, 0xdbd5bb),
      moss: paint(this, 'moss', 2.19, 0xa6ab8c),
      path: paint(this, 'path', 3.67, 0xe1ddd5, 0.68),
      rim: paint(this, 'rim', 2.6, 0x929880),
      wood: paint(this, 'wood', 1.54, 0xbc9269, 0.75),
      hospital: paint(this, 'white', 1.43, 0xcbd1c8, 1, true),
      lino: paint(this, 'ward', 3.37, 0xc4cdcd, 0.58, true),
      ceiling: paint(this, 'white', 2.1, 0xacb8b9, 1, true),
      steel: metal(0x646767),
      bronze: metal(0x44382a),
      black: metal(0x222724, 0.68, 0.21),
      lamp: light(0xe4f2ef, 2.5),
      glass: new T.MeshPhysicalMaterial({
        color: 0x729293,
        roughness: 0.087,
        metalness: 0.58,
        opacity: 0.31,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      sash: metal(0x6c6356, 0.39, 0.68),
      dark: metal(0x1e2125, 0.88, 0.04),
      lit: light(0xb19364, 0.31),
      ...Object.fromEntries(
        [0x6c8a82, 0xb89976, 0x637780, 0x70978f, 0x995b50, 0x617973, 0x686675, 0x707480].map((t, i) => [
          'tone' + i,
          paint(this, 'rain', 3.71, t, 0.85, true),
        ]),
      ),
    }
    this.map = this.w.map
    this.marks = []
    this.batches = new Map()
    this.cube = new T.BoxGeometry(1, 1, 1)
    this.exterior()
    this.wards()
    this.fixtures()
    this.finishBatches()
    // Capture the actual opposite walls and both bridges once. Keep moving characters out of the probe.
    this.probe = new T.WebGLCubeRenderTarget(512, {
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    })
    const lens = new T.CubeCamera(0.25, 110, this.probe)
    lens.position.set(C, 12, C + 1)
    courtLight(this, this.map.spawn, 0)
    try {
      lens.update(this.w.renderer, this.scene)
    } finally {
      this.restoreShadows()
      this.previous = null
    }
    this.mat.glass.envMap = this.probe.texture
    this.mat.glass.envMapIntensity = 1.55
    this.mat.glass.needsUpdate = true
    this.shades = Array.from({ length: 5 }, () => this.figure())
    this.apparitions = Array.from({ length: 7 }, () => this.figure())
    this.lamps = Array.from({ length: 4 }, () => {
      const l = new T.PointLight(0xf6fff9, 0, 10, 2)
      this.root.add(l)
      return l
    })
    matchOutput(this.root)
  }
  dispose() {
    this.probe?.dispose()
    super.dispose()
  }
  figure() {
    const a = importedEnemy(this.map)
    a.root.traverse((o) => {
      if (o.isMesh) {
        o.material.color?.setHex(0x211e1b)
        o.material.roughness = 0.91
        o.material.emissive?.setHex(0)
        o.material.envMapIntensity = 0.16
      }
    })
    this.root.add(a.root)
    a.root.visible = false
    return a
  }
  add(key, x, y, z, rot = 0, w = 1, h = w, d = w, layer = -1) {
    const code = key + '/' + layer
    if (!this.batches.has(code)) this.batches.set(code, { key, layer, poses: [] })
    const mat = new T.Matrix4().makeRotationY(rot)
    mat.scale(new T.Vector3(w, h, d))
    mat.setPosition(x, y, z)
    this.batches.get(code).poses.push(mat)
  }
  box(key, x, y, z, w, h, d, r = 0, f = -1) {
    this.add(key, x, y, z, r, w, h, d, f)
  }
  finishBatches() {
    this.levels = Array.from({ length: 8 }, () => new T.Group())
    for (const a of this.levels) this.root.add(a)
    for (const [text, x, y, z, w, h, r, f] of this.marks)
      label(text, x, y, z, w, h, r, 0xddd7b6, 0x354e4b, this.levels[f])
    for (const { key, layer, poses } of this.batches.values()) {
      const apply = (geo, mat, base) => {
        const mesh = new T.InstancedMesh(geo, mat, poses.length),
          tmp = new T.Matrix4()
        poses.forEach((a, i) => mesh.setMatrixAt(i, base ? tmp.multiplyMatrices(a, base) : a))
        mesh.castShadow = key !== 'glass' && key !== 'lamp'
        mesh.receiveShadow = true
        mesh.computeBoundingSphere()
        ;(this.levels[layer] || this.root).add(mesh)
      }
      if (this.mat[key]) apply(this.cube, this.mat[key])
      else {
        const a = this.assets[key]
        if (!a) throw Error('素材缺失 ' + key)
        a.updateMatrixWorld(true)
        a.traverse((o) => {
          if (o.isMesh) apply(o.geometry, o.material, o.matrixWorld)
        })
      }
    }
    this.batches.clear()
  }
  fixed(name, o, w, h, d, off = 0, rot = o.rot || 0) {
    const a = this.put(name, o.x, o.baseY + off, o.z, rot)
    const size = new T.Box3().setFromObject(a, true).getSize(new T.Vector3())
    const side = Math.abs(Math.sin(rot)) > 0.7
    a.scale.set(w / (side ? size.z : size.x), h / size.y, d / (side ? size.x : size.z))
    return a
  }
  exterior() {
    const block = (...p) => this.box(...p)
    block('moss', C, -0.148, C, 52.2, 0.27, 52.2)
    const ring = []
    for (let i = 0; i < 5; i++) {
      const t = (i * 2 * PI) / 5
      ring.push(point(Math.sin(t) * 16, -Math.cos(t) * 16))
    }
    for (let i = 0; i < 5; i++) {
      const a = ring[i],
        b = ring[(i + 1) % 5],
        r = Math.atan2(b.x - a.x, b.z - a.z)
      const x = (a.x + b.x) / 2,
        z = (a.z + b.z) / 2,
        len = Math.hypot(b.x - a.x, b.z - a.z)
      block('path', x, -0.071 + i * 0.0006, z, 2.76, 0.16, len + 1.95, r)
      for (const k of [-1, 1])
        block(
          'rim',
          x + Math.cos(r) * k * 1.42,
          -0.05,
          z - Math.sin(r) * k * 1.42,
          0.16,
          0.15,
          len + k * 1.76,
          r,
        )
    }
    for (let i = 0; i < 4; i++) {
      const rot = (i * PI) / 2
      const at = (u, v) => calc({ x: C, z: C, rot }, u, v)
      const [x, z] = at(0, 12.8)
      block('path', x, -0.057 + i * 0.001, z, 2.66, 0.15, 26, rot)
      const [xx, zz] = at(0, 23)
      block('path', xx, -0.086, zz, 46, 0.17, 3.84, rot)
      for (let j = -12; j < 12; j++) {
        const [u, v] = at(j * 2 + 1, 25.13)
        this.add('covered-drain-channel-2-m', u, -0.345, v, rot)
      }
    }
    const circle = new T.Mesh(new T.CylinderGeometry(2.45, 2.47, 0.21, 96), this.mat.wood)
    circle.position.set(C, -0.054, C)
    circle.receiveShadow = true
    this.root.add(circle)
    for (let i = -6; i <= 6; i++)
      block('bronze', C + i * 0.35, 0.052, C, 0.013, 0.003, Math.sqrt(5.96 - (i * 0.35) ** 2) * 2)
    this.hands = []
    this.dial(central, 0, true)
    this.put('oak-trestle-table', table.x, 0, table.z, 0.04)
    this.put('lying-book-stack', table.x - 0.86, 0.769, table.z, 0.17, 1.38)
    this.put('celadon-bud-vase', table.x + 0.68, 0.772, table.z, 0.6, 2)
    this.put('framed-mountain-photo', table.x + 0.22, 0.775, table.z - 0.15, -0.32)
    this.fixed('cassette_player', table, 0.42, 0.21, 0.21, 0.77, PI)
    contactShade(this.root, table.x, 0.016, table.z, 3.78, 1.4, 0.55, 0.04, true)
    this.entrances = []
    this.curtain = this.put('white-roller-blind', C, 23.1, C + 25.45, PI, 1.76, 0.001, 1)
    for (let k = 0; k < 34; k++) {
      const a = k * 2.399,
        d = 18.5 + 1.33 * Math.sin(2.37 * k),
        x = Math.cos(a) * d,
        z = Math.sin(a) * d
      if (Math.min(Math.abs(x), Math.abs(z)) < 2.8 || (x > 12 && z > 10)) continue
      this.add('potted-aspidistra', C + x, -0.104, C + z, a, 0.32, 0.34, 0.32)
      contactShade(this.root, C + x, 0.013, C + z, 0.38, 0.42, 0.55, a, true)
    }
    for (let side = 0; side < 4; side++) {
      const anchor = { x: C, z: C, rot: (-side * PI) / 2 },
        r = anchor.rot
      const at = (u, v) => calc(anchor, u, v)
      const wall = (key, u, y, v, w, h, d) => {
        const [x, z] = at(u, v)
        block(key, x, y, z, w, h, d, r)
      }
      for (let f = 0; f < 8; f++) {
        const y = f * 4
        let prev = -26.15
        for (const u of [-20, -12, 0, 12, 20]) {
          const [x, z] = at(u, -26)
          const portal =
            (f === 0 && side === 2 && u === 12) ||
            ((side === 1 || side === 3) &&
              ((f === 2 && Math.round(z - C) === 12) || (f === 5 && Math.round(z - C) === -12)))
          const wide = portal ? (f === 0 ? 1.12 : 1.78) : 1.8
          const a = u - wide
          wall('wall', (a + prev) / 2, y + 2, -26.17, a - prev + 0.004, 4, 0.32)
          prev = u + wide
          if (portal) {
            wall('wall', u, y + 3.55, -26.17, 2 * wide, 0.9, 0.32)
            for (const sign of [-1, 1]) wall('bronze', u + sign * wide, y + 1.54, -25.977, 0.094, 3.08, 0.22)
            continue
          }
          const original = f === 0 && side === 2 && u === 0,
            exit = f === 7 && side === 2 && u === -12
          const special = original || exit
          wall('wall', u, y + 0.34, -26.17, 3.61, 0.68, 0.32)
          wall('wall', u, y + 3.59, -26.17, 3.61, 0.82, 0.32)
          this.add('plaster-window-lining-2-m', x, y + 0.13, z, r, 1.81, 1.23, 1.4)
          for (const sign of [-1, 1]) {
            wall('wall', u + sign * 1.42, y + 1.948, -25.894, 0.77, 2.94, 0.104)
            wall('sash', u + sign * 1.035, y + 1.94, -25.81, 0.082, 2.55, 0.152)
          }
          wall('wall', u, y + 3.313, -25.893, 3.61, 0.42, 0.107)
          wall('sash', u, y + 3.209, -25.73, 2.31, 0.083, 0.38)
          wall('sash', u, y + 1.91, -26.09, 2.08, 2.54, 0.15)
          wall((f * 7 + u + side) % 5 === 1 ? 'lit' : 'dark', u, y + 1.94, -26, 1.96, 2.43, 0.11)
          if (special) {
            const pane = new T.Mesh(
              new T.PlaneGeometry(2.01, 2.46),
              new T.MeshBasicMaterial({ map: this.scene.background, color: 0xe3e7ec }),
            )
            const [px, pz] = at(u, -25.93)
            pane.position.set(px, y + 1.93, pz)
            pane.rotation.y = r
            this.root.add(pane)
            this.entrances.push(pane)
          } else {
            const [a, b] = at(u, -25.94)
            const drop = 0.33 + 1.86 * (0.5 + 0.5 * Math.sin(1.74 * u + 2.19 * side + f * 8.5))
            const slatted = (u + side * 7 + f) % 3 !== 0
            this.add(
              slatted ? 'wooden-venetian-blind' : 'white-roller-blind',
              a,
              y + 3.09 - drop,
              b,
              r,
              slatted ? 1.54 : 1.63,
              drop / (slatted ? 1.37 : 1.115),
              0.65,
            )
          }
          if (exit) {
            const panel = new T.Mesh(
              new T.PlaneGeometry(2.21, 2.51),
              new T.MeshBasicMaterial({ map: this.scene.background, side: T.DoubleSide }),
            )
            panel.position.set(x, y + 1.88, z + 0.405)
            this.root.add(panel)
            this.returnPane = panel
          }
          wall('glass', u, y + 1.92, -25.83, 2.01, 2.47, 0.019)
          for (const du of [-1, 0, 1]) wall('sash', u + du, y + 1.94, -25.805, 0.045, 2.47, 0.07)
          wall('sash', u, y + 2.56, -25.79, 2.08, 0.06, 0.075)
          wall('stain', u, y + 0.67, -25.86, 2.31, 0.087, 0.53)
          for (const k of [-1, 1]) wall('stain', u + k * 0.92, y + 0.38, -25.993, 0.115, 0.55, 0.018)
        }
        wall('wall', (26.15 + prev) / 2, y + 2, -26.17, 26.15 - prev, 4, 0.32)
        wall('sash', 0, y + 3.95, -25.992, 52, 0.072, 0.17)
        for (const pillar of [-25.75, -16, -5.5, 16, 25.75]) {
          wall('wall', pillar, y + 2, -25.79, 0.51, 4, 0.49)
          wall('stain', pillar, y + 0.25, -25.79, 0.54, 0.49, 0.5)
          wall('sash', pillar, y + 3.94, -25.79, 0.56, 0.075, 0.55)
        }
        for (const du of [-24, 7]) {
          wall('steel', du, y + 2, -25.76, 0.122, 4, 0.14)
          for (const h of [0.34, 3.21]) wall('bronze', du, y + h, -25.75, 0.23, 0.074, 0.23)
        }
        if (f % 2 === side % 2) {
          const [x, z] = at(-6, -25.8)
          this.add('wall-exhaust-fan', x, y + 2.37, z, r, 1.08)
        }
      }
      wall('sash', 0, 32, -26.04, 52.45, 0.25, 0.78)
      if (side !== 2) wall('stain', 0, 0.16, -25.91, 52, 0.32, 0.16)
      else {
        wall('stain', -7.58, 0.16, -25.91, 36.84, 0.32, 0.16)
        wall('stain', 19.56, 0.16, -25.91, 12.88, 0.32, 0.16)
      }
    }
    const d = this.map.doors[0]
    this.hinge = new T.Group()
    this.root.add(this.hinge)
    this.hinge.position.set(d.x - 1.09, 0, d.z)
    const leaf = this.put('wooden-interior-door', 1.09, 0, 0, PI, 2.05, 1.41, 1)
    leaf.traverse((o) => {
      if (o.isMesh && o.material.name.toLowerCase().includes('wood')) o.material = this.mat.wood
    })
    this.hinge.add(leaf)
    for (const sign of [-1, 1]) {
      const bar = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.55, 18), this.mat.steel)
      bar.position.set(1.88, 1.4, sign * 0.19)
      this.hinge.add(bar)
      for (const h of [1.18, 1.62]) {
        const stud = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.19, 16), this.mat.steel)
        stud.position.set(1.88, h, sign * 0.107)
        stud.rotation.x = PI / 2
        this.hinge.add(stud)
      }
    }
    for (const b of this.map.bridges) {
      const { x, z, baseY: y } = b
      block('lino', x, y - 0.14, z, 52.35, 0.28, 3.5)
      for (const side of [-1, 1]) {
        block('steel', x, y - 0.19, z + 1.71 * side, 52.4, 0.33, 0.14)
        block('glass', x, y + 0.54, z + 1.71 * side, 52.4, 1.08, 0.04)
        block('sash', x, y + 1.11, z + 1.71 * side, 52.4, 0.085, 0.085)
        for (let k = -13; k <= 13; k++)
          block('steel', x + 2 * k, y + 0.56, z + 1.71 * side, 0.056, 1.14, 0.065)
      }
    }
  }
  wards() {
    this.redTubes = light(0xf4eedc, 1.9)
    this.mat.tubes = this.redTubes
    this.bulbs = []
    const map = this.map
    for (const floor of map.floors) {
      const { f } = floor,
        y = f * 4,
        tone = 'tone' + f
      for (const o of floor.cells.values()) {
        const { x, z, i, j } = o
        this.box('lino', x, y - 0.095, z, 4, 0.19, 4, 0, f)
        this.box('ceiling', x, y + 3.852, z, 4, 0.22, 4, 0, f)
        const odd = (i + j) % 2
        if (odd) {
          const sideways = o.edges.some(([a]) => a === 0)
          const r = sideways ? PI / 2 : 0
          this.box('steel', x, y + 3.71, z, 0.64, 0.092, 1.74, r, f)
          for (const k of [-1, 1])
            this.box(
              f === 4 && Math.hypot(x - C, z - C + 96) < 16 ? 'tubes' : 'lamp',
              x + Math.cos(r) * k * 0.123,
              y + 3.65,
              z - Math.sin(r) * k * 0.123,
              0.076,
              0.048,
              1.54,
              r,
              f,
            )
          this.bulbs.push({ x, z, baseY: y })
        }
        for (const [di, dj] of o.edges) {
          const r = Math.atan2(-di, -dj)
          const layer = (name, sy, h, d, offset) =>
            this.box(name, x + di * offset, y + sy, z + dj * offset, 4.018, h, d, r, f)
          layer('hospital', 2.47, 3.025, 0.139, 1.976)
          layer(tone, 0.573, 1.146, 0.146, 1.972)
          layer('steel', 0.08, 0.157, 0.19, 1.94)
          layer('wood', 1.127, 0.072, 0.213, 1.921)
          layer('sash', 3.644, 0.102, 0.16, 1.961)
          const hash = Math.abs(i * 23 + j * 31 + f * 13 + di * 3 + dj * 5)
          if (hash % 19 === 5)
            this.add('louvred-wall-vent', x + di * 1.82, y + 2.52, z + dj * 1.82, r, 1, 1, 1, f)
          if (hash % 17 === 3)
            this.add('hotel-corridor-wall-lamp', x + di * 1.72, y + 2.04, z + dj * 1.72, r, 1, 1, 1, f)
          if (hash % 5 === 1) this.box('steel', x + di * 1.67, y + 3.26, z + dj * 1.67, 4, 0.085, 0.09, r, f)
          if (hash % 7 === 0)
            this.add('framed-mountain-photo', x + di * 1.88, y + 1.41, z + dj * 1.88, r, 2.3, 2.3, 1.6, f)
          if (hash % 11 === 5)
            this.add('framed-seascape-photo', x + di * 1.88, y + 1.42, z + dj * 1.88, r, 1.82, 1.82, 1.5, f)
        }
      }
      if (floor.cut) {
        for (const c of floor.cut.cut.slice(1, -1)) {
          this.box('wood', c.x, y + 0.001, c.z, 1.14, 0.012, 4.01, floor.cut.rot + PI / 2, f)
          for (const s of [-1, 1]) {
            const [a, b] = calc({ ...c, rot: floor.cut.rot }, 0, s * 1.62)
            this.box('sash', a, y + 3.22, b, 4.01, 0.095, 0.09, floor.cut.rot, f)
          }
        }
      }
      for (const [index, w] of floor.wings.entries()) {
        for (let j = w.begin + 3; j < w.end - 2; j += 7) {
          const a = floor.route[j],
            b = floor.route[j + 1],
            r = Math.atan2(b.x - a.x, b.z - a.z)
          this.box('hospital', a.x, y + 3.49, a.z, 4.02, 0.48, 0.22, r, f)
          for (const k of [-1, 1]) {
            const [x, z] = calc({ ...a, rot: r }, k * 1.82, 0)
            this.box(tone, x, y + 1.58, z, 0.18, 3.18, 0.22, r, f)
          }
          const [x, z] = calc({ ...a, rot: r }, 1.14, 0.28)
          if ((index + j + f) % 4 === 0) this.add('security_camera_01', x, y + 2.66, z, r, 1, 1, 1, f)
        }
      }
      for (const o of floor.clutter) {
        this.add(o.asset, o.x, y, o.z, o.rot, 1, 1, 1, f)
        if (o.asset === 'abandoned-instrument-trolley')
          this.add('lying-book-stack', o.x, y + 0.95, o.z, o.rot + 0.15, 1.2, 1.2, 1.2, f)
        contactShade(this.root, o.x, y + 0.017, o.z, 1.42, 1.07, 0.44, o.rot, true)
      }
      for (const [k, o] of floor.props.entries()) {
        const j = (k + f * 3) % 6
        const asset = [
          'torn-hospital-privacy-screen',
          'potted-aspidistra',
          'abandoned-hospital-gurney',
          'laundry-basket',
          'abandoned-instrument-trolley',
          'painted_wooden_bench',
        ][j]
        this.add(asset, o.x, y, o.z, o.rot + 0.11 * Math.sin(k + f), 1, 1, 1, f)
        if (j === 4) this.add('lying-book-stack', o.x, y + 0.95, o.z, o.rot, 1.1, 1.1, 1.1, f)
      }
      for (const room of floor.rooms) {
        const { rot, side } = room
        const set = (name, u, v, r = 0, off = 0, k = 1) => {
          const [x, z] = calc(room, u, v)
          this.add(name, x, y + off, z, rot + r, k, k, k, f)
        }
        const detail = (side * 5 + f) % 4
        const [sx, sz] = calc(room, 0, -(f % 2 ? 5.78 : 1.78))
        this.marks.push([
          String(f + 1) + 'F  ' + ['西', '北', '东'][side],
          sx,
          y + 2.83,
          sz,
          1.43,
          0.49,
          rot,
          f,
        ])
        for (const x of [-12.8, 12.8]) {
          const [a, b] = calc(room, x, 2.42)
          this.box('hospital', a, y + 1.87, b, 0.56, 3.74, 0.56, rot, f)
          this.box(tone, a, y + 0.55, b, 0.58, 1.1, 0.58, rot, f)
        }
        set('potted-aspidistra', -11, 0.36, 0.21, 0, 1.34)
        set('wall-exhaust-fan', -8, -(f % 2 ? 5.77 : 1.77), 0, 2.42)
        if (detail === 0) {
          set('torn-hospital-privacy-screen', -6, -0.53, -0.35)
          set('abandoned-hospital-gurney', -8.5, 0.22, PI / 2)
          set('abandoned-instrument-trolley', -10, 0.92)
          set('laundry-basket', 7, 1.2)
        } else if (detail === 1) {
          set('painted_wooden_bench', -6, -0.65)
          set('painted_wooden_bench', -9, -0.65)
          set('wheelchair_01', 8, 0.5, -0.34)
        } else if (detail === 2) {
          set('abandoned-instrument-trolley', 7.4, 0)
          set('medical_box', 7.4, 0, 0, 0.95, 0.6)
          set('laundry-basket', -10, 0.83, 0.4)
          set('torn-hospital-privacy-screen', -8, -0.3, 0.17)
        } else {
          set('potted-aspidistra', -5, -1)
          set('potted-aspidistra', 8, -1, 0.65)
          set('drawer_cabinet', -8, -0.4)
          set('wheelchair_01', -7, 0.9, -1.02)
        }
      }
    }
    for (let f = 0; f < 7; f++) {
      const y = f * 4
      for (let j = 0; j < 24; j++) {
        const x = C + 5.75 - 0.5 * j
        this.box('lino', x, y + (j + 0.5) / 6 - 0.125, C + 28.16, 0.5, 0.25, 3.57)
        this.box('bronze', x + 0.22, y + (j + 0.5) / 6, C + 28.16, 0.052, 0.014, 3.57)
      }
      this.box('hospital', C, y + 2, C + 30, 12, 4, 0.14)
      for (const side of [-1, 1]) {
        const handrail = new T.Mesh(new T.CylinderGeometry(0.043, 0.043, 12.65, 16), this.mat.bronze)
        handrail.position.set(C, y + 3, C + 28.11 + side * 1.62)
        handrail.rotation.z = Math.atan(3)
        handrail.castShadow = true
        this.root.add(handrail)
        for (let j = -5; j <= 5; j += 2)
          this.box('steel', C + j, y + 2.46 - j / 3, C + 28.11 + side * 1.62, 0.037, 1.06, 0.037)
      }
      this.marks.push([String(f + 2) + 'F  ↑', C - 7.94, y + 5.93, C + 29.86, 1.48, 0.62, PI, f + 1])
      for (let k = -1; k < 2; k++) this.add('hotel-corridor-wall-lamp', C + k * 4, y + 2.09, C + 29.75, PI, 1)
    }
    this.marks.push(['住院部', C - 14.64, 1.96, C + 25.78, 1.32, 0.46, PI, 0])
    this.box('ceiling', C, 31.86, C + 28, 12, 0.2, 4)
    this.box('hospital', C, 30, C + 30, 12, 4, 0.14)
    for (const o of map.wardWindows) {
      const [x, z] = calc(o, 0, 0.19)
      this.box('bronze', x, o.baseY + 1.78, z, 2.47, 2.47, 0.08, o.rot, o.f)
      const [a, b] = calc(o, 0, 0.24)
      this.box('dark', a, o.baseY + 1.77, b, 2.32, 2.36, 0.05, o.rot, o.f)
      const [c, d] = calc(o, 0, 0.33)
      this.box('glass', c, o.baseY + 1.77, d, 2.35, 2.36, 0.028, o.rot, o.f)
      this.add('white-roller-blind', c, o.baseY + 2.41, d, o.rot, 2.04, 0.49, 0.97, o.f)
    }
  }
  dial(o, r, floor = false) {
    const group = new T.Group()
    this.root.add(group)
    group.position.set(o.x, o.baseY + (floor ? 0.114 : 1.78), o.z)
    group.rotation.set(floor ? -PI / 2 : 0, r, 0, 'YXZ')
    group.scale.setScalar(floor ? 1.8 : 0.55)
    const face = new T.Mesh(new T.CylinderGeometry(0.85, 0.88, 0.063, 64), this.mat.wood)
    face.rotation.x = PI / 2
    group.add(face)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      const mark = new T.Mesh(this.cube, this.mat.black)
      group.add(mark)
      mark.position.set(0.72 * Math.sin(a), 0.72 * Math.cos(a), 0.044)
      mark.rotation.z = -a
      mark.scale.set(i % 3 ? 0.035 : 0.073, 0.17, 0.022)
    }
    const hand = new T.Group()
    group.add(hand)
    const needle = new T.Mesh(this.cube, this.mat.black)
    needle.scale.set(0.089, 0.66, 0.055)
    needle.position.set(0, 0.22, 0.079)
    hand.add(needle)
    this.hands.push(hand)
  }
  fixtures() {
    const m = this.map
    this.prints = []
    this.switches = []
    this.phones = []
    for (const o of m.items) {
      const { x, z, rot: r, baseY: y } = o
      const surface = (off = 0.77) => this.put('oak-trestle-table', x, y, z, r, 0.74, off / 0.766, 0.96)
      const panel = () => {
        const [a, b] = calc(o, 0, -0.21)
        this.box('wood', a, y + 1.29, b, 2.62, 2.57, 0.24, r)
        this.box('sash', a, y + 2.57, b, 2.78, 0.07, 0.34, r)
        this.box('bronze', a, y + 0.115, b, 2.7, 0.23, 0.38, r)
        for (const k of [-1, 1]) {
          const [u, v] = calc(o, k * 1.28, -0.145)
          this.box('bronze', u, y + 1.29, v, 0.065, 2.56, 0.36, r)
          const [sx, sz] = calc(o, k * 1.13, 0.04)
          this.box('wood', sx, y + 0.425, sz, 0.094, 0.85, 0.63, r)
        }
        const [u, v] = calc(o, 0, 0.132)
        this.box('wood', u, y + 0.865, v, 2.56, 0.092, 0.65, r)
        this.box('bronze', u, y + 0.815, v, 2.56, 0.032, 0.65, r)
        contactShade(this.root, x, y + 0.018, z, 3.34, 1.19, 0.56, r, true)
        const [mx, mz] = calc(o, 0.82, 0.15)
        if (o.action === 'phone') this.put('lying-book-stack', mx, y + 0.916, mz, r + 0.19, 1.22)
        if (o.action === 'switch') this.box('steel', x, y + 1.374, z - 0.054, 0.35, 0.36, 0.073)
        const [a1, b1] = calc(o, 0, -0.036)
        this.box(o.action === 'switch' ? 'tubes' : 'lamp', a1, y + 2.45, b1, 0.78, 0.036, 0.13, r)
      }
      switch (o.action) {
        case 'camera':
          this.cameraProp = this.fixed('vintage_video_camera', o, 0.54, 0.32, 0.44, 0.04, -0.44)
          contactShade(this.root, x, 0.022, z, 0.68, 0.53, 0.65, 0.42, true)
          break
        case 'tape':
          surface()
          this.fixed('cassette_player', o, 0.49, 0.24, 0.28, 0.77)
          this.put('lying-book-stack', x, y + 0.77, z - 0.65, 0.2, 1.7)
          break
        case 'phone':
          panel()
          this.fixed('vintage_telephone_wall_clock', o, 0.67, 0.84, 0.24, 1.02)
          this.phones.push(this.dot(o, 2.03))
          break
        case 'clock':
        case 'expose':
          this.fixed(
            'camera-tripod',
            { ...o, x: x + 0.8, z: z + (o.action === 'clock' ? -1 : 1) },
            0.61,
            1.4,
            0.66,
          )
          break
        case 'dial':
          panel()
          this.dial(o, r)
          break
        case 'cart':
          this.bed = this.put('abandoned-hospital-gurney', x, y, z, PI / 2)
          break
        case 'switch':
          panel()
          this.put('white-light-switch', x, y + 1.27, z, 0, 2.3)
          this.switches.push(this.dot(o, 1.83))
          break
        case 'bath':
          surface()
          this.put('paint-tray', x, y + 0.77, z, 0.1, 1.67)
          break
        case 'print': {
          panel()
          const a = this.put(
            o.k ? 'framed-seascape-photo' : 'framed-mountain-photo',
            x,
            y + (o.k === 2 ? 1.96 : 1.06),
            z,
            r,
            o.k ? 2.93 : 2.1,
          )
          if (o.k === 2) a.rotateZ(PI)
          this.prints.push(a)
          break
        }
        case 'project':
          surface()
          this.fixed('vintage_video_camera', o, 0.52, 0.34, 0.47, 0.77)
          this.put('lying-book-stack', x + 0.71, y + 0.77, z, 0.32, 1.38)
          break
      }
    }
  }
  dot(o, h) {
    const a = new T.Mesh(new T.SphereGeometry(0.048, 16, 12), light(0xfbe1a0, 1.1))
    a.position.set(o.x, o.baseY + h, o.z + 0.055)
    this.root.add(a)
    return a
  }
  frame(p, s, t, dt = 1 / 30) {
    if (!this.shadow) return
    const q = s.court || { time: t, shades: [], changes: [], lights: 5, cart: -1, dial: 12, expiry: 155 }
    courtLight(this, p, q.time)
    const f = floorNo(p)
    this.levels.forEach(
      (g, i) => (g.visible = Math.abs(i - f) <= 1 || Math.max(Math.abs(p.x - C), Math.abs(p.z - C)) < 32),
    )
    this.redTubes.emissive.setHex(q.lights ? 0xeafaff : 0xe31909)
    this.redTubes.color.copy(this.redTubes.emissive)
    this.redLight.value = q.lights ? 0 : 1
    this.cameraProp.visible = !s.done?.length
    this.hinge.rotation.y = T.MathUtils.damp(this.hinge.rotation.y, q.open ? -PI * 0.5 : 0, 9, dt)
    this.curtain.scale.y = 0.01 + 2.14 * (q.blind || 0)
    this.curtain.position.y = 23.1 - 1.115 * this.curtain.scale.y
    this.entrances[0].visible = q.time < q.expiry
    this.entrances[1].visible = this.returnPane.visible = !!s.open
    this.hands[0].rotation.z = (-hour(s.nonce) * PI) / 6
    this.hands[1].rotation.z = (-q.dial * PI) / 6
    this.phones.forEach(
      (o, k) => (o.visible = s.done?.length === 3 && phone(s.nonce) === k && q.time % 1.4 < 0.63),
    )
    this.switches.forEach((o, k) => (o.visible = !!(q.lights & (1 << k))))
    const start = this.map.items.find((o) => o.action === 'cart')
    this.bed.position.x = start.x - 22 * Math.max(0, q.cart)
    for (let i = 0; i < this.shades.length; i++) {
      const a = q.shades[i],
        m = this.shades[i]
      m.root.visible = !!a && a.f === f
      if (!m.root.visible) continue
      m.root.position.set(a.x, a.baseY, a.z)
      m.root.rotation.y = a.yaw
      m.update(a, t, dt)
    }
    const visible = withinCourt(p)
      ? this.map.windows.filter((o) => haunted(this.map, o, q.changes) && near(p, o, 42))
      : []
    if (q.blind < 1 && f === 5) visible.push(point(0, 26, 5))
    visible.push(...this.map.wardWindows.filter((o) => near(p, o, 24)))
    visible.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))
    for (let i = 0; i < this.apparitions.length; i++) {
      const a = visible[i],
        m = this.apparitions[i]
      m.root.visible = !!a && f === Math.round(a.baseY / 4)
      if (!m.root.visible) continue
      const r = a.rot ?? PI,
        reach = near(p, a, 1.84) ? p.grasp || 0 : 0
      const paneDepth = this.map.wardWindows[a.id] === a ? 0.291 : 0.11
      const [dx, dz] = dir(r, paneDepth + reach * 0.42)
      m.root.position.set(a.x + dx, a.baseY + 0.69 - reach * 0.49, a.z + dz)
      m.root.scale.set(0.83 + reach * 0.17, 0.91 + reach * 0.09, 0.095 + reach * 0.905)
      m.root.rotation.y = r
      m.update({ ...a, reach }, t, dt)
    }
    const lamps = []
    for (const a of this.bulbs) if (near(p, a, 11)) lamps.push(a)
    const dist = (a) => Math.hypot(p.x - a.x, p.z - a.z)
    lamps.sort((a, b) => dist(a) - dist(b))
    this.lamps.forEach((l, i) => {
      const o = lamps[i]
      l.intensity = 0
      if (!o) return
      l.position.set(o.x, o.baseY + 3.49, o.z)
      const dark = f === 4 && !q.lights && near(o, q.panel || point(0, -96, 4), 16)
      l.color.setHex(dark ? 0xd92312 : 0xe6fff5)
      l.intensity = (dark ? 3.2 : 14.2) * Math.min(1, (11 - dist(o)) * 0.28)
    })
  }
}
