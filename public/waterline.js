import * as T from './vendor/three.module.min.js'
import { Footing } from './footing.js'
import { waterDepth } from './features.js'

// 步点按位移累计。脚悬在水面上时只在重新入水的一刻产生水花。
export class Wakes {
  steps = new Footing()
  records = new Map()
  last = -Infinity
  constructor(rings) {
    this.rings = rings
  }
  begin(t) {
    if (t < this.last) {
      this.steps.tracks.clear()
      this.records.clear()
      for (const a of this.rings) a.z = -10
    }
    this.last = t
    for (const [id, v] of this.records)
      if (t - v.time > 0.45) {
        this.records.delete(id)
        this.steps.tracks.delete(id)
      }
  }
  sample(q, t, surfaceY = 0) {
    if (!q.ready || q.baseY || q.down || q.out || q.hidden != null || q.concealed) {
      this.steps.tracks.delete(q.id)
      this.records.delete(q.id)
      return
    }
    const prev = this.records.get(q.id)
    const next = this.steps.sample(q, t)
    const height = (q.lift || 0) - waterDepth(q.x, q.z) - surfaceY
    const landing = prev && prev.height > 0 && height <= 0 && Math.hypot(q.x - prev.x, q.z - prev.z) < 1.15
    const side = next ? -(prev?.side || 1) : prev?.side || 1
    this.records.set(q.id, { time: t, height, side, x: q.x, z: q.z })
    if (!landing && !next) return
    const strength = landing ? 1.44 : q.gait === 3 ? 1 : q.gait === 2 ? 0.66 : 0.35
    const offset = landing ? 0 : 0.138 * side
    const x = q.x + offset * Math.cos(q.yaw),
      z = q.z - offset * Math.sin(q.yaw)
    this.rings.unshift(this.rings.pop().set(x, z, t, side * strength))
  }
}

// 水下只画落水的躯干和四肢。对每个蒙皮顶点按空气与水的折射率求视深。
// 画面法线产生的剩余小偏折留给水面处理，避免把水线两侧各拉开一条缝。
const vs = `
uniform float surfaceY;
varying vec3 submerged;
varying vec3 fabric;
varying vec3 facing;
#include <common>
#include <skinning_pars_vertex>
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec3 actual=(modelMatrix*vec4(transformed,1.)).xyz;
  submerged=actual;
  submerged.y-=surfaceY;
  facing=normalize(mat3(modelMatrix)*objectNormal);
  fabric=color.rgb;
  float radius=length(cameraPosition.xz-actual.xz);
  float depth=max(.0,-submerged.y);
  float virtualDepth=depth*.7502;
  for(int i=0;i<4;i++){
    float tangent=radius/max(.06,cameraPosition.y-surfaceY+virtualDepth);
    virtualDepth=depth*.7502*inversesqrt(1.+.4372*tangent*tangent);
  }
  actual.y=max(surfaceY,actual.y)-virtualDepth;
  gl_Position=projectionMatrix*viewMatrix*vec4(actual,1.);
}`
const fs = `
varying vec3 submerged;
varying vec3 fabric;
varying vec3 facing;
uniform float clock;
void main(){
  if(submerged.y>.001)discard;
  vec3 n=normalize(facing);
  vec2 p=submerged.xz+submerged.y*.43;
  float caustic=sin(13.2*p.x+clock)+sin(9.4*p.y-1.21*clock)+cos(p.y*7.2+p.x*4.3);
  float beam=.51+.53*max(0.,dot(n,vec3(.58,.79,.19)))+.36*exp(-abs(caustic)*7.);
  float h=clamp(-submerged.y,.0,.99);
  vec3 dye=pow(max(fabric,vec3(.0002)),vec3(.455))*beam;
  vec3 path=exp(-h*vec3(3.86,1.66,1.19));
  gl_FragColor=vec4(dye*path+vec3(.071,.321,.342)*(1.-path),.25+.75*h);
}`

