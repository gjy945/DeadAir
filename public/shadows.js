import * as T from './vendor/three.module.min.js'
import { tile, len, clear } from './levels.js'

const up = new T.Vector3(0, 0, -1),
  forward = new T.Vector3(),
  target = new T.Vector3()
function depthPass(size, angle, far) {
  const depthTexture = new T.DepthTexture(size, size, T.UnsignedIntType)
  const image = new T.WebGLRenderTarget(size, size, {
    depthTexture,
    generateMipmaps: false,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  const camera = new T.PerspectiveCamera(angle, 1, 0.085, far)
  camera.layers.set(2)
  return { camera, image }
}

export function lightingUniforms() {
  return {
    ceilingDepth: null,
    torchDepth: null,
    ceilingMatrix: new T.Matrix4(),
    torchMatrix: new T.Matrix4(),
    keyLamp: new T.Vector3(),
    keyPower: 0,
    throwShadow: 0,
    torchSource: new T.Vector3(),
    practicals: Array.from({ length: 5 }, () => new T.Vector4()),
    practicalTints: Array.from({ length: 5 }, () => new T.Vector3()),
    scout: new T.Vector3(),
    scoutAim: new T.Vector3(),
    scoutPower: 0,
  }
}
export class LightingRig {
  constructor(world) {
    this.world = world
    this.ceiling = depthPass(world.ultra ? 2048 : 896, 136, 15)
    this.beam = depthPass(world.ultra ? 1536 : 768, 68, 22)
    this.depth = new T.MeshDepthMaterial({
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      colorWrite: false,
    })
    this.weight = 0
    this.lamp = null
    this.exposure = 1
    this.frame = 0
    this.lit = false
  }
  dispose() {
    this.ceiling.image.dispose()
    this.beam.image.dispose()
    this.depth.dispose()
  }
  shadow(cameraPass, uniform, texture) {
    const { scene, renderer, u, localBody } = this.world
    const { camera, image } = cameraPass
    camera.updateMatrixWorld()
    u[uniform].value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const bg = scene.background,
      material = scene.overrideMaterial
    const own = this.world.own
    const held = own?.equipment?.visible
    const previous = renderer.getRenderTarget(),
      visible = localBody.visible
    // 开灯时顶灯缓存也要排除持灯者，避免把身后的顶灯投影叠进光斑。队友和观战模型独立。
    try {
      const fullBody = cameraPass === this.ceiling && !this.lit
      if (!fullBody) localBody.visible = false
      else if (own) {
        own.equipment.visible = false
        own.suit.reveal(true)
      }
      scene.background = null
      scene.overrideMaterial = this.depth
      renderer.setRenderTarget(image)
      renderer.render(scene, camera)
      u[texture].value = image.depthTexture
    } finally {
      if (own) {
        own.suit.reveal(false)
        own.equipment.visible = held
      }
      localBody.visible = visible
      scene.overrideMaterial = material
      scene.background = bg
      renderer.setRenderTarget(previous)
    }
  }
  update(p, lead, t, dt, options) {
    const { env, u, camera: cam, lead: enemy, key, rim, fill, map } = this.world
    const { x, z } = cam.position,
      aim = u.aim.value
    const lights = env.localLights(tile(x), tile(z))
    const proc = lights.slice().sort((a, b) => len(p, a) - len(p, b))
    for (let i = 0; i < 5; i++) {
      const l = proc[i]
      const lamp = u.practicals.value[i]
      if (!l) {
        lamp.w = 0
        continue
      }
      lamp.set(l.x, env.h - 0.27, l.z, l.energy)
      u.practicalTints.value[i].fromArray(l.tint)
    }
    const lobby = map.idx === 0
    const e = enemy.root.position
    const nearActor = lead.active && len(p, e) < 12 && clear(map, p, e)
    target.set(x + aim.x * 3.7, 1, z + aim.z * 3.7)
    if (nearActor) target.copy(e)
    const score = (l) => l.energy / (2 + Math.pow(len(target, l), 2))
    const cand = [...proc, ...env.localLights(tile(target.x), tile(target.z))].sort(
      (a, b) => score(b) - score(a),
    )[0]
    if (!this.lamp || !cand || len(this.lamp, p) > 11 || score(cand) > score(this.lamp) * 1.57) {
      this.lamp = cand
      this.weight = 0
    }
    const lamp = this.lamp
    const actorLights = nearActor ? env.localLights(tile(e.x), tile(e.z)) : proc
    const focus = nearActor ? e : target
    const source = actorLights.slice().sort((a, b) => len(a, focus) - len(b, focus))[0] || lamp
    const dim = u.sceneLight.value
    const factor = Math.min(1, dt * 7)
    if (source) {
      const delta = source === lamp ? target : focus
      forward.set(source.x - delta.x, env.h - 1.15, source.z - delta.z).normalize()
      key.position.lerp(forward, factor)
      key.color.lerp(new T.Color(...source.tint).convertSRGBToLinear(), factor)
      const radius = len(source, focus)
      key.intensity +=
        (dim *
          (0.28 + ((lobby ? 1.67 : 1.92) * source.energy) / (1 + (lobby ? 0.125 : 0.22) * radius * radius)) -
          key.intensity) *
        factor
      rim.position.set(-forward.x, 0.45, -forward.z)
    } else key.intensity = 0.15 * dim
    rim.intensity = (nearActor ? 0.64 : 0.32) * dim
    fill.intensity = ((lobby ? 0.74 : 0.64) + Math.min(0.67, actorLights.length * 0.086)) * dim
    const ev = 0.92 + 0.27 / (1 + proc.length * 0.24) + u.emergency.value * 0.18 - (p.light ? 0.125 : 0)
    this.exposure += (ev - this.exposure) * (1 - Math.exp(-dt * (ev > this.exposure ? 0.91 : 3.5)))
    u.exposure.value = options.bright * this.exposure
    u.keyPower.value = 0
    u.throwShadow.value = 0
    if (options.quality < 0.8) return
    const lit = u.flash.value > 0
    this.lit = lit
    if (lamp && len(lamp, p) < 12) {
      const c = this.ceiling.camera
      c.position.set(lamp.x, env.h - 0.48, lamp.z)
      c.up.copy(up)
      c.lookAt(lamp.x, -1, lamp.z)
      // 使用本帧的骨架和本帧的光源矩阵。单人移动时也不能复用旧的轮廓。
      this.shadow(this.ceiling, 'ceilingMatrix', 'ceilingDepth')
      this.weight = Math.min(1, this.weight + dt * 5.4)
      u.keyLamp.value.copy(c.position)
      u.keyPower.value = this.weight * dim
    }
    if (u.flash.value > 0) {
      const c = this.beam.camera
      const right = forward.set(1, 0, 0).applyQuaternion(cam.quaternion)
      c.position.copy(cam.position).addScaledVector(right, 0.172)
      c.position.y -= 0.155
      target.copy(cam.position).addScaledVector(aim, 5.4)
      c.up.set(0, 1, 0)
      c.lookAt(target)
      u.torchSource.value.copy(c.position)
      this.shadow(this.beam, 'torchMatrix', 'torchDepth')
      u.throwShadow.value = 1
    }
    this.frame++
  }
}
