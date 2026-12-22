import { releaseTextures } from './bitmaps.js'
import * as T from './vendor/three.module.min.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { matchOutput } from './optics.js'
import {
  bound,
  sweep,
  nextBreak,
  nextExit,
  startRoad,
  fogBank,
  tunnelLength,
  roadClock,
  station,
} from './highway.js'

// 局部空间以车尾为原点，弯道取当前位置的切线。车道标记、护墙和反光钉使用同一里程。
const roadVS = `
uniform mat4 mirrorVP;
varying vec4 reflected;
varying vec3 vRoad;
varying vec3 vLocal;
uniform float distanceM;
uniform float enclosed;
float bend(float d){return 11.*sin(d/117.)+4.*sin(d/66.);}
void main(){
  vec3 p=position;
  float d=distanceM;
  float slope=11./117.*cos(d/117.)+4./66.*cos(d/66.);
  p.x+=(1.-enclosed)*(bend(d-p.z)-bend(d)+p.z*slope);
  if(enclosed>.5)p.x*=.455;
  vRoad=p;
  vLocal=position;
  if(enclosed>.5)vLocal.x=p.x;
  reflected=mirrorVP*modelMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const roadFS = `
uniform sampler2D colorScan, normals, arm, age, mirrorTex;
uniform float mirrorOn;
uniform vec2 flood;
varying vec4 reflected;
uniform float distanceM, enclosed, lights, mist, high, tunnel, atRest, side;
uniform vec3 eye;
uniform vec2 head, junction;
varying vec3 vRoad;
varying vec3 vLocal;
void main(){
  vec3 p=vRoad;
  if(enclosed<.5&&side==junction.y&&abs(-p.z-junction.x)<6.&&p.y<5.7)discard;
  float ahead=-p.z, s=distanceM+ahead, x=abs(vLocal.x);
  if(enclosed>.5&&s<-.03)discard;
  bool floorFace=side==0.;
  vec2 st=floorFace?vec2(vLocal.x,s):vec2(s,vLocal.y);
  vec2 uv=st/(floorFace?4.1:3.7);
  vec3 rock=texture2D(colorScan,uv).rgb;
  vec3 grain=texture2D(age,st/13.).rgb;
  float film=grain.g+.19*texture2D(age,st/5.4).r;
  float wet=smoothstep(.22,.52,film);
  // 老路的低洼处积水，反射边界沿裂纹而非车道线变化。
  float water=1.-smoothstep(.65,1.18,length(vec2((vLocal.x-flood.x)*.32,(ahead-flood.y)*.051))+.4*(film-.42));
  wet=max(wet,water);
  vec3 relief=texture2D(normals,uv).rgb*2.-1.;
  vec3 N=floorFace?normalize(vec3(relief.x*.34,1.,-relief.y*.34)):normalize(vec3(-side,relief.y*.41,relief.x*.41));
  float rough=texture2D(arm,uv).g;
  vec3 base=rock*(.52+.85*grain);
  float glint=0.;
  if(floorFace){
    float dash=1.-smoothstep(3.5,3.55+fwidth(s),mod(s,10.));
    float edge=1.-smoothstep(.063,.083+fwidth(x),abs(x-(enclosed>.5?3.3:8.2)));
    float strip=1.-smoothstep(.062,.085+fwidth(x),abs(x-2.03));
    float paint=max(edge,dash*strip*(1.-enclosed))*smoothstep(.08,.29,rock.g);
    base=mix(base*.85,mix(vec3(.93,.89,.76),vec3(.97,.69,.23),edge),paint*.88);
    base*=1.-.33*wet;
    float cat=length(vec2(abs(x-2.03),mod(s+5.,10.)-5.));
    glint=(1.-smoothstep(.045,.085+fwidth(cat),cat))*(1.-enclosed);
  }else{
    float seam=abs(mod(s,4.)-2.);
    base*=.61+.39*smoothstep(.006,.034+fwidth(seam),seam);
    base*=.48+.52*smoothstep(.02,.74,p.y);
    float stain=texture2D(age,st*vec2(.12,.022)).r;
    base*=.56+.7*stain;
    if(p.y<.79)base*=vec3(.52,.62,.62);
    if(abs(p.y-.79)<.055)base=vec3(.76,.55,.23)*(.5+grain);
    glint=(1.-smoothstep(.08,.14,abs(p.y-1.04)))*(1.-smoothstep(.1,.19+fwidth(s),abs(mod(s,16.)-8.)));
  }
  vec3 V=normalize(eye-p);
  float range=length(eye-p);
  vec3 lamp=vec3(.995,.882,.655);
  vec3 color=base*vec3(.114,.137,.166);
  if(!floorFace){
    float slot=abs(mod(s,5.)-2.5);
    float mark=(1.-smoothstep(.038,.073+fwidth(s),slot))*smoothstep(.74,.82,p.y);
    color+=base*vec3(.084,.091,.094)*(1.-smoothstep(1.,6.,p.y));
    color*=1.-.87*mark;
    color+=base*.095*exp(-abs(slot-.123)*28.);
  }
  float gate=smoothstep(1.4,3.3,ahead)*(1.-smoothstep(48.+38.*high,84.+high*42.,ahead));
  for(int k=-1;k<=1;k+=2){
    vec3 dir=vec3(head.x+float(k)*.83,.73,-2.2)-p;
    float offset=dir.x+head.y*ahead;
    float spot=exp(-pow(abs(offset)/max(1.,1.7+ahead*(.27-.10*high)),2.));
    spot*=1.-smoothstep(.62+high*1.8,1.5+high*2.8,p.y-.014*ahead);
    float power=lights*gate*spot/(1.+.00155*ahead*ahead);
    vec3 H=normalize(normalize(dir)+V);
    // 两束近地灯照到粗沥青和小水膜时的高光宽度不同。
    float reflection=pow(max(0.,dot(N,H)),mix(25.,140.,wet))*(.22+wet*.58)*(1.-.53*rough);
    if(floorFace){
      float plume=exp(-abs(offset+relief.x*.43)*1.6);
      reflection+=plume*(.025+wet*.31)*(.24+.76*grain.r)*(1.-.61*rough);
    }
    color+=lamp*power*(base*1.53+reflection+glint*3.);
  }
  if(enclosed>.5){
    float gap=mod(s+9.,18.)-9.;
    vec3 src=vec3(-p.x,4.68-p.y,gap);
    vec3 ceilingLight=mix(vec3(.94,.51,.23),vec3(.66,.91,1.),step(.5,fract(s/72. +.125)));
    float spec=pow(max(0.,dot(N,normalize(normalize(src)+V))),62.);
    color+=ceilingLight*(base*(.19+15./(dot(src,src)+2.))+spec*.52)*(.55+.45*tunnel);
    color+=base*atRest*smoothstep(54.,89.,ahead)*vec3(.31,.4,.48);
  }
  float f=1.-exp(-pow(max(.0,range*mist),1.63));
  // 沿相机射线积分前灯光束，雾团固定在公路里程上，挡风玻璃与仪表不参加散射。
  vec3 ray=(p-eye)/max(.01,range);
  float span=min(range,78.);
  float shafts=0.;
  for(int i=0;i<10;i++){
    float a=span*(float(i)+.5)*.1;
    vec3 q=eye+ray*a;
    float dist=max(0.,-q.z);
    float off=abs(q.x-head.x-head.y*dist);
    float lateral=exp(-pow(abs(off-.83)/(.82+dist*(.205-.079*high)),2.));
    float vertical=1.-smoothstep(.64+high*.42,1.49+high*1.67,q.y-.009*dist);
    float lump=texture2D(age,vec2(q.x*.031+q.y*.036,(distanceM+dist)*.013)).g;
    shafts+=lateral*vertical*smoothstep(2.,8.,dist)*(.18+lump)*exp(-a*mist);
  }
  shafts*=span*.1*lights*mist*(.31+.64*high)*(1.-.7*enclosed);
  float cone=exp(-abs((p.x-head.x)/max(1.,ahead))*(3.6+high*1.5));
  vec3 air=vec3(.093,.118,.145)+lights*cone*lamp*(.17+.095*high+max(0.,mist-.022)*high*6.)*smoothstep(0.,22.,ahead);
  vec2 flow=vec2(p.x*.012+s*.004, p.y*.028+s*.0013);
  float cloud=texture2D(age,flow).r;
  air*=1.+(cloud-.43)*.4;
  air=mix(air,vec3(.093,.118,.145),smoothstep(55.,148.,ahead));
  air*=1.-.87*smoothstep(.016,.135,(p.y-eye.y)/max(2.,range));
  color+=vec3(.085,.098,.12)*smoothstep(12.,68.,ahead)*(1.-smoothstep(2.,8.,p.y));
  vec3 result=mix(color,air,f)+lamp*shafts*(1.-smoothstep(82.,156.,ahead));
  if(floorFace&&mirrorOn>.0&&reflected.w>.0){
    vec2 q=.5+.5*reflected.xy/reflected.w;
    vec2 rim=smoothstep(vec2(.0),vec2(.045),min(q,1.-q));
    float coat=mix(.24,.6,wet);
    vec2 bendUV=relief.xy*vec2(.015,.027)*mix(1.,.22,wet);
    vec3 reflection=texture2D(mirrorTex,q+bendUV,rough*3.2*(1.-wet)).rgb;
    float grazing=pow(1.-clamp(V.y,0.,1.),3.);
    float strength=coat*(.16+.84*grazing)*rim.x*rim.y*(1.-f);
    result=mix(result,reflection+result*.38,strength);
    vec2 ripple=texture2D(normals,st*vec2(.48,3.1)).xy-.5;
    float shimmer=smoothstep(.026,.13,abs(ripple.y));
    vec3 waterColor=reflection*.62+vec3(.103,.147,.174)+shimmer*vec3(.19,.204,.218);
    result=mix(result,waterColor,water*(1.-f)*.91);
  }
  vec3 horizon=mix(vec3(.169,.182,.19),vec3(.012,.018,.022),smoothstep(.019,.144,ray.y));
  result=mix(result,horizon,smoothstep(72.,162.,ahead)*(1.-enclosed));
  gl_FragColor=vec4(result,1.);
}`
function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const a = new T.Mesh(geo, mat)
  a.position.set(x, y, z)
  parent.add(a)
  return a
}
function plaque(w, h, color) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 256
  const c = canvas.getContext('2d'),
    tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex }))
  let old
  return {
    mesh,
    put(str) {
      if (str === old) return
      old = str
      c.fillStyle = color
      c.fillRect(0, 0, 768, 256)
      c.strokeStyle = '#cdd3b3'
      c.lineWidth = 8
      c.strokeRect(13, 13, 742, 230)
      c.fillStyle = '#e6e4cb'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold 149px monospace'
      c.fillText(str, 384, 135, 703)
      tex.needsUpdate = true
    },
  }
}

export class HighwayView {
  constructor(w) {
    this.w = w
    Object.assign(w, { notes: [], tracked: [], glows: [], effects: [] })
    const { map, scene, tex } = w
    this.root = new T.Group()
    this.root.position.set(map.spawn.x, 0, map.spawn.z)
    scene.add(this.root)
    w.camera.far = Math.max(260, w.camera.far)
    w.camera.updateProjectionMatrix()
    scene.background = new T.Color(0x10161b)
    scene.fog = new T.FogExp2(0x1a2328, 0.024)
    this.floors = []
    const u = (this.u = {
      mirrorVP: w.u.mirrorVP,
      mirrorTex: w.u.mirrorTex,
      mirrorOn: w.u.wet,
      flood: { value: new T.Vector2(0, -500) },
    })
    for (const name of ['distanceM', 'enclosed', 'lights', 'mist', 'high', 'tunnel', 'atRest'])
      u[name] = { value: 0 }
    u.junction = { value: new T.Vector2() }
    u.eye = { value: new T.Vector3() }
    u.head = { value: new T.Vector2() }
    this.main = new T.Group()
    this.tunnel = new T.Group()
    this.root.add(this.main, this.tunnel)
    const tube = (this.tube = {
      ...u,
      enclosed: { value: 1 },
      head: { value: new T.Vector2() },
      eye: { value: new T.Vector3() },
      distanceM: { value: 0 },
      lights: { value: 0 },
    })
    for (const side of [0, -1, 1]) {
      const key = side ? 'concrete' : 'asphalt_02'
      const mat = new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: {
          ...u,
          side: { value: side },
          colorScan: { value: tex[key] },
          normals: { value: tex[key + '-n'] },
          arm: { value: tex[key + '-arm'] },
          age: { value: tex.floorAge },
        },
        vertexShader: roadVS,
        fragmentShader: roadFS,
      })
      const geom = new T.PlaneGeometry(side ? 10 : 18.2, 282, 1, 188)
      geom.rotateX(-Math.PI / 2)
      if (side) geom.rotateZ((-side * Math.PI) / 2)
      geom.translate(side * 9.1, side ? 5 : 0, -58)
      const bore = new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { ...mat.uniforms, ...tube },
        vertexShader: roadVS,
        fragmentShader: roadFS,
      })
      for (const [parent, material] of [
        [this.main, mat],
        [this.tunnel, bore],
      ]) {
        const panel = add(parent, geom, material)
        panel.frustumCulled = false
        if (!side) this.floors.push(panel)
      }
    }
    // 远处的散射与墙面消失点保持一致，天空没有发光背景。
    const haze = new T.ShaderMaterial({
      vertexShader:
        'varying float h;void main(){h=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying float h;void main(){gl_FragColor=vec4(mix(vec3(.169,.182,.19),vec3(.012,.018,.022),smoothstep(5.,29.,h)),1.);}',
    })
    add(this.main, new T.PlaneGeometry(280, 160), haze, 0, 0, -195)
    add(this.tunnel, new T.PlaneGeometry(8.3, 5), haze, 0, 2.5, -194)
    // 墙面锚栓和伸缩缝旁的返潮使用按米平铺的同一套混凝土扫描。
    const dark = new T.MeshStandardMaterial({
      map: tex.concrete,
      normalMap: tex['concrete-n'],
      color: 0x535555,
      roughness: 0.84,
    })
    const iron = new T.MeshStandardMaterial({
      map: tex.rusty_metal_04,
      color: 0x515456,
      metalness: 0.46,
      roughness: 0.65,
    })
    const paint = new T.MeshBasicMaterial({ color: 0xc1a468 })
    const white = new T.MeshBasicMaterial({ color: 0xf0dc9a })
    this.obstacle = new T.Group()
    this.root.add(this.obstacle)
    this.halves = [-1, 1].map((sign) => {
      const a = new T.Group()
      this.obstacle.add(a)
      // 防撞墩有斜肩、退台底座和金属包角。反光片嵌入槽中。
      const profile = new T.Shape()
      profile.moveTo(-0.54, 0)
      for (const [z, y] of [
        [-0.54, 0.17],
        [-0.27, 0.49],
        [-0.19, 1],
        [0.19, 1],
        [0.27, 0.49],
        [0.54, 0.17],
        [0.54, 0],
      ])
        profile.lineTo(z, y)
      const geom = new T.ExtrudeGeometry(profile, {
        depth: 0.99,
        bevelEnabled: true,
        bevelSize: 0.012,
        bevelThickness: 0.005,
        bevelSegments: 3,
      })
      geom.translate(0, 0, -0.495).rotateY(Math.PI / 2)
      add(a, geom, dark)
      add(a, new T.BoxGeometry(1, 0.045, 0.42), iron, 0, 1.02, 0)
      add(a, new T.BoxGeometry(1, 0.22, 0.49), iron, 0, 0.85, 0)
      for (let i = 0; i < 8; i++) {
        const px = (i - 3.5) * 0.123
        add(a, new T.BoxGeometry(0.048, 0.141, 0.025), paint, px, 0.85, 0.252)
        add(a, new T.BoxGeometry(0.002, 0.92, 0.91), iron, px - 0.055, 0.51, 0).scale.z = 0.44
      }
      return a
    })
    this.studs = []
    for (const i of [-1, 0, 1])
      this.studs.push(add(this.obstacle, new T.BoxGeometry(0.18, 0.037, 0.3), white, i * 1.24, 0.024, 2.2))
    this.gauges = new T.Group()
    this.main.add(this.gauges)
    const enamel = new T.MeshStandardMaterial({ map: tex.rusty_metal_04, color: 0xa95532, roughness: 0.55 })
    for (const side of [-1, 1]) {
      const pole = new T.Group()
      this.gauges.add(pole)
      // 水尺沿积水边缘布置，地面反射与实物共用位置。
      add(pole, new T.CylinderGeometry(0.069, 0.11, 1.01, 24), enamel, 0, 0.51)
      add(pole, new T.CylinderGeometry(0.22, 0.25, 0.088, 24), iron, 0, 0.05)
      for (let i = 0; i < 4; i++)
        add(pole, new T.CylinderGeometry(0.084, 0.096, 0.071, 24), i % 2 ? white : paint, 0, 0.46 + i * 0.15)
      pole.position.x = side * 2.81
    }
    this.crossing = new T.Group()
    this.root.add(this.crossing)
    for (const i of [-1, 1]) {
      add(this.crossing, new T.BoxGeometry(26, 6, 0.63), dark, 12, 2.9, i * 6.06)
      add(this.crossing, new T.BoxGeometry(0.5, 5.6, 0.5), iron, 0, 2.77, i * 5.75)
      for (let k = 0; k < 6; k++)
        add(this.crossing, new T.BoxGeometry(0.56, 0.28, 0.58), paint, 0, k * 0.8 + 0.41, i * 5.75)
    }
    add(this.crossing, new T.BoxGeometry(26, 0.7, 12.8), dark, 12, 5.95, 0)
    add(this.crossing, new T.BoxGeometry(26, 0.18, 12.3), dark, 12, -0.11, 0)
    for (let k = 0; k < 4; k++)
      add(this.crossing, new T.BoxGeometry(0.28, 0.075, 2.5), white, 1 + k * 6, 5.53, 0)
    const portalLamp = new T.PointLight(0xe9ae64, 42, 14, 1.55)
    this.crossing.add(portalLamp)
    portalLamp.position.set(1, 3, 0)
    this.viaduct = new T.Group()
    this.root.add(this.viaduct)
    for (const offset of [-4, 0, 4]) {
      add(this.viaduct, new T.BoxGeometry(20, 1.32, 1.27), dark, 0, 5.65, offset)
      for (const sign of [-1, 1])
        add(this.viaduct, new T.BoxGeometry(0.58, 5.6, 1.48), dark, 8.69 * sign, 2.6, offset)
    }
    add(this.viaduct, new T.BoxGeometry(22, 0.43, 11), iron, 0, 6.48, 0)
    this.sign = plaque(3.25, 1.08, '#183c38')
    this.root.add(this.sign.mesh)
    this.warning = plaque(2.18, 0.72, '#414329')
    this.root.add(this.warning.mesh)
    this.roof = add(this.tunnel, new T.BoxGeometry(8.45, 0.32, 1), dark, 0, 5.02, -59)
    this.rows = []
    for (let i = 0; i < 15; i++) {
      const frame = new T.Group()
      this.tunnel.add(frame)
      for (const sign of [-1, 1]) {
        add(frame, new T.BoxGeometry(0.33, 5.1, 0.44), dark, sign * 4, 2.49)
        add(frame, new T.BoxGeometry(0.095, 0.69, 0.49), paint, sign * 3.81, 0.88)
      }
      add(frame, new T.BoxGeometry(8.3, 0.36, 0.54), dark, 0, 4.76)
      add(frame, new T.BoxGeometry(2.43, 0.18, 0.49), iron, 0, 4.53)
      add(frame, new T.BoxGeometry(2.25, 0.079, 0.34), white, 0, 4.41)
      for (const side of [-1, 1]) {
        add(frame, new T.BoxGeometry(0.17, 0.18, 18.04), iron, side * 3.65, 4.07)
        add(frame, new T.BoxGeometry(0.13, 0.1, 18.04), iron, side * 3.66, 3.8)
        add(frame, new T.BoxGeometry(0.3, 0.69, 0.15), dark, side * 3.67, 3.94)
      }
      this.rows.push(frame)
    }
    this.tubes = Array.from({ length: 6 }, () => {
      const lamp = new T.PointLight(0xd8e6ea, 21, 13, 1.6)
      this.tunnel.add(lamp)
      return lamp
    })
    this.end = new T.Group()
    this.root.add(this.end)
    for (const i of [-1, 1]) {
      add(this.end, new T.BoxGeometry(6.8, 5, 0.43), dark, i * 5.8, 2.5, -87.19)
      add(this.end, new T.BoxGeometry(0.13, 4, 0.15), iron, i * 2.43, 2, -86.93)
    }
    add(this.end, new T.BoxGeometry(5.1, 1.31, 0.47), dark, 0, 4.28, -87.19)
    this.back = add(this.root, new T.BoxGeometry(8.4, 5.2, 0.34), dark, 0, 2.5, 6.59)
    this.fan = new T.PointLight(0xa6c2d5, 9, 11, 1.75)
    this.end.add(this.fan)
    this.fan.position.set(0, 3, -84)
    this.headlamps = []
    for (const i of [-1, 1]) {
      const light = new T.SpotLight(0xffedc1, 120, 86, 0.43, 0.74, 1.28)
      this.root.add(light, light.target)
      this.headlamps.push(light)
    }
    this.rear = new T.PointLight(0xa1bed9, 0.1, 5, 1.4)
    this.root.add(this.rear)
    this.panelLight = new T.PointLight(0xdd9c57, 0.32, 1.58, 1.9)
    this.root.add(this.panelLight)
    this.car = new T.Group()
    this.root.add(this.car)
    const contact = new T.MeshBasicMaterial({
      transparent: true,
      color: 0x100d09,
      opacity: 0.85,
      depthWrite: false,
    })
    const shade = add(this.car, new T.PlaneGeometry(1.83, 4.01), contact, 0, 0.012)
    shade.rotation.x = -Math.PI / 2
    this.ready = this.load()
  }
  async load() {
    const gl = await new GLTFLoader().loadAsync('/vehicles/night-car.glb')
    const body = gl.scene
    this.assets = new Set()
    body.traverse((o) => {
      if (o.material)
        for (const entry of Object.values(o.material)) if (entry?.isTexture) this.assets.add(entry)
    })
    if (this.closed) {
      body.traverse((o) => {
        o.geometry?.dispose()
        o.material?.dispose()
      })
      return this.dispose()
    }
    const hand = []
    body.traverse((o) => {
      if (!o.isMesh) return
      if (/SteeringEmblem|License_Plate/.test(o.name)) o.visible = false
      if (/^InteriorSteering(Wheel|Handle)/.test(o.name)) hand.push(o)
      const m = o.material
      if (m.name === 'Dashboard') {
        const screen = document.createElement('canvas')
        screen.width = 1024
        screen.height = 256
        const ctx = screen.getContext('2d')
        const original = m.emissiveMap
        const dial = new T.CanvasTexture(screen)
        this.assets.add(dial)
        dial.flipY = false
        dial.colorSpace = T.SRGBColorSpace
        m.emissiveMap = dial
        let last
        this.speed = (v, signal) => {
          const value = Math.round(v * 3.6).toString()
          if (last === value + signal) return
          last = value + signal
          ctx.drawImage(original.image, 0, 0, 1024, 256)
          ctx.fillStyle = 'black'
          ctx.fillRect(430, 31, 358, 205)
          ctx.textAlign = 'center'
          ctx.fillStyle = '#fff8dd'
          ctx.font = 'bold 154px monospace'
          ctx.fillText(value, 592, 174)
          ctx.font = 'bold 38px monospace'
          ctx.fillText(signal, 591, 220)
          dial.needsUpdate = true
        }
      }
      if (m.name === 'License') o.visible = false
      if (m.transmission || /Windshield$|Window$|Rearwindow|RearSides$/.test(o.name)) {
        m.transmission = 0
        m.transparent = true
        m.opacity = 0.036
        m.depthWrite = false
      }
      if (m.emissiveIntensity) m.emissiveIntensity = Math.min(0.65, m.emissiveIntensity)
      if (m.color && /Color|Paint/.test(o.name)) m.color.set(0x484a47)
      m.envMapIntensity = 0.15
    })
    const glass = body.getObjectByName('BodyWindshield')
    if (glass) {
      const veil = new T.ShaderMaterial({
        side: T.DoubleSide,
        depthWrite: false,
        transparent: true,
        uniforms: { scan: { value: this.w.tex.floorAge }, wet: { value: 0 }, damage: { value: 0 } },
        vertexShader:
          'varying vec2 blade; void main(){blade=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 blade;uniform sampler2D scan;uniform float wet,damage;
        void main(){
          vec3 dust=texture2D(scan,blade*3.).rgb;
          float film=smoothstep(.15,.55,dust.r);
          float fracture=1.-smoothstep(.11,.28,dust.r);
          gl_FragColor=vec4(.52,.59,.61,(.028+.48*wet)*film+fracture*.17*damage);
        }`,
      })
      glass.material = veil
      this.glass = veil.uniforms
    }
    this.wheel = new T.Group()
    this.wheel.position.set(0, 0.65, 0.944)
    body.add(this.wheel)
    body.updateMatrixWorld(true)
    for (const o of hand) this.wheel.attach(o)
    body.rotation.y = Math.PI
    this.car.add(body)
    this.car.scale.set(1, 1.23, 1)
    matchOutput(this.car)
  }
  warm() {
    return this.ready
  }
  update() {}
  dispose() {
    this.closed = true
    if (this.assets) releaseTextures(this.assets)
  }
  frame(p, s, t, dt = 0, options = {}) {
    const { w, root, u } = this,
      { camera: cam, map } = w
    const r = s.road || { ...startRoad(), parked: !!s.open, started: !!s.open }
    const parked = r.parked,
      turning = !!r.turn && r.tunnel < 16 && !parked,
      inside = (!!r.turn && !turning) || parked
    const boreStart = Math.abs(r.entry ?? 5) + 4 - 2 * Math.PI - 9.1
    const progress = inside ? r.tunnel + boreStart : r.distance
    if (this.lastProgress !== progress || t < this.seen) {
      this.lastProgress = progress
      this.seen = t
    }
    const target = progress + (turning || parked ? 0 : r.speed * bound(t - this.seen, 0, 0.095))
    const shift = dt ? 1 - Math.exp(-dt * 13) : 1
    if (parked || turning || this.inside !== inside || Math.abs(this.d - target) > 6 || this.d == null)
      this.d = target
    else this.d += r.speed * dt + (target - this.d - r.speed * dt) * shift
    this.inside = inside
    const d = this.d
    this.x = (this.x ?? r.x) + (r.x - (this.x ?? r.x)) * shift
    // 侧洞位于里程桩横向。四米半径转过直角后，沿洞轴前进。
    if (this.lastArc !== r.tunnel) {
      this.arcStamp = t
      this.lastArc = r.tunnel
    }
    const curve = r.tunnel + r.speed * bound(t - (this.arcStamp ?? t), 0, 0.09)
    const arc = turning ? Math.min(Math.PI / 2, curve / 4) : 0
    const x = turning
      ? r.entry + r.turn * (4 * (1 - Math.cos(arc)) + Math.max(0, curve - 2 * Math.PI))
      : inside
        ? 0
        : this.x
    const z = -4 * Math.sin(arc)
    const y = turning ? -r.turn * arc : -r.sideSpeed * 0.021
    const mist = inside
      ? 0.018 - 0.012 * bound(d / tunnelLength, 0, 1)
      : 0.018 + 0.017 * fogBank(d) + r.wet * 0.017
    this.speed?.(r.speed, inside ? roadClock(r) : r.distance >= 22800 ? 'AM ' + station(s) : 'km/h')
    if (this.glass) {
      this.glass.wet.value = r.wet
      this.glass.damage.value = r.damage
    }
    this.car.position.set(x, 0, z)
    this.car.rotation.y = y
    if (this.wheel) this.wheel.rotation.z = r.steer * 0.54
    this.panelLight.position.set(x - 0.76 * Math.sin(y), 1.16, z - 0.76 * Math.cos(y))
    w.fill.intensity = 0.31
    w.key.intensity = 0.24
    w.rim.intensity = 0.11
    w.motes.visible = false
    w.scene.fog.density = mist * 0.88
    w.scene.fog.color.setRGB(0.169, 0.182, 0.19)
    this.main.visible = !inside
    this.back.visible = parked
    this.end.visible = parked || (inside && r.tunnel > tunnelLength - 62)
    this.end.position.z = parked ? 0 : r.tunnel - tunnelLength
    const exit = nextExit({ ...s, road: r }),
      gap = exit.at - d
    this.tunnel.visible = inside || (gap < 175 && gap > -7)
    // 左右侧洞从远处开始就绘制同一套管线、路面和灯，不用空洞遮掩转弯。
    const bore = inside ? d : turning ? curve + boreStart : 0
    this.tunnel.rotation.y = inside ? 0 : (-exit.sign * Math.PI) / 2
    this.tunnel.position.set(inside ? 0 : sweep(d, gap) + (9.1 + bore) * exit.sign, 0, inside ? 0 : -gap)
    const tube = this.tube
    tube.distanceM.value = bore
    tube.lights.value = inside ? (parked ? 0.06 : 1) : turning ? arc / (Math.PI / 2) : 0
    this.roof.scale.z = 198 + Math.min(80, bore)
    this.roof.position.z = this.roof.scale.z / 2 - 198
    this.rows.forEach((a, i) => {
      a.position.z = 54 - i * 18 + (bore % 18)
      a.visible = a.position.z <= bore - 1
    })
    for (const [i, lamp] of this.tubes.entries()) {
      const line = Math.floor((bore - (parked ? p.z - map.spawn.z : 0)) / 18) + i - 1
      lamp.position.set(0, 4.1, bore - line * 18)
      lamp.color.set(line % 4 >= 2 ? 0xabcdda : 0xf1ab64)
      lamp.intensity = line < 1 ? 0 : 22 + 8 * Math.sin(line * 3.5)
    }
    u.distanceM.value = d
    u.atRest.value = +parked
    u.tunnel.value = inside ? d / tunnelLength : 0
    u.lights.value = parked ? 0.06 : r.started ? 1 : 0.48
    u.high.value = +r.high
    u.mist.value = mist
    u.head.value.set(x, -y)
    for (const [i, a] of this.headlamps.entries()) {
      const off = (2 * i - 1) * 0.83
      a.position.set(
        x + off * Math.cos(y) - 2.34 * Math.sin(y),
        0.79,
        z - 2.34 * Math.cos(y) - off * Math.sin(y),
      )
      a.target.position.set(x - Math.sin(y) * 21, 0.15, z - Math.cos(y) * 21)
      a.intensity = parked ? 0 : r.high ? 350 : 186
    }
    const b = nextBreak({ ...s, road: r }),
      dx = b.at - d
    const flood = b.kind === 'wash' && !inside && dx < 170 && dx > -40
    u.flood.value.set(b.lane, flood ? dx : -500)
    this.gauges.visible = flood
    this.gauges.position.set(b.lane + sweep(d, dx + 7), 0, -dx - 7)
    const shadow = b.kind === 'shadow' && !inside && dx < 129 && dx > -2
    this.obstacle.visible = b.kind === 'wall' && !inside && dx < 165 && dx > -3 && b.at < 27700
    this.obstacle.position.set(sweep(d, dx), 0, -dx)
    for (const [i, a] of this.halves.entries()) {
      const sign = 2 * i - 1,
        end = b.lane + sign * b.gap
      a.scale.x = Math.abs(9 * sign - end)
      a.position.x = (end + sign * 9) / 2
    }
    for (const [i, a] of this.studs.entries()) a.position.x = b.lane + (i - 1) * 1.21
    u.junction.value.set(gap, exit.sign)
    this.crossing.visible = !inside && gap < 196 && gap > -7
    this.crossing.position.set(sweep(d, gap) + 9 * exit.sign, 0, -gap)
    this.crossing.rotation.y = exit.sign < 0 ? Math.PI : 0
    const bridge = 340 + Math.ceil((d - 361) / 750) * 750 - d
    this.viaduct.visible = !inside && bridge < 196
    this.viaduct.position.set(sweep(d, bridge), 0, -bridge)
    this.sign.mesh.visible = !inside && gap < 182 && gap > -5
    if (this.sign.mesh.visible) {
      this.sign.put((exit.sign < 0 ? '← ' : '') + exit.number + (exit.sign > 0 ? ' →' : ''))
      this.sign.mesh.position.set(sweep(d, gap) + exit.sign * 6.95, 2.36, -gap - 5.45)
    }
    this.warning.mesh.visible = b.kind !== 'shadow' && !inside && dx > 40 && dx < 178 && b.at < 27700
    if (this.warning.mesh.visible) {
      this.warning.put(b.kind === 'wash' ? '≈  50' : b.lane === 0 ? '↓' : b.lane > 0 ? '↘' : '↙')
      this.warning.mesh.position.set(sweep(d, dx - 40) - 7.63, 1.85, 40 - dx)
    }
    if (dt) {
      w.localBody.visible = parked
      if (!parked) {
        w.torch.visible = false
        for (const actor of w.actors.values()) actor.root.visible = false
        const rider = r.driver && p.id !== r.driver
        cam.position.copy(root.position)
        const off = rider ? (p.id % 2 ? -0.32 : 0.32) : 0
        cam.position.x += x + off * Math.cos(y) - 0.32 * Math.sin(y)
        cam.position.y += 1.246 + Math.sin(t * 19) * r.speed * 0.00019
        cam.position.z += z - 0.32 * Math.cos(y) - off * Math.sin(y)
        cam.rotation.set(
          bound(p.pitch, -0.73, 0.44) - 0.016,
          p.yaw + y,
          options.motion ? -0.005 * r.steer : 0,
          'YXZ',
        )
        cam.updateMatrixWorld()
        this.rear.position.set(x - 1.66, 1.52, 0.23)
        this.rear.intensity = r.pressure * 2
        if (shadow) {
          const lunge = r.high ? bound(1 - dx / 24, 0, 1) : 0
          const at = sweep(d, dx) + b.lane * (1 - lunge) + x * lunge
          w.enemy.update(
            {
              x: root.position.x + at,
              z: root.position.z - dx,
              yaw: Math.PI,
              active: true,
              mode: 'hunt',
              foot: t * 2,
            },
            cam,
            t,
            dt,
          )
          w.enemy.root.position.y = 0
        } else if (r.pressure > 0.09) {
          const pos = new T.Vector3(x - 1.58, -0.23, 5.4 - 6.23 * r.pressure).add(root.position)
          w.enemy.update(
            { x: pos.x, z: pos.z, yaw: -Math.PI * 0.51, active: true, mode: 'hunt', foot: t * 2 },
            cam,
            t,
            dt,
          )
          w.enemy.root.position.y = -0.34
        }
      }
    }
    u.eye.value.copy(cam.position).sub(root.position)
    this.tunnel.worldToLocal(tube.eye.value.copy(cam.position))
  }
}
