import * as T from './vendor/three.module.min.js'
import { lightRay } from './desert-landscape.js'

// The solar azimuth of each panorama is matched before the two skies are mixed.
export function daylight(v, skies) {
  v.sun = skies.map(lightRay)
  v.solar = { value: new T.Vector3() }
  v.turn = { value: new T.Vector2() }
  v.scene.environment = skies[0]
  v.scene.fog = new T.FogExp2(0xc8dfec, 0.00162)
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 64, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        bright: { value: skies[0] },
        amber: { value: skies[1] },
        solar: v.solar,
        turn: v.turn,
        clock: v.clock,
        air: v.air,
      },
      vertexShader:
        'varying vec3 dir;void main(){dir=position;vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=q.xyww;}',
      fragmentShader: `
 varying vec3 dir;
 uniform vec3 solar,air;
 uniform vec2 turn;
 uniform float clock;
 uniform sampler2D bright,amber;
 float hash(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);
 }
 float fogNoise(vec3 p){
 vec3 b=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 vec3 e=vec3(1.,0.,0.);
 return mix(mix(mix(hash(b),hash(b+e.xyy),u.x),mix(hash(b+e.yxy),hash(b+e.xxy),u.x),u.y),
 mix(mix(hash(b+e.yyx),hash(b+e.xyx),u.x),mix(hash(b+e.yxx),hash(b+1.),u.x),u.y),u.z);
 }
 float banks(vec3 w){
 vec3 uv=w*vec3(.014,.021,.014);
 uv.x-=clock*.016;
 float macro=fogNoise(uv);
 float n=macro*.66+fogNoise(uv*2.4+29.)*.26+fogNoise(uv*5.3)*.095+fogNoise(uv*12.1)*.055+fogNoise(uv*29.6)*.034;
 return (n-.495)*3.65-abs(w.y-27.)*.0127;
 }
 void main(){
 vec3 ray=normalize(dir);
 float u=.5+atan(ray.z,ray.x)*.15915494;
 float v=.5+asin(max(0.,ray.y))*.31830989;
 vec3 sky=mix(texture2D(bright,vec2(fract(u+turn.x),v)).rgb,texture2D(amber,vec2(fract(u+turn.y),v)).rgb,air.x);
 sky=pow(sky/(sky+vec3(.83)),vec3(.48));
 float glow=pow(max(0.,dot(ray,solar)),8.);
 vec3 haze=mix(vec3(.79,.858,.903),vec3(.925,.788,.605),air.x)+.1*glow;
 sky=mix(haze,sky,smoothstep(-.018,.255,ray.y));
 if(ray.y<.022){
 float reach=max(.05,-ray.y);
 float d=max(0.,(cameraPosition.y-97.)/reach);
 float stepSize=min(29.,4.3/reach);
 d+=stepSize*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float transmission=1.;
 vec3 sum=vec3(0.);
 for(int k=0;k<36;k++){
 vec3 w=cameraPosition+ray*d;
 float body=banks(w);
 if(body>0.){
 float sun=clamp(.52+(body-banks(w+solar*16.))*1.6,0.,1.);
 vec3 mist=mix(vec3(.29,.4,.53),vec3(1.,.982,.94),sun);
 mist=mix(mist,haze,smoothstep(210.,1280.,d));
 float a=1.-exp(-stepSize*.17*body);
 sum+=transmission*a*mist;transmission*=1.-a;
 }
 if(transmission<.025||d>1500.)break;
 d+=stepSize;
 }
 sky=mix(sky,sum+transmission*mix(vec3(.24,.415,.515),haze,.27+air.x*.21),1.-smoothstep(-.16,.022,ray.y));
 }
 gl_FragColor=vec4(sky,1.);
 }`,
    }),
  )
  sky.frustumCulled = false
  v.root.add(sky)
}
export function lightFrame(v, p, t) {
  const { key, rim, fill, renderer } = v.w,
    sm = renderer.shadowMap
  if (!v.previous) {
    const { enabled, type, autoUpdate, needsUpdate } = sm
    v.previous = { enabled, type, autoUpdate, needsUpdate }
  }
  Object.assign(sm, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true })
  const angle = t * 0.0068 - 1.03,
    warm = 0.49 + 0.4 * Math.cos(t * 0.0082 - 0.55)
  const alt = 0.82 - warm * 0.64
  const solar = v.solar.value.set(
    Math.cos(angle) * Math.cos(alt),
    Math.sin(alt),
    Math.sin(angle) * Math.cos(alt),
  )
  v.clock.value = t
  v.air.value.set(warm, 0, 0)
  v.turn.value.set(...v.sun.map((a) => (Math.atan2(a.z, a.x) - angle) / (Math.PI * 2)))
  v.scene.environmentRotation.y = v.turn.value.x * Math.PI * 2
  v.scene.environmentIntensity = 0.33
  v.scene.fog.color.setRGB(0.59 + warm * 0.16, 0.713 - warm * 0.05, 0.816 - warm * 0.29)
  key.target.position.set(p.x, p.baseY + (p.lift || 0), p.z)
  key.position.copy(key.target.position).addScaledVector(solar, 209)
  key.color.setRGB(1, 0.945 - 0.218 * warm, 0.855 - 0.414 * warm)
  key.intensity = 3.66 - 0.76 * warm
  fill.color.setHex(0xc6e2ff)
  fill.groundColor.setHex(0xb8a992)
  fill.intensity = 0.76
  rim.color.setHex(0xffe0ba)
  rim.intensity = 0.21
}
