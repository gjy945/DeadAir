import * as T from './vendor/three.module.min.js'

// 在灯具以外的位置打开顶板。固定的破损点用于辨认走廊，其余依照房间位置分布。
const locations = [[10, 11], [8, 10], null, [11, 11], [11, 12], [11, 12], [1, 12], [9, 12], [11, 19], [12, 14]]
const shell = [
  0xaa976a, 0x746555, 0x988472, 0x777162, 0xb5b59d, 0x968568, 0x725643, 0x98744b, 0x786047, 0x77786c,
]
export function breach(env, i, j, seed) {
  const { idx, map } = env
  if (idx === 2 || map.at(i, j) !== '.') return 0
  const [a, c] = locations[idx]
  if (
    (i !== a || j !== c) &&
    (Math.abs(i - map.spawn.i) + Math.abs(j - map.spawn.j) < 5 ||
      seed < (idx === 0 ? 0.982 : idx === 8 ? 0.975 : 0.973))
  )
    return 0
  if (env.lamps.some((l) => l.i === i && l.j === j) || !map.blank(i, j)) return 0
  if ((idx === 3 && j % 3 === 0) || (idx === 6 && j % 4 === 2 && i % 3 !== 0)) return 0
  return seed > 0.54 ? 1 : -1
}

function polygon(points, depth) {
  const shape = new T.Shape(points.map((p) => new T.Vector2(...p)))
  return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 })
}
// 批次内共用不同轮廓的碎件。挤出方向正对地面法线，落点以背面为准。
const shards = Array.from({ length: 11 }, (_, j) => {
  const pts = []
  for (let k = 0; k < 6; k++) {
    const r = 0.31 + 0.19 * Math.sin(7.12 * j + 3.34 * k) ** 2,
      theta = (Math.PI * k) / 3
    pts.push([r * Math.cos(theta), r * Math.sin(theta)])
  }
  return polygon(pts, 1)
})
export function fragments(b, x, z, tint, rand, count, across = 1, front = 0.82, angle = 0) {
  const s = Math.sin(angle),
    c = Math.cos(angle)
  for (let i = 0; i < count; i++) {
    const u = (rand() - 0.5) * across * (0.55 + rand()),
      v = (rand() - 0.5) * front
    const L = i < 3 ? 0.159 + 0.209 * rand() : 0.018 + 0.131 * rand() ** 3
    const color = i % 5 === 0 ? 0x4c493e : i % 3 === 0 ? 0x918576 : tint
    b.mesh(
      shards[i % shards.length],
      x + u * c + v * s,
      0.002 + rand() * 0.002,
      z - u * s + v * c,
      L,
      L * (0.25 + 0.65 * rand()),
      0.003 + 0.054 * L,
      color,
      rand() * 6.28,
      0,
      -Math.PI / 2,
    )
  }
}
export function ceilingLoss(b, idx, x, z, h, side, noise) {
  const cx = x + side * 0.325
  const soot = 0x302c27,
    steel = 0x6e6a58
  const dark = [0.18, 0.168, 0.148]
  const roll = () => {
    noise = (noise * 16807.13 + 13.9) % 1
    return noise
  }
  const industrial = [1, 3, 6, 9].includes(idx)
  // 封闭的夹层，室内抬头只能看到楼板底、横担和管线。
  b.box(cx, h + 0.448, z, 1.36, 0.054, 0.71, soot, 0, 0, 0, false, dark)
  for (const d of [-1, 1]) {
    b.box(cx + d * 0.667, h + 0.21, z, 0.034, 0.44, 0.71, soot, 0, 0, 0, false, dark)
    b.box(cx, h + 0.21, z + d * 0.342, 1.305, 0.44, 0.034, 0x494239, 0, 0, 0, false, dark)
    b.box(cx, h - 0.008, z + d * 0.326, 1.34, 0.036, 0.021, steel)
    b.box(cx + d * 0.647, h - 0.013, z, 0.019, 0.055, 0.65, steel)
    b.cyl(cx, h + 0.163, z + d * 0.119, 0.109, 1.325, 0.109, d > 0 ? 0x613b2b : 0x6d6651, 0, Math.PI / 2)
    b.cyl(cx + d * 0.301, h + 0.163, z + d * 0.119, 0.129, 0.101, 0.129, 0x44372c, 0, Math.PI / 2)
    b.box(cx + d * 0.33, h + 0.064, z, 0.043, 0.021, 0.66, steel)
  }
  const snap = []
  for (let k = 0; k <= 15; k++)
    snap.push([0.22 + 0.18 * roll() + 0.081 * Math.cos(k * 0.64), 0.287 - k * 0.038])
  const angle = 0.34 + roll() * 0.71
  const panel = polygon([[0, -0.29], [0, 0.29], ...snap], 0.026)
  b.mesh(panel, cx - 0.64, h - 0.023, z, 1, 1, 1, shell[idx], 0, -angle, -Math.PI / 2)
  panel.dispose()
  const brace = industrial ? 0x5b5144 : 0x9e9474
  b.box(cx + 0.21, h - 0.064, z, 0.023, 0.022, 0.66, brace, 0, 0, 0.16)
  for (let n = 0; n < (industrial ? 4 : 2); n++) {
    const drop = 0.24 + roll() * 0.39
    const path = new T.CatmullRomCurve3([
      new T.Vector3(-0.18 + 0.13 * roll(), 0.216, -0.17),
      new T.Vector3(-0.083 + 0.127 * roll(), -0.028, -0.119 + 0.16 * roll()),
      new T.Vector3(0.024 + 0.19 * roll(), -drop, 0.053 + 0.139 * roll()),
      new T.Vector3(0.337 + 0.15 * roll(), -drop * 0.72, 0.06),
      new T.Vector3(0.42 + roll() * 0.153, 0.179, 0.102),
    ])
    const wire = new T.TubeGeometry(path, 19, 0.007 + roll() * 0.007, 6, false)
    b.mesh(wire, cx, h, z, 1, 1, 1, n === 0 ? 0x6b3823 : 0x262825)
    wire.dispose()
  }
  fragments(b, cx, z, shell[idx], roll, 36, 1.43, 1.22)
}

export const spillDust = `
if(defect!=0. && (kind==1||kind==2)){
  vec2 off=mod(pos.xz,2.6)-1.3-vec2(defect*.325,0.);
  float grain=texture2D(oxideTex,pos.xz*.49).r;
  float fine=texture2D(oxideTex,pos.xz*2.61).g;
  if(kind==1){
    float rubble=(1.-smoothstep(.08,.71,length(off*vec2(.825,1.13))))*smoothstep(.39,.94,fine*.75+grain*.58);
    albedo=mix(albedo,vec3(.543,.486,.392),rubble*.61);
    contact*=1.-.39*rubble;
    rough=mix(rough,.86,rubble);
  }else{
    vec2 dist=max(abs(off)-vec2(.65,.325),vec2(0.));
    float leak=1.-smoothstep(.01,.114+.309*grain,length(dist)+.11*(fine-.52));
    albedo*=1.-vec3(.32,.403,.48)*leak*(1.29-.64*fine);
    contact*=.78+.22*smoothstep(.01,.077,length(dist));
  }
}
`
