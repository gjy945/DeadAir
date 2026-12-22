import * as T from './vendor/three.module.min.js'
import { C, floorY } from './deep.js'

// The ceiling and the wall share a doorway. Off-axis projection preserves
// parallax as the player leans across it, including the boats and other divers.
export function doorway(view) {
  const target = new T.WebGLRenderTarget(1152, 1620)
  const sheet = new T.Mesh(
    new T.PlaneGeometry(2.13, 2.95),
    new T.ShaderMaterial({
      uniforms: { image: { value: target.texture } },
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,st);}`,
    }),
  )
  sheet.position.set(C, floorY + 1.475, C + 0.03)
  view.root.add(sheet)
  const port = new T.PerspectiveCamera()
  port.rotation.x = -Math.PI / 2
  view.doorTarget = target
  view.drawDoor = (p) => {
    const { renderer, camera } = view.w
    sheet.visible = p.baseY >= floorY - 0.2 && camera.position.z > sheet.position.z
    if (!sheet.visible) return
    const x = camera.position.x - C,
      y = camera.position.y - floorY
    const d = Math.max(0.025, camera.position.z - sheet.position.z)
    port.position.set(C + x, floorY + d, C - y)
    // Start just under the slab. The virtual window is 2.13 × 2.95 metres.
    const near = d + 0.34,
      k = near / d
    port.projectionMatrix.makePerspective(
      (-1.065 - x) * k,
      (1.065 - x) * k,
      (2.95 - y) * k,
      -y * k,
      near,
      near + 900,
    )
    port.projectionMatrixInverse.copy(port.projectionMatrix).invert()
    const old = renderer.getRenderTarget(),
      dirty = renderer.shadowMap.needsUpdate
    const { wet } = view.w.u,
      prev = wet.value
    try {
      sheet.visible = false
      wet.value = 0
      renderer.shadowMap.needsUpdate = false
      renderer.setRenderTarget(target)
      renderer.render(view.scene, port)
    } finally {
      sheet.visible = true
      renderer.setRenderTarget(old)
      renderer.shadowMap.needsUpdate = dirty
      wet.value = prev
    }
  }
}
