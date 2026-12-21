import * as T from './vendor/three.module.min.js'
import { matchOutput } from './optics.js'
import { halls, walks, height, sides, standX } from './airport.js'

const half = Math.PI / 2
// Static architecture is grouped by material and 128 m sections, not whole halls.
// This preserves the horizon without sending every chair to every shadow pass.
export function fittings(v) {
  const cache = new Map(),
    matrix = new T.Object3D(),
    cube = new T.BoxGeometry(1, 1, 1)
  function place(key, x, y, z, w = 1, h = 1, d = 1, yaw = 0, tilt = 0) {
    const cell =
      typeof key === 'string' && /airliner|tractor|business-jet|hangar|mast|jet-bridge/.test(key) ? 440 : 128
    const k =
      (typeof key === 'string' ? key : key.uuid) + '/' + Math.floor(x / cell) + '/' + Math.floor(z / cell)
    let group = cache.get(k)
    if (!group) {
      group = { key, poses: [] }
      cache.set(k, group)
    }
    matrix.position.set(x, y, z)
    matrix.rotation.set(0, yaw, tilt, 'YXZ')
    matrix.scale.set(w, h, d)
    matrix.updateMatrix()
    group.poses.push(matrix.matrix.clone())
  }
  function flush() {
    for (const { key, poses } of cache.values()) {
      const batch = (g, m, parts) => {
        const transforms = parts
          ? poses.flatMap((pose) => parts.map((local) => new T.Matrix4().multiplyMatrices(pose, local)))
          : poses
        const draw = new T.InstancedMesh(g, m, transforms.length)
        transforms.forEach((pose, i) => draw.setMatrixAt(i, pose))
        draw.receiveShadow = true
        draw.castShadow = !m.transparent && !m.isMeshBasicMaterial
        draw.computeBoundingSphere()
        v.root.add(draw)
      }
      if (typeof key === 'string') {
        const gl = v.assets[key]
        gl.updateMatrixWorld(true)
        const nodes = new Map()
        gl.traverse((n) => {
          if (!n.isMesh) return
          const id = n.geometry.uuid + n.material.uuid
          if (!nodes.has(id)) nodes.set(id, { g: n.geometry, m: n.material, parts: [] })
          nodes.get(id).parts.push(n.matrixWorld)
        })
        for (const { g, m, parts } of nodes.values()) batch(g, m, parts)
      } else if (key.map) {
        // Scale UVs in metres for structural steel and acoustic panels, independent of bay width.
        const groups = new Map()
        for (const pose of poses) {
          const size = new T.Vector3().setFromMatrixScale(pose),
            id = size
              .toArray()
              .map((x) => x.toFixed(2))
              .join('/')
          if (!groups.has(id)) groups.set(id, { size, items: [] })
          groups.get(id).items.push(pose)
        }
        for (const { size, items } of groups.values()) {
          const geo = cube.clone(),
            uv = geo.attributes.uv
          for (let j = 0; j < 24; j++)
            uv.setXY(
              j,
              (uv.getX(j) * (j < 8 ? size.z : size.x)) / 3.4,
              (uv.getY(j) * (j >= 8 && j < 16 ? size.z : size.y)) / 3.4,
            )
          const draw = new T.InstancedMesh(geo, key, items.length)
          items.forEach((pose, i) => draw.setMatrixAt(i, pose))
          draw.castShadow = draw.receiveShadow = true
          draw.computeBoundingSphere()
          v.root.add(draw)
        }
      } else batch(cube, key)
    }
    cache.clear()
  }
  return { place, flush }
}
function floor(v, a, b, c, d, y) {
  const geo = new T.PlaneGeometry(b - a, d - c).rotateX(-half).translate((a + b) / 2, y, (c + d) / 2)
  const mat = v.surface('stone')
  mat.roughness = 0.61
  mat.envMapIntensity = 0.62
  const mesh = new T.Mesh(geo, mat)
  mesh.receiveShadow = true
  v.floors.push(mesh)
  v.root.add(mesh)
  matchOutput(mesh)
  const encode = mat.onBeforeCompile
  mat.customProgramCacheKey = () => 'airport-granite'
  mat.onBeforeCompile = (shader) => {
    encode(shader)
    Object.assign(shader.uniforms, {
      floorVP: v.w.u.mirrorVP,
      reflected: v.w.u.mirrorTex,
      amount: v.w.u.wet,
      traffic: { value: v.maps.runway },
      stamp: v.stamp,
    })
    shader.vertexShader =
      'varying vec3 slab;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n slab=position;')
    shader.fragmentShader =
      'varying vec3 slab; uniform sampler2D reflected,traffic,stamp; uniform mat4 floorVP;uniform float amount;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
 vec2 p=slab.xz;
 vec2 uvStone=p*.295;
 vec3 polish=texture2D(map,uvStone).rgb;
 float grain=texture2D(traffic,p*.047).r;
 float scuff=texture2D(traffic,p*.73).g;
 float track=smoothstep(.1,.56,grain+scuff*.34);
 vec3 neutral=mix(polish,vec3(dot(polish,vec3(.22,.7,.08))),.67);
 diffuseColor.rgb*=neutral*vec3(1.9,2.05,2.12)*(.84+grain*.47+scuff*.27);
 `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
 float roughnessFactor=clamp(.17+.25*texture2D(roughnessMap,uvStone).g+.17*track-.13*scuff,.18,.57);
 `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
 vec3 relief=texture2D(normalMap,uvStone).xyz*2.-1.;
 normal=normalize(tbn*vec3(relief.xy*.34,relief.z));
 `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
 if(amount>.001){
 vec4 proj=floorVP*vec4(slab,1.);
 vec2 st=proj.xy/max(proj.w,.001)*.5+.5;
 vec2 edge=min(st,1.-st);
 vec2 delta=vec2(.0012,.0021)*roughnessFactor;
 st+=relief.xy*.015+vec2(0.,(scuff-.27)*.007);
 vec3 glow=texture2D(reflected,st,roughnessFactor*3.).rgb*.36;
 for(int i=1;i<=2;i++){
 vec2 r=delta*float(i);
 glow+=.16*(texture2D(reflected,st+r).rgb+texture2D(reflected,st-r).rgb);
 }
 float fres=pow(1.-clamp(abs(cameraPosition.y-slab.y)/max(.01,length(vViewPosition)),0.,1.),3.);
 float mask=smoothstep(.003,.086,min(edge.x,edge.y))*(1.-smoothstep(40.,100.,length(vViewPosition)));
 outgoingLight=mix(outgoingLight,sRGBTransferEOTF(vec4(glow,1.)).rgb,mask*(.24+.42*fres)*(.98-roughnessFactor*.58));
 }
 outgoingLight=outgoingLight/(1.+.54*outgoingLight);
 // The mirrored stencil persists on the stone even on hardware without a reflection target.
 vec2 paper=vec2((abs(p.x-1100.)-920.)/3.8+.5,(p.y-219.)/2.6+.5);
 if(all(greaterThan(paper,vec2(0.)))&&all(lessThan(paper,vec2(1.))))outgoingLight+=texture2D(stamp,paper).rgb*mix(.33,.62,track);
 #include <opaque_fragment>`,
        )
  }
}
export function buildHall(v) {
  const { place, flush } = fittings(v)
  const { trim, steel, glass, glow, roof, brass } = v
  const wall = (fixed, lo, hi, y, top, vertical = false) => {
    const length = hi - lo,
      count = Math.ceil(length / 4.8),
      width = length / count
    const part = (m, u, h, w, high, d) =>
      vertical ? place(m, fixed, y + h, u, d, high, w) : place(m, u, y + h, fixed, w, high, d)
    for (let i = 0; i < count; i++) {
      const u = lo + (i + 0.5) * width
      part(glass, u, top * 0.5, width - 0.1, top - 0.12, 0.045)
      part(trim, u - width / 2, top * 0.5, 0.135, top, 0.24)
      if (i % 4 === 0) part(steel, u - width / 2, top * 0.5, 0.32, top, 0.54)
    }
    for (const h of [0.2, 1.17, top * 0.48, top * 0.78, top - 0.16])
      part(trim, lo + length / 2, h, length, h === 0.2 ? 0.4 : 0.105, 0.17)
  }
  for (const [id, [a, b, c, d, y]] of halls.entries()) {
    const narrow = id === 6,
      top = narrow ? 3.5 : id === 0 ? 13.2 : id === 5 ? 14 : 10.5
    floor(v, a, b, c, d, y)
    const vertical = d - c > b - a,
      lo = vertical ? c : a,
      hi = vertical ? d : b,
      mid = vertical ? (a + b) / 2 : (c + d) / 2,
      span = vertical ? b - a : d - c
    const bays = Math.ceil((hi - lo) / (narrow ? 4 : 12)),
      step = (hi - lo) / bays
    const frame = (mat, u, h, cross, w, thick, length, tilt = 0) =>
      vertical
        ? place(mat, mid + cross, y + h, u, w, thick, length, 0, tilt)
        : place(mat, u, y + h, mid + cross, w, thick, length, -half, tilt)
    for (let i = 0; i < bays; i++) {
      const u = lo + step * (i + 0.5)
      frame(roof, u, top + 0.2, 0, span + 0.12, 0.38, step * 0.66)
      frame(glass, u + step * 0.5, top + 0.16, 0, span, 0.06, step * 0.34)
      for (const s of [-1, 1]) {
        frame(trim, u, top - 0.1, s * span * 0.32, 0.17, 0.38, step + 0.14)
        frame(glow, u, top - 0.34, s * span * 0.32, 0.14, 0.058, step * 0.8)
        frame(steel, u + s * step * 0.33, top - 0.08, 0, span, 0.23, 0.18)
      }
      if (narrow) continue
      frame(trim, u, top - 1.4, 0, span, 0.19, 0.28)
      const truss = span / 12
      for (let j = 0; j < 12; j++)
        frame(
          steel,
          u,
          top - 0.71,
          (j - 5.5) * truss,
          Math.hypot(truss, 1.29),
          0.112,
          0.105,
          Math.atan2((j % 2 ? 1 : -1) * 1.29, truss),
        )
      if (i % 2 === 0) {
        for (const s of [-1, 1]) {
          const off = s * (span / 2 - 3.2)
          frame(steel, u, (top - 1.4) / 2, off, 0.52, top - 1.4, 0.52)
          frame(trim, u, 0.52, off, 0.69, 1.04, 0.69)
          frame(brass, u, 1.05, off, 0.713, 0.045, 0.713)
          frame(steel, u, top - 2.66, off - s * 1.53, 4, 0.24, 0.32, s * Math.atan(0.8))
        }
      }
    }
    if (id === 0) {
      wall(c, a, 1097.65, y, top)
      wall(c, 1102.35, b, y, top)
      wall(d, a, b, y, top)
      wall(a, c, d, y, top, true)
      wall(b, c, d, y, top, true)
    } else if (id === 1 || id === 3 || id === 4 || id === 6) {
      wall(a, c, d, y, top, true)
      wall(b, c, d, y, top, true)
      if (id === 1) {
        wall(d, a, 1097.65, y, top)
        wall(d, 1102.35, b, y, top)
      }
    } else {
      wall(a, c, d, y, top, true)
      wall(b, c, d, y, top, true)
      const split = (z) => {
        wall(z, a, 160, y, top)
        wall(z, 200, 2000, y, top)
        wall(z, 2040, b, y, top)
      }
      if (id === 2) {
        split(c)
        wall(d, a, 1085, y, top)
        wall(d, 1115, b, y, top)
      } else {
        split(d)
        wall(c, a, 1097, y, top)
        wall(c, 1103, b, y, top)
      }
    }
  }
  // A high roof above both landing combs. Upper and lower openings are kept unobstructed.
  place(roof, 1100, 13.45, 1464, 5, 0.36, 12.4)
  for (const x of [1097.6, 1102.4]) wall(x, 1458, 1470, 0, 13.5, true)
  v.put('escalator', 1100, -0.28, 1463, 0, 0.98, 1.1, 1)
  for (const [a, b, mid, dir, vertical] of walks) {
    const y = a === 280 || a === 640 ? 0 : height
    const rail = (m, off, h, width, thick) =>
      vertical
        ? place(m, mid + off, y + h, (a + b) / 2, width, thick, b - a)
        : place(m, (a + b) / 2, y + h, mid + off, b - a, thick, width)
    for (const sign of [-1, 1]) {
      rail(steel, sign * 1.41, 0.055, 0.17, 0.12)
      rail(glass, sign * 1.41, 0.45, 0.055, 0.84)
      rail(trim, sign * 1.41, 0.91, 0.12, 0.094)
      rail(glow, sign * 1.41, 0.84, 0.126, 0.024)
    }
    const belt = v.box(
      v.rubber,
      vertical ? mid : (a + b) / 2,
      y + 0.017,
      vertical ? (a + b) / 2 : mid,
      2.72,
      0.026,
      b - a,
    )
    belt.rotation.y = vertical ? 0 : half
    belt.material = v.belt(dir)
  }
  const contact = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      'varying vec2 st; void main(){st=position.xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 st; void main(){vec2 q=max(abs(st)-vec2(.24,.18),vec2(0.)); gl_FragColor=vec4(.06,.051,.044,.52*(1.-smoothstep(.0,.27,length(q))));}',
  })
  for (const item of v.w.map.furniture) {
    place(item.name, item.x, item.y, item.z, 1, 1, 1, item.rot)
    place(contact, item.x, item.y + 0.009, item.z, item.a * 3.24, 0.002, item.b * 3.9)
  }
  // Inlaid brass edging and dark traction strips follow the actual passenger circulation.
  for (const [a, b, c, d, y] of halls) {
    const vertical = d - c > b - a
    for (const s of [-1, 1])
      for (const off of [0, 0.16]) {
        const cross = s * (Math.min(b - a, d - c) * 0.5 - 5 - off)
        if (Math.min(b - a, d - c) < 16) continue
        place(
          off ? brass : trim,
          (a + b) / 2 + (vertical ? cross : 0),
          y + 0.004,
          (c + d) / 2 + (vertical ? 0 : cross),
          vertical ? 0.051 : b - a,
          0.007,
          vertical ? d - c : 0.051,
        )
      }
    if (y) {
      for (const sign of [-1, 1]) {
        // Apron-side fascia with the underside facing down. It is hidden from the reflection camera.
        const edge = vertical ? (a + b + sign * (b - a)) / 2 : (c + d + sign * (d - c)) / 2
        place(
          trim,
          vertical ? edge : (a + b) / 2,
          y - 0.27,
          vertical ? (c + d) / 2 : edge,
          vertical ? 0.19 : b - a,
          0.54,
          vertical ? d - c : 0.19,
        )
      }
      const bottom = new T.Mesh(new T.PlaneGeometry(b - a, d - c).rotateX(half), steel)
      bottom.position.set((a + b) / 2, y - 0.53, (c + d) / 2)
      bottom.receiveShadow = true
      v.floors.push(bottom)
      v.root.add(bottom)
      for (let x = a + 4; x < b; x += 18)
        for (let z = c + 4; z < d; z += 18) place(steel, x, y * 0.5 - 0.1, z, 0.72, y - 0.24, 0.72)
    }
  }
  // Apron and terminal silhouettes remain loaded across the full map.
  const plane = new T.Mesh(new T.PlaneGeometry(3600, 3000).rotateX(-half), v.surface('runway'))
  plane.position.set(1100, -0.14, 800)
  plane.receiveShadow = true
  const uv = plane.geometry.attributes.uv
  for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 480, uv.getY(i) * 400)
  v.root.add(plane)
  for (const z of [61, 115, 270, 826, 978, 1395]) {
    place(brass, 1100, -0.118, z, 2510, 0.01, 0.18)
    for (let x = 24; x < 2200; x += 103) {
      place('floodlight-mast', x, -0.14, z - 8)
      if (z === 61) {
        place('aircraft-hangar', x, 0, -21, 1, 1, 1, 0.06)
        continue
      }
      if (z === 115 || Math.abs(x - 1100) < 110 || x < 235 || x > 1966) continue
      place(
        x % 3 ? 'business-jet' : 'narrowbody-airliner',
        x,
        -0.12,
        z,
        1,
        1,
        1,
        z === 270 || z === 978 ? Math.PI : 0.15,
      )
    }
  }
  for (const wing of [0, 1])
    for (let i = 0; i < 3; i++) {
      const x = standX(wing, i)
      place('narrowbody-airliner', x, -0.14, 144, 0.91, 0.91, 0.91, (i - 1) * 0.11)
      place('baggage-tractor', x + 9, -0.14, 162, 1, 1, 1, 0.57)
    }
  for (let x = 362; x < 1940; x += 158) {
    if (Math.abs(x - 1100) < 90) continue
    place('narrowbody-airliner', x, -0.14, 144, 1, 1, 1, 0.16)
    place('jet-bridge', x - 6, 1.92, 181)
    place('baggage-tractor', x + 11, -0.14, 158, 1, 1, 1, half)
  }
  place('narrowbody-airliner', 1102, -0.14, 142, 1, 1, 1, half)
  for (const x of [168, 384, 570, 774, 985]) {
    place('business-jet', x, 0, 1432, 1, 1, 1, -0.63)
    place('baggage-tractor', x + 16, 0, 1443, 1, 1, 1, 1.2)
  }
  flush()
}
