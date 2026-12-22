import * as T from './vendor/three.module.min.js'
import { TerrainView } from './terrain-view.js'
import { matchOutput } from './optics.js'
import { contactShade } from './grounding.js'
import { daylight, lightFrame } from './aerie-sky.js'
import { opening, notes, leaves, forkSide } from './aerie.js'
const PI = Math.PI
const plank = 'frontier-boardwalk-section',
  rail = 'red-wooden-house-porch-railing',
  vine = 'hanging-vine-curtain'
const catalog =
  'white-paper-lantern-string roundpole-fence large-red-paper-lantern covered-wooden-bridge frontier-boardwalk-section oak-plank-bench red-wooden-house-porch-railing vermilion-arched-garden-bridge wooden-footbridge wooden-ladder creeping-ivy hanging-vine-curtain long-hanging-vine short-hanging-vine vine-swag'.split(
    ' ',
  )
export class AerieView extends TerrainView {
  async build() {
    const skies = await this.loadAssets(
      'aerie',
      catalog,
      ['high', 'low'],
      ['deck', 'beam', 'rail', 'seat', 'lichen', 'weathered'],
      { 'coiled-rope': 'desert', 'roof-prism-binoculars': 'desert', 'camera-tripod': 'desert' },
    )
    if (!skies) return
    this.daylight()
    daylight(this, skies)
    this.gap = { value: new T.Vector3() }
    this.materials()
    this.bridges()
    this.joinery()
    this.wall()
    this.fixtures()
    matchOutput(this.root)
  }
  materials() {
    const grain = (key, value) => {
      const mat = this.surface(key)
      mat.aoMap = null
      mat.color.setRGB(value * 0.91, value * 0.925, value * 0.947)
      matchOutput(new T.Mesh(undefined, mat))
      const encode = mat.onBeforeCompile
      mat.customProgramCacheKey = () => 'aerie-' + key
      mat.onBeforeCompile = (shader) => {
        encode(shader)
        for (const k of ['lichen', 'weathered']) {
          shader.uniforms[k] = { value: this.maps[k] }
          shader.uniforms[k + 'N'] = { value: this.maps[k + '-n'] }
          shader.uniforms[k + 'Arm'] = { value: this.maps[k + '-arm'] }
        }
        shader.vertexShader =
          'varying vec3 board;varying vec3 grainP;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
 #include <begin_vertex>
 vec4 local=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 local=instanceMatrix*local;
 #endif
 board=(modelMatrix*local).xyz;
 grainP=vec3(uv,0.);
 #ifdef USE_INSTANCING
 vec3 axis=normalize(instanceMatrix[0].xyz);
 vec3 middle=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
 grainP.z=abs(dot(board.xz-middle.xz,vec2(axis.z,-axis.x)));
 #endif
 `,
          )
        shader.fragmentShader =
          'uniform sampler2D lichen,lichenN,lichenArm,weathered,weatheredN,weatheredArm;varying vec3 board;varying vec3 grainP;\n' +
          shader.fragmentShader
            .replace(
              '#include <map_fragment>',
              `
 vec3 nn=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
 vec2 uvGrain=nn.y>.54?board.xz:nn.x>nn.z?board.zy:board.xy;
 uvGrain=uvGrain*vec2(.54,.43)+grainP.xy*.023;
 vec3 arm=texture2D(roughnessMap,uvGrain).rgb;
 vec2 wet=uvGrain.yx*.68;
 vec3 worn=texture2D(weathered,wet).rgb;
 vec3 moss=texture2D(lichen,wet*1.13).rgb;
 float rim=smoothstep(.65,1.33,grainP.z);
 float field=smoothstep(.17,.56,texture2D(lichen,board.xz*.078).g+.14*cos(board.z*.96));
 float stain=clamp(.3+.24*rim+.37*field,.28,.94);
 float growth=smoothstep(.31,.73,moss.g+rim*.23+field*.14)*(.055+.39*rim);
 arm=mix(mix(arm,texture2D(weatheredArm,wet).rgb,stain),texture2D(lichenArm,wet*1.13).rgb,growth);
 float weather=.8+.103*sin(board.x*.61+board.z*.78)+.105*cos(board.z*.14-board.x*.08);
 weather*=.94+.075*sin(floor(board.z*4.)*93.73);
 // Darken pores and weathered outer fibres, leaving the walking line polished.
 weather*=mix(.78,1.05,smoothstep(.2,.94,arm.r))*(1.-.14*rim*field);
 diffuseColor.rgb*=mix(mix(texture2D(map,uvGrain).rgb,worn,stain),moss*.66,growth)*weather*(.39+.61*arm.r);
 `,
            )
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(arm.g*1.13,.56,.95);')
            .replace(
              '#include <normal_fragment_maps>',
              'vec3 pore=mix(mix(texture2D(normalMap,uvGrain).rgb,texture2D(weatheredN,wet).rgb,stain),texture2D(lichenN,wet*1.13).rgb,growth)*2.-1.;pore.xy*=1.46;normal=normalize(getTangentFrame(-vViewPosition,normal,uvGrain)*normalize(pore));',
            )
      }
      return mat
    }
    this.oak = grain('deck', 0.84)
    this.beams = grain('beam', 0.7)
    this.rail = grain('rail', 0.54)
    this.bench = grain('seat', 0.72)
    for (const [id, m] of [
      [plank, this.oak],
      [rail, this.rail],
      ['oak-plank-bench', this.bench],
      ['wooden-ladder', this.beams],
    ]) {
      this.assets[id].traverse((o) => {
        if (o.isMesh) o.material = m
      })
    }
  }
  bridges() {
    const batch = new Map()
    const put = (name, x, y, z, yaw, sx, sy, sz, slope = 0) => {
      const key = name + '/' + Math.floor(x / 178) + '/' + Math.floor(z / 178)
      if (!batch.has(key)) batch.set(key, { name, poses: [] })
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      batch
        .get(key)
        .poses.push(
          new T.Matrix4().set(sx * c, 0, s * sz, x, sx * slope, sy, 0, y, -sx * s, 0, c * sz, z, 0, 0, 0, 1),
        )
    }
    const map = this.w.map
    for (const [index, path] of map.walks.entries()) {
      const { start: a, end: b, alongZ, length, width, rails, trim } = path,
        dy = b.baseY - a.baseY,
        slope = dy / length,
        yaw = alongZ ? -PI / 2 : 0
      const lay = (name, d, offset, h, sx, sy, sz) =>
        put(
          name,
          a.x + (alongZ ? -offset : d),
          a.baseY + slope * d + h,
          a.z + (alongZ ? d : offset),
          yaw,
          sx,
          sy,
          sz,
          slope,
        )
      const count = Math.ceil(length / 4)
      for (let i = 0; i < count; i++) {
        const d = ((i + 0.5) * length) / count
        lay(plank, d, 0, -0.41 - 0.002 * (index % 5), length / count / 4, 1, width / 2.73)
      }
      const railCount = Math.ceil((length - 2 * trim) / 3.8)
      for (const side of [-1, 1]) {
        if (rails !== 2 && rails !== side) continue
        for (let j = 0; j < railCount; j++) {
          const d = trim + ((j + 0.5) * (length - 2 * trim)) / railCount
          const rustic = index % 4 === 2 || index % 5 === 1
          lay(
            rustic ? 'roundpole-fence' : rail,
            d,
            (alongZ ? -1 : 1) * side * (width / 2 - 0.035),
            rustic ? -0.29 : -0.025,
            (length - 2 * trim) / railCount / (rustic ? 4.07 : 2),
            rustic ? 0.89 : 1.08,
            1.04,
          )
        }
      }
    }
    for (const a of map.pads) {
      const { x, z, baseY: y, dx, dz } = a
      if (a.disc) {
        const disc = new T.Mesh(new T.CylinderGeometry(1.1, 1.04, 0.29, 64), this.bench)
        disc.position.set(x, y - 0.145, z)
        disc.castShadow = disc.receiveShadow = true
        this.root.add(disc)
        this.put('oak-plank-bench', x, y + 0.024, z, z === 2900 ? 0 : PI / 2, 0.61, 1.08, 1.24)
        contactShade(this.root, x, y + 0.024, z, 1.94, 0.7, 0.48, 0, true)
      } else {
        const n = Math.ceil(dx / 4),
          m = Math.ceil(dz / 2.73)
        for (let i = 0; i < n; i++)
          for (let j = 0; j < m; j++) {
            put(
              plank,
              x + ((i + 0.5) / n - 0.5) * dx,
              y - 0.395,
              z + ((j + 0.5) / m - 0.5) * dz,
              0,
              dx / n / 4,
              1,
              dz / m / 2.73,
            )
          }
      }
    }
    // Additional distant tiers, interrupted at varying lengths, remain in the scene to the horizon.
    for (let i = 0; i < 18; i++) {
      const yaw = i % 2 ? -PI / 2 : 0
      const x = 1050 + 880 * Math.sin(4.73 * i),
        z = 1450 + 1300 * Math.cos(8.4 * i)
      const y = 61 + 21 * Math.sin(3.37 * i) + (i % 3 === 1 ? 108 : 0)
      const count = 28 + (i % 8) * 7
      for (let j = 0; j < count; j++) {
        const d = (j - count * 0.5) * 3.99
        put('wooden-footbridge', x + Math.cos(yaw) * d, y, z - Math.sin(yaw) * d, yaw, 1, 1, 1.45)
      }
      if (i % 4 === 1) put('covered-wooden-bridge', x, y - 0.84, z, yaw, 0.73, 0.73, 0.73)
      if (i % 3 === 0) put('vermilion-arched-garden-bridge', x, y, z, yaw, 4, 2.1, 2.6)
    }
    for (const { name, poses } of batch.values()) this.instances(name, poses)
  }
  instances(name, poses, mat) {
    const object = this.assets[name]
    object.updateMatrixWorld(true)
    object.traverse((o) => {
      if (!o.isMesh) return
      const draw = new T.InstancedMesh(o.geometry, mat || o.material, poses.length)
      const m = new T.Matrix4()
      poses.forEach((pose, i) => draw.setMatrixAt(i, m.multiplyMatrices(pose, o.matrixWorld)))
      draw.castShadow = draw.receiveShadow = true
      draw.computeBoundingSphere()
      this.root.add(draw)
    })
  }
  joinery() {
    // Hardwood uprights and rope lashings reuse the offline photo sets and the coil's original fibres.
    const box = new T.BoxGeometry(1, 1, 1),
      poses = []
    let rope
    this.assets['coiled-rope'].traverse((m) => {
      if (m.isMesh) rope = m.material
    })
    const beam = (x, y, z, w, h, d, yaw = 0, tilt = 0) => {
      const o = new T.Object3D()
      o.rotation.set(0, yaw, tilt, 'YXZ')
      o.position.set(x, y, z)
      o.scale.set(w, h, d)
      o.updateMatrix()
      poses.push(o.matrix.clone())
    }
    const cable = (start, end, sag) => {
      const middle = start.clone().lerp(end, 0.5)
      middle.y -= sag
      const curve = new T.CatmullRomCurve3([start, middle, end])
      const tube = new T.Mesh(new T.TubeGeometry(curve, 32, 0.034, 8, false), rope)
      tube.castShadow = tube.receiveShadow = true
      this.root.add(tube)
    }
    const arch = (x, y, z, yaw, width, height, flag) => {
      const a = Math.cos(yaw),
        b = -Math.sin(yaw)
      for (const side of [-1, 1]) {
        const k = width * 0.5 * side
        beam(x + a * k, y + height * 0.5 - 0.36, z + b * k, 0.19, height + 1.31, 0.22, yaw)
        beam(
          x + a * (k - side * 0.37),
          y + height - 0.38,
          z + b * (k - side * 0.37),
          0.125,
          1.13,
          0.125,
          yaw,
          side * 0.79,
        )
        for (const dy of [-0.18, 0.26]) beam(x + a * k, y + height + dy, z + b * k, 0.24, 0.056, 0.26, yaw)
        if (flag === 2 && side === 1)
          this.put(
            'large-red-paper-lantern',
            x + a * (k - 0.38),
            y + height - 1.13,
            z + b * (k - 0.38),
            yaw,
            0.52,
          )
      }
      beam(x, y + height, z, width + 0.87, 0.21, 0.24, yaw)
      beam(x, y - 0.31, z, width + 0.56, 0.31, 0.24, yaw)
      if (flag === 1) this.put('white-paper-lantern-string', x, y + height - 0.85, z, yaw, width / 3.77, 1, 1)
    }
    const sites = [
      [1080, 100, 2903, 0, 4.6, 4.08, 1],
      [1080, 100, 2896, 0, 2.86, 3.65, 2],
      [1080, 100, 2690, 0, 5.8, 4.04, 1],
      [1080, 100, 2381, 0, 4.55, 3.6, 0],
      [1080, 115, 2373, 0, 4, 4.5, 1],
      [1590, 136, 2013, 0, 8, 4.5, 0],
      [960, 126, 1617, 0, 4.2, 3.7, 0],
      [320, 108, 1228, 0, 4.1, 4.52, 2],
      [320, 108, 1206, 0, 4.1, 4.52, 0],
      [940, 133, 770, 0, 3, 3, 0],
      [940, 133, 750, 0, 3, 3, 0],
      [1200, 111, 278, 0, 4.7, 4.1, 1],
      [1200, 111, 185, 0, 2.91, 3.5, 0],
    ]
    for (const a of sites) arch(...a)
    for (const [index, [x, y, z, yaw, width, height]] of sites.entries()) {
      const side = index % 2 ? -1 : 1
      const xx = x + side * (width / 2 - 0.16)
      for (const edge of [-1, 1])
        contactShade(this.root, x + (edge * width) / 2, y + 0.026, z, 0.74, 0.62, 0.53, 0, true)
      this.put('creeping-ivy', xx, y + 0.031, z, 1.3 * index, 1.36, 0.95, 1.17)
      this.put('short-hanging-vine', xx + side * 0.26, y - 2.8, z, 0.96 * index, 1.09, 0.86, 1.15)
      this.put('vine-swag', xx - side * 0.37, y + height - 1.42, z, 0, 0.48, 0.45, 0.64)
      const root = this.put('coiled-rope', xx + 0.13 * side, y + 0.02, z + 0.2, 0.75 * index, 1.13)
      root.rotation.x = 0.05
    }
    for (const side of [-1, 1]) {
      const x = 1080 + 2.3 * side
      this.put('short-hanging-vine', x, 100.24, 2903.09, 0.58 * side, 0.92, 1.12, 1)
      this.put('creeping-ivy', x - side * 0.18, 100.055, 2903.36, side * 0.14, 1.55, 1.12, 1.8)
    }

    for (const side of [-1, 1]) {
      cable(
        new T.Vector3(1080 + side * 2.3, 103.94, 2903),
        new T.Vector3(1080 + side * 1.43, 103.52, 2896),
        0.83,
      )
      cable(new T.Vector3(940 + side * 1.5, 135.94, 770), new T.Vector3(940 + side * 1.5, 135.94, 750), 0.71)
      cable(
        new T.Vector3(320 + side * 2.04, 112.4, 1228),
        new T.Vector3(320 + side * 2.04, 112.4, 1206),
        1.49,
      )
    }
    for (const [i, a] of this.w.map.walks.entries()) {
      if (a.length < 70) continue
      const { start: u, end: v, alongZ, length, width } = a
      const f = 0.31 + 0.27 * Math.sin(i * 46.6) ** 2
      const x = u.x + (v.x - u.x) * f,
        y = u.baseY + (v.baseY - u.baseY) * f,
        z = u.z + (v.z - u.z) * f
      const yaw = alongZ ? 0 : PI / 2
      arch(x, y, z, yaw, width + 0.06, 3.21 + 0.5 * (i % 3), i % 3)
      if (i % 3 === 2) {
        const distance = 22 + (i % 24)
        const dy = ((v.baseY - u.baseY) * distance) / length
        arch(x + (alongZ ? 0 : distance), y + dy, z + (alongZ ? distance : 0), yaw, width + 0.06, 4.21, 0)
        for (const side of [-1, 1]) {
          const start = new T.Vector3(
            x + (alongZ ? side * width * 0.5 : 0),
            y + 4.17,
            z + (alongZ ? 0 : side * width * 0.5),
          )
          cable(
            start,
            start.clone().add(new T.Vector3(alongZ ? 0 : distance, dy, alongZ ? distance : 0)),
            1.78,
          )
        }
      }
    }
    const draw = new T.InstancedMesh(box, this.beams, poses.length)
    poses.forEach((p, i) => draw.setMatrixAt(i, p))
    draw.castShadow = draw.receiveShadow = true
    draw.computeBoundingSphere()
    this.root.add(draw)
  }
  wall() {
    const material = new Map()
    for (const name of [vine, 'long-hanging-vine', 'short-hanging-vine', 'creeping-ivy', 'vine-swag']) {
      this.assets[name].traverse((o) => {
        if (!o.isMesh) return
        const m = o.material
        m.color.setRGB(0.28, 0.36, 0.24)
        m.metalness = 0
        m.envMapIntensity = 0.34
        m.alphaTest = 0.42
        m.transparent = false
        m.side = T.DoubleSide
        material.set(name, m)
        matchOutput(o)
        const encode = m.onBeforeCompile
        m.customProgramCacheKey = () => 'aerie-canopy'
        m.onBeforeCompile = (shader) => {
          encode(shader)
          shader.uniforms.wind = this.clock
          shader.uniforms.eyelet = this.gap
          shader.vertexShader =
            'uniform float wind;varying vec3 liana;\n' +
            shader.vertexShader.replace(
              '#include <project_vertex>',
              `
 vec4 shoot=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 shoot=instanceMatrix*shoot;
 #endif
 liana=(modelMatrix*shoot).xyz;
 float away=0.;
 #ifdef USE_INSTANCING
 away=1.;
 #endif
 float phase=liana.z*.041+wind*.032+sin(liana.x*.023);
 liana.x+=(sin(liana.y*.023+phase)+.43*cos(.047*liana.y+phase))*(.025+away*8.7);
 liana.z+=away*5.1*cos(liana.y*.034+wind*.086+liana.x*.03);
 liana.y+=cos(liana.x*.032+wind*.097)*(.014+away*15.);
 vec4 mvPosition=viewMatrix*vec4(liana,1.);
 gl_Position=projectionMatrix*mvPosition;
 `,
            )
          shader.fragmentShader =
            'uniform vec3 eyelet;varying vec3 liana;\n' +
            shader.fragmentShader
              .replace(
                '#include <roughnessmap_fragment>',
                '#include <roughnessmap_fragment>\n roughnessFactor=max(roughnessFactor,.61);',
              )
              .replace(
                '#include <map_fragment>',
                `
 #include <map_fragment>
 float leafPatch=sin(liana.x*.063+liana.y*.027)*cos(liana.y*.043+liana.z*.072);
 diffuseColor.rgb*=mix(vec3(.61,.71,.6),vec3(1.36,1.19,.83),.5+.49*leafPatch);
 `,
              )
              .replace(
                '#include <clipping_planes_fragment>',
                `
 #include <clipping_planes_fragment>
 if(abs(liana.z-eyelet.z)<38.&&distance(liana.xy,eyelet.xy)<18.+sin(liana.x*.76+liana.y*.22)*1.7)discard;
 `,
              )
        }
      })
    }
    // The wall is formed by overlapping real vines. Break up the silhouette in depth and height.
    let seed = 48507
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    for (const [x, z, angle, width, eye] of [
      [1590, 1846, 0, 430, true],
      [390, 2640, 1.57, 660],
      [1900, 2540, 1.57, 820],
      [436, 2050, 0.42, 460],
      [33, 1150, 1.57, 820],
      [436, 612, 0.14, 490],
      [1760, 430, 1.57, 985],
      [810, -210, -0.11, 540],
    ]) {
      for (const id of [vine, 'long-hanging-vine']) {
        const poses = [],
          o = new T.Object3D()
        for (let j = 0; j < width / 5.6; j++) {
          const u = j * 5.6 - width / 2,
            d = rand() * 15 + (eye ? 7 : 34) * Math.sin(u * 0.03)
          o.position.set(
            x + u * Math.cos(angle) + d * Math.sin(angle),
            -171 + rand() * 81,
            z - u * Math.sin(angle) + d * Math.cos(angle),
          )
          const k = eye ? 1.15 : 1 + 0.086 * Math.cos(u * 0.021)
          o.scale.set(17 + rand() * 23, (id === vine ? 97 : 45) * k + rand() * 24, 14 + rand() * 16)
          o.rotation.set((rand() - 0.5) * (eye ? 0.055 : 0.33), rand() * PI * 2, (rand() - 0.5) * 0.26)
          o.updateMatrix()
          poses.push(o.matrix.clone())
        }
        this.instances(id, poses, material.get(id))
      }
    }
  }
  fixtures() {
    this.sunmarks = []
    const put = (...args) => this.put(...args)
    for (let i = 0; i < 5; i++) put('wooden-ladder', 1080, 100 + i * 3, 2376, 0, 1.55, 1, 1.65)
    for (let i = 0; i < 7; i++)
      put('wooden-ladder', 940, 135.16, 769 - i * 3, 0, 2.31, 1, 1.5).rotation.x = -PI / 2
    put('camera-tripod', 1590, 136, 2010, 0, 1.14)
    put('roof-prism-binoculars', 1590, 137.56, 2010, 0, 1.57)
    for (const side of [-1, 1]) {
      const x = 1080 + side * 300
      const o = put('vine-swag', x + side * 7, 96.9, 2550, (side * PI) / 2, 1.02)
      this.sunmarks.push(o)
    }
    for (const [i, a] of notes.entries()) {
      for (const side of [-1, 1])
        put('wooden-ladder', a.x + side * 1.16, 126, 1608.5, PI / 2, 0.66, 0.91, 1.22)
      const beam = put('oak-plank-bench', a.x, 128.67, 1608.5, 0, 0.89, 0.75, 1)
      beam.rotation.x = PI
      for (let k = 0; k <= i; k++) {
        const loop = put('coiled-rope', a.x + (k - i * 0.5) * 0.61, 128.26, 1608.64, 0, 1.05)
        loop.rotation.x = PI / 2
      }
    }
    put('coiled-rope', 320, 108.05, 1230, 0, 2.12)
    put('coiled-rope', 323, 108.05, 1230, -0.38, 1.74)
    this.turntable = new T.Group()
    this.root.add(this.turntable)
    this.turntable.position.set(320, 108, 1217)
    for (let i = -2; i <= 2; i++) this.turntable.add(put(plank, i * 4, -0.41, 0, 0, 1, 1, 2.84 / 2.73))
    for (const side of [-1, 1])
      for (let i = -2; i <= 2; i++) this.turntable.add(put(rail, i * 4, 0, side * 1.38, 0, 2, 1, 1))
    this.scores = []
    for (let i = 0; i < 3; i++) {
      const g = new T.Group()
      this.root.add(g)
      g.position.set(958 + i * 2, 126.04, 1621)
      for (let k = 0; k < 3; k++) {
        const slash = new T.Mesh(new T.BoxGeometry(0.036, 0.015, 0.42), this.beams)
        slash.position.x = 0.092 * k
        slash.rotation.y = 0.31
        g.add(slash)
      }
      this.scores.push(g)
    }
  }
  frame(p, s, t) {
    if (!this.shadow) return
    const q = s.aerie || { time: t, turn: -1 }
    lightFrame(this, p, q.time)
    const hole = opening(q.time)
    this.gap.value.set(hole.x, hole.baseY, hole.z)
    this.turntable.rotation.y = (PI / 2) * Math.max(0, q.turn)
    for (const [i, g] of this.scores.entries())
      g.children.forEach((m, j) => (m.visible = j < leaves(s.nonce)[i]))
    this.sunmarks.forEach((o, i) => (o.visible = i * 2 - 1 === forkSide(s.nonce)))
  }
}
