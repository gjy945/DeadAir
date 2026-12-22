import * as T from './vendor/three.module.min.js'
import { matchOutput } from './optics.js'
import { spans, normal, cable, stations } from './garden.js'

const { sin, cos, PI, hypot, abs } = Math
// The top is sampled from the same transverse sections as the host. The
// rounded undersides keep their own bark UVs as the root widens into a shelf.
function floorCover(v) {
  const m = v.surface('mud')
  m.vertexColors = true
  m.aoMap = null
  matchOutput(new T.Mesh(undefined, m))
  const encode = m.onBeforeCompile
  m.customProgramCacheKey = () => 'garden-floor'
  m.onBeforeCompile = (s) => {
    encode(s)
    for (const id of ['moss', 'leaf']) {
      s.uniforms[id] = { value: v.maps[id] }
      s.uniforms[id + 'Arm'] = { value: v.maps[id + '-arm'] }
      s.uniforms[id + 'N'] = { value: v.maps[id + '-n'] }
    }
    s.fragmentShader =
      'uniform sampler2D moss,mossArm,mossN,leaf,leafN,leafArm;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
 vec2 duv=vMapUv;
 duv+=.046*vec2(sin(duv.y*1.53)+cos(duv.x*2.1),sin(duv.x*1.7+duv.y));
 vec2 muv=duv.yx*vec2(-.91,.91);
 vec2 luv=duv*1.17;
 float patches=.45*texture2D(mossArm,duv*.23).g+.29*sin(duv.x*1.7+sin(duv.y*3.4))+.14*cos(duv.y*3.1);
 float cover=smoothstep(.29,.68,patches*.63+vColor.g*.56+.11*sin(duv.y*2.7));
 float mulch=(1.-cover)*smoothstep(.42,.78,texture2D(leafArm,luv*.41).g*.72+.26*vColor.b+.16*sin(duv.y*1.86));
 vec3 weights=vec3(1.-cover-mulch,cover,mulch);
 vec3 arm=mat3(texture2D(roughnessMap,duv).rgb,texture2D(mossArm,muv).rgb,texture2D(leafArm,luv).rgb)*weights;
 vec3 albedo=mat3(texture2D(map,duv).rgb,texture2D(moss,muv).rgb,texture2D(leaf,luv).rgb)*weights;
 float wet=smoothstep(.5,.81,texture2D(roughnessMap,duv*.31).g*.54+.21*sin(duv.y*3.4)+.32*(1.-cover));
 diffuseColor.rgb*=albedo*mix(.42,1.18,arm.r)*vColor.r*(1.-wet*.44);
 `,
        )
        .replace('#include <color_fragment>', '')
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=mix(clamp(arm.g*.81+cover*.17,.28,.92),.15,wet);',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
 vec3 a=texture2D(normalMap,duv).xyz*2.-1.;
 vec3 b=texture2D(mossN,muv).xyz*2.-1.;
 vec3 c=texture2D(leafN,luv).xyz*2.-1.;
 vec3 n=mat3(a,vec3(b.y,-b.x,b.z),c)*weights;
 normal=normalize(tbn*vec3(n.xy*1.22*(1.-wet*.86),n.z));`,
        )
        .replace('#include <fog_fragment>', '#include <fog_fragment>\n gl_FragColor.a=1.-.52*wet;')
  }
  return m
}
function mesh(v, rows, n, material, bark) {
  const g = new T.BufferGeometry(),
    points = [],
    uv = [],
    tints = [],
    indices = []
  for (const [j, { p, nx, nz, cap = 1 }] of rows.entries()) {
    const { x, z, r, m, baseY: y } = p
    for (let k = 0; k <= n; k++) {
      const f = k / n,
        t = f * PI
      const spread = bark ? cos(t) : 2 * f - 1
      const ridges = sin(m * 0.48 + spread * 18) * 0.42 + sin(m * 0.19 + spread * 5) * 0.58
      const side = r * spread * cap + (bark ? 0.17 * ridges * sin(t) : 0)
      const height = bark
        ? -(0.52 + 0.07 * ridges) * r * cap * sin(t)
        : 0.046 * ridges * (1 - spread * spread) * cap
      const px = x + side * nx,
        pz = z + side * nz
      points.push(px, y + height, pz)
      if (bark) uv.push(f * 4, m / 4)
      else {
        uv.push(px / 3.8, pz / 3.8)
        tints.push(
          0.93 - 0.29 * abs(spread) + 0.15 * ridges,
          Math.min(1, abs(spread) * 1.35),
          0.5 + 0.5 * ridges,
        )
      }
      if (!j || !k) continue
      const d = j * (n + 1) + k
      indices.push(d - n - 2, d - n - 1, d - 1, d - n - 1, d, d - 1)
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  if (!bark) g.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const o = new T.Mesh(g, material)
  o.castShadow = o.receiveShadow = true
  v.root.add(o)
}
export function roots(v) {
  const bark = v.surface('bark'),
    top = floorCover(v)
  bark.side = top.side = T.DoubleSide
  for (const line of spans) {
    const rows = line.map((p, j) => ({ p, ...normal(line, j) }))
    for (const end of [-1, 1]) {
      const { p, nx, nz } = rows.at(end === 1 ? -1 : 0)
      for (let j = 1; j <= 16; j++) {
        const f = (j * PI) / 32,
          d = end * p.r * sin(f)
        rows[end === 1 ? 'push' : 'unshift']({
          nx,
          nz,
          cap: cos(f),
          p: { ...p, x: p.x + d * nz, z: p.z - d * nx, m: p.m + d },
        })
      }
    }
    for (let j = 0; j < rows.length - 1; j += 52) {
      const range = rows.slice(j, j + 53)
      mesh(v, range, 42, top, false)
      mesh(v, range, 32, bark, true)
    }
  }
  // Real suspended cable follows the same sag curve as the carriers.
  const points = []
  for (let i = 0; i <= 100; i++) {
    const f = i / 100,
      a = stations[cable],
      b = stations[cable + 1]
    points.push(
      new T.Vector3(
        a.x + (b.x - a.x) * f,
        a.baseY + (b.baseY - a.baseY) * f + 5.3 - 24 * sin(PI * f),
        a.z + (b.z - a.z) * f,
      ),
    )
  }
  const wood = bark.clone()
  wood.map = bark.map.clone()
  wood.map.repeat.set(5, 32)
  wood.normalMap = bark.normalMap.clone()
  wood.normalMap.repeat.set(5, 32)
  v.textures.add(wood.map)
  v.textures.add(wood.normalMap)
  for (const line of spans)
    for (const p of line) {
      if (!stations.some((a) => a.m === p.m) || p.i === 0 || p.i === 32 || p.i === 7 || p.i === 25) continue
      const down = p.baseY + 91
      const width = p.r * 0.37
      // Main roots wrap under the landing and plunge into the supporting tree.
      for (let i = 0; i < 5; i++) {
        const a = i * PI * 0.4 + p.i
        const curve = []
        for (let j = 0; j <= 15; j++) {
          const f = j / 15,
            r = (0.24 + 0.51 * Math.exp(-f * 19) + 0.084 * sin(13 * f + a)) * p.r
          const angle = a + f * 2.8 + 0.08 * sin(f * 23 + a)
          curve.push(
            new T.Vector3(
              p.x + cos(angle) * r,
              p.baseY - 1.3 - width * 0.47 - down * f,
              p.z + sin(angle) * r,
            ),
          )
        }
        const buttress = new T.Mesh(
          new T.TubeGeometry(new T.CatmullRomCurve3(curve), 52, width * 0.47, 18),
          wood,
        )
        buttress.castShadow = buttress.receiveShadow = true
        v.root.add(buttress)
      }
    }
  const rail = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 150, 0.068, 10), bark)
  rail.castShadow = true
  v.root.add(rail)
}
