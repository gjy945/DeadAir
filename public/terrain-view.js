import { releaseTextures } from './bitmaps.js'
import * as T from './vendor/three.module.min.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { HDRLoader } from './vendor/HDRLoader.js'

// Shared offline model and photographic surface loader for open terrain chapters.
export class TerrainView {
  constructor(w) {
    Object.assign(w, { notes: [], tracked: [], effects: [], glows: [] })
    this.w = w
    this.scene = w.scene
    this.root = new T.Group()
    w.scene.add(this.root)
    this.assets = {}
    this.maps = {}
    this.textures = new Set()
    this.air = { value: new T.Vector3() }
    this.haze = new T.Color()
    this.clock = { value: 0 }
    this.ready = this.build()
  }
  warm() {
    return this.ready
  }
  update() {}
  async loadAssets(directory, catalog, skyNames, groundNames, extra = {}) {
    const loader = new GLTFLoader(),
      tex = new T.TextureLoader()
    const model = async (name, folder = directory) => {
      const { scene: raw, animations } = await loader.loadAsync('/' + folder + '/' + name + '.glb')
      raw.animations = animations

      center(raw, name)
    }
    const center = (raw, name) => {
      const box = new T.Box3().setFromObject(raw, true),
        c = box.getCenter(new T.Vector3())
      raw.position.sub(new T.Vector3(c.x, box.min.y, c.z))
      const group = (this.assets[name] = new T.Group())
      group.add(raw)
      raw.traverse((o) => {
        if (!o.isMesh) return
        const m = o.material
        o.castShadow = o.receiveShadow = true

        if (m.isMeshStandardMaterial) {
          m.envMapIntensity = 0.73
          m.emissiveIntensity = 0.21
          if (/glass/i.test(m.name)) {
            Object.assign(m, {
              transparent: true,
              opacity: 0.26,
              depthWrite: false,
              roughness: 0.1,
              side: T.DoubleSide,
            })
            o.castShadow = false
          }
        }
        for (const t of Object.values(m))
          if (t?.isTexture) {
            t.anisotropy = 12
            this.textures.add(t)
          }
      })
    }
    const texture = async (file) => {
      const t = await tex.loadAsync('/' + directory + '/' + file)
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 16
      if (!file.includes('-')) t.colorSpace = T.SRGBColorSpace
      this.textures.add(t)
      this.maps[file.slice(0, -4)] = t
    }

    const skies = await Promise.all(
      skyNames.map((id) => new HDRLoader().loadAsync('/' + directory + '/' + id + '.hdr')),
    )
    for (const sky of skies) {
      this.textures.add(sky)
      sky.mapping = T.EquirectangularReflectionMapping
    }
    await Promise.all([
      ...catalog.map((name) => model(name)),
      ...Object.entries(extra).map(([name, folder]) => model(name, folder)),
      ...groundNames.flatMap((id) => ['', '-arm', '-n'].map((s) => texture(id + s + '.jpg'))),
    ])
    if (this.closed) {
      this.releaseAssets()
      return
    }
    return skies
  }
  daylight() {
    const { key } = this.w
    key.castShadow = true
    this.scene.add(key.target)
    const shadow = (this.shadow = key.shadow)
    shadow.mapSize.set(4096, 4096)
    Object.assign(shadow.camera, { left: -68, right: 68, bottom: -68, top: 68, near: 2, far: 460 })
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias = 0.038
    shadow.bias = -0.0001
    shadow.radius = 2.45
  }
  surface(name) {
    const arm = this.maps[name + '-arm']
    return new T.MeshStandardMaterial({
      map: this.maps[name],
      normalMap: this.maps[name + '-n'],
      roughnessMap: arm,
      aoMap: arm,
      aoMapIntensity: 0.6,
      roughness: 1,
    })
  }
  put(id, x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx) {
    const o = this.assets[id].clone()
    o.position.set(x, y, z)
    o.rotation.y = yaw
    o.scale.set(sx, sy, sz)
    this.root.add(o)
    return o
  }

  // Oblique near plane in mirror-camera space. Without this the camera
  // below the surface would reflect the underside of the channel bed.
  clipMirror(camera) {
    const plane = new T.Plane(new T.Vector3(0, 1, 0), 0.005 - this.w.u.surfaceY.value).applyMatrix4(camera.matrixWorldInverse)
    const c = new T.Vector4(...plane.normal, plane.constant)
    const matrix = camera.projectionMatrix
    const corner = new T.Vector4(Math.sign(c.x), Math.sign(c.y), 1, 1).applyMatrix4(
      camera.projectionMatrixInverse,
    )
    const denom = c.dot(corner)
    if (denom <= 0.0001) return
    c.multiplyScalar(2 / denom)
    matrix.elements[2] = c.x
    matrix.elements[6] = c.y
    matrix.elements[10] = c.z + 1
    matrix.elements[14] = c.w
    camera.projectionMatrixInverse.copy(matrix).invert()
  }
  restoreShadows() {
    if (this.previous) Object.assign(this.w.renderer.shadowMap, this.previous)
    this.previous = null
  }
  releaseAssets() {
    releaseTextures(this.textures)
  }
  dispose() {
    this.closed = true
    this.restoreShadows()
    this.shadow?.dispose()
    this.releaseAssets()
  }
}
