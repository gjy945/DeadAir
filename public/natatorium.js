import * as T from './vendor/three.module.min.js'
import { center } from './levels.js'

// 入口游泳馆仅这一扇券上有双鲤。用瓦缝与瓷片的明度差恢复亚毫米起伏。
// 复用普通物件批次的颜色采样器，不增加 WebGL 2 的纹理单元要求。
export const mosaicShader = `
if(level==2 && kind==3 && vUv.y>1.5 && vUv.y<3.5){
  vec2 coord=vUv-vec2(0.,2.);
  vec2 texel=1./vec2(textureSize(colorTex,0));
  vec3 chip=texture2D(colorTex,coord).rgb;
  float g=dot(chip,vec3(.28,.53,.19));
  vec2 gradient=vec2(
    texture2D(colorTex,coord-vec2(texel.x,0.)).g-texture2D(colorTex,coord+vec2(texel.x,0.)).g,
    texture2D(colorTex,coord-vec2(0.,texel.y)).g-texture2D(colorTex,coord+vec2(0.,texel.y)).g
  );
  float scale=1.-smoothstep(4.,14.,d);
  float vitreous=smoothstep(.138,.36,g);
  float wear=texture2D(oxideTex,pos.xy*vec2(.73,.38)).g;
  n=normalize(norm+vec3(gradient*(.91*scale),.0)+vec3(.05*(wear-.3),.0,.0));
  float run=texture2D(oxideTex,pos.xy*vec2(1.9,.14)).g;
  float film=smoothstep(.41,.75,run*.86+wear*.36);
  albedo=chip*(1.28-.24*film)+vec3(.012,.025,.018);
  rough=mix(.83,.19+.28*wear,vitreous);
  contact=.85+.15*vitreous;
  gloss=.17+.22*vitreous; metal=0.;
}
`

// 券边为单独烧制的楔形釉砖。先沿内弧铺砂浆，再把砖错开，缺口露出基层。
function voussoir(r, thickness, angle, gap, protrude) {
  const a = angle * 0.5 - gap
  const arc = new T.Shape()
  const polar = (h, t) => [h * Math.cos(t), h * Math.sin(t)]
  arc.moveTo(...polar(r, -a))
  arc.lineTo(...polar(r + thickness, -a))
  arc.lineTo(...polar(r + thickness, a))
  arc.lineTo(...polar(r, a))
  arc.closePath()
  return new T.ExtrudeGeometry(arc, {
    depth: protrude,
    bevelThickness: 0.002,
    bevelSize: 0.0025,
    bevelSegments: 1,
    steps: 1,
  })
}

export function oldBaths(b) {
  const z = center(17) + 0.58
  const x = center(12)
  const plaque = new T.PlaneGeometry(4.44, 1.48, 32, 10)
  b.box(x, 4.778, z + 0.016, 4.52, 1.542, 0.04, 0x564f3e)
  b.mesh(plaque, x, 4.778, z + 0.038, 1, 1, 1, 0xffffff, 0, 0, 0, 'mosaic')
  plaque.dispose()
  for (const a of [-1, 1]) {
    b.box(x, 4.778 + 0.753 * a, z + 0.046, 4.534, 0.035, 0.045, 0x887453)
    b.box(x + 2.24 * a, 4.778, z + 0.045, 0.038, 1.518, 0.042, 0x615642)
  }
  const step = Math.PI / 43
  const foundation = voussoir(2.012, 0.115, step, 0, 0.009)
  const cap = voussoir(2.014, 0.112, step, 0.0013, 0.029)
  const key = voussoir(2.013, 0.148, step, 0.001, 0.048)
  for (let bay = 0; bay < 5; bay++) {
    const cx = center(8 + bay * 2)
    for (let n = 0; n < 43; n++) {
      const angle = (n + 0.5) * step
      const split = Math.abs(Math.sin((bay * 17 + n) * 971.431))
      const missing = (bay === 1 && n >= 5 && n <= 7) || (bay === 3 && n === 35) || split < 0.038
      const shade = n === 21 ? 0x987953 : n % 7 === 0 ? 0x486359 : split > 0.75 ? 0x426368 : 0x33575a
      b.mesh(
        missing ? foundation : n === 21 ? key : cap,
        cx,
        1.89,
        z + 0.001,
        1,
        1,
        1,
        missing ? 0x5e5548 : shade,
        0,
        angle,
      )
    }
    for (const side of [-1, 1]) {
      const xx = cx + side * 2.07
      b.box(xx, 0.955, z + 0.014, 0.108, 1.877, 0.032, 0x375755)
      b.box(xx, 1.873, z + 0.024, 0.182, 0.077, 0.052, 0x95774a)
      b.box(xx, 0.187, z + 0.023, 0.154, 0.368, 0.047, 0x35494a)
    }
    if (bay !== 2) {
      b.box(cx, 4.794, z + 0.013, 5.198, 0.144, 0.029, 0x395657)
      for (const sy of [-1, 1]) b.box(cx, 4.794 + sy * 0.098, z + 0.02, 5.198, 0.029, 0.035, 0x987d52)
    }
  }
  foundation.dispose()
  cap.dispose()
  key.dispose()
}

