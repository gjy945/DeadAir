import * as T from './vendor/three.module.min.js'
import { matchOutput } from './optics.js'
import { seed } from './harvest.js'
import { streets, deck, west, east } from './city.js'

// Both surveys stay in metre space across intersections. Wear and wheel tracks
// affect the diffuse and specular layers together, including the paint.
export function streetscape(v) {
  const maps = v.maps,
    mat = v.surface('asphalt')
  const plane = new T.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2).translate(840, 0, 840)
  const ground = new T.Mesh(plane, mat)
  ground.receiveShadow = true
  v.root.add(ground)
  matchOutput(ground)
  const encode = mat.onBeforeCompile
  mat.customProgramCacheKey = () => 'city-roads'
  mat.onBeforeCompile = (shader) => {
    encode(shader)
    Object.assign(shader.uniforms, {
      paver: { value: maps.paving },
      paverN: { value: maps['paving-n'] },
      paverARM: { value: maps['paving-arm'] },
    })
    shader.vertexShader =
      'varying vec2 cityPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncityPos=position.xz;')
    shader.fragmentShader =
      'varying vec2 cityPos;uniform sampler2D paver,paverN,paverARM;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
 vec2 p=cityPos;
 if(abs(p.x-150.)<2.58&&p.y<130.&&p.y>100.)discard;
 vec2 d=abs(mod(p,240.)-120.);
 float axis=min(d.x,d.y),along=max(d.x,d.y);
 vec2 uvA=p*.234,uvB=p*.35;
 float curb=smoothstep(8.87,8.94,axis);
 vec3 road=texture2D(map,uvA).rgb;
 vec3 tile=texture2D(paver,uvB).rgb;
 float macro=texture2D(paver,p*.032).r;
 float dirt=texture2D(map,p*.056).g;
 float wear=clamp(.24+road.r*3.1+dirt*1.7,.19,.91);
 float rim=1.-smoothstep(.04,.10,abs(axis-.13));
 float dash=step(.5,fract(along*.125))*(1.-smoothstep(.04,.11,abs(axis-4.45)));
 float edge=1.-smoothstep(.06,.12,abs(axis-8.45));
 float crossing=step(10.,along)*step(along,14.)*step(.37,fract(axis*1.18))*step(axis,8.2);
 float groove=1.-smoothstep(.07,.59,abs(mod(axis,2.23)-1.13));
 road*=.82+macro*.73+.54*dirt-.23*groove;
 vec3 stripe=mix(vec3(.67,.65,.57),vec3(.84,.49,.047),rim);
 road=mix(road,stripe,wear*max(crossing,step(15.,along)*max(edge,max(dash,rim))));
 float guide=step(abs(axis-11.85),.18)*step(17.,along);
 tile*=mix(vec3(1.),vec3(.99,.66,.26),guide);
 vec3 base=mix(road,tile*(.72+macro*.52+dirt*.68),curb);
 float joint=1.-smoothstep(.015,.095,abs(axis-8.93));
 base*=1.-.68*joint-.62*smoothstep(14.5,18.4,axis);
 float gutter=1.-smoothstep(.12,.78,abs(axis-8.71));
 base*=1.-gutter*clamp(.17+dirt*1.27+macro*.53,.15,.65);
 float stain=smoothstep(.21,.42,macro+dirt*.73);
 base*=.87+.22*stain;
 float shade=(1.-smoothstep(5.,10.,abs(p.y-843.)))*smoothstep(1090.,1115.,p.x)*(1.-smoothstep(1350.,1370.,p.x));
 diffuseColor.rgb*=base*(1.-.37*shade);
 `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
 float roughnessFactor=clamp(mix(texture2D(roughnessMap,uvA).g-.135*groove,texture2D(paverARM,uvB).g,curb)-.08*wear,.26,.99);
 `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
 vec3 relief=mix(texture2D(normalMap,uvA).rgb,texture2D(paverN,uvB).rgb,curb)*2.-1.;
 normal=normalize(tbn*vec3(relief.xy*.86,relief.z));
 `,
        )
  }
}
// Static instances share source geometry, including each glTF node's quantization transform.
export function district(v) {
  const groups = new Map(),
    tmp = new T.Object3D()
  const add = (name, x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx, tilt = 0) => {
    const key = name
    if (!groups.has(key)) groups.set(key, { name, instances: [] })
    tmp.position.set(x, y, z)
    tmp.rotation.set(0, yaw, tilt, 'YXZ')
    tmp.scale.set(sx, sy, sz)
    tmp.updateMatrix()
    groups.get(key).instances.push(tmp.matrix.clone())
  }
  const half = Math.PI / 2
  const wires = new T.LineBasicMaterial({ color: 0x332d25 })
  const wire = (x, z) => {
    const points = []
    for (const y of [7.6, 8.04, 9.7, 9.88])
      for (let r = 0; r < 12; r++) {
        for (const t of [r / 12, (r + 1) / 12])
          points.push(x + t * 44, y - Math.sin(t * Math.PI) * (0.48 + y * 0.035), z)
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    v.root.add(new T.LineSegments(geo, wires))
  }
  for (let i = -1; i <= 6; i++)
    for (let j = -1; j <= 6; j++) {
      const x = 240 + i * 240,
        z = 240 + j * 240,
        k = i * 237 + j * 1879
      const outer = i < 0 || j < 0 || i === 6 || j === 6
      if (x === 1200 && z === 720) {
        const lawn = v.surface('grass')
        for (const x0 of [1147, 1253]) {
          for (const z0 of [661, 760]) v.box(lawn, x0, -0.01, z0, 94, 0.068, 91)
          for (let q = 0; q < 42; q++)
            add('hazel-shrub-far', x0 - 44 + seed(q + x0) * 88, 0, 732 + seed(q + 58) * 69, seed(q) * 6, 1.42)
          for (let i = 0; i < 8; i++) add('ginkgo-tree', x0 - 42 + i * 12, -0.12, 805, seed(i) * 6, 0.69)
        }
        for (let q = 0; q < 42; q++)
          add(
            'lombardy-poplar-far',
            1106 + seed(q) * 190,
            0,
            628 + seed(q + 86) * 104,
            0,
            0.49 + seed(q + 463) * 0.52,
          )
        continue
      }
      const height = 2.82 + seed(k) * 1.34
      v.box(v.concrete, x, height * 0.5 - 0.05, z, 204, height, 204)
      v.box(v.trims, x, height - 0.12, z, 205, 0.23, 205)
      for (let b = 0; b < 4; b++) {
        const a = b * half,
          dx = Math.sin(a),
          dz = Math.cos(a)
        const place = (id, u, r, h, w = 1, scale = w, depth = w, tilt = 0) =>
          add(id, x + dx * r + dz * u, h, z + dz * r - dx * u, a, w, scale, depth, tilt)
        const salt = k + b * 379
        const id = seed(salt) < 0.53 ? 'korean-apartment-tower' : 'office-tower'
        const h = height - 1.34
        place(id, -42, 69, h, 1.88, 0.78 + seed(salt + 1) * 1.18, 1.9)
        place(
          seed(salt + 12) < 0.53 ? 'apartment-block' : 'office-tower',
          43,
          76,
          h,
          1.96,
          1 + seed(salt + 3) * 0.76,
          1.59,
        )
        if (outer) continue
        for (let u = -88; u <= 88; u += 44) {
          if (b === 0 && j % 2 === 1 && u <= 44) {
            if (i !== 0 || j !== 5 || u !== -88) place('concrete-utility-pole', u, 104.5, 0)
            wire(x + u, z + 104.5)
          }
          if (seed(salt + u) > 0.41) place('housing-facade-window', u, 102.45, 0.24, 1.45, 0.84, 0.96)
          if (i === 0 && j === 5 && b === 0 && u === -88) continue
          place('louvred-wall-vent', u + 7, 102.12, 0.45, 1.5, 1, 1)
          if (seed(salt + u + 9) > 0.6) place('ac-unit-on-wall-bracket', u + 10, 102.34, 1.92)
          if (seed(salt + u + 15) > 0.58) place('ginkgo-tree', u - 12, 105.4, -0.14, 0.88)
          place('city-street-lamp', u - 6, 108.5, 0, 1, 1, 1)
          const tree = seed(salt + u + 48) > 0.5 ? 'lombardy-poplar-far' : 'grey-alder-far'
          place(tree, u + 10, 106, 0, 0.62 + 0.4 * seed(salt + u))
          if (seed(salt - u) > 0.72) place('concrete-planter', u + 14, 106.5, 0)
        }
        if (seed(salt + 17) > 0.6) place('fire-hydrant', 76, 109.8, 0)
        if (seed(salt + 34) > 0.43) place('anti-slip-manhole-cover', 33, 114, 0.005)
      }
      if (seed(k + 7) > 0.66) add('pencil-building', x, 20, z, half, 2.8, 4.8, 2.8, seed(k) * 0.35)
    }
  // Two dislocated silhouettes suspended above the traffic corridors.
  add('office-tower', 741, 118, 1232, 0.42, 1.9, 1.4, 1.8, -0.23)
  add('korean-apartment-tower', 1499, 110, 394, 0.18, 1.14, 1.4, 1.16, 0.33)
  for (const z of streets)
    for (const x of streets) {
      if ((x === 120 && z === 1080) || (x === 1560 && z === 1080)) continue
      add('traffic-signal-mast', x - 11, 0, z - 9.5, 0)
      add('traffic-signal-mast', x + 11, 0, z + 9.5, Math.PI)
    }
  // Cull individual copies, keeping off-camera objects whose shadows fall into the shot.
  for (const { name, instances } of groups.values()) {
    const asset = v.assets[name]
    asset.updateMatrixWorld(true)
    const group = groups.get(name),
      bounds = new T.Box3().setFromObject(asset, true)
    group.boxes = instances.map((m) => bounds.clone().applyMatrix4(m))
    group.parts = []
    asset.traverse((o) => {
      if (!o.isMesh) return
      const batch = new T.InstancedMesh(o.geometry, o.material, instances.length)
      const matrices = instances.map((m) => new T.Matrix4().multiplyMatrices(m, o.matrixWorld))
      for (const [i, m] of matrices.entries()) batch.setMatrixAt(i, m)
      batch.castShadow = batch.receiveShadow = true
      batch.frustumCulled = false
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      batch.onBeforeShadow = () => {
        batch.count = batch.shadowCount
      }
      batch.onAfterShadow = () => {
        batch.count = batch.viewCount
      }
      group.parts.push({ batch, matrices })
      v.root.add(batch)
    })
  }
  const eye = new T.Frustum(),
    sun = new T.Frustum(),
    vp = new T.Matrix4()
  function read(camera, target) {
    camera.updateMatrixWorld()
    target.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  }
  v.cull = (lens, light) => {
    read(lens, eye)
    light.updateMatrixWorld()
    light.target.updateMatrixWorld()
    light.shadow.updateMatrices(light)
    read(light.shadow.camera, sun)
    for (const { boxes, parts } of groups.values()) {
      let count = 0
      const append = (i) => {
        for (const { batch, matrices } of parts) batch.setMatrixAt(count, matrices[i])
        count++
      }
      for (let i = 0; i < boxes.length; i++) if (sun.intersectsBox(boxes[i])) append(i)
      const shadowCount = count
      for (let i = 0; i < boxes.length; i++)
        if (eye.intersectsBox(boxes[i]) && !sun.intersectsBox(boxes[i])) append(i)
      for (const { batch } of parts) {
        batch.shadowCount = shadowCount
        batch.count = batch.viewCount = count
        batch.visible = count > 0
        batch.instanceMatrix.needsUpdate = true
      }
    }
  }
}
export function overpass(v) {
  for (let x = 1125; x < 1350; x += 30) v.put('elevated-expressway-straight', x, -0.65, 840, 0, 1, 0.87, 0.33)
  const rail = v.assets['pedestrian-guardrail-straight']
  for (const slab of v.w.map.space.slabs) {
    const { x0, x1, y0, y1 } = slab,
      d = x1 - x0,
      h = y1 - y0,
      L = Math.hypot(d, h),
      a = Math.atan2(h, d)
    const midX = (x0 + x1) / 2,
      midY = (y0 + y1) / 2
    v.box(v.concrete, midX, midY - 0.113, 840, L, 0.22, 6).rotation.z = a
    for (const sign of [-1, 1]) {
      const railGroup = new T.Group()
      railGroup.position.set(midX, midY, 840 + sign * 3)
      railGroup.rotation.z = a
      v.root.add(railGroup)
      const count = Math.round(L / 2)
      for (let i = 0; i < count; i++) {
        const r = rail.clone()
        r.scale.x = L / (2.05 * count)
        r.position.x = ((i + 0.5) * L) / count - L * 0.5
        railGroup.add(r)
      }
    }
  }
  for (const x of [west, east]) for (const z of [837, 843]) v.put('black-steel-street-bollard', x, 0, z)
  v.put('bus-stop', 1220, deck, 837.5)
  // Recessed storm passage. The road shader cuts the same footprint as the floor sampler.
  v.box(v.concrete, 150, -4.14, 105, 5.2, 0.28, 10.2)
  v.box(v.concrete, 150, -2.12, 120, 5.2, 0.24, Math.hypot(20, 4)).rotation.x = -Math.atan(0.2)
  for (const x of [147.5, 152.5]) {
    v.box(v.concrete, x, -1.57, 115, 0.42, 5.1, 30)
    v.box(v.trims, x, 1.03, 115, 0.45, 0.077, 30)
  }
  v.box(v.concrete, 150, -0.21, 104.8, 5.3, 0.42, 10)
  // Past the aperture the dry culvert recedes into shadow, also visible in standalone mode.
  for (const x of [147.5, 152.5]) v.box(v.concrete, x, -2, 94, 0.42, 4.1, 12.2)
  v.box(v.concrete, 150, -0.21, 94, 5.3, 0.42, 12.2)
  v.box(v.concrete, 150, -4.14, 94, 5.2, 0.28, 12.2)
  v.box(v.trims, 150, -2, 88, 5.2, 4, 0.25)
  v.put('industrial_caged_sconce', 147.89, -1.73, 106, Math.PI / 2)
  const lamp = new T.PointLight(0xffb15d, 5, 7, 1.8)
  lamp.position.set(148.33, -1.42, 106)
  v.root.add(lamp)
  v.put('traffic-cone', 147, 0.005, 131)
  v.put('traffic-cone', 152.8, 0.005, 131.2)
}
