import * as T from './vendor/three.module.min.js'
import { place, origin } from './springs.js'
// Falling water follows a ballistic arc. Fast ribbons dissolve into the spray below.
export function cataracts(v) {
  const falls = new T.Group()
  v.root.add(falls)
  v.falls = falls
  for (const side of [-1, 1]) {
    const a = place(20.68, side * 1.27)
    const o = new T.Mesh(
      new T.PlaneGeometry(1, 1, 24, 60),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { mist: { value: v.maps['flint-arm'] }, t: v.clock, k: { value: side } },
        vertexShader: `
   varying vec2 st; uniform float k,t;
   void main(){
    st=uv;
    float u=1.-uv.y;
    vec3 p=vec3(position.x*(.59+u*.29),(.34+k*.16)-3.29*u*u, .28+1.34*u);
    p.x+=.052*sin(uv.y*8.+k*4.+t)*u;
    p.z+=.063*cos(position.x*16.+t+u*4.)+.028*sin((uv.x+t)*23.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
        fragmentShader: `
   uniform sampler2D mist;uniform float t;varying vec2 st;
   void main(){
    float stripe=texture2D(mist,vec2(st.x*.93,st.y*.093+t*.19)).r;
    float foam=texture2D(mist,vec2(st.x*.29,st.y*.32+t*.37)).g;
    float a=smoothstep(.0,.21,min(st.x,1.-st.x))*smoothstep(.0,.11,st.y);
    float stream=smoothstep(.19,1.,stripe*.51+foam*.62);
    gl_FragColor=vec4(mix(vec3(.32,.54,.59),vec3(.88,.98,1.),stream),a*(.11+.51*stream));
   }`,
      }),
    )
    o.position.set(a.x, 0, a.z)
    o.renderOrder = 3
    o.frustumCulled = false
    falls.add(o)
  }
  v.plumes = []
  for (const [d, dx, h, w, color] of [
    [17.3, 0, 0.64, 5.5, 0xcaeee6],
    [19.1, 1.19, 0.83, 1.7, 0xd6f6ff],
    [19.1, -1.21, 0.83, 1.7, 0xf7e0bd],
    [1350, 0.03, 0.75, 2.97, 0xffe3c6],
    [1584, 0, 0.28, 18, 0xadcbda],
    [1922, 0, 0.2, 27, 0xa1d9ed],
    [3248, 0.02, 0.94, 0.37, 0xfce8ce],
  ]) {
    const a = place(d, dx)
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: {
        t: v.clock,
        density: { value: 0.32 },
        vapor: { value: v.maps['flint-arm'] },
        color: { value: new T.Color(color) },
      },
      vertexShader: `varying vec2 st;void main(){st=uv;vec4 o=modelViewMatrix*vec4(0.,0.,0.,1.);o.xy+=position.xy;gl_Position=projectionMatrix*o;}`,
      fragmentShader: `uniform sampler2D vapor;uniform float density,t;uniform vec3 color;varying vec2 st;
    void main(){
      vec2 a=st+vec2(.027*t,-.088*t);
      float fog=texture2D(vapor,.27*a,3.).r*texture2D(vapor,st*.42+vec2(-.08*t,-.061*t),3.).g;
      fog*=.8+.2*sin(st.y*8.+sin(t*.67+st.x*13.));
      float edge=1.-smoothstep(.12,.51,length(st-.5));
      gl_FragColor=vec4(color,density*edge*smoothstep(.115,.76,fog));
    }`,
    })
    const mesh = new T.Mesh(new T.PlaneGeometry(w, d === 1350 ? 4 : w * 0.52), material)
    mesh.position.set(a.x, a.baseY + h + (d === 1350 ? 1.1 : w * 0.15), origin - d)
    mesh.renderOrder = 5
    v.root.add(mesh)
    v.plumes.push({ d, mesh })
  }
}
