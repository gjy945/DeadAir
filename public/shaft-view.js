import { releaseTextures } from './bitmaps.js'
import * as T from './vendor/three.module.min.js'
import { HDRLoader } from './vendor/HDRLoader.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'
import { matchOutput } from './optics.js'
import { surface } from './exterior.js'
import { prepare } from './objects.js'
import { weather } from './estate-finish.js'
import { turns, flight, deckY, tideWindow, dialPhase } from './spiral.js'

const V = T.Vector3,
  up = new V(0, 1, 0)
const wood = 'old_planks_02',
  stair = 'stair_planks',
  trim = 'weathered_peeling_timber',
  iron = 'rusty_metal_04',
  plaster = 'peeling_painted_wall',
  tile = 'blue_floor_tiles_01'
// 四面墙的局部坐标绕井心连续旋转。每条梯道两盏灯，按最近一圈的实测灯位
// 积分墙面漫反射，避免看向下层时只剩白点。近处额外计算动态投影。
function spill(m, windowUniform) {
  const original = m.onBeforeCompile
  m.customProgramCacheKey = () => 'shaft-illumination-1'
  m.onBeforeCompile = (shader) => {
    original(shader)
    shader.uniforms.seaWindow = windowUniform
    shader.fragmentShader =
      'uniform vec3 seaWindow;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec2 xy=estatePos.xz-vec2(39.,26.);
    float along,side;
    if(abs(xy.x)>abs(xy.y)){
      side=xy.x<0.?0.:2.;
      along=13.+sign(xy.x)*xy.y;
    }else{
      side=xy.y<0.?1.:3.;
      along=13.-sign(xy.y)*xy.x;
    }
    float inward=14.95-max(abs(xy.x),abs(xy.y));
    float warm=1.-step(12.,along);
    float dx=along-mix(19.6,4.65,warm);
    float phase=estatePos.y-141.28+1.56*side-mix(1.17,2.73,warm);
    float dy=mod(phase+3.65,6.24)-3.65;
    float level=round(-phase/6.24);
    float valid=step(0.,level)*step(level,21.)*step(-.01,inward);
    vec3 delta=vec3(dx,dy,inward-.32);
    float stain=texture2D(aging,estatePos.xy*.15+estatePos.zy*.24).r;
    float variance=.65+.34*sin(level*12.36+side*31.+warm*18.);
    float salt=texture2D(aging,vec2((along+level*4.12)*.076,estatePos.y*.036)).r;
    float moisture=clamp((level*.016+.21)*mineral+.34*(1.-salt),0.,.7);
    outgoingLight*=mix(vec3(1.05),vec3(.56,.81,.88),moisture);
    outgoingLight*=1.-.49*exp(-inward*inward*7.)*valid;
    float pool=exp(-.28*dx*dx-.17*delta.z*delta.z)*smoothstep(-3.68,-2.74,dy)*(1.-smoothstep(.1,1.86,dy));
    float falloff=pool*(.65+1.62/(.3+dot(delta,delta)))*valid;
    vec3 warmth=mix(vec3(.49,.74,1.03),vec3(1.16,.68,.39),warm);
    outgoingLight+=diffuseColor.rgb*warmth*falloff*(1.35+stain)*variance;
    vec3 win=estatePos-seaWindow;
    if(win.z>.01&&win.z<7.75&&abs(win.x)<3.88&&abs(win.y)<1.84){
      vec2 aperture=win.xy+vec2(-.34,.43)*win.z;
      float edge=min(1.71-abs(aperture.x),1.09-abs(aperture.y));
      float frame=min(abs(aperture.y+.11),abs(mod(aperture.x+.435,.87)-.435));
      outgoingLight+=diffuseColor.rgb*vec3(.85,1.27,1.66)*smoothstep(-.09,.08,edge)*smoothstep(.025,.098,frame);
    }
    #include <opaque_fragment>
  `,
      )
  }
}
const materials = [wood, stair, trim, iron, plaster, tile]
const lit = (color) => new T.MeshBasicMaterial({ color })
const part = (group, g, m, x, y, z) => {
  const obj = new T.Mesh(g, m)
  obj.position.set(x, y, z)
  obj.castShadow = obj.receiveShadow = !m.isMeshBasicMaterial
  group.add(obj)
  return obj
}
// 真实比例取样，长墙、平台、踢脚线不共用一张拉长的 UV。
function box(w, h, d, period, offset) {
  const g = new T.BoxGeometry(w, h, d),
    uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 8)
    uv.setXY(
      i,
      ((face === 0 ? d : w) * uv.getX(i)) / period + offset,
      ((face === 1 ? d : h) * uv.getY(i)) / period + offset * 0.31,
    )
  }
  return g
}
function shell(view, put) {
  const { map } = view.w,
    { boxes, panels, treads, wings } = map.shaft
  const groups = new Map()
  let seed = 0
  const add = (name, g, x, y, z) => {
    const key = name + '-' + Math.floor(y / 25)
    if (!groups.has(key)) groups.set(key, { name, parts: [] })
    groups.get(key).parts.push(g.translate(x, y, z))
  }
  const build = (name, x, y, z, w, h, d, period = 2.75) =>
    add(name, box(w, h, d, period, (seed++ * 0.618) % 1), x, y, z)
  const rod = (name, a, b, r) => {
    const line = b.clone().sub(a),
      mid = a.clone().lerp(b, 0.5)
    const g = new T.CylinderGeometry(r, r, line.length(), 10, 1, true)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 6, uv.getY(i) * line.length() * 0.55)
    add(
      name,
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, line.normalize())),
      mid.x,
      mid.y,
      mid.z,
    )
  }
  for (const { x, z, bottom, w, d, h } of boxes) build(plaster, x, bottom + h / 2, z, w, h, d, 3.8)
  build(plaster, 39, map.space.ceiling + 0.1, 26, 30, 0.2, 30)
  build(tile, 39, -0.12, 26, 30, 0.24, 30)
  for (const s of panels) {
    const x = (s.x0 + s.x1) / 2,
      z = (s.z0 + s.z1) / 2
    const material = x < 24 && s.y0 < 8 ? tile : wood
    build(material, x, s.y0 - s.thickness / 2, z, s.x1 - s.x0, s.thickness, s.z1 - s.z0)
  }
  for (const s of treads) {
    for (let j = 0; j < s.steps; j++) {
      const u = (j + 0.5) / s.steps
      const g = box(3.9, 0.166, 0.396, 2.38, u)
      if (!s.alongZ) g.rotateY(Math.PI / 2)
      add(
        stair,
        g,
        s.x0 + 3.9 * (s.alongZ ? 0.5 : u),
        s.y0 + (s.y1 - s.y0) * u - 0.083,
        s.z0 + 3.9 * (s.alongZ ? u : 0.5),
      )
    }
  }
  for (const { s, side, from, to } of map.space.rails) {
    const at = (t, h, shift = 0) => {
      const u = from + (to - from) * t,
        edge = (1 + side) / 2
      return new V(
        s.x0 + (s.x1 - s.x0) * (s.alongZ ? edge : u) - (s.alongZ ? side * shift : 0),
        s.y0 + (s.y1 - s.y0) * u + h,
        s.z0 + (s.z1 - s.z0) * (s.alongZ ? u : edge) - (s.alongZ ? 0 : side * shift),
      )
    }
    const count = Math.ceil(at(0, 0).distanceTo(at(1, 0)) / 1.68)
    for (let i = 0; i <= count; i++) {
      const u = i / count
      rod(iron, at(u, -0.12), at(u, 1.02), 0.032)
      rod(iron, at(u, -0.03), at(u, 0.085), 0.059)
    }
    for (const h of [0.31, 0.69, 1.02])
      rod(h === 1.02 ? trim : iron, at(0, h), at(1, h), h === 1.02 ? 0.056 : 0.018)
    rod(iron, at(0, -0.22, 0.11), at(1, -0.22, 0.11), 0.107)
    if (s.steps) rod(iron, at(0, -0.22, 3.73), at(1, -0.22, 3.73), 0.1)
  }
  // 每圈上方的两根供水立管，楼梯平台下的三角托架与向下折转的扶手。
  for (let k = 0; k < turns * 4; k++) {
    const { x, z, dx, dz, y, start, end } = flight(k)
    const point = (u, h, v) => new V(x + u * dx - v * dz, y + h, z + u * dz + v * dx)
    for (const u of [3.2, 21]) {
      const h = u < start ? 0 : -1.56
      rod(iron, point(u, h - 0.27, -1.81), point(u, h - 0.27, 1.82), 0.108)
      rod(iron, point(u, h - 2.18, -1.8), point(u, h - 0.27, 1.64), 0.075)
    }
    for (const h of [0.16, 0.97]) {
      for (const [a, b, ya, yb] of [
        [k % 4 === 0 ? 1.91 : -1.89, start, h, h],
        [start, end, h, h - 1.56],
        [end, 27.9, h - 1.56, h - 1.56],
      ]) {
        rod(h > 0.5 ? trim : iron, point(a, ya, -1.85), point(b, yb, -1.85), h > 0.5 ? 0.045 : 0.083)
      }
    }
    for (const u of [4.65, 19.6]) {
      const h = u < start ? 2.73 : 1.17
      const pos = point(u, h, -1.73),
        tint = u < start ? 0xffc078 : 0xa3d6ee
      put('industrial_caged_sconce', pos.x, pos.y - 0.31, pos.z, Math.atan2(-dz, dx), 0.62)
      view.lamp(
        point(u, h, -1.41),
        point(u + 0.85, h - 2.75, -0.29),
        tint,
        k % 9 === 3 ? 12 : 34,
        false,
        point(u, h + 0.112, -1.624),
      )
    }
    if (k % 4 === 0) {
      const c = point(2.66, 1.75, -1.927)
      view.sign('B' + String(k / 4).padStart(2, '0'), c, Math.PI / 2)
    }
    if (k % 3 === 0) {
      const box = point(5.68, 1.43, -1.74)
      put('power_box_01', box.x, box.y, box.z, Math.atan2(-dz, dx), 0.72)
      for (const shift of [0, 0.084]) {
        rod(iron, point(5.68 + shift, 2.08, -1.81), point(5.68 + shift, 4.04, -1.81), 0.017)
        rod(iron, point(5.68 + shift, 4.04, -1.81), point(4.65 + shift, 4.04, -1.81), 0.017)
        rod(iron, point(4.65 + shift, 4.04, -1.81), point(4.65 + shift, 2.83, -1.81), 0.017)
      }
    }
    if (k % 5 === 1 || k === 0) {
      const curve = new T.CatmullRomCurve3([
        point(1.97, 4, -1.91),
        point(7.53, 2.68, -1.68),
        point(13, 3.37, -1.87),
        point(22, 2.39, -1.9),
      ])
      add(iron, new T.TubeGeometry(curve, 44, 0.023, 7), 0, 0, 0)
    }
  }
  for (const [x, z] of [
    [28, 15],
    [50, 37],
    [50, 15],
    [28, 37],
  ]) {
    for (const shift of [0, 0.26]) {
      rod(iron, new V(x + shift, 0, z), new V(x + shift, map.space.ceiling, z), shift ? 0.056 : 0.12)
    }
    for (let i = 0; i <= turns; i++)
      rod(iron, new V(x, deckY(i) - 0.23, z), new V(x, deckY(i) - 0.045, z), 0.17)
  }
  for (const { y, n, rooms } of wings) {
    build(iron, 24.12, y + 3.12, 39, 0.22, 0.22, 1.05)
    view.lamp(
      new V(24.42, y + 2.92, 39),
      new V(26, y + 0.28, 39),
      n ? 0x67baff : 0x89ffc3,
      41,
      false,
      new V(24.25, y + 3.08, 39),
    )
    for (const x of [6, 14.6, 21.5])
      view.lamp(new V(x, y + 3.2, 39), new V(x, y, 38.7), n ? 0xecd8aa : 0xcbffdc, 28, true)
    build(trim, 13.63, y + 0.38, 40.89, 20.74, 0.74, 0.1)
    for (const { c, back } of rooms) {
      for (const sign of [-1, 1]) {
        build(trim, c + sign * 1.34, y + 1.44, 36.96, 0.16, 2.88, 0.33)
        build(trim, c + sign * 3.83, y + 0.15, (back + 37) / 2, 0.13, 0.31, 37 - back)
      }
      build(trim, c, y + 2.84, 36.95, 2.84, 0.16, 0.33)
      view.lamp(
        new V(c + 0.18, y + 3.12, back + 2.36),
        new V(c, y, back + 1.1),
        n === 1 || n === 7 ? 0xa8dafa : 0xffc48b,
        40,
        true,
      )
    }
  }
  for (const { parts, name } of groups.values()) {
    part(view.root, mergeGeometries(parts), view.m[name], 0, 0, 0)
    for (const g of parts) g.dispose()
  }
}
function station(view, o, put) {
  const { x, z, n, baseY: y, channel: i } = o
  const mount = new T.Group()
  mount.position.set(x, y, z)
  mount.rotation.y = o.rot
  view.root.add(mount)
  const metal = view.m[iron],
    timber = view.m[trim]
  const block = (x, y, z, w, h, d, m = timber) => part(mount, box(w, h, d, 1.3, 0.06), m, x, y, z)
  const lamp = part(mount, new T.SphereGeometry(0.04, 16, 12), lit(0xff9d4a), 0, 1.24, 0.28)
  let dial, pane, orb, ring
  if (n === 1) {
    pane = block(0, 1.81, -0.257, 3.54, 2.28, 0.015, lit(0xffffff))
    pane.material.map = view.sea
    const uv = pane.geometry.attributes.uv,
      standard = new T.BoxGeometry()
    for (let k = 0; k < uv.count; k++)
      uv.setXY(
        k,
        0.5 + (standard.attributes.uv.getX(k) - 0.5) * 0.222,
        0.502 + (standard.attributes.uv.getY(k) - 0.5) * 0.26,
      )
    standard.dispose()
    for (let j = -2; j <= 2; j++) block(j * 0.87, 1.81, -0.16, 0.068, 2.38, 0.13)
    for (const h of [0.67, 1.7, 2.95]) block(0, h, -0.16, 3.65, 0.077, 0.16)
    block(0, 0.62, -0.087, 3.86, 0.1, 0.4)
    block(0, 1.25, 0, 0.056, 0.32, 0.11, metal)
    lamp.position.set(0, 1.08, 0.06)
  } else if (n === 2) {
    put('vintage_grandfather_clock_01', x, y, z, 0, 2.63)
    const face = document.createElement('canvas')
    face.width = face.height = 512
    const c = face.getContext('2d')
    c.translate(256, 256)
    c.fillStyle = '#cec09a'
    c.fillRect(-256, -256, 512, 512)
    c.fillStyle = '#211c14'
    c.textAlign = 'center'
    c.font = 'bold 53px serif'
    for (let k = 0; k < 60; k++) {
      c.fillRect(-2, -249, 4, k % 5 === 0 ? 28 : 14)
      if (k % 5 === 0) c.fillText(String(k / 5 || 12), 0, -157)
      c.rotate(Math.PI / 30)
    }
    c.fillRect(-6, -139, 12, 152)
    c.rotate(1.23)
    c.fillRect(-7, -103, 14, 112)
    const map = new T.CanvasTexture(face)
    map.colorSpace = T.SRGBColorSpace
    part(
      mount,
      new T.CircleGeometry(0.219, 56),
      new T.MeshStandardMaterial({ map, roughness: 0.7 }),
      0,
      2.14,
      0.37,
    )
    part(mount, new T.TorusGeometry(0.228, 0.017, 12, 48), metal, 0, 2.14, 0.37)
    dial = new T.Group()
    dial.position.set(0, 1.65, 0.42)
    mount.add(dial)
    part(dial, new T.CylinderGeometry(0.016, 0.016, 0.81, 12), metal, 0, -0.39, 0)
    part(dial, new T.SphereGeometry(0.14, 32, 18), metal, 0, -0.81, 0).scale.z = 0.35
    lamp.position.set(0, 0.62, 0.42)
  } else if (n === 3 || n === 5) {
    const valve = n === 3
    if (!valve) put('old_military_compressor', x, y, z - 0.24, 0, 1.03)
    else {
      part(mount, new T.CylinderGeometry(0.135, 0.135, 3.52, 28), metal, 0, 1.76, -0.22)
      for (const h of [0.35, 1.16, 1.55, 2.78])
        part(mount, new T.CylinderGeometry(0.205, 0.205, 0.09, 24), metal, 0, h, -0.22)
    }
    block(0, 1.2, -0.02, 0.18, 0.21, 0.48, metal)
    ring = part(mount, new T.TorusGeometry(0.34, 0.043, 14, 48), metal, 0, 1.2, 0.25)
    for (let j = 0; j < 3; j++)
      part(ring, new T.CylinderGeometry(0.017, 0.017, 0.67, 10), metal, 0, 0, 0).rotation.z = (j * Math.PI) / 3
    lamp.position.set(0, 1.2, 0.31)
  } else if (n === 4 || n === 6) {
    block(0, 0.87, 0, 1.14, 0.09, 0.71)
    for (const a of [-0.45, 0.45]) block(a, 0.42, 0, 0.07, 0.84, 0.58, metal)
    put(
      n === 4 ? 'cassette_player' : 'vintage_radio_transceiver',
      x,
      y + 0.915,
      z,
      o.rot,
      n === 4 ? 0.24 : 0.41,
    )
    lamp.position.set(0.36, 0.97, 0.36)
  } else if (n === 7) {
    lamp.visible = false
    orb = part(
      mount,
      new T.SphereGeometry(0.42, 72, 48),
      new T.MeshStandardMaterial({
        color: 0x326882,
        metalness: 0.66,
        roughness: 0.17,
        normalMap: view.m[tile].normalMap,
        normalScale: new T.Vector2(0.14, 0.14),
        emissive: 0x146286,
        envMap: view.sea,
        envMapIntensity: 0.43,
      }),
      0,
      1.52,
      0,
    )
  } else {
    for (const side of [-1, 1]) {
      block(side * 0.56, 1.26, -0.09, 1.11, 2.52, 0.13)
      block(side * 1.13, 1.28, 0, 0.075, 2.56, 0.12, metal)
      block(side * 0.56, 0.25, 0.005, 1.08, 0.48, 0.053, metal)
      block(side * 0.56, 1.78, -0.015, 0.6, 0.73, 0.05, metal)
      block(side * 0.56, 1.78, 0.024, 0.48, 0.6, 0.025, lit(0x426b68))
      block(side * 0.56, 1, 0.065, 0.92, 0.08, 0.08, metal)
    }
    block(0, 2.63, 0, 0.82, 0.14, 0.09, lit(0x8effc1))
    view.lamp(new V(x + 0.5, y + 2.64, z), new V(x + 2, y, z), 0x88ffc4, 38)
  }
  view.animate.push((s, t) => {
    const done = n === 8 ? s.open : s.done.includes(n)
    let on = done
    if (pane) pane.material.color.setScalar(i === tideWindow(s.nonce) ? 0.37 : 0.002)
    if (dial) {
      const k = done ? 0 : dialPhase(t, s.nonce)
      dial.rotation.z = 0.46 * k
      on = Math.abs(k) < 0.36
    }
    if (n === 3) on = done || !!(s.flow & (1 << i))
    if (n === 4) on = done || !!s.tuning
    if (n === 5) on = done || s.winches?.channel === i
    if (ring) ring.rotation.z += (Number(on) * 0.51 - ring.rotation.z) * 0.28
    if (n === 6 && s.cable) {
      const u = (t - s.cable.at) / 0.56
      on = u >= 1 && u < s.cable.count + 0.38 && u % 1 < 0.38
    }
    if (orb) {
      orb.position.y = done ? 0.44 : 1.53 + 0.097 * Math.sin(t * 1.7)
      orb.rotation.y = 0.29 * t
      orb.material.emissiveIntensity = done ? 0 : 1.45 + (s.beam || 0) * 3
    }
    lamp.material.color.setHex(on ? 0x89ffd5 : 0xb1451a).multiplyScalar(on ? 2.43 : 0.84)
  })
}
export class ShaftView {
  constructor(w) {
    Object.assign(w, { notes: [], tracked: [], glows: [], effects: [] })
    this.w = w
    this.floors = []
    this.root = new T.Group()
    this.lamps = []
    this.animate = []
    this.textures = new Set()
    w.scene.add(this.root)
    this.ready = this.build()
  }
  warm() {
    return this.ready
  }
  update() {}
  sign(text, position, yaw) {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 144
    const c = canvas.getContext('2d')
    c.fillStyle = '#253f49'
    c.fillRect(0, 0, 256, 144)
    c.strokeStyle = c.fillStyle = '#e6ddbc'
    c.lineWidth = 3
    c.strokeRect(6, 6, 244, 132)
    c.font = 'bold 108px monospace'
    c.textAlign = 'center'
    c.fillText(text, 128, 110)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const material = new T.MeshStandardMaterial({ map, roughness: 0.57, normalMap: this.m[iron].normalMap })
    const mesh = part(this.root, new T.PlaneGeometry(0.83, 0.46), material, ...position.toArray())
    mesh.rotation.y = yaw
  }
  lamp(pos, target, color, power, ceiling = false, bulb = pos) {
    this.lamps.push({ pos, target, color, power })
    if (ceiling) {
      part(this.root, box(0.13, 0.41, 0.13, 1, 0), this.m[iron], pos.x, pos.y + 0.2, pos.z)
      part(this.root, new T.CylinderGeometry(0.12, 0.35, 0.2, 32), this.m[iron], pos.x, pos.y, pos.z)
    }
    const m = lit(color)
    m.color.multiplyScalar(2.1)
    part(this.root, new T.SphereGeometry(0.063, 14, 10), m, bulb.x, bulb.y - (ceiling ? 0.11 : 0), bulb.z)
  }
  async build() {
    const { w, root } = this,
      { map, scene } = w
    const slots = new Map()
    function put(name, ...pose) {
      if (!slots.has(name)) slots.set(name, [])
      slots.get(name).push(pose)
    }
    const [scans, sea] = await Promise.all([
      Promise.all(materials.map(surface)),
      new HDRLoader().loadAsync('/tex/hd/secluded_beach.hdr'),
    ])
    this.sea = sea
    this.textures.add(sea)
    sea.mapping = T.EquirectangularReflectionMapping
    const m = (this.m = Object.fromEntries(scans))
    for (const [, mat] of scans)
      for (const tex of Object.values(mat)) if (tex?.isTexture) this.textures.add(tex)
    if (this.disposed) {
      this.dispose()
      return
    }
    scene.userData.stairwell = true
    w.optics.u.hazeNoise.value = m[wood].bumpMap
    scene.environment = sea
    scene.environmentIntensity = 0.085
    scene.fog.color.setHex(0x415363)
    scene.background = scene.fog.color
    m[plaster].color.setHex(0x89daff)
    m[iron].metalnessMap = m[iron].roughnessMap
    m[iron].metalness = 0.76
    m[wood].roughness = 0.73
    m[stair].roughness = 0.68
    shell(this, put)
    put('vintage_suitcase', 24.75, deckY(0), 38.05, 0.32, 0.46)
    put('metal_toolbox', 24.92, deckY(0), 36.95, 0.38, 0.21)
    for (const f of map.shaft.furnishings) put(f.name, f.x, f.y, f.z, f.yaw, null, f)
    for (const o of map.items) station(this, o, put)
    const loader = new GLTFLoader()
    await Promise.all(
      [...slots].map(async ([name, poses]) => {
        const { batches, size } = prepare(name, (await loader.loadAsync('/models/' + name + '.glb')).scene)
        for (const { geometry, material } of batches) {
          for (const t of Object.values(material)) if (t?.isTexture) this.textures.add(t)
          const mesh = new T.InstancedMesh(geometry, material, poses.length)
          const obj = new T.Object3D()
          for (const [i, [x, y, z, yaw, h, f]] of poses.entries()) {
            const scale = h
              ? h / size.y
              : Math.min(
                  (f.alongZ === false ? f.width : f.depth) / size.x,
                  (f.alongZ === false ? f.depth : f.width) / size.z,
                  2.46 / size.y,
                )
            obj.scale.setScalar(scale)
            obj.position.set(x, y + (size.y * scale) / 2, z)
            obj.rotation.y = yaw
            obj.updateMatrix()
            mesh.setMatrixAt(i, obj.matrix)
          }
          mesh.castShadow = mesh.receiveShadow = true
          root.add(mesh)
        }
      }),
    )
    if (this.disposed) {
      this.dispose()
      return
    }
    matchOutput(root)
    for (const name of materials) {
      weather(
        m[name],
        m[iron].roughnessMap,
        name === plaster ? 0.012 : 0.007,
        name === plaster || name === tile,
      )
      spill(m[name], w.optics.u.seaWindow)
    }
    const shadows = w.renderer.shadowMap
    const { enabled, type, autoUpdate, needsUpdate } = shadows
    this.shadowState = { enabled, type, autoUpdate, needsUpdate }
    Object.assign(shadows, { enabled: true, type: T.PCFShadowMap, autoUpdate: false })
    this.pool = Array.from({ length: 7 }, (_, i) => {
      const l = new T.SpotLight(0xffffff, 0, 9, 1.19, 0.76, 2)
      root.add(l, l.target)
      l.castShadow = i < 3
      l.shadow.mapSize.set(1024, 1024)
      l.shadow.normalBias = 0.023
      l.shadow.bias = -0.00028
      l.shadow.camera.near = 0.17
      return l
    })
    w.torch.castShadow = true
    w.torch.shadow.mapSize.set(1536, 1536)
    w.torch.shadow.normalBias = 0.018
    w.torch.shadow.camera.near = 0.16
  }
  frame(p, s, t) {
    const { fill, key, rim, camera, renderer } = this.w
    fill.color.setHex(0xb1d3ee)
    fill.groundColor.setHex(0x786958)
    fill.intensity = 0.54
    key.color.setHex(0xcce1f6)
    key.intensity = 0.36
    rim.intensity = 0.092
    const window = this.w.map.items[tideWindow(s.nonce)]
    const haze = this.w.optics.u
    haze.seaWindow.value.set(window.x, window.baseY + 1.81, window.z - 0.16)
    for (const f of this.animate) f(s, t)
    for (const l of this.lamps) l.d = camera.position.distanceToSquared(l.pos)
    this.lamps.sort((a, b) => a.d - b.d)
    for (const [i, spot] of this.pool.entries()) {
      const { pos, target, color, power, d } = this.lamps[i]
      if (i < 5) {
        haze.hazeLights.value[i].set(
          pos.x,
          pos.y,
          pos.z,
          (power / 37) * (1 - T.MathUtils.smoothstep(d, 32, 87)),
        )
        haze.hazeTints.value[i].setHex(color)
      }
      spot.position.copy(pos)
      spot.target.position.copy(target)
      spot.color.setHex(color)
      spot.intensity = power * (1 - T.MathUtils.smoothstep(d, 32, 87)) * (0.98 + 0.02 * Math.sin(pos.y + t * 7))
    }
    renderer.shadowMap.needsUpdate = true
  }
  dispose() {
    this.disposed = true
    if (this.w.stream === this && this.shadowState) {
      Object.assign(this.w.renderer.shadowMap, this.shadowState)
      this.w.torch.shadow.dispose()
      this.w.optics.u.hazeNoise.value = null
    }
    for (const l of this.pool || []) l.shadow.dispose()
    releaseTextures(this.textures)
  }
}
