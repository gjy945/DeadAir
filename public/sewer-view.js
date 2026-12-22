import { fitOut, fixtures, salvage } from './sewer-works.js'
import * as T from './vendor/three.module.min.js'
import { TerrainView } from './terrain-view.js'
import { importedEnemy } from './cast.js'
import { matchOutput } from './optics.js'
import { lining, runnel, vapour } from './sewer-water.js'
import {
  tunnels,
  tile,
  dist,
  stations,
  watches,
  nests,
  at,
  tide,
  steamAt,
  pocket,
  blocked,
  isWet,
  raftX,
} from './sewer.js'
const { sin, cos, abs, min, max, PI } = Math
const names = ['corner', 'straight', 'dead-end', 'ladder-shaft', 'pipe-outlet', 't-junction']
const catalog = names
  .map((name) => 'brick-sewer-tunnel-' + name)
  .concat(
    fixtures,
    'combination-wrench',
    'street-gully-grate',
    'sandbag-wall-straight',
    'wooden-pallet-grey',
    'rat',
  )
const extra = {
  ...salvage,
  'coiled-rope': 'desert',
  'pump-water-filter': 'desert',
  'steam-pipe-run': 'deep',
  'steel-drum-yellow': 'deep',
  'hose-reel': 'deep',
  trashbag: 'models',
  metal_toolbox: 'models',
  old_gas_mask: 'models',
  power_box_01: 'models',
  plastic_thermos: 'models',
  utility_box_01: 'models',
  metal_trash_can: 'models',
}
function masonry(v) {
  const dummy = new T.Object3D()
  for (const name of names) {
    const cells = [...tunnels.values()].filter((a) => a.type === name)
    if (!cells.length) continue
    const group = v.assets['brick-sewer-tunnel-' + name]
    group.updateMatrixWorld(true)
    group.traverse((o) => {
      if (!o.isMesh || o.name.endsWith('_water') || o.geometry.attributes.position.count < 55) return
      const m = o.material
      if (m.emissiveMap) {
        m.emissiveIntensity = 0
        m.emissive.set(0)
        m.color.setHex(0x352c25)
      }
      if (!m.userData.encoded) lining(v, m)
      const batch = new T.InstancedMesh(o.geometry, m, cells.length)
      batch.castShadow = batch.receiveShadow = true
      for (const [index, a] of cells.entries()) {
        dummy.position.set(a.x, (-0.9 * 1.22) / 2.95, a.z)
        dummy.rotation.y = a.yaw
        dummy.scale.set(1.00005, 1.22 / 2.95, 1.00005)
        dummy.updateMatrix()
        batch.setMatrixAt(index, dummy.matrix.multiply(o.matrixWorld))
      }
      v.root.add(batch)
    })
  }
}
function rodent(v, index) {
  const src = v.assets.rat,
    model = src.clone(true),
    refs = new Map(),
    joints = []
  function pair(a, b) {
    refs.set(a, b)
    a.children.forEach((o, i) => pair(o, b.children[i]))
  }
  pair(src, model)
  for (const [a, b] of refs) {
    if (a.isSkinnedMesh) {
      const rig = a.skeleton.clone()
      rig.bones = a.skeleton.bones.map((j) => refs.get(j))
      b.bind(rig, a.bindMatrix)
      b.frustumCulled = false
    }
    if (a.isBone && /^(Tail|Head|FrontLeg|BackLeg|Shoulders)/.test(a.name))
      joints.push([b, b.quaternion.clone()])
  }
  const idle = new T.AnimationMixer(model.children[0])
  idle.clipAction(src.children[0].animations[0]).play()
  v.root.add(model)
  const size = 0.79 + 0.12 * cos(index * 12.1)
  model.scale.setScalar(size)
  let phase = index,
    last = null
  return (r, t, dt, p) => {
    model.visible = !!r && dist(p, r) < 43
    if (!model.visible) return
    const speed = last ? min(2.7, dist(last, r) / max(0.001, dt)) : 0
    last = { x: r.x, z: r.z }
    phase += min(1, speed * dt * 13)
    model.position.set(r.x, isWet(r) ? v.w.u.surfaceY.value - 0.04 : 0.016, r.z)
    model.rotation.y = r.yaw || 0
    if (speed < 0.035) idle.update(dt)
    else {
      for (const [b, initial] of joints) {
        b.quaternion.copy(initial)
        if (b.name.startsWith('Tail')) b.rotateY(0.098 * sin(phase * 0.54 + Number(b.name[4])))
        else if (b.name.startsWith('Head')) b.rotateX(0.043 * sin(phase * 2))
        else if (b.name.startsWith('Shoulders')) b.rotateZ(0.051 * cos(phase))
        else
          b.rotateX(
            0.52 * sin(phase) * (b.name.includes('R') ? 1 : -1) * (b.name.startsWith('Front') ? 1 : -1),
          )
      }
      model.position.y += 0.019 * abs(sin(phase))
    }
  }
}
export class SewerView extends TerrainView {
  async build() {
    const [night] = await Promise.all([
      this.loadAssets('desert', [], ['moon'], []),
      this.loadAssets('sewer', catalog, [], ['soot', 'drain', 'silt'], extra),
    ])
    if (!night || this.closed) return
    const torch = this.w.torch
    torch.castShadow = true
    torch.shadow.mapSize.set(2048, 2048)
    torch.shadow.camera.near = 0.065
    torch.shadow.normalBias = 0.009
    torch.shadow.bias = -0.00023
    this.scene.environment = night[0]
    this.scene.environmentIntensity = 0.125
    this.scene.background = new T.Color(0x060d12)
    this.scene.fog = new T.FogExp2(0x101c21, 0.044)
    this.scene.userData.karst = true
    this.w.optics.u.hazeNoise.value = this.maps['silt-arm']
    this.sizes = {}
    for (const [id, o] of Object.entries(this.assets))
      this.sizes[id] = new T.Box3().setFromObject(o, true).getSize(new T.Vector3())
    this.mirror = { value: 0 }
    this.reflect = true
    masonry(this)
    runnel(this)
    this.shafts = []
    this.spray = []
    this.tasks = []
    this.dress()
    fitOut(this)
    this.exhaust = vapour(this, 1)
    this.exhaust.position.set(284, 0.81, 6.54)
    this.pools = Array.from({ length: 5 }, (_, i) => {
      const l = new T.PointLight(0xa7dfff, 0, 8, 1.94)
      if (i === 0) {
        l.castShadow = true
        l.shadow.mapSize.set(1024, 1024)
        l.shadow.camera.near = 0.025
        l.shadow.bias = -0.0004
        l.shadow.normalBias = 0.008
      }
      this.root.add(l)
      return l
    })
    this.bounce = new T.PointLight(0xa8b7bf, 0.25, 5)
    this.root.add(this.bounce)
    this.shadow = this.pools[0].shadow
    this.rats = nests.map((_, i) => rodent(this, i))
    this.dog = importedEnemy({ cast: this.w.map.cast, l: { actor: 1 } })
    this.dog.root.scale.setScalar(0.88)
    this.root.add(this.dog.root)
    this.faces = watches.map((a, i) => {
      const actor = importedEnemy(this.w.map, i)
      actor.root.traverse((o) => {
        if (o.isMesh && o.material.name === 'Material.004') {
          o.material.color.setHex(0xa89675)
          o.material.emissive.setHex(0xffd792)
          o.material.emissiveIntensity = 0.37
        }
      })
      actor.root.scale.set(0.76, 0.48, 0.78)
      this.root.add(actor.root)
      const glow = new T.PointLight(0xffbe80, 0.063, 1.36, 2)
      actor.root.add(glow)
      glow.position.set(0, 1.73, 0.25)
      return actor
    })
    matchOutput(this.root)
    this.built = true
  }
  prop(id, x, y, z, len, yaw = 0) {
    const b = this.sizes[id]
    return this.put(id, x, y, z, yaw, len / max(b.x, b.y, b.z))
  }
  dress() {
    const prop = (...args) => this.prop(...args)
    for (const a of tunnels.values()) {
      const side = a.k % 3 === 0 ? -1 : 1
      if (a.shaft || a.vent) {
        this.shafts.push(a)
        const mist = vapour(this, 0)
        mist.position.set(a.x, 0.99, a.z)
        this.spray.push({ a, mist, steam: false })
      }
      if (a.line && a.k % 9 === 1 && a.j !== 104) {
        const id = [
          'trashbag',
          'metal_trash_can',
          'wooden-pallet-grey',
          'metal_toolbox',
          'old_gas_mask',
          'plastic_thermos',
        ][Math.floor(a.k / 9) % 6]
        prop(
          id,
          a.x + (a.ns ? side * 1.39 : 0),
          0.008,
          a.z + (a.ns ? 0 : side * 1.39),
          id === 'wooden-pallet-grey' ? 0.69 : 0.22 + abs(sin(15 * a.k)) * 0.24,
          a.yaw + 0.39 * cos(a.k),
        )
      }
      if (a.line && a.k % 17 === 3)
        prop('steam-pipe-run', a.x + (a.ns ? -1.54 : 0), 0.14, a.z + (a.ns ? 0 : -1.54), 2.37, a.yaw + PI / 2)
    }
    for (const d of [19, 21.5, 25, 28, 34, 37, 40, 46]) {
      const a = at(d < 30 ? 94 : 109, d)
      const mist = vapour(this, 1)
      mist.position.set(a.x + 0.51, 0.48, a.z)
      this.spray.push({ a, mist, steam: true })
      const wisp = vapour(this, 1)
      wisp.position.set(a.x + 0.09, 0.69, a.z + 0.42)
      this.spray.push({ a, mist: wisp, steam: true, trail: true })
      prop('steam-pipe-run', a.x + 1.48, 0.13, a.z, 2.32, PI / 2)
    }
    for (let j = 5; j < 12; j++) prop('steam-pipe-run', 284 + 1.56, 0.07, j * 4, 3.95, PI / 2)
    for (const [i, j, t] of [
      [20, 98, 0],
      [12, 46, PI / 2],
      [12, 49, PI / 2],
      [78, 60, PI / 2],
      [91, 92, PI / 2],
      [91, 73, PI / 2],
      [109, 61, 0],
    ]) {
      prop('sandbag-wall-straight', i * 4 + 1.35, 0.02, j * 4, 1.05, t)
    }
    const add = (n, id, dx, y, dz, len, angle = 0) => {
      const a = stations[n],
        o = prop(id, a.x + dx, y, a.z + dz, len, angle)
      this.tasks.push({ n, o })
      return o
    }
    add(0, 'coiled-rope', 0.99, 0.014, 0, 0.75)
    add(1, 'combination-wrench', -0.95, 0.23, 0, 0.47, 1.4)
    prop('metal_toolbox', 135.01, 0.012, 288, 0.65, 0.4)
    this.tasks.push({ n: 1, o: prop('steel-drum-yellow', 105, 0.01, 288, 0.62) })
    this.gate = prop('street-gully-grate', 63.57, 0.06, 248, 2.78, PI / 2)
    this.gate.rotation.set(PI / 2, PI / 2, 0, 'YXZ')
    this.gate.scale.z *= 0.52
    this.gate.scale.y *= 0.12
    add(3, 'hose-reel', 1.24, 0.02, 0, 0.7)
    this.float = add(5, 'plastic_thermos', 0.96, 0.037, 0, 0.48)
    add(6, 'pump-water-filter', 1.15, 0.02, 0, 0.54)
    prop('hose-reel', 313.23, 0.016, 257, 0.71, 0.94)
    for (const side of [-1, 1]) {
      add(7, 'power_box_01', side * 1.43, 0.29, 0, 0.51, (-side * PI) / 2)
      add(7, 'steam-pipe-run', side * 1.49, 0.036, 0, 1.86, PI / 2)
    }
    this.raft = add(9, 'wooden-pallet-grey', 0, 0.04, 0, 1.56)
    add(9, 'coiled-rope', 1, 0.03, 0, 0.64)
    add(10, 'street-gully-grate', 0.88, 0.02, 0, 0.72)
    add(11, 'utility_box_01', 1.28, 0.12, 0, 0.56, -PI / 2)
    add(12, 'coiled-rope', 0.98, 0.79, 0, 0.46)
    for (const a of stations) {
      if ([2, 5, 8, 9, 13, 14].includes(a.n)) continue
      const v = tile(a.x, a.z)
      this.shafts.push({ ...a, warm: true, x: a.x + (v.ns ? 0.86 : 0), z: a.z + (v.ns ? 0 : 0.86) })
    }
    this.shafts.push(
      { ...at(58, 96, 0.72, -0.9), warm: true, power: 3.55 },
      { ...at(71, 5), warm: true },
      { ...at(26, 72), warm: true },
      { ...at(70, 39), warm: true },
    )
  }
  frame(p, s, t, dt = 0.016) {
    if (!this.built) return
    const q = s.sewer || {},
      time = q.time ?? t,
      n = s.done?.length || 0
    const { key, rim, fill, u, renderer, torch } = this.w
    this.clock.value = time
    this.mirror.value = this.w.rt ? 1 : 0
    u.surfaceY.value = -0.102 + 0.103 * tide(time)
    this.floors[0].position.y = u.surfaceY.value
    const sm = renderer.shadowMap
    if (!this.previous)
      this.previous = {
        enabled: sm.enabled,
        type: sm.type,
        autoUpdate: sm.autoUpdate,
        needsUpdate: sm.needsUpdate,
      }
    Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
    key.intensity = 0.13
    rim.intensity = 0.053
    fill.intensity = 0.25
    fill.color.setHex(0xa7bbc2)
    fill.groundColor.setHex(0x736553)
    if (torch) {
      torch.intensity = min(27, torch.intensity)
      torch.angle = 0.57
      torch.penumbra = 0.83
    }
    this.bounce.position.set(p.x, 0.7, p.z)
    this.bounce.intensity = p.light ? 0.91 : 0.23
    this.gateLift = n < 3 ? 0 : min(1, (this.gateLift ?? 1) + dt * 1.75)
    this.gate.position.y = 0.59 + this.gateLift * 1.29
    this.raft.position.set(raftX(q), u.surfaceY.value + 0.008, 384)
    const east = pocket(s) === 70
    const track = east
      ? [
          [248, 120],
          [248, 128],
          [280, 128],
          [280, 156],
        ]
      : [
          [248, 120],
          [248, 156],
        ]
    let d = (east ? 68 : 36) * max(0, min(1, 1 - ((q.floatUntil || 0) - time) / (east ? 24 : 15)))
    if (n < 5) this.float.position.set(249.04, 0.012, 120)
    else
      for (let i = 1; i < track.length; i++) {
        const [x, z] = track[i - 1],
          [u1, v1] = track[i],
          l = Math.hypot(u1 - x, v1 - z)
        if (d <= l + 0.001) {
          this.float.position.set(
            x + ((u1 - x) * d) / l,
            u.surfaceY.value - 0.04 + 0.027 * sin(time * 3),
            z + ((v1 - z) * d) / l,
          )
          break
        }
        d -= l
      }
    this.turn = n >= 14 ? min(1, (this.turn ?? 1) + dt * 1.6) : 0
    this.hatch.position.y = 1.05 + this.turn * 2.19
    this.exhaust.visible = this.turn > 0
    this.exhaust.material.uniforms.power.value = 0.14 * this.turn
    for (const [i, o] of this.wheels.entries())
      o.rotation.x = ((s.nonce & 8 ? 0 : 1) === i ? this.turn : 0) * PI * 1.35
    this.float.rotation.z = n < 5 ? 0 : 1.35 + 0.1 * cos(4 * time)
    for (const { n: id, o } of this.tasks) o.visible = n <= id
    const slots = this.shafts
      .map((a) => ({ a, d: dist(a, p) }))
      .filter((k) => k.d < 30 && !blocked(k.a, p))
      .sort((a, b) => a.d - b.d)
    for (const [i, l] of this.pools.entries()) {
      const a = slots[i]?.a
      if (a) {
        l.position.set(a.x, a.h ?? (a.warm ? 0.72 : 0.85), a.z)
        l.color.setHex(a.warm ? 0xffb268 : 0xace8ff)
        l.intensity = a.power ?? (a.warm ? 2.6 : 7.4 + 0.2 * sin(time * 1.4 + a.z))
      } else l.intensity = 0
      this.w.optics.u.hazeLights.value[i].set(...l.position.toArray(), l.intensity * 0.15)
      this.w.optics.u.hazeTints.value[i].copy(l.color)
    }
    for (const { mist, a, steam, trail } of this.spray) {
      mist.visible = dist(p, a) < 34
      if (trail) mist.position.x = a.x - 0.15 + 0.41 * sin(time * 2 + a.z)
      mist.material.uniforms.power.value = steam ? (steamAt(time) ? (trail ? 0.21 : 0.39) : 0.024) : 0.22
    }
    const dog = q.hound
    this.dog.root.visible = !!dog && dist(p, dog) < 54
    if (this.dog.root.visible) {
      this.dog.root.position.set(dog.x, -0.03, dog.z)
      this.dog.root.rotation.y = dog.yaw
      this.dog.update(dog, time, dt)
    }
    for (const [i, body] of this.rats.entries()) body(q.rats?.[i], time, dt, p)
    for (const [i, actor] of this.faces.entries()) {
      const e = q.eyes?.[i],
        root = actor.root
      root.visible = !!e && dist(e, p) < 35 && e.quiet <= time
      if (!root.visible) continue
      root.position.set(e.x, -0.012, e.z)
      root.rotation.y = e.moving ? e.yaw : Math.atan2(p.x - e.x, p.z - e.z)
      actor.update({ ...e, mode: e.target ? 'hunt' : 'walk' }, time, dt)
    }
  }
}
