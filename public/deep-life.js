import * as T from './vendor/three.module.min.js'
import { matchOutput } from './optics.js'

// Work in scan space once. The mouth, rather than the middle of the specimen,
// follows the server position. The circular cross-section travels along a wave.
function lamprey(v) {
  const source = v.assets.lamprey
  source.updateMatrixWorld(true)
  const root = new T.Group()
  const hide = v.surface('brown_leather')
  const material = Object.assign(hide, { roughness: 0.49, metalness: 0.06, envMapIntensity: 0.78 })
  material.color.setHex(0xb2c7ce)
  material.normalScale.set(0.48, 0.48)
  material.emissive.setHex(0x081416)
  material.map = source.getObjectByProperty('isMesh', true).material.map
  for (const key of ['normalMap', 'roughnessMap', 'aoMap']) {
    material[key] = material[key].clone()
    material[key].repeat.set(9, 9)
    v.textures.add(material[key])
  }
  v.textures.add(material.map)
  matchOutput(new T.Mesh(undefined, material))
  const encode = material.onBeforeCompile
  material.customProgramCacheKey = () => 'deep-current'
  material.onBeforeCompile = (s) => {
    encode(s)
    s.uniforms.clock = v.clock
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      diffuseColor.rgb=vec3(.015,.031,.039)+vec3(.54,.8,.92)*dot(diffuseColor.rgb,vec3(.72,.19,.09));
   `,
    )
    s.vertexShader =
      'uniform float clock;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    float w=clamp(-position.z/76.,0.,1.);
    transformed.x+=w*(sin(8.8*w-clock*2.)*8.+cos(w*4.+clock)*3.);
    transformed.y+=w*sin(w*6.3-clock*1.19)*3.2;
   `,
      )
  }
  const bounds = new T.Box3().setFromObject(source, true)
  source.traverse((o) => {
    if (!o.isMesh) return
    const g = o.geometry
    g.applyMatrix4(o.matrixWorld)
    // The broad end of the scan is at -Z. Anchor the snout, including
    // the lateral bend in the preserved specimen.
    const center = bounds.getCenter(new T.Vector3())
    g.translate(-center.x + 0.045, -center.y - 0.034, -bounds.min.z)
    g.rotateY(Math.PI)
    g.scale(47, 66, 72)
    g.computeBoundingSphere()
    g.boundingSphere.radius += 12
    const m = new T.Mesh(g, material)
    m.receiveShadow = true
    root.add(m)
    o.material.dispose()
  })
  v.root.add(root)
  return root
}
export function inhabitants(v) {
  const tiny = new T.Group(),
    raw = v.assets.tiny,
    scene = raw.children[0]
  tiny.add(raw)
  raw.scale.setScalar(2.44 / v.sizes.tiny.y)
  raw.position.y = -1.08
  const mixer = new T.AnimationMixer(scene)
  const clip = scene.animations[0].clone()
  clip.tracks = clip.tracks.filter((t) => !t.name.match(/Hips.*position/))
  mixer.clipAction(clip).play()
  raw.traverse((o) => {
    if (!o.isMesh) return
    const m = o.material
    m.color.setHex(0x51737a)
    m.roughness = 0.45
    m.metalness = 0.06
    o.frustumCulled = false
  })
  v.root.add(tiny)
  const giant = lamprey(v)
  const glint = new T.PointLight(0x90e4ca, 6.4, 4)
  v.root.add(glint)
  const hand = raw.getObjectByName('mixamorigRightHand_019')
  const spear = v.assets.spear
  spear.scale.setScalar(2.7 / v.sizes.spear.x)
  v.root.add(spear)
  const back = new T.PointLight(0x6cbacd, 395, 36, 1.82)
  v.root.add(back)
  const offset = new T.Vector3()
  const oil = new T.Group()
  const skin = new T.MeshStandardMaterial({
    color: 0x090c10,
    roughness: 0.22,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  })
  for (let i = 0; i < 18; i++) {
    const drop = new T.Mesh(new T.IcosahedronGeometry(1, 3), skin)
    drop.scale.set(1.4 + Math.sin(i), 1.91, 1.6)
    drop.position.set(3.4 * Math.cos(i), Math.sin(4 * i) * 2.1, 3.4 * Math.sin(i))
    oil.add(drop)
  }
  v.root.add(oil)
  const pairs = [
    [tiny, 'tiny'],
    [giant, 'beast'],
  ]
  const turn = new T.Quaternion(),
    angles = new T.Euler(0, 0, 0, 'YXZ')
  v.life = (q, t, dt) => {
    for (const [o, key] of pairs) {
      const a = q[key]
      o.visible = !!a
      if (!a) continue
      const k = o.userData.seen ? 1 - Math.exp(-dt * 22) : 1
      o.position.lerp(new T.Vector3(a.x, a.baseY + 1.21, a.z), k)
      const roll = 0.092 * Math.sin(t * 1.37)
      turn.setFromEuler(angles.set(-a.pitch + (o === tiny ? Math.PI * 0.33 : 0), a.yaw, roll))
      o.quaternion.slerp(turn, o.userData.seen ? 1 - Math.exp(-dt * 4.7) : 1)
      o.userData.seen = true
    }
    mixer.update(dt * (q.tiny?.mode === 'hunt' ? 1.26 : 0.61))
    glint.intensity = tiny.visible ? 4.2 + Math.min(5, Math.max(0, -tiny.position.y * 0.005)) : 0
    glint.position.copy(tiny.position).add(offset.set(-0.67, 1, 1.24).applyQuaternion(tiny.quaternion))
    spear.visible = tiny.visible
    if (tiny.visible) {
      hand.getWorldPosition(spear.position)
      spear.quaternion.copy(tiny.quaternion)
      spear.rotateX(-Math.PI * 0.33)
      spear.rotateY(Math.PI * 0.5 + 0.34 * Math.sin(t * 1.3))
      spear.rotateZ(-0.11 + 0.19 * Math.sin(t * 1.88))
    }
    back.intensity = giant.visible ? 390 : 0
    back.position.copy(giant.position).add(offset.set(-2, 6, -3).applyQuaternion(giant.quaternion))
    oil.visible = !!q.oil
    if (q.oil) {
      oil.position.set(q.oil.x, q.oil.baseY + 1.15, q.oil.z)
      oil.rotation.y = t * 0.15
      skin.opacity = Math.min(0.57, (q.oil.until - q.time) * 0.29)
    }
  }
}
