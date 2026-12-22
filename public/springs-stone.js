import * as T from './vendor/three.module.min.js'
import {
  axis,
  origin,
  width,
  roof,
  low,
  hall,
  outside,
  floor,
  reef,
  seam,
  band,
  warmLine,
  fork,
  support,
} from './springs.js'
import { matchOutput } from './optics.js'
const { abs, sin, cos, min, max, PI } = Math
// Rings follow the wetted section. Keep the limestone's texel density in
// world space when the passage opens into the very large chamber.
function sheet(parent, material, a, b, cols, density, sample) {
  const rows = Math.ceil((b - a) * density),
    xyz = [],
    uv = [],
    indices = [],
    color = []
  for (let j = 0; j <= rows; j++) {
    const d = a + ((b - a) * j) / rows
    const center = axis(d),
      base = floor(d),
      r = width(d)
    for (let i = 0; i <= cols; i++) {
      const k = j * (cols + 1) + i
      const [x, y, u, v, ao, green = ao, blue = ao, depth = d] = sample(d, i / cols, r, base)
      xyz.push(center + x, y, origin - depth)
      uv.push(u, v)
      color.push(ao, green, blue)
      if (j && i) indices.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1)
    }
  }
  const g = new T.BufferGeometry()
  for (const [name, arr, n] of [
    ['position', xyz, 3],
    ['uv', uv, 2],
    ['color', color, 3],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(arr, n))
  g.setIndex(indices)
  g.computeVertexNormals()
  const o = new T.Mesh(g, material)
  o.receiveShadow = o.castShadow = true
  parent.add(o)
  return o
}
function stone(v, name, mode) {
  const m = v.surface(name)
  m.vertexColors = true
  m.normalScale.setScalar(mode === 2 ? 0.69 : 1.01)
  m.side = T.DoubleSide
  matchOutput(new T.Mesh(undefined, m))
  const base = m.onBeforeCompile
  m.customProgramCacheKey = () => 'springs-rock-' + mode
  m.onBeforeCompile = (program) => {
    base(program)
    program.uniforms.fissure = v.fissure
    program.uniforms.seconds = v.clock
    program.uniforms.gritTex = { value: v.maps['fault-arm'] }
    program.vertexShader =
      'varying vec3 gallery;\n' +
      program.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n gallery=position;')
    program.fragmentShader =
      'varying vec3 gallery;uniform float seconds,fissure;uniform sampler2D gritTex;\n' +
      program.fragmentShader
    program.fragmentShader = program.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
   vec3 wn=abs(normalize(cross(dFdx(gallery),dFdy(gallery))));
   vec3 w=pow(wn,vec3(5.));w/=max(.001,dot(w,vec3(1.)));
   vec3 scale=gallery*${mode === 0 ? '.236' : mode === 1 ? '.62' : '.31'};
   vec3 color=texture2D(map,scale.yz).rgb*w.x+texture2D(map,scale.xz).rgb*w.y+texture2D(map,scale.xy).rgb*w.z;
   vec2 faultUV=vec2(gallery.x+.5*gallery.z,gallery.y+.55*gallery.z);
   float wet=texture2D(gritTex,.079*faultUV).g;
   float vein=texture2D(gritTex,.034*gallery.xz).r;
   float film=smoothstep(.4,.72,wet*.75+vein*.25);
   diffuseColor.rgb*=color*(.59+.56*vein)*mix(1.,.52,film);
   ${
     mode === 2
       ? `
    float d=${origin.toFixed(1)}-gallery.z;
    float center=164.+5.*sin((d-2690.)/23.)+11.*sin((d-2690.)/55.);
    float nearCold=1.-smoothstep(.4,3.6,abs(gallery.x-center+1.15*(wet-.4)));
    float veinLine=1.-smoothstep(.0,.033,abs(wet-.77));
    diffuseColor.rgb*=vec3(.055,.06,.09);
    totalEmissiveRadiance+=nearCold*vec3(.06,.2,.33)*(.12+1.55*veinLine)*(1.+fissure*1.67);
    totalEmissiveRadiance+=vec3(.24,.051,.011)*veinLine*(1.-nearCold)*(.55+.45*sin(d*.38+seconds*2.));
   `
       : ''
   }
  `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(roughnessFactor*mix(1.23,.69,film),.27,.91);
  `,
      )
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n gl_FragColor.a=1.-film*.26;')
  }
  return m
}
function stream(v) {
  const mat = new T.MeshPhysicalMaterial({
    color: 0x589ea0,
    roughness: 0.21,
    metalness: 0.11,
    envMapIntensity: 0.97,
    normalMap: v.maps['flint-n'],
    normalScale: new T.Vector2(0.082, 0.082),
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
    side: T.DoubleSide,
  })
  matchOutput(new T.Mesh(undefined, mat))
  const base = mat.onBeforeCompile
  mat.customProgramCacheKey = () => 'rock-pool'
  mat.onBeforeCompile = (shader) => {
    base(shader)
    Object.assign(shader.uniforms, {
      seconds: v.clock,
      mirrorVP: v.w.u.mirrorVP,
      mirrorTex: v.w.u.mirrorTex,
      hasMirror: v.mirror,
    })
    shader.vertexShader =
      'attribute vec3 color;varying float rush;varying vec3 springWater;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    springWater=position;rush=color.r;
  `,
      )
    shader.fragmentShader =
      'varying float rush;varying vec3 springWater;uniform mat4 mirrorVP;uniform sampler2D mirrorTex;uniform float seconds,hasMirror;\n' +
      shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_maps>',
        `
    vec2 q=springWater.xz;
    vec2 flow=texture2D(normalMap,q*.23+vec2(.03,-.121)*seconds).rg+texture2D(normalMap,q.yx*.145+vec2(-.075,-.01)*seconds).gr-1.;
    normal=normalize(normal+vec3(flow*.087,0.));
  `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
    float station=${origin.toFixed(1)}-springWater.z;
    float u=sin((station-557.)/16.)*3.2;
    float cx=164.+21.*sin(station/56.)+6.*sin(station/15.)+1.32*cos(station/5.6);
    float edge=abs(springWater.x-cx-u+flow.x*.4);
    float foam=(1.-smoothstep(.2,1.26,edge))*smoothstep(549.,564.,station)*(1.-smoothstep(742.,758.,station));
    float jet=1.12*sin(station/8.6)+.38*cos(station/3.7);
    float current=rush*(1.-smoothstep(.11,.89,abs(springWater.x-cx-jet+.42*flow.y)));
    float bubbles=texture2D(normalMap,q*.51-vec2(0.,seconds*.81)).g;
    foam+=current*smoothstep(.29,.65,bubbles);
    if(station<25.){
      float radius=length(vec2(abs(springWater.x-164.)-1.27,station-19.25));
      float ring=sin(33.*radius-12.*seconds+2.*flow.y);
      foam+=smoothstep(.63,.91,bubbles)*.57*(1.-smoothstep(.12,.69,radius))+.075*(ring+1.)*exp(-2.7*radius);
      normal=normalize(normal+vec3(.19*ring*exp(-radius),.07*ring*exp(-radius),0.));
    }
    float f=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
    if(hasMirror>.5){
     vec4 pc=mirrorVP*vec4(springWater,1.);
     vec2 uv=pc.xy/pc.w*.5+.5+flow*.063+normal.xy*.012;
     if(min(uv.x,uv.y)>0.&&max(uv.x,uv.y)<1.){
       vec3 reflection=texture2D(mirrorTex,uv).rgb;
       outgoingLight=mix(outgoingLight,reflection*reflection,.43+.47*f);
     }
    }
    outgoingLight+=foam*vec3(.41,.58,.51)*(.48+flow.x);
    float depthBand=smoothstep(.07,.78,texture2D(normalMap,q*.071+vec2(0.,-seconds*.008)).r);
    float bath=1.-smoothstep(22.,25.,station);
    outgoingLight*=mix(vec3(.78,.91,.98),vec3(1.02,1.08,1.03),depthBand);
    diffuseColor.a=mix(.32+.41*f+.18*depthBand,.51+.43*f,bath)+.27*foam;
    #include <opaque_fragment>
  `,
      )
  }
  return mat
}
const rampLip = (u) => max(0, (u - 0.89) / 0.11)
export function galleries(v) {
  v.fissure = { value: 0 }
  v.mirror = { value: 0 }
  const marble = stone(v, 'calcite', 0),
    pebble = stone(v, 'flint', 1),
    basalt = stone(v, 'fault', 2)
  const fluid = stream(v)
  v.floors = []
  v.caves = []
  function bed(d, f, r, y) {
    const x = (f * 2 - 1) * (r + 0.37)

    const roll = 0.024 * sin(5 * d + 2 * x) + 0.023 * sin(8 * x - 1.9 * d) + 0.038 * cos(1.2 * x + d * 2)
    const white = band(d, 548, 759, 11) * max(0, 1 - abs(x - warmLine(d)) * 0.59)
    const ao = (0.87 + 0.13 * cos(x + d * 0.37) - 0.49 * Math.pow(abs(2 * f - 1), 5)) * (1 + 0.85 * white)
    return [
      x,
      support(x + axis(d), origin - d) - 0.018 - 0.28 * band(d, 1.95, 10.02, 0.1) + roll,
      x / 2,
      d / 2,
      ao,
      ao * 1.02,
      ao * 1.01,
    ]
  }
  function vault(d, f, r, y) {
    const gap = max(band(d, 2250, 2410, 38) * 0.25, outside(d) * 0.48)
    const a = PI * (f + (f < 0.5 ? -1 : 1) * gap * (1 - abs(2 * f - 1)))
    const t = sin(a),
      cx = cos(a),
      h = roof(d) - y
    const waves =
      0.26 * sin(0.79 * d + t * 8) +
      0.13 * cos(a * 19 - d * 1.76) +
      0.047 * cos(13 * t + d * 6.13) +
      0.07 * sin(a * 41 - d * 3)
    const ridge = (0.4 + waves) * (1 - 0.91 * low(d)) * (1 + hall(d) * 4)
    const x = (r + ridge) * Math.sign(cx) * abs(cx) ** 0.69
    const top = y - 0.24 + Math.pow(max(0, t), 0.69) * (h + 0.24 + ridge)
    const ao = (0.65 + waves * 0.49 + 0.16 * t) * (0.76 + 0.2 * sin(d / 7))
    return [x, top, (x + top) / 3.3, d / 3.3, ao, ao * 0.96, ao * 0.87]
  }
  for (let a = -6; a < 2670; ) {
    const b = Math.min(
      a + (a < 27 ? 10 : 40),
      a < 27 ? 27 : a < 1590 ? 1590 : a < 2250 ? 2250 : a < 2500 ? 2500 : 2670,
    )
    const group = new T.Group()
    v.root.add(group)
    v.caves.push(group)
    const large = b > 1590
    sheet(group, a < 27 || large ? marble : pebble, a, b, large ? 129 : 48, a < 27 ? 11 : 3, bed)
    // Separate the two halves so the aperture has no bridging triangles.
    for (const sign of [-1, 1])
      sheet(group, marble, a, b, large ? 68 : 32, a < 27 ? 10 : 3, (d, f, r, y) =>
        vault(d, sign < 0 ? f * 0.499999 : 0.5 + f * 0.5, r, y),
      )
    if ((a > 265 && a < 402) || (b > 310 && a < 370))
      sheet(group, marble, a, b, 32, 4, (d, f, r, y) => {
        const radius = fork(d),
          angle = PI * f
        return [-radius * cos(angle), y - 0.24 + radius * 2.8 * sin(angle), f * 3, d / 3, 0.6]
      })
    if (b > 26 && a < 1930) {
      const o = sheet(group, fluid, Math.max(25, a), Math.min(1930, b), large ? 88 : 22, 3, (d, f, r, y) => {
        const x = (2 * f - 1) * r
        const river = band(d, 1590, 1930, 12)
        return [x, y + 0.16 - river * 0.34 + 0.024 * sin(d * 3 + x * 2), x * 0.29, d * 0.29, low(d)]
      })
      o.castShadow = false
      v.floors.push(o)
    }
    a = b
  }
  // A continuous, eroded waterline joins the pool floor to the walkable shelf.
  for (const side of [-1, 1]) {
    sheet(v.root, marble, 13.36, 21.3, 42, 36, (d, f) => {
      const t = side > 0 ? f : 1 - f
      const lip = band(d, 13.38, 21.25, 0.91)
      const wave = sin(4 * d + side) + 0.41 * cos(d * 14 + side) + 0.19 * sin(37 * d + t * 10)
      const x = side * (1.82 + 0.77 * t + (0.054 * wave + 0.062 * sin(2 * d + side)) * (1 - t))
      const y =
        -2.5 +
        lip * (-0.65 + (0.78 + 0.059 * wave) * Math.min(1, t * 3.7) ** 0.47 + 0.031 * sin(32 * t + d * 6.2)) -
        0.3 * t ** 4
      const shade = (0.21 + 0.49 * t + 0.06 * wave) * (0.52 + lip * 0.48)
      return [x, y, x / 3, d / 3, shade]
    })
  }
  // Travertine lip, carved away at both springs and pulled back at the ladder.
  sheet(v.root, marble, 0, 1, 148, 92, (v, f) => {
    const x = (f - 0.5) * 6.25
    const chisel = 0.098 * cos(14 * x + v * 12) + 0.051 * sin(23 * x - 53 * v) + 0.031 * cos(61 * x + 28 * v)
    const y = -3.07 + 5.28 * v
    const run = abs(x) - 1.27
    const throat = Math.exp(-(run * run * 6.4 + (y - 0.37 - 0.16 * Math.sign(x)) ** 2 * 6.9))
    const rough = 0.16 * sin(3 * x - 13 * v) + 0.13 * cos(17 * v - 1.74 * x) + chisel
    const d =
      21.39 + 0.65 * throat - (1 - Math.exp(-3 * x * x)) * (0.69 + rough) + 0.18 * chisel + 1.6 * rampLip(v)
    const ao = (0.61 + 0.33 * rough) * (1 - 0.89 * throat)
    return [x, y, x * 0.31, y * 0.31, ao, ao * 0.94, ao * 0.83, d]
  })
  v.horizon = sheet(v.root, basalt, 350, 2640, 384, 0.18, (d, f) => {
    const x = (2 * f - 1) * 1960
    return [x, floor(2640) - 0.024, x * 0.31, d * 0.31, 0.92]
  })
  v.horizon.visible = false
  const pond = sheet(v.root, fluid, 13.84, 20.4, 48, 12, (d, f) => [(f - 0.5) * 4.18, -2.48, 2 * f, d / 2, 0])
  pond.castShadow = false
  v.floors.push(pond)
  // Extend the storm rock past the reach of the player to the far horizon.
  v.plain = sheet(v.root, basalt, 2640, 5100, 384, 0.345, (d, f) => {
    const x = (2 * f - 1) * 1960
    return [x, floor(d) - 0.024, x * 0.31, d * 0.31, 0.92]
  })
}

