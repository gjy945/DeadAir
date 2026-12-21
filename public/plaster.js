import * as T from './vendor/three.module.min.js'
import { fragments } from './collapse.js'

// 廊道沿墙，剥落的墙皮只伸出数厘米。弹起的墙纸、锈筋和碎渣都在同一局部坐标中。
const localSites = [
  [10, 10, 1, 0],
  [7, 9, 0, -1],
  [14, 20, 1, 0],
  [12, 11, 0, -1],
  [11, 11, 0, -1],
  [8, 10, -1, 0],
  [2, 11, 0, -1],
  [9, 11, 0, -1],
  null,
  [10, 14, 0, -1],
]
export function damagedWall(env, i, j, a, c, seed, occupied) {
  const { idx, map } = env
  if (occupied || !map.blank(i, j)) return false
  const q = localSites[idx]
  if (q && q[0] === i && q[1] === j && q[2] === a && q[3] === c) return true
  // 不在泳池的玻璃立面贴砖，不在剧院入口的门框摆碎块。
  if (idx === 2 && j === 5 && i >= 7 && i <= 17) return false
  if (Math.abs(i - map.spawn.i) + Math.abs(j - map.spawn.j) < 5) return false
  return seed < [0.048, 0.078, 0.04, 0.085, 0.06, 0.097, 0.092, 0.057, 0.047, 0.123][idx]
}
export const wallSectionShader = `
if(kind==0 && damage.z>.0){
  float along=dot(pos.xz,vec2(norm.z,-norm.x));
  vec2 local=vec2(mod(along,2.6)-1.3,pos.y)-damage.xy;
  vec2 q=local/damage.zw;
  vec2 id=vec2(floor(along/2.6),float(level));
  vec2 shift=vec2(hash(id*1.29),hash(id+.79));
  vec2 plane=local*vec2(.378,.351)+shift;
  vec3 fragment=texture2D(failureTex,plane).rgb;
  vec3 crust=texture2D(spallTex,plane*.851+.221).rgb;
  vec3 irregular=texture2D(oxideTex,plane*1.143).rgb;
  float pebble=texture2D(oxideTex,plane*6.74).g;
  float damp=texture2D(oxideTex,plane*vec2(2.9,.237)).g;
  bool paper=level==0||level==7||level==8;
  float brick=smoothstep(.071,.172,fragment.r-fragment.g);
  float broken=1.-smoothstep(.067,.146,crust.r-crust.g);
  vec2 edge=abs(q+vec2(.31,.23)*(irregular.rg-.438));
  float radius=paper?max(edge.x,edge.y):length(edge);
  float irregularity=(.5-fragment.g)*.49+(.43-pebble)*.23+(damp-.39)*.61+(.44-irregular.g)*.79;
  float field=.636-radius+irregularity+.28*broken+.186*brick;
  float edgeFade=1.-smoothstep(.78,1.55,max(edge.x,edge.y));
  float mask=smoothstep(-.052,.006,field)*edgeFade;
  float rim=smoothstep(-.093,-.051,field)*(1.-smoothstep(-.023,.001,field))*edgeFade;
  float hairline=(1.-smoothstep(.077,.23,crust.g))*edgeFade;
  vec3 stone=fragment*(.8+.42*pebble)+vec3(.042,.037,.031);
  if(level==4)stone=mix(stone,vec3(dot(stone,vec3(.23,.6,.17))),.68);
  if(paper)stone=stone*vec3(1.012,.94,.833)*.78+.212*irregular;
  float wetting=(1.-smoothstep(.0,.58,abs(field+.11)))*edgeFade*(.22+.74*damp);
  albedo*=1.-vec3(.265,.312,.37)*wetting;
  albedo=mix(albedo,stone,mask*.917);
  albedo*=1.-.29*rim-.33*hairline;
  rough=mix(rough,.894,mask);
  float cavity=(1.-smoothstep(.0,.178,field))*mask;
  contact*=1.-.327*cavity-.134*hairline;
  vec3 chips=texture2D(oxideN,plane*1.779).xyz*2.-1.;
  vec2 slope=vec2(dFdx(mask),dFdy(mask));
  n=normalize(n+vec3(chips.x,chips.y,chips.x)*mask*.398+
    transpose(mat3(viewMatrix))*vec3(slope*.55,0.));
}
if(kind==3 && vUv.y>5.5 && vUv.y<9.5){
  vec2 q=vec2(pos.x+pos.z,pos.y);
  float fibre=texture2D(oxideTex,q*vec2(2.28,.413)).g;
  albedo=base*(.83+.54*fibre);
  if(vUv.y>7.5){
    vec2 sheet=vUv-vec2(0.,8.);
    vec2 margin=abs(sheet-.5);
    float band=1.-smoothstep(.014,.023,abs(sheet.y-.858));
    vec2 grid=sheet*vec2(5.,21.);
    vec2 px=max(fwidth(grid),vec2(.02));
    vec2 ruled=1.-smoothstep(vec2(.012),.032+px,abs(fract(grid+.5)-.5));
    float ink=max(ruled.x,ruled.y)*(1.-smoothstep(.11,.79,max(px.x,px.y)));
    if(margin.x<.409&&margin.y<.376)albedo*=1.-.49*band-.38*ink;
    float seal=abs(length((sheet-vec2(.73,.23))*vec2(1.,1.4))-.09);
    albedo*=1.-vec3(.14,.56,.58)*(1.-smoothstep(.004,.008+fwidth(seal),seal));
  }else if(level==0)albedo*=.74+.59*texture2D(colorTex,q/.99).r;
  rough=.823;metal=0.;gloss=.026;
}
`
function winding(points) {
  const p = new T.BufferGeometry()
  p.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3))
  p.computeVertexNormals()
  return p
}
export function exposeWall(b, tools, idx, angle, seed) {
  let state = (Math.floor(seed * 2147483647) | 1) >>> 0
  const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  const paper = idx === 0 || idx === 7 || idx === 8
  const rod = [1, 3, 6, 9].includes(idx)
  const { coords, cyl } = tools
  const mid = (rand() - 0.5) * 0.76
  const height =
    idx === 4 ? 1.96 : idx === 7 ? 1.88 : idx === 8 ? 2.41 : idx === 2 ? 1.24 : 1.38 + rand() * 0.64
  const tall = paper ? 0.84 : idx === 4 ? 0.47 : 0.53 + 0.291 * rand()
  const width = 0.34 + 0.33 * rand()
  const [x, z] = coords(mid, 0)
  const patch = (vertices, color, type) => {
    if (!vertices.length) return
    const geo = winding(vertices)
    b.mesh(geo, x, height, z, 1, 1, 1, color, angle, 0, 0, type)
    geo.dispose()
  }
  const shell = idx === 0 ? 0xaa9865 : idx === 4 ? 0xa6aea1 : idx === 7 ? 0xa58a61 : 0xaea288
  if (rod) {
    for (const sign of [-1, 1]) {
      const u = mid + width * 0.204 * sign
      cyl(u, height, 0.016, 0.022, tall * (sign > 0 ? 1.35 : 1.13), 0.022, 0x633722)
      for (let k = -4; k <= 4; k++)
        cyl(u, height + k * 0.059, 0.016, 0.025, 0.009, 0.025, 0x483022, 0, sign * 0.17)
    }
    cyl(mid, height + 0.082, 0.027, 0.018, width * 1.29, 0.018, 0x78452c, 0, Math.PI / 2 + 0.039)
  } else if (paper) {
    // 两层湿墙纸从同一处起翘，重力下垂，边角向室内卷起。正反两面分色。
    const front = [],
      back = []
    for (let m = 0; m < 2; m++) {
      const edge = (m - 0.39) * width * 0.548
      const attach = tall * (0.61 + 0.106 * rand())
      const drop = tall * (m === 0 ? 1.074 + 0.223 * rand() : 0.27 + 0.212 * rand())
      const breadth = width * (m ? 0.186 : 0.545)
      const rows = []
      for (let j = 0; j <= 14; j++) {
        const t = j / 14
        const row = []
        for (let k = 0; k <= 5; k++) {
          const u = k / 5
          const span = (u - 0.5) * breadth * (1 - 0.35 * t)
          const corner = t ** 4 * (0.033 + 0.056 * u)
          const tear = j === 14 || k === 0 || k === 5 ? (rand() - 0.5) * 0.041 : 0
          row.push([
            edge + span + 0.035 * Math.sin(4 * t) * t + tear,
            attach - t * drop + corner + tear,
            0.001 + t * (0.031 + 0.027 * Math.cos(7 * u + 3 * t)) + 0.119 * t ** 5,
          ])
        }
        rows.push(row)
        if (!j) continue
        for (let k = 1; k <= 5; k++) {
          const a = rows[j - 1][k - 1],
            c = rows[j - 1][k],
            d = row[k],
            e = row[k - 1]
          front.push(a, e, d, a, d, c)
          back.push(a, d, e, a, c, d)
        }
      }
    }
    patch(front, shell, 'paper')
    patch(back, 0x77654b, 'paper')
  }
  const [cx, cz] = coords(mid, 0.432)
  fragments(b, cx, cz, shell, rand, 33, 1.29, 0.476, angle)
  return [mid, height, width, tall]
}
