import { fileSlot } from './office.js'
import * as T from './vendor/three.module.min.js'

// The virtual eye is behind the glass. Project the four physical edges instead
// of the whole screen so leaning and crouching preserve the reflected sightline.
export function throughGlass(port, pane, eye, far) {
  pane.updateWorldMatrix(true, false)
  const local = port.position.copy(eye)
  pane.worldToLocal(local)
  const { x, y, z } = local
  if (z <= 0.01) return false
  local.z = -z
  pane.localToWorld(local)
  pane.getWorldQuaternion(port.quaternion)
  port.rotateY(Math.PI)
  const near = z + 0.006,
    k = near / z
  port.near = near
  port.far = far + z
  port.projectionMatrix.makePerspective(
    (x - 0.945) * k,
    (x + 0.945) * k,
    (0.905 - y) * k,
    (-0.905 - y) * k,
    near,
    port.far,
  )
  port.projectionMatrixInverse.copy(port.projectionMatrix).invert()
  port.updateMatrixWorld()
  return true
}

// The tracker includes fixtures in *all* resident chunks. A pane inside a
// hidden parent cannot contribute a pixel, including in the main camera.
export function visiblePane(pane) {
  for (let node = pane; node; node = node.parent) if (!node.visible) return false
  return true
}

export class OfficeGlass {
  constructor() {
    this.port = new T.PerspectiveCamera()
    this.active = new Map()
    this.frustum = new T.Frustum()
    this.vp = new T.Matrix4()
  }
  release(pane) {
    const { sheet, target } = this.active.get(pane)
    sheet.removeFromParent()
    sheet.geometry.dispose()
    sheet.material.dispose()
    if (target !== this.negative) target.dispose()
    this.active.delete(pane)
  }
  dispose() {
    for (const pane of this.active.keys()) this.release(pane)
    this.negative?.dispose()
    this.negative = null
  }
  create(pane, oxide) {
    const target = new T.WebGLRenderTarget(1280, 1226, { type: T.HalfFloatType })
    const sheet = new T.Mesh(
      new T.PlaneGeometry(1.89, 1.81),
      new T.ShaderMaterial({
        uniforms: { oxide: { value: oxide }, reflected: { value: target.texture } },
        vertexShader: `varying vec2 st;
      varying vec3 toEye;
      void main(){
        vec4 eye = modelViewMatrix*vec4(position,1.);
        st = vec2(1.-uv.x,uv.y);
        toEye = vec3(dot(-eye.xyz,normalMatrix*vec3(1.,0.,0.)), dot(-eye.xyz,normalMatrix*vec3(0.,1.,0.)),dot(-eye.xyz,normalMatrix*normal));
        gl_Position=projectionMatrix*eye;
      }`,
        fragmentShader: `uniform sampler2D reflected, oxide;
      varying vec2 st;
      varying vec3 toEye;
      void main(){
        float fresnel=pow(clamp(1.-normalize(toEye).z,0.,1.),5.);
        vec2 edges=min(st,1.-st);
        float seal=smoothstep(.0,.027,min(edges.x,edges.y));
        float film=texture2D(oxide,st*vec2(.61,.19)).g;
        float run=texture2D(oxide,st*vec2(1.38,.26)).r;
        float residue=smoothstep(.44,.8,.63*film+.37*run+.25*(1.-seal));
        vec3 room=texture2D(reflected,st).rgb;
        room=mix(room,vec3(.19,.18,.14),.19*residue);
        vec3 tint=mix(vec3(.54,.61,.59),vec3(.91),fresnel);
        gl_FragColor=vec4(vec3(.005,.009,.01)+room*tint*(.47+.53*seal),1.);
      }`,
      }),
    )
    sheet.position.z = 0.029
    sheet.visible = false
    pane.add(sheet)
    const entry = { sheet, target }
    this.active.set(pane, entry)
    return entry
  }
  render({ renderer, camera, tracked, own, scene, tex }, state) {
    const panes = tracked.filter(
      (r) =>
        r.pane &&
        r.blind.scale.y < 0.998 &&
        (r.o.kind === 'film' || state.opaque.includes(r.o.n)) &&
        visiblePane(r.pane),
    )
    // Detach the last exposed frame on acceptance. This copy stays on the
    // GPU; the live mirror gets its own target again on the next draw.
    if (state.film?.site === 1 && !this.negative) {
      for (const [pane, entry] of this.active)
        if (entry.registration && entry.sheet.visible) {
          this.negative = entry.target
          this.release(pane)
          break
        }
    }
    for (const [pane, { sheet }] of this.active) {
      sheet.visible = false
      if (!panes.some((r) => r.pane === pane)) this.release(pane)
    }
    if (!panes.length) return
    camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(
      this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const drawn = []
    const old = renderer.getRenderTarget(),
      dirty = renderer.shadowMap.needsUpdate
    const { suit, equipment } = own,
      held = equipment.visible,
      lamp = suit.lampBeam.visible
    try {
      for (const { pane, plates, crosshair } of panes) {
        pane.updateWorldMatrix(true, false)
        if (!this.frustum.intersectsObject(pane)) continue
        const entry = this.active.get(pane) ?? this.create(pane, tex.rusty_metal_04)
        entry.registration = !!plates
        const { sheet, target } = entry
        if (!throughGlass(this.port, sheet, camera.position, camera.far)) continue
        if (!drawn.length) {
          equipment.visible = false
          suit.reveal(true)
          suit.lampBeam.visible = !!suit.lampBeam.userData.held
          renderer.shadowMap.needsUpdate = false
        }
        drawn.push(sheet)
        renderer.setRenderTarget(target)
        const clue = crosshair ?? plates?.[fileSlot(state.nonce)]
        if (clue) clue.visible = true
        try {
          renderer.render(scene, this.port)
        } finally {
          if (clue) clue.visible = false
        }
      }
    } finally {
      if (drawn.length) {
        renderer.setRenderTarget(old)
        renderer.shadowMap.needsUpdate = dirty
        suit.reveal(false)
        suit.lampBeam.visible = lamp
        equipment.visible = held
        for (const sheet of drawn) sheet.visible = true
      }
    }
  }
}
