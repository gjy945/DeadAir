import * as T from './vendor/three.module.min.js'
import { C, surface, floorY } from './deep.js'
// Both sheets sample the engine's live reflection buffer, with waves measured in world space.
export function flood(v) {
  const u = v.w.u
  v.hulls = { value: v.boats.map(() => new T.Vector4()) }
  v.floors = []
  for (const room of [false, true]) {
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: room,
      depthWrite: !room,
      uniforms: {
        hulls: v.hulls,
        mirrorVP: u.mirrorVP,
        reflected: u.mirrorTex,
        wet: u.wet,
        clock: v.clock,
        room: { value: +room },
        ripples: { value: v.maps['concrete-n'] },
        mist: v.air,
      },
      vertexShader: `varying vec3 wp;varying vec4 proj;uniform float clock,room;uniform mat4 mirrorVP;
   void main(){
    wp=(modelMatrix*vec4(position,1.)).xyz;
    proj=mirrorVP*vec4(wp,1.);
    vec2 p=wp.xz;
    float h=.051*sin(p.x*.77+p.y*.56+clock*1.36)+.067*cos(p.y*.29-p.x*.64-clock*1.13)+.027*sin(p.y*1.12+p.x*.23-clock*1.95);
    wp.y+=h*(1.-room)*exp(-.002*length(wp-cameraPosition));
    gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`,
      fragmentShader: `varying vec3 wp;varying vec4 proj;uniform sampler2D reflected,ripples;uniform float clock,room,wet;uniform vec3 mist;uniform vec4 hulls[4];
   void main(){
    vec3 viewDir=normalize(cameraPosition-wp);
    float d=length(cameraPosition-wp);
    vec2 p=wp.xz;
    if(room<.5&&cameraPosition.y>wp.y){
     for(int i=0;i<4;i++){
      vec4 boat=hulls[i];
      vec2 delta=wp.xz-boat.xy;
      vec2 local=vec2(dot(delta,boat.zw),dot(delta,vec2(-boat.w,boat.z)));
      float width=.694-.212*pow(max(0.,-local.y*.53),3.);
      if(abs(local.x)<width&&abs(local.y)<1.91)discard;
     }
    }
    vec2 wave=texture2D(ripples,p*.093+vec2(.019,-.031)*clock).rg+texture2D(ripples,p.yx*.19+clock*.013).gr-1.;
    vec3 n=normalize(cross(dFdx(wp),dFdy(wp))+vec3(0.,.0000001,0.));
    n=normalize(n+vec3(wave.x,0.,wave.y)*mix(.54,.11,room));
    vec2 uv=.5+.5*proj.xy/max(.01,proj.w)+n.xz*vec2(.104,.53);
    float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
    vec3 image=mix(mist,texture2D(reflected,uv).rgb,smoothstep(.001,.064,edge)*step(.01,wet));
    float f=pow(1.-clamp(dot(n,viewDir),0.,1.),3.);
    vec3 R=reflect(-viewDir,n);
    float foam=smoothstep(.041,.31,length(wave))*.34;
    vec3 sea=mix(vec3(.019,.098,.116)+foam*vec3(.32,.53,.54),image,.19+.61*f);
    sea+=vec3(.48,.79,.76)*pow(max(0.,dot(R,normalize(vec3(.55,.21,-.9)))),180.);
    if(cameraPosition.y<wp.y)sea=mix(vec3(.061,.132,.153),vec3(.34,.66,.67),max(0.,-n.y)*.57+.24*wave.x);
    if(room>.5)sea=mix(vec3(.12,.17,.17),image,.83);
    gl_FragColor=vec4(mix(sea,mist,smoothstep(10.,room>.5?60.:274.,d)),room>.5?.21+.68*f:1.);
   }`,
    })
    const g = room ? new T.PlaneGeometry(9.77, 8.77) : new T.PlaneGeometry(2160, 2160, 1080, 1080)
    g.rotateX(-Math.PI / 2)
    const m = new T.Mesh(g, mat)
    m.position.set(C, room ? floorY + 0.042 : surface, C + (room ? 4.35 : 0))
    v.root.add(m)
    v.floors.push(m)
  }
}
// Marine snow drifts in a wrapped volume; points fade before leaving the box.
export function suspended(v) {
  let seed = 725
  const r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const g = new T.BufferGeometry()
  g.setAttribute(
    'position',
    new T.BufferAttribute(
      Float32Array.from({ length: 5600 * 3 }, () => r() * 62),
      3,
    ),
  )
  const mat = new T.ShaderMaterial({
    uniforms: { clock: v.clock },
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `uniform float clock;varying float light;void main(){
 vec3 drift=vec3(.67*sin(position.z+clock*.41),-clock*(.07+.11*fract(position.x)),.36*cos(position.x+clock*.5));
 vec3 q=mod(position-cameraPosition+drift,62.)-31.;
 float d=length(q);
 light=(1.-smoothstep(12.,30.,d))*smoothstep(.27,1.56,d)*(.11+.52*fract(position.z));
 gl_PointSize=clamp(18./max(1.,d),1.,6.);
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*q,1.);
 }`,
    fragmentShader: `varying float light;void main(){gl_FragColor=vec4(.59,.83,.86,light*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5))));}`,
  })
  v.snow = new T.Points(g, mat)
  v.snow.frustumCulled = false
  v.root.add(v.snow)
}
