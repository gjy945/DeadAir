import * as T from './vendor/three.module.min.js'
import { matchOutput } from './optics.js'
import { ground, nodeHeight, stepSize, oasis, sites, shelters } from './desert.js'

// Pick the brightest region of each linear HDR rather than drawing a second sun.
export function lightRay(hdr) {
  const { width, height, data } = hdr.image
  let best = 0,
    idx = 0
  const split = Math.floor(height * 0.5) * width
  for (let i = hdr.flipY ? 0 : split; i < (hdr.flipY ? split : width * height); i++) {
    const power = T.DataUtils.fromHalfFloat(data[i * 4 + 1])
    if (power > best) {
      best = power
      idx = i
    }
  }
  const theta = ((idx % width) / width - 0.5) * 2 * Math.PI
  const h = Math.max(0.095, Math.abs(Math.floor(idx / width) / height - 0.5) * Math.PI)
  return new T.Vector3(Math.cos(theta) * Math.cos(h), Math.sin(h), Math.sin(theta) * Math.cos(h))
}
export function weatherSky(v, skies) {
  v.sun = skies.map(lightRay)
  v.scene.environment = skies[1]
  v.scene.fog = new T.FogExp2(0xb8a78c, 0.0008)
  v.scene.userData.desertAir = v.air
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        morning: { value: skies[0] },
        noon: { value: skies[1] },
        moon: { value: skies[2] },
        air: v.air,
        haze: { value: v.haze },
      },
      vertexShader:
        'varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
      fragmentShader: `
 varying vec3 ray;uniform sampler2D morning,noon,moon;uniform vec3 air,haze;
 void main(){
 vec3 n=normalize(ray);vec2 p=vec2(fract(.5+atan(n.z,n.x)*.15915494),.5+asin(max(n.y,0.))*.3183099);
 vec3 a=texture2D(morning,p).rgb*1.22,b=texture2D(noon,p).rgb*.79,c=texture2D(moon,p).rgb*1.5;
 vec3 radiance=mix(mix(a,b,air.x),c,air.y);
 vec3 col=pow(max(vec3(0.),radiance/(radiance+vec3(.82))),vec3(.48));
 col=mix(col,col*vec3(.44,.57,.78),air.y);
 gl_FragColor=vec4(mix(pow(haze,vec3(.45455)),col,smoothstep(-.035,.17,n.y)*(1.-air.z*.98)),1.);
 }`,
    }),
  )
  sky.frustumCulled = false
  v.root.add(sky)
}

