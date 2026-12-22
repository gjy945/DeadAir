import * as T from './vendor/three.module.min.js'
import { TerrainView } from './terrain-view.js'
import { matchOutput } from './optics.js'
import { importedEnemy } from './cast.js'
import { lightRay } from './desert-landscape.js'
import { roots } from './garden-roots.js'
import { forest } from './garden-forest.js'
import {
  at,
  goals,
  options,
  tones,
  skyYaw,
  cable,
  stations,
  swingTime,
  between,
  streamSide,
  masonry,
  piers,
} from './garden.js'
const catalog = {}
for (const [dir, list] of Object.entries({
  garden:
    'old-oak-bucket dead-branches spooky-tree aspen bald-cypress european-beech hanging-moss-drape jungle-temple-altar jungle-temple-ruin-column-broken jungle-temple-ruin-doorway jungle-temple-ruin-steps jungle-temple-ruin-wall-broken lady-fern porcini-mushroom rotting-swamp-log swamp-root-tangle',
  island: 'moss-tufts mossy-rocks hanging-moss-long wooden-barrel',
  coast: 'bracken-fern tree-fern elephant-ear-plant storm-lantern open-book',
  aerie: 'long-hanging-vine hanging-vine-curtain',
  desert:
    'coiled-rope lying-amphora broken-amphora wooden-amphora-rack painted-terracotta-amphora ancient-coin-tray pump-water-filter camping-tent canvas-backpack-bedroll',
  deep: 'hose-reel steam-pipe-run',
  models: 'cassette_player metal_toolbox wooden_picnic_table',
  field: 'meadow-grass-patch-far hazel-shrub',
  town: 'stone-water-basin-bamboo-spout',
}))
  for (const k of list.split(' ')) catalog[k] = dir
const { sin, cos, min, max, abs, PI } = Math
const pos = new T.Vector3(),
  shade = new T.Color()
