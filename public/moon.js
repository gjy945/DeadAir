import * as T from './vendor/three.module.min.js'

// 直接读取摄影 HDR 原图，避免 PMREM 的最低粗糙度把月亮扩成一块过曝的圆斑。
// 用天空自身的纹理作透射层，月面、云边和地平线分别映射。
export function nightSky(sky, clouds, clock) {
  const material = new T.ShaderMaterial({
    uniforms: { panorama: { value: sky }, clouds: { value: clouds }, clock },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `
     varying vec3 heading;
     void main(){
       heading=position;
       vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
       gl_Position=clip.xyww;
     }`,
    fragmentShader: `
     varying vec3 heading;
     uniform sampler2D panorama,clouds;
     uniform float clock;
     void main(){
       vec3 v=normalize(heading);
       vec2 uv=vec2(fract(atan(v.z,v.x)*.15915494+.793),asin(v.y)*.31831+.5);
       vec3 radiance=texture2D(panorama,uv).rgb;
       float y=clamp(v.y,0.,1.);
       vec2 sheet=vec2(fract(uv.x+.23+.00052*clock),uv.y);
       vec3 bank=texture2D(clouds,sheet).rgb;
       float exposure=bank.g/(1.53-.89*sqrt(y));
       float puff=smoothstep(.74,1.85,exposure);
       float veil=smoothstep(.97,3.7,exposure);
       vec3 moonlight=.92*pow(radiance/(radiance+vec3(17.,14.,12.)),vec3(.52));
       vec3 c=moonlight*(.84-.61*veil)+vec3(.091,.124,.166)*puff;
       c=mix(vec3(.139,.179,.21),c,smoothstep(-.024,.096,v.y));
       gl_FragColor=vec4(c,1.);
     }`,
  })
  const sphere = new T.Mesh(new T.SphereGeometry(1, 48, 32), material)
  sphere.renderOrder = -99
  sphere.frustumCulled = false
  return sphere
}
