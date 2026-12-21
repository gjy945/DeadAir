import * as T from './vendor/three.module.min.js'
import { TerrainView } from './terrain-view.js'
import { matchOutput } from './optics.js'
import { contactShade } from './grounding.js'
import { importedEnemy } from './cast.js'
import { lightRay } from './desert-landscape.js'
import {
  stations,
  bridge,
  bridgeY,
  footing,
  iceHeight,
  slideFront,
  gateOffset,
  iceGate,
  weatherAt,
  peak,
  pathX,
  grade,
  iceNode,
} from './summit.js'
export class SummitView extends TerrainView {
  async build() {
    const catalog =
      'bowed-snow-marker-pole dead-spruce hiking-backpack mountain-peak mountain-ridge rope-bridge ski-poles skis-in-snow snow-marker-pole snow-poles snow-shovel snowbank snowy-boulder snowy-pine snowy-spruce storm-lantern propane-cylinder first-aid-kit rooftop-satellite-dish-small'.split(
        ' ',
      )
    const extra = Object.fromEntries(
      'camping-tent pine-supply-crate-broken coiled-rope radio-mast-camp camera-tripod roof-prism-binoculars'
        .split(' ')
        .map((k) => [k, 'desert']),
    )
    extra.vintage_radio_transceiver = 'models'
    const skies = await this.loadAssets(
      'summit',
      catalog,
      ['morning', 'squall'],
      ['drift', 'wind', 'print', 'rock'],
      extra,
    )
    if (!skies) return

    this.daylight()
    this.scene.environment = skies[0]
    this.scene.fog = new T.FogExp2(0xa3b9cb, 0.00043)
    this.scene.userData.alpine = this.air
    this.sun = lightRay(skies[0])
    this.sun.y = Math.max(0.34, this.sun.y)
    this.sun.normalize()
    this.tintPeaks()
    this.scree()
    this.sky(skies)
    this.land()
    this.camp()
    this.snow()
    matchOutput(this.root)
  }
  tintPeaks() {
    for (const name of ['mountain-peak', 'mountain-ridge']) {
      const model = this.assets[name]
      matchOutput(model)
      model.traverse((o) => {
        if (!o.isMesh) return
        const material = o.material,
          original = material.onBeforeCompile
        material.customProgramCacheKey = () => 'icecap'
        material.onBeforeCompile = (shader) => {
          original(shader)
          shader.uniforms.firn = { value: this.maps.wind }
          shader.uniforms.basalt = { value: this.maps.rock }
          shader.vertexShader =
            'varying vec3 crest;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\ncrest=(modelMatrix*vec4(position,1.)).xyz;',
            )
          shader.fragmentShader =
            'varying vec3 crest;uniform sampler2D firn,basalt;\n' +
            shader.fragmentShader.replace(
              '#include <map_fragment>',
              `
 vec3 nn=inverseTransformDirection(normalize(vNormal),viewMatrix);
 vec2 proj=abs(nn.x)>.61?crest.zy:crest.xy;
 vec3 stone=texture2D(basalt,proj*.012).rgb;
 stone*=.67+.75*texture2D(basalt,proj*.002).r;
 vec3 snow=texture2D(firn,crest.xz*.0065).rgb;
 float dust=smoothstep(.32,.78,nn.y+snow.g*.42+.12*sin(crest.y*.035)+.18*stone.r);
 diffuseColor.rgb=mix(stone*.48+vec3(.021,.036,.054),snow*vec3(.76,.86,.98),dust);
 `,
            )
        }
      })
    }
  }
  scree() {
    // World coordinates keep rock grain and snow cover at metre scale, including instanced talus.
    const m = this.surface('rock')
    m.aoMap = null
    matchOutput(new T.Mesh(undefined, m))
    const encode = m.onBeforeCompile
    m.customProgramCacheKey = () => 'summit-scree'
    m.onBeforeCompile = (shader) => {
      encode(shader)
      shader.uniforms.crust = { value: this.maps.drift }
      shader.uniforms.rime = { value: this.maps['drift-n'] }
      shader.vertexShader =
        'varying vec3 slope;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
 #include <begin_vertex>
 vec4 surfaceP=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 surfaceP=instanceMatrix*surfaceP;
 #endif
 slope=(modelMatrix*surfaceP).xyz;
 `,
        )
      shader.fragmentShader =
        `varying vec3 slope;
 uniform sampler2D crust,rime;
 vec3 cliff(sampler2D sheet,vec3 axes,vec3 p){
 return texture2D(sheet,p.zy).rgb*axes.x+texture2D(sheet,p.xz).rgb*axes.y+texture2D(sheet,p.xy).rgb*axes.z;
 }
 ` +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
 vec3 nn=inverseTransformDirection(normalize(vNormal),viewMatrix);
 vec3 weight=pow(abs(nn),vec3(4.));
 weight/=dot(weight,vec3(1.));
 vec3 uvRock=slope*vec3(.32,.38,.32);
 vec3 stone=cliff(map,weight,uvRock);
 vec3 speck=texture2D(crust,slope.xz*.34).rgb;
 float powder=smoothstep(.31,.77,nn.y+.65*(stone.r-.28)+.13*sin(slope.z*3.1+slope.y));
 float serac=1.-smoothstep(3.,11.,abs(slope.z-1254.));
 vec3 glaze=mix(stone*vec3(.74,.81,.91),vec3(.078,.128,.166)+stone*vec3(.41,.53,.65),serac);
 diffuseColor.rgb=mix(glaze,speck*vec3(.67,.76,.85),powder);
 vec3 orm=cliff(roughnessMap,weight,uvRock);
 diffuseColor.rgb*=.56+.44*orm.r;
 `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            'float roughnessFactor=mix(mix(orm.g,.34+.17*orm.g,serac),.83,powder);',
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
 vec3 relief=mix(cliff(normalMap,weight,uvRock),texture2D(rime,slope.xz*.34).rgb,powder)*2.-1.;
 normal=normalize(tbn*normalize(relief));`,
          )
    }
    for (const id of ['snowy-boulder', 'snowbank'])
      this.assets[id].traverse((o) => {
        if (o.isMesh) o.material = m
      })
  }
  sky(skies) {
    const dome = new T.Mesh(
      new T.SphereGeometry(1, 64, 32),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { air: this.air, bright: { value: skies[0] }, grey: { value: skies[1] } },
        vertexShader: `varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
        fragmentShader: `
  varying vec3 ray;
  uniform vec3 air;
  uniform sampler2D bright,grey;
  void main(){
   vec3 n=normalize(ray);
   vec2 uv=vec2(fract(.5+atan(n.z,n.x)*.159154943),.5+asin(max(0.,n.y))*.318309886);
   vec3 c=mix(texture2D(bright,uv).rgb*.75,texture2D(grey,uv).rgb*.63,air.x);
   c=pow(c/(c+.74),vec3(.47));
   vec3 haze=mix(vec3(.78,.85,.9),vec3(.5,.58,.65),air.x);
   gl_FragColor=vec4(mix(haze,c,smoothstep(-.035,.18,n.y))*(1.+air.z),1.);
  }`,
      }),
    )
    dome.frustumCulled = false
    this.root.add(dome)
  }
  land() {
    const material = this.surface('drift')
    matchOutput(new T.Mesh(undefined, material))
    const encode = material.onBeforeCompile
    material.customProgramCacheKey = () => 'alpine-firn'
    material.onBeforeCompile = (shader) => {
      encode(shader)
      for (const n of ['print', 'rock', 'wind']) {
        shader.uniforms[n + 'Base'] = { value: this.maps[n] }
        shader.uniforms[n + 'Normal'] = { value: this.maps[n + '-n'] }
        shader.uniforms[n + 'Arm'] = { value: this.maps[n + '-arm'] }
      }
      shader.vertexShader =
        'attribute vec3 trail;varying vec4 snowP;varying vec2 course;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nsnowP=vec4(position,trail.x);course=trail.yz;',
        )
      shader.fragmentShader =
        `varying vec4 snowP;varying vec2 course;
 uniform sampler2D printBase,printNormal,printArm,windBase,windNormal,windArm,rockBase,rockNormal,rockArm;
 ` +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
 vec3 p=snowP.xyz;
 vec2 dir=normalize(vec2(course.x,1.));
 vec2 a=p.xz*.4,b=vec2(snowP.w*dir.y,course.y+snowP.w*dir.x)*.42,c=p.xz*.0125;
 vec3 N=inverseTransformDirection(normalize(vNormal),viewMatrix);
 vec2 r=(abs(N.x)>abs(N.z)?p.zy:p.xy)*.137;
 float farField=smoothstep(9.,95.,length(vViewPosition));
 vec3 drift=texture2D(map,a).rgb,sole=texture2D(printBase,b).rgb;
 vec3 sheet=texture2D(windBase,c).rgb,rock=texture2D(rockBase,r).rgb;
 float track=(1.-smoothstep(.36,2.,abs(snowP.w*dir.y+.37*sin(p.z*.25))))*(1.-farField);
 float cut=smoothstep(.2,.53,1.-N.y+.23*(sheet.r-.42)+.14*(sole.r-.4));
 float ice=(1.-smoothstep(4.,22.,abs(p.z-2499.)))*smoothstep(.42,.67,1.-N.y);
 // Alternate rotated crops to keep the same footprint from stamping across an entire pass.
 float snowPatch=smoothstep(.24,.69,texture2D(windBase,p.xz*.034).g);
 vec3 snowA=mix(drift,texture2D(map,p.zx*.26).rgb,snowPatch*.65);
 vec3 col=mix(mix(snowA,sole,track*.79),sheet,.18+farField*.57);
 vec3 roughCliff=texture2D(rockBase,p.xz*.006+.013*p.y).rgb;
 col*=mix(vec3(1.),.63+roughCliff*.83,farField);
 rock=mix(rock,roughCliff,.64*farField);
 col=mix(col*vec3(.83,.92,1.04),rock*vec3(1.05,1.14,1.33)+vec3(.023,.036,.065),cut);
 col=mix(col,vec3(.105,.18,.231)*(.6+.91*rock.r),ice);
 vec3 arm=mix(mix(texture2D(roughnessMap,a).rgb,texture2D(printArm,b).rgb,track),texture2D(windArm,c).rgb,.2+.6*farField);
 arm=mix(arm,texture2D(rockArm,r).rgb,cut);
 diffuseColor.rgb*=col*(.69+.31*arm.r)*(.84+sheet.g*.3);
 `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `float roughnessFactor=mix(clamp(arm.g*.86,.41,.92),.22,ice);`,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
 vec3 printN=texture2D(printNormal,b).rgb;
 printN.xy=mat2(dir.y,dir.x,-dir.x,dir.y)*(printN.xy-.5)+.5;
 vec3 micro=mix(mix(texture2D(normalMap,a).rgb,printN,track),texture2D(windNormal,c).rgb,.16+.61*farField);
 micro=mix(micro,texture2D(rockNormal,r).rgb,cut)*2.-1.;
 micro.xy*=1.24;
 normal=normalize(tbn*normalize(micro));
 `,
          )
    }
    // Precompute heights once for the shared normals and every edge of each tile.
    const side = 192,
      cols = 11,
      rows = 20,
      n = side / grade,
      w = n * cols + 3,
      h = n * rows + 3
    const field = new Float32Array(w * h)
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) field[j * w + i] = iceNode((i - 1) * grade - side, (j - 1) * grade - side)
    // Integrate distance along the centreline so turns never rotate UVs about the world origin.
    const lengths = new Float32Array(h)
    for (let j = 1; j < h; j++) {
      const z = j * grade - side
      lengths[j] = lengths[j - 1] + Math.hypot(grade, pathX(z) - pathX(z - grade))
    }
    const index = []
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * (n + 1) + i
        index.push(k, k + n + 1, k + n + 2, k, k + n + 2, k + 1)
      }
    const elements = new T.Uint16BufferAttribute(index, 1)
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const g = new T.BufferGeometry(),
          xyz = [],
          norm = [],
          uv = [],
          trail = []
        for (let j = 0; j <= n; j++)
          for (let i = 0; i <= n; i++) {
            const u = col * n + i,
              v = row * n + j,
              k = (v + 1) * w + u + 1,
              x = u * grade - side,
              z = v * grade - side
            xyz.push(x, field[k], z)
            uv.push(x * 0.4, -z * 0.4)
            trail.push(x - pathX(z), (pathX(z + 1) - pathX(z - 1)) / 2, lengths[v])
            const dx = field[k - 1] - field[k + 1],
              dz = field[k - w] - field[k + w],
              l = Math.hypot(dx, grade * 2, dz)
            norm.push(dx / l, (grade * 2) / l, dz / l)
          }
        for (const [key, arr, size] of [
          ['position', xyz, 3],
          ['uv', uv, 2],
          ['normal', norm, 3],
          ['trail', trail, 3],
        ])
          g.setAttribute(key, new T.Float32BufferAttribute(arr, size))
        g.setIndex(elements)
        const tile = new T.Mesh(g, material)
        tile.receiveShadow = tile.castShadow = true
        this.root.add(tile)
      }
  }
  camp() {
    const cache = new Map(),
      dummy = new T.Object3D()
    for (const o of this.w.map.scenery) {
      const { name, x, y, z, k, r } = o
      if (
        name === 'camping-tent' ||
        name === 'coiled-rope' ||
        name === 'hiking-backpack' ||
        name === 'storm-lantern'
      ) {
        const obj = this.put(name, x, y, z, r, k)
        if (name === 'camping-tent') {
          obj.traverse((m) => {
            if (!m.isMesh) return
            m.material = m.material.clone()
            m.material.color.setRGB(...(z > 3300 ? [1.21, 0.73, 0.16] : [2.25, 0.052, 0.025]))
            m.material.roughness = 0.87
          })
          contactShade(this.root, x, y + 0.018, z, 5.3, 5.6, 0.56, r, true)
        }
        if (name === 'hiking-backpack') contactShade(this.root, x, y + 0.012, z, 0.77, 0.7, 0.61, r, true)
        if (name === 'coiled-rope' && z > 3300) this.rope = obj
        if (name === 'coiled-rope' && x === 440) this.trigger = obj
        if (name === 'storm-lantern') {
          const glow = new T.PointLight(0xff9e4e, 3.25, 5, 1.9)
          glow.position.set(x, y + 0.27, z + 0.12)
          this.root.add(glow)
        }
        continue
      }
      if (z < 460 && name.endsWith('marker-pole')) {
        const pole = this.put(name, x, y, z, r, k)
        pole.traverse((m) => {
          if (!m.isMesh) return
          m.material = m.material.clone()
          m.material.color.setRGB(0.09, 0.63, 2.18)
          m.material.emissive.setHex(0x12588b)
          m.material.emissiveIntensity = 0.58
        })
        continue
      }
      if (
        name.startsWith('snowy-') &&
        k > 1.15 &&
        Math.abs(iceHeight(x + 1, z) - iceHeight(x - 1, z)) < 0.01 &&
        Math.abs(iceHeight(x, z + 1) - iceHeight(x, z - 1)) < 0.01
      ) {
        const d = name === 'snowy-boulder' ? 1.33 : 2.43
        contactShade(this.root, x, iceHeight(x, z) + 0.023, z, k * d, k * d * 0.91, 0.32, r, true)
      }
      const key = name + '/' + Math.floor(x / 260) + '/' + Math.floor(z / 260)
      if (!cache.has(key)) cache.set(key, { name, poses: [] })
      dummy.position.set(x, y, z)
      dummy.rotation.set(0, r, 0)
      dummy.scale.setScalar(k)
      if (name === 'snowy-boulder') {
        dummy.rotation.x = 0.24 * Math.sin(x)
        dummy.rotation.z = 0.31 * Math.sin(z)
        dummy.scale.set(k * (1 + 0.23 * Math.cos(z)), k * (1 + 0.3 * Math.sin(r * 6)), k)
      }
      dummy.updateMatrix()
      cache.get(key).poses.push(dummy.matrix.clone())
      if (
        [
          'pine-supply-crate-broken',
          'first-aid-kit',
          'propane-cylinder',
          'vintage_radio_transceiver',
        ].includes(name) &&
        Math.abs(y - iceHeight(x, z)) < 0.05
      )
        contactShade(this.root, x, y + 0.015, z, k * 0.86, k * 0.79, 0.5, r, true)
    }
    for (const { name, poses } of cache.values()) {
      const gl = this.assets[name]
      gl.updateMatrixWorld(true)
      gl.traverse((o) => {
        if (!o.isMesh) return
        const draw = new T.InstancedMesh(o.geometry, o.material, poses.length)
        poses.forEach((pose, i) => draw.setMatrixAt(i, new T.Matrix4().multiplyMatrices(pose, o.matrixWorld)))
        draw.castShadow = draw.receiveShadow = true
        draw.computeBoundingSphere()
        this.root.add(draw)
      })
    }
    // The leading peaks are high enough to be seen over the ridgeline, never placed in the walkable area.
    const landmarks = [
      [850, -1350, 0.92, 0],
      [3050, 1300, 0.86, 1.54],
      [-1150, 2090, 0.85, -0.36],
      [650, 5010, 0.96, 0.16],
      [2940, 3370, 0.89, -0.32],
      [-1360, -210, 0.92, 0.81],
      [2860, -430, 0.72, 1.36],
      [-1350, 3850, 0.93, 1.58],
    ]
    for (const [i, [x, z, k, yaw]] of landmarks.entries()) {
      const m = this.put(
        i % 2 ? 'mountain-ridge' : 'mountain-peak',
        x,
        Math.max(-410, 705 - z * 0.27) - 210,
        z,
        yaw,
        k,
        k * 2.2,
        k,
      )
      m.traverse((o) => {
        if (o.isMesh) o.castShadow = false
      })
    }
    const spire = this.put('mountain-peak', peak.x, 811, peak.z, 0, 0.28, 0.82, 0.28)
    spire.traverse((o) => {
      if (o.isMesh) o.castShadow = false
    })
    this.put('rope-bridge', bridge.x, bridgeY - 1.06, bridge.z, Math.PI / 2, 1)
    this.line = this.put('coiled-rope', 1120.52, bridgeY + 0.08, 2508, 0.11, 1.4)
    let cord
    this.line.traverse((o) => {
      if (o.isMesh) cord = o.material
    })
    this.belay = new T.Group()
    this.root.add(this.belay)
    // A braced line and slack line share the same two anchors.
    for (const sag of [0.86, 0.17]) {
      const pts = [new T.Vector3(1120.52, bridgeY + 0.14, 2508)]
      for (let j = -8; j <= 8; j++)
        pts.push(new T.Vector3(1120.61, bridgeY + 1.08 - sag * (1 - (j * j) / 64), 2499 - j))
      const wire = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 96, 0.021, 10, false), cord)
      wire.castShadow = wire.receiveShadow = true
      this.belay.add(wire)
    }
    this.gates = []
    for (const dx of [-19, 0, 19]) {
      this.put('snowy-boulder', 510 + dx, footing(510, 1254) - 2, 1254, 0.12, dx ? 14 : 6.8, dx ? 14 : 10, 6)
    }
    for (let i = 0; i < 2; i++) {
      const a = iceGate(i)
      this.gates.push(this.put('snowy-boulder', a.x, iceHeight(a.x, a.z) - 0.77, a.z, 0.33, 4.6, 6.8, 4.9))
    }
    this.dog = importedEnemy(this.w.map)
    this.root.add(this.dog.root)
    this.shadowDog = new T.Group()
    this.root.add(this.shadowDog)
    contactShade(this.shadowDog, 0, 0.022, 0, 1.18, 1.69, 0.54, 0, true)
    this.surge = new T.Group()
    this.root.add(this.surge)
    for (let i = 0; i < 29; i++) {
      const k = 0.45 + 1.5 * (0.5 + 0.5 * Math.cos(i * 79))
      const o = this.put(
        'snowbank',
        Math.sin(i * 21.55) * 48,
        0,
        Math.cos(i * 26.3) * 5 - 4,
        i * 4,
        k,
        k * 1.9,
        k,
      )
      this.surge.add(o)
    }
  }
  snow() {
    const points = []
    for (let i = 0; i < 20000; i++) points.push(Math.random(), Math.random(), Math.random())
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    const particles = new T.Points(
      geo,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { clock: this.clock, air: this.air },
        vertexShader: `
  uniform vec3 air;uniform float clock;
  varying float opacity;varying vec2 axis;
  void main(){
    float f=fract(position.x*3841.23);
    vec3 drift=vec3(1.46+air.x*7.,-1.7-f*1.55,1.17);
    vec3 p=position*36.+clock*drift;
    p.xz+=vec2(.46*sin(clock*2.+position.y*48.),.37*cos(1.3*clock+position.z*23.));
    p=mod(p-cameraPosition,36.)-18.;
    vec4 eye=viewMatrix*vec4(cameraPosition+p,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp((18.+12.*f+air.x*23.)/max(.12,-eye.z),1.,17.);
    vec2 fall=(mat3(viewMatrix)*drift).xy;
    axis=normalize(vec2(fall.y,fall.x)+.0001);
    opacity=(1.-smoothstep(11.,17.8,length(p)))*smoothstep(.4,1.44,-eye.z)*(.64+.25*f)*step(f*.79,.155+air.x);
  }`,
        fragmentShader: `varying float opacity; varying vec2 axis;
  void main(){
   vec2 v=gl_PointCoord-.5;
   float s=length(vec2(dot(axis,v)*1.86,dot(vec2(-axis.y,axis.x),v)));
   gl_FragColor=vec4(.9,.95,1.,opacity*(1.-smoothstep(.085,.5,s)));
  }`,
      }),
    )
    particles.frustumCulled = false
    this.root.add(particles)
  }
  frame(p, s, t = 0, dt = 0.033, opt) {
    if (!this.shadow) return
    const q = s.summit || { time: 0, slide: -1 },
      c = weatherAt(q.time)
    const storm = Math.min(
      1,
      0.07 +
        0.3 * T.MathUtils.smoothstep(q.time, 550, 650) +
        0.3 * T.MathUtils.smoothstep(q.time, 1150, 1250) +
        0.28 * T.MathUtils.smoothstep(q.time, 1740, 1860) +
        0.06 * c.gust,
    )
    const flash = opt?.flicker && q.time > 1200 ? Math.max(0, 1 - (q.time % 57.41) * 6) * 0.38 : 0
    this.clock.value = t
    this.air.value.set(storm, c.gust, flash)
    this.scene.fog.density = 0.00056 + storm * storm * 0.00124
    this.scene.fog.color.setRGB(0.55 - 0.28 * storm, 0.65 - 0.29 * storm, 0.73 - 0.28 * storm)
    this.scene.environmentIntensity = 0.32 - 0.12 * storm
    const { renderer, key, fill, rim } = this.w,
      sm = renderer.shadowMap
    if (!this.previous) {
      const { enabled, type, autoUpdate, needsUpdate } = sm
      this.previous = { enabled, type, autoUpdate, needsUpdate }
    }
    Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
    key.target.position.set(Math.round(p.x * 4) / 4, p.baseY, Math.round(p.z * 4) / 4)
    key.position.copy(key.target.position).addScaledVector(this.sun, 207)
    key.color.setRGB(1, 0.79 + 0.18 * storm, 0.59 + 0.41 * storm)
    key.intensity = 3.88 * (1 - 0.89 * storm) + flash * 5
    fill.color.setHex(0xc7ddff)
    fill.groundColor.setHex(0x929eac)
    fill.intensity = 0.94 + 0.12 * storm
    rim.color.setHex(0xb0d1ff)
    rim.intensity = 0.18
    this.rope.visible = !s.done.length
    this.trigger.visible = s.done.length <= 3 && q.slide < 0
    this.line.visible = s.done.length >= 3
    this.belay.visible = this.line.visible
    this.belay.children.forEach((o, i) => (o.visible = i === Number(q.braced)))
    this.gates.forEach((o, i) => (o.position.x = iceGate(i).x + gateOffset(q.time, i)))
    this.scene.userData.snowFront = q.slide >= 0 ? slideFront(q.slide) : -1
    this.scene.userData.snowBed = iceHeight(440, this.scene.userData.snowFront)
    this.surge.visible = q.slide >= 0
    if (this.surge.visible) {
      const z = slideFront(q.slide)
      this.surge.position.set(440, 0, z)
      for (const [i, o] of this.surge.children.entries()) {
        o.position.y =
          iceHeight(o.position.x + 440, o.position.z + z) - 0.58 + 0.55 * Math.sin(t * 7 + i * 12)
        o.rotation.x = Math.sin(t * 3.6 + i) * 0.3
      }
    }
    const a = q.dog,
      m = this.dog.root
    m.visible = this.shadowDog.visible = !!a
    if (a) {
      m.position.set(a.x, a.baseY, a.z)
      m.rotation.y = a.yaw
      if (!a.frozen) this.dog.update(a, t, dt)
      else m.rotation.z = T.MathUtils.damp(m.rotation.z, 1.48, 6, dt)
      this.shadowDog.position.copy(m.position)
    }
  }
  dispose() {
    delete this.scene.userData.alpine
    delete this.scene.userData.snowFront
    delete this.scene.userData.snowBed
    super.dispose()
  }
}
