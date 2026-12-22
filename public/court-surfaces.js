import * as T from './vendor/three.module.min.js'
import { matchOutput } from './optics.js'
import { C } from './court.js'

export function paint(view, kind, scale, color = 0xffffff, finish = 1, ward = false) {
  const m = view.surface(kind)
  m.color.setHex(color)
  m.roughness = finish
  m.aoMap = null
  matchOutput(new T.Mesh(undefined, m))
  const encode = m.onBeforeCompile
  m.customProgramCacheKey = () => ['ward', kind, scale, ward].join('.')
  m.onBeforeCompile = (s) => {
    encode(s)
    s.uniforms.stain = { value: view.maps.damp }
    s.uniforms.timeWard = view.clock
    s.uniforms.redLight = view.redLight
    s.vertexShader =
      'varying vec3 wardP;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
 #include <project_vertex>
 vec4 pointWard=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 pointWard=instanceMatrix*pointWard;
 #endif
 wardP=(modelMatrix*pointWard).xyz;
 `,
      )
    s.fragmentShader =
      'uniform sampler2D stain;uniform float timeWard,redLight;varying vec3 wardP;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
 vec3 wn=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
 vec2 coord=wn.y>.65?wardP.xz:wn.x>wn.z?wardP.zy:wardP.xy;
 vec2 uvW=coord/${scale.toFixed(2)};
 float story=mod(wardP.y+.08,4.);
 vec3 mortar=texture2D(map,uvW).rgb;
 vec3 damp=texture2D(stain,uvW*.41).rgb;
 vec3 surfaceArm=texture2D(roughnessMap,uvW).rgb;
 float crack=clamp(1.-damp.r*5.,0.,1.);
 float fringe=(1.-smoothstep(.1,.93,story))*(1.-wn.y);
 float large=texture2D(stain,coord*.095).g;
 float streak=texture2D(stain,coord*vec2(.31,.042)).g;
 float grime=clamp(.075*crack+.32*fringe+.22*(1.-smoothstep(.06,.25,streak)),0.,.67);
 float W=max(abs(wardP.x-160.),abs(wardP.z-160.));
 if(W<26.25 && wn.y<.55){
   float h=mod(wardP.y+.04,4.);
   vec2 edge=abs(wardP.xz-160.);
   float u=min(edge.x,edge.y);
   float jamb=min(abs(u-12.),min(u,abs(u-20.)));
   float edgeDirt=.39*(1.-smoothstep(.03,.19,abs(jamb-.98)))*(1.-smoothstep(.65,.81,h));
   grime+=edgeDirt+.14*exp(-h*2.4)+.16*exp(-abs(3.84-h)*7.);
 }
 diffuseColor.rgb*=mortar*mix(.62,1.13,surfaceArm.r)*(1.-grime)*(.92+.35*large);
 `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=clamp(surfaceArm.g*roughness,.19,.96);',
        )
        .replace(
          '#include <normal_fragment_maps>',
          'vec3 pores=texture2D(normalMap,uvW).rgb*2.-1.;pores.xy*=.76;normal=normalize(getTangentFrame(-vViewPosition,normal,uvW)*normalize(pores));',
        )
        .replace(
          '#include <opaque_fragment>',
          `
 vec2 pos=wardP.xz-${C.toFixed(1)};
 float wall=max(abs(pos.x),abs(pos.y));
 float footing=1.-smoothstep(0.,2.3,26.-wall);
 float filmAO=1.-.39*fringe-.18*footing*wn.y;
 ${
   ward
     ? `
 vec2 delta=abs(mod(pos+2.,4.)-2.);
 vec2 snap=round(pos/4.);
 float row=mod(snap.x+snap.y,2.);
 vec2 v=row>.5?delta:vec2(4.-max(delta.x,delta.y),min(delta.x,delta.y));
 float lampDist=dot(v,v)+pow(max(.01,3.79-story),2.);
 float falloff=1./(1.+lampDist*.25);
 float pulse=.94+.048*sin(timeWard*2.+wardP.x*.18);
 float floorNo=floor((wardP.y+.05)/4.);
 float gloom=smoothstep(-.78,.6,cos((pos.x-pos.y)*.135+floorNo*1.7));
 float hue=sin(floorNo*1.31+pos.y*.027);
 float veil=1.-smoothstep(25.88,26.48,wall);

 float red=(1.-smoothstep(13.,19.,length(pos-vec2(0.,-96.))))*step(15.93,wardP.y)*step(wardP.y,19.91)*redLight;
 vec3 tint=mix(vec3(.83+.14*hue,.98,.93-.22*hue),vec3(.62,.052,.027),red);
 outgoingLight=outgoingLight*mix(.38+.54*veil,.08,red)+diffuseColor.rgb*tint*(.045+falloff*1.66*pulse)*(.44+.56*gloom)*(1.-.73*veil);
 outgoingLight*=1.-.31*exp(-max(0.,1.91-max(delta.x,delta.y))*6.)*(1.-step(.16,story))*wn.y;
 outgoingLight+=tint*wn.y*pow(max(0.,1.-v.x*.64),4.)*pow(max(0.,1.-v.y*.26),5.)*.055;
 `
     : `
 float dirt=1.-smoothstep(.04,2.5,wardP.y);
 outgoingLight*=1.-.34*dirt*crack*(1.-wn.y);
 float drift=.36+.64*smoothstep(-.8,.9,sin(pos.y*.18+timeWard*.031)+.5*sin(pos.x*.22+pos.y*.09));
 outgoingLight*=mix(vec3(.57,.63,.71),vec3(1.07,1.01,.96),drift);
 outgoingLight*=.62+.38*smoothstep(.0,24.,wardP.y+5.*wn.y);

 `
 }
 outgoingLight*=filmAO;
 #include <opaque_fragment>
 `,
        )
  }
  return m
}
export function courtLight(v, p, t) {
  const { key, rim, fill, renderer } = v.w,
    sm = renderer.shadowMap
  if (!v.previous) {
    const { enabled, type, autoUpdate, needsUpdate } = sm
    v.previous = { enabled, type, autoUpdate, needsUpdate }
  }
  Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
  const sky = 1 - T.MathUtils.smoothstep(Math.max(Math.abs(p.x - C), Math.abs(p.z - C)), 24, 32)
  key.target.position.set(p.x, p.baseY, p.z)
  key.position.copy(key.target.position).add(new T.Vector3(-73, 178, -51))
  key.color.setHex(0xffedd3)
  key.intensity = 1.09 + sky * (3.63 + 0.21 * Math.sin(t * 0.066))
  fill.color.setHex(0xdbe9ff)
  fill.groundColor.setHex(0xa39679)
  fill.intensity = 0.61 + 0.36 * sky
  rim.color.setHex(0xb0c6ca)
  rim.intensity = 0.14
  v.scene.environmentIntensity = 0.33 + 0.19 * sky
  v.clock.value = t
}
