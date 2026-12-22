import * as T from './vendor/three.module.min.js'
import { canopyMap } from './coast-light.js'
import { ground, shore } from './coast.js'
import { lightRay } from './desert-landscape.js'
import { matchOutput } from './optics.js'

// Sample the HDR sun once. Use the same azimuth in the panorama, the ripples and the shadow camera.
export function sunset(v, skies) {
  const sun = lightRay(skies[1]),
    angle = -1.28
  v.sun = new T.Vector3(Math.cos(angle), sun.y, Math.sin(angle)).normalize()
  const turn = Math.atan2(sun.z, sun.x) - angle
  v.reflectedSky = skies[0]
  const horizonSun = lightRay(skies[0])
  v.skyRotation = Math.atan2(horizonSun.z, horizonSun.x) - angle
  v.scene.environment = skies[1]
  v.scene.environmentRotation.y = -turn
  v.scene.environmentIntensity = 0.48
  v.scene.fog = new T.FogExp2(0xd6b196, 0.00103)
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sky: { value: skies[1] }, turn: { value: turn }, sun: { value: v.sun } },
      vertexShader: `varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
      fragmentShader: `varying vec3 ray;uniform sampler2D sky;uniform float turn;uniform vec3 sun;
 void main(){
 vec3 n=normalize(ray);
 vec2 uv=vec2(fract(.5+(atan(n.z,n.x)+turn)*.159154943),.5+asin(max(n.y,0.))*.31831);
 vec3 h=texture2D(sky,uv).rgb*vec3(.81,.52,.35);
 h*=mix(vec3(1.,.78,.64),vec3(.83,.96,1.08),smoothstep(.035,.59,n.y));
 vec3 color=pow(h/(h+vec3(.84)),vec3(.48));
 float rim=pow(max(dot(sun,n),0.),85.);
 vec3 horizon=vec3(.94,.628,.39)+rim*vec3(.09,.19,.21);
 gl_FragColor=vec4(mix(horizon,color,smoothstep(-.034,.064,n.y))+.021*rim,1.);
 }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -5
  v.root.add(sky)
}
const surf = `float shore(float x){return 260.+20.*sin(x*.009)+11.*sin(x*.017+1.)+5.*cos(x*.039);}
 float breaker(vec2 p,float t){
 float d=shore(p.x)-p.y;
 float a=sin(d*.58+t*1.39+.65*sin(p.x*.34+t*.53));
 float b=sin(p.x*.62+p.y*1.6-t*2.25);
 float crest=sin(p.x*.72+1.13*sin(.36*p.x+t)+t*.84);
 float swash=.051*crest+.025*b+.017*sin(3.6*p.x+.9*t);
 return mix(swash,(.13*a+.052*b+.11*sin(p.y*.5+p.x*.12-t*1.26)),smoothstep(-2.,10.,d));
 }`