export class PoolPass {
  constructor({ scene, u }) {
    this.scene = scene
    this.u = u
    this.wakes = new Wakes(u.wake.value)
    this.camera = new T.PerspectiveCamera()
    this.clear = new T.Color()
    this.material = new T.ShaderMaterial({
      vertexShader: vs,
      fragmentShader: fs,
      uniforms: { clock: u.clock, surfaceY: u.surfaceY },
      vertexColors: true,
    })
    this.material.defaultAttributeValues.color = [0.073, 0.078, 0.069]
    this.drops = createSplashes(scene)
  }
  include(actor) {
    actor.root.traverse((n) => {
      if (n.isMesh && n.material?.isMeshStandardMaterial && !n.material.transparent) n.layers.enable(7)
    })
    if (actor.shadow) actor.shadow.visible = false
  }
  configure(ultra, cinema) {
    this.u.submerged.value = null
    if (!ultra) {
      this.target?.dispose()
      this.target = null
      return
    }
    const width = cinema ? 1920 : 1152
    if (!this.target) this.target = new T.WebGLRenderTarget(width, (width * 9) / 16)
    else this.target.setSize(width, (width * 9) / 16)
  }
  update(players, t) {
    this.wakes.begin(t)
    for (const q of players) this.wakes.sample(q, t, this.u.surfaceY.value)
    this.drops(this.wakes.rings, t, this.u.surfaceY.value)
  }
  render(renderer, cam) {
    if (!this.target) return
    const { scene, camera, u } = this
    const bg = scene.background,
      override = scene.overrideMaterial
    const previous = renderer.getRenderTarget(),
      alpha = renderer.getClearAlpha()
    renderer.getClearColor(this.clear)
    camera.copy(cam)
    camera.layers.set(7)
    camera.updateMatrixWorld()
    u.submergedVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    try {
      scene.background = null
      scene.overrideMaterial = this.material
      renderer.setClearColor(0, 0)
      renderer.setRenderTarget(this.target)
      renderer.render(scene, camera)
      u.submerged.value = this.target.texture
    } finally {
      renderer.setRenderTarget(previous)
      renderer.setClearColor(this.clear, alpha)
      scene.background = bg
      scene.overrideMaterial = override
    }
  }
  dispose() {
    this.target?.dispose()
    this.material.dispose()
  }
}

function createSplashes(scene) {
  // 弹道水珠的速度决定长轴。离水后受重力减速并回落，全部复用一个实例批次。
  const burst = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 5),
    new T.MeshStandardMaterial({
      color: 0x76a295,
      metalness: 0.23,
      roughness: 0.076,
      envMapIntensity: 2.1,
      transparent: true,
      opacity: 0.67,
      depthWrite: false,
    }),
    12 * 22,
  )
  burst.count = 0
  burst.frustumCulled = false
  const dot = new T.Object3D(),
    axis = new T.Vector3(0, 1, 0),
    velocity = new T.Vector3()
  scene.add(burst)
  return (rings, t, surfaceY) => {
    let count = 0
    for (const wave of rings) {
      const age = t - wave.z
      if (age < 0 || age > 0.64) continue
      const impact = Math.abs(wave.w)
      for (let j = 0; j < Math.floor(impact * 15); j++) {
        const angle = j * 2.39996 + wave.z
        const initial = impact * (1.43 + 0.64 * Math.cos(j * 8.19))
        const y = age * (initial - 4.905 * age)
        if (y < 0.002) continue
        const speed = 0.4 + impact * (0.39 + 0.36 * Math.cos(j * 13.14))
        const r = 0.063 + age * speed
        const c = Math.cos(angle),
          s = Math.sin(angle)
        velocity.set(c * speed, initial - 9.81 * age, s * speed)
        const size = 0.003 + 0.0021 * Math.sin(j * 3.82)
        dot.position.set(wave.x + c * r, y + surfaceY, wave.y + s * r)
        dot.scale.set(size, size * (1 + velocity.length() * 0.98), size)
        dot.quaternion.setFromUnitVectors(axis, velocity.normalize())
        dot.updateMatrix()
        burst.setMatrixAt(count++, dot.matrix)
      }
    }
    burst.visible = count > 0
    burst.count = count
    if (count) burst.instanceMatrix.needsUpdate = true
  }
}
