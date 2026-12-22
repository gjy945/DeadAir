import * as T from './vendor/three.module.min.js'
import { C, TAU, shoreAt, elevation, radius, local } from './island.js'
import { matchOutput } from './optics.js'
export function firmament(v, night, lroc) {
  const scene = v.scene
  scene.environment = night
  scene.environmentIntensity = 0.098
  scene.fog = new T.FogExp2(0x354754, 0.00115)
  v.sun = new T.Vector3(0.38, 0.279, -1).normalize()
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sun: { value: v.sun }, lroc: { value: lroc } },
      vertexShader: `varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
      fragmentShader: `varying vec3 ray;uniform vec3 sun;uniform sampler2D lroc;
 void main(){
 vec3 n=normalize(ray);
 float h=max(n.y,0.),a=distance(sun,n);
 vec3 blue=vec3(.225,.313,.39)*exp(-h*6.9)+vec3(.017,.032,.064);
 // No clouds or stars here. Forward scattering is strongest on the lit limb.
 vec3 lunarGlow=normalize(sun+vec3(-.046,-.047,-.018));
 float arc=distance(lunarGlow,n);
 blue+=vec3(.23,.275,.29)*exp(-arc*4.2)+vec3(.32,.34,.31)*exp(-arc*14.);
 if(a<.087){
 vec3 u=normalize(cross(sun,vec3(0.,1.,0.)));
 vec2 xy=vec2(dot(n,u),dot(n,cross(u,sun)))/.087;
 vec3 sphere=vec3(xy,sqrt(max(0.,1.-dot(xy,xy))));
 float phase=smoothstep(-.05,.21,dot(sphere,normalize(vec3(-.79,-.35,-.63))));
 vec2 uv=vec2(.5+atan(sphere.x,sphere.z)*.159155,.5+asin(sphere.y)*.31831);
 float stone=texture2D(lroc,uv).r;
 vec3 disk=blue*.74+(.084+phase*1.14)*pow(stone,1.26)*vec3(.99,.969,.871);
 blue=mix(disk,blue,smoothstep(.085,.087,a));
 }
 gl_FragColor=vec4(blue,1.);
 }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -5
  v.root.add(sky)
}
export function headland(v) {
  const m = v.surface('grass')
  m.aoMap = null
  matchOutput(new T.Mesh(undefined, m))
  const encode = m.onBeforeCompile
  m.customProgramCacheKey = () => 'island-path'
  m.onBeforeCompile = (s) => {
    encode(s)
    for (const id of ['shale', 'mud', 'moss']) {
      s.uniforms[id + 'Color'] = { value: v.maps[id] }
      s.uniforms[id + 'ARM'] = { value: v.maps[id + '-arm'] }
      s.uniforms[id + 'N'] = { value: v.maps[id + '-n'] }
    }
    s.uniforms.beacon = { value: v.shaft }
    s.vertexShader =
      'varying vec3 rocky;attribute vec2 trail;varying vec2 road;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrocky=position;road=trail;')
    s.fragmentShader =
      `varying vec3 rocky;varying vec2 road;
 uniform vec4 beacon;uniform sampler2D shaleColor,shaleARM,shaleN,mudColor,mudARM,mudN,mossColor,mossARM,mossN;
 ` +
      s.fragmentShader
        .replace(
          '#include <emissivemap_fragment>',
          `
 vec2 towerDelta=rocky.xz-vec2(720.);
 float beam=smoothstep(.9981,.9996,dot(normalize(towerDelta),beacon.xy))*beacon.z;
 totalEmissiveRadiance+=beam*base*vec3(2.6,2.16,1.52)*road.y;
 `,
        )
        .replace(
          '#include <map_fragment>',
          `
 vec2 a=rocky.xz*.49,b=rocky.xz*.65,c=rocky.xz*.34,d=rocky.xz*.19;
 float broad=texture2D(mudColor,d*.071).r;
 float noise=texture2D(mossARM,d*.149).r;
 float clump=texture2D(mossColor,a*.125).g;
 float bed=smoothstep(.036,.208,texture2D(mudColor,b*.27).r);
 float pore=texture2D(mossARM,c*.74).r;
 float stone=1.-smoothstep(.23,2.9,rocky.y+.64*noise-.51*broad);
 float bank=smoothstep(.51,1.12,road.x+noise*.23+broad*.38);
 float peat=smoothstep(.072,.245,broad+.31*clump)*(1.-bank);
 vec4 w=vec4((1.-bank-peat)*(1.-stone),stone,bank*(1.-stone),peat*(1.-stone));
 vec3 base=texture2D(map,a).rgb*w.x+texture2D(shaleColor,b).rgb*w.y+texture2D(mudColor,c).rgb*w.z+texture2D(mossColor,d).rgb*w.w;
 vec3 arm=texture2D(roughnessMap,a).rgb*w.x+texture2D(shaleARM,b).rgb*w.y+texture2D(mudARM,c).rgb*w.z+texture2D(mossARM,d).rgb*w.w;
 float wetness=max(1.-smoothstep(.18,1.13,rocky.y+.27*noise),bank*bed*.88);
 diffuseColor.rgb*=base*(.55+.45*arm.r)*(.43+.51*noise)*road.y*(1.-wetness*.44)*(.59+.52*bed+.36*clump);
 `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=mix(clamp(arm.g+.15,.79,.99),.124+.19*pore,wetness);',
        )
        .replace(
          '#include <lights_physical_fragment>',
          `#include <lights_physical_fragment>
          material.specularColor *= mix(.31,1.,max(wetness,stone));`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
 vec3 bump=texture2D(normalMap,a).rgb*w.x+texture2D(shaleN,b).rgb*w.y+texture2D(mudN,c).rgb*w.z+texture2D(mossN,d).rgb*w.w;
 bump=bump*2.-1.;bump.xy*=1.31-.74*wetness;
 normal=normalize(tbn*normalize(bump));`,
        )
  }
  const width = C * 2 + 1,
    mask = new Float32Array(width * width)
  for (const leg of v.map.legs) {
    for (let i = 1; i < leg.length; i++) {
      const a = leg[i - 1],
        b = leg[i]
      for (let k = 0; k < 120; k++) {
        const x = a.x + ((b.x - a.x) * k) / 120,
          z = a.z + ((b.z - a.z) * k) / 120
        const r = 3.44 + Math.sin(x * 0.41 + z * 0.25) * 0.61
        for (let j = Math.floor(z - r); j <= z + r; j++)
          for (let h = Math.floor(x - r); h <= x + r; h++) {
            const pos = j * width + h
            mask[pos] = Math.max(mask[pos], 1 - ((h - x) ** 2 + (j - z) ** 2) / (r * r))
          }
      }
    }
  }
  v.pathAt = (x, z) => mask[Math.round(z) * width + Math.round(x)]
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 12; j++) {
      const x = i * 120 + 60,
        z = j * 120 + 60
      if (radius(x, z) > 779) continue
      const g = new T.PlaneGeometry(120, 120, 120, 120).rotateX(-Math.PI / 2).translate(x, 0, z)
      const p = g.attributes.position,
        data = new Float32Array(p.count * 2)
      const walls = v.map.walls.filter((w) => Math.abs(w.x - x) < 71 && Math.abs(w.z - z) < 71)
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k),
          z = p.getZ(k)
        p.setY(k, elevation(x, z))
        data[2 * k] = v.pathAt(x, z)
        let ao = 1
        for (const w of walls) {
          if (Math.abs(x - w.x) > 9 || Math.abs(z - w.z) > 9) continue
          const a = local(w, { x, z })
          ao *= 1 - 0.75 * Math.exp(-0.49 * (a.out ** 2 + Math.max(0, Math.abs(a.across) - w.span / 2) ** 2))
        }
        data[2 * k + 1] = ao
      }
      g.setAttribute('trail', new T.BufferAttribute(data, 2))
      g.computeVertexNormals()
      const o = new T.Mesh(g, m)
      o.receiveShadow = true
      v.root.add(o)
    }
}
export function ocean(v) {
  const u = v.w.u
  const material = new T.ShaderMaterial({
    uniforms: {
      mirrorVP: u.mirrorVP,
      mirrorTex: u.mirrorTex,
      wet: u.wet,
      clock: v.clock,
      moon: { value: v.sun },
      surface: { value: v.maps['shale-n'] },
      foam: { value: v.maps.lichen },
      shaft: { value: v.shaft },
    },
    vertexShader: `uniform float clock;uniform mat4 mirrorVP;varying vec3 wp;varying vec4 mirror;attribute float edge;varying float shore;
 void main(){
 wp=position;shore=edge;
 float t=clock,d=smoothstep(-1.,17.,edge);
 wp.y=(.29*sin(edge*.77+t*1.8+.97*sin(wp.z*.4+wp.x*.24+t*.51))+.216*sin(wp.z*.42-wp.x*.35+t*1.6)+.091*sin(wp.x*.62-t*2.05)+.31*sin(wp.z*.23-wp.x*.19+t*1.26))*(.22+.78*d)*(1.-smoothstep(140.,430.,edge));
 mirror=mirrorVP*vec4(position,1.);
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,
    fragmentShader: `varying vec3 wp;varying vec4 mirror;varying float shore;
 uniform sampler2D mirrorTex,surface,foam;uniform float clock,wet;uniform vec3 moon;uniform vec4 shaft;
 void main(){
 vec2 p=wp.xz;float t=clock;
 vec3 V=cameraPosition-wp;float dist=length(V);V/=dist;
 vec2 ripple=texture2D(surface,p*.079+vec2(-.021,.046)*t).rg+texture2D(surface,p.yx*.183-vec2(-.04,.015)*t).gr-1.;
 vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));
 N=normalize(N+vec3(ripple.x,0.,ripple.y)*.59);
 vec3 R=reflect(-V,N);
 vec2 uv=.5+.5*mirror.xy/max(.01,mirror.w)+N.xz*vec2(.125,.35);
 float border=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
 vec3 mist=vec3(.26,.341,.397);
 vec3 env=mix(mist*exp(-max(0.,R.y)*3.),texture2D(mirrorTex,uv).rgb,step(.01,wet)*smoothstep(.0,.083,border));
 float glint=max(0.,dot(R,moon));
 vec3 water=mix(vec3(.039,.093,.121),env,.18+.7*pow(1.-max(0.,dot(V,N)),3.));
 water+=vec3(.84,.95,1.)*(.37*pow(glint,75.)+1.46*pow(glint,970.));
 float beam=smoothstep(.997,.9996,dot(normalize(p-vec2(720.)),shaft.xy))*shaft.z;
 water+=vec3(.72,.66,.51)*beam*(.21+max(0.,N.x));
 float turbulence=texture2D(foam,p*.287+ripple*.095+vec2(.04,.01)*t).g;
 float lace=texture2D(foam,p*.995+ripple*.24+vec2(.0,.08)*t).r;
 float surf=.74*(1.-smoothstep(-.36,2.9,shore-wp.y*7.))+.41*smoothstep(.28,.8,wp.y)*(1.-smoothstep(6.,44.,shore));
 water=mix(water,vec3(.56,.68,.74),surf*smoothstep(.025,.28,turbulence+lace));
 gl_FragColor=vec4(mix(water,mist,smoothstep(63.,1030.,dist)),1.);
 }`,
  })
  v.floors = []
  for (let j = 0; j < 48; j++) {
    const g = new T.PlaneGeometry(1, 1, 160, 168)
    const p = g.attributes.position,
      edge = new Float32Array(p.count)
    for (let k = 0; k < p.count; k++) {
      const a = ((j + (k % 161) / 160) * TAU) / 48,
        l = Math.floor(k / 161)
      const d = l < 134 ? l * 0.5 - 7 : 60 + Math.pow((l - 134) / 34, 2) * 2600
      const r = shoreAt(a) + d
      p.setXYZ(k, C + r * Math.sin(a), 0, C + r * Math.cos(a))
      edge[k] = d
    }
    g.setAttribute('edge', new T.BufferAttribute(edge, 1))
    const o = new T.Mesh(g, material)
    v.root.add(o)
    v.floors.push(o)
  }
}
