import * as T from './vendor/three.module.min.js'
import { farmSize, fieldTracks, ponds, yards, trees, seed } from './harvest.js'
import { matchOutput } from './optics.js'

// 道路和院落只做混合权重。表层的颜色、法线、粗糙度来自两套同尺度扫描。
function survey() {
  const d = 4096,
    canvas = document.createElement('canvas')
  canvas.width = canvas.height = d
  const g = canvas.getContext('2d')
  g.scale(d / farmSize, d / farmSize)
  g.fillStyle = 'black'
  g.fillRect(0, 0, farmSize, farmSize)
  g.lineJoin = g.lineCap = 'round'
  // 蓝色保留草脊和路肩，红色留下两条湿车辙。分三次描线使交叉口仍能看见转向。
  for (const [width, color] of [
    [5.3, '#0000ff'],
    [2.84, '#ff00ff'],
    [1.38, '#0000ff'],
  ]) {
    g.strokeStyle = color
    g.lineWidth = width
    for (const road of fieldTracks) {
      g.beginPath()
      for (const [x, z] of road) g.lineTo(x, z)
      g.stroke()
    }
  }
  g.fillStyle = '#ef0000'
  for (const [x, z] of yards) {
    g.beginPath()
    g.ellipse(x, z, 11, 10, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = '#00ff00'
  for (const [x, z, a, b] of ponds) {
    g.beginPath()
    g.ellipse(x, z, a + 2, b + 2, 0, 0, Math.PI * 2)
    g.fill()
  }
  const data = g.getImageData(0, 0, d, d).data
  const mask = new T.CanvasTexture(canvas)
  mask.flipY = false
  return {
    mask,
    occupied(x, z) {
      const i = (Math.floor((z * d) / farmSize) * d + Math.floor((x * d) / farmSize)) * 4
      return data[i] > 90 || data[i + 1] > 90 || data[i + 2] > 90
    },
  }
}
function patch(mat, name, uniforms, vertex, fragment) {
  const encode = mat.onBeforeCompile
  mat.customProgramCacheKey = () => name
  mat.onBeforeCompile = (shader) => {
    encode(shader)
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = vertex(shader.vertexShader)
    shader.fragmentShader = fragment(shader.fragmentShader)
  }
}
function ground(view, mask) {
  const { root, maps } = view
  const mat = new T.MeshStandardMaterial({
    map: maps.grass_path_2,
    normalMap: maps['grass_path_2-n'],
    roughnessMap: maps['grass_path_2-arm'],
    roughness: 0.98,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), mat)
  mesh.position.set(624, 0, 624)
  mesh.receiveShadow = true
  root.add(mesh)
  matchOutput(mesh)
  const uniforms = {
    clock: view.clock,
    survey: { value: mask },
    mud: { value: maps.brown_mud_02 },
    mudN: { value: maps['brown_mud_02-n'] },
    mudARM: { value: maps['brown_mud_02-arm'] },
  }
  patch(
    mat,
    'loam',
    uniforms,
    (src) =>
      'varying vec2 plot;\n' +
      src.replace('#include <begin_vertex>', '#include <begin_vertex>\nplot=position.xz+624.;'),
    (src) =>
      'varying vec2 plot; uniform float clock; uniform sampler2D survey,mud,mudN,mudARM;\n' +
      src
        .replace(
          '#include <map_fragment>',
          `
  vec2 soil=plot*.253;
  vec3 strip=texture2D(survey,plot/1248.).rgb;
  float rut=strip.b*strip.r;
  float bed=texture2D(mud,soil*.117).r;
  float pool=smoothstep(.09,.23,texture2D(mud,soil*.31).r+.28*bed);
  float shade=texture2D(mud,soil*.036+clock*vec2(.004,-.0024)).r;
  float wet=clamp(.13+strip.x*.64+strip.y+.38*sin(plot.x*.32+plot.y*.58)*bed+bed*.39+.32*rut-.14*strip.b,0.,1.);
  vec3 base=mix(texture2D(map,soil*.73).rgb,texture2D(mud,soil).rgb,wet);
  base*=mix(.52,1.16,smoothstep(.048,.32,shade))*(1.-pool*.35)*(1.-.35*rut);
  float horizon=smoothstep(49.,133.,length(plot-cameraPosition.xz))*(1.-max(strip.r,max(strip.g,strip.b)));
  diffuseColor.rgb*=mix(base*(.52+bed*1.44),vec3(.32,.20,.062)*(.86+bed),horizon);
  `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=clamp(mix(texture2D(roughnessMap,soil*.73).g,texture2D(mudARM,soil).g,wet)-.37*wet-.23*pool-.15*rut,.09,.99);',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    vec3 relief=mix(texture2D(normalMap,soil*.73).xyz,texture2D(mudN,soil).xyz,wet)*2.-1.;
    normal=normalize(tbn*vec3(relief.xy*mix(.82,.18,pool),relief.z));
  `,
        ),
  )
}
function lake(view) {
  const { w, maps } = view
  const mat = new T.ShaderMaterial({
    uniforms: {
      mirrorVP: w.u.mirrorVP,
      mirrorTex: w.u.mirrorTex,
      wet: w.u.wet,
      clock: view.clock,
      ripple: { value: maps['brown_mud_02-n'] },
    },
    vertexShader: `uniform mat4 mirrorVP; varying vec4 uvMirror; varying vec3 v;
 void main(){vec4 pt=modelMatrix*vec4(position,1.); v=pt.xyz;uvMirror=mirrorVP*pt; gl_Position=projectionMatrix*viewMatrix*pt;}`,
    fragmentShader: `uniform sampler2D mirrorTex,ripple;uniform float wet,clock;varying vec4 uvMirror;varying vec3 v;
 void main(){
 vec3 dir=normalize(cameraPosition-v);
 vec2 wave=texture2D(ripple,v.xz*.081+clock*vec2(.013,.006)).xy+texture2D(ripple,v.zx*.38-clock*.007).yx-1.;
 vec2 uv=uvMirror.xy/uvMirror.w*.5+.5+wave*.016;
 float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
 float f=pow(1.-abs(dir.y),4.);
 vec3 sky=mix(vec3(.53,.56,.55),texture2D(mirrorTex,uv).rgb,smoothstep(0.,.08,edge)*min(wet*2.,1.));
 gl_FragColor=vec4(mix(vec3(.17,.21,.17),sky,.28+.57*f)+wave.x*.035,1.);
 }`,
  })
  for (const [x, z, a, b] of ponds) {
    const m = new T.Mesh(new T.CircleGeometry(1, 160).rotateX(-Math.PI / 2), mat)
    m.position.set(x, 0.022, z)
    m.scale.set(a, 1, b)
    view.root.add(m)
    view.floors.push(m)
  }
  view.w.u.surfaceY.value = 0.022
}
// 原始 GLB 保留了量化节点变换。实例矩阵必须乘回该变换，包括树冠和树干的偏移。
export function batch(view, name, capacity, shadow, crop = false) {
  const members = []
  const asset = view.assets[name]
  asset.updateMatrixWorld(true)
  asset.traverse((node) => {
    if (!node.isMesh) return
    const mat = node.material.clone()
    const m = new T.InstancedMesh(node.geometry, mat, capacity)
    m.count = 0
    m.frustumCulled = false
    m.receiveShadow = shadow
    m.castShadow = shadow
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    members.push([m, node.matrixWorld])
    view.root.add(m)
    matchOutput(m)
    if (crop) {
      patch(
        mat,
        'wheat',
        { wind: view.wind, clock: view.clock },
        (src) =>
          'varying float awn;uniform vec3 wind;uniform float clock;\n' +
          src.replace(
            '#include <project_vertex>',
            `
   vec3 stalk=(instanceMatrix*vec4(transformed,1.)).xyz;
   float h=clamp(stalk.y,0.,1.);
   float gust=.69+.23*sin(dot(stalk.xz,wind.xy)*1.22-clock*2.9)+.08*sin(stalk.z*3.6+clock*4.);
   awn=(.34+.53*h)*(.78+.13*sin(stalk.x*.28+stalk.z*.14)+.11*gust+.09*cos(stalk.z*.84));
   transformed+=transpose(mat3(instanceMatrix))*vec3(wind.x,-.18,wind.y)*h*h*wind.z*gust*.106;
   #include <project_vertex>`,
          ),
        (src) =>
          'varying float awn;\n' +
          src.replace(
            '#include <map_fragment>',
            '#include <map_fragment>\ndiffuseColor.rgb*=vec3(.82,.78,.71)*awn;',
          ),
      )
    }
  })
  const base = new T.Matrix4(),
    matrix = new T.Matrix4()
  return {
    clear() {
      for (const [m] of members) m.count = 0
    },
    put(x, z, size, angle, y = 0) {
      base.makeRotationY(angle)
      base.multiplyScalar(size)
      base.elements[15] = 1
      base.setPosition(x, y, z)
      for (const [m, local] of members) m.setMatrixAt(m.count++, matrix.multiplyMatrices(base, local))
    },
    flush(cull = false) {
      for (const [m] of members) {
        m.visible = m.count > 0
        if (cull && m.visible) {
          m.computeBoundingSphere()
          m.frustumCulled = true
        }
        m.instanceMatrix.needsUpdate = true
      }
    },
  }
}
export function plant(view) {
  const { occupied, mask } = survey()
  view.textures.add(mask)
  ground(view, mask)
  lake(view)
  const crops = ['wheat-patch', 'lod1', 'lod2'].map((id, i) => batch(view, id, [144, 820, 6000][i], !i, true))
  const plants = trees.slice()
  for (const [x, z, a, b] of ponds)
    for (let i = 0; i < 240; i++) {
      const angle = (i * Math.PI) / 120
      if (seed(x + i) > 0.69) continue
      plants.push([
        'common-reed',
        x + (a - 0.55) * Math.sin(angle),
        z + (b - 0.55) * Math.cos(angle),
        0.5 + 0.48 * seed(z + i),
        i,
      ])
    }
  for (const [x, z] of yards)
    for (let i = 0; i < 23; i++) {
      const a = 6.28 * seed(x + i)
      const u = x + Math.sin(a) * (8 + seed(i) * 3),
        v = z + Math.cos(a) * 9
      if (Math.abs(u - 1094) < 9.2 && Math.abs(v - 321) < 5.5) continue
      if (occupied(u + 1.5, v) && occupied(u - 1.5, v) && occupied(u, v - 1.5) && occupied(u, v + 1.5))
        continue
      plants.push(['meadow-grass-patch', u, v, 0.49 + 0.62 * seed(z + i), i])
    }
  const groups = new Map()
  for (const [k] of plants)
    if (!groups.has(k))
      groups.set(k, [batch(view, k, plants.length, true), batch(view, k + '-far', plants.length, false)])
  let lastX, lastZ
  return (p) => {
    const pitch = 3.5,
      cx = Math.round(p.x / pitch),
      cz = Math.round(p.z / pitch)
    if (cx === lastX && cz === lastZ) return
    lastX = cx
    lastZ = cz
    for (const group of groups.values()) for (const b of group) b.clear()
    for (const [k, x, z, size, yaw] of plants) {
      const near = (x - p.x) ** 2 + (z - p.z) ** 2 < 48 ** 2
      groups.get(k)[near ? 0 : 1].put(x, z, size, yaw)
    }
    for (const group of groups.values()) for (const b of group) b.flush()
    for (const b of crops) b.clear()
    for (let i = -42; i <= 42; i++)
      for (let j = -42; j <= 42; j++) {
        const r = i * i + j * j
        if (r > 42 ** 2) continue
        const a = cx + i,
          b = cz + j,
          k = a + b * 752,
          x = a * pitch + 0.52 * seed(k + 3),
          z = b * pitch + 0.54 * seed(k + 5)
        if (occupied(x, z)) continue
        crops[r < 6 ** 2 ? 0 : r < 16 ** 2 ? 1 : 2].put(
          x,
          z,
          0.98 + 0.13 * seed(k),
          (Math.PI / 2) * Math.floor(4 * seed(k + 1)) + 0.1 * seed(k - 1),
        )
      }
    for (const b of crops) b.flush()
  }
}