// The masonry kit has very little UV space on the sides of the staircase.
// Project the same 2K limestone scan as the gallery in metres per face.
// Split only this static mesh so a tread and the riser can use separate UVs.
export function mineralSteps(v, stair) {
  const stone = v.surface('calcite')
  stone.color.setRGB(0.52, 0.57, 0.56)
  stone.normalScale.setScalar(0.79)
  stone.roughness = 0.87
  stone.side = T.DoubleSide
  const a = new T.Vector3(), b = a.clone(), c = a.clone(), n = a.clone()
  stair.updateWorldMatrix(true, true)
  stair.traverse(mesh => {
    if (!mesh.isMesh) return
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
    g.deleteAttribute('tangent')
    const position = g.getAttribute('position')
    const uv = new T.BufferAttribute(new Float32Array(position.count * 2), 2)
    for (let j = 0; j < position.count; j += 3) {
      a.fromBufferAttribute(position, j).applyMatrix4(mesh.matrixWorld)
      b.fromBufferAttribute(position, j + 1).applyMatrix4(mesh.matrixWorld)
      c.fromBufferAttribute(position, j + 2).applyMatrix4(mesh.matrixWorld)
      T.Triangle.getNormal(a, b, c, n)
      const tread = abs(n.y) > max(abs(n.x), abs(n.z))
      const side = abs(n.x) > abs(n.z)
      let k = j
      for (const p of [a, b, c]) {
        const u = !tread && side ? origin - p.z : p.x - axis(6)
        const v = tread ? origin - p.z : p.y
        uv.setXY(k++, u / 1.76, v / 1.76)
      }
    }
    g.setAttribute('uv', uv)
    mesh.geometry = g
    mesh.material = stone
  })
}
