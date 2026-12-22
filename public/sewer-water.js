import * as T from './vendor/three.module.min.js'
import { tunnels } from './sewer.js'
import { matchOutput } from './optics.js'

export function lining(v, m) {
  // The same bricks meet at each seam. Use a continuous map of the damp
  // deposits in world space so tide marks and moss cross these joins.
  matchOutput(new T.Mesh(undefined, m))
  const encode = m.onBeforeCompile
  m.emissiveIntensity = 0
  m.normalScale.setScalar(1.18)
  m.metalness = 0.08
  m.roughness = 0.92
  m.customProgramCacheKey = () => 'municipal-drain'
  m.onBeforeCompile = (program) => {
    encode(program)
    Object.assign(program.uniforms, {
      grainNormal: { value: v.maps['drain-n'] },
      patina: { value: v.maps['drain-arm'] },
      algae: { value: v.maps.drain },
      sediment: { value: v.maps.silt },
      brick: { value: v.maps.soot },
      waterline: v.w.u.surfaceY,
    })
    program.vertexShader =
      'varying vec3 site;\n' +
      program.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    site=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`,
      )
    program.fragmentShader =
      'varying vec3 site;uniform sampler2D algae,sediment,brick,grainNormal,patina;uniform float waterline;\n' +
      program.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
      vec2 st=vec2(site.x+site.z,site.y);
      vec3 lichen=texture2D(algae,st*vec2(.25,.29)).rgb;
      vec3 dirt=texture2D(sediment,site.xz*.38).rgb;
      float grain=texture2D(sediment,st*vec2(.12,.24)).g;
      float film=1.-smoothstep(waterline-.04,waterline+.19+grain*1.37,site.y);
      float scales=smoothstep(.12,.30,lichen.r+grain*.45);
      float mud=1.-smoothstep(.01,.14,site.y);
      float stain=texture2D(algae,st*vec2(.046,.15)+.32).g;
      float drip=smoothstep(.17,.4,texture2D(algae,st*vec2(.6,.075)).g+grain*.4);
      vec3 grout=texture2D(brick,st*vec2(.39,.78)).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,grout*1.78,.21*(1.-mud));
      diffuseColor.rgb*=mix(vec3(.82,.94,.96),min(lichen*3.75+.18,vec3(1.25)),.92*scales);
      diffuseColor.rgb=mix(diffuseColor.rgb,dirt*1.5,clamp(.22*film+.35*mud,0.,.65));
      diffuseColor.rgb*=mix(1.1,.77,film);
      diffuseColor.rgb*=mix(vec3(1.07,.91,.79),vec3(.42,.54,.48),smoothstep(.03,.24,stain)*drip);
      diffuseColor.rgb*=mix(.58,1.12,smoothstep(-.01,.36,site.y)+.47*mud);
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
      vec2 roughUV=mix(st,site.xz,mud)*.73;
      vec2 deposit=texture2D(patina,roughUV).rg;
      roughnessFactor=clamp(roughnessFactor*(1.18-.74*film)+.07*scales+.32*(deposit.y-.66),.16,.93);
      diffuseColor.rgb*=mix(.58,1.,deposit.x);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
      vec2 micro=texture2D(grainNormal,roughUV).rg-.5;
      vec3 slope=vec3(micro.x*mix(.71,1.,mud),micro.y*(1.-mud),micro.y*mud);
      vec3 perturbed=mat3(viewMatrix)*slope;
      normal=normalize(normal+(.24+.45*film)*(perturbed-normal*dot(normal,perturbed)));`,
        )
  }
}
export function runnel(v) {
  const positions = [],
    directions = [],
    faces = []
  function panel(x, z, w, h, cross) {
    const i = positions.length / 3
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        positions.push(x + end * w, 0, z + side * h)
        directions.push(cross ? 1 : 0)
      }
    faces.push(i, i + 2, i + 1, i + 1, i + 2, i + 3)
  }
  for (const a of tunnels.values()) {
    // Extend the water under the coping without covering the upper walkway.
    const r = 0.64
    if (a.line) panel(a.x, a.z, a.ns ? r : 2, a.ns ? 2 : r, a.ew)
    else {
      panel(a.x, a.z, r, r, a.ew)
      for (const [i, [dx, dz]] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ].entries()) {
        if (!(a.arms & (1 << i))) continue
        panel(a.x + dx * (1 + r / 2), a.z + dz * (1 + r / 2), dx ? 1 - r / 2 : r, dz ? 1 - r / 2 : r, !!dx)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('across', new T.Float32BufferAttribute(directions, 1))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({
    normalMap: v.maps['drain-n'],
    roughness: 0.16,
    color: 0x476d69,
    envMapIntensity: 0.75,
    side: T.DoubleSide,
  })
  matchOutput(new T.Mesh(undefined, mat))
  const encode = mat.onBeforeCompile
  mat.customProgramCacheKey = () => 'drain-current'
  mat.onBeforeCompile = (program) => {
    encode(program)
    Object.assign(program.uniforms, {
      seconds: v.clock,
      mirrorVP: v.w.u.mirrorVP,
      reflected: v.w.u.mirrorTex,
      hasMirror: v.mirror,
    })
    program.vertexShader =
      'attribute float across;varying float transverse;varying vec3 drain;\n' +
      program.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 drain=(modelMatrix*vec4(position,1.)).xyz; transverse=across;`,
      )
    program.fragmentShader =
      'uniform float seconds,hasMirror;uniform mat4 mirrorVP;uniform sampler2D reflected;varying float transverse;varying vec3 drain;\n' +
      program.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `
 vec2 k=mix(drain.xz,drain.zx,transverse);
 float offset=mod(k.x+2.,4.)-2.;
 float flow=seconds*(.13+.48*smoothstep(-.14,.0,drain.y));
 vec2 d1=texture2D(normalMap,k*vec2(.31,.45)+vec2(0.,-flow)).gr-.5;
 vec2 d2=texture2D(normalMap,k.yx*vec2(.7,.36)-vec2(.4*flow,.06*flow)).rg-.5;
 vec2 rip=d1*.39+d2*.29;
 float ring=distance(vec2(offset,mod(k.y+2.,4.)-2.),vec2(.18,.2));
 rip+=.04*sin(69.*ring-11.*seconds)*exp(-3.*ring);
 normal=normalize(normal+vec3(rip,0.));`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
 float edge=smoothstep(.38,.6,abs(offset));
 float crest=texture2D(normalMap,k*vec2(.71,.25)-vec2(0.,flow)).r;
 float foam=smoothstep(.15,.35,d1.x+d2.y+.15*crest)*smoothstep(.04,.33,abs(offset));
 outgoingLight+=vec3(.033,.047,.043)*foam;
 float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 vec4 clip=mirrorVP*vec4(drain,1.);
 vec2 uv=.5+.5*clip.xy/clip.w+rip*vec2(.083,.17);
 if(hasMirror>.5&&min(uv.x,uv.y)>.0&&max(uv.x,uv.y)<1.){
   vec3 r=texture2D(reflected,uv).rgb;
   outgoingLight=mix(outgoingLight,r*r,.29+.59*fresnel);
 }
 outgoingLight=(outgoingLight+vec3(.002,.004,.004)*(.74+1.67*d1.x))*(1.-.64*edge)+vec3(.07,.073,.058)*foam*edge;
 #include <opaque_fragment>`,
        )
  }
  const o = new T.Mesh(geo, mat)
  o.receiveShadow = true
  v.root.add(o)
  v.floors = [o]
}
export function vapour(v, kind) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      t: v.clock,
      grain: { value: v.maps['silt-arm'] },
      kind: { value: kind },
      power: { value: 0.2 },
    },
    vertexShader:
      'varying vec2 st;void main(){st=uv; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy;gl_Position=projectionMatrix*c;}',
    fragmentShader: `uniform sampler2D grain;uniform float t,kind,power;varying vec2 st;
 void main(){
 float cloud=texture2D(grain,st*vec2(.46,.32)+vec2(t*.067,-t*.16)).r;
 float streak=texture2D(grain,vec2(st.x*.65,st.y*.044)+vec2(t*.015,t*.32)).g;
 float rim=1.-smoothstep(.0,.55,abs(st.x-.5+.14*(st.y-.5)));
 float haze=rim*rim*smoothstep(0.,.2,st.y);
 float eddy=texture2D(grain,st*vec2(.94,.67)+vec2(-t*.08,-t*.23)).g;
 float pressure=(1.-smoothstep(.04,.5,length(st-.5)))*smoothstep(.35,.96,cloud*.49+eddy*.51)*(.46+.65*streak);
 haze*=1.-smoothstep(.75,1.,st.y);
 gl_FragColor=kind>.5?vec4(.97,.84,.63,pressure*power):vec4(.62,.84,1.,haze*power*(.28+.82*streak));}`,
  })
  const o = new T.Mesh(new T.PlaneGeometry(kind ? 2.85 : 2.12, kind ? 1.72 : 2.45), material)
  o.renderOrder = 3
  v.root.add(o)
  return o
}