export function coastGround(v) {
  const occlusion = canopyMap(v)
  // Each terrain band uses four PBR sets. Both sides of z=384 are pure sand there.
  // Repeat the same vertex spacing along the join so the silhouettes also line up.
  const bands = [
    ['shore', 'tide'],
    ['dry', 'bank'],
  ].map(([base, rim], j) => {
    const m = v.surface(base)
    m.aoMap = null
    if (j) m.defines = { ...m.defines, COAST_FOREST: 1 }
    matchOutput(new T.Mesh(undefined, m))
    const encode = m.onBeforeCompile
    m.customProgramCacheKey = () => 'tideline' + j
    m.onBeforeCompile = (s) => {
      encode(s)
      for (const id of ['sand', 'tide', 'leaf']) {
        const source = id === 'tide' ? rim : id
        s.uniforms[id + 'Color'] = { value: v.maps[source] }
        s.uniforms[id + 'N'] = { value: v.maps[source + '-n'] }
        s.uniforms[id + 'ARM'] = { value: v.maps[source + '-arm'] }
      }
      Object.assign(s.uniforms, { sea: v.w.u.surfaceY, clock: v.clock })
      s.vertexShader =
        'attribute float canopy; varying float shade; varying vec3 sand;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nshade=canopy;sand=position;',
        )
      s.fragmentShader =
        `varying float shade;varying vec3 sand;
 uniform sampler2D sandColor,sandN,sandARM,tideColor,tideN,tideARM,leafColor,leafN,leafARM;
 uniform float sea,clock;
 ` +
        surf +
        '\n' +
        s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
 vec2 a=sand.xz*.72,b=mat2(.8,.6,-.6,.8)*sand.xz*.58,c=sand.xz*.52,d=sand.xz*.28;
 float land=sand.z-shore(sand.x);
 float noise=texture2D(sandColor,a*.052).r;
 float line=sea+breaker(sand.xz,clock);
 float damp=1.-smoothstep(line+.03,line+.46,sand.y+.16*noise);
 #ifdef COAST_FOREST
 float inland=smoothstep(118.,216.,land+noise*36.)*smoothstep(384.,409.,sand.z);
 float rim=smoothstep(.20,.42,noise);
 float band=smoothstep(384.,419.,sand.z)*(1.-inland);
 vec4 mix4=vec4((1.-rim)*band,1.-band-inland,rim*band,inland);
 #else
 float dry=smoothstep(1.8,9.8,land+noise*4.);
 float inland=smoothstep(99.,202.,land+noise*52.)*(1.-smoothstep(361.,384.,sand.z));
 float rim=(1.-smoothstep(.6,4.,land+noise*2.));
 vec4 mix4=vec4((1.-rim)*(1.-dry),dry*(1.-inland),rim*(1.-dry),inland*dry);
 #endif
 vec3 base=texture2D(map,a).rgb*mix4.x+texture2D(sandColor,b).rgb*mix4.y*1.09+texture2D(tideColor,c).rgb*mix4.z+texture2D(leafColor,d).rgb*mix4.w;
 vec3 arm=texture2D(roughnessMap,a).rgb*mix4.x+texture2D(sandARM,b).rgb*mix4.y+texture2D(tideARM,c).rgb*mix4.z+texture2D(leafARM,d).rgb*mix4.w;
 float detail=texture2D(sandColor,b*.15).r;
 float cloud=texture2D(leafColor,d*.11).g;
 float grainMix=clamp(.69+.81*detail+.92*cloud,.64,1.29);
 diffuseColor.rgb*=base*shade*grainMix*(.72+noise*.78)*(.68+.32*arm.r)*mix(vec3(1.39,1.16,1.),vec3(.59,.69,.48),inland)*(1.-.41*damp);
 `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            'float roughnessFactor=mix(clamp(arm.g,.58,.99),.118+.17*noise,damp);',
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
 vec3 bump=texture2D(normalMap,a).rgb*mix4.x+texture2D(sandN,b).rgb*mix4.y+texture2D(tideN,c).rgb*mix4.z+texture2D(leafN,d).rgb*mix4.w;
 bump=bump*2.-1.;bump.xy*=.84-.5*damp;
 normal=normalize(tbn*normalize(bump));
 `,
          )
    }
    return m
  })
  for (let j = 0; j < 7; j++)
    for (let i = -1; i < 25; i++) {
      const m = bands[j < 2 ? 0 : 1]
      const x = i * 128,
        z = 128 + j * 128,
        n = 128
      const g = new T.PlaneGeometry(128, 128, n, n).rotateX(-Math.PI / 2).translate(x + 64, 0, z + 64)
      const pos = g.attributes.position
      for (let r = 0; r < pos.count; r++) pos.setY(r, ground(pos.getX(r), pos.getZ(r)))
      const cover = new Uint8Array(pos.count)
      for (let r = 0; r < pos.count; r++) cover[r] = occlusion(pos.getX(r), pos.getZ(r))
      g.setAttribute('canopy', new T.BufferAttribute(cover, 1, true))
      g.computeVertexNormals()
      const o = new T.Mesh(g, m)
      o.receiveShadow = true
      v.root.add(o)
    }
}
export function sea(v) {
  const u = v.w.u
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      clock: v.clock,
      sea: u.surfaceY,
      mirrorVP: u.mirrorVP,
      mirrorTex: u.mirrorTex,
      wet: u.wet,
      normalTex: { value: v.maps['tide-n'] },
      shoreTex: { value: v.maps['reef'] },
      sky: { value: v.reflectedSky },
      skyRot: { value: v.skyRotation },
      sun: { value: v.sun },
    },
    vertexShader:
      `uniform float clock,sea;uniform mat4 mirrorVP;varying vec3 wp;varying vec4 mirror;
 ` +
      surf +
      `
 void main(){
 wp=(modelMatrix*vec4(position,1.)).xyz;
 wp.y=sea+breaker(wp.xz,clock)* (1.-smoothstep(80.,265.,distance(wp.xz,cameraPosition.xz)));
 mirror=mirrorVP*vec4(wp.x,sea,wp.z,1.);
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,
    fragmentShader:
      `varying vec3 wp;varying vec4 mirror;uniform vec3 sun;uniform sampler2D normalTex,mirrorTex,shoreTex,sky;uniform float skyRot;uniform float clock,sea,wet;
 ` +
      surf +
      `
 void main(){
 vec2 p=wp.xz;
 float dist=distance(cameraPosition,wp);
 float depth=shore(p.x)-p.y+wp.y/.073;float edgeDepth=depth;
 float t=clock;
 vec3 view=normalize(cameraPosition-wp);
 vec2 rip=texture2D(normalTex,p*.064-vec2(.011,.035)*t).rg+
 texture2D(normalTex,p.yx*.173+vec2(-.045,.019)*t).gr-1.;
 vec2 drift=vec2(sin(p.x*.73+p.y*.36+t),cos(p.x*.41-p.y*.92-t));
 vec2 slopes=vec2(.056*cos(p.x*.47+p.y*.79-t+drift.y),.079*cos(.57*p.y-.16*p.x-t*1.23+drift.x)+.048*cos(.91*p.y-t*1.57));
 slopes+=.041*vec2(sin(p.x*4.08+p.y*5.1+t),cos(p.x*1.7+p.y*8.11-3.31*t));
 vec3 n=normalize(vec3(.72*rip.x+slopes.x,1.,.72*rip.y+slopes.y));
 vec2 uv=mirror.xy/max(.0001,mirror.w)*.5+.5+n.xz*vec2(.16,.45);
 float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
 vec3 refl=reflect(-view,n);
 float glint=max(dot(refl,sun),0.);
 vec3 haze=mix(vec3(.48,.56,.64),vec3(1.,.63,.34),pow(max(dot(sun,-view),0.),5.));
 vec2 reflectionUV=vec2(fract(.5+(atan(refl.z,refl.x)+skyRot)*.159154943),.5+asin(clamp(refl.y,0.,1.))*.31831);
 vec3 backdrop=texture2D(sky,reflectionUV).rgb*vec3(.8,.53,.38);
 backdrop=pow(backdrop/(backdrop+vec3(.8)),vec3(.48));
 vec3 env=mix(mix(haze,backdrop,.76),texture2D(mirrorTex,uv).rgb,smoothstep(.002,.06,edge)*step(.001,wet));
 float fresnel=.2+.63*pow(1.-clamp(dot(n,view),0.,1.),3.);
 vec3 water=mix(vec3(.26,.412,.369),vec3(.042,.165,.207),smoothstep(0.,21.,depth));
 vec3 col=mix(water,env,fresnel);
 col+=vec3(1.,.74,.46)*(.42*pow(glint,120.)+1.7*pow(glint,1500.));
 vec2 tc=p*.23+vec2(.021,-.055)*t+rip*.096;
 float rock=texture2D(shoreTex,tc).r;
 float lace=texture2D(shoreTex,tc*3.7+vec2(.012,.14)*t).g;
 float cut=smoothstep(.13,.32,rock+lace*.64);
 float swirl=.68*drift.x+.96*drift.y+2.7*rock-.67;
 depth+=swirl*.28;
 float f=sin(depth*1.08+t*.86+swirl+rip.x*1.8);
 float foam=(1.-smoothstep(0.,1.62+rock*3.1,depth))*.81+smoothstep(.47,.96,f)*.53*(1.-smoothstep(1.,16.,depth));
 col=mix(col,vec3(1.,.922,.804),clamp(foam*(.26+rock*1.3+.78*cut),0.,1.));
 col*=mix(.88,1.,smoothstep(.0,.57,depth));col=mix(col,haze,.73*smoothstep(85.,1670.,dist));
 gl_FragColor=vec4(col,smoothstep(.0,.83,edgeDepth+.39*rock)*.82+.18*smoothstep(.9,4.,edgeDepth));
 }`,
  })
  v.floors = []
  for (let i = -1; i < 25; i++) {
    const g = new T.PlaneGeometry(128, 1, 256, 142).rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k) + i * 128 + 64,
        l = Math.floor(k / 257)
      const shoreZ = shore(x)
      const z = l < 38 ? 80 + ((shoreZ - 9 - 80) * l) / 38 : shoreZ - 9 + (l - 38) * 0.15
      pos.setXYZ(k, x, 0, z)
    }
    const o = new T.Mesh(g, material)
    o.renderOrder = 1
    v.root.add(o)
    v.floors.push(o)
  }
  const far = new T.Mesh(new T.PlaneGeometry(11600, 4170, 128, 64).rotateX(-Math.PI / 2), material)
  far.position.set(1500, 0, -2005)
  v.root.add(far)
  v.floors.push(far)
}
