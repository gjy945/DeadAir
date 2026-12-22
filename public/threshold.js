import * as T from './vendor/three.module.min.js'
import { layout } from './levels.js'
import { approaching, destination } from './transfer.js'

// 当前相机在洞口坐标系里的偏移，对应下一层入口处同样的偏移。
// 用洞口四边作离轴视锥，远端墙壁、物件和近景柱子按各自深度产生视差。
export function through(lens, spawn, offset, size, far) {
  const { x, y, z } = offset
  lens.position.set(spawn.x + x, (spawn.baseY || 0) + size.eye + y, spawn.z + z)
  lens.near = z + 0.005
  lens.far = far
  const k = lens.near / z
  lens.projectionMatrix.makePerspective(
    (-size.w * 0.5 - x) * k,
    (size.w * 0.5 - x) * k,
    (size.h * 0.5 - y) * k,
    (-size.h * 0.5 - y) * k,
    lens.near,
    far,
  )
  lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
  lens.updateMatrixWorld()
}

function aperture(w) {
  const m = w.map,
    o = m.hatch || m.exit,
    seam = m.episode === 0
  let w2 = 1.06,
    h = 0.425,
    eye = 1.64,
    outset = 0.244,
    shape = 0
  if (seam) {
    w2 = 1.16
    h = 2.83
    eye = 1.52
    outset = -0.093
    shape = 1
  }
  if (m.shaft) {
    w2 = 1.62
    h = 0.604
    eye = 1.78
    outset = 0.039
    shape = 0
  }
  if (m.l.springs || m.l.garden || m.l.karst || m.l.deep || m.l.island || m.l.coast || m.l.outdoor || m.l.highway || m.l.farmland || m.l.town || m.l.city || m.l.airport || m.l.desert || m.l.aerie || m.l.summit) {
    w2 = 4.8
    h = 3.6
    eye = 1.7
    outset = -0.04
    shape = 2
  }
  if (m.l.sewer) {
    w2 = 1.65
    h = 2.32
    eye = 1.17
    outset = .08
    shape = 2
  }
  if (m.l.court) {
    w2 = 2.6
    h = 2.7
    eye = 1.84
    outset = 0.48
    shape = 2
  }
  if (m.hatch) {
    w2 = 1.37
    h = 1.47
    eye = 1.32
    shape = 3
  }
  const frame = new T.Object3D()
  frame.position.set(o.x, (o.baseY || 0) + eye, o.z)
  frame.rotation.y = o.rot || 0
  frame.translateZ(outset)
  if (m.hatch) {
    frame.position.set(o.x, 0.756, o.z)
    frame.rotation.set(-Math.PI / 2, 0, 0)
  }
  frame.updateMatrixWorld()
  const plane = new T.Matrix4().copy(frame.matrixWorld).invert()
  const uniforms = {
    view: { value: null },
    reflection: { value: null },
    dust: { value: w.tex.rusty_metal_04 },
    fade: { value: 0 },
    plane: { value: plane },
    span: { value: new T.Vector2(w2, h) },
    mode: { value: shape },
    halfGap: { value: m.shaft ? 0.56 : 0.362 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: shape === 2,
    depthWrite: shape !== 2,
    vertexShader: `
    uniform mat4 plane;
    uniform vec2 span;
    varying vec2 st;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      st=(plane*p).xy/span+.5;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
    fragmentShader: `
    uniform int mode;
    uniform float fade,halfGap;
    uniform sampler2D view,dust,reflection;
    uniform vec2 span;
    varying vec2 st;
    void main(){
      vec2 local=(st-.5)*span;
      vec2 edge=min(st,1.-st);
      float opacity=1.;
      vec2 uv=st;
      float light=1.;
      vec3 reflected=vec3(0.);
      if(mode==0){
        float width=halfGap>.5?.24:.145;
        float gap=width-abs(abs(local.x)-halfGap);
        if(gap<.0) discard;
        float fog=texture2D(dust,local*vec2(1.64,.79)).g;
        float scale=texture2D(dust,local*vec2(4.2,1.85)).r;
        float haze=smoothstep(.21,.65,fog*.71+scale*.43);
        uv+=vec2(.003,.009)*(fog-.4);
        // 透射与反射使用同一块玻璃的微弱折射扰动，靠近压条的积灰会散射亮部。
        float rim=1.-smoothstep(.0,.04,min(gap,edge.y*span.y));
        vec3 room=textureLod(reflection,vec2(1.-uv.x,uv.y),.58+1.84*haze+rim).rgb;
        reflected=room*(.138+.19*haze+.18*rim);
        light*=1.-.18*haze;
        light*=(.81+.45*fog)*(.64+.36*smoothstep(.0,.021,min(gap,edge.y*span.y)));
      }else if(mode==2){
        float fog=texture2D(dust,st+st.y*.15).r;
        opacity=fade*smoothstep(.02,.37,min(edge.x,edge.y)*(.88+fog))*.91;
      }else if(mode==3){
        light=.38+.56*smoothstep(.0,.21,min(edge.x,edge.y));
      }
      vec3 rgb=texture2D(view,uv).rgb;
      gl_FragColor=vec4(mix(vec3(.027,.031,.029),rgb*light+reflected,fade),opacity);
    }`,
  })
  let pane
  if (seam) {
    pane = w.tear
    if (!pane) throw Error('缺少黄厅墙缝')
    pane.material.dispose()
    pane.material = material
    pane.frustumCulled = false
  } else {
    pane = new T.Mesh(new T.PlaneGeometry(w2, h), material)
    pane.position.copy(frame.position)
    pane.quaternion.copy(frame.quaternion)
    w.scene.add(pane)
  }
  pane.visible = seam
  const bounds = new T.Sphere(frame.position, Math.hypot(w2, h) * 0.5)
  const reflectedFrame = frame.matrixWorld.clone().multiply(new T.Matrix4().makeRotationY(Math.PI))
  return { plane, pane, uniforms, bounds, reflectedFrame, size: { w: w2, h, eye }, shape }
}

export class Threshold {
  constructor(w, continuous, actorId) {
    this.world = w
    this.id = destination(w.map.episode, continuous)
    this.actorId = actorId
    this.camera = new T.PerspectiveCamera()
    this.eye = new T.Vector3()
    this.last = -Infinity
    this.frustum = new T.Frustum()
    this.clip = new T.Matrix4()
    this.virtualEye = new T.Vector3()
  }
  layout() {
    if (!this.map) {
      this.map = layout(this.id)
      this.map.setStage(-1)
    }
    return this.map
  }
  prepare() {
    if (this.ready || this.id == null || this.closed) return this.ready
    const w = this.world
    this.ready = (async () => {
      // 让当前帧先提交，尤其是最后一个开关按下的那一帧。
      await new Promise((resolve) =>
        globalThis.requestIdleCallback
          ? requestIdleCallback(resolve, { timeout: 300 })
          : setTimeout(resolve, 0),
      )
      if (this.closed) return null
      const next = (this.next = new w.constructor(w.renderer.domElement, w))
      const m = this.layout()
      await next.load(m, { ...m.spawn, id: this.actorId })
      if (this.closed) return null
      this.loaded = true
      return next
    })().catch((e) => {
      if (!this.closed) console.warn('下一层预读失败，切出时重新载入', e)
      this.next?.retire()
      this.next = null
      this.map = null
      return null
    })
    return this.ready
  }
  frame(s, t, visitor) {
    const w = this.world
    if (this.id == null || this.closed) return
    w.u.entryLight.value.w = 0
    if (!approaching(w.map, s)) {
      if (this.slot) {
        this.slot.uniforms.fade.value = 0
        this.slot.pane.visible = this.slot.shape === 1
      }
      return
    }
    this.prepare()
    if (!this.loaded) return
    const slot = (this.slot ??= aperture(w))
    const { plane, pane, size, uniforms, shape } = slot
    const eye = this.eye.copy(w.camera.position).applyMatrix4(plane)
    const d = eye.length()
    w.camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(
      this.clip.multiplyMatrices(w.camera.projectionMatrix, w.camera.matrixWorldInverse),
    )
    const show =
      eye.z > 0.022 && d < 22 && (shape === 0 || s.open) && this.frustum.intersectsSphere(slot.bounds)
    if (shape !== 1) pane.visible = show
    if (!show) {
      uniforms.fade.value = 0
      this.last = -Infinity
      return
    }
    const next = this.next
    uniforms.fade.value = (s.open ? 1 : 0.53) * Math.min(1, (22 - d) / 4)
    if (shape === 0 || shape === 1) {
      const tint = next.env.hue ?? (next.map.shaft ? [0.92, 0.68, 0.35] : [0.35, 0.54, 0.77])
      w.u.entryPlane.value.copy(plane)
      w.u.entryLight.value.set(...tint, uniforms.fade.value * (shape === 1 ? (s.open ? 2 : 0) : 1))
    }
    // 双扇门的两个窗共享同一个视锥，横向探头时立柱连续穿过两扇窗。
    if (t >= this.last && t - this.last < (d > 8 ? 0.125 : 1 / 60)) return
    this.last = t
    if (!this.target) {
      const scale = (w.cinema ? 1024 : 768) / Math.max(size.w, size.h)
      this.target = new T.WebGLRenderTarget(Math.round(size.w * scale), Math.round(size.h * scale))
      uniforms.view.value = this.target.texture
      if (shape === 0) {
        this.reflection = new T.WebGLRenderTarget(512, Math.round((512 * size.h) / size.w), {
          generateMipmaps: true,
          minFilter: T.LinearMipmapLinearFilter,
        })
        uniforms.reflection.value = this.reflection.texture
      }
    }
    through(this.camera, next.map.spawn, eye, size, next.camera.far)
    next.renderEntrance(this.camera, this.target, t, visitor)
    if (this.reflection) this.reflect(slot)
  }
  reflect(slot) {
    // 在玻璃背面放置镜像相机，近裁面略过门板。镜中玩家使用完整身体。
    const w = this.world,
      { renderer, own } = w
    const eye = this.virtualEye.copy(this.eye)
    eye.x = -eye.x
    const lens = this.camera
    through(lens, { x: 0, z: 0 }, eye, { ...slot.size, eye: 0 }, w.camera.far)
    lens.applyMatrix4(slot.reflectedFrame)
    lens.updateMatrixWorld()
    const previous = renderer.getRenderTarget()
    const held = own.equipment.visible,
      shade = own.suit.shadow.visible
    try {
      slot.pane.visible = false
      own.equipment.visible = false
      own.suit.reveal(true)
      own.suit.shadow.visible = false
      renderer.setRenderTarget(this.reflection)
      renderer.render(w.scene, lens)
    } finally {
      lens.quaternion.identity()
      own.suit.reveal(false)
      own.suit.shadow.visible = shade
      own.equipment.visible = held
      slot.pane.visible = true
      renderer.setRenderTarget(previous)
    }
  }
  async take(id) {
    if (id !== this.id || !this.ready || this.closed) return null
    const next = await this.ready
    if (!next || this.closed) return null
    this.next = null
    this.closed = true
    this.releaseTargets()
    return next
  }
  dispose() {
    this.closed = true
    if (this.next) {
      this.next.ticket++
      this.next.retire()
      this.next = null
    }
    this.releaseTargets()
  }
  releaseTargets() {
    this.target?.dispose()
    this.reflection?.dispose()
    this.target = this.reflection = null
  }
}
