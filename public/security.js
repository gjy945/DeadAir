import * as T from './vendor/three.module.min.js'
import { technician } from './technician.js'
import { clear, len } from './levels.js'

const vs = `
varying vec2 scan;
void main(){
  scan=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const phosphor = `
varying vec2 scan;
uniform float t,lit,cold;
uniform sampler2D tape;
float hash(vec2 u){return fract(52.982*fract(dot(u,vec2(.06711056,.00583715))));}
void main(){
 vec2 d=scan-.5;
 vec2 uv=scan+d*dot(d,d)*.18;
 float y=floor(uv.y*294.);
 float ph=dot(d,d);
 float shift=.0024*(hash(vec2(y,floor(t*21.)))-.5)+smoothstep(.93,1.,cos(y*.025-t*1.72))*.0018;
 uv.x+=shift;
 float v=dot(texture2D(tape,uv).rgb,vec3(.278,.607,.115));
 float pin=hash(gl_FragCoord.xy+floor(t*16.));
 float mono=pow(max(.0,v),.70)*1.61+.056;
 mono=mix(.06+.23*pin,mono,lit)*(.991-.168*sin(uv.y*899.));
 mono+=(pin-.487)*.12+.047*smoothstep(.94,1.,cos(uv.y*11.8+t*2.83));
 float hood=smoothstep(.49,.499,max(abs(uv.x-.5),abs(uv.y-.5)));
 vec3 outColor=mix(vec3(.769,.932,.805),vec3(.733,.873,1.),cold)*mono*(1.-.98*ph);
 gl_FragColor=vec4(mix(outColor,vec3(.017,.031,.028),hood),1.);
}`
export function crtSurface(world) {
  const g = new T.PlaneGeometry(0.586, 0.434, 24, 18)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i)
    p.setZ(i, 0.031 - 0.217 * x * x - 0.24 * y * y)
  }
  const glass = new T.ShaderMaterial({
    uniforms: {
      t: { value: 0 },
      lit: { value: 0 },
      cold: { value: world.map.idx === 4 ? 1 : 0 },
      tape: { value: world.circuit.target.texture },
    },
    vertexShader: vs,
    fragmentShader: phosphor,
  })
  const monitor = new T.Mesh(g, glass)
  // 取景器可见，监控镜头不可见，避免离屏渲染时读取正在写入的图像。
  monitor.layers.set(3)
  return monitor
}
export class Security {
  constructor(world, operatorId) {
    this.world = world
    this.target = new T.WebGLRenderTarget(384, 288, {
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      generateMipmaps: false,
    })
    this.camera = new T.PerspectiveCamera(74, 4 / 3, 0.066, 46)
    this.last = -1
    this.sid = -1
    this.pick = null
    this.views = 0
    world.camera.layers.enable(3)
    // 监控画面里的自身模型复用玩家已经在照射的手电，避免为同一支灯重复编译光源。
    this.body = technician(world.scene, '夜班', operatorId || 1, world.tex, world.glow)
    this.body.lampBeam.layers.set(3)
    this.body.root.visible = false
  }
  prime(p) {
    // 读带时先走一遍监控渲染通道。这样第一次看到屏幕时无需同步上传人物顶点和编译离屏程序。
    const w = this.world,
      rt = w.renderer,
      cam = this.camera
    const before = rt.getRenderTarget()
    const cold = { ...p, pitch: 0, yaw: 0, ready: true, light: true, id: p.id || 1 }
    cam.position.set(p.x + 0.38, w.env.h - 0.49, p.z - 1.89)
    cam.lookAt(p.x, 1.12, p.z)
    this.body.update(cold, cam, 0, 0.04)
    rt.setRenderTarget(this.target)
    rt.render(w.scene, cam)
    rt.setRenderTarget(before)
    this.body.root.visible = false
    this.body.update({ ...cold, ready: false }, cam, 0, 0.04)
  }
  offer(a, monitor, p, state, t) {
    const u = monitor.material.uniforms
    u.t.value = t
    u.lit.value = 0
    const dist = len(p, a)
    if (dist > 11 || dist >= (this.pick?.dist ?? 1000) || state.blackout > 0.1) return
    if ((p.x - a.x) * a.dx + (p.z - a.z) * a.dz < 0.03) return
    if (dist > 3 && !clear(this.world.map, p, a)) return
    const facing = -(a.x - p.x) * Math.sin(p.yaw) - (a.z - p.z) * Math.cos(p.yaw)
    if (facing < 0.28 * dist) return
    this.pick = { a, monitor, dist }
  }
  update(p, t, dt, opt) {
    const chosen = this.pick
    this.pick = null
    if (!chosen) return
    const { a, monitor, dist } = chosen
    monitor.material.uniforms.lit.value = 1
    const step = opt.quality < 0.8 ? 0.271 : dist > 6 ? 0.218 : 0.111
    if (this.sid === a.id && t >= this.last && t - this.last < step) return
    const w = this.world,
      cam = this.camera,
      renderer = w.renderer
    const delta = this.sid === a.id ? Math.min(0.184, t - this.last) : 0.2
    this.sid = a.id
    this.last = t
    cam.position.set(a.x + a.dx * 0.545 + a.dz * 0.147, w.env.h - 0.492, a.z + a.dz * 0.545 - a.dx * 0.147)
    cam.lookAt(a.x + a.dx * 2.49, 1.082, a.z + a.dz * 2.49)
    this.body.update(p, cam, t, Math.max(0.031, delta))
    const before = renderer.getRenderTarget()
    renderer.setRenderTarget(this.target)
    renderer.setClearColor(0x101716, 1)
    renderer.clear()
    renderer.render(w.scene, cam)
    renderer.setRenderTarget(before)
    this.body.root.visible = false
    this.views++
  }
  dispose() {
    this.target.dispose()
    this.world.camera.layers.disable(3)
  }
}
