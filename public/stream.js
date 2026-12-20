import { fitting } from './fittings.js'
import { mountNote } from './notices.js'
import * as T from './vendor/three.module.min.js'
import { batches } from './surfaces.js'
import { dress, label } from './props.js'
import { terrain } from './terrain.js'
import { CELL, tile, keyOf } from './levels.js'
import { matchOutput } from './optics.js'

// A chunk occupies 20.8 × 20.8 m. The fog reaches full density before the unload boundary.
export class Stream {
  constructor(world) {
    this.world = world
    this.map = world.map
    this.units = new Map()
    this.queue = []
    this.replies = []
    this.workers = []
    this.inflight = new Set()
    this.floors = []
    this.doors = []
    this.bytes = 0
    this.lastI = -1
    this.lastJ = -1
    this.glow = world.glow
    this.notes = new Map()
    for (const sheet of this.map.sheets) {
      const key = keyOf(Math.floor(sheet.i / this.map.stride), Math.floor(sheet.j / this.map.stride))
      if (!this.notes.has(key)) this.notes.set(key, [])
      this.notes.get(key).push(sheet)
    }
    for (let i = 0; i < 2; i++) {
      try {
        const worker = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' })
        const job = { worker, busy: true, key: null }
        worker.onmessage = (e) => {
          job.busy = false
          if (!e.data.ready) this.replies.push(e.data)
          this.dispatch()
        }
        worker.onerror = () => {
          worker.terminate()
          this.workers = this.workers.filter((w) => w !== job)
          this.inflight.delete(job.key)
          this.lastI = -1
        }
        worker.postMessage({ init: this.map.episode })
        this.workers.push(job)
      } catch {
        break
      }
    }
    this.landmarks()
    // 固定器材、纸张和手写纹理只在读带时制作一次，移动时只切换整组可见性。
    this.fixtures = new Map()
    for (const chunk of this.map.chunks.values()) {
      if (chunk.items.length || chunk.gates.length || chunk.features.length || this.notes.has(chunk.key))
        this.prepare(chunk)
    }
  }
  async warm(p) {
    const { world: w } = this
    const t = performance.now()
    // 等待视锥内的近景分块。菜单后的第一帧不应出现未建设的墙洞。
    while (
      w.stream === this &&
      (this.inflight.size || this.queue.length || this.replies.length) &&
      performance.now() - t < 2450
    ) {
      await new Promise((resolve) => setTimeout(resolve, 12))
      if (w.stream !== this) return
      do {
        this.update(p, 0.016, this.map.getStage())
      } while (this.replies.length)
    }
  }
  mountGlow(group, args, fixture) {
    const [x, y, z, color, size, opacity] = args
    const node = new T.Sprite(
      new T.SpriteMaterial({
        map: this.glow,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    node.position.set(x, y, z)
    node.scale.set(size, size * 0.83, 1)
    node.userData.fixture = fixture
    group.add(node)
    return node
  }
  landmarks() {
    const w = this.world
    const group = new T.Group()
    const map = {
      ...this.map,
      paths: [],
      obstacles: this.map.obstacles.filter((o) => o.i < this.map.core.w && o.j < this.map.core.h),
      items: [],
      markers: [],
      landmarks: true,
    }
    const area = { ...w.env, map, lamps: [] }
    map.landmarkObstacles = map.obstacles
    map.obstacles = []
    const b = batches(area, w.tex, w.u, group)
    const { glows } = dress(b, area, group)
    b.finish()
    for (const args of glows) this.mountGlow(group, args, true)
    this.core = group
    matchOutput(group)
    w.scene.add(group)
  }
  shutter(g, group, chunk) {
    const node = new T.Group(),
      shutter = new T.Group()
    const env = this.world.env,
      tex = this.world.tex
    node.position.set(g.x, 0, g.z)
    node.rotation.y = Math.atan2(-g.dx, -g.dz)
    const steel = new T.MeshStandardMaterial({
      color: this.map.idx === 0 ? 0xb9a27c : 0x85877c,
      normalScale: this.map.idx === 0 ? new T.Vector2(0.27, 0.27) : new T.Vector2(1, 1),
      map: tex.rusty_metal_04,
      normalMap: tex['rusty_metal_04-n'],
      metalness: this.map.idx === 0 ? 0.12 : 0.24,
      roughness: 0.71,
    })
    const dark = new T.MeshStandardMaterial({ color: 0x353932, roughness: 0.76, metalness: 0.36 })
    const yellow = new T.MeshStandardMaterial({
      color: this.map.idx === 0 ? 0x95815c : 0xb98632,
      roughness: 0.73,
    })
    const add = (parent, x, y, z, a, b, c, material) => {
      const piece = new T.Mesh(new T.BoxGeometry(a, b, c), material)
      piece.position.set(x, y, z)
      parent.add(piece)
      return piece
    }
    for (const side of [-1, 1]) {
      add(node, side * 1.21, 1.23, 0, 0.18, 2.46, 0.48, dark)
      for (let k = 0; k < 6; k++) add(node, side * 1.21, 0.15 + 0.36 * k, 0, 0.182, 0.143, 0.49, yellow)
      label(
        String(g.no + 1).padStart(2, '0') + '   ' + g.name,
        0,
        2.68,
        side * 0.265,
        1.85,
        0.39,
        side === 1 ? 0 : Math.PI,
        0xede7cd,
        0x253f39,
        node,
        'LEVEL ' + this.map.l.layer.number + '  /  EXT. ' + String(g.no + 1).padStart(2, '0'),
      )
    }
    add(node, 0, (env.h + 2.4) / 2, 0, CELL, env.h - 2.4, 0.51, dark)
    add(shutter, 0, 1.19, 0, 2.42, 2.4, 0.11, steel)
    for (let k = 0; k < 18; k++) add(shutter, 0, k * 0.132 + 0.051, 0, 2.35, 0.021, 0.155, dark)
    add(shutter, 0, 0.08, 0, 2.4, 0.135, 0.2, yellow)
    const lamp = new T.MeshBasicMaterial({ color: 0xe73521 })
    add(node, 0, 2.397, 0, 1.1, 0.058, 0.55, lamp)
    node.add(shutter)
    group.add(node)
    chunk.doors.push({ g, shutter, lamp, initial: true })
  }
  prepare(chunk) {
    const { world: w, map } = this
    const group = new T.Group()
    const unit = { group, glows: [], doors: [], tracked: [] }
    if (chunk.items.length) {
      const itemEnv = {
        ...w.env,
        lamps: [],
        map: { ...map, paths: [], obstacles: [], markers: [], items: chunk.items },
      }
      const items = batches(itemEnv, w.tex, w.u, group)
      const { tracked } = dress(items, itemEnv, group)
      items.finish()
      unit.tracked = tracked
      for (const r of tracked)
        if (r.led) {
          const [x, z] = r.led
          r.dot = new T.Mesh(new T.SphereGeometry(0.028, 12, 8), new T.MeshBasicMaterial({ color: 0xf2c66a }))
          r.dot.position.set(x, r.y, z)
          group.add(r.dot)
          r.halo = this.mountGlow(
            group,
            map.idx === 0 ? [x, r.y, z, 0xffb05a, 0.48, 0.38] : [x, r.y, z, 0xff6621, 0.74, 0.65],
            false,
          )
          unit.glows.push(r.halo)
        }
    }
    for (const g of chunk.gates) this.shutter(g, group, unit)
    unit.effects = chunk.features.map((a) => fitting(w, a, group)).filter(Boolean)
    unit.notes = (this.notes.get(chunk.key) || []).map((spec) => mountNote(w, spec, group))
    matchOutput(group)
    group.traverse((n) => {
      const tex = n.material?.map
      if (tex?.isCanvasTexture) w.renderer.initTexture(tex)
    })
    group.visible = false
    this.fixtures.set(chunk.key, unit)
    w.scene.add(group)
  }
  install(payload) {
    const { world: w, map } = this
    this.inflight.delete(payload.key)
    if (this.units.has(payload.key) || !this.wanted.has(payload.key)) return
    const chunk = map.chunks.get(payload.key),
      group = new T.Group()
    const unit = { chunk, group, glows: [], tracked: [], doors: [], bytes: 0, floors: [] }
    const b = batches(w.env, w.tex, w.u, group)
    const surface = b.finish(payload.data)
    for (const m of surface) if (m.userData.surface === 1) unit.floors.push(m)
    for (const entry of payload.data) for (const a of Object.values(entry)) unit.bytes += a.byteLength
    for (const spec of payload.labels) {
      const [str, x, y, z, width, height, angle, fg, bg, sub, opacity] = spec
      label(str, x, y, z, width, height, angle, fg, bg, group, sub, opacity)
    }
    for (const args of payload.glows) unit.glows.push(this.mountGlow(group, args, true))
    const fixed = this.fixtures.get(payload.key)
    if (fixed) {
      fixed.group.visible = true
      unit.glows.push(...fixed.glows)
      unit.doors = fixed.doors
      unit.tracked = fixed.tracked
      unit.notes = fixed.notes
      unit.effects = fixed.effects
    } else {
      unit.notes = []
      unit.effects = []
    }
    matchOutput(group)
    w.scene.add(group)
    this.units.set(chunk.key, unit)
    this.bytes += unit.bytes
    this.changed = true
  }
  evict(unit) {
    const fixed = this.fixtures.get(unit.chunk.key)
    if (fixed) fixed.group.visible = false
    this.bytes -= unit.bytes
    unit.group.traverse((node) => {
      if (!node.isSprite) node.geometry?.dispose()
      const mat = node.material
      if (!mat) return
      if (mat.map?.isCanvasTexture && mat.map !== this.glow && !mat.map.userData.stock) mat.map.dispose()
      mat.dispose()
    })
    unit.group.removeFromParent()
    this.units.delete(unit.chunk.key)
    this.changed = true
  }
  dispatch() {
    for (const job of this.workers) {
      if (job.busy) continue
      while (this.queue.length) {
        const key = this.queue.shift()
        if (this.units.has(key) || this.inflight.has(key) || !this.wanted.has(key)) continue
        job.busy = true
        job.key = key
        this.inflight.add(key)
        job.worker.postMessage({ key })
        break
      }
    }
  }
  update(p, dt, stage, initial = false) {
    const { world: w, map } = this
    const pi = tile(p.x),
      pj = tile(p.z)
    if (pi !== this.lastI || pj !== this.lastJ || this.highRange !== w.cinema) {
      this.highRange = w.cinema
      const jump = initial || this.lastI === -1 || Math.hypot(this.lastI - pi, this.lastJ - pj) > 6
      this.lastI = pi
      this.lastJ = pj
      const width = map.stride * CELL
      const house = map.idx === 8 && pi < map.core.w && pj < map.core.h
      const hall = map.idx === 2 || map.idx === 8
      const visible = house ? 64 : w.cinema && map.idx !== 9 ? (hall ? 62 : 47) : 37
      const radius = visible + 6
      const span = Math.ceil(radius / width)
      const x = Math.floor(p.x / width),
        y = Math.floor(p.z / width)
      const distance = (cx, cy) =>
        Math.hypot(
          Math.max(0, Math.abs((cx + 0.5) * width - p.x) - width * 0.5),
          Math.max(0, Math.abs((cy + 0.5) * width - p.z) - width * 0.5),
        )
      const list = []
      for (let j = Math.max(0, y - span); j <= y + span; j++)
        for (let i = Math.max(0, x - span); i <= x + span; i++) {
          const key = keyOf(i, j),
            d = distance(i, j)
          if (d > radius || !map.chunks.has(key)) continue
          list.push({ key, d })
        }
      list.sort((a, b) => a.d - b.d)
      this.wanted = new Set(list.map((a) => a.key))
      this.core.visible = pi < map.core.w + 16 && pj < map.core.h + 16
      for (const u of this.units.values()) {
        const d = distance(u.chunk.x, u.chunk.y)
        if (d > radius + 6) this.evict(u)
        else {
          u.group.visible = d < visible
          const fixed = this.fixtures.get(u.chunk.key)
          if (fixed) fixed.group.visible = u.group.visible
        }
      }
      this.queue = []
      for (const a of list) {
        if (this.units.has(a.key)) continue
        if (jump ? a.d < 23 : a.d < 6 && !this.inflight.has(a.key))
          this.install(terrain(map, w.env, map.chunks.get(a.key)))
        else this.queue.push(a.key)
      }
      this.dispatch()
    }
    if (!this.workers.length && this.queue.length)
      this.install(terrain(map, w.env, map.chunks.get(this.queue.shift())))
    if (this.replies.length) this.install(this.replies.shift())
    if (this.changed) {
      const units = Array.from(this.units.values())
      this.changed = false
      w.effects = units.flatMap((u) => u.effects)
      w.notes = units.flatMap((u) => u.notes)
      w.glows = units.flatMap((u) => u.glows)
      w.tracked = units.flatMap((u) => u.tracked)
      this.floors = units.flatMap((u) => u.floors)
      this.doors = units.flatMap((u) => u.doors)
    }
    for (const door of this.doors) {
      const open = stage >= door.g.no
      door.lamp.color.setHex(open ? 0x4ef09e : 0xee4225)
      door.shutter.position.y = Math.min(
        open ? 2.46 : 0,
        door.initial ? 2.46 : door.shutter.position.y + dt * 2.6,
      )
      door.shutter.visible = door.shutter.position.y < 2.44
      door.initial = false
    }
  }
  dispose() {
    this.workers.forEach((j) => j.worker.terminate())
    this.workers = []
    for (const unit of this.units.values()) this.evict(unit)
    this.queue = []
    this.replies = []
    this.inflight.clear()
  }
}
