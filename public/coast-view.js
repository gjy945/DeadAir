import * as T from './vendor/three.module.min.js'
import { TerrainView } from './terrain-view.js'
import { matchOutput } from './optics.js'
import { contactShade } from './grounding.js'
import { label } from './props.js'
import {
  sites,
  shore,
  ground,
  legs,
  tide,
  dist,
  villas,
  pillar,
  sail,
  skyPoint,
  channel,
  tube,
  beaconOn,
  bearing,
  stationHz,
  vessels,
} from './coast.js'
import { shelter } from './coast-light.js'
import { sunset, coastGround, sea } from './coast-water.js'
const pi = Math.PI
const catalog =
  'banana-plant bird-of-paradise-plant elephant-ear-plant tree-fern bracken-fern crate-of-apples wooden-apple-bucket storm-lantern flatweave-kilim-rug table-lamp open-book coiled-guitar-cable bookshelf-speaker coast-at-dusk-painting beach-umbrella cooler-box corner-sofa fishing-landing-net fishing-trawler flat-bottom-boat folded-towel-stack palm reef-rock-large reef-rock-medium reef-rock-small rock-outcrop rowboat sailing-yacht sea-stack sea-turtle sun-lounger surfboard wooden-jetty'.split(
    ' ',
  )
const extra = {}
for (const [id, keys] of Object.entries({
  desert:
    'sandstone-river-stone small-sandstone-pebble radio-mast-camp roof-prism-binoculars camera-tripod coiled-rope steel-canteen',
  models:
    'chinese_tea_table vintage_suitcase vintage_radio_transceiver drawer_cabinet cassette_player wooden_picnic_table painted_wooden_bench desk_lamp_arm_01 vintage_cabinet_01 cardboard_box_01 dry_branches_medium_01 wooden_bookshelf_worn planter_pot_clay chinese_armchair metal_toolbox standing_picture_frame_02',
  court:
    'white-light-switch potted-aspidistra wooden-interior-door framed-seascape-photo framed-mountain-photo lying-book-stack hotel-corridor-wall-lamp wooden-venetian-blind laundry-basket celadon-bud-vase',
  town: 'double-bed wall-clock armchair',
  field:
    'hazel-shrub meadow-grass-patch common-reed grey-alder-far hazel-shrub-far meadow-grass-patch-far common-reed-far',
  aerie: 'creeping-ivy white-paper-lantern-string vine-swag hanging-vine-curtain short-hanging-vine',
}))
  for (const key of keys.split(' ')) extra[key] = id
