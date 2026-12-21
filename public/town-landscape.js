import { batch } from './field-landscape.js'
import * as T from './vendor/three.module.min.js'
import { matchOutput } from './optics.js'
import { homes, roads, nodeHeight, terrain, spine, rise } from './town.js'
import { seed } from './harvest.js'

export function landscape(v) {
  const { root, maps } = v
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 4096
  const g = canvas.getContext('2d')
  g.scale(2, 2)
  g.fillStyle = '#000'
  g.fillRect(0, 0, 2048, 2048)
  g.lineCap = g.lineJoin = 'round'
  for (const [width, color] of [
    [7, '#822'],
    [5, '#f00'],
  ]) {
    g.strokeStyle = color
    g.lineWidth = width
    for (const path of roads) {
      g.beginPath()
      for (const [x, z] of path) g.lineTo(x, z)
      g.stroke()
    }
  }
  g.fillStyle = '#f00'
  for (const [x, z, r] of [
    [702, 1590, 14],
    [1132, 800, 10],
    [205, 1014, 7],
    ...homes.map(([x, z]) => [x, z + 1, 4]),
  ]) {
    g.beginPath()
    g.arc(x, z, r, 0, Math.PI * 2)
    g.fill()
  }
  const mask = new T.CanvasTexture(canvas)
  mask.flipY = false
  v.textures.add(mask)
  const geo = new T.PlaneGeometry(2048, 2048, 512, 512).rotateX(-Math.PI / 2).translate(800, 0, 900)
  const pos = geo.attributes.position
  // PlaneGeometry 的默认对角线与支撑面相反。
  const idx = geo.index.array
  for (let i = 0; i < idx.length; i += 6) {
    const a = idx[i]
    idx.set([a, a + 513, a + 514, a, a + 514, a + 1], i)
  }
  for (let i = 0; i < pos.count; i++) pos.setY(i, nodeHeight(pos.getX(i), pos.getZ(i)))
  geo.computeVertexNormals()
  const mat = v.surface('grass'),
    mesh = new T.Mesh(geo, mat)
  // 只在有足够积水的平坦广场启用镜像相机，排除地表本身以免反馈采样。
  v.floors = [mesh]
  v.w.u.surfaceY.value = 0
  mesh.receiveShadow = true
  root.add(mesh)
  matchOutput(mesh)
  const encode = mat.onBeforeCompile
  mat.customProgramCacheKey = () => 'town-pasture'
  mat.onBeforeCompile = (shader) => {
    encode(shader)
    Object.assign(shader.uniforms, {
      clock: v.clock,
      poolVP: v.w.u.mirrorVP,
      poolImage: v.w.u.mirrorTex,
      poolEnabled: v.w.u.wet,
      atlas: { value: mask },
      stone: { value: maps.paving },
      stoneN: { value: maps['paving-n'] },
      stoneARM: { value: maps['paving-arm'] },
      moss: { value: maps.rock },
    })
    shader.vertexShader =
      'varying vec2 plot;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nplot=position.xz;')
    shader.fragmentShader =
      'varying vec2 plot;uniform float clock,poolEnabled;uniform mat4 poolVP;uniform sampler2D poolImage,atlas,stone,stoneN,stoneARM,moss;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
 vec2 gravel=plot*.505;
 vec2 lawn=plot*.236;
 vec3 mottled=texture2D(moss,plot*.035).rgb;
 float path=smoothstep(.18,.82,texture2D(atlas,plot/2048.).r+(.16-mottled.g)*1.65);
 float bank=texture2D(moss,plot*.064+clock*vec2(.0007,-.0013)).g;
 float plaza=1.-smoothstep(9.,14.,length(plot-vec2(702.,1590.)));
 float low=smoothstep(.209,.284,texture2D(moss,plot*.106).r+.46*mottled.g);
 float puddle=path*plaza*low;
 float wet=max(puddle,path*smoothstep(.05,.21,bank+.27*mottled.g));
 vec3 grass=texture2D(map,lawn).rgb;
 vec3 bed=mix(grass,texture2D(moss,plot*.093).rgb,.31);
 bed*=vec3(.88,1.18,.76)*(.7+min(.82,3.2*mottled.g));
 diffuseColor.rgb*=mix(bed,texture2D(stone,gravel).rgb*(1.-.27*wet),path)*(.73+.4*smoothstep(.04,.16,bank));
 `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
 if(poolEnabled>.01 && puddle>.001){
   vec4 hit=poolVP*vec4(plot.x,0.,plot.y,1.);
   vec2 st=hit.xy/max(hit.w,.001)*.5+.5;
   vec2 offset=vec2(bump.x,bump.y)*(.013+.016*roughnessFactor);
   float edge=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
   float fres=pow(1.-clamp(abs(cameraPosition.y/length(vViewPosition)),0.,1.),3.);
   vec3 sampleRGB=texture2D(poolImage,st+offset,1.+roughnessFactor*2.).rgb;
   vec3 linearLight=sRGBTransferEOTF(vec4(sampleRGB,1.)).rgb;
   float mask=puddle*smoothstep(.012,.092,edge)*(1.-smoothstep(14.,23.,length(vViewPosition)));
   outgoingLight=mix(outgoingLight,linearLight,mask*(.075+.45*fres));
 }
 #include <opaque_fragment>`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=clamp(mix(texture2D(roughnessMap,lawn).g,texture2D(stoneARM,gravel).g,path)-.4*wet,.18,.99);',
        )
        .replace(
          '#include <normal_fragment_maps>',
          'vec3 bump=mix(texture2D(normalMap,lawn).xyz,texture2D(stoneN,gravel).xyz,path)*2.-1.;normal=normalize(tbn*vec3(bump.xy*(.92-wet*.27),bump.z));',
        )
  }
  const foliage = []
  function tree(name, x, z, size, i) {
    const id = name.replace('-far', '')
    if (
      homes.some(
        ([a, b]) =>
          Math.abs(x - a) < (id === 'grey-alder' ? 12 : 6) &&
          Math.abs(z - b) < (id === 'grey-alder' ? 11 : 5),
      )
    )
      return
    if (
      Math.hypot(x - 205, z - 1014) < 7 ||
      Math.hypot(x - 702, z - 1590) < 8 ||
      Math.hypot(x - 1132, z - 805) < 7
    )
      return
    foliage.push({ id, x, z, size, angle: seed(i + 31) * 6.28, y: terrain(x, z) - 0.05 })
  }
  for (let i = 0; i < 1100; i++) {
    const x = seed(i + 672) * 1560 - 70,
      z = seed(i + 2140) * 1640 + 163
    if (homes.some(([a, b]) => Math.hypot(x - a, z - b) < 15) || (z < 580 && Math.abs(x - 702) < 67)) continue
    tree(i % 3 ? 'grey-alder-far' : 'lombardy-poplar-far', x, z, 0.8 + 0.65 * seed(i + 3), i)
  }
  for (const [j, [a, b]] of homes.entries()) {
    for (let i = 0; i < 64; i++) {
      const k = i + 125 * j,
        r = 4.5 + seed(k + 8) * 12,
        angle = seed(k + 16) * 6.28,
        x = a + r * Math.cos(angle),
        z = b + r * Math.sin(angle)
      if (
        (i < 3 && (r < 10 || homes.some(([u, v]) => Math.hypot(u - x, v - z) < 10))) ||
        Math.hypot(x - 205, z - 1014) < 6 ||
        (z > b && Math.abs(x - a) < 3) ||
        homes.some(([c, d]) => Math.abs(x - c) < 3.6 && Math.abs(z - d) < 3.1)
      )
        continue
      const id =
        i < 3
          ? 'grey-alder-far'
          : i < 7
            ? 'hazel-shrub-far'
            : i % 7
              ? 'meadow-grass-patch-far'
              : 'wildflower-patch'
      tree(id, x, z, 0.75 + seed(k) * 0.75, k)
    }
  }
  // 分块边界从实际实例重新计算，主相机、镜像、光源各自裁剪。远处保留树冠。
  const blocks = new Map()
  for (const plant of foliage) {
    const key = [plant.id, Math.floor(plant.x / 210), Math.floor(plant.z / 210)].join('/')
    if (!blocks.has(key)) blocks.set(key, [])
    blocks.get(key).push(plant)
  }
  const groups = new Set()
  for (const plants of blocks.values()) {
    const { id } = plants[0]
    const hi = batch(v, id, plants.length, true)
    const lo = id === 'wildflower-patch' ? hi : batch(v, id + '-far', plants.length, false)
    groups.add(hi)
    groups.add(lo)
    for (const t of plants) t.lod = [hi, lo]
  }
  let lastX, lastZ
  v.plant = (p) => {
    const x = Math.floor(p.x / 3),
      z = Math.floor(p.z / 3)
    if (x === lastX && z === lastZ) return
    lastX = x
    lastZ = z
    for (const b of groups) b.clear()
    for (const t of foliage) {
      const near = (t.x - p.x) ** 2 + (t.z - p.z) ** 2 < 53 ** 2
      t.lod[near ? 0 : 1].put(t.x, t.z, t.size, t.angle, t.y)
    }
    for (const b of groups) b.flush(true)
  }
}
export function sky(v, day, night) {
  const { scene, root } = v
  scene.fog = new T.FogExp2(0xaebbc3, 0.001)
  scene.userData.meadow = true
  scene.userData.puppetSky = v.shade
  scene.environment = day
  const dome = new T.Mesh(
    new T.SphereGeometry(1900, 64, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { day: { value: day }, night: { value: night }, shade: v.shade, clock: v.clock },
      vertexShader:
        'varying vec3 ray;void main(){ray=position;vec4 h=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=h.xyww;}',
      fragmentShader: `varying vec3 ray;uniform sampler2D day,night;uniform float shade,clock;
 void main(){
 vec3 d=normalize(ray);vec2 uv=vec2(fract(.5+atan(d.z,d.x)*.159155+clock*.00018),.5+asin(max(0.,d.y))*.31831);
 vec3 sun=texture2D(day,uv).rgb;
 vec3 moon=texture2D(night,uv).rgb;
 vec3 clouds=pow(sun/(sun+.72),vec3(.46));
 vec3 dusk=vec3(1.,.56,.32)*4.*shade*(1.-shade)*exp(-d.y*6.)*.31;
 vec3 sky=mix(clouds,pow(moon/(moon+.26),vec3(.5))*vec3(.48,.56,.74),shade);
 gl_FragColor=vec4(mix(mix(vec3(.68,.73,.76),vec3(.063,.093,.14),shade),sky,smoothstep(-.015,.14,d.y))+dusk,1.);
 }`,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = -100
  root.add(dome)
}
// 透明山脊折射天空。接缝和擦痕沿真实曲线铺开，不靠透明墙挡住玩家。
export function bridge(v) {
  const glass = new T.MeshPhysicalMaterial({
    color: 0x96c3bc,
    roughness: 0.17,
    metalness: 0.21,
    transparent: true,
    opacity: 0.26,
    side: T.DoubleSide,
    envMapIntensity: 1.22,
    clearcoat: 0.9,
    depthWrite: false,
  })
  const rim = new T.MeshStandardMaterial({
    color: 0x647275,
    metalness: 0.8,
    roughness: 0.32,
    emissive: 0x193533,
  })
  const points = [],
    uv = [],
    tris = []
  const wing = new T.Group()
  v.root.add(wing)
  for (let i = 0; i <= 320; i++) {
    const z = 560 - i,
      y = rise(z)
    for (const s of [-1, 1]) {
      points.push(spine(z) + s * 3.25, y, z)
      uv.push(s, i / 3)
    }
    const j = i * 2
    if (i < 320) tris.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
    if (i % 4 === 0) {
      const band = new T.Mesh(new T.BoxGeometry(6.57, 0.075, 0.057), rim)
      band.position.set(spine(z), y - 0.035, z)
      wing.add(band)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(tris)
  geo.computeVertexNormals()
  wing.add(new T.Mesh(geo, glass))
  for (const side of [-1, 1]) {
    const path = Array.from(
      { length: 321 },
      (_, j) => new T.Vector3(spine(560 - j) + side * 3.25, rise(560 - j), 560 - j),
    )
    wing.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path), 320, 0.065, 8), rim))
  }
  v.wing = wing
}
