import * as T from './vendor/three.module.min.js'
import { rips, shoals, stations } from './deep.js'

// Particles follow the same current as the simulation. The point shader
// shades gas rims on the way up, but uses soft silt for the horizontal rips.
export function currents(v) {
  for (const a of shoals) {
    const t = a.n * 9 + a.i
    v.prop(a.i === 3 ? 'rock-outcrop' : 'reef-rock-large', a, a.r * 2.37, 0, -2.26, 0, t, true).scale.y *=
      0.86
    v.prop('reef-rocks', a, 6.8, 2, -0.83, 1, t, true)
    if (a.i % 2) v.prop('wooden-barrel', a, 1.54, 4, 0.55, -2, t).rotation.z = 1.2
    else v.prop('steam-pipe-run', a, 6, 1, 0.81, 0, t, true).rotation.z = -0.3
  }
  let seed = 7701
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(Float32Array.from({ length: 4200 * 3 }, random), 3))
  g.boundingSphere = new T.Sphere(new T.Vector3(), 43)
  for (const a of [...rips, { ...stations[14], kind: 'air' }]) {
    const gas = a.kind === 'air',
      k = a.kind
    const drift = new T.Vector3(k === 'west' ? -1 : k === 'east' ? 1 : 0, gas ? 1 : k === 'down' ? -1 : 0, 0)
    const m = new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { clock: v.clock, drift: { value: drift }, gas: { value: +gas } },
      vertexShader: `uniform float gas,clock;uniform vec3 drift;varying float opacity;
    void main(){
      float u=fract(position.x+clock*(.043+.019*position.y));
      float phase=position.y*6.283+clock*.26;
      vec3 across=vec3(drift.y,-drift.x,0.);
      float r=sqrt(position.z)*(gas>.5?10.:20.);
      vec3 off=r*(across*cos(phase)+vec3(0.,0.,sin(phase)))+drift*54.*(u-.5);
      off+=across*1.2*sin(3.*u+clock*.32);
      vec4 p=modelViewMatrix*vec4(off,1.);
      gl_Position=projectionMatrix*p;
      opacity=sin(u*3.14159)*(1.-smoothstep(18.,63.,-p.z))*(.18+.51*position.x);
      gl_PointSize=clamp((gas>.5?79.:28.)/max(1.,-p.z),1.,27.);
    }`,
      fragmentShader: `uniform float gas;varying float opacity;
    void main(){
      float r=length(gl_PointCoord-.5);
      float disk=1.-smoothstep(.28,.5,r);
      float glow=mix(.4,smoothstep(.21,.4,r)+.14,gas);
      gl_FragColor=vec4(.52,.8,.88,disk*glow*opacity);
    }`,
    })
    const points = new T.Points(g, m)
    points.position.set(a.x, a.baseY, a.z)
    v.root.add(points)
    const o = v.prop(
      gas ? 'steam-pipe-run' : 'ship-anchor',
      a,
      gas ? 8 : 4.6,
      4,
      gas ? -21 : -8,
      -4,
      1.19,
      true,
    )
    o.rotation.z = gas ? 0.22 : -1.12
  }
}