export class CoastView extends TerrainView {
  async build() {
    this.map = this.w.map
    const [skies, ...indices] = await Promise.all([
      this.loadAssets(
        'coast',
        catalog,
        ['sky', 'sun'],
        ['shore', 'sand', 'tide', 'reef', 'bark', 'leaf', 'dry', 'bank'],
        extra,
      ),
      ...['middle', 'distant'].map(
        async (id) => new Uint16Array(await (await fetch('/coast/palm-' + id + '.bin')).arrayBuffer()),
      ),
    ])
    if (!skies) return
    this.daylight()
    this.scene.userData.terminalSun = this.shadow
    sunset(this, skies)
    coastGround(this)
    sea(this)
    const tex = new T.TextureLoader()
    await Promise.all(
      ['court/white', 'court/ward', 'aerie/deck', 'court/wood'].map(async (path) => {
        const key = path.split('/')[1]
        for (const suffix of ['', '-n', '-arm']) {
          const t = await tex.loadAsync('/' + path + suffix + '.jpg')
          if (this.closed) {
            t.dispose()
            return
          }
          t.anisotropy = 16
          t.wrapS = t.wrapT = T.RepeatWrapping
          if (!suffix) t.colorSpace = T.SRGBColorSpace
          this.textures.add(t)
          this.maps[key + suffix] = t
        }
      }),
    )
    if (this.closed) return
    this.steel = new T.MeshStandardMaterial({ color: 0x42382c, roughness: 0.4, metalness: 0.75 })
    this.glass = new T.MeshPhysicalMaterial({
      color: 0x809897,
      transparent: true,
      opacity: 0.31,
      roughness: 0.07,
      metalness: 0.57,
      depthWrite: false,
      side: T.DoubleSide,
    })
    this.mat = {
      white: this.surface('white'),
      deck: this.surface('deck'),
      wood: this.surface('wood'),
      stone: this.surface('ward'),
      frame: this.steel,
      glass: this.glass,
    }
    this.mat.stone.roughness = 0.42
    this.mat.stone.color.setHex(0xb2a999)
    this.mat.white.color.setHex(0xc8bcaa)
    for (const k of ['reef-rock-medium', 'reef-rock-large', 'reef-rock-small'])
      this.assets[k].traverse((o) => {
        if (o.isMesh) o.material.color.setHex(0xa8b7ac)
      })
    this.assets['sun-lounger'].traverse((o) => {
      if (o.isMesh) o.material.color.multiplyScalar(0.35)
    })
    this.shadow.normalBias = 0.018
    this.shadow.bias = -0.000041
    this.shadow.radius = 1.35
    this.mat.wood.color.setHex(0x65432c)
    this.mat.deck.color.setHex(0x806a58)
    this.landscape(indices)
    this.boats()
    const start = this.root.children.length
    this.inside()
    this.actions()
    for (const o of this.root.children.slice(start)) shelter(o)
    matchOutput(this.root)
  }
  landscape(indices) {
    let seed = 2913
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const batch = new Map(),
      matrix = new T.Object3D()
    const at = (id, x, z, k, offset = 0, r = random() * pi * 2) => {
      const key = id + '/' + Math.floor(x / 158) + '/' + Math.floor(z / 158)
      if (!batch.has(key)) batch.set(key, { id, poses: [] })
      matrix.position.set(x, ground(x, z) + offset, z)
      matrix.rotation.set(0, r, 0)
      matrix.scale.setScalar(k)
      matrix.updateMatrix()
      batch.get(key).poses.push(matrix.matrix.clone())
    }
    // Break up the exposed edges of the terraces, with a clear walk in from the sea.
    for (const a of villas) {
      for (const k of [-1, 1]) {
        for (let i = 0; i < 78; i++) {
          const u = random(),
            x = a.x + k * (4.7 + random() * 9.7),
            z = a.z - 12.7 - u * u * 5.2
          at(
            i % 9 === 0 ? 'bracken-fern' : i % 7 === 0 ? 'common-reed' : 'meadow-grass-patch',
            x,
            z,
            0.24 + random() * 0.46,
            -0.071,
          )
        }
        for (let i = 0; i < 39; i++) {
          const x = a.x + k * (19.3 + random() * 5.1),
            z = a.z - 11 + random() * 20
          at(
            ['banana-plant', 'elephant-ear-plant', 'tree-fern', 'hazel-shrub'][i % 4],
            x,
            z,
            0.65 + random() * 1.52,
            -0.15,
          )
        }
        for (let i = 0; i < 11; i++) {
          const x = a.x + k * (4 + i * 0.8),
            z = a.z - 12.72 - random() * 0.36
          at(i % 4 ? 'sandstone-river-stone' : 'reef-rock-medium', x, z, 0.4 + random() * 0.61, -0.09)
        }
      }
      for (let i = 0; i < 38; i++) {
        const x = a.x - 10 + random() * 20,
          z = a.z - 14 - random() * 7
        at(i % 3 ? 'small-sandstone-pebble' : 'sandstone-river-stone', x, z, 0.26 + random() * 0.71, -0.018)
      }
      for (let j = 0; j < 5; j++)
        at('dry_branches_medium_01', a.x + 3.4 + random() * 2, a.z - 16 - random() * 3, 1.26, -0.04)
    }
    for (const a of this.map.palms) {
      at('palm', a.x, a.z, a.k, -0.16, a.r)
      if (villas.some((v) => dist(a, v) < 20)) continue
      if (a.z > shore(a.x) + 200 && random() > 0.35)
        at('grey-alder-far', a.x + 1.7, a.z + 1.9, 0.77 + random() * 0.78, -0.19)
      for (let i = 0; i < 3; i++)
        at(
          i === 0 ? 'hazel-shrub-far' : 'meadow-grass-patch-far',
          a.x + random() * 3 - 1.5,
          a.z + random() * 3 - 1.5,
          0.46 + random() * 0.64,
          -0.055,
        )
    }
    for (const [x, z, k] of [
      [116, 287, 5.6],
      [134, 297, 6.6],
      [136, 295, 4.4],
      [110, 294, 6.8],
      [119, 298, 4.7],
    ]) {
      at('bird-of-paradise-plant', x + 1, z, 1.02, -0.14)
      at('hazel-shrub-far', x, z, 1.1, -0.05)
    }
    // Foliage grows in clumps on the inland side of the strand. Leave the cable visible underfoot.
    for (let i = 0; i < 460; i++) {
      const x = random() * 3040,
        z = shore(x) + 196 + random() * 175
      if (sites.some((a) => dist(a, { x, z }) < 18)) continue
      at(i % 3 ? 'banana-plant' : 'tree-fern', x, z, 0.87 + random() * 0.87, -0.22)
      for (let j = 0; j < 6; j++)
        at('elephant-ear-plant', x + random() * 9 - 4, z + random() * 9 - 4, 0.58 + random() * 0.89, -0.11)
    }
    for (const a of sites.slice(6)) {
      for (let j = 0; j < 115; j++) {
        const angle = random() * 6.28,
          r = 18 + random() * 40,
          x = a.x + r * Math.cos(angle),
          z = a.z + r * Math.sin(angle)
        if (villas.includes(a) && Math.abs(x - a.x) < 15 && z < a.z) continue
        if ((z < a.z && a.i === 11) || (a.i === 12 && z > a.z && Math.abs(x - a.x) < 8)) continue
        if (a.i === 7 && Math.abs(z - a.z) < 5) continue
        at(
          j % 5 === 0
            ? 'tree-fern'
            : j % 4 === 0
              ? 'banana-plant'
              : j % 2
                ? 'elephant-ear-plant'
                : 'bracken-fern',
          x,
          z,
          0.86 + random() * 0.61,
          -0.19,
        )
      }
    }
    for (let j = 0; j < 88; j++) {
      const a = sites[9],
        x = a.x + ((j % 11) - 5) * 5.55,
        z = a.z + (Math.floor(j / 11) - 3.5) * 6
      if (Math.abs(z - a.z) > 6) at('banana-plant', x, z, 0.8 + random() * 0.4, -0.11)
    }
    for (let i = 0; i < 530; i++) {
      const x = random() * 3050,
        z = shore(x) + 8 + random() * 21
      at('common-reed-far', x, z, 0.18 + random() * 0.46, -0.06)
    }
    for (let i = 0; i < 560; i++) {
      const x = random() * 3050,
        z = shore(x) + random() * 16 - 3,
        k = random()
      at(k < 0.86 ? 'reef-rock-small' : 'reef-rock-medium', x, z, 0.29 + random() * 0.67, -0.09)
    }
    // Group the landmarks in little coves rather than stamping one camp at each objective.
    for (const x of [101, 145, 296, 524, 919, 1080, 1280, 1768, 1941, 2024, 2311, 2593, 2740]) {
      const z = shore(x) + 12 + random() * 8
      at('beach-umbrella', x, z, 1.2, -0.22)
      for (const side of [-1, 1]) at('sun-lounger', x + side * 1.31, z - 0.7, 1, -0.06, pi + random() * 0.36)
      at('folded-towel-stack', x + 1.31, z - 0.7, 1, 0.31)
      at('cooler-box', x - 0.3, z + 0.5, 0.93, -0.035)
    }
    for (const a of sites.slice(0, 6)) {
      for (let i = 0; i < 38; i++) {
        const x = a.x + random() * 74 - 37,
          z = shore(x) + 19 + random() * 28
        if (dist(a, { x, z }) < 7) continue
        at(i % 7 === 0 ? 'banana-plant' : 'elephant-ear-plant', x, z, random() * 0.8 + 0.46, -0.13)
      }
    }
    for (const x of [86, 202, 445, 741, 1320, 1740, 1910, 2233, 2714, 2919]) {
      const z = shore(x)
      at('rock-outcrop', x, z - 9, 1.43, -0.96)
      for (let j = 0; j < 15; j++)
        at('reef-rock-large', x + random() * 14 - 7, z + random() * 12 - 10, 0.49 + random() * 1.08, -0.33)
    }
    for (const x of [148, 745, 1225, 1810, 2260, 2730]) {
      const z = shore(x)
      this.put('wooden-jetty', x, -2.15, z - 2, 0.05, 1.22)
      this.put('rowboat', x + 2.9, -0.19, z - 1.3, 0.24, 1.17)
    }
    for (const a of sites) {
      for (let j = 0; j < 40; j++) {
        const angle = random() * 6.28,
          r = 2.2 + random() * 19,
          x = a.x + r * Math.cos(angle),
          z = a.z + r * Math.sin(angle)
        if (villas.includes(a) || (a.i === 12 && Math.abs(x - a.x) < 3.6)) continue
        at(
          a.i >= 6 ? 'meadow-grass-patch-far' : 'reef-rock-small',
          x,
          z,
          a.i >= 6 ? 0.84 : 0.15 + random() * 0.56,
          -0.045,
        )
      }
    }
    for (const [i, leg] of legs.entries())
      if (i >= 7)
        for (const a of leg.slice(1, -1)) {
          if (i === 9 && a === leg[4]) at('wooden_picnic_table', a.x + 9, a.z + 6, 0.87, -0.08)
          if (i === 9 || i === 8) at('common-reed-far', a.x - 3, a.z - 2, 0.58, -0.04)
        }
    for (let i = 0; i < 1800; i++) {
      const x = random() * 3090,
        z = shore(x) + 390 + random() * 222
      at(i % 2 ? 'grey-alder-far' : 'palm', x, z, i % 2 ? 1.6 + random() * 1.8 : 8 + random() * 10, -0.68)
    }
    for (const a of sites) {
      if (villas.includes(a)) continue
      for (let j = 0; j < 38; j++) {
        const x = a.x + (j % 2 ? 1 : -1) * (6 + random() * 14)
        const z = (a.i <= 5 ? shore(x) + 14 : a.z) + random() * 10
        at(
          j % 7 === 0 ? 'bracken-fern' : j % 5 === 0 ? 'common-reed' : 'meadow-grass-patch',
          x,
          z,
          0.54 + random() * 0.63,
          -0.078,
        )
      }
    }
    // The abandoned signal wire gives a continuous direction through the trees.
    const wire = new T.MeshStandardMaterial({ color: 0x271b13, roughness: 0.68 })
    for (const leg of legs.slice(7)) {
      const pts = []
      for (let i = 1; i < leg.length; i++) {
        const a = leg[i - 1],
          b = leg[i]
        for (let j = 0; j < 36; j++) {
          const x = a.x + ((b.x - a.x) * j) / 36,
            z = a.z + ((b.z - a.z) * j) / 36 + 1.3 + 0.39 * Math.sin(x * 0.63)
          pts.push(new T.Vector3(x, ground(x, z) + 0.048, z))
        }
      }
      const mesh = new T.Mesh(
        new T.TubeGeometry(new T.CatmullRomCurve3(pts), pts.length * 2, 0.037, 7, false),
        wire,
      )
      mesh.receiveShadow = true
      this.root.add(mesh)
    }
    this.trees = []
    this.undergrowth = []
    const palm = this.assets.palm
    let lod
    palm.traverse((o) => {
      if (!o.isMesh) return
      o.material.color.setHex(0xbbbd8c)
      o.material.roughness = 0.91
      o.material.side = T.DoubleSide
      matchOutput(o)
      const encode = o.material.onBeforeCompile
      o.material.onBeforeCompile = (shader) => {
        encode(shader)
        Object.assign(shader.uniforms, { coastTime: this.clock, bark: { value: this.maps.bark } })
        shader.vertexShader =
          'uniform float coastTime; varying vec3 treeP;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
 #include <begin_vertex>
 treeP=position;
 float leaf=smoothstep(.27,.86,position.y);
 transformed.x+=leaf*.036*sin(coastTime*1.74+instanceMatrix[3].x*.14+position.z*3.);
 transformed.z+=leaf*.023*sin(coastTime*2.23+instanceMatrix[3].z*.33+position.x*3.);
 `,
          )
        shader.fragmentShader =
          'uniform sampler2D bark; varying vec3 treeP;\n' +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            `
 #include <map_fragment>
 vec3 trunk=texture2D(bark,vec2(atan(treeP.x,treeP.z)*.32,treeP.y*4.)).rgb;
 diffuseColor.rgb=mix(diffuseColor.rgb*.54+trunk*.45,diffuseColor.rgb,smoothstep(.21,.48,treeP.y));
 `,
          )
      }
      lod = [
        o.geometry,
        ...indices.map((idx) => {
          const g = o.geometry.clone()
          g.setIndex(new T.BufferAttribute(idx, 1))
          return g
        }),
      ]
    })
    const distant = new Map()
    for (const { id, poses } of batch.values()) {
      const gl = this.assets[id]
      gl.updateMatrixWorld(true)
      gl.traverse((o) => {
        if (!o.isMesh) return
        const mesh = new T.InstancedMesh(o.geometry, o.material, poses.length)
        poses.forEach((pose, i) => mesh.setMatrixAt(i, new T.Matrix4().multiplyMatrices(pose, o.matrixWorld)))
        mesh.castShadow = mesh.receiveShadow = true
        mesh.computeBoundingSphere()
        this.root.add(mesh)
        if (id === 'palm') this.trees.push({ mesh, lod })
        if (id === 'meadow-grass-patch' || id === 'common-reed') {
          if (!distant.has(id)) {
            const far = this.assets[id + '-far']
            far.updateMatrixWorld(true)
            far.traverse((node) => {
              if (!node.isMesh) return
              const basis = new T.Matrix4().copy(o.matrixWorld).invert().multiply(node.matrixWorld)
              // Keep the near mesh's texture and pivot when using the source's far mesh.
              const reduced = node.geometry.clone().applyMatrix4(basis)
              distant.set(id, [o.geometry, o.geometry, reduced])
            })
          }
          this.trees.push({ mesh, lod: distant.get(id) })
        }
        if (['meadow-grass-patch-far', 'bracken-fern', 'common-reed-far', 'elephant-ear-plant'].includes(id))
          this.undergrowth.push(mesh)
      })
    }
  }
  boats() {
    this.fleet = []
    for (const [k, a] of pillar.entries()) this.put('sea-stack', a.x, -3, a.z, 1.1 * k, k ? 1.27 : 0.71)
    for (const [x, z, k] of [
      [-64, 64, 2.2],
      [70, 121, 1.3],
      [184, 39, 1.94],
      [197, 31, 1.22],
      [865, 30, 1.41],
      [1845, 99, 2.28],
      [2241, 60, 3.56],
      [2665, 62, 2.38],
      [2815, 22, 2.5],
    ]) {
      this.put('sea-stack', x, -3, z, x, k)
      this.put('rock-outcrop', x + 7, -3, z + 5, 0, k * 3)
    }
    for (const [x, z, r] of [
      [103, 188, 1.1],
      [768, 90, -1.04],
      [1440, 105, 0.77],
      [2104, 80, 1.1],
      [2940, 35, -1.65],
    ]) {
      const b = this.put('fishing-trawler', x, -1.6, z, r)
      this.fleet.push(b)
    }
    this.yacht = this.put('sailing-yacht', sail.x, -1.12, sail.z, 1.12)
    this.sailLight = this.light(sail.x, 6, sail.z + 2, 2.02)
    this.signals = []
    for (let k = 0; k < 3; k++) {
      const a = skyPoint(k)
      this.fleet.push(this.put('fishing-trawler', a.x, -1.66, a.z, -1.38))
      this.signals.push(this.light(a.x, 6, a.z + 5, 3.77))
    }
  }
  light(x, y, z, r) {
    const glow = new T.Mesh(new T.SphereGeometry(r, 18, 12), new T.MeshBasicMaterial({ color: 0xffe8ae }))
    glow.position.set(x, y, z)
    this.root.add(glow)
    return glow
  }
  block(id, x, y, z, w, h, d, rot = 0) {
    const geo = new T.BoxGeometry(w, h, d),
      uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const side = Math.floor(i / 8)
      uv.setXY(i, (uv.getX(i) * (side === 0 ? d : w)) / 2, (uv.getY(i) * (side === 1 ? d : h)) / 2)
    }
    const b = new T.Mesh(geo, this.mat[id])
    b.position.set(x, y, z)
    b.rotation.y = rot
    b.castShadow = id !== 'glass'
    b.receiveShadow = true
    this.root.add(b)
    return b
  }
  inside() {
    this.hinges = []
    for (const a of villas) {
      const { x, z, y, i } = a
      const build = (id, dx, h, dz, w, b, d) => this.block(id, x + dx, y + h, z + dz, w, b, d)
      build('stone', 0, -0.096, 0, 24.35, 0.23, 12.28)
      build('deck', 0, -0.13, -9, 25.8, 0.29, 6.4)
      const span = i === 2 ? 6.16 : i === 6 ? 3.96 : 5.8
      build(i === 10 ? 'frame' : 'wood', 0, 0.912, 2, span, 0.144, 1.06)
      for (const k of [-1, 1]) {
        build('wood', k * (span * 0.5 - 0.22), 0.462, 2, 0.17, 0.924, 0.97)
        const dresser = this.put('drawer_cabinet', x + k * 9.8, y + 0.016, z + 5.4, pi, 0.92)
        this.put(
          'table-lamp',
          x + k * 9.8,
          new T.Box3().setFromObject(dresser, true).max.y,
          z + 5.4,
          pi,
          0.86,
        )
        this.put('potted-aspidistra', x + k * 4.52, y + 0.018, z - 7.13, 0, 1.33)
        this.put('sun-lounger', x + k * 6.35, y + 0.016, z - 9.26, pi + k * 0.32, 1.26)
        this.put('elephant-ear-plant', x + k * 15.65, y - 0.12, z - 5, 0, 1.13)
        for (let j = 0; j < 12; j++) {
          build('wood', k * (7.12 + j * 0.38), 2.01, -6.23, 0.108, 4.02, 0.26)
        }
      }
      // Weathered hardwood eaves, a shaded veranda and closed portions of the blinds.
      build('wood', 0, 4.08, -7.52, 26.16, 0.27, 0.28)
      for (const sign of [-1, 1]) {
        build('wood', sign * 11.81, 2.06, -7.35, 0.33, 4.1, 0.24)
        for (let j = 0; j < 4; j++) build('wood', sign * (3.1 + j * 2.7), 3.86, -6.74, 0.136, 0.22, 1.66)
        for (let j = 0; j < 3; j++)
          this.put(
            'wooden-venetian-blind',
            x + sign * (7.2 + 1.76 * j),
            y + 1.13 + j * 0.25,
            z - 5.79,
            pi,
            1.42,
            1.48 - 0.16 * j,
            1,
          )
        for (let j = 0; j < 6; j++) {
          this.put(
            'short-hanging-vine',
            x + sign * (8.2 + j * 0.72),
            y + 2.42 + Math.sin(j * 5) * 0.6,
            z - 7.68,
            pi,
            1.3,
          )
        }
        this.put('vine-swag', x + sign * 8.91, y + 3.03, z - 7.77, pi, 2.31)
        this.put('hanging-vine-curtain', x + sign * 11.65, y + 1.43, z - 7.75, pi, 1.55)
        contactShade(this.root, x + sign * 6.35, y + 0.018, z - 9.26, 2.46, 3.67, 0.69, sign * 0.32, true)
        contactShade(this.root, x + sign * 4.52, y + 0.018, z - 7.13, 1.38, 1.26, 0.68, 0, true)
        contactShade(this.root, x + sign * 8.1, y + 0.044, z - 1.4, 3.36, 3.22, 0.57, 0, true)
      }
      this.put('beach-umbrella', x - 7.85, y + 0.026, z - 9.05, -0.71, 1.28)
      this.put('cooler-box', x - 5.27, y + 0.024, z - 9.74, 0.27)
      this.put('folded-towel-stack', x - 5.27, y + 0.467, z - 9.74, 0.29)
      this.put('surfboard', x + 9.91, y + 0.027, z - 7.1, 0.18, 1.33)
      this.put('painted_wooden_bench', x + 2.93, y + 0.024, z - 6.99, pi, 1.09)
      this.put('planter_pot_clay', x + 9.18, y + 0.02, z - 8.21, 0.12, 1.46)
      this.put('bird-of-paradise-plant', x + 9.18, y + 0.32, z - 8.21, 0.24, 1.14)
      this.put('wooden_bookshelf_worn', x + 11.29, y + 0.024, z + 1.76, -pi / 2, 1.19)
      this.put('celadon-bud-vase', x + 11.28, y + 0.105, z + 1.92, 0, 1.44)
      for (const [j, item] of [
        'lying-book-stack',
        'folded-towel-stack',
        'open-book',
        'lying-book-stack',
      ].entries()) {
        this.put(item, x + 11.21, y + 0.426 + j * 0.332, z + 1.35 + (j % 2) * 0.76, -pi / 2 + 0.11 * j, 1.11)
      }
      this.put('laundry-basket', x + 10.67, y + 0.023, z + 0.4, 0.52, 1.1)
      this.put('cardboard_box_01', x + 10.47, y + 0.023, z + 2.15, 0.02)
      this.put('cardboard_box_01', x - 3.44, y + 0.023, z + 4.35, -0.57)
      this.put('chinese_armchair', x - 4.32, y + 0.02, z + 2.68, -0.81, 1.13)
      this.put('chinese_armchair', x + 3.85, y + 0.02, z + 2.99, 0.68, 1.13)
      this.put('desk_lamp_arm_01', x - 1.82, y + 0.984, z + 2.23, 1.21, 0.86)
      this.put('standing_picture_frame_02', x + 1.82, y + 0.984, z + 2.28, pi, 0.86)
      this.put('metal_toolbox', x + 3.97, y + 0.024, z + 1.4, 0.1)
      contactShade(this.root, x, y + 0.025, z + 2, span + 1.32, 2.8, 0.59, 0, true)
      // Stagger the bedroom prints and place the bedside lamps on top of their actual cabinets.
      this.put('framed-mountain-photo', x + 11.74, y + 1.61, z - 0.79, -pi / 2, 2.32)
      this.put('framed-seascape-photo', x + 11.74, y + 1.81, z - 3.41, -pi / 2, 1.41)
      this.put('framed-seascape-photo', x - 11.74, y + 1.59, z + 0.08, pi / 2, 2.54)
      for (const k of [-1, 1]) {
        const night = this.put('drawer_cabinet', x + 8 + k * 1.74, y + 0.025, z - 3.45, 0, 0.76)
        const height = new T.Box3().setFromObject(night, true).max.y
        this.put(k > 0 ? 'table-lamp' : 'lying-book-stack', night.position.x, height, night.position.z, 0.13)
        contactShade(this.root, night.position.x, y + 0.023, night.position.z, 1.18, 0.87, 0.54, 0, true)
      }
      this.put('flatweave-kilim-rug', x - 7.92, y + 0.022, z + 0.57, -0.083, 1.72)
      this.put('flatweave-kilim-rug', x + 8.12, y + 0.022, z - 0.12, 0.08, 1.88)
      this.put('open-book', x - 7.2, y + 0.57, z + 2.28, 0.4)
      this.put('coast-at-dusk-painting', x + 2.05, y + 1.24, z + 5.8, pi, 2.26)
      if (i === 2) {
        this.put('coiled-guitar-cable', x + 3.8, y + 0.029, z + 2)
        this.put('open-book', x + 1.54, y + 0.992, z + 1.91, 0.25)
        this.put('bookshelf-speaker', x - 3.92, y + 0.04, z + 2, pi, 2.86)
      } else if (i === 6) {
        this.put('armchair', x + 3.21, y + 0.017, z + 0.61, -1.54)
        this.put('armchair', x - 3.12, y + 0.017, z + 0.8, 1.54)
        this.put('coiled-rope', x + 1.58, y + 0.99, z + 2)
        this.put('storm-lantern', x - 1.61, y + 0.99, z + 2, 0, 1.35)
      } else {
        for (const k of [-1, 1]) {
          this.put('bookshelf-speaker', x + k * 2.6, y + 0.987, z + 2, pi, 1.93)
          this.put('coiled-guitar-cable', x + k * 0.95, y + 0.99, z + 2, 0.32)
          this.put('vintage_radio_transceiver', x + k * 3.75, y + 0.017, z + 3.7, pi, 2.32)
        }
      }
      for (let j = 0; j < (i === 2 ? 8 : i === 6 ? 11 : 3); j++)
        build('wood', -11.22 + j * (i === 6 ? 2.21 : 1.41), 4.54, -5.67, 0.185, 0.34, 6.31)
      if (i === 6) {
        build('white', 0, 5.31, 1.84, 21.2, 2.12, 7.38)
        build('deck', 0, 6.48, 1.84, 22.1, 0.3, 8.1)
        for (let j = -4; j <= 4; j++) build('frame', j * 2.17, 5.49, -1.93, 1.69, 1.14, 0.17)
      }
      if (i === 10) this.put('radio-mast-camp', x + 8, y - 0.24, z + 12, 0.8, 1.42)
      build('white', 0, 4.36, 0, 26.1, 0.32, 15.1)
      build('deck', 0, 4.155, 0, 25.94, 0.098, 14.94)
      build('white', 0, 3.52, -6, 2.25, 1.44, 0.29)
      for (const wall of this.map.walls.filter((b) => b.i === i)) {
        if (wall.dz === 0) continue
        const glass = wall.z === z - 6
        if (!glass) {
          this.block('white', wall.x, y + 2.13, wall.z, wall.w, 4.26, wall.d)
          this.block('wood', wall.x, y + 0.105, wall.z, wall.w + 0.04, 0.16, wall.d + 0.04)
        } else {
          this.block('white', wall.x, y + 0.27, wall.z, wall.w, 0.54, 0.24)
          this.block('glass', wall.x, y + 2.29, wall.z, wall.w, 3.52, 0.06)
          for (let u = -5.3; u < 5.5; u += 1.78)
            this.block('frame', wall.x + u, y + 2.24, wall.z, 0.091, 3.48, 0.15)
          for (const dy of [0.53, 3.53, 4.03])
            this.block('frame', wall.x, y + dy, wall.z, wall.w, 0.095, 0.18)
        }
      }
      for (const k of [-1, 1]) {
        build('white', k * 11.8, 2.1, -7.12, 0.46, 4.21, 0.48)
        build('frame', k * 1.12, 1.43, -6, 0.12, 2.87, 0.35)
        this.put('hotel-corridor-wall-lamp', x + k * 1.67, y + 1.64, z - 6.23, pi)
        this.put('armchair', x + k * 3.93, y + 0.02, z - 3.91, k * 0.92)
        this.put('framed-seascape-photo', x + 8 * k, y + 1.41, z + 5.78, pi, 1.42)
      }
      this.put('wall-clock', x, y + 2.79, z + 5.74, pi, 1.42)
      if (i !== 10) build('frame', 0, 1.92, 5.77, 0.56, 0.58, 0.21)
      this.put('vintage_cabinet_01', x - 2.7, y + 0.025, z + 5.45, pi, 1.12)
      this.put('lying-book-stack', x - 2.71, y + 0.025, z + 4.72)
      this.put('white-paper-lantern-string', x, y + 3.16, z - 7, 0, 1.54)
      this.put('creeping-ivy', x + 10, y + 2.47, z - 7.74, pi, 1.19)
      this.put(
        i === 2 ? 'armchair' : i === 6 ? 'chinese_tea_table' : 'vintage_suitcase',
        x + 3.05,
        y + 0.02,
        z + 4.72,
        pi,
      )
      const hinge = new T.Group()
      this.root.add(hinge)
      hinge.position.set(x - 1.075, y, z - 6)
      const panel = this.put('wooden-interior-door', 1.074, 0, 0, 0, 2.04, 1.36, 1)
      hinge.add(panel)
      this.hinges.push({ i, hinge })
      const light = new T.PointLight(i === 6 ? 0xf7e1a4 : 0xffce95, 9.2, 9.6, 2)
      light.position.set(x, y + 3.55, z + 0.7)
      this.root.add(light)
    }
  }
  actions() {
    for (const a of this.map.props) {
      // Keep the original skeleton and the two licensed clips together. Object3D.clone does not rebind skin joints.
      if (a.id === 'sea-turtle') {
        this.turtle = this.assets[a.id]
        this.turtle.position.set(a.x, a.y, a.z)
        this.root.add(this.turtle)
        const model = this.turtle.children[0]
        this.mixer = new T.AnimationMixer(model)
        this.swim = this.mixer.clipAction(model.animations.find((c) => c.name === 'swim')).play()
        this.glide = this.mixer.clipAction(model.animations.find((c) => c.name === 'glide')).play()
        continue
      }
      const item = this.put(a.id, a.x, a.y, a.z, a.yaw, a.scale)
      if (a.id === 'fishing-landing-net') {
        this.net = item
        item.position.y += 0.076
      }
      if (a.id === 'radio-mast-camp' && a.site !== 7) this.mast = item
      if (a.id === 'camera-tripod') this.put('roof-prism-binoculars', a.x, a.y + 1.33, a.z, 0, 1.32)
      if (a.site === 3) this.crate = item
      if (a.site === 0) this.kit = item
      if (a.id === 'drawer_cabinet') contactShade(this.root, a.x, a.y + 0.031, a.z, 1.54, 0.98, 0.73, 0, true)
    }
    this.lamp = this.light(sites[2].x, sites[2].y + 1.92, sites[2].z + 5.54, 0.174)
    const a = sites[6]
    this.relay = this.light(a.x, a.y + 1.92, a.z + 5.54, 0.174)
    for (const o of this.map.items) {
      if (o.action === 'door') continue
      const text =
        o.n === 2 ? stationHz[o.k] + ' MHz' : o.n === 6 ? ['短', '长'][o.k] : o.n === 10 ? vessels[o.k] : ''
      if (text) label(text, o.x, o.baseY + 0.909, o.z - 0.544, 0.58, 0.138, pi, 0xf4e4c4, 0x443b32, this.root)
    }
    const camp = sites[0]
    for (const [id, dx, dz, y, r, k] of [
      ['coiled-rope', -2, 0.14, 0.27, 0.8, 1.3],
      ['roof-prism-binoculars', 0, 0, 0.449, -0.29, 1.62],
      ['steel-canteen', 0.72, 0.09, 0, 0.5, 1.08],
      ['storm-lantern', -0.78, -0.1, 0, -0.12, 1.31],
      ['folded-towel-stack', -2.7, -0.72, 0.31, 0.82, 1.1],
    ]) {
      const o = this.put(id, camp.x + dx, camp.y + y, camp.z + dz, r, k)
      if (id === 'roof-prism-binoculars') this.bino = o
    }
    this.track = new T.Group()
    this.root.add(this.track)
    contactShade(this.track, 0, 0.013, 0, 1.16, 0.92, 0.43, 0, true)
    contactShade(this.root, camp.x, camp.y + 0.013, camp.z, 1.66, 1.4, 0.57, 0, true)
    const fruit = sites[9]
    for (const sign of [-1, 1]) {
      const x = fruit.x + sign * 1.05
      this.block('deck', x, fruit.y + 0.515, fruit.z, 1.47, 0.105, 0.84)
      for (const end of [-1, 1])
        this.block('wood', x + end * 0.61, fruit.y + 0.237, fruit.z, 0.133, 0.473, 0.76)
      contactShade(this.root, x, fruit.y + 0.013, fruit.z, 1.98, 1.25, 0.48, 0, true)
      this.put('coiled-guitar-cable', x + 0.415, fruit.y + 0.569, fruit.z - 0.17, 0.4, 0.71)
      this.put('storm-lantern', x - 0.476, fruit.y + 0.569, fruit.z + 0.16, 0, 1.18)
    }
    for (let i = 0; i < 7; i++) {
      this.put(
        i % 2 ? 'wooden-apple-bucket' : 'crate-of-apples',
        fruit.x + 3 + i * 0.55,
        fruit.y + 0.02,
        fruit.z - 1 + Math.sin(i),
        i * 0.24,
        1.3,
      )
    }
    this.put('wooden_picnic_table', fruit.x - 4, fruit.y, fruit.z + 3.5, 0, 1.32)
    this.put('open-book', fruit.x - 4, fruit.y + 0.98, fruit.z + 3.5, 0, 1.3)
    const b = sites[12]
    for (const sign of [-1, 1]) {
      this.block('stone', b.x + sign * 2.79, b.y + 2, b.z, 0.81, 4, 0.98)
      this.put('creeping-ivy', b.x + 2.7 * sign, b.y + 1.5, b.z + 0.44, 0, 1.62)
    }
    this.block('stone', b.x, b.y + 4.1, b.z, 6.48, 0.64, 1.38)
    for (let j = 1; j < 5; j++) {
      this.block('stone', b.x, b.y + 4.1, b.z + 3.68 * j, 6.48, 0.64, 1.38)
      for (const k of [-1, 1]) {
        this.block('stone', b.x + 2.79 * k, b.y + 2, b.z + 3.68 * j, 0.81, 4, 0.98)
        this.put('tree-fern', b.x + 5.1 * k, b.y - 0.31, b.z + 3.68 * j, 1.7 * j, 1.44)
        this.put('elephant-ear-plant', b.x + 3.78 * k, b.y - 0.16, b.z + 3.68 * j, j, 1.08)
      }
    }
    this.block('stone', b.x, b.y - 0.11, b.z + 7.25, 5.76, 0.26, 17)
    for (const k of [-1, 1]) {
      this.put('flat-bottom-boat', b.x + 7.42 * k, b.y - 0.35, b.z + 6, k * 0.25, 1.17)
    }
    this.put('white-paper-lantern-string', b.x, b.y + 3, b.z + 10.9, 0, 1.09)
    this.curtain = this.block('glass', b.x, b.y + 1.85, b.z - 0.42, 4.85, 3.84, 0.07)
  }
  frame(p, s, t, dt = 1 / 30) {
    if (!this.shadow) return
    const q = s.coast || { time: t, doors: 0, freed: -1, angle: 0 },
      n = s.done.length
    const { renderer, key, fill, rim } = this.w,
      sm = renderer.shadowMap
    if (!this.previous) {
      const { enabled, type, autoUpdate, needsUpdate } = sm
      this.previous = { enabled, type, autoUpdate, needsUpdate }
    }
    Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
    this.clock.value = q.time
    this.w.u.surfaceY.value = tide(q.time)
    key.target.position.set(p.x, p.baseY, p.z)
    key.position.copy(key.target.position).addScaledVector(this.sun, 209)
    key.color.setHex(0xffba78)
    key.intensity = 3.35
    fill.color.setHex(0xffedda)
    fill.groundColor.setHex(0xd89a74)
    fill.intensity = 0.48
    rim.color.setHex(0x9fb8de)
    rim.intensity = 0.14
    this.reflect = p.z - shore(p.x) < 240
    for (const a of this.undergrowth)
      a.castShadow = dist(p, a.boundingSphere.center) < a.boundingSphere.radius + 122
    for (const { mesh, lod } of this.trees) {
      const d = dist(p, mesh.boundingSphere.center) - mesh.boundingSphere.radius
      mesh.geometry = lod[d < 88 ? 0 : d < 272 ? 1 : 2]
    }
    const bob = tide(q.time)
    for (const b of this.fleet) {
      b.position.y = -1.65 + bob
      b.rotation.z = 0.025 * Math.sin(q.time * 0.61 + b.position.x)
    }
    this.yacht.position.y = -1.12 + bob
    this.yacht.rotation.z = 0.048 * Math.sin(q.time * 0.67)
    this.sailLight.visible = beaconOn(q.time, s.nonce)
    this.relay.visible = this.sailLight.visible && n === 6
    this.lamp.visible =
      n === 2 && Array.from({ length: channel(s.nonce) + 1 }, (_, k) => tube(q, k)).some(Boolean)
    this.signals.forEach((a, i) => (a.visible = i === bearing(s.nonce) && n >= 11))
    for (const { i, hinge } of this.hinges)
      hinge.rotation.y = T.MathUtils.damp(hinge.rotation.y, q.doors & (1 << i) ? -pi * 0.5 : 0, 9, dt)
    this.mast.rotation.y = T.MathUtils.damp(this.mast.rotation.y, (q.angle * pi) / 4, 10, dt)
    this.crate.visible = n <= 3
    this.kit.visible = true
    this.bino.visible = n === 0
    this.net.visible = n <= 4
    const swim = q.freed < 0 ? 0 : Math.min(61, (q.time - q.freed) * 0.88)
    this.turtle.position.z = sites[4].z - swim
    this.turtle.position.y = Math.max(ground(sites[4].x, this.turtle.position.z), bob - 0.16)
    this.turtle.rotation.y = pi + 0.13 * Math.sin(swim * 4)
    this.track.position.copy(this.turtle.position)
    this.track.visible = this.turtle.position.y <= ground(sites[4].x, this.turtle.position.z) + 0.003
    const weight = swim < 0.05 ? 0.11 : swim < 24 ? 0.51 : 0.8 + Math.sin(swim * 0.6) * 0.2
    this.swim.setEffectiveWeight(weight)
    this.glide.setEffectiveWeight(1 - weight)
    this.mixer.update(dt * (swim > 0.05 ? 1.18 : 0.37))
    this.curtain.visible = !s.open
  }
}
