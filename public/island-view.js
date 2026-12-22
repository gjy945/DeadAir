import * as T from './vendor/three.module.min.js'
import { HDRLoader } from './vendor/HDRLoader.js'
import { TerrainView } from './terrain-view.js'
import { matchOutput } from './optics.js'
import { contactShade } from './grounding.js'
import { importedEnemy } from './cast.js'
import { label } from './props.js'
import {
  C,
  TAU,
  elevation,
  angle,
  shoreAt,
  radius,
  posts,
  stoneTypes,
  tombs,
  flash,
  length,
  lampY,
  tower,
} from './island.js'
import { patchSize, shorePatch, growth } from './island-flora.js'
import { firmament, headland, ocean } from './island-water.js'

const rubble = 'jungle-temple-ruin-rubble-pile'
const catalog = [
  rubble,
  ...stoneTypes,
  ...'lighthouse ship-anchor galleon iron-naval-cannon stone-wall mossy-rocks hanging-moss-long wooden-barrel moss-tufts skeleton'.split(
    ' ',
  ),
]
const extra = {}
for (const [dir, ids] of Object.entries({
  desert: 'roof-prism-binoculars radio-mast-camp camera-tripod pine-supply-crate-broken coiled-rope',
  models:
    'vintage_radio_transceiver cassette_player utility_box_01 power_box_01 old_military_compressor portable_generator metal_toolbox',
  coast:
    'coiled-guitar-cable storm-lantern rowboat rock-outcrop fishing-landing-net bracken-fern reef-rock-small',
  field:
    'common-reed meadow-grass-patch hazel-shrub-far meadow-grass-patch-far common-reed-far frontier-stone-well',
  town: 'wildflower-patch',
  court: 'oak-trestle-table white-light-switch',
}))
  for (const k of ids.split(' ')) extra[k] = dir
export class IslandView extends TerrainView {
  async build() {
    this.map = this.w.map
    const [ok, night, lroc, ...reliefs] = await Promise.all([
      this.loadAssets(
        'island',
        catalog,
        [],
        ['grass', 'shale', 'mud', 'moss', 'lichen', 'slate', 'fort'],
        extra,
      ),
      new HDRLoader().loadAsync('/desert/moon.hdr'),
      new T.TextureLoader().loadAsync('/island/lroc.jpg'),
      ...['slate', 'fort'].map((k) => new T.TextureLoader().loadAsync('/island/' + k + '-h.jpg')),
    ])
    if (!ok || this.closed) {
      night.dispose()
      lroc.dispose()
      for (const t of reliefs) t.dispose()
      return
    }
    this.masonry = reliefs.map((t, i) => {
      t.wrapS = t.wrapT = T.RepeatWrapping
      this.textures.add(t)
      const m = this.surface(i ? 'fort' : 'slate')
      m.displacementMap = t
      m.displacementScale = 0.123
      m.displacementBias = -0.058
      m.roughness = 1.26
      m.color.setHex(i ? 0x979986 : 0x8f9a90)
      m.normalScale.set(0.92, 0.92)
      return m
    })

    this.textures.add(night)
    this.textures.add(lroc)
    night.mapping = T.EquirectangularReflectionMapping
    this.daylight()
    this.shadow.bias = -0.000052
    this.shadow.normalBias = 0.019
    this.shaft = this.scene.userData.lighthouse = new T.Vector4(0, 1, 1, lampY)
    firmament(this, night, lroc)
    headland(this)
    ocean(this)
    this.rocks()
    this.understory()
    this.landmarks()
    this.cable()
    this.equipment()
    this.shades = Array.from({ length: 16 }, (_, i) => {
      const a = importedEnemy(this.map, i)
      a.root.visible = false
      this.root.add(a.root)
      return a
    })
    matchOutput(this.root)
  }
  rocks() {
    let seed = 9704
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const groups = new Map(),
      dummy = new T.Object3D()
    const scatter = (id, x, z, k, r, dy = 0, h = k, d = k) => {
      const key = id + ':' + Math.floor(x / 122) + ',' + Math.floor(z / 122)
      if (!groups.has(key)) groups.set(key, { id, poses: [] })
      if (id === 'common-reed-far' && posts.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 5.2 ** 2)) {
        h *= 0.37
        k *= 0.52
        d *= 0.52
      }
      dummy.position.set(x, elevation(x, z) + dy, z)
      dummy.rotation.y = r
      dummy.scale.set(k, h, d)
      dummy.updateMatrix()
      groups.get(key).poses.push(dummy.matrix.clone())
    }

