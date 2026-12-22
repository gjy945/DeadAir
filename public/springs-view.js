import { cataracts } from './springs-mist.js'
import * as T from './vendor/three.module.min.js'
import { TerrainView } from './terrain-view.js'
import { matchOutput } from './optics.js'
import { galleries, mineralSteps } from './springs-stone.js'
import {
  along,
  place,
  axis,
  goals,
  low,
  width,
  roof,
  hall,
  outside,
  springSide,
  reef,
  seam,
  warmLine,
  steam,
  band,
  origin,
  floor,
} from './springs.js'
const { min, max, sin, cos, PI, abs } = Math
const assets = {}
for (const [dir, names] of Object.entries({
  springs:
    'basalt-columns limestone-boulder-set dungeon-stone-stairs tiled-pool-room-arched-wall tiled-pool-room-floor steel-canteen cappuccino-cup-and-saucer white-enamel-mug',
  karst:
    'column spire limestone-boulder-flat limestone-boulder-medium limestone-boulder-small limestone-boulder-large limestone-rock-small',
  coast: 'storm-lantern folded-towel-stack open-book',
  models: 'metal_office_desk vintage_video_camera old_gas_mask painted_wooden_bench vintage_suitcase',
  desert: 'camera-tripod coiled-rope canvas-backpack-bedroll',
  aerie: 'wooden-ladder',
}))
  for (const k of names.split(' ')) assets[k] = dir