function sandSurface(v) {
  const m = v.surface('sand')
  const probe = new T.Mesh(undefined, m)
  matchOutput(probe)
  const encode = m.onBeforeCompile
  m.customProgramCacheKey = () => 'wind-sorted-sand'
  m.onBeforeCompile = (shader) => {
    encode(shader)
    for (const id of ['red', 'grit', 'rock']) {
      shader.uniforms[id + 'Tex'] = { value: v.maps[id] }
      shader.uniforms[id + 'Relief'] = { value: v.maps[id + '-n'] }
      shader.uniforms[id + 'Arm'] = { value: v.maps[id + '-arm'] }
    }
    shader.vertexShader =
      'varying vec3 sandPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsandPos=position;')
    shader.fragmentShader =
      `varying vec3 sandPos;
 uniform sampler2D redTex,redRelief,redArm,rockTex,rockRelief,rockArm,gritTex,gritRelief,gritArm;
 ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
 vec2 p=sandPos.xz;
 vec2 uvSalt=p*.49;
 vec2 uvGrit=mat2(.8,-.6,.6,.8)*p*.27;
 vec2 uvDust=p*.126,uvRock=p*.078;
 float macro=texture2D(gritTex,p*.0047).r;
 float flow=sin(p.x*.061+p.y*.028+1.46*sin(p.y*.065))*.5+.5;
 float shore=1.-smoothstep(27.,46.,distance(p,vec2(329.,735.)));
 float sand=smoothstep(.14,.78,.61*flow+.88*macro);
 float grit=smoothstep(.43,.78,shore+.59*(1.-flow)+macro*.66)*.85;
 float cliff=smoothstep(.105,.32,1.-abs((inverseTransformDirection(normalize(vNormal),viewMatrix)).y));
 vec4 blends=vec4((1.-sand)*(1.-grit),sand*(1.-grit),grit,0.)*(1.-cliff)+vec4(0.,0.,0.,cliff);
 vec3 salt=texture2D(map,uvSalt).rgb*vec3(3.23,2.52,1.81);
 vec3 dust=texture2D(redTex,uvDust).rgb*vec3(1.68,1.82,1.69);
 vec3 bedrock=texture2D(rockTex,uvRock).rgb*vec3(.89,.83,.74);
 vec3 grain=texture2D(gritTex,uvGrit).rgb*vec3(1.42,1.37,1.24);
 vec3 arm=texture2D(roughnessMap,uvSalt).rgb*blends.x+texture2D(redArm,uvDust).rgb*blends.y+
 texture2D(gritArm,uvGrit).rgb*blends.z+texture2D(rockArm,uvRock).rgb*blends.w;
 vec3 colour=salt*blends.x+dust*blends.y+grain*blends.z+bedrock*blends.w;
 float wet=shore*(1.-smoothstep(9.2,9.69,sandPos.y));
 diffuseColor.rgb*=colour*mix(.85,1.34,macro)*(.68+.32*arm.r)*(1.-wet*.46);
 `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=mix(clamp(arm.g,.62,1.),.21,wet);',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
 vec3 micro=texture2D(normalMap,uvSalt).rgb*blends.x+texture2D(redRelief,uvDust).rgb*blends.y+
 texture2D(gritRelief,uvGrit).rgb*blends.z+texture2D(rockRelief,uvRock).rgb*blends.w;
 micro=micro*2.-1.;
 float ripple=sin(dot(p,vec2(19.,6.7))+1.47*sin(p.y*1.6)+macro*9.);
 micro.xy+=vec2(.078,.042)*ripple*(1.-grit)*(1.-smoothstep(5.,22.,length(vViewPosition)));
 normal=normalize(tbn*normalize(micro));
 `,
        )
  }
  return m
}
export function dunes(v) {
  const material = sandSurface(v)
  // Tiles share both the diagonal and central-difference normals along every border.
  for (let z = -192; z < 2112; z += 192)
    for (let x = -192; x < 2112; x += 192) {
      const g = new T.BufferGeometry(),
        xyz = [],
        norm = [],
        uv = [],
        idx = []
      const n = 192 / stepSize
      for (let j = 0; j <= n; j++)
        for (let i = 0; i <= n; i++) {
          const a = x + i * stepSize,
            b = z + j * stepSize
          xyz.push(a, nodeHeight(a, b), b)
          uv.push(a / 2, -b / 2)
          const nx = nodeHeight(a - stepSize, b) - nodeHeight(a + stepSize, b),
            nz = nodeHeight(a, b - stepSize) - nodeHeight(a, b + stepSize)
          const length = Math.hypot(nx, stepSize * 2, nz)
          norm.push(nx / length, (stepSize * 2) / length, nz / length)
          if (i < n && j < n) {
            const k = j * (n + 1) + i
            idx.push(k, k + n + 1, k + n + 2, k, k + n + 2, k + 1)
          }
        }
      for (const [id, data, size] of [
        ['position', xyz, 3],
        ['normal', norm, 3],
        ['uv', uv, 2],
      ])
        g.setAttribute(id, new T.Float32BufferAttribute(data, size))
      g.setIndex(idx)
      const m = new T.Mesh(g, material)
      m.castShadow = m.receiveShadow = true
      v.root.add(m)
    }
  const w = v.w
  const pool = new T.Mesh(
    new T.CircleGeometry(33, 144).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: {
        mirrorVP: w.u.mirrorVP,
        mirrorTex: w.u.mirrorTex,
        wet: w.u.wet,
        clock: v.clock,
        ripple: { value: v.maps['sand-n'] },
        weather: v.air,
        haze: { value: v.haze },
      },
      vertexShader: `uniform mat4 mirrorVP; varying vec4 uvMirror;varying vec3 pt;
 void main(){vec4 p=modelMatrix*vec4(position,1.);pt=p.xyz;uvMirror=mirrorVP*p;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `uniform sampler2D mirrorTex,ripple;uniform float wet,clock;uniform vec3 weather,haze;varying vec4 uvMirror;varying vec3 pt;
 void main(){
 vec3 dir=normalize(cameraPosition-pt);
 vec2 wave=texture2D(ripple,pt.xz*.09+clock*vec2(.021,.009)).xy+texture2D(ripple,pt.zx*.45-clock*.008).yx-1.;
 vec2 uv=uvMirror.xy/max(.01,uvMirror.w)*.5+.5+wave*.038;
 float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
 float f=pow(1.-abs(dir.y),3.);
 vec3 sky=mix(haze,texture2D(mirrorTex,uv).rgb,smoothstep(0.,.08,edge)*min(wet*3.,1.));
 vec3 water=mix(vec3(.105,.253,.236)*(1.-weather.y*.67),sky,.28+.6*f)+wave.x*.083;
 gl_FragColor=vec4(mix(water,haze,smoothstep(90.,810.,length(cameraPosition-pt))),1.);
 }`,
    }),
  )
  pool.position.set(oasis.x, oasis.water, oasis.z)
  v.root.add(pool)
  v.floors = [pool]
}
const rangeToWater = (x, z) => Math.hypot(x - oasis.x, z - oasis.z)
export function decorate(v) {
  const cache = new Map(),
    m = new T.Object3D()
  function add(name, x, y, z, yaw, scale) {
    const key = name + '/' + Math.floor(x / 240) + '/' + Math.floor(z / 240)
    if (!cache.has(key)) cache.set(key, { name, poses: [] })
    m.position.set(x, y, z)
    m.scale.setScalar(scale)
    m.rotation.set(0, yaw, 0)
    m.updateMatrix()
    cache.get(key).poses.push(m.matrix.clone())
  }
  let seed = 146
  const r = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (const o of v.w.map.scenery) {
    if (['steel-canteen', 'coiled-rope'].includes(o.name) && (o.x === 920 || o.x > 1669)) {
      const obj = v.put(o.name, o.x, o.y, o.z, o.r, o.scale)
      if (o.name === 'steel-canteen') v.bottle = obj
      else v.line = obj
      continue
    }
    add(o.name, o.x, o.y, o.z, o.r, o.scale)
  }
  for (const a of [...sites, ...shelters]) {
    for (let i = 0; i < 8; i++) {
      const angle = r() * 6.28,
        radius = 10 + r() * 17
      const x = a.x + Math.cos(angle) * radius,
        z = a.z + Math.sin(angle) * radius
      if (rangeToWater(x, z) < 27) continue
      add('dead-thornbush', x, ground(x, z) - 0.11, z, r() * 6, 0.25 + r() * 0.6)
    }
    for (let i = 0; i < 145; i++) {
      const angle = r() * Math.PI * 2,
        radius = 1 + r() ** 2 * 22
      const x = a.x + Math.cos(angle) * radius,
        z = a.z + Math.sin(angle) * radius
      if (i < 5) add('sandstone-river-stone', x, ground(x, z) - 0.09, z, r() * 6, 0.5 + 0.62 * r())
      else add('small-sandstone-pebble', x, ground(x, z) - 0.009, z, r() * 6, 0.38 + r() * 1.2)
    }
  }
  for (let i = 0; i < 160; i++) {
    const a = r() * 6.28,
      radius = 29 + 11 * r(),
      x = oasis.x + radius * Math.cos(a),
      z = oasis.z + radius * Math.sin(a)
    if (x > 351 && z > 731) continue
    const name =
      i % 7 === 0 ? 'savanna-thornbush' : i % 4 === 0 ? 'spreading-thornbush' : 'sandstone-river-stone'
    add(name, x, ground(x, z) - 0.14, z, r() * 6, 0.58 + 1.1 * r())
  }
  for (let i = 0; i < 148; i++) {
    const a = (i * Math.PI) / 74,
      x = 960 + Math.cos(a) * (1410 + 170 * r()),
      z = 960 + Math.sin(a) * (1410 + 170 * r())
    add('red-sandstone-mesa', x, -19, z, r() * 6, 3.2 + r() * 5)
  }
  for (const { name, poses } of cache.values()) {
    const gl = v.assets[name]
    gl.updateMatrixWorld(true)
    gl.traverse((o) => {
      if (!o.isMesh) return
      const draw = new T.InstancedMesh(o.geometry, o.material, poses.length)
      poses.forEach((pose, i) => draw.setMatrixAt(i, new T.Matrix4().multiplyMatrices(pose, o.matrixWorld)))
      draw.castShadow = draw.receiveShadow = true
      draw.computeBoundingSphere()
      v.root.add(draw)
    })
  }
}
