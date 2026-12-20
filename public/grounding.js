import * as T from './vendor/three.module.min.js'
import { fixture, footprint } from './placement.js'
import { tile } from './levels.js'

const liftCamera = `
varying vec3 roomPoint;
`
const depthUniform = `
uniform int waterPass;
varying vec3 roomPoint;
uniform sampler2D ceilingDepth, torchDepth;
uniform mat4 ceilingMatrix, torchMatrix;
uniform float keyPower, throwShadow;
uniform vec3 keyLamp;
float blocked(sampler2D atlas,mat4 vp,vec3 wp,float scale){
  vec4 p=vp*vec4(wp,1.);
  if(p.w<.04)return 0.;
  vec3 tc=.5*(p.xyz/p.w+1.);
  vec2 delta=abs(tc.xy-.5);
  float limit=max(delta.x,delta.y);
  if(limit>.493||tc.z<0.||tc.z>1.)return 0.;
  float slope=max(abs(dFdx(tc.z)),abs(dFdy(tc.z)));
  float bias=.00012+min(.0031,slope*2.);
  float shade=0.;
  for(int i=0;i<6;i++){
    float phi=float(i)*2.39996;
    vec2 uv=tc.xy+vec2(cos(phi),sin(phi))*scale*(1.+float(i)*.17);
    float ref=texture2D(atlas,uv).r;
    shade+=smoothstep(bias,bias+.00044,tc.z-ref);
  }
  return (1.-smoothstep(.37,.49,limit))*shade/6.;
}
`
const addShadow = `
float occlusionKey=0.;
float occlusionTorch=0.;
if(keyPower>.001){
  float inside=1.-smoothstep(1.9,8.3,length(roomPoint-keyLamp));
  occlusionKey=keyPower*inside*blocked(ceilingDepth,ceilingMatrix,roomPoint,.00144);
}
if(throwShadow>.001)occlusionTorch=blocked(torchDepth,torchMatrix,roomPoint,.00114);
vec3 bounced=max(vec3(0.),outgoingLight-totalEmissiveRadiance);
outgoingLight=totalEmissiveRadiance+bounced*(1.-.4*occlusionKey)*(1.-.53*occlusionTorch);
`