function sky(v, blue) {
  const o = new T.Mesh(
    new T.SphereGeometry(1, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { blue: { value: blue } },
      vertexShader:
        'varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
      fragmentShader: `
 varying vec3 ray;uniform sampler2D blue;
 void main(){
   vec3 n=normalize(ray);
   vec2 uv=vec2(.5+atan(n.z,n.x)*.159155,.5+asin(max(n.y,0.))*.31831);
   vec3 l=texture2D(blue,uv).rgb;
   float cloud=dot(l,vec3(.31,.46,.23))*.34;
   vec3 midnight=vec3(.021,.046,.129)+pow(cloud/(cloud+.25),.9)*vec3(.29,.38,.68);
   vec3 haze=vec3(.235,.302,.445);
   gl_FragColor=vec4(mix(haze,midnight,smoothstep(-.035,.19,n.y)),1.);
 }`,
    }),
  )
  o.frustumCulled = false
  o.renderOrder = -5
  v.root.add(o)
  v.sky = o
}
// Sheets of falling spray separate into droplets and break into a shallow ring.
function spray(v) {
  const drops = [],
    data = []
  for (const side of [-1, 1]) {
    const a = place(20.17, side * 1.32)
    for (let i = 0; i < 8800; i++) {
      drops.push(a.x, a.baseY, a.z)
      data.push(i / 8800, sin(i * 215.5) * 0.5 + 0.5, cos(i * 3.74) * 0.5 + 0.5, side)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(drops, 3))
  g.setAttribute('seed', new T.Float32BufferAttribute(data, 4))
  const m = new T.ShaderMaterial({
    uniforms: { time: v.clock },
    depthWrite: false,
    transparent: true,
    vertexShader: `
  attribute vec4 seed;uniform float time;varying float light;
  void main(){
   float a=fract(seed.x+time*(.91+.19*seed.z));
   vec3 p=position;
   p.y=-2.46+(1.-a*a)*(2.64+seed.w*.16);
   p.z+=1.54*a-.052+seed.z*.13+.12*sin(seed.y*32.+time*2.);
   p.x+=(seed.y-.5)*(.42+.41*a)+.039*sin(p.y*4.+time*5.);
   if(seed.z<.16){
     p.y=-2.43+.6*a*(1.-a);
     p.x+=.71*a*cos(seed.x*121.);
     p.z+=.66+.7*a*sin(seed.x*121.);
   }
   vec4 eye=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*eye;
   gl_PointSize=clamp((3.+seed.z*38.)/max(.07,-eye.z),1.,22.);
   light=.11+.26*a;
  }`,
    fragmentShader: `
  varying float light;
  void main(){vec2 a=gl_PointCoord-.5;gl_FragColor=vec4(.79,.94,.98,light*(1.-smoothstep(.11,.5,length(a*vec2(1.8,1.)))));}
 `,
  })
  const o = new T.Points(g, m)
  o.frustumCulled = false
  o.renderOrder = 2
  v.root.add(o)
  v.spray = o
}
export class SpringView extends TerrainView {
  async build() {
    const [skies, clouds] = await Promise.all([
      this.loadAssets('desert', [], ['moon'], [], assets),
      this.loadAssets('summit', [], ['squall'], []),
      this.loadAssets('springs', [], [], ['calcite', 'flint', 'fault']),
    ])
    if (!skies || this.closed) return
    this.scene.environment = skies[0]
    this.scene.environmentIntensity = 0.32
    this.scene.fog = new T.FogExp2(0x18333a, 0.024)
    this.scene.userData.karst = true
    this.w.optics.u.hazeNoise.value = this.maps['fault-arm']
    this.sizes = {}
    for (const [name, model] of Object.entries(this.assets))
      this.sizes[name] = new T.Box3().setFromObject(model, true).getSize(new T.Vector3())
    for (const name of ['tiled-pool-room-arched-wall', 'tiled-pool-room-floor', 'metal_office_desk']) {
      this.assets[name].traverse((o) => {
        if (o.isMesh) {
          o.material.color.multiplyScalar(0.44)
          o.material.envMapIntensity = 0.36
        }
      })
    }
    this.daylight()
    Object.assign(this.shadow.camera, { left: -25, right: 25, bottom: -25, top: 25, near: 0.08, far: 175 })
    this.shadow.camera.updateProjectionMatrix()
    this.sources = []
    this.groups = []
    this.lights = []
    this.scene.background = new T.Color(0x1a353c)
    sky(this, clouds[0])
    galleries(this)
    spray(this)
    cataracts(this)
    const root = this.root
    this.root = this.interior = new T.Group()
    root.add(this.interior)
    this.dress()
    this.landmarks(root)
    this.root = root
    for (let i = 0; i < 6; i++) {
      const lamp = new T.PointLight(0xffffff, 0, 26, 1.87)
      if (!i) {
        lamp.castShadow = true
        lamp.shadow.mapSize.set(1024, 1024)
        lamp.shadow.camera.near = 0.06
        lamp.shadow.normalBias = 0.019
        lamp.shadow.bias = -0.0003
      }
      this.lights.push(lamp)
      this.root.add(lamp)
    }
    this.bounce = new T.PointLight(0xffe6c4, 1.9, 12)
    this.root.add(this.bounce)
    matchOutput(this.root)
    this.built = true
  }
  prop(id, d, x, h, offset = 0, yaw = 0, long = false) {
    const p = place(d, x),
      b = this.sizes[id],
      k = h / (long ? max(b.x, b.y, b.z) : b.y)
    return this.put(id, p.x, p.baseY + offset, p.z, yaw, k)
  }
  light(d, x, y, color, power) {
    const a = place(d, x)
    this.sources.push({ d, x: a.x, z: a.z, y: a.baseY + y, color, power })
  }
  lantern(d, x, y = 0) {
    this.prop('storm-lantern', d, x, 0.47, y, d * 0.39)
    this.light(d, x + 0.12, y + 0.41, 0xffb46b, 10.5)
  }
  dress() {
    let seed = 731
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const types = [
      'limestone-boulder-medium',
      'limestone-boulder-small',
      'limestone-boulder-flat',
      'limestone-boulder-large',
    ]
    for (let a = -5; a < 2650; a += 40) {
      const base = this.root
      this.root = new T.Group()
      base.add(this.root)
      this.groups.push({ d: a + 20, group: this.root })
      for (let d = a; d < a + 40 && d < 2640; d += 0.53 + 2.21 * rand()) {
        const side = rand() < 0.5 ? -1 : 1,
          r = width(d),
          h = roof(d) - floor(d),
          big = hall(d)
        const k = types[Math.floor(rand() * 4)]
        if (d > 13 && d < 27) continue
        const size = min(r * 0.63, 1 + rand() * 3.3 + big * 11)
        const z = this.prop(k, d, side * (r - 0.14), size, -size * 0.17, rand() * 6, true)
        z.rotation.z = (rand() - 0.5) * 0.4
        if (d > 24 && low(d) < 0.5 && rand() > 0.52) {
          const length = h * (0.39 + 0.61 * rand())
          const o = this.prop(
            rand() < 0.5 ? 'spire' : 'column',
            d,
            side * r * 0.93,
            length,
            -length * 0.27,
            rand() * PI,
          )
          o.scale.x *= 0.5
          o.scale.z *= 0.53
          if (rand() < 0.7) {
            o.rotation.x = PI
            o.position.y = floor(d) + h * 0.99
          } else o.position.y -= length * 0.28
        }
        if (d > 30 && d < 1550) {
          const span = 0.3 + rand() * 0.84
          this.prop('limestone-boulder-set', d, side * (r * 0.57), span, -0.08, d, true)
          if (rand() < 0.39)
            this.light(d, side * r * 0.64, 0.64, rand() < 0.54 ? 0x75dace : 0xa6bcff, 4 + rand() * 9)
        }
        if (d > 1590 && d < 1920) {
          const rock = this.prop(
            k,
            d,
            reef(d) + side * (2.25 + rand() * 1.2),
            2.3 + rand() * 1.58,
            -1.02,
            d,
            true,
          )
          rock.scale.y *= 1.22
        }
        if (d > 1940 && d < 2580) {
          const scale = 5 + rand() * 17
          this.prop(
            'basalt-columns',
            d,
            side * (10 + rand() * 19 + scale * 0.41),
            scale,
            -scale * 0.42,
            rand() * 6,
          )
        }
      }
      this.root = base
    }
    for (let d = 1588; d < 2610; d += 33) {
      const x = d < 1920 ? reef(d) : 0
      this.light(d, x + (d % 2 ? 1 : -1) * 2, 3.2, 0x78d0ed, 53)
    }
  }
  landmarks(outsideGroup) {
    const p = (...a) => this.prop(...a)
    const stair = p('dungeon-stone-stairs', 6, 0, 2.91, -1.23, PI)
    stair.scale.x = stair.scale.z = 1
    mineralSteps(this, stair)
    // Break the straight parapet with calcite growth along the spring.
    // Keep the centre clear and leave a recess for the book and lantern.
    for (const side of [-1, 1]) {
      for (let j = 0; j < 32; j++) {
        const d = 1.94 + j * 0.266 + 0.065 * sin(19 * j + side)
        if (side < 0 && Math.abs(d - 6) < 0.69) continue
        const bank = side * (2.07 + 0.21 * sin(1.84 * d + side) + 0.09 * cos(4.9 * j))
        const size = 0.75 + 0.39 * (0.5 + 0.5 * sin(1.36 * d + side)) + 0.23 * cos(12 * j)
        const face = p(j % 3 ? 'limestone-boulder-set' : 'limestone-boulder-medium',
          d, bank, size, -0.35, 3.7 * j, true)
        face.scale.y *= 0.86
        face.rotation.x = 0.23 * sin(j * 7.46)
        face.rotation.z = 0.25 * side * cos(j * 4.61)
        for (let k = 0; k < 3; k++) {
          const scale = 0.07 + 0.25 * cos(6.62 * j + 7 * k + side) ** 2
          p('limestone-rock-small', d + k * 0.075, side * (1.37 + 0.22 * sin(k * 17 + j)),
            scale, 0.013 - 0.24 * scale, 1.38 * j + 0.91 * k, true)
        }
      }
    }
    p('canvas-backpack-bedroll', 10.9, 1.4, 0.83, -0.03, 0.2)
    p('painted_wooden_bench', 12, -2.35, 0.82, -0.05, PI / 2)
    p('folded-towel-stack', 12, -2.35, 0.29, 0.42, 0.9)
    p('folded-towel-stack', 14.28, -2.72, 0.24, 0.37, -0.37)
    p('white-enamel-mug', 14.15, -2.49, 0.17, 0.341)
    p('open-book', 6, -0.94, 0.68, 0.17, 0.1, true)
    this.lantern(6, -1.37, 0.18)
    this.sources.at(-1).power = 3.25
    this.lantern(12, 1.17)
    this.lantern(16, -2.58, 0.635)
    this.sources.at(-1).power = 4.4
    this.light(17.3, 0.65, 0.52, 0x76c5bb, 4.1)
    this.light(19.51, 0.65, 3.89, 0xc2e4ff, 28)
    for (const side of [-1, 1]) {
      // The outcrop breaks through the mineral shelf. Sink the base of each
      // rock into the bank and keep the lantern and the cup on bare stone.
      for (let j = 0; j < 24; j++) {
        const d = 13.9 + j * 0.28 + 0.085 * sin(6.8 * j + side)
        if (side < 0 && d < 14.8) continue
        const x = side * (2.08 + 0.12 * cos(11.1 * j) + 0.25 * sin(d * 2.2 + side) ** 2)
        const h = 0.15 + 0.43 * (0.5 + 0.5 * sin(21.1 * j + side)) ** 2
        p(
          j % 3 ? 'limestone-rock-small' : 'limestone-boulder-set',
          d,
          x,
          h,
          -2.4 - floor(d) - 0.24 * h,
          2.4 * j + side,
          true,
        )
      }
      for (let j = 0; j < 9; j++) {
        const d = 17.6 + 0.45 * j + 0.32 * sin(11 * j + side)
        const x = side * (3.71 + 0.25 * sin(27 * j + side))
        const h = 0.81 + 0.28 * j + 0.68 * cos(j * 8.2 + side)
        const pillar = p('spire', d, x, h, -2.4 - floor(d) - 0.28 * h, 3.1 * j + side)
        pillar.scale.x *= 0.64
        pillar.rotation.z = side * 0.19 * sin(5.1 * j)
        if ((j + side) % 3 === 0) {
          pillar.rotation.x = PI
          pillar.position.y = roof(d) - 0.12
          pillar.scale.y *= 1.39
        }
      }
    }
    p('wooden-ladder', 20.94, 0.21, 5.36, -0.32, 0.17)
    p('coiled-rope', 20, 1.32, 0.59, 0.1, 0, true)
    this.flasks = []
    for (const side of [-1, 1]) {
      p('limestone-boulder-flat', 338, side * 7, 0.71, -0.31, side * 0.45)
      this.flasks.push(p('steel-canteen', 338, side * 7, 0.43, 0.36, 0.4))
      this.light(338, side * 7, 0.97, 0xffd29c, 16)
    }
    for (const d of [49, 228, 295, 385, 550, 675, 918, 1077, 1288, 1400, 1569]) {
      const dx = width(d) * 0.58
      p('limestone-boulder-flat', d, dx, 0.83, -0.3, 0.8)
      this.lantern(d, dx, 0.47)
    }
    for (let d = 562; d < 752; d += 2.87) {
      const x = warmLine(d)
      const piece = p(
        'limestone-boulder-set',
        d,
        x + 1.53 * cos(d * 2.19),
        1.38 + 0.83 * sin(d * 3.23),
        0.061,
        d * 0.21,
        true,
      )
      piece.scale.y *= 1.37
      if (sin(d) > 0.59) this.light(d, x, 0.39, 0xe6faff, 2.24)
    }
    for (const d of [992, 2260]) {
      p('camera-tripod', d, 0.59, 1.32, -0.03, 0.31)
      p('vintage_video_camera', d, 0.59, 0.68, 1.22, PI, true)
      p('vintage_suitcase', d, -1.36, 0.85, 0.12, 0.52, true)
      this.lantern(d - 1, -1.45, 0.23)
      this.light(d + 3, 0.4, 3.49, 0x97d6ff, 24)
    }
    this.vent = p('steel-canteen', 1350, 0.1, 0.45, 0.52)
    p('limestone-boulder-set', 1350, 0, 2.35, 0.03, 0.7, true)
    this.light(1350, 0.14, 0.65, 0xfec29d, 13)
    p('old_gas_mask', 1585, 0, 0.58, 0.44, 0.44, true)
    p('limestone-boulder-flat', 1585, 0.2, 0.63, -0.19)
    this.lantern(1585, 1.12, 0.21)
    p('coiled-rope', 1922, reef(1922), 1.03, 0.17, 0.22, true)
    this.lantern(1922, reef(1922) + 1.13)
    this.lantern(2643, -1.42)
    p('coiled-rope', 2643, -0.83, 0.77, 0.014, 2, true)
    this.root = outsideGroup
    for (const side of [-1, 1]) {
      const x = seam(3030) + side * 0.4
      for (let j = 0; j < 9; j++) {
        const scale = 0.3 + 0.15 * cos(j * 7.698)
        const rock = p(
          'limestone-rock-small',
          3030 + sin(j * 3.61) * 1.07,
          x + cos(j * 3.4) * 0.69,
          scale,
          -scale * 0.19,
          j,
          true,
        )
        rock.traverse((o) => {
          if (o.isMesh) {
            o.material = o.material.clone()
            o.material.color.multiplyScalar(0.085)
          }
        })
      }
    }
    this.light(3030, seam(3030), 0.31, 0x80ceff, 1.84)
    this.coffee = p('cappuccino-cup-and-saucer', 3248, 0, 0.15, 0.79, 0.23)
    p('metal_office_desk', 3248, 0, 0.8, -0.02, 0)
    p('white-enamel-mug', 3248, 0.5, 0.14, 0.8)
    this.light(3248, -0.23, 1.67, 0xffc88a, 3.7)
    const arch = p('tiled-pool-room-arched-wall', 3270, 0, 5.2, -0.13)
    arch.scale.x = 2.29
    for (const side of [-1, 1]) {
      p('tiled-pool-room-floor', 3269, side * 1.5, 3, 0.014, 0, true)
      this.light(3269, side * 2.42, 1.41, 0xa6f8ff, 1.62)
    }
  }
  frame(p, s, t, dt, options = {}) {
    if (!this.built) return
    const d = along(p),
      q = s.springs || { time: t },
      n = s.done.length,
      open = outside(d),
      large = hall(d)
    const { key, fill, rim, renderer } = this.w,
      sm = renderer.shadowMap
    this.clock.value = q.time
    if (!this.previous) {
      const { enabled, type, autoUpdate, needsUpdate } = sm
      this.previous = { enabled, type, autoUpdate, needsUpdate }
    }
    Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
    // Each player sees the cave vanish only after crossing the rim. A late
    // climber still needs the same intact tunnels, team state and footholds.
    const blank = d >= 2640 && n >= 11
    this.interior.visible = !blank
    this.horizon.visible = blank
    for (const o of this.caves) o.visible = !blank
    this.reflect = d < 23
    this.mirror.value = this.reflect && this.w.rt ? 1 : 0
    if (this.reflect) this.w.u.surfaceY.value = -2.48
    this.falls.visible = this.spray.visible = d < 70
    for (const a of this.plumes) {
      a.mesh.visible = abs(a.d - d) < 55 && (a.d !== 3248 || n < 13)
      a.mesh.material.uniforms.density.value =
        a.d === 1350 ? (n > 6 ? 0.05 : 0.12 + 0.82 * steam(q.time)) : a.d < 20 ? 0.52 : 0.31
    }
    this.sky.visible = d > 1550
    this.vent.visible = n > 6
    this.coffee.visible = n < 13
    this.flasks.forEach((o, i) => (o.visible = n < 4 || (i ? 1 : -1) !== springSide(s.nonce)))
    this.fissure.value = q.probe?.until > q.time ? 1 : 0
    for (const { group, d: mid } of this.groups) group.visible = abs(mid - d) < (large || open ? 430 : 178)
    this.scene.userData.karst = d < 2560
    const fog = this.scene.fog
    fog.color.setHex(open ? 0x384d70 : d < 30 ? 0x466467 : large ? 0x1b354b : 0x1f3a41)
    fog.density = (0.032 - 0.023 * large) * (1 - open) + 0.00137 * open
    this.scene.background.copy(fog.color)
    this.scene.environmentIntensity = 0.22 + 0.36 * open
    key.position.set(
      p.x - 3 - open * 22,
      p.baseY + min(roof(d) - p.baseY - 0.32, 9 + large * 36 + open * 39),
      p.z - 6 + open * 17,
    )
    key.target.position.set(p.x, p.baseY, p.z)
    key.intensity = 0.88 + large * 1.2 + open * 1.47
    key.color.setHex(open ? 0xacc3ff : d > 1500 ? 0x9acbff : 0xb3e7e3)
    fill.color.setHex(0xc9e9ff)
    fill.groundColor.setHex(0x727779)
    fill.intensity = 0.43 + open * 0.29
    rim.color.setHex(0xabc8ff)
    rim.intensity = 0.14
    const bath = 1 - Math.min(1, Math.max(0, (d - 20) / 7))
    key.intensity *= 1 - 0.53 * bath
    fill.intensity *= 1 - 0.48 * bath
    this.bounce.position.set(p.x + 0.12, p.baseY + (p.low ? 0.96 : 1.45), p.z)
    this.bounce.intensity = open ? 0.27 : p.light ? 0.53 : low(d) > 0.6 ? 0.95 : 1.86
    this.bounce.intensity *= 1 - 0.69 * bath
    const list = this.sources.filter((a) => (!blank || a.d > 2650) && abs(d - a.d) < 43)
    for (const a of list) a.distance = Math.hypot(a.x - p.x, a.y - p.baseY - 1, a.z - p.z)
    list.sort((a, b) => a.distance - b.distance)
    for (const [i, l] of this.lights.entries()) {
      const a = list[i]
      if (i < 5) {
        const u = this.w.optics.u
        u.hazeLights.value[i].set(a?.x || 0, a?.y || 0, a?.z || 0, (a?.power || 0) / 18)
        u.hazeTints.value[i].setHex(a?.color || 0)
      }
      if (!a) {
        l.intensity = 0
        continue
      }
      l.position.set(a.x, a.y, a.z)
      l.color.setHex(a.color)
      l.intensity = a.power * (a.d === 1350 ? (n > 6 ? 0.3 : 0.26 + steam(q.time)) : 1)
    }
  }
}
