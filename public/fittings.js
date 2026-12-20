import { roomDoor } from './room-door.js'
import { poster, concession } from './carnival.js'
import { monitor, imprint, cardiograph, straySwitch } from './witness.js'
import { peelingWall } from './seam.js'
import * as T from './vendor/three.module.min.js'
import { phaseAt } from './features.js'
import { label } from './props.js'
import { random } from './surfaces.js'
import { len } from './levels.js'
const metal = 0x494d4a,
  black = 0x161817,
  brass = 0x947141,
  copper = 0x844426
function steam(w, node, a) {
  const count = 116
  const group = new T.BufferGeometry(),
    coords = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    coords[i * 3] = random(i, a.id)
    coords[i * 3 + 1] = random(i + 45, a.id)
    coords[i * 3 + 2] = random(i - 54, a.id)
  }
  group.setAttribute('position', new T.BufferAttribute(coords, 3))
  const mat = new T.ShaderMaterial({
    uniforms: { at: { value: 0 }, pressure: { value: 0 }, size: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: T.NormalBlending,
    vertexShader:
      'uniform float at,pressure,size; varying float mist,seed; void main(){float f=fract(at*(.79+position.z*.67)+position.x);vec3 q=vec3((position.z-.5)*(f*1.24+.02),.61+f*f*1.46+(position.y-.5)*f,-.94+f*(1.64+position.y*.95));q.x+=sin(f*8.+at*.7)*f*.29;seed=position.x*18.;vec4 p=modelViewMatrix*vec4(q,1.);mist=pressure*(1.-smoothstep(.23,1.,f))*.122;gl_Position=projectionMatrix*p;gl_PointSize=clamp(size*(.14+f*1.6)/max(.4,-p.z),1.,300.);}',
    fragmentShader:
      'varying float mist,seed; void main(){vec2 uv=gl_PointCoord-.5;float w=length(uv);float a=(1.-smoothstep(.0,.5,w))*(.78+.22*cos(uv.x*23.+uv.y*11.+seed));gl_FragColor=vec4(.817,.784,.707,mist*a);}',
  })
  const v = new T.Points(group, mat)
  v.frustumCulled = false
  node.add(v)
  return (t, phase, dt) => {
    mat.uniforms.pressure.value +=
      ((phase === 'on' ? 1 : phase === 'warn' ? 0.09 : 0) - mat.uniforms.pressure.value) * Math.min(1, dt * 9)
    mat.uniforms.at.value = t + a.offset
    mat.uniforms.size.value = w.renderer.domElement.height * 0.71
    v.visible = mat.uniforms.pressure.value > 0.01
  }
}
export function fitting(world, a, group) {
  const node = new T.Group()
  node.position.set(a.x, 0, a.z)
  node.rotation.y = a.turn
  group.add(node)
  const cache = new Map(),
    lit = new Map()
  const cube = new T.BoxGeometry()
  function material(color, shine) {
    if (shine) {
      if (!lit.has(color)) lit.set(color, new T.MeshBasicMaterial({ color }))
      return lit.get(color)
    }
    if (!cache.has(color)) {
      const old = [brass, copper, metal].includes(color)
      cache.set(
        color,
        new T.MeshStandardMaterial({
          color,
          roughness: old ? 0.52 : 0.81,
          metalness: old ? 0.37 : 0.04,
          map: old ? world.tex.rusty_metal_04 : null,
          roughnessMap: old ? world.tex['rusty_metal_04-arm'] : null,
          normalMap: old ? world.tex['rusty_metal_04-n'] : null,
          normalScale: new T.Vector2(0.19, 0.19),
        }),
      )
    }
    return cache.get(color)
  }
  function mesh(geo, x, y, z, col, parent = node, shine = false) {
    const m = new T.Mesh(geo, typeof col === 'number' ? material(col, shine) : col)
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  function box(x, y, z, w, h, d, col, parent = node, shine = false) {
    const m = mesh(cube, x, y, z, col, parent, shine)
    m.scale.set(w, h, d)
    return m
  }
  function cyl(x, y, z, r, h, col, n = 16, parent = node) {
    return mesh(new T.CylinderGeometry(r, r, h, n), x, y, z, col, parent)
  }
  function wire(pts, r, c, parent = node) {
    const tube = new T.TubeGeometry(
      new T.CatmullRomCurve3(pts.map((t) => new T.Vector3(...t))),
      Math.min(48, pts.length * 5),
      r,
      7,
    )
    return mesh(tube, 0, 0, 0, c, parent)
  }
  function halo(x, y, z, hex, w, h) {
    const m = new T.Sprite(
      new T.SpriteMaterial({
        map: world.glow,
        color: hex,
        opacity: 0.54,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    m.position.set(x, y, z)
    m.scale.set(w, h, 1)
    node.add(m)
    return m
  }
  let animate = () => {}
  if (a.prop) {
    const builder = {
      screen: monitor,
      face: imprint,
      pulse: cardiograph,
      poster,
      corn: concession,
      tempt: straySwitch,
    }[a.kind]
    animate = builder(world, a, { node, halo, wire, box, mesh, cyl })
  }
  if (a.kind === 'pipes') {
    for (let j = 0; j < 4; j++) {
      const y = 1.53 + j * 0.287,
        z = ((j % 2) - 0.5) * 0.39
      cyl(0, y, z, 0.135, 2.67, j === 0 ? 0xbe652b : copper, 24).rotation.z = Math.PI / 2
      for (const dx of [-0.93, 0.81]) cyl(dx, y, z, 0.158, 0.11, metal, 24).rotation.z = Math.PI / 2
    }
    for (const side of [-1, 1]) {
      box(side * 0.848, 2.19, 0, 0.073, 1.85, 0.071, metal)
      box(0, 1.535, 0.37 * side, 2.42, 0.2, 0.034, 0xae8735)
      for (let k = -5; k <= 5; k++)
        box(k * 0.212, 1.537, 0.39 * side, 0.096, 0.204, 0.012, black).rotation.z = -0.42
      label('低  管', 0, 2.18, 0.44 * side, 0.73, 0.31, side === 1 ? 0 : Math.PI, 0x2e2c19, 0xd8b54c, node)
    }
  }
  if (a.room) animate = roomDoor(world, a, node, box, label)
  else if (a.kind === 'ward') {
    const parts = [],
      frame = 0x4d736d
    for (const sign of [-1, 1]) {
      box(1.215 * sign, 1.24, 0, 0.179, 2.48, 0.313, frame)
      const leaf = new T.Group()
      leaf.position.set(1.133 * sign, 0, 0)
      node.add(leaf)
      parts.push(leaf)
      box(-0.565 * sign, 1.186, 0, 1.122, 2.35, 0.109, 0xa5b2a9, leaf)
      for (const f of [-1, 1]) {
        box(-0.527 * sign, 1.637, 0.064 * f, 0.544, 0.66, 0.027, metal, leaf)
        box(-0.527 * sign, 1.637, 0.081 * f, 0.5, 0.62, 0.012, 0x273738, leaf)
        box(-0.527 * sign, 1.671, 0.092 * f, 0.461, 0.018, 0.012, 0x67857a, leaf)
        box(-0.57 * sign, 0.846, 0.067 * f, 1.1, 0.21, 0.032, metal, leaf)
        box(-0.961 * sign, 1.054, 0.136 * f, 0.041, 0.389, 0.077, 0xc0bca9, leaf)
        box(-0.57 * sign, 0.153, 0.069 * f, 1.088, 0.24, 0.02, 0x63726e, leaf)
      }
    }
    box(0, 2.71, 0, 2.61, 0.594, 0.33, frame)
    const mark = box(0, 2.44, 0, 0.55, 0.06, 0.358, 0xf8694a, node, true)
    for (const f of [-1, 1])
      label('随 手 关 门', 0, 2.698, f * 0.187, 0.96, 0.229, f === 1 ? 0 : Math.PI, 0xdff5cf, 0x104c44, node)
    let val
    animate = (p, s, t, dt) => {
      const target = +(s.doors || []).includes(a.number)
      val = val === undefined ? target : val + (target - val) * (1 - Math.exp(-11 * dt))
      mark.material.color.setHex(target ? 0x6bdeb2 : 0xee5d37)
      for (let k = 0; k < 2; k++) parts[k].rotation.y = (k ? 1 : -1) * val * 1.52
    }
  }
  if (a.kind === 'fold' || a.kind === 'breach') {
    const breach = a.kind === 'breach'
    if (breach) {
      label('从 这 里 切 出', -0.791, 1.928, 0.126, 0.704, 0.196, -0.016, 0x4a2719, 0xc3ad7c, node)
      label('Level 0   →', -0.797, 1.745, 0.125, 0.623, 0.139, 0, 0x482617, 0xc9b181, node)
    }
    animate = peelingWall(world, node, a, breach)
  }
  if (a.kind === 'gramophone') {
    const wood = 0x59351d
    box(0, 0.454, 0.235, 0.69, 0.9, 0.467, wood)
    for (let i = 0; i < 3; i++) {
      box(0, 0.195 + 0.268 * i, 0.472, 0.598, 0.234, 0.039, 0x764b2e)
      cyl(0, 0.197 + i * 0.268, 0.508, 0.025, 0.061, brass).rotation.x = Math.PI / 2
    }
    box(0, 0.944, 0.237, 0.735, 0.083, 0.54, 0x754120)
    box(-0.052, 1.028, 0.266, 0.481, 0.119, 0.427, brass)
    const vinyl = cyl(-0.052, 1.098, 0.259, 0.187, 0.021, black, 48)
    cyl(-0.051, 1.111, 0.259, 0.053, 0.01, 0x98321e, 32)
    cyl(0.218, 1.225, 0.112, 0.048, 0.531, brass)
    wire(
      [
        [0.218, 1.45, 0.112],
        [0.217, 1.547, 0.126],
        [0.141, 1.641, 0.179],
        [0.072, 1.7, 0.252],
      ],
      0.061,
      brass,
    )
    wire(
      [
        [0.217, 1.095, 0.223],
        [0.222, 1.18, 0.312],
        [0.152, 1.184, 0.366],
        [0.061, 1.118, 0.342],
      ],
      0.019,
      brass,
    )
    const curve = [
      new T.Vector2(0.038, 0),
      new T.Vector2(0.052, 0.082),
      new T.Vector2(0.095, 0.18),
      new T.Vector2(0.152, 0.247),
      new T.Vector2(0.256, 0.302),
      new T.Vector2(0.325, 0.322),
      new T.Vector2(0.344, 0.31),
    ]
    const tube = mesh(new T.LatheGeometry(curve, 24), 0.088, 1.67, 0.208, brass)
    tube.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(-0.66, 0.41, 0.72).normalize())
    tube.material.side = T.DoubleSide
    const centerOfRecord = box(-0.042, 1.126, 0.267, 0.047, 0.011, 0.011, 0xd9b179)
    const n = halo(-0.035, 1.13, 0.32, 0xf4bd73, 0.64, 0.34)
    animate = (p, s, t, dt) => {
      const playing = s.recordPlayer?.id === a.id
      if (playing) {
        vinyl.rotation.y += dt * 7.61
        centerOfRecord.rotation.y += dt * 7.61
      }
      n.material.opacity = playing ? 0.48 + 0.18 * Math.sin(t * 7) : 0.14
    }
  }
  if (a.kind === 'steam' || a.kind === 'arc') {
    const arc = a.kind === 'arc'
    if (!arc) {
      cyl(0, 1.48, -1.145, 0.134, 2.99, copper, 24)
      for (const y of [0.34, 0.88, 2.75]) cyl(0, y, -1.145, 0.182, 0.076, metal, 20)
      cyl(0, 0.615, -0.966, 0.097, 0.41, copper, 24).rotation.x = Math.PI / 2
      cyl(0, 0.615, -0.751, 0.077, 0.019, black).rotation.x = Math.PI / 2
      box(0, 1.33, -1.04, 0.33, 0.315, 0.14, metal)
    } else {
      box(0, 1.572, -1.166, 0.66, 0.863, 0.214, metal)
      box(0, 1.57, -1.047, 0.573, 0.79, 0.031, black)
      box(0.412, 1.57, -0.796, 0.52, 0.82, 0.04, 0x777369).rotation.y = -1.235
      for (let i = -1; i <= 1; i++) {
        box(i * 0.158, 1.79, -1.014, 0.118, 0.217, 0.069, 0xb6b19a)
        wire(
          [
            [i * 0.156, 1.72, -1.022],
            [i * 0.16 - 0.043, 0.799, -0.94],
            [i * 0.32, 0.052, -0.65],
            [i * 0.29 + 0.15, 0.03, 0.03],
            [i * 0.45 + 0.03, 0.037, 0.824],
          ],
          0.018,
          i === 0 ? 0x8f291c : black,
        )
      }
    }
    const bulb = box(0, arc ? 2.05 : 1.34, -0.944, 0.139, 0.067, 0.107, 0xff7c22, node, true)
    const glow = halo(0, arc ? 1.583 : 0.74, -0.66, arc ? 0x92d3ff : 0xffac67, 2.41, 1.7)
    let jets, bolt
    if (arc) {
      const pts = []
      for (let i = 0; i < 22; i++)
        pts.push(
          new T.Vector3(
            (random(i, 5) - 0.5) * 0.2,
            0.055 + 0.31 * Math.abs(Math.sin(i * 0.298)),
            i * 0.081 - 0.837,
          ),
        )
      bolt = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 44, 0.011, 5), 0, 0, 0, 0xb9f2ff, node, true)
    } else jets = steam(world, node, a)
    animate = (p, s, t, dt, opt) => {
      const phase = phaseAt(a, t),
        on = phase === 'on',
        warn = phase === 'warn'
      bulb.material.color.setHex(on ? 0xed4528 : warn ? 0xffba43 : 0x381d15)
      glow.material.color.setHex(warn ? 0xff862d : arc ? 0xbceaff : 0xeec4a0)
      glow.material.opacity = warn ? 0.52 : on ? (opt.flicker ? 0.74 + 0.25 * Math.sin(t * 39) : 0.65) : 0.021
      if (bolt) {
        bolt.visible = on
        if (on) {
          bolt.rotation.z = 0.127 * Math.sin(t * 32.4)
          bolt.position.x = Math.sin(t * 48) * 0.16
        }
      } else jets(t, phase, dt)
    }
  }
  return (p, s, t, dt, options) => {
    node.visible = len(p, a) < 31
    if (node.visible) animate(p, s, t, dt, options)
  }
}