    for (const w of this.map.walls) {
      const mortar = this.masonry[+(rand() < 0.34)]
      const core = new T.BoxGeometry(w.span, w.height + 0.25, 0.97, 116, 52, 6)
      const skew = rand() * 8
      const uv = core.attributes.uv
      const pos = core.attributes.position
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * w.span * 0.254 + skew, uv.getY(i) * w.height * 0.253 + 0.23 * skew)
        const xx = pos.getX(i),
          yy = pos.getY(i)
        pos.setY(
          i,
          yy -
            0.51 * (0.5 - yy / (w.height + 0.25)) +
            Math.pow(Math.max(0, (yy * 2) / (w.height + 0.25)), 6) *
              (0.19 * Math.sin(xx * 1.23 + skew) + 0.054 * Math.sin(xx * 5.7) + 0.031 * Math.cos(xx * 12.84)),
        )
        pos.setZ(
          i,
          pos.getZ(i) + 0.061 * Math.sin(xx * 1.07 + 0.34 * yy) + 0.027 * Math.cos(yy * 3.4 + xx * 1.76),
        )
      }
      const mesh = new T.Mesh(core, mortar)
      mesh.position.set(w.x, w.baseY + w.height * 0.5 - 0.14, w.z)
      mesh.rotation.y = w.rot
      mesh.castShadow = mesh.receiveShadow = true
      this.root.add(mesh)
      const cols = Math.max(2, Math.round(w.span / 4))
      for (let i = 0; i < cols; i++) {
        const u = ((i + 0.5) / cols - 0.5) * w.span,
          x = w.x + w.nz * u,
          z = w.z - w.nx * u
        if (rand() < 0.45 && w.height > 2)
          scatter(
            'stone-wall',
            x,
            z,
            w.span / (cols * 3.29),
            w.rot + Math.PI * (i % 2),
            w.baseY - elevation(x, z) + w.height - 0.12,
            0.67,
            1.36,
          )
        if (rand() < 0.81)
          scatter('mossy-rocks', x + w.nx * 0.29, z + w.nz * 0.29, 1.5 + rand(), w.rot, -0.14)
        if (rand() < 0.94)
          scatter(
            'hanging-moss-long',
            x + w.nx * 0.61,
            z + w.nz * 0.61,
            0.5 + 0.5 * rand(),
            w.rot,
            w.baseY - elevation(x, z) + w.height * 0.26,
            0.24 * w.height,
          )
        for (let j = 0; j < 6; j++) {
          const side = rand() < 0.5 ? 1 : -1,
            px = x + w.nx * side * 0.78 + w.nz * (rand() - 0.5) * 3,
            pz = z + w.nz * side * 0.78 - w.nx * (rand() - 0.5) * 3
          scatter('common-reed-far', px, pz, 0.56 + rand() * 0.53, rand() * TAU, -0.055, 0.22 + rand() * 0.39)
        }
        for (let j = 0; j < 7; j++)
          scatter('moss-tufts', x + rand() * 2 - 1, z + rand() * 2 - 1, 1 + rand() * 1.3, rand() * TAU, 0.01)
      }
    }
    for (let i = 0; i < 19000; i++) {
      const a = TAU * rand(),
        r = 25 + Math.sqrt(rand()) * 623
      const x = C + r * Math.sin(a),
        z = C + r * Math.cos(a)
      if (elevation(x, z) < 0.55 || this.pathAt(x, z) > 0.36) continue
      const reed = rand() < 0.46
      scatter(
        reed ? 'common-reed-far' : 'meadow-grass-patch-far',
        x,
        z,
        1.2 + rand() * 2.1,
        rand() * TAU,
        -0.076,
        reed ? 0.18 + rand() * 0.46 : 0.84 + rand() * 1.3,
      )
    }
    for (const leg of this.map.legs)
      for (let i = 1; i < leg.length; i++) {
        const a = leg[i - 1],
          b = leg[i]
        const d = length(a, b)
        for (let j = 0; j < 140; j++) {
          const u = rand(),
            v = (rand() < 0.5 ? -1 : 1) * (1.2 + 7 * rand() ** 2)
          const x = a.x + (b.x - a.x) * u + ((b.z - a.z) * v) / d,
            z = a.z + (b.z - a.z) * u - ((b.x - a.x) * v) / d
          if (this.pathAt(x, z) > 0.73 || elevation(x, z) < 0.2) continue
          if (rand() < 0.033) scatter('mossy-rocks', x, z, 0.53 + rand() * 1.52, rand() * TAU, -0.12)
          else if (rand() < 0.52)
            scatter('common-reed-far', x, z, rand() + 0.38, rand() * TAU, -0.06, 0.15 + rand() * 0.43)
          else
            scatter('meadow-grass-patch-far', x, z, rand() + 0.5, rand() * TAU, -0.046, 0.59 + rand() * 0.65)
        }
      }
    for (let i = 0; i < 93; i++) {
      const a = TAU * rand(),
        r = shoreAt(a) + 9 + rand() * 68
      if (Math.abs(Math.sin(a)) < 0.11 && Math.cos(a) > 0) continue
      for (let j = 0; j < 3; j++) {
        const t = a + j * 0.008,
          x = C + r * Math.sin(t),
          z = C + r * Math.cos(t)
        const h = 1 + rand() * 2.7
        scatter('rock-outcrop', x, z, 1.46 + rand() * 1.8, t + rand(), -elevation(x, z) - 1.25, h)
      }
    }
    for (let i = 0; i < 340; i++) {
      const a = rand() * TAU,
        r = shoreAt(a) + rand() * 7 - 4
      const x = C + r * Math.sin(a),
        z = C + r * Math.cos(a)
      scatter('mossy-rocks', x, z, 1 + rand() * 5, rand() * TAU, -0.38)
    }
    // Exposed outcrops support wind-stunted scrub. Keep the cable and apparatus visible.
    for (let i = 0; i < 8300; i++) {
      const a = rand() * TAU,
        r = i < 800 ? 14 + Math.sqrt(rand()) * 107 : 20 + Math.sqrt(rand()) * 618
      const x = C + r * Math.sin(a),
        z = C + r * Math.cos(a)
      if (
        elevation(x, z) < 1 ||
        this.pathAt(x, z) > 0.17 ||
        growth(x, z) < 0.47 ||
        posts.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 26)
      )
        continue
      const k = 0.47 + rand() * 0.98
      if (rand() < 0.16) scatter('hazel-shrub-far', x, z, k * 0.42, a, -0.17, 0.12 + k * 0.18)
      if (r < 113 && rand() < 0.3) scatter('mossy-rocks', x, z, k * 2.13, a, -0.19, k * 2.43)
      for (let j = 0; j < 7; j++) {
        const u = x + rand() * 5 - 2.5,
          v = z + rand() * 3 - 1.5
        if (this.pathAt(u, v) < 0.52)
          scatter('meadow-grass-patch-far', u, v, k * 1.5, rand() * TAU, -0.07, k * (0.34 + rand() * 0.52))
      }
    }
    this.reeds = []
    for (const { id, poses } of groups.values()) {
      const gl = this.assets[id]
      gl.updateMatrixWorld(true)
      gl.traverse((o) => {
        if (!o.isMesh) return
        const mesh = new T.InstancedMesh(o.geometry, o.material, poses.length)
        poses.forEach((m, i) => mesh.setMatrixAt(i, new T.Matrix4().multiplyMatrices(m, o.matrixWorld)))
        mesh.computeBoundingSphere()
        if (id === 'common-reed-far') {
          const { center, radius } = mesh.boundingSphere
          this.reeds.push({ mesh, poses, base: o.matrixWorld, center, radius })
          mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        }
        mesh.castShadow = mesh.receiveShadow = true
        this.root.add(mesh)
      })
    }
  }
  understory() {
    const patches = new Map(),
      batches = []
    const dummy = new T.Object3D()
    const reach = 21
    // Blend the coarse reed patches into the full-detail stems in a world-space ring.
    const reeds = this.assets['common-reed']
    reeds.updateMatrixWorld(true)
    const stems = []
    const count = this.reeds.reduce((n, g) => n + g.poses.length, 0)
    reeds.traverse((o) => {
      if (!o.isMesh) return
      const mesh = new T.InstancedMesh(o.geometry, o.material, count)
      mesh.count = 0
      mesh.castShadow = mesh.receiveShadow = true
      mesh.name = 'island-reeds-near'
      mesh.boundingSphere = new T.Sphere(new T.Vector3(), 49)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.root.add(mesh)
      stems.push({ mesh, base: o.matrixWorld })
    })
    const m = new T.Matrix4(),
      scale = new T.Vector3()
    const updateReeds = (p) => {
      for (const { mesh } of stems) {
        mesh.count = 0
        mesh.boundingSphere.center.set(p.x, elevation(p.x, p.z), p.z)
      }
      for (const group of this.reeds) {
        const { mesh, poses, base, center, radius } = group
        const near = (center.x - p.x) ** 2 + (center.z - p.z) ** 2 < (radius + 39) ** 2
        if (!near && !group.active) continue
        group.active = near
        mesh.count = 0
        for (const pose of poses) {
          const { elements: e } = pose
          const mix = 1 - T.MathUtils.smoothstep((p.x - e[12]) ** 2 + (p.z - e[14]) ** 2, 24 ** 2, 38 ** 2)
          if (mix < 1) {
            m.copy(pose)
              .scale(scale.set(1, 1 - mix, 1))
              .multiply(base)
            mesh.setMatrixAt(mesh.count++, m)
          }
          if (mix > 0)
            for (const stem of stems) {
              m.copy(pose)
                .scale(scale.set(0.97, mix, 0.97))
                .multiply(stem.base)
              stem.mesh.setMatrixAt(stem.mesh.count++, m)
            }
        }
        mesh.instanceMatrix.needsUpdate = true
      }
      for (const { mesh } of stems) mesh.instanceMatrix.needsUpdate = true
    }
    for (const id of ['reef-rock-small', 'bracken-fern', 'meadow-grass-patch', 'meadow-grass-patch-far']) {
      const asset = this.assets[id]
      asset.updateMatrixWorld(true)
      asset.traverse((o) => {
        if (!o.isMesh) return
        // Max 11 x 11 tiles at 26 samples per tile. No GL allocations on movement.
        const batch = new T.InstancedMesh(o.geometry, o.material, 11 * 11 * 26)
        batch.castShadow = batch.receiveShadow = true
        batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
        batch.count = 0
        batch.name = 'island-brush-' + id
        batch.boundingSphere = new T.Sphere(new T.Vector3(), 28)
        this.root.add(batch)
        batches.push({ id, batch, base: o.matrixWorld })
      })
    }
    let lastX = Infinity,
      lastZ = Infinity
    this.brush = (p) => {
      if (Math.abs(p.x - lastX) + Math.abs(p.z - lastZ) < 0.14) return
      lastX = p.x
      lastZ = p.z
      updateReeds(p)
      const cx = Math.floor(p.x / patchSize),
        cz = Math.floor(p.z / patchSize)
      for (const [key, patch] of patches)
        if (Math.abs(patch.i - cx) > 5 || Math.abs(patch.j - cz) > 5) patches.delete(key)
      for (const { batch } of batches) {
        batch.count = 0
        batch.boundingSphere.center.set(p.x, elevation(p.x, p.z), p.z)
      }
      for (let i = cx - 5; i <= cx + 5; i++)
        for (let j = cz - 5; j <= cz + 5; j++) {
          const key = i * 4096 + j
          if (!patches.has(key)) patches.set(key, { i, j, plants: shorePatch(i, j, this.pathAt) })
          for (const a of patches.get(key).plants) {
            const d2 = (p.x - a.x) ** 2 + (p.z - a.z) ** 2
            if (d2 >= reach * reach) continue
            const fade = 1 - T.MathUtils.smoothstep(d2, 12 ** 2, reach ** 2)
            for (const { batch, id, base } of batches) {
              if (a.id !== id) continue
              dummy.position.set(a.x, a.y, a.z)
              dummy.rotation.y = a.angle
              const spread = a.scale * Math.min(1, fade * 3)
              dummy.scale.set(spread, a.h * fade, spread)
              dummy.updateMatrix()
              batch.setMatrixAt(batch.count++, dummy.matrix.multiply(base))
            }
          }
        }
      for (const { batch } of batches) batch.instanceMatrix.needsUpdate = true
    }
  }
  cable() {
    const leg = this.map.legs[12],
      path = []
    for (let j = 0; j < 512; j++) {
      const a = leg[0],
        b = leg.at(-1),
        t = j / 511
      const x = a.x + (b.x - a.x) * t,
        z = a.z + (b.z - a.z) * t + 0.54 * Math.sin(0.36 * x) + 0.27 * Math.sin(0.057 * x)
      path.push(new T.Vector3(x, elevation(x, z) + 0.059, z))
    }
    const wire = new T.Mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(path), 520, 0.067, 9, false),
      new T.MeshStandardMaterial({ color: 0x794027, roughness: 0.39, metalness: 0.33 }),
    )
    wire.castShadow = wire.receiveShadow = true
    this.root.add(wire)
    for (let j = 1; j < path.length - 1; j += 61) {
      const a = path[j]
      this.prop('coiled-guitar-cable', a, 0.068, 0.025, 0, 0.4, j)
    }
  }
  landmarks() {
    const k = 47 / 25.37
    this.tower = this.put('lighthouse', C + 5.83457 * k, tower.baseY, C - 0.01956 * k, 0, k)
    this.lens = this.tower.getObjectByName('lens')
    this.tower.traverse((o) => {
      if (!o.isMesh) return
      if (o.material.name === 'render') {
        o.material.color.setHex(0xe1dfcd)
        o.material.roughness = 0.84
      }
      if (o.material.name === 'lens' || o.material.name === 'lamp') this.lampMat = o.material
    })
    this.source = new T.Mesh(
      new T.SphereGeometry(1.37, 32, 20),
      new T.MeshBasicMaterial({ color: new T.Color(4.41, 3.86, 2.8) }),
    )
    this.source.position.set(C, lampY, C)
    this.root.add(this.source)
    this.ruins = new T.Group()
    this.root.add(this.ruins)
    for (let i = 0; i < 15; i++) {
      const a = i * 2.39996,
        r = i < 4 ? 4 : 10
      const rock = this.put(rubble, C + r * Math.cos(a), 8.39, C + r * Math.sin(a), a, 2.31, 1.4 + (i % 4))
      this.ruins.add(rock)
    }
    // Footings are inside the existing tower collision boundary and sink with it.
    for (let i = 0; i < 24; i++) {
      const a = i * 2.399963,
        r = 8.65 + 0.87 * Math.sin(i * 3.17)
      const rock = this.put(
        'rock-outcrop',
        C + r * Math.cos(a),
        tower.baseY - 0.69,
        C + r * Math.sin(a),
        -a,
        0.73,
        0.65 + 0.36 * Math.sin(i * 0.39),
        0.81,
      )
      this.tower.attach(rock)
    }
    const ship = this.put('galleon', C - 7, -9.2, C + 671, -1.2, 1.33)
    ship.rotation.order = 'YXZ'
    ship.rotation.z = 0.29
    ship.rotation.x = -0.12
    ship.getObjectByName('sails_set').visible = false
    this.flowers = []
    for (const t of tombs) {
      this.put(t.model, t.x, t.baseY - 0.065, t.z, t.rot, 1.21)
      this.flowers.push(this.put('wildflower-patch', t.x, t.baseY, t.z + 0.25, t.rot, 0.96))
      contactShade(this.root, t.x, t.baseY + 0.03, t.z, 2, 1.44, 0.62, t.rot, true)
    }
    this.wear(ship, 0.69)
    this.wear(this.tower, 0.54)
    const a = posts[13]
    for (let side of [-1, 1])
      this.put(rubble, a.x + side * 4.31, a.baseY - 0.38, a.z, side * 0.32, 1.59, 2.61, 1.96)
    this.put('stone-wall', a.x, a.baseY + 3.32, a.z, 0.01, 2.4, 1.5, 2.1)
    this.stop = this.put(rubble, a.x, a.baseY - 0.46, a.z, 0, 1.85, 2.68, 1.32)
  }
  wear(root, power) {
    matchOutput(root)
    root.traverse((o) => {
      if (!o.isMesh || o.material.transparent || o.material.userData.eroded) return
      const m = o.material,
        encode = m.onBeforeCompile
      m.userData.eroded = true
      m.customProgramCacheKey = () => 'salt-weathering-' + power
      m.onBeforeCompile = (s) => {
        encode(s)
        s.uniforms.stain = { value: this.maps.lichen }
        s.uniforms.erosion = { value: power }
        s.vertexShader =
          'varying vec3 seaside;\n' +
          s.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\nseaside=(modelMatrix*vec4(transformed,1.)).xyz;',
          )
        s.fragmentShader =
          'varying vec3 seaside;uniform sampler2D stain;uniform float erosion;\n' +
          s.fragmentShader.replace(
            '#include <map_fragment>',
            `
 #include <map_fragment>
 vec2 stoneuv=vec2(seaside.x*.43+seaside.z*.36,seaside.y*.38);
 vec3 rust=texture2D(stain,stoneuv).rgb;
 float run=texture2D(stain,stoneuv*vec2(.73,.13)).r;
 float wear=clamp(erosion*(1.15-.93*run)+.45*(1.-smoothstep(0.,7.,seaside.y)),.08,.88);
 float splash=1.-smoothstep(8.,17.,seaside.y+rust.g*5.+run*7.);
 float salt=texture2D(stain,stoneuv*vec2(.21,.11)).g;
 float joints=smoothstep(.095,.37,run+salt*.29+rust.g*.2);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.13)+rust*1.42,wear)*mix(.68,1.37,joints)*(1.-.47*splash);

 `,
          )
      }
    })
  }
  // Normalize licensed props by their measured bounds, with the pivot on the contact plane.
  prop(id, a, h, y = 0, dx = 0, dz = 0, rot = 0, flat = false) {
    const o = id === 'skeleton' ? this.assets[id] : this.put(id, a.x + dx, 0, a.z + dz, rot)
    if (id === 'skeleton') {
      this.root.add(o)
      o.position.set(a.x + dx, 0, a.z + dz)
      o.rotation.order = 'YXZ'
      o.rotation.y = rot
    }
    if (flat) o.rotation.x = -Math.PI / 2
    const box = new T.Box3().setFromObject(o, true),
      sz = box.getSize(new T.Vector3())
    const k = h / (flat ? Math.max(sz.x, sz.z) : sz.y)
    o.scale.setScalar(k)
    o.position.y = elevation(a.x + dx, a.z + dz) + y - k * box.min.y
    return o
  }
  equipment() {
    this.bulbs = []
    const bulb = (a, h, sz = 0.069) => {
      const bulb = new T.Mesh(
        new T.SphereGeometry(sz, 16, 12),
        new T.MeshBasicMaterial({ color: new T.Color(3.2, 1.48, 0.47) }),
      )
      bulb.position.set(a.x, a.baseY + h, a.z)
      this.root.add(bulb)
      return bulb
    }
    this.lights = Array.from({ length: 3 }, (_, index) => {
      const l = new T.PointLight(0xffb269, 0, 12, 2)
      if (index === 0) {
        l.castShadow = true
        l.shadow.mapSize.set(1024, 1024)
        l.shadow.camera.near = 0.065
        l.shadow.camera.far = l.distance
        l.shadow.camera.updateProjectionMatrix()
        l.shadow.normalBias = 0.013
        l.shadow.bias = -0.00024
        l.shadow.radius = 1.65
        l.shadow.autoUpdate = false
      }
      this.root.add(l)
      return l
    })
    for (const a of posts.slice(0, -1)) {
      const offset = [2, 6, 8].includes(a.i) ? 3.92 : 2.07,
        x = a.x + offset * Math.cos(angle(a)),
        z = a.z - offset * Math.sin(angle(a)),
        baseY = elevation(x, z)
      this.put('wooden-barrel', x, baseY - 0.045, z, 0.74 * a.i, 1.17)
      this.prop('storm-lantern', { x, z }, 0.43, 1.005)
      contactShade(this.root, x, baseY + 0.032, z, 1.55, 1.55, 0.81, 0, true)
      this.bulbs.push(bulb({ x, z, baseY }, 1.223, 0.062))
    }
    const start = posts[0]
    this.prop('rowboat', start, 1.07, -0.3, -4, 3, 1.64)
    this.prop('coiled-rope', start, 0.23, 0.01, -2.9, 1)
    this.prop('fishing-landing-net', start, 0.087, 0.01, -2.63, 1.54, 0.71)
    this.prop('pine-supply-crate-broken', start, 0.8, -0.09, 2.8, 1.84, 1.32)
    this.prop('radio-mast-camp', start, 8, 0, -5.61, -3.7)
    this.prop('storm-lantern', start, 0.31, 0.808, -1.08, 0.23, 0.76)
    this.radioLight = new T.PointLight(0xffb86a, 1.79, 4.3, 2)
    this.radioLight.position.set(start.x - 0.88, start.baseY + 1.31, start.z + 0.31)
    this.root.add(this.radioLight)
    for (const [x, z, h] of [
      [3, -3, 0.41],
      [5, -4, 0.64],
      [6, -4, 0.58],
      [-4, -2, 0.38],
      [-7, -2, 0.94],
      [-8, -4, 0.65],
    ]) {
      this.prop('mossy-rocks', start, h, -0.1, x, z, x)
      this.prop('common-reed', start, 0.92, 0, x + 0.8, z + 0.7, x * 0.32)
    }
    this.prop('wooden-barrel', start, 1.1, -0.03, 3.1, 0.3, 0.51)
    this.prop('wooden-barrel', start, 0.86, -0.04, 3.53, -0.39, 0.73)
    this.prop('coiled-rope', start, 0.095, 0, 2.31, 1.27)
    this.prop('pine-supply-crate-broken', start, 0.93, -0.01, -2.16, -0.44, 0.31)
    this.prop('coiled-guitar-cable', start, 0.08, 0.04, -1.2, 0.46, 0.92)
    for (const [dx, dz] of [
      [3.44, -1.26],
      [3.15, 1.74],
      [-3.6, 1.84],
      [-2.43, -1.17],
    ]) {
      const a = posts[10]
      this.prop('wildflower-patch', a, 0.59, 0, dx, dz, dx)
    }
    this.prop('radio-mast-camp', posts[11], 19, 0, -3.5, 3)
    this.prop('radio-mast-camp', posts[6], 8, 0, -2, -4)
    this.prop('pine-supply-crate-broken', posts[1], 0.87, -0.05, -2.9, 2.1, 0.18)
    this.prop('coiled-rope', posts[1], 0.16, 0, -1.6, 2.31)
    this.prop('metal_toolbox', posts[3], 0.38, 0, 1.5, -1.35)
    this.prop('wooden-barrel', posts[3], 1.04, 0, 1.48, -2.42, 0.52)
    this.prop('rowboat', posts[4], 0.94, -0.38, 4.62, -0.93, 1.87)
    this.prop('pine-supply-crate-broken', posts[5], 0.82, -0.02, -2.83, -1.54, 0.71)
    this.prop('roof-prism-binoculars', posts[5], 0.23, 0.78, -2.83, -1.54, 0.74)
    this.prop('rowboat', posts[6], 0.87, -0.22, -3.74, -0.42, 2.15)
    this.prop('coiled-rope', posts[6], 0.15, 0.02, -2.4, -2.7)
    this.prop('coiled-guitar-cable', posts[8], 0.08, 0.01, -2, 0.7, 0.69)
    this.prop('metal_toolbox', posts[8], 0.34, 0.01, 2.54, -0.76)
    this.prop('coiled-guitar-cable', posts[11], 0.12, 0, -0.4, -0.58, 0.7)
    this.prop('metal_toolbox', posts[12], 0.39, 0, 0.92, 0.01)
    this.prop('coiled-guitar-cable', posts[12], 0.08, 0.01, -0.79, 0.5)
    for (let i = 0; i < 18; i++) {
      const a = posts[7],
        r = 4.9 + 1.7 * Math.cos(i * 8)
      this.prop('moss-tufts', a, 0.13, 0, r * Math.cos(i), r * Math.sin(i), i)
    }

    this.prop('frontier-stone-well', posts[9], 2.66, -0.2, -3, 1)
    for (const o of this.map.items) {
      const r = angle(o),
        place = (name, h, y = 0) => this.prop(name, o, h, y, 0, 0, r)
      const desk = () => {
        const table = place('oak-trestle-table', 0.8)
        table.scale.x *= 0.7
        contactShade(this.root, o.x, o.baseY + 0.027, o.z, 3.47, 1.83, 0.74, r, true)
      }
      const caption = (text, h) =>
        label(
          text,
          o.x + 0.18 * Math.sin(r),
          o.baseY + h,
          o.z + 0.18 * Math.cos(r),
          0.555,
          0.143,
          r,
          0xded5b8,
          0x3b3329,
          this.root,
        )
      switch (o.n) {
        case 0:
          desk()
          place('vintage_radio_transceiver', 0.63, 0.8)
          this.prop('metal_toolbox', o, 0.24, 0.8, -0.76, 0, 0.18)
          this.prop('coiled-guitar-cable', o, 0.046, 0.804, 0.78, 0.07, 0.31)
          break
        case 1:
          this.cannon = place('iron-naval-cannon', 1.55)
          break
        case 2:
          place(stoneTypes[o.k], 1.26)
          caption(o.label, 0.83)
          break
        case 3:
          place('old_military_compressor', 1.05)
          this.prop('coiled-rope', o, 0.31, 0, 1.01, 0.81)
          break
        case 4:
          place('ship-anchor', 0.39)
          this.prop('coiled-rope', o, 0.24, 0, 1.16, 0.02)
          break
        case 5:
          place('camera-tripod', 1.34)
          place('roof-prism-binoculars', 0.19, 1.34)
          break
        case 6:
          place('wooden-barrel', 1.04)
          place('white-light-switch', 0.183, 1.04)
          caption(o.k ? '长' : '短', 0.89)
          break
        case 7:
          place(stoneTypes[2], 1.92)
          break
        case 8:
          place('power_box_01', 1.42)
          caption(o.label.slice(2, 3), 1.46)
          break
        case 9:
          desk()
          place('cassette_player', 0.34, 0.8)
          this.playing = bulb(o, 1.152, 0.026)
          break
        case 10:
          this.bones = this.prop('skeleton', o, 1.84, 0.09, 0, 0, r, true)
          break
        case 11:
          place('portable_generator', 1.23)
          break
        case 12:
          place('utility_box_01', 1.69)
          break
      }
      if (o.n < 13) contactShade(this.root, o.x, o.baseY + 0.031, o.z, 1.78, 1.45, 0.61, r, true)
    }
    for (const id of ['wooden-barrel', 'pine-supply-crate-broken', 'oak-trestle-table'])
      this.wear(this.assets[id], 0.27)
    const a = posts[6]
    this.signal = bulb(a, 2, 0.165)
    this.sos = bulb({ x: C + 9, z: C + 676, baseY: 0 }, 23, 1.3)
    this.prop('camera-tripod', a, 1.94)
  }
  dispose() {
    this.lights?.[0].shadow.dispose()
    super.dispose()
  }
  frame(p, s, t, dt = 1 / 30) {
    if (!this.shadow) return
    const q = s.island || { shades: [], angle: 0.24, off: 0, time: t, ruined: !!s.open }
    const { key, fill, rim, renderer } = this.w,
      sm = renderer.shadowMap
    if (!this.previous) {
      const { enabled, type, autoUpdate, needsUpdate } = sm
      this.previous = { enabled, type, autoUpdate, needsUpdate }
    }
    Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
    this.clock.value = q.time
    this.brush(p)
    key.target.position.set(p.x, p.baseY, p.z)
    key.position.copy(key.target.position).addScaledVector(this.sun, 217)
    key.color.setHex(0xbbd5f2)
    key.intensity = 1.68
    fill.color.setHex(0xc4d5ec)
    fill.groundColor.setHex(0x7d8072)
    fill.intensity = 0.36
    rim.color.setHex(0xb9cde6)
    rim.intensity = 0.075
    this.reflect = radius(p.x, p.z) > 478
    this.w.u.surfaceY.value = 0
    const active = !q.ruined && q.off <= q.time
    this.scene.fog.density = q.ruined ? 0.00022 : 0.00115
    this.shaft.set(Math.sin(q.angle), Math.cos(q.angle), +active, q.ruined ? 0 : lampY)
    this.source.visible = active
    this.lampMat.emissiveIntensity = active ? 4 : 0
    this.lens.rotation.y = q.angle
    this.playing.visible = q.music > q.time
    const collapse = q.ruined ? Math.min(1, Math.max(0, (q.time - (q.fall ?? -4)) / 3)) : 0
    this.tower.position.y = tower.baseY - 58 * collapse ** 2
    this.tower.visible = collapse < 1
    this.stop.visible = !q.ruined
    this.ruins.visible = !!q.ruined
    for (const a of this.flowers) a.visible = !!q.ruined
    this.sos.visible = s.done.length >= 5 && !q.ruined
    this.signal.visible = flash(q.time, s.nonce)
    this.cannon.rotation.y = angle(posts[1]) + Math.PI
    if (s.done.length > 1) this.cannon.position.z = posts[1].z + 0.34
    this.bones.visible = s.done.length <= 10
    const near = this.bulbs.slice().sort((a, b) => length(p, a.position) - length(p, b.position))
    for (let i = 0; i < 3; i++) {
      const light = this.lights[i],
        b = near[i]
      if (i === 0) {
        light.shadow.needsUpdate = length(p, b.position) < 16 || !light.shadow.map
      }
      light.position.copy(b.position)
      light.position.y += 0.27
      light.position.x -= 0.31
      light.position.z += 0.36
      light.intensity =
        (8.28 + 0.27 * Math.sin(q.time * 6.13 + i) + 0.23 * Math.cos(q.time * 9.03)) *
        Math.min(1, Math.max(0, 15 - length(p, b.position)))
    }
    this.shades.forEach((m, i) => {
      const a = q.shades[i]
      m.root.visible = !!a && !q.ruined
      if (!m.root.visible) return
      const pos = m.root.position
      const gain = m.seen ? 1 - Math.exp(-dt * 24) : 1
      pos.x += (a.x - pos.x) * gain
      pos.z += (a.z - pos.z) * gain
      pos.y += (a.baseY - pos.y) * gain
      const turn = a.yaw - m.root.rotation.y
      m.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * gain
      m.reach = T.MathUtils.damp(m.reach || 0, a.mode === 'grip' ? 1 : a.mode === 'hunt' ? 0.35 : 0, 8, dt)
      m.seen = true
      m.update({ ...a, reach: m.reach }, t, dt, 0, pos)
    })
  }
}