function daylight(v, hdr) {
  const raw = lightRay(hdr)
  const turn = Math.atan2(raw.z, raw.x) - Math.atan2(-cos(skyYaw), -sin(skyYaw))
  v.sun = new T.Vector3(-sin(skyYaw), 0.57, -cos(skyYaw)).normalize()
  v.scene.environment = hdr
  v.scene.environmentRotation.y = -turn
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        sky: { value: hdr },
        turn: { value: turn },
        sun: { value: v.sun },
        air: { value: v.haze },
        amount: v.skyMix,
      },
      vertexShader: `varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
      fragmentShader: `varying vec3 ray;uniform vec3 air,sun;uniform float turn,amount;uniform sampler2D sky;
 void main(){
 vec3 n=normalize(ray);
 vec2 uv=vec2(fract(.5+(atan(n.z,n.x)+turn)*.159154943),.5+asin(clamp(n.y,0.,1.))*.31831);
 vec3 r=texture2D(sky,uv).rgb*vec3(.66,.67,.58);
 vec3 color=pow(r/(r+vec3(.89)),vec3(.46));
 float d=max(dot(n,sun),0.);
 vec3 light=vec3(1.,.85,.62)*(.31*pow(d,45.)+.54*pow(d,1736.)+.39*smoothstep(.99989,.99995,d));
 gl_FragColor=vec4(mix(air,color+light,amount*smoothstep(-.06,.38,n.y)),1.);
 }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -50
  v.root.add(sky)
}
export class GardenView extends TerrainView {
  async build() {
    const [sky] = await Promise.all([
      this.loadAssets('coast', [], ['sun'], ['bark', 'leaf'], catalog),
      this.loadAssets('island', [], [], ['mud', 'moss']),
    ])
    if (!sky || this.closed) return
    this.size = {}
    for (const [name, o] of Object.entries(this.assets))
      this.size[name] = new T.Box3().setFromObject(o, true).getSize(new T.Vector3())
    this.daylight()
    this.shadow.camera.far = 245
    this.shadow.camera.updateProjectionMatrix()
    this.skyMix = { value: 0 }
    daylight(this, sky[0])
    this.scene.fog = new T.FogExp2(0x193b36, 0.014)
    this.sources = []
    this.w.optics.u.hazeNoise.value = this.maps['mud-arm']
    this.lamps = Array.from({ length: 6 }, (_, i) => {
      const lamp = new T.PointLight(0xffffff, 0, 23, 1.87)
      if (!i) {
        lamp.castShadow = true
        lamp.shadow.autoUpdate = false
        lamp.shadow.mapSize.set(1024, 1024)
        lamp.shadow.camera.near = 0.07
        lamp.shadow.bias = -0.00038
        lamp.shadow.normalBias = 0.023
      }
      this.root.add(lamp)
      return lamp
    })
    roots(this)
    forest(this)
    this.sites()
    this.fliers()
    this.dog = importedEnemy(this.w.map)
    this.root.add(this.dog.root)
    matchOutput(this.root)
    this.built = true
  }
  prop(id, p, dx, dz, h, offset = 0, yaw = 0, wide = false) {
    const size = this.size[id],
      scale = h / (wide ? max(size.x, size.z) : size.y)
    return this.put(id, p.x + dx, p.baseY + offset, p.z + dz, yaw, scale)
  }
  glow(x, y, z, color, power) {
    this.sources.push({ x, y, z, color, power })
  }
  sites() {
    const prop = (...args) => this.prop(...args)
    const arch = 'jungle-temple-ruin-doorway',
      wall = 'jungle-temple-ruin-wall-broken',
      col = 'jungle-temple-ruin-column-broken',
      altar = 'jungle-temple-altar'
    for (const { a, dx, dz, h, sink } of piers) {
      prop(col, a, dx, dz, h, -sink, dz ? PI / 2 : 0)
      const side = Math.sign(dx || dz)
      prop('hanging-moss-drape', a, dx, dz, h * 0.49, h * 0.35, 0.53 * side)
      prop('lady-fern', a, dx + 0.94, dz - h * 0.21, 1.25, -0.22, side)
      prop('moss-tufts', a, dx - 0.27, dz - h * 0.24, 0.48, -0.08, -side)
      if (dx) prop('long-hanging-vine', a, dx + side * 0.11, 0.74, 5.23, 1.3)
    }
    for (const a of goals) {
      const { n, x, z, baseY: y } = a
      const warm = n < 5 || n === 9
      // The ruined doorways have collapsed masonry and roots between the columns.
      for (let j = 0; j < 53; j++) {
        const r = a.r * (0.29 + 0.64 * abs(sin(73 * j + n))),
          angle = 2.4 * j + n
        const dx = r * sin(angle),
          dz = r * cos(angle)
        if (
          [-1, 1].some((side) => {
            const b = at(a.m + side * r)
            return Math.hypot(x + dx - b.x, z + dz - b.z) < 2.6
          })
        )
          continue
        const type = [
          'dead-branches',
          'moss-tufts',
          'swamp-root-tangle',
          'bracken-fern',
          'mossy-rocks',
          'meadow-grass-patch-far',
        ][j % 6]
        prop(type, a, dx, dz, 0.88 + abs(sin(43 * j)) * 2.28, -0.09, angle, true)
        if (j % 5 === 3) prop('lady-fern', a, dx - 0.47, dz + 0.38, 0.95, -0.12, angle * 0.71)
        if (j % 4 === 1) prop('moss-tufts', a, dx + 0.62, dz - 0.49, 0.26, -0.04, -angle)
      }
      if (n === 13) {
        this.glow(x + 6, y + 6.8, z + 0.36, 0x75fcd2, 290)
        this.glow(x - 2, y + 3, z - 3, 0x6a83d4, 86)
      }
      if (n !== 2 && n !== 7)
        this.glow(x - 0.75, y + 1.68, z + 0.53, warm ? 0xffbc69 : 0x85e1f6, n === 14 ? 58 : 29)
      for (const { k, h, f, dx, dz } of masonry(a)) {
        const stone = prop(k % 3 ? col : wall, a, dx, dz, h, -0.45, 1.3 - f)
        stone.rotation.z = 0.16 * sin(k * 30)
        prop('hanging-moss-drape', a, dx, dz, h * 0.57, h * 0.3, 1.3 - f)
        prop('lady-fern', a, dx - 0.63, dz + 0.51, 1.34, -0.11, f)
      }
      if (n === 0) {
        prop('camping-tent', a, 5, -1, 2.8, -0.07, -0.69)
        prop('canvas-backpack-bedroll', a, 3.28, 0.64, 0.88, -0.02, 0.26)
        prop('wooden_picnic_table', a, -3, 1, 0.87, -0.04, -0.62)
        prop('open-book', a, -3.1, 0.8, 0.63, 0.83, 0.37, true)
        prop('metal_toolbox', a, -2.57, 1.3, 0.26, 0.82, 0.9)
        prop('wooden-amphora-rack', a, 0, 0, 0.8, -0.05)
        this.pot = prop('painted-terracotta-amphora', a, 0, 0, 0.94, 0.56)
        prop('storm-lantern', a, -1.04, 0.48, 0.56)
        prop('broken-amphora', a, 1.18, -0.43, 0.51, -0.08, 0.2)
        prop('lying-amphora', a, 1.39, 0.68, 0.53, -0.01, 0.58)
        prop('coiled-rope', a, -1.08, -0.77, 0.86, 0.02, 0.64, true)
      } else if (n === 1 || n === 10) {
        prop(arch, a, 0.2, -2.8, 6, -0.03, 0.4)
        prop('broken-amphora', a, 0, 0, 1.04, -0.06)
        prop('hanging-vine-curtain', a, 1, -2, 4.6, 1.14)
        prop('lying-amphora', a, -0.76, 0.38, 0.58, 0.02, 2.54)
      } else if (n === 2) {
        for (const b of options(a)) {
          prop('mossy-rocks', b, 0, 0, 0.81, -0.22)
          prop('rotting-swamp-log', b, 0, -0.76, 0.68 + 0.13 * b.k, -0.14, b.k * 0.81)
          prop('broken-amphora', b, -0.93, 0.2, 0.51, -0.1, b.k)
          prop('bracken-fern', b, 0.65, -0.3, 0.8, -0.12, b.k)
          prop('moss-tufts', b, -0.34, 0.48, 0.28, -0.06)
          this.glow(b.x, y + 1.39, b.z, tones[b.k], 16)
          for (let j = 0; j < 8; j++) {
            const m = prop(
              'porcini-mushroom',
              b,
              sin(j * 7.3 + b.k) * j * 0.154,
              cos(j * 7.3 + b.k) * j * 0.154,
              (0.86 - 0.074 * j) * (1 + 0.18 * sin(b.k * 7 + j)),
              0.37 - j * 0.052,
              j,
            )
            m.traverse((o) => {
              if (o.isMesh) {
                o.material = o.material.clone()
                o.material.emissive.setHex(tones[b.k])
                o.material.emissiveIntensity = 0.068
              }
            })
          }
        }
      } else if (n === 3) {
        prop('swamp-root-tangle', a, 0, 0, 0.96, -0.16)
        this.tape = prop('cassette_player', a, 0, 0.18, 0.53, 0.54, 0.41)
        prop('wooden-barrel', a, 0, 0, 0.62, -0.03)
        prop('rotting-swamp-log', a, -1, -1.1, 1.8, -0.31, 0.48)
      } else if (n === 4) {
        for (const b of options(a)) {
          prop(altar, b, 0, 0, 1.03, -0.12, 0.21)
          if (b.k === 2)
            for (const side of [-1, 1])
              prop('jungle-temple-ruin-steps', b, side * 0.44, 0, 0.78, 0.9, side * 0.08, true)
          else prop(b.k ? wall : col, b, 0, 0, 0.82, 0.91, 0, true)
        }
        prop(arch, a, 1, -4, 8, -0.27, -0.13)
      } else if (n === 5) {
        prop('stone-water-basin-bamboo-spout', a, 0, 0, 1.06, -0.06)
        const roof = prop(arch, a, 0, 0, 12.8, 17.3, PI / 2)
        roof.rotation.z = PI
        for (const k of [-1, 1]) {
          prop('bald-cypress', a, k * 7, -9, 25, -2.24, 2.44)
          prop('long-hanging-vine', a, -1, k * 4.5, 12, 3.5, 0.7)
        }
      } else if (n === 6) {
        prop('wooden-barrel', a, 0, 0, 0.91)
        this.knot = prop('coiled-rope', a, 0, 0, 0.97, 0.91, 0.48, true)
      } else if (n === 7) {
        prop(altar, a, 0, 0, 1, -0.03)
        prop('ancient-coin-tray', a, 0, 0, 1.2, 0.97, 0, true)
        this.dial = prop('jungle-temple-ruin-column-broken', a, 0, 0, 0.82, 1.03)
        this.dial.rotation.x = -0.73
      } else if (n === 8) {
        prop('hose-reel', a, 2.45, -1.4, 2.15, -0.18, 0.21)
        for (const b of [a, stations[cable + 1]]) {
          for (const side of [-1, 1]) {
            prop('spooky-tree', b, side * 12, 1.6, 24, -0.72, 0.58 + side)
            prop('bald-cypress', b, side * 13, 7, 39, -1.6, side)
            prop('hanging-vine-curtain', b, side * 5, 3, 7.5, 2.1, 0.27)
          }
          prop('swamp-root-tangle', b, -5.9, 1.82, 0.93, -0.32)
          prop('wooden-barrel', b, -2.82, 1.42, 1.27, -0.12)
          prop('coiled-rope', b, -2.4, 1.4, 1.4, 0.03, 0.27, true)
        }
        this.baskets = Array.from({ length: 5 }, () => {
          const basket = prop('old-oak-bucket', a, 0, 0, 2.78, 0, 0, true)
          const carrier = new T.Group()
          carrier.add(basket)
          basket.position.set(0, -0.19, 0)
          basket.scale.y *= 0.43
          this.root.add(carrier)
          for (const side of [-1, 1]) {
            const vine = prop('long-hanging-vine', a, 0, 0, 5.36)
            carrier.add(vine)
            vine.position.set(side * 1.19, 0.44, 0)
            vine.rotation.z = side * 0.21
          }
          return carrier
        })
      } else if (n === 9) {
        this.log = prop('rotting-swamp-log', a, 0, 0, 1.02, -0.16, 0.21)
        prop('steam-pipe-run', a, 0.02, 0.23, 4.4, 0.03, 0.42, true)
      } else if (n === 11 || n === 12) {
        prop('pump-water-filter', a, 0, 0, 1.62, -0.03)
        prop('steam-pipe-run', a, -1.45, -0.38, 5.1, -0.14, 0.23, true)
        prop('hose-reel', a, -2, -0.53, 1.05)
      } else if (n === 13) {
        prop('stone-water-basin-bamboo-spout', a, 0, 0, 1.13, -0.08)
        const water = new T.MeshPhysicalMaterial({
          color: 0x74a9a3,
          envMapIntensity: 1.15,
          normalMap: this.maps['mud-n'],
          normalScale: new T.Vector2(0.19, 0.19),
          metalness: 0.24,
          roughness: 0.12,
          transparent: true,
          opacity: 0.79,
          emissive: 0x164740,
        })
        const drop = new T.SphereGeometry(1, 128, 96)
        const points = drop.attributes.position
        for (let i = 0; i < points.count; i++) {
          const h = points.getY(i),
            r = 1 - 0.38 * h + 0.016 * sin(points.getX(i) * 21 + h * 7)
          points.setXYZ(i, points.getX(i) * r, h + 0.3 * h * h, points.getZ(i) * r)
        }
        drop.computeVertexNormals()
        this.heart = new T.Mesh(drop, water)
        this.heart.position.set(x, y + 9.7, z)
        this.root.add(this.heart)
        for (let j = 0; j < 22; j++) {
          const f = (j * PI) / 11
          if (cos(f) > 0.76 || sin(f) < -0.91) continue
          const o = prop('bald-cypress', a, cos(f) * 20, sin(f) * 20, 44, -1.6, f)
          if (j % 3 === 1) {
            o.rotation.x = PI
            o.position.y = y + 56
          }
          prop('long-hanging-vine', a, cos(f) * 8, sin(f) * 8, 18, 4 + (j % 8), f)
        }
      } else {
        prop(arch, a, 0, -0.83, 6.4, -0.2)
        for (const side of [-1, 1]) {
          prop('swamp-root-tangle', a, side * 3, 0.75, 1.34, -0.3, side * 0.67)
          prop('mossy-rocks', a, side * 2.8, 1.58, 0.92, -0.15, -side * 0.71)
        }
        for (const side of [-1, 1]) prop('hanging-vine-curtain', a, side * 2.13, 0.13, 4.85, 0.88, 0.23)
      }
    }
  }
  fliers() {
    // Falling spray is backlit. The two curtains follow the sag of the line
    // instead of being pinned to the player's camera.
    const spray = new T.BufferGeometry(),
      drops = []
    for (let i = 0; i < 7800; i++) {
      const f = i % 2 ? 0.24 + 0.2 * ((i * 0.613) % 1) : 0.63 + 0.19 * ((i * 0.613) % 1)
      const u = between(stations[cable], stations[cable + 1], f)
      const x = u.x - streamSide(f) * 3.32 + sin(17 * i) * 0.92
      const y = u.baseY - 24 * sin(f * PI)
      drops.push(x, y, u.z, x, y + 0.14 + 0.23 * abs(sin(i)), u.z)
    }
    spray.setAttribute('position', new T.Float32BufferAttribute(drops, 3))
    const rain = new T.LineSegments(
      spray,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { time: this.clock },
        vertexShader: `uniform float time;varying float fade;void main(){
 float phase=fract(position.z*127.8+position.x*32.74+time*.26);
 vec3 p=position+vec3(.26*sin(phase*5.),34.-42.*phase*phase,0.);
 vec4 view=modelViewMatrix*vec4(p,1.);
 fade=.39*smoothstep(0.,.34,phase)*(1.-smoothstep(32.,115.,-view.z));
 gl_Position=projectionMatrix*view;}`,
        fragmentShader: `varying float fade;void main(){gl_FragColor=vec4(.77,.9,.98,fade);}`,
      }),
    )
    rain.frustumCulled = false
    this.root.add(rain)
    this.fire = new T.BufferGeometry()
    const attr = new T.Float32BufferAttribute(new Float32Array(620 * 3), 3)
    this.fire.setAttribute('position', attr)
    this.fire.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(attr.array.length), 3))
    const glow = new T.Points(
      this.fire,
      new T.ShaderMaterial({
        uniforms: { height: { value: this.w.renderer.domElement.height } },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexColors: true,
        vertexShader: `uniform float height;varying vec3 light;void main(){vec4 a=modelViewMatrix*vec4(position,1.);light=color*(1.-smoothstep(25.,79.,-a.z));gl_Position=projectionMatrix*a;gl_PointSize=clamp(.12*height/max(.6,-a.z),2.,.047*height);}`,
        fragmentShader: `varying vec3 light;void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d);gl_FragColor=vec4(light,exp(-r*174.)+.21*exp(-r*21.));}`,
      }),
    )
    glow.frustumCulled = false
    this.root.add(glow)
  }
  swarm(q, t, list) {
    const { position, color } = this.fire.attributes
    let j = 0
    const add = (x, y, z, tint, gain) => {
      position.setXYZ(j, x, y, z)
      shade.setHex(tint).multiplyScalar(gain)
      color.setXYZ(j++, shade.r, shade.g, shade.b)
    }
    for (const a of list.slice(0, 9))
      for (let i = 0; i < 29; i++) {
        const phase = i * 31.1 + a.x + t * (0.25 + 0.023 * i)
        add(
          a.x + sin(phase) * (0.45 + 0.09 * i),
          a.y + cos(1.4 * phase) * 0.8 + 0.045 * i,
          a.z + cos(phase * 0.76) * (0.34 + i * 0.082),
          a.color,
          0.61 + 0.46 * sin(phase * 2),
        )
      }
    if (q.trail?.until > q.time) {
      for (let i = 0; i < 98; i++) {
        const r = (i * 0.43 + t * 3) % 42,
          a = at(q.trail.m + q.trail.dir * r)
        add(
          a.x + 0.43 * sin(i * 26 + t),
          a.baseY + 1.1 + 0.46 * cos(t * 2.3 + i),
          a.z + 0.44 * cos(i * 5 + t),
          0xd9ff88,
          1.56 * (1 - r / 45),
        )
      }
    }
    const a = goals[5]
    for (let i = 0; i < 160; i++)
      add(
        a.x + 1.2 * sin(733 * i),
        a.baseY + ((i * 2.53 + t * 1.2) % 10),
        a.z + 1.2 * cos(373 * i),
        0x82efff,
        0.94,
      )
    this.fire.setDrawRange(0, j)
    position.needsUpdate = color.needsUpdate = true
  }
  frame(p, s, t, dt, opts = {}, players = [p]) {
    if (!this.built) return
    const q = s.garden || { time: t },
      n = s.done?.length || 0,
      y = p.baseY || 0
    const { renderer, key, fill, rim } = this.w,
      sm = renderer.shadowMap
    if (!this.previous) {
      const { enabled, type, autoUpdate, needsUpdate } = sm
      this.previous = { enabled, type, autoUpdate, needsUpdate }
    }
    Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
    pos.set(p.x, y + 1.4, p.z)

    const high = T.MathUtils.smoothstep(y, 24, 165),
      underground = T.MathUtils.smoothstep(-y, 1, 60)
    this.skyMix.value = 0.16 + 0.84 * high
    const fog = this.scene.fog
    fog.color.setHex(0x375250).lerp(shade.setHex(0xc0c4ad), high).lerp(shade.setHex(0x14313b), underground)
    fog.density = 0.018 - 0.011 * high + 0.007 * underground
    const extinction = 3.34 / fog.density
    for (const { group, bounds, range } of this.groves)
      group.visible = bounds.distanceToPoint(pos) < min(extinction, range)
    this.haze.copy(fog.color).convertLinearToSRGB()
    this.scene.environmentIntensity = 0.14 + 0.18 * high - 0.065 * underground
    key.target.position.copy(pos)
    key.position.copy(pos).addScaledVector(this.sun, 172)
    key.color.setHex(0xffddaa)
    key.intensity = (1.41 + 1.23 * high) * (1 - underground)
    fill.color.setHex(0xbcd8e9)
    fill.groundColor.setHex(0x92916c)
    fill.intensity = 0.44 + 0.17 * high - 0.24 * underground
    rim.color.setHex(0x96c6ce)
    rim.intensity = 0.16 + 0.1 * high
    this.scene.userData.terminalSun = this.shadow
    this.scene.userData.garden = true
    const list = []
    for (const a of this.sources) {
      a.range = Math.hypot(a.x - pos.x, a.y - pos.y, a.z - pos.z)
      if (a.range < 68) list.push(a)
    }
    list.sort((a, b) => a.range - b.range)
    this.lamps.forEach((l, i) => {
      const a = list[i],
        u = this.w.optics.u
      l.intensity = a
        ? a.power * (1 - T.MathUtils.smoothstep(a.range, 16, 26)) * (1 + 0.07 * sin(t * 1.85 + i))
        : 0
      if (a) {
        l.position.set(a.x, a.y, a.z)
        l.color.setHex(a.color)
      }
      if (!i) l.shadow.needsUpdate = l.intensity > 0 || !l.shadow.map
      if (i < 5) {
        u.hazeLights.value[i].set(l.position.x, l.position.y, l.position.z, l.intensity / 25)
        u.hazeTints.value[i].copy(l.color)
      }
    })
    this.clock.value = t
    this.swarm(q, t, list)
    this.pot.visible = !n
    this.tape.visible = n <= 3
    this.knot.visible = n <= 6
    this.log.rotation.z = n > 9 ? 0.46 : 0
    this.dial.rotation.y = n > 7 ? skyYaw : n === 7 ? p.yaw : 0
    this.heart.scale.set(6.48, 7.53 + 0.31 * sin(t * 0.85), 6.48)
    this.heart.rotation.y = t * 0.039
    this.dog.root.visible = !!q.hound
    if (q.hound) {
      const d = q.hound
      this.dog.root.position.set(d.x, d.baseY, d.z)
      this.dog.root.rotation.y = d.yaw
      this.dog.update(d, t, dt)
    }
    const riding = Array.isArray(players) ? players.filter((a) => a.basket && !a.out) : []
    this.baskets.forEach((o, i) => {
      const a = i ? riding[i - 1] : goals[8]
      o.visible = i ? !!a : !riding.includes(p)
      if (!o.visible) return
      o.position.set(a.x, a.baseY, a.z)
      if (i) o.rotation.z = (a.sway || 0) * 0.038 * sin((PI * a.basket) / swingTime)
    })
  }
  dispose() {
    for (const { group } of this.groves || []) for (const o of group.children) o.dispose()
    super.dispose()
  }
}
