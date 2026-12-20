import * as T from './vendor/three.module.min.js'

// 固定的关卡环境负责远处材质。手边的灯罩、皮革和瓶子需要随视点穿过门洞。
// 动态探针单独供本地道具采样，排除自己的身体，避免递归反射和重复 PMREM 转换。
const relief = `
uniform sampler2D holdDepth;
uniform mat4 holdVP;
uniform samplerCube nearCube;
uniform float nearIntensity;
varying vec3 equipmentPoint;
float contactAt(vec3 p){
  vec3 q=(holdVP*vec4(p,1.)).xyz*.5+.5;
  if(max(abs(q.x-.5),abs(q.y-.5))>.49 || q.z<0. || q.z>1.)return 0.;
  float bias=.00049+min(.0019,max(abs(dFdx(q.z)),abs(dFdy(q.z)))*.98);
  float sum=0.;
  vec2 delta=vec2(.00057,.00014);
  for(int k=0;k<13;k++){
    float depth=texture2D(holdDepth,q.xy+delta*sqrt(float(k)+.1)).r;
    sum+=smoothstep(bias,bias+.0012,q.z-depth);
    delta=mat2(-.73737,.67549,-.67549,-.73737)*delta;
  }
  return sum/13.;
}
`
const detail = `
if(nearIntensity>.001){
  vec3 eye=normalize(vViewPosition);
  vec3 reflected=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
  vec3 wn=inverseTransformDirection(normal,viewMatrix);
  float r=clamp(material.roughness,.04,1.);
  vec3 glint=textureLod(nearCube,reflected,clamp(6.*r*r+.55,.5,6.)).rgb;
  vec3 broad=textureLod(nearCube,wn,5.7).rgb;
  // 关卡合成缓冲记录显示色。在线性域做染色和 Fresnel 混合。
  vec3 diffuse=pow(max(broad,vec3(.001)),vec3(2.2));
  glint=pow(max(glint,vec3(.001)),vec3(2.2));
  float rim=pow(1.-max(0.,dot(eye,normal)),5.);
  vec3 response=mix(material.specularColor,vec3(1.),rim)*(1.-.67*r);
  vec3 ambient=material.diffuseColor*diffuse*.48;
  vec3 reflectedLight=glint*response*(.62+.68*smoothstep(.28,.95,glint.g));
  float lit=clamp(dot(broad,vec3(.3,.55,.15))*1.27,.03,.95);
  float shade=contactAt(equipmentPoint);
  vec3 direct=(outgoingLight-totalEmissiveRadiance)*(1.-.58*shade);
  reflectedLight*=1.-.42*shade;
  outgoingLight=totalEmissiveRadiance+mix(direct,direct*(.67+.47*lit)+ambient+reflectedLight*.96,nearIntensity);
}`
// 不依赖物件 UV 拼接，压痕与锈斑留在壳体局部空间，避免转动物件时滑动。
const finish = `
  vec3 blend=pow(abs(holdAxis),vec3(4.));
  blend/=max(.00001,blend.x+blend.y+blend.z);
  vec3 q=partPos*7.63;
  vec3 oxidation=texture2D(nearWear,q.yz).rgb*blend.x+texture2D(nearWear,q.xz).rgb*blend.y+texture2D(nearWear,q.xy).rgb*blend.z;
  float wear=dot(oxidation,vec3(.51,.36,.13));
  float abrasion=texture2D(nearWear,vec2(q.z+q.x*.94,q.y+q.x*.05)*vec2(3.4,12.)).g;
  float blotch=smoothstep(.07,.37,wear)*smoothstep(.14,.49,abrasion);
  #if FINISH == 1
    diffuseColor.rgb*=.52+.55*wear+.31*abrasion;
    float salt=(1.-smoothstep(.21,.39,wear))*(1.-smoothstep(.23,.42,abrasion));
    metalnessFactor*=.94-.37*salt;
    diffuseColor.rgb=mix(diffuseColor.rgb,oxidation*vec3(.12,.165,.13),salt*.58);
    roughnessFactor=clamp(.59-.45*blotch+.27*salt,.19,.89);
  #elif FINISH == 2
    diffuseColor.rgb*=.823+.24*wear+.114*abrasion;
    roughnessFactor=clamp(roughnessFactor+.23*(.58-abrasion),.23,.95);
  #else
    diffuseColor.rgb*=.75+.326*wear+.16*abrasion;
    roughnessFactor=clamp(roughnessFactor+.39*(.68-blotch),.18,.89);
  #endif
`
const qualityFiles = ['diff', 'nor_gl', 'arm']
async function lampTextures() {
  const loader = new T.TextureLoader()
  return Promise.all(
    qualityFiles.map(async (name, i) => {
      const t = await loader.loadAsync('/tex/instrument/vintage_flashlight_' + name + '_4k.jpg')
      t.colorSpace = i === 0 ? T.SRGBColorSpace : T.NoColorSpace
      t.flipY = false
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 16
      return t
    }),
  )
}
export class NearField {
  constructor(world, rig) {
    this.world = world
    this.rig = rig
    this.layer = { value: null }
    this.intensity = { value: 0 }
    this.shadow = { value: null }
    this.vp = { value: new T.Matrix4() }
    this.center = new T.Vector3()
    this.sun = new T.Vector3()
    this.depth = new T.MeshDepthMaterial({ colorWrite: false, side: T.DoubleSide })
    this.depthCamera = new T.OrthographicCamera(-0.242, 0.242, 0.242, -0.242, 0.07, 1.02)
    this.depthCamera.layers.set(6)
    this.pos = new T.Vector3()
    this.face = 0
    this.sequence = 0
    const seen = new Set()
    rig.traverse((node) => {
      if (node.isMesh && !node.material.transparent) node.layers.enable(6)
      const m = node.material
      if (!m?.isMeshStandardMaterial || seen.has(m)) return
      seen.add(m)
      if (node.userData.lantern && !m.transparent) {
        this.lamp = m
        this.original = [m.map, m.normalMap, m.roughnessMap]
      }
      const encode = m.onBeforeCompile
      const surface = m.userData.patina || 0
      m.customProgramCacheKey = () => 'near-field-2/' + surface
      m.onBeforeCompile = (program, renderer) => {
        encode.call(m, program, renderer)
        program.uniforms.nearIntensity = this.intensity
        program.uniforms.nearCube = this.layer
        program.uniforms.holdDepth = this.shadow
        program.uniforms.holdVP = this.vp
        program.vertexShader =
          'varying vec3 equipmentPoint;\n' +
          program.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n equipmentPoint=(modelMatrix*vec4(transformed,1.)).xyz;',
          )
        if (surface) {
          program.uniforms.nearWear = { value: world.tex.rusty_metal_04 }
          program.vertexShader =
            'varying vec3 partPos,holdAxis;\n' +
            program.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\npartPos=position;holdAxis=normal;',
            )
          program.fragmentShader =
            '#define FINISH ' +
            surface +
            '\nvarying vec3 partPos,holdAxis;uniform sampler2D nearWear;\n' +
            program.fragmentShader.replace(
              '#include <metalnessmap_fragment>',
              '#include <metalnessmap_fragment>\n' + finish,
            )
        }
        program.fragmentShader =
          relief +
          program.fragmentShader.replace('#include <opaque_fragment>', detail + '\n#include <opaque_fragment>')
      }
    })
  }
  async quality(active) {
    const seq = ++this.sequence
    if (!active) {
      this.reset()
      return
    }
    if (this.cube) return
    const images = await lampTextures()
    if (seq !== this.sequence) {
      for (const t of images) t.dispose()
      return
    }
    this.plate = new T.WebGLRenderTarget(1024, 1024, {
      depthTexture: new T.DepthTexture(1024, 1024, T.UnsignedIntType),
    })
    this.shadow.value = this.plate.depthTexture
    this.images = images
    const [color, norm, arm] = images
    Object.assign(this.lamp, { map: color, normalMap: norm, roughnessMap: arm, metalnessMap: arm })
    this.cube = new T.WebGLCubeRenderTarget(192, {
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    })
    this.cam = new T.CubeCamera(0.082, 22, this.cube)
    this.cam.coordinateSystem = this.world.renderer.coordinateSystem
    this.cam.updateCoordinateSystem()
    this.face = 0
    this.dirty = true
  }
  reset() {
    this.layer.value = null
    this.intensity.value = 0
    this.plate?.dispose()
    this.plate = null
    this.shadow.value = null
    this.cube?.dispose()
    this.cube = this.cam = null
    if (!this.images) return
    const [map, normalMap, arm] = this.original
    Object.assign(this.lamp, { map, normalMap, metalnessMap: arm, roughnessMap: arm })
    for (const t of this.images) t.dispose()
    this.images = null
  }
  dispose() {
    this.depth.dispose()
    ++this.sequence
    this.reset()
  }
  update(p, dt) {
    if (!this.cube) return
    const { renderer, scene, localBody, u, camera } = this.world
    if (!this.rig.visible || (!p.bag?.[p.slot] && !p.gesture)) {
      this.dirty = true
      this.intensity.value = 0
      return
    }
    const wasVisible = localBody.visible,
      oldWet = u.wet.value
    const material = scene.overrideMaterial,
      background = scene.background
    const target = renderer.getRenderTarget()
    // 六个面共享一个位置。稳定移动时分帧轮换，一次大幅转场则整组重取。
    const relocate = this.dirty || this.pos.distanceToSquared(camera.position) > 9
    if (relocate || this.face === 0) {
      this.pos.copy(camera.position)
      this.cam.position.copy(this.pos)
      this.cam.position.y -= 0.14
      this.cam.updateMatrixWorld()
    }
    try {
      // 近景独立深度范围，每像素约 0.47 mm。皮手套只在握着的物品上留下细小阴影。
      this.rig.children[0].getWorldPosition(this.center)
      this.sun.copy(this.world.key.position).normalize()
      this.sun.y += 0.54
      const eye = this.depthCamera
      eye.position.copy(this.center).addScaledVector(this.sun.normalize(), 0.54)
      eye.up.set(0, 0, -1)
      eye.lookAt(this.center)
      eye.updateMatrixWorld()
      this.vp.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
      scene.overrideMaterial = this.depth
      scene.background = null
      renderer.setRenderTarget(this.plate)
      renderer.render(scene, eye)
      scene.overrideMaterial = material
      scene.background = background
      localBody.visible = false
      u.wet.value = 0
      this.layer.value = null
      const count = relocate ? 6 : 1
      for (let i = 0; i < count; i++) {
        const face = this.face
        this.cube.texture.generateMipmaps = i === count - 1
        renderer.setRenderTarget(this.cube, face)
        renderer.render(scene, this.cam.children[face])
        this.face = (face + 1) % 6
      }
      this.dirty = false
      this.intensity.value += (1 - this.intensity.value) * (1 - Math.exp(-dt * 19))
    } finally {
      scene.overrideMaterial = material
      scene.background = background
      renderer.setRenderTarget(target)
      this.cube.texture.generateMipmaps = true
      this.layer.value = this.cube.texture
      localBody.visible = wasVisible
      u.wet.value = oldWet
    }
  }
}