// 旧仰泳标志绳。绳索按悬链线受力，三角旗缝口与绳子共用坐标，潮湿下摆沿褶线收起。
export function pennants(b) {
  const brass = 0x8b6a43
  const shades = [0x864136, 0xb5a173, 0x5d786c, 0x9b6e37, 0x854039, 0xa89772]
  function line(x0, z0, x1, z1, y0, y1, sag, count, seed) {
    const at = (u) => {
      const drop = (sag * (Math.cosh(0.82) - Math.cosh(1.64 * (u - 0.5)))) / (Math.cosh(0.82) - 1)
      return new T.Vector3(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - drop, z0 + (z1 - z0) * u)
    }
    const path = new T.CatmullRomCurve3(Array.from({ length: 42 }, (_, i) => at(i / 41)))
    const cord = new T.TubeGeometry(path, 85, 0.008, 7, false)
    b.mesh(cord, 0, 0, 0, 1, 1, 1, 0x4c4333)
    cord.dispose()
    for (const side of [0, 1]) {
      const { x, y, z } = at(side)
      const direction = seed === 1 ? 1 : -1
      b.cyl(x, y, z - 0.08 * direction, 0.031, 0.19, 0.031, brass, 0, 0, Math.PI / 2)
      b.cyl(x, y, z - 0.149 * direction, 0.11, 0.047, 0.11, brass, 0, 0, Math.PI / 2)
    }
    for (let i = 0; i < count; i++) {
      const phase = seed + i * 16.37
      if (i === 5 || i === 13 || i === 14 || i === count - 3) continue
      const width = (0.669 + 0.136 * Math.cos(phase)) / count
      const mid = (i + 0.53) / count
      const height = 0.451 + 0.068 * Math.cos(phase)
      const cloth = new T.PlaneGeometry(1, 1, 9, 11)
      const { position, uv } = cloth.attributes
      const torn = i === 1 || i === 15 || i === 8
      for (let k = 0; k < position.count; k++) {
        const u = uv.getX(k) - 0.5,
          v = 1 - uv.getY(k)
        const t = torn ? v * (0.53 + 0.19 * Math.sin(u * 19 + phase) ** 2) : v
        const q = at(mid + width * u * (1 - 0.983 * t))
        q.x += 0.067 * Math.sin(phase) * t * t
        q.y -= t * height - 0.018 * Math.sin(9 * u + phase) * t
        q.z += 0.071 * t * Math.cos(phase) + 0.056 * Math.sin(9 * u + phase + 4 * t) * t * (1 - t)
        position.setXYZ(k, q.x, q.y, q.z)
      }
      cloth.computeVertexNormals()
      const color = shades[(i + seed) % shades.length]
      b.mesh(cloth, 0, 0, 0, 1, 1, 1, color, 0, 0, 0, 'weave')
      const a = cloth.index.array
      for (let k = 0; k < a.length; k += 3) [a[k], a[k + 1]] = [a[k + 1], a[k]]
      cloth.computeVertexNormals()
      b.mesh(cloth, 0, 0, 0, 1, 1, 1, color, 0, 0, 0, 'weave')
      cloth.dispose()
    }
  }
  // 固定在拱门的实体柱上，不跨过双鲤画。
  line(center(9), center(17) + 0.746, center(15), center(17) + 0.746, 3.851, 3.331, 0.714, 29, 1)
  line(center(7), center(7) - 0.746, center(13), center(7) - 0.746, 3.554, 3.917, 0.655, 30, 3)
}