// 内建物理材质和房间着色器共用两张阴影深度图。阴影只衰减受照部分，保留灯泡的自发光。
export function receiveRoomLight(group, u, creature = -1) {
  group.traverse((node) => {
    const m = node.material
    if (!node.isMesh || !m?.isMeshStandardMaterial || m.userData.depthLinked) return
    const encode = m.onBeforeCompile
    m.userData.depthLinked = true
    m.customProgramCacheKey = () =>
      creature === 2 ? 'room.creature.mist' : creature >= 0 ? 'room.creature' : 'room.v5'
    m.onBeforeCompile = (shader, renderer) => {
      encode.call(m, shader, renderer)
      for (const k of [
        'waterPass',
        'ceilingMatrix',
        'ceilingDepth',
        'torchMatrix',
        'torchDepth',
        'keyPower',
        'throwShadow',
        'keyLamp',
      ])
        shader.uniforms[k] = u[k]
      shader.vertexShader =
        liftCamera +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
       #include <project_vertex>
       vec4 roomWorld=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         roomWorld=instanceMatrix*roomWorld;
       #endif
       roomPoint=(modelMatrix*roomWorld).xyz;
      `,
        )
      shader.fragmentShader =
        depthUniform +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          addShadow +
            (creature >= 0
              ? `
        // 触地点在同一束光下有更密的间接遮挡，潮湿空间的低雾沿视线累积。
        float rangeToLens=distance(roomPoint,cameraPosition);
        outgoingLight *= mix(.57,1.,smoothstep(-.015,.28,roomPoint.y));
        outgoingLight -= totalEmissiveRadiance * smoothstep(2.3,13.,rangeToLens)*.91;
        ${
          creature === 2
            ? `
          float veil=(1.-smoothstep(.08,.94,roomPoint.y))*(1.-exp(-.164*rangeToLens));
          outgoingLight=mix(outgoingLight,vec3(.055,.153,.147),veil*.86);
        `
            : ''
        }
        `
              : '') +
            `
        #include <opaque_fragment>
        // 和建筑共用光程。掠射时鞋底、泳梯底端的倒影贴在接触线上。
        if(waterPass==1){
          if(roomPoint.y<-.001) discard;
          gl_FragColor.a=max(.0,roomPoint.y)/max(.02,roomPoint.y-cameraPosition.y);
        }
        `,
        )
    }
  })
}

const shadowVS = `
varying vec2 q;
varying float attenuation;
void main(){
  vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*v;
  q=uv*2.-1.;
  attenuation=1.-smoothstep(8.,26.,-v.z);
}`
const shadowFS = `
varying vec2 q;
varying float attenuation;
void main(){
  float edge=length(max(abs(q)-vec2(.44,.283),vec2(0.)));
  float occlusion=exp(-7.3*edge*edge)*(1.-smoothstep(.54,.713,edge));
  gl_FragColor=vec4(.021,.018,.014,.43*occlusion*attenuation);
}`
const other = {
  B: [0.56, 1.05],
  R: [1.17, 0.71],
  T: [1.026, 0.479],
  O: [0.91, 0.87],
  K: [2.31, 1.07],
  A: [1.2, 0.434],
}
// 小件的软接触影跟随父节点隐藏、拾取和销毁，薄纸和标签无需参与手电深度图。
export function contactShade(parent, x, y, z, width, height, opacity, angle = 0, floor = false) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { opacity: { value: opacity } },
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 v;uniform float opacity;void main(){vec2 q=abs(v-.5)*2.;float d=length(max(q-vec2(.47,.52),0.));gl_FragColor=vec4(.073,.061,.039,opacity*(1.-smoothstep(.03,.47,d)));}',
    }),
  )
  mesh.position.set(x, y, z)
  mesh.rotation.set(floor ? -Math.PI / 2 : 0, angle, 0, 'YXZ')
  parent.add(mesh)
}
export class Grounding {
  constructor(world) {
    this.draw = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        vertexShader: shadowVS,
        fragmentShader: shadowFS,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      128,
    )
    this.draw.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.draw.count = 0
    this.draw.frustumCulled = false
    world.scene.add(this.draw)
    const map = world.map
    const at = new T.Object3D()
    this.sites = []
    if ([2, 9].includes(map.idx)) return
    for (const { i, j, s, x, z } of map.obstacles) {
      const k = fixture(map.episode === 11 ? 0 : map.idx, s, i, j)
      const w = k ? footprint(k) : other[s]
      if (!w || (s === 'K' && map.at(i - 1, j) === 'K') || (s === 'A' && i < map.core.w - 1)) continue
      const floor = s === 'K' ? 0.017 : 0.007
      at.position.set(x + (s === 'K' ? 1.3 : 0), floor, z)
      at.scale.set(2.56 * w[0] + 0.485, 2.75 * w[1] + 0.457, 1)
      at.rotation.x = -Math.PI / 2
      at.updateMatrix()
      this.sites.push({ x, z, mat: at.matrix.clone() })
    }
  }
  update(p) {
    const m = this.draw
    m.count = 0
    for (const a of this.sites) {
      if ((a.x - p.x) ** 2 + (a.z - p.z) ** 2 > 29 ** 2) continue
      m.setMatrixAt(m.count++, a.mat)
      if (m.count === 128) break
    }
    m.visible = !!m.count
    m.instanceMatrix.needsUpdate = true
  }
}

// 只去掉被连续实墙隔开的模型。近景始终保留，门片及小型杂物不参与这项剔除。
export function throughOpening(map, p, site, d2) {
  if (d2 < 60) return true
  const x = site.x - p.x,
    z = site.z - p.z,
    d = Math.sqrt(d2)
  const count = Math.ceil((d - 1.75) / 1.3)
  const sx = (z * 1.37) / d,
    sz = (-x * 1.37) / d
  let lanes = 7
  for (let k = 1; k < count && lanes; k++) {
    const u = k / count,
      ax = p.x + x * u,
      az = p.z + z * u
    if (lanes & 1 && map.at(tile(ax), tile(az)) === '#') lanes &= ~1
    if (lanes & 2 && map.at(tile(ax + sx), tile(az + sz)) === '#') lanes &= ~2
    if (lanes & 4 && map.at(tile(ax - sx), tile(az - sz)) === '#') lanes &= ~4
  }
  return !!lanes
}
