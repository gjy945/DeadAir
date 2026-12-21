import * as T from './vendor/three.module.min.js'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'
import { receiveRoomLight } from './grounding.js'
import { matchOutput } from './optics.js'
import { label } from './props.js'
import { deckNames, donor, doubleFlash, rushAt } from './motor-ramp.js'

// 解析最近两排灯管的漫反射和粗糙高光。每层按坡面投影灯位，灯光不能穿楼板。
function irradiance(m, beam, age) {
  const encode = m.onBeforeCompile
  m.customProgramCacheKey = () => 'parking-sodium-2'
  m.onBeforeCompile = (shader, renderer) => {
    encode.call(m, shader, renderer)
    shader.uniforms.headlights = beam
    shader.uniforms.asphaltAge = { value: age }
    shader.vertexShader =
      'varying vec3 deckPos;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\ndeckPos=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
    shader.fragmentShader =
      'uniform sampler2D asphaltAge; uniform vec4 headlights[4]; varying vec3 deckPos;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 local=deckPos.xz-vec2(141.7,193.7);
      bool end=abs(local.x)>13.;
      float crossLane=end?local.x:local.y;
      float grade=(!end&&local.y<0.)?2.-local.x/6.5:0.;
      float floorY=clamp(floor((deckPos.y-grade+.14)/4.),0.,5.);
      float above=deckPos.y-grade-4.*floorY;
      vec3 N=normalize(inverseTransformDirection(normal,viewMatrix));
      vec3 V=normalize(cameraPosition-deckPos);
      vec3 spill=vec3(0.);
      float edge=abs(abs(crossLane)-17.55);
      float fall=1.-.47*smoothstep(3.4,4.6,edge);
      vec2 stainUV=deckPos.xz*.098+vec2(1.17,2.73)*floorY;
      vec3 stain=texture2D(asphaltAge,stainUV).rgb;
      float contact=1.-smoothstep(.01,1.17,above);
      float damp=1.-smoothstep(.21,.50,dot(stain,vec3(.33)));
      float wet=mix(1.-roughnessFactor,.83,damp*contact*.74);
      float haze=0.;
      // 转角处将两条车道的灯池做交叠，避免在坡脚切出一条明暗分界。
      float blend=smoothstep(11.1,14.9,abs(local.x));
      for(int row=0;row<2;row++){
        bool axis=row==0;
        float weight=axis?blend:1.-blend;
        if(weight<.001)continue;
        float lane=axis?local.x:local.y;
        float run=axis?local.y:local.x;
        for(int k=0;k<2;k++){
        float cell=floor(run/8.84)+float(k);
        if(abs(cell)>(axis?2.:1.))continue;
        vec2 xy=vec2(sign(lane)*17.55,8.84*cell);
        if(!axis)xy=xy.yx;
        float h=(!axis&&local.y<0.)?2.-xy.x/6.5:0.;
        h+=4.*round((grade-h)/4.);
        vec3 L=vec3(xy.x-local.x,h+floorY*4.+3.16-deckPos.y,xy.y-local.y);
        float sq=dot(L,L);
        // 沿相机到表面的线段积分灯下尘雾，在墙面和车体处截断。
        vec3 aerosol=L-vec3(0.,.87,0.);
        float nearT=dot(aerosol,V);
        float reach=length(cameraPosition-deckPos);
        vec3 off=aerosol-V*clamp(nearT,0.,reach);
        haze+=weight*exp(-dot(off,off)*.43)*smoothstep(.25,3.,reach);

        L=normalize(L);
        float nl=max(0.,dot(N,L));
        float shiny=pow(max(0.,dot(N,normalize(V+L))),mix(12.,170.,wet*wet));
        shiny*=.55+1.3*damp;

        bool mercury=mod(cell+floorY+3.*sign(lane),5.)==0.;
        vec3 lamp=mercury?vec3(.54,.87,.93):vec3(1.,.63,.32);
        spill+=lamp*(diffuseColor.rgb*(.22+nl*1.55)+vec3(.055+.48*wet*wet)*shiny)*(14./(3.+sq))*fall*weight;
        }
      }
      for (int n=0;n<4;n++){
      vec4 lamps=headlights[n];
      vec2 delta=deckPos.xz-lamps.xz;
      float forward=delta.x*lamps.w;
      float d=abs(abs(delta.y)-.66);
      float beam=exp(-d*d/(.14+forward*forward*.027))*smoothstep(1.8,3.,forward)*(1.-smoothstep(4.,22.,forward));
      spill+=vec3(1.,.8,.53)*beam*exp(-abs(deckPos.y-lamps.y)*1.7)*(.36+diffuseColor.rgb);
      if(n<3 && abs(deckPos.y-lamps.y)<.08){
        float shadow=length(delta*vec2(.43,.95));
        spill*=mix(.05,1.,smoothstep(.6,1.22,shadow));
      }
      }
      // 车轮带积尘、施工缝和开裂的水泥泛光。
      float tracks=abs(abs(abs(crossLane)-17.55)-.94);
      float joints=min(abs(mod(deckPos.x,4.42)-2.21),abs(mod(deckPos.z,4.42)-2.21));
      float surfaceMask=smoothstep(.87,.99,N.y);
      float joint=1.-smoothstep(.012,.025+fwidth(joints),joints);
      spill*=1.-surfaceMask*(.21*(1.-smoothstep(.08,.4,tracks))+.48*joint);
      spill*=mix(vec3(1.),.46+stain*.97,contact*.75);
      float toe=mix(1.,.42+.58*smoothstep(.0,.46,above),1.-abs(N.y));
      outgoingLight=toe*(outgoingLight*.28 + spill + diffuseColor.rgb*vec3(.046,.066,.088));
      vec3 air=vec3(.042,.053,.058);
      outgoingLight=mix(outgoingLight,air,1.-exp(-length(cameraPosition-deckPos)*.008));
      outgoingLight+=vec3(.049,.033,.017)*haze;
      #include <opaque_fragment>`,
      )
  }
}
export function makeRamp(world) {
  const { scene, tex, map, glow } = world,
    { ramp } = map
  const root = new T.Group(),
    batches = new Map(),
    materials = new Map()
  root.name = 'motor-decks'
  scene.add(root)
  const beam = { value: Array.from({ length: 4 }, () => new T.Vector4()) }
  const sources = new Map()
  const make = (key, color, roughness, metalness = 0) => {
    if (!sources.has(key)) {
      const scan = tex[key].clone()
      scan.colorSpace = T.SRGBColorSpace
      scan.needsUpdate = true
      sources.set(key, scan)
    }
    const map = sources.get(key)
    return new T.MeshStandardMaterial({
      map,
      color,
      normalMap: tex[key + '-n'],
      normalScale: new T.Vector2(0.8, 0.8),
      roughnessMap: tex[key + '-arm'],
      roughness,
      metalness,
      aoMap: tex[key + '-arm'],
      aoMapIntensity: 0.9,
      envMapIntensity: 0.65,
    })
  }
  const slab = make('concrete_floor_worn_02', 0xb2b2ab, 0.81)
  const cement = make('concrete', 0xe2dccf, 1)
  const yellow = make('concrete', 0xf4af36, 0.83)
  const line = make('concrete_floor_worn_02', 0xffcd6e, 0.92)
  const iron = make('rusty_metal_04', 0x848d8e, 0.82, 0.49)
  const pipe = make('rusty_metal_04', 0xb95939, 0.74, 0.35)
  const black = make('concrete', 0x383d3e, 0.99)
  const warm = new T.MeshBasicMaterial({ color: new T.Color(2.4, 1.55, 0.76) })
  const cold = new T.MeshBasicMaterial({ color: new T.Color(0.88, 1.74, 2.02) })
  function part(m, g) {
    if (!batches.has(m)) batches.set(m, [])
    batches.get(m).push(g)
  }
  function box(m, x, y, z, w, h, d, k = 0, angle = 0) {
    const g = new T.BoxGeometry(w, h, d)
    const { position: p, normal: n, uv } = g.attributes
    const period = m === iron ? 1.4 : m === slab ? 4.2 : 3.1
    for (let i = 0; i < p.count; i++) {
      const u = n.getX(i) ? p.getZ(i) + z : p.getX(i) + x
      const v = n.getY(i) ? p.getZ(i) + z : p.getY(i) + y
      uv.setXY(i, u / period, v / period)
    }
    if (k) g.applyMatrix4(new T.Matrix4().makeShear(k, 0, 0, 0, 0, 0))
    part(m, g.rotateY(angle).translate(x, y, z))
  }
  function conduit(x, y, z, d, r, side) {
    const g = new T.CylinderGeometry(r, r, d, 16)
    g.rotateX(Math.PI / 2)
    if (!side) g.rotateY(Math.PI / 2)
    part(pipe, g.translate(x, y, z))
  }
  const shadowMat = new T.MeshBasicMaterial({
    map: glow,
    color: 0x020202,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  })
  function shadow(x, y, z, w, d) {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, d), shadowMat)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, y + 0.012, z)
    root.add(mesh)
    return mesh
  }
  function halo(parent, x, y, z, color, size, opacity) {
    const light = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color,
        transparent: true,
        opacity,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    light.scale.setScalar(size)
    light.position.set(x, y, z)
    parent.add(light)
    return light
  }
  for (const a of ramp.space.slabs) {
    const w = a.x1 - a.x0,
      d = a.z1 - a.z0,
      k = (a.y1 - a.y0) / w
    box(slab, a.x0 + w / 2, (a.y0 + a.y1) / 2 - 0.16, a.z0 + d / 2, w, 0.32, d, k)
  }
  // 中庭外的黑暗在护栏外继续，不用白色雾底填满天井。
  const voidMat = new T.MeshBasicMaterial({ color: 0x080c10, fog: false })
  box(voidMat, 141.7, -0.4, 193.7, 46, 0.1, 46)
  box(voidMat, 141.7, 32, 193.7, 47, 0.2, 47)
  box(voidMat, 118.8, 15, 193.7, 0.2, 34, 47)
  for (const z of [170.9, 216.5]) box(voidMat, 141.7, 15, z, 47, 34, 0.2)
  box(cement, 163.96, 12.48, 193.7, 0.32, 17.04, 44.2)
  box(voidMat, 164.45, 26.5, 193.7, 0.2, 11.1, 47)
  for (const [z, d] of [
    [182, 20.8],
    [206.7, 18.2],
  ])
    box(cement, 163.96, 1.98, z, 0.32, 3.96, d)
  for (const z of [192.25, 197.75]) box(cement, 166.4, 1.98, z, 5.2, 3.96, 0.3)
  box(slab, 166.4, -0.16, 195, 5.2, 0.32, 5.2)
  box(cement, 166.4, 4.12, 195, 5.2, 0.32, 5.2)
  box(warm, 166.4, 3.77, 195, 0.2, 0.1, 1.4)
  box(cement, 128.65, 1.99, 176.15, 0.1, 3.98, 9.1)
  box(cement, 154.75, 20.54, 176.15, 0.1, 1.08, 9.1)
  for (let f = 0; f < 6; f++) {
    const y = 4 * f
    for (const { x, z } of ramp.pillars) {
      if (f === 5) continue
      box(cement, x, y + 1.82, z, 0.66, 3.64, 0.66)
      box(cement, x, y + 3.46, z, 0.94, 0.36, 0.94)
      box(yellow, x, y + 0.61, z, 0.672, 1.2, 0.672)
      for (let j = 0; j < 3; j++) box(black, x, y + 0.16 + j * 0.38, z, 0.677, 0.135, 0.677)
      shadow(x, y, z, 2.3, 2.3)
      const s = x > 141.7 ? 1 : -1
      if (Math.abs(x - 141.7) < 15 && z < 190)
        label(deckNames[f], x + s * 0.343, y + 1.88, z, 0.54, 0.44, (s * Math.PI) / 2, 0xe6cc83, null, root)
    }
    for (const side of [true, false])
      for (const sign of [-1, 1]) {
        const north = !side && sign < 0
        if (north && f === 5) continue
        const span = side ? 44.2 : 26,
          grade = north ? -4 / 26 : 0
        function strip(m, t, v, r, w, h, d) {
          box(
            m,
            141.7 + (side ? sign * r : t),
            y + v + (north ? 2 + grade * t : 0),
            193.7 + (side ? t : sign * r),
            side ? d : w,
            h,
            side ? w : d,
            grade,
          )
        }
        for (const r of [13.1, 21.97]) {
          const n = r < 15 ? 26 : span
          strip(cement, 0, 0.31, r, n, 0.62, 0.22)
          strip(iron, 0, 1.035, r, n, 0.095, 0.115)
          strip(iron, 0, 0.77, r, n, 0.055, 0.07)
          for (let i = 0; i <= 10; i++) strip(iron, (i / 10 - 0.5) * n, 0.8, r, 0.066, 0.48, 0.066)
        }
        for (let j = -3; j <= 3; j++) strip(line, j * 3.72, 0.004, 17.55, 1.95, 0.008, 0.105)
        for (const r of [13.95, 21.15]) strip(line, 0, 0.005, r, 26, 0.009, 0.087)
        if (!north && f < 5) {
          const x = side ? 141.7 + sign * 19.32 : 141.7,
            z = side ? 193.7 : 193.7 + sign * 19.32
          conduit(x, y + 3.27, z, span, 0.084, side)
          conduit(x + 0.25, y + 3.27, z + 0.25, span, 0.039, side)
        }
        for (let i = side ? -2 : -1; i <= (side ? 2 : 1); i++) {
          const t = 8.84 * i,
            mercury = (i + f + 3 * sign) % 5 === 0
          const x = 141.7 + (side ? sign * 17.55 : t),
            z = 193.7 + (side ? t : sign * 17.55),
            h = y + 3.16 + (north ? 2 + t * grade : 0)
          if (f === 5 || (north && f === 4)) {
            strip(iron, t, 1.61, 21.91, 0.12, 3.22, 0.12)
            strip(iron, t, 3.24, 19.7, 0.08, 0.12, 4.52)
          } else {
            strip(cement, t, 3.49, 17.55, 0.46, 0.38, 9)
            strip(iron, t, 3.28, 17.55, 0.1, 0.23, 0.08)
          }
          strip(iron, t, 3.2, 17.55, 1.76, 0.12, 0.38)
          for (const r of [17.46, 17.64]) strip(mercury ? cold : warm, t, 3.115, r, 1.64, 0.06, 0.065)
          halo(root, x, h - 0.14, z, mercury ? 0x91daee : 0xffc380, 2.8, 0.23)
          if (side) {
            strip(iron, t, 3.27, 19.32, 0.13, 0.21, 0.21)
            if (Math.abs(i) < 2 || sign < 0) strip(line, t, 0.006, 20, 0.074, 0.012, 3.52)
          }
        }
      }
    for (const z of [176.15, 211.25]) {
      if (f === 5 && z === 176.15) continue
      const k = z < 190 ? -4 / 26 : 0,
        h = y + (k ? 2 : 0)
      for (const dir of [-1, 1])
        box(line, 141.7, h + 0.016, z + dir * 0.44, 1.2, 0.014, 0.17, k, dir * (k ? -0.82 : 0.82))
    }
  }
  for (let f = 0; f < 6; f++) {
    label(deckNames[f], 163.79, 4 * f + 1.91, 184, 2.8, 1.62, -Math.PI / 2, 0xd7c5a1, null, root)
    if (f > 0 && f < 5)
      label(deckNames[f], 120.25, 4 * f + 1.82, 180.658, 0.62, 0.37, 0, 0xe1d0ad, 0x283733, root)
  }
  label('←   B1', 164.45, 1.87, 192.415, 1.0, 0.42, 0, 0xedda97, 0x203d38, root)
  label('B1  维修间', 127.975, 5.8, 189.24, 0.63, 0.22, -Math.PI / 2, 0xe3d499, 0x203d38, root)
  for (const [material, geos] of batches) {
    const mesh = new T.Mesh(mergeGeometries(geos), material)
    mesh.receiveShadow = true
    root.add(mesh)
    geos.forEach((g) => g.dispose())
  }
  function asset(gl, x, y, z, width, angle = 0) {
    const body = gl.scene.clone(true),
      pivot = new T.Group()
    const b = gl.bounds,
      c = b.getCenter(new T.Vector3())
    body.position.sub(new T.Vector3(c.x, b.min.y, c.z))
    const frame = new T.Group()
    frame.add(body)
    frame.scale.setScalar(width / (b.max.x - b.min.x))
    pivot.add(frame)
    pivot.position.set(x, y, z)
    pivot.rotation.y = angle
    body.traverse((o) => {
      if (o.isMesh) {
        if (!materials.has(o.material)) materials.set(o.material, o.material.clone())
        o.material = materials.get(o.material)
        o.receiveShadow = true
      }
    })
    root.add(pivot)
    return pivot
  }
  asset(map.cast.tool_cart, 121.3, 4, 190, 1.28)
  const boxKit = asset(map.cast.metal_toolbox, 121.3, 4.975, 190, 0.48)
  shadow(121.3, 4, 190, 2.55, 1.77)
  function vehicle(a, rotation) {
    const model = asset(map.cast.car, a.x, a.baseY, a.z, 4.62, rotation)
    const shell = model.children[0]
    shell.rotation.y = Math.PI
    shell.position.y = 0.235
    shell.scale.z *= 0.88
    const wheels = []
    for (const x of [-1.36, 1.42])
      for (const side of [-1, 1]) {
        const wheel = new T.Group()
        model.add(wheel)
        wheel.position.set(x, 0.352, side * 0.927)
        for (const [name, width] of [
          ['old_tyre', 0.705],
          ['rusted_wheel_rim_01', 0.46],
        ]) {
          const scan = map.cast[name]
          const item = asset(scan, 0, -width * 0.5, 0, width, side < 0 ? Math.PI : 0)
          wheel.add(item)
        }
        wheels.push(wheel)
      }
    const lamps = new T.Group()
    model.add(lamps)
    for (const sign of [-1, 1]) {
      halo(lamps, 2.116, 0.818, sign * 0.641, 0xffb448, 1.56, 0.87)
      halo(lamps, 2.121, 0.818, sign * 0.641, 0xffedcb, 0.49, 1)
    }
    return { model, lamps, wheels, contact: shadow(a.x, a.baseY, a.z, 6.9, 3.64) }
  }
  const parked = ramp.cars.map((a, i) => vehicle(a, i === 2 ? Math.PI : 0))
  const moving = vehicle({ x: 0, baseY: 0, z: 0 }, 0)
  matchOutput(root)
  receiveRoomLight(root, world.u)
  const lit = new Set()
  root.traverse((o) => {
    if (o.material?.isMeshStandardMaterial) lit.add(o.material)
  })
  for (const material of lit) irradiance(material, beam, tex.floorAge)
  return (p, s, t) => {
    root.visible = p.x < 212 && p.z > 148
    if (!root.visible) return
    for (const [key, scan] of sources) {
      if (scan.source === tex[key].source) continue
      scan.source = tex[key].source
      scan.anisotropy = tex[key].anisotropy
      scan.needsUpdate = true
    }
    boxKit.visible = !s.repair
    const active = donor(s) - 1,
      blink = doubleFlash(t)
    beam.value[3].set(0, 0, 0, 0)
    parked.forEach(({ lamps, model }, i) => {
      lamps.visible = i === 2 ? s.repair === 3 : i === active ? blink && !(s.repair > 1) : true
      beam.value[i].set(
        model.position.x,
        model.position.y,
        model.position.z,
        lamps.visible ? (i === 2 ? -1 : 1) : 0,
      )
    })
    moving.model.visible = moving.contact.visible = !!s.rush
    if (s.rush) {
      const car = rushAt(s.rush, t)
      for (const wheel of moving.wheels) wheel.rotation.z = -car.d / 0.352
      moving.model.position.set(car.x, car.baseY, car.z)
      moving.model.rotation.y = s.rush.sign > 0 ? 0 : Math.PI
      moving.contact.position.set(car.x, car.baseY + 0.015, car.z)
      beam.value[3].set(car.x, car.baseY, car.z, s.rush.sign)
    }
  }
}
