import * as T from './vendor/three.module.min.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { HDRLoader } from './vendor/HDRLoader.js'
import { matchOutput } from './optics.js'
import { contactShade } from './grounding.js'

import { importedEnemy } from './cast.js'
import { weatherSky, dunes, decorate } from './desert-landscape.js'
import { beacon, climate, sites, ground, range, oasis, signs, shadowIndex, sunMarks } from './desert.js'

export class DesertView {
  constructor(w) {
    Object.assign(w, { notes: [], tracked: [], effects: [], glows: [] })
    this.w = w
    this.scene = w.scene
    this.root = new T.Group()
    w.scene.add(this.root)
    this.assets = {}
    this.maps = {}
    this.textures = new Set()
    this.air = { value: new T.Vector3() }
    this.haze = new T.Color()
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
      'broken-amphora lying-amphora standing-amphora red-sandstone-arch red-sandstone-fallen-slabs red-sandstone-hoodoo red-sandstone-mesa ruined-colonnade sandstone-river-stone small-sandstone-pebble broken-doric-column fallen-doric-column fluted-doric-column-drum baseplate-compass campfire-ring camping-tent canvas-backpack-bedroll coiled-rope dead-thornbush jerry-can pump-water-filter savanna-thornbush spreading-thornbush ancient-coin-tray painted-terracotta-amphora wooden-amphora-rack broken-statue-plinth military-utility-vehicle radio-mast-camp sandbag-wall-curved steel-canteen pine-supply-crate-broken camera-tripod bronze-tripod-brazier clay-oil-lamp roof-prism-binoculars rolled-sleeping-bag'.split(
        ' ',
      )
    const model = async (name, folder = 'desert') => {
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
      const t = await tex.loadAsync('/desert/' + file)
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 16
      if (!file.includes('-')) t.colorSpace = T.SRGBColorSpace
      this.textures.add(t)
      this.maps[file.slice(0, -4)] = t
    }

    const skies = await Promise.all(
      ['dawn', 'day', 'moon'].map((id) => new HDRLoader().loadAsync('/desert/' + id + '.hdr')),
    )
    for (const sky of skies) {
      this.textures.add(sky)
      sky.mapping = T.EquirectangularReflectionMapping
    }
    await Promise.all([
      ...catalog.map((name) => model(name)),
      ...['sand', 'red', 'grit', 'rock'].flatMap((id) =>
        ['', '-arm', '-n'].map((s) => texture(id + s + '.jpg')),
      ),
    ])
    if (this.closed) {
      this.dispose()
      return
    }
    weatherSky(this, skies)
    dunes(this)
    decorate(this)
    this.rig()
    matchOutput(this.root)
    const { key } = this.w
    key.castShadow = true
    this.scene.add(key.target)
    const shadow = (this.shadow = key.shadow)
    shadow.mapSize.set(4096, 4096)
    Object.assign(shadow.camera, { left: -68, right: 68, bottom: -68, top: 68, near: 2, far: 460 })
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias = 0.038
    shadow.bias = -0.0001
    shadow.radius = 2.45
    this.dawn = new T.Color(0xe2b488)
    this.day = new T.Color(0xc9cbcb)
    this.night = new T.Color(0x526782)
    this.storm = new T.Color(0xc4976d)
    this.keyDir = new T.Vector3()
    this.actors = []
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

  mark(i, x, y, z, size) {
    // The three intaglio marks are readable on both the brass punches and the towers.
    const map = this.print(256, 256)
    const g = map.image.getContext('2d')
    g.lineWidth = 15
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.strokeStyle = '#ebc479'
    g.beginPath()
    if (i === 0) {
      g.arc(128, 128, 45, 0, Math.PI * 2)
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4
        g.moveTo(128 + Math.cos(a) * 72, 128 + Math.sin(a) * 72)
        g.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100)
      }
    } else if (i === 1) {
      g.moveTo(24, 193)
      g.lineTo(103, 57)
      g.lineTo(188, 193)
      g.closePath()
      g.moveTo(133, 101)
      g.lineTo(164, 73)
      g.lineTo(231, 193)
      g.lineTo(188, 193)
    } else {
      for (let j = 0; j < 3; j++) {
        const h = 75 + 52 * j
        g.moveTo(29, h)
        g.bezierCurveTo(79, h - 76, 157, h + 76, 227, h - 8)
      }
    }
    g.stroke()
    const m = new T.Mesh(
      new T.PlaneGeometry(size, size, size > 1 ? 32 : 1, size > 1 ? 32 : 1),
      new T.MeshStandardMaterial({
        map,
        alphaTest: 0.38,
        emissiveMap: map,
        emissive: 0xffc27a,
        emissiveIntensity: size > 1 ? 1.25 : 0.32,
        roughness: 0.52,
        metalness: 0.31,
        side: T.DoubleSide,
      }),
    )
    m.position.set(x, y, z)
    this.root.add(m)
    return m
  }
  embers() {
    const g = new T.BufferGeometry(),
      v = []
    for (let i = 0; i < 95; i++) v.push(Math.sin(i * 3.1) * 0.24, (i + 0.5) / 95, Math.cos(i * 6.7) * 0.18)
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    const points = new T.Points(
      g,
      new T.ShaderMaterial({
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
        uniforms: { clock: this.clock, air: this.air },
        vertexShader: `uniform float clock; uniform vec3 air; varying float heat;
      void main(){
        float life=fract(position.y+clock*(.59+.21*sin(119.*position.y)));
        float rise=life*life*(.22+.94*abs(position.z)*5.);
        vec3 p=vec3(position.x+rise*(.22+air.z+.14*sin(clock*5.+position.y*31.)),rise,position.z);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((37.-life*32.)/max(.4,-eye.z),1.,12.);
        heat=(1.-life)*(.78+.18*sin(clock*11.+position.y*174.))*(1.-smoothstep(13.,26.,-eye.z));
      }`,
        fragmentShader: `varying float heat;void main(){
        gl_FragColor=vec4(1.,.25+.32*heat,.09,heat*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5))));
      }`,
      }),
    )
    points.frustumCulled = false
    this.root.add(points)
    return points
  }
  rig() {
    this.fire = new T.PointLight(0xff8b36, 0, 19, 1.83)
    this.root.add(this.fire)
    this.posts = []
    this.symbols = []
    this.towers = []
    const pads = {
      'military-utility-vehicle': [4.1, 6.7],
      'camping-tent': [3.2, 3.4],
      'sandbag-wall-curved': [2.55, 1.7],
      'pine-supply-crate-broken': [1.05, 1.05],
      'canvas-backpack-bedroll': [0.65, 0.5],
      'campfire-ring': [1.2, 1.2],
      'broken-statue-plinth': [2.8, 2.3],
      'jerry-can': [0.52, 0.36],
      'painted-terracotta-amphora': [0.55, 0.52],
      'wooden-amphora-rack': [2.3, 1.3],
      'fluted-doric-column-drum': [1.68, 1.58],
      'rolled-sleeping-bag': [0.66, 0.37],
    }
    for (const o of this.w.map.scenery) {
      const size = pads[o.name]
      if (!size || o.y > ground(o.x, o.z) + 0.1) continue
      contactShade(
        this.root,
        o.x,
        ground(o.x, o.z) + 0.013,
        o.z,
        size[0] * o.scale,
        size[1] * o.scale,
        0.48,
        o.r,
        true,
      )
    }
    contactShade(this.bottle, 0, 0.006, 0, 0.14, 0.14, 0.58, 0, true)
    this.sparks = this.embers()
    for (let i = 0; i < 3; i++) {
      const a = sites[3]
      this.posts.push(this.put('broken-doric-column', a.x + sunMarks[i], a.y + 0.87, a.z, 0.57 * i, 0.9))
      const seal = this.mark(i, 1520 + 3 * (i - 1), sites[4].y + 1.05, 1510, 0.36)
      seal.rotation.x = -Math.PI / 2
      this.symbols.push(seal)
      const b = beacon(sites[6], i)
      // Fit the engraving to the uneven sandstone. One offline projection per tower.
      const rock = this.assets['red-sandstone-hoodoo'].clone()
      rock.scale.setScalar(1.75)
      rock.rotation.y = (i - 1) * 0.5
      rock.position.set(b.x, ground(b.x, b.z) - 1.24, b.z)
      rock.updateMatrixWorld(true)
      const glyph = this.mark(i, b.x, rock.position.y + 5, b.z, 3.9)
      glyph.rotation.y = Math.atan2(sites[6].x - b.x, sites[6].z - b.z)
      const dir = new T.Vector3(0, 0, 1).applyQuaternion(glyph.quaternion)
      const ray = new T.Raycaster(),
        pt = new T.Vector3(),
        verts = glyph.geometry.attributes.position
      ray.ray.direction.copy(dir).negate()
      for (let k = 0; k < verts.count; k++) {
        pt.fromBufferAttribute(verts, k).applyQuaternion(glyph.quaternion).add(glyph.position)
        ray.ray.origin.copy(pt).addScaledVector(dir, 12)
        const face = ray.intersectObject(rock, true)[0]
        if (face) verts.setZ(k, 12 - face.distance + 0.052)
      }
      glyph.geometry.computeVertexNormals()
      this.towers.push(glyph)
    }
    this.exitSeal = this.put('red-sandstone-fallen-slabs', 400, sites[8].y - 1, 119.5, 0, 2.5, 3.4, 1.32)
    this.w.u.surfaceY.value = oasis.water
    const coords = []
    for (let i = 0; i < 2800; i++) coords.push(Math.random() * 2 - 1, Math.random(), Math.random() * 2 - 1)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { air: this.air, clock: this.clock },
      vertexShader: `uniform vec3 air;uniform float clock;varying float alpha;void main(){
     vec3 p=position*vec3(15.,6.,15.);
     p.x=mod(p.x+clock*(1.35+10.*air.z+position.y*1.5),30.)-15.;
     p.z=mod(p.z-clock*1.71,30.)-15.;
     p.y+=sin(p.x*.45+position.z*10.+clock)*.34-1.45;
     vec4 eye=viewMatrix*vec4(cameraPosition+p,1.);
     alpha=(1.-smoothstep(6.,15.,length(p)))*(.12+.55*air.z)*smoothstep(.55,1.78,-eye.z);
     gl_Position=projectionMatrix*eye;gl_PointSize=clamp(8./max(.1,-eye.z),1.,4.);
     }`,
      fragmentShader: `varying float alpha;uniform vec3 air;void main(){
     vec2 p=gl_PointCoord-.5;
     gl_FragColor=vec4(vec3(.93,.72,.44)*(1.-air.y*.64),alpha*(1.-smoothstep(.06,.48,length(p))));
     }`,
    })
    const dust = new T.Points(g, mat)
    dust.frustumCulled = false
    this.root.add(dust)
  }
  spirit() {
    const actor = importedEnemy(this.w.map)
    this.root.add(actor.root)
    actor.root.scale.setScalar(1.19)
    actor.root.traverse((o) => {
      if (!o.isMesh) return
      o.frustumCulled = false
      o.castShadow = o.receiveShadow = true
      o.material = o.material.clone()
      o.material.color.setHex(0xd9b484)
      o.material.emissiveIntensity = 0
      o.material.roughness = 0.9
      o.material.transparent = true
      o.material.depthWrite = true
      o.material.userData.encoded = false
    })
    matchOutput(actor.root)
    actor.root.traverse((o) => {
      if (!o.isMesh) return
      const m = o.material,
        encode = m.onBeforeCompile
      m.customProgramCacheKey = () => 'sand-spirit'
      m.onBeforeCompile = (shader) => {
        encode(shader)
        shader.uniforms.dustGrain = { value: this.maps.grit }
        shader.uniforms.sandTime = this.clock
        shader.fragmentShader =
          'uniform sampler2D dustGrain;uniform float sandTime;\n' +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            `
       #include <map_fragment>
       vec3 sandMask=texture2D(dustGrain,vMapUv*4.+vec2(.015,-.056)*sandTime).rgb;
       float grain=dot(diffuseColor.rgb,vec3(.55,.33,.12));
       diffuseColor.rgb=mix(vec3(.041,.027,.012),vec3(.76,.51,.26),smoothstep(.01,.4,grain+.32*sandMask.r));
       diffuseColor.rgb*=.75+sandMask.r;
     `,
          )
      }
    })
    const shadow = new T.Group()
    this.root.add(shadow)
    contactShade(shadow, 0, 0.03, 0, 2, 1.43, 0.54, 0, true)
    return { actor, shadow }
  }
  frame(p, s, t = 0, dt = 0.033) {
    if (!this.shadow) return
    const d = s.desert || { time: 0, spirits: [] },
      n = s.done?.length || 0
    const { moon, sun, storm, gust } = climate(d.time)
    this.clock.value = t
    this.air.value.set(sun, moon, storm)
    this.haze
      .copy(this.dawn)
      .lerp(this.day, sun)
      .lerp(this.night, moon)
      .lerp(this.storm, storm * (1 - 0.62 * moon))
    this.scene.fog.color.copy(this.haze)
    this.scene.fog.density = 0.00078 + storm * storm * 0.022 + moon * 0.00016
    this.scene.environmentIntensity = (0.18 - 0.088 * sun - 0.124 * moon) * (1 - 0.49 * storm)
    const near = sites.find((a) => range(p, a) < 26)
    if (near) {
      this.fire.position.set(
        near.x + (near.i === 0 ? 3.65 : 4.1),
        near.y + (near.i === 0 ? 0.37 : 1.35),
        near.z + (near.i === 0 ? 1.8 : 1.6),
      )
      this.fire.intensity =
        near.i === 0 || [1, 3, 4, 6, 7].includes(near.i)
          ? (0.32 + moon) * 13 * (0.95 + 0.074 * Math.sin(t * 8) + 0.054 * Math.cos(t * 13))
          : 0
    } else this.fire.intensity = 0
    this.sparks.visible = this.fire.intensity > 0
    this.sparks.position.copy(this.fire.position)
    this.sparks.position.y -= near?.i === 0 ? 0.14 : 0.17
    const order = signs(s.nonce ?? 0)
    order.forEach((idx, k) => {
      this.symbols[idx].material.emissiveIntensity = n > 4 || k < d.stamp ? 1.7 : 0.3
      this.towers[idx].material.emissiveIntensity = n > 6 || k < d.stars ? 1.94 : 0.58
    })
    const { renderer, key, fill, rim } = this.w,
      sm = renderer.shadowMap
    if (!this.previous) {
      const { enabled, type, autoUpdate, needsUpdate } = sm
      this.previous = { enabled, type, autoUpdate, needsUpdate }
    }
    Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
    const x = Math.round(p.x * 4) / 4,
      z = Math.round(p.z * 4) / 4,
      y = p.baseY || 0
    this.keyDir.copy(this.sun[0]).lerp(this.sun[1], sun).lerp(this.sun[2], moon).normalize()
    key.target.position.set(x, y, z)
    key.position.copy(key.target.position).addScaledVector(this.keyDir, 205)
    fill.color.setHex(0xffedd9).lerp(this.night, moon * 0.62)
    fill.groundColor.setHex(0xc99166)
    fill.intensity = (0.57 - 0.08 * sun - 0.33 * moon) * (1 - 0.23 * storm)
    rim.color.setHex(0xb9d7ff)
    rim.intensity = 0.095 - 0.026 * moon
    key.color.setRGB(1, 0.61 + sun * 0.29, 0.33 + sun * 0.43).lerp(new T.Color(0xa9c9ff), moon)
    key.intensity = (3.1 + sun * 0.66 - 2.18 * moon) * (1 - 0.87 * storm)
    this.reflect = range(p, oasis) < 145
    this.bottle.visible = n === 0
    this.line.scale.x = 2.6 + 2.24 * gust
    this.line.visible = n < 6
    const short = shadowIndex(s.nonce ?? 0)
    this.posts.forEach((post, i) => (post.scale.y = i === short ? 0.5 : 1.32 + (i % 2) * 0.53))
    const gateY = sites[8].y - (s.open || n >= 8 ? 14 : 1)
    this.exitSeal.position.y = this.gateReady
      ? T.MathUtils.damp(this.exitSeal.position.y, gateY, 3, dt)
      : gateY
    this.gateReady = true
    let count = 0
    for (const a of d.spirits) {
      if (!a.live || range(p, a) > 110) continue
      const body = (this.actors[count] ??= this.spirit())
      count++
      const { actor, shadow } = body
      const o = actor.root
      o.visible = shadow.visible = true
      if (body.id !== a.id) o.position.set(a.x, a.baseY, a.z)
      body.id = a.id
      o.position.x = T.MathUtils.damp(o.position.x, a.x, 22, dt)
      o.position.z = T.MathUtils.damp(o.position.z, a.z, 22, dt)
      o.position.y = ground(o.position.x, o.position.z) - Math.max(0, 1 - storm * 2) * 1.8
      o.rotation.y = a.yaw + Math.PI
      shadow.position.copy(o.position)
      actor.update(a, t, dt, 0, o.position)
      o.traverse((q) => {
        if (q.isMesh) q.material.opacity = Math.min(0.98, storm * 1.45)
      })
    }
    for (let i = count; i < this.actors.length; i++)
      this.actors[i].actor.root.visible = this.actors[i].shadow.visible = false
  }
  restoreShadows() {
    if (this.previous) Object.assign(this.w.renderer.shadowMap, this.previous)
    this.previous = null
  }
  dispose() {
    this.closed = true
    this.restoreShadows()
    this.shadow?.dispose()
    delete this.scene.userData.desertAir
    for (const t of this.textures) t.dispose()
    this.textures.clear()
  }
}
