import { indirectMap } from './radiosity.js'
import { broadloom } from './broadloom.js'
import { noteSites, wallSlot } from './notices.js'
import * as T from './vendor/three.module.min.js'
import { CELL, tile, center, clear, len, keyOf } from './levels.js'

// 墙面、地坪、顶棚和灯色按区域配对。色值按 sRGB 编写，与相机输出一致。
export const finishes = [
  // wall, floor, wall tint, floor tint, lamp, mist, height, base bounce, fixtures
  ['decrepit_wallpaper', 'broadloom', 0xf2db8c, 0xc5af7b, 0xfff6d9, 0x8f815a, 2.96, 0.46, 0.57],
  ['brown_brick_02', 'floor_tiles_09', 0xc4a786, 0xaba993, 0xf0f6db, 0x797b69, 3.56, 0.39, 0.53],
  ['blue_floor_tiles_01', 'floor_tiles_08', 0xf8fffd, 0xc1e4da, 0xf4fffa, 0x88aba4, 5.62, 0.34, 0.39],
  ['concrete', 'concrete_floor_worn_02', 0xc9c3a9, 0xa8a58f, 0xedf0d4, 0x747967, 3.34, 0.43, 0.42],
  [
    'painted_plaster_wall',
    'old_linoleum_flooring_01',
    0xd3d6bb,
    0x9ba997,
    0xe4f7d9,
    0x819582,
    3.12,
    0.39,
    0.53,
  ],
  ['grey_plaster', 'concrete_floor_worn_02', 0xd2c4a6, 0xafa18b, 0xfff6d8, 0x928467, 3.4, 0.42, 0.42],
  ['grey_plaster_02', 'metal_plate_02', 0xd5be94, 0xafa28a, 0xffe8be, 0x8e7a59, 3.26, 0.39, 0.51],
  ['peeling_painted_wall', 'broadloom', 0xdfbf8e, 0xb5906a, 0xffebc7, 0x957659, 3.04, 0.44, 0.53],
  ['wood_table_001', 'diagonal_parquet', 0xcba883, 0xb89774, 0xffebc9, 0x847364, 5.65, 0.41, 0.61],
  ['grey_plaster_02', 'dirty_tiles', 0xb7b4a2, 0x928a70, 0xd4ebc6, 0x526356, 3.82, 0.23, 0.53],
]
const ceilingType = (idx) =>
  ({
    1: 'metal_plate_02',
    3: 'concrete',
    5: 'grey_plaster_02',
    6: 'rusty_metal_sheet',
    7: 'dark_wood',
    8: 'dark_wood',
    9: 'grey_plaster',
  })[idx] || 'ceiling_interior'
const averages = {
  brown_brick_02: 0.591,
  floor_tiles_09: 0.43,
  dark_wood: 0.214,
  diagonal_parquet: 0.45,
  broadloom: 0.75,
  ceiling_interior: 0.45,
  blue_floor_tiles_01: 0.61,
  decrepit_wallpaper: 0.47,
  concrete_floor_worn_02: 0.5,
  concrete: 0.5,
  painted_worn_brick: 0.73,
  painted_plaster_wall: 0.73,
  grey_plaster: 0.6,
  grey_plaster_02: 0.55,
  wood_table_001: 0.2,
  old_wooden_floor_02: 0.32,
  rusty_metal_sheet: 0.51,
  peeling_painted_wall: 0.57,
  metal_plate_02: 0.32,
  dirty_tiles: 0.22,
  floor_tiles_08: 0.6,
  old_linoleum_flooring_01: 0.65,
}
export const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]
export const random = (i, j, k = 0) => {
  const r = Math.sin(i * 127.1 + j * 311.7 + k * 37.41) * 43758.5453123
  return r - Math.floor(r)
}
export async function surfaces(idx, ultra = false) {
  const loader = new T.TextureLoader()
  const tex = {}
  const names = [
    ...new Set([
      ...finishes[idx].slice(0, 2),
      ceilingType(idx),
      'denim_fabric_05',
      'brown_leather',
      'rust_coarse_01',
      'leather_white',
      'rusty_metal_04',
    ]),
  ]
  if (names.includes('broadloom')) {
    names.splice(names.indexOf('broadloom'), 1)
    const pile = broadloom(ultra)
    for (const suffix of ['', '-n', '-arm', '-height']) tex['broadloom' + suffix] = pile
  }
  const face = loader.loadAsync('/tex/porcelain.png')
  await Promise.all(
    names.flatMap((name) =>
      ['', '-n', '-arm', ...(ultra ? ['-height'] : [])].map(async (suff) => {
        const t = await loader.loadAsync((ultra ? '/tex/hd/' : '/tex/') + name + suff + '.jpg')
        t.wrapS = t.wrapT = T.RepeatWrapping
        t.anisotropy = ultra ? (suff === '-height' ? 4 : 16) : 4
        tex[name + suff] = t
      }),
    ),
  )
  tex.mask = await face
  tex.mask.colorSpace = T.SRGBColorSpace
  tex.mask.anisotropy = ultra ? 16 : 4
  if (!ultra)
    for (const name of names) {
      // 与 ARM 共用同一个源，极高档加载后可单独替换高度场。
      tex[name + '-height'] = tex[name + '-arm'].clone()
    }
  return tex
}
export function lighting(map) {
  const [, , , , light, mist, h, ambient, density] = finishes[map.idx]
  const hue = rgb(light),
    fog = rgb(mist),
    lamps = []
  const { idx, spawn } = map
  map.sheets = noteSites(map)
  const occupied = new Set(map.sheets.map((p) => p.i + map.w * p.j))
  map.blank = (i, j) => !occupied.has(i + map.w * j) && wallSlot(map, i, j)
  const cells = new Array(map.w * map.h),
    sky = idx === 2 ? new Uint8Array(map.w * map.h) : null
  for (const chunk of map.chunks.values()) chunk.lamps = []
  for (const p of map.paths) {
    const { i, j } = p,
      ax = Math.abs(i - spawn.i),
      near = p.j === spawn.j - 1 && ax === 0
    const lobby = idx === 0 && i >= 5 && i <= 13 && j >= 3 && j <= 13
    const entrance =
      lobby && [408, 510, 605, 612, 708, 812, 906, 910, 1108, 1111, 1209, 1306].includes(100 * j + i)
    if (lobby && !entrance) continue
    const main = p.j === spawn.j && ax === 0
    if (idx === 2) {
      const lobby = i < map.core.w - 1 && j < map.core.h
      const aperture = lobby
        ? ((i === 9 || i === 10 || i === 11) && (j === 15 || j === 14)) ||
          ((i === 13 || i === 14) && (j === 9 || j === 10)) ||
          (i === 12 && j === 3) ||
          ((i === 13 || i === 14 || i === 15) && (j === 19 || j === 18)) ||
          (i === 3 && j % 4 === 1) ||
          (i === 21 && j % 3 === 0)
        : (random(Math.floor(i / 2), j, 3.6) > 0.84 && i % 5 !== 0) || (i % 6 === 1 && j % 6 === 2)
      if (!aperture) continue
      sky[j * map.w + i] = 1
    } else if (!near && !entrance && (main || random(i, j, idx + 0.1) > density * 0.62)) continue
    const region = map.district(i, j)
    const seats = idx === 8 && !region && i > 5 && i < 17 && j > 5 && j < 23
    const cast = random(Math.floor(i / 5), Math.floor(j / 5), 12 + idx)
    const outage = !!region && cast < 0.14
    const off = idx !== 2 && (random(i, j, idx + 2) < 0.115 || outage) && !near && !entrance
    const red = (idx === 9 || idx === 6 || idx === 1) && random(i, j, 12) > 0.77
    const fluorescent = region && (region.no + idx) % 3 === 1 && ![0, 2, 6, 7, 8].includes(idx)
    const temp =
      idx === 5 && region?.no >= 1
        ? [1, 0.84, 0.63]
        : idx === 3
          ? random(i, j, 173) < 0.68
            ? [1, 0.88, 0.67]
            : random(i, j, 84) < 0.5
              ? [0.79, 0.904, 0.88]
              : [0.84, 0.93, 0.74]
          : fluorescent
            ? [0.81, 0.96, 1]
            : region && region.no % 3 === 2 && idx !== 0
              ? [1, 0.77, 0.56]
              : hue
    const l = {
      ...p,
      off,
      red,
      energy:
        idx === 0
          ? off
            ? 0
            : 0.81 + 0.12 * random(i, j, 0)
          : idx === 2
            ? 1.21
            : off
              ? 0
              : (seats ? 0.48 : 1) * (0.78 + 0.26 * random(i, j, idx)) * (near ? 1.02 : 1) * (red ? 0.89 : 1),
      tint: idx === 2 ? [0.802, 0.93, 1.0] : red ? [1, 0.65, 0.43] : temp,
      fluorescent,
    }
    lamps.push(l)
    if (!off) cells[j * map.w + i] = l
    map.chunks.get(keyOf(Math.floor(i / map.stride), Math.floor(j / map.stride))).lamps.push(l)
  }
  const indirect = indirectMap(map, cells, rgb(finishes[idx][2]), rgb(finishes[idx][3]))
  const cache = new Map()
  function localLights(i, j) {
    const key = keyOf(i, j)
    if (cache.has(key)) return cache.get(key)
    const local = []
    for (let u = Math.max(0, i - 3); u <= i + 3 && u < map.w; u++)
      for (let v = j - 3; v <= j + 3; v++) {
        const l = cells[v * map.w + u]
        if (l && (u - i) ** 2 + (v - j) ** 2 <= 11 && clear(map, l, { x: center(i), z: center(j) }))
          local.push(l)
      }
    cache.set(key, local)
    return local
  }
  // 采样点紧贴实体边缘而非整格中心，防止细柱下面出现一整块黑色方格。
  const reach = idx === 0 ? 4 : 3
  const irradiance = new Map()
  function sample(x, z) {
    const u = Math.round(x * 2.31),
      v = Math.round(z * 2.31),
      key = u + v * 8192
    if (irradiance.has(key)) return irradiance.get(key)
    const i = tile(x),
      j = tile(z),
      list = []
    for (let a = Math.max(i - reach, 0); a < map.w && a <= i + reach; a++)
      for (let b = j - reach; b <= j + reach; b++) {
        const l = cells[b * map.w + a]
        if (!l) continue
        const dx = x - l.x,
          dz = z - l.z
        if (dx * dx + dz * dz > (idx === 0 ? 100 : 66)) continue
        let visible = true
        const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.48)
        for (let step = 1; step < steps; step++) {
          const px = x - (dx * step) / steps,
            pz = z - (dz * step) / steps
          const item = map.at(tile(px), tile(pz))
          if (item === '#' || ('PORK'.includes(item) && map.collision(px, pz))) {
            visible = false
            break
          }
        }
        if (visible) list.push(l)
      }
    if (irradiance.size > 62000) irradiance.clear()
    irradiance.set(key, list)
    return list
  }
  function bake(x, y, z, nx, ny, nz) {
    const i = tile(x + nx * 0.03),
      j = tile(z + nz * 0.03),
      local = sample(x + nx * 0.035, z + nz * 0.035)
    const fx = x / CELL - i,
      fz = z / CELL - j
    const bounced = indirect((x + nx * 0.035) / CELL, (z + nz * 0.035) / CELL)
    let corner = 1
    for (const [u, v, d] of [
      [-1, 0, fx],
      [1, 0, 1 - fx],
      [0, -1, fz],
      [0, 1, 1 - fz],
    ]) {
      if (d < 0.51 && (nx === 0 || !u) && (nz === 0 || !v) && map.at(i + u, j + v) === '#')
        corner *= 0.48 + 0.52 * (1 - Math.exp(-Math.max(0, d) * 7.7))
    }
    if (ny === 0)
      corner *=
        (0.48 + 0.52 * (1 - Math.exp(-Math.max(0, y) * 3))) *
        (0.69 + 0.31 * (1 - Math.exp(-Math.max(0, h - y) * 5)))
    if (idx === 0) {
      // 面光源近似。限制灯下的峰值，让受光地毯和浅色墙面向背光面回填漫反射。
      let key = 0,
        reflected = 0,
        spill = 0
      for (const l of local) {
        const dx = l.x - x,
          dz = l.z - z,
          dy = h - 0.14 - y
        const lateral = dx * dx + dz * dz
        const d2 = lateral + dy * dy
        const fade = Math.max(0, 1 - lateral / 100)
        const incidence = Math.max(0, (nx * dx + ny * dy + nz * dz) / Math.sqrt(1.6 + d2))
        if (ny < 0) spill += l.energy * Math.exp(-lateral * 0.94)
        const flux = (l.energy * fade) / (1 + 0.145 * d2)
        key += flux * (ny < 0 ? 0.17 : (0.09 + 0.91 * incidence) * (0.56 + 0.44 * Math.min(1, dy * 0.81)))
        reflected += (l.energy * fade) / (1 + 0.073 * lateral)
      }
      const bounce = ambient * (ny < 0 ? 0.72 : ny === 0 ? 0.6 : 0.58) + 0.2 * (1 - Math.exp(-reflected * 0.43))
      const energy = bounce + 0.76 * (1 - Math.exp(-key * 1.24)) + 0.21 * spill
      const pillar =
        ny !== 0 && map.at(i, j) === 'P'
          ? Math.max(0, Math.max(Math.abs(x - center(i)), Math.abs(z - center(j))) - 0.61)
          : 5
      const ao = (0.28 + 0.72 * corner) * (1 - 0.39 * Math.exp(-pillar * 3.2))
      return [
        (energy + 0.046 * bounced[0]) * ao,
        (energy * 0.976 - 0.008 + 0.046 * bounced[1]) * ao,
        (energy * 0.87 - 0.013 + 0.046 * bounced[2]) * ao,
      ]
    }
    const bounce =
      ambient *
      (idx === 2
        ? 0.96 + 0.37 * Math.min(1, local.length * 0.5)
        : 0.75 + 0.11 * Math.min(1, local.length * 0.5))
    let r = hue[0] * bounce,
      g = hue[1] * bounce,
      b = hue[2] * bounce
    for (const l of local) {
      const dx = l.x - x,
        dz = l.z - z,
        dy = h - 0.11 - y
      const horizontal = dx * dx + dz * dz
      const dist = Math.sqrt(horizontal + dy * dy + 0.18)
      const front = nx * dx + ny * dy + nz * dz
      if (front < -0.025 && ny >= 0) continue
      const f =
        l.energy *
        (ny === 0 ? 0.94 : 1.02) *
        (ny < 0
          ? 0.68 / (1 + 1.14 * horizontal)
          : (((0.23 + (0.77 * Math.max(0, front)) / dist) *
              (0.3 + Math.min(0.64, dy * 0.71)) *
              (1 + Math.max(0, h - 3) * 0.24) *
              2.17) /
              (1 + dist * dist * 0.259)) *
            Math.max(0, 1 - horizontal / 65))
      r += l.tint[0] * f
      g += l.tint[1] * f
      b += l.tint[2] * f
    }
    if (ny > 0) {
      const object = map.at(i, j)
      if (object === 'P') {
        const dx = Math.max(0, Math.abs(x - center(i)) - 0.51),
          dz = Math.max(0, Math.abs(z - center(j)) - 0.51)
        corner *= 0.37 + 0.63 * (1 - Math.exp(-Math.hypot(dx, dz) * 3.8))
      } else if (
        object === 'T' ||
        object === 'B' ||
        object === 'K' ||
        object === 'R' ||
        object === 'A' ||
        object === 'O'
      ) {
        corner *= 0.58 + 0.42 * Math.min(1, Math.hypot(x - center(i), z - center(j)) * 0.76)
      }
    }
    if (idx === 2) {
      const pickX = x + (h - y) * 0.64,
        pickZ = z - (h - y) * 0.34
      const sunny = sky[tile(pickZ) * map.w + tile(pickX)]
      const tint = Math.max(0, ny * 0.76 + nx * 0.46 - nz * 0.21)
      const indirect = (ny < 0 ? 0.084 : 0.052) * (1 + 1.1 * (1 - y / h))
      const sun = sunny ? Math.pow(tint, 0.74) * 0.13 : 0
      r = r * 0.84 + sun + indirect * 0.16
      g = g * 0.91 + sun * 0.9 + indirect
      b = b * 0.94 + sun * 0.74 + indirect * 1.08
    }
    // 天窗井壁高于室内吊顶，越靠近磨砂玻璃，受光越强。
    if (idx === 2 && y > h) {
      const well = 0.67 + 0.29 * Math.min(1, (y - h) / 1.62)
      return [well * 0.96, well, well * 0.99]
    }
    const ao = 0.32 + 0.68 * corner
    const gain = idx === 2 ? 0.095 : 0.41
    const linear = [r, g, b]
    for (let c = 0; c < 3; c++) {
      const direct = Math.max(0, linear[c] - hue[c] * bounce)
      const diffuse = hue[c] * bounce + gain * bounced[c]
      linear[c] = ao * (diffuse + 0.76 * (1 - Math.exp(-direct * 1.32)))
    }
    return linear
  }
  return { map, h, idx, lamps, hue, fog, bake, localLights, sky }
}
const vert = `
attribute vec3 illumination;
attribute vec3 tint;
varying vec2 vUv;
varying vec3 pos, norm, light, base;
void main(){
  vUv=uv;pos=position;norm=normal;light=illumination;base=tint;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`
const fragment = `
varying vec2 vUv;
varying vec3 pos, norm, light, base;
uniform float ultra;
uniform sampler2D heightTex,colorTex,normTex,armTex,mirrorTex,oxideTex,oxideN,oxideArm;
uniform mat4 mirrorVP,ceilingMatrix,torchMatrix;
uniform sampler2D ceilingDepth,torchDepth,skylights;
uniform vec2 floorSize;
uniform vec3 keyLamp,torchSource,practicalTints[5],scout,scoutAim;
uniform vec4 practicals[5];
uniform float keyPower,throwShadow,scoutPower,autoLamp;
uniform vec3 autoSource,autoDir;
uniform vec3 fog, aim;
uniform vec3 peers[3],rays[3];
uniform int beamCount;
uniform float clock, flash, sceneLight, exposure, mean, alarm, wet, flicker, grain, emergency, roomHeight;
uniform int level, kind;
uniform vec4 omen,undertow,wake[4],afterStep,beacon,blackoutCenter;
uniform float alternate;
uniform vec2 drift;
float sat(float a){return clamp(a,0.,1.);}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float occluded(sampler2D map,mat4 view,vec3 p,vec3 n,vec3 origin,float stepSize){
  vec4 h=view*vec4(p+n*.009,1.);
  if(h.w<.01)return 0.;
  vec3 uv=h.xyz/h.w*.5+.5;
  if(uv.z>1.||uv.z<=0.)return 0.;
  float edge=max(abs(uv.x-.5),abs(uv.y-.5));
  if(edge>.499)return 0.;
  vec3 v=normalize(origin-p);
  float fade=1.-smoothstep(.40,.485,edge);
  float angle=dot(n,v);
  float bias=.000065+.00068*(1.-max(0.,angle))/max(.25,h.w);
  float sum=0.;
  vec2 curl=vec2(.45,.15);
  for(int j=0;j<17;j++){
    if(j>=9&&ultra<.5)break;
    vec2 s=uv.xy+curl*(stepSize*(.4+float(j)*mix(.26,.092,ultra)));
    float limit=texture2D(map,s).r;
    sum+=smoothstep(bias,bias*1.7,uv.z-limit);
    curl=mat2(-.7374,-.6755,.6755,-.7374)*curl;
  }
  return sum*(fade/(9.+8.*ultra))*smoothstep(.02,.25,angle);
}
// 用两张透视深度图剔除被墙、家具和骨骼挡住的光路。每个样点只做一次深度比较。
float visibleAir(sampler2D depthMap, mat4 projection, vec3 p){
  vec4 clip=projection*vec4(p,1.);
  if(clip.w<=.085)return 0.;
  vec3 uv=clip.xyz/clip.w*.5+.5;
  float r=max(abs(uv.x-.5),abs(uv.y-.5));
  if(r>=.5||uv.z>=1.)return 0.;
  return (1.-smoothstep(.38,.5,r))*smoothstep(-.00023,.00012,texture2D(depthMap,uv.xy).r-uv.z);
}
vec3 lightInAir(vec3 ray,float dist){
  float span=min(12.,dist);
  float offset=.16+.68*hash(gl_FragCoord.xy);
  float ceiling=0.,beam=0.;
  float cone=smoothstep(.849,.996,dot(aim,ray));
  for(int i=0;i<12;i++){
    float h=(float(i)+offset)*span/12.;
    vec3 p=cameraPosition+ray*h;
    vec3 delta=keyLamp-p;
    if(keyPower>.01&&delta.y>0.){
      float r2=dot(delta,delta);
      float spot=smoothstep(.16,.92,delta.y*inversesqrt(.001+r2));
      if(spot>.01)ceiling+=spot*visibleAir(ceilingDepth,ceilingMatrix,p)/(1.+.41*r2);
    }
    if(throwShadow>.5&&cone>.002)beam+=visibleAir(torchDepth,torchMatrix,p)*smoothstep(.13,.8,h)/(1.+h*h*.19);
  }
  vec3 hue=level==2||level==4||level==3?vec3(.61,.87,1.):level==6||level==7||level==8?vec3(1.,.61,.32):vec3(1.,.94,.63);
  float density=level==6?1.63:level==3?1.37:level==2?.69:1.;
  return (span/12.)*density*(hue*ceiling*keyPower*.078+vec3(.93,.96,1.)*beam*cone*.017);
}
float damask(vec2 p){
  p*=vec2(3.72,3.15);
  vec2 q=abs(fract(p)-.5);
  float diamonds=q.x+q.y;
  float vine=abs(diamonds-.47-.036*cos(q.y*43.));
  float seed=length(q*vec2(1.45,.9))- .139-.034*cos(atan(q.y,q.x)*10.);
  float petal=length((q-vec2(.16,.18))*vec2(1.8,.93));
  return 1.-.105*(1.-smoothstep(.012,.034,vine))-.11*(1.-smoothstep(.0,.014,seed))-.09*(1.-smoothstep(.06,.09,petal));
}
// 水下折射与池砖。方向波叠加缓慢的长浪；波面法线同时扰动光带与倒影。
float poolDepth(vec2 p) {
  float q=sin(p.x*.214+sin(p.y*.108)*1.6)+sin(p.y*.292-.5)+cos((p.x-p.y)*.29)*.68;
  float w=clamp((q-.53)*.86,0.,1.);
  return .16+.7*w*w*(3.-2.*w);
}
float wave(vec2 p,float t) {
  float a=dot(p,vec2(.81,.59))*4.68+sin(t*.68+p.x*2.2)*.64;
  return sin(a+.67*t)*.0058+sin(dot(p,vec2(-6.3,8.4))+.95*t+.56*sin(a))*.0037+
    sin(dot(p,vec2(17.,3.6))-1.173*t+.43*sin(5.*p.y))*.0011+sin(p.y*23.+.93*t+a*.48)*.00073;
}
float caustic(vec2 p,float t){
  vec2 a=p*5.1;
  a+=.54*cos(a.yx*1.11+t*.6)+.28*sin(a.xy*1.91-t*.69);
  float k=sin(a.x+t*.7)+cos(a.y-t*.39)+sin(a.x*.7+a.y*.86+t*.451);
  return .41*exp(-abs(k)*10.)+.22*exp(-abs(k-.68)*8.)+.12*sin(k*2.63);
}
vec3 ceramic(vec2 plane,vec3 face,out vec2 bevel){
  vec2 uv=plane/.216667;
  vec2 tile=fract(uv)-.5;
  vec2 ed=.5-abs(tile);
  float seam=min(ed.x,ed.y);
  float aa=min(.17,max(.001,fwidth(seam)*.62));
  float mortar=1.-smoothstep(.006-aa,.013+aa,seam);
  float border=1.-smoothstep(.012,.034+aa,seam);
  float value=.99+.018*hash(floor(uv));
  bevel=sign(tile)*(1.-smoothstep(vec2(.013),vec2(.037+aa),ed))*.19;
  if(ultra>.5){
    vec2 detail=plane*.485;
    vec3 arm=texture2D(armTex,detail).rgb;
    vec2 relief=texture2D(normTex,detail).rg*2.-1.;
    bevel+=relief*.093;
    value*=.93+.063*arm.r+.074*(texture2D(heightTex,detail).r-.33);
  }
  return vec3(.969,.984,.963)*value*(1.-mortar*.38+border*.038);
}
void main(){
  vec3 dir=pos-cameraPosition;
  float d=length(dir);
  vec3 ray=dir/d;
  vec3 n=normalize(norm),albedo=base;
  vec2 uv=vUv;
  float gloss=.02;
  float rough=.85,metal=.0,contact=1.;
  vec3 nm=vec3(0.,0.,1.);
  float poolHeight=.0;
  if(level==2&&(kind<3||kind==5)){
    vec3 absN=abs(n);
    bool xMajor=absN.x>absN.z;
    vec2 plane=absN.y>.7?pos.xz:(xMajor?pos.zy:pos.xy);
    vec2 bevel=vec2(0.);
    if(kind==1){
      poolHeight=poolDepth(pos.xz);
      float a=wave(pos.xz,clock);
      vec2 grad=(vec2(wave(pos.xz+vec2(.017,0.),clock),wave(pos.xz+vec2(0.,.017),clock))-a)/.017;
      // 交替落水的步点与三圈衰减波前，法线同时改变池底折射和天花反射。
      if(omen.w>0.){
        vec2 side=vec2(-drift.y,drift.x);
        for(int i=0;i<3;i++){
          float k=floor(omen.z/.72)-float(i), age=omen.z-k*.72;
          vec2 delta=pos.xz-omen.xy-drift*min(7.,k*.57)-side*(mod(k,2.)-.5)*.32;
          float radius=length(delta),r=radius-age*1.27;
          grad+=omen.w*delta/max(.09,radius)*cos(r*28.)*exp(-10.*r*r-1.42*age)*.33*step(0.,k);
        }
      }
      for(int i=0;i<4;i++){
        float age=clock-wake[i].z;
        if(age>=0.&&age<2.35){
          vec2 delta=pos.xz-wake[i].xy;
          float radius=length(delta);
          float r=radius-age*1.54;
          grad+=abs(wake[i].w)*delta/max(.09,radius)*cos(r*24.)*exp(-9.*r*r-1.61*age)*.27;
        }
      }
      // 由溺影的位置和房间时钟驱动。下潜时收拢，破水时向外推开。
      if(undertow.w!=0.){
        vec2 v=pos.xz-undertow.xy;
        float d=length(v), age=undertow.z;
        float r=d-(undertow.w<0.?max(.12,2.2-2.15*age):.31+min(1.8,age*2.6));
        grad+=v/max(.08,d)*cos(r*17.)*exp(-4.8*r*r)*undertow.w*.49;
      }
      n=normalize(vec3(-grad.x*.94,1.,-grad.y*.94));
      vec3 rd=refract(ray,n,.751);
      vec2 bottom=pos.xz+rd.xz*(poolHeight/max(.36,-rd.y));
      float depth=poolHeight/max(.42,-rd.y);
      vec3 tiles=ceramic(bottom,vec3(0.,1.,0.),bevel);
      vec3 attenuation=exp(-vec3(2.95,.51,.4)*depth);
      albedo=tiles*vec3(.56,.788,.813)*attenuation+vec3(.008,.25,.265)*(1.-attenuation);
      albedo*=1.+caustic(bottom+grad*.27,clock)*.56;
      if(omen.w>0.){
        vec2 q=bottom-omen.xy-drift*min(7.,omen.z*.79);
        float r=length(q);
        albedo*=1.+.15*omen.w*exp(-.62*r)*cos(14.*r-clock*3.);
      }
      rough=.105;gloss=.45;contact=.94;
    }else{
      albedo=ceramic(plane,n,bevel);
      vec3 dnx=absN.y>.7?vec3(bevel.x,0.,bevel.y):(xMajor?vec3(0.,bevel.y,bevel.x):vec3(bevel.x,bevel.y,0.));
      n=normalize(n+dnx);
      float nearWater=1.-smoothstep(0.,2.52,pos.y);
      float waterGlow=caustic(plane*.87+pos.xz*.17,clock);
      albedo*=1.+(vec3(-.26,.018,.024)+vec3(.245,.38,.35)*waterGlow)*nearWater;
      albedo*=.82+.18*smoothstep(.022,.19,pos.y);
      rough=.255;gloss=.185;
    }
  }else if((level==0 && kind<3)||(level==7 && kind==1)){
    vec3 tu=abs(n.x)>.5?vec3(0.,0.,-n.x):vec3(abs(n.z)>.5?n.z:1.,0.,0.);
    vec3 tv=cross(n,tu);
    if(kind==1){
      vec4 pile=texture2D(colorTex,uv);
      float wear=texture2D(oxideTex,pos.xz*.081).g;
      float tuft=texture2D(colorTex,uv*.48).a-.75;
      float nap=texture2D(oxideTex,pos.xz*.32).g-.44;
      albedo*=1.+(pile.a-.75)*1.04+tuft*.68+(wear-.48)*.077+nap*.042;
      rough=pile.b;
      nm.xy=pile.rg*2.-1.;
      n=normalize(n+.31*(nm.r*tu+nm.g*tv));
    }else{
      vec3 stock=texture2D(colorTex,uv).rgb;
      float value=dot(stock,vec3(.3,.58,.12));
      float paper=clamp(value/mean-.99,-.42,.36);
      nm=texture2D(normTex,uv).xyz*2.-1.;
      n=normalize(n+(kind==0?.14:.085)*(nm.r*tu+nm.g*tv));
      rough=.83+.09*(texture2D(armTex,uv).g-.5);
      albedo*=1.+paper*(kind==0?.22:.20);
      if(kind==0){
        float u=abs(norm.x)>.5?pos.z:pos.x;
        albedo*=mix(1.,damask(vec2(u,pos.y)),.76*(1.-smoothstep(5.,16.,d)));
        albedo*=.955+.045*smoothstep(.0,.31,pos.y);
        float seam=abs(fract(u/1.3+.147)-.5);
        albedo*=1.-.065*(1.-smoothstep(.001,.004+fwidth(seam),seam));
      }else{
        vec2 grid=abs(fract(pos.xz/.65)-.5)*.65;
        float seam=min(grid.x,grid.y);
        float aa=clamp(fwidth(seam),.001,.055);
        vec2 hole=pos.xz/.014;
        float micro=1.-smoothstep(.21,.62,max(fwidth(hole.x),fwidth(hole.y)));
        albedo*=1.-.14*micro*(1.-smoothstep(.075,.244,length(fract(hole)-.5)));
        albedo*=1.-.24*(1.-smoothstep(.006-aa,.012+aa,seam))*(1.-smoothstep(9.,21.,d));
        albedo*=.975+.045*hash(floor(pos.xz/.65+.5));
      }
    }
  }else if(kind<3){
    vec3 tu=abs(n.x)>.5?vec3(0.,0.,-n.x):vec3(abs(n.z)>.5?n.z:1.,0.,0.);
    vec3 tv=cross(n,tu);
    // 近处的侧视光线穿过实测高度场，最后一步用交点两侧的高度差插值。
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    float relief=0.;
    if(ultra>.5 && d<7.5 && kind!=2){
      float ndv=max(.24,dot(n,-ray));
      float amp=(level==1&&kind==0?.018:kind==1?.0065:.0078)*(1.-smoothstep(3.1,7.5,d));
      vec2 travel=amp*vec2(dot(ray,tu),dot(ray,tv))/ndv;
      vec2 offset=uv-travel*.47;
      float layer=0.,err=1.,prev=1.;
      for(int k=0;k<12;k++){
        prev=err;
        err=1.-textureGrad(heightTex,offset,dx,dy).r-layer;
        if(err<=0.)break;
        offset+=travel/11.;
        layer+=1./11.;
      }
      float edge=clamp(-err/max(.0001,prev-err),0.,1.);
      uv=offset-travel*edge/11.;
      relief=(.5-layer+edge/11.)*(1.-smoothstep(3.1,7.5,d));
    }
    vec3 sampleColor=textureGrad(colorTex,uv,dx,dy).rgb;
    float lum=dot(sampleColor,vec3(.32,.53,.15));
    albedo*=mix(vec3(1.),clamp(mix(vec3(lum),sampleColor,.18)/mean,.51,1.42),kind==2?.32:.68);
    vec3 arm=textureGrad(armTex,uv,dx,dy).rgb;
    rough=clamp(arm.g,.12,1.);
    metal=arm.b;
    contact=mix(.4,1.,arm.r);
    nm=textureGrad(normTex,uv,dx,dy).xyz*2.-1.;
    contact*=1.+.27*relief;
    n=normalize(n+(.27+.125*ultra)*(nm.r*tu+nm.g*tv));
    vec2 wearUV=uv*.37+vec2(1.13,2.71);
    float stains=texture2D(oxideTex,wearUV).g;
    float fine=texture2D(oxideTex,uv*3.77).g;
    albedo*=clamp(.87+stains*.21+fine*.11,.80,1.08);
    // 烟渍、滴水与磨损使用建筑世界坐标，打散近处容易察觉的重复纹理。
    vec2 wetUV=abs(norm.y)>.5?pos.xz:vec2(abs(norm.x)>.5?pos.z:pos.x,pos.y);
    float dampMask=texture2D(oxideTex,wetUV*vec2(.118,.21)).r;
    float pores=texture2D(oxideTex,wetUV*vec2(.69,.13)+.23).g;
    float change=smoothstep(.48,.95,dampMask*.74+pores*.57);
    albedo*=mix(vec3(1.05,1.04,1.01),vec3(.68,.65,.55),change*.24);
    if(kind==0){
      float u=abs(norm.x)>.5?pos.z:pos.x;
      // 同一张墙纸跨楼层复用时，让不同位置的渗水、返碱高度和磨损都不一样。
      float run=texture2D(oxideTex,vec2(u*.72,pos.y*.087+sin(u*.81)*.032)).g;
      float seep=smoothstep(.32,.73,stains+.31*run-.17*fine);
      float damp=seep*(1.-smoothstep(.11,.6+seep*.9,pos.y))+
        smoothstep(.54,.82,run*.64+.48*stains)*smoothstep(roomHeight-1.38,roomHeight,pos.y);
      albedo*=mix(vec3(1.),vec3(.52,.465,.397),min(.32,damp*.33));
      rough=mix(rough,.27,sat(damp*.26));
      if(level==7){
        float ink=damask(vec2(u,pos.y));
        albedo*=ink;
        albedo=mix(albedo,base,.57);
        albedo=mix(albedo,vec3(.89,.674,.381),clamp((1.-ink)*4.,0.,.91));
        if(pos.y<.91){
          vec3 wood=texture2D(oxideTex,vec2(u*.96,pos.y*.043)).rgb;
          albedo=vec3(.356,.201,.132)*(.77+wood*.51);
          rough=.329;
        }
        albedo*=.93+.07*smoothstep(0.,.018,fract(u/.65));
      }
      if(level==4||level==3||level==9){
        float line=level==3?1.23:1.05;
        if(pos.y<line)albedo*=level==3?vec3(.52,.50,.53):level==9?vec3(.65,.23,.19):vec3(.36,.57,.52);
        if(abs(pos.y-line)<.041||abs(pos.y-line-.108)<.013)albedo*=level==3?vec3(1.25,.76,.13):vec3(.32,.37,.32);
      }
      albedo*=.69+.31*smoothstep(.05,.6,pos.y);
      float streak=texture2D(oxideTex,vec2(u*2.64,pos.y*.16)).r;
      float longMark=smoothstep(.32,.89,streak)*(1.-smoothstep(.02,1.,roomHeight-pos.y+pores-.38));
      albedo*=1.-longMark*.12;
      float leakLine=(1.-smoothstep(.015,.08,abs(pos.y-.24-.18*pores-.13*run)))*change;
      albedo*=1.-leakLine*.075;
      if(level==4){
        float sheet=fract(u/1.3+.147);
        float split=(1.-smoothstep(.002,.008,min(sheet,1.-sheet)))*(.25+.6*change);
        albedo*=1.-split*.5;
      }
    }
    if(kind==1){
      float rubbed=texture2D(oxideTex,pos.xz*.235).r;
      float stain=smoothstep(.31,.81,dampMask*.63+rubbed*.53+pores*.11);
      albedo*=mix(vec3(1.),vec3(.62,.66,.60),stain*.22);
      if(level==2||level==3)gloss=.38;
      else if(level!=0&&level!=7)gloss=.14;
      if(level==3){
        vec2 stripe=abs(fract(pos.xz/vec2(5.2,7.8)+vec2(0.,.15))-.5);
        if(stripe.x>.492&&stripe.y<.28)albedo+=vec3(.38,.34,.23)*lum;
      }
      if(level==2){
        float rip=sin(pos.x*5.+clock*1.7+sin(pos.z*4.+clock))*.12+sin(pos.z*11.+clock)*.046;
        n=normalize(n+vec3(rip,0.,sin(pos.z*7.+clock+pos.x)*.13));
      }
    }
    if(kind==2){
      vec2 f=abs(fract(pos.xz/.65)-.5)*.65;
      float seam=min(f.x,f.y);
      float aa=min(.014,max(.0008,fwidth(seam)));
      if(level==4)
        albedo*=.61+.39*smoothstep(.006-aa,.011+aa,seam)+.19*(1.-smoothstep(.0,.005+aa,seam));
      if(level==7||level==8)albedo*=.77+.23*smoothstep(.002,.045,seam);
      float leak=smoothstep(.45,.81,texture2D(oxideTex,pos.xz*.159).g+.24*fine);
      albedo*=mix(vec3(1.),vec3(.63,.52,.36),leak*.18);
      if(level==4)albedo*=.92+.095*hash(floor(pos.xz/.65+.5));
    }
  }else if(kind==3){
    vec3 weights=abs(n);
    vec2 projUV=weights.x>weights.z?pos.zy:pos.xy;
    if(weights.y>.65)projUV=pos.xz;
    projUV*=.86;
    vec3 spot=texture2D(oxideTex,projUV).rgb;
    vec3 arm=texture2D(oxideArm,projUV).rgb;
    vec3 oxide=texture2D(oxideN,projUV).xyz*2.-1.;
    float paint=smoothstep(.09,.38,base.r-base.g);
    float damage=smoothstep(.058,.287,spot.r-spot.g)*(.7-.52*paint);
    albedo=base*(.804+spot.g*.478);
    albedo=mix(albedo,spot*vec3(.84,.69,.54),damage*(level==7?.09:.26));
    n=normalize(n+vec3(oxide.x,oxide.y,oxide.x)*(level==7?.049:.083+.13*damage));
    contact=.53+.47*arm.r;
    rough=clamp(.23+arm.g*.64-.17*paint,.18,.9);
    metal=arm.b*.42;
    gloss=.084+.16*paint;
    {
      albedo=mix(albedo,base,.4);
      albedo=mix(albedo,vec3(dot(albedo,vec3(.3,.59,.11))),.14);
      rough=mix(.79,rough,.28);
      metal*=.52;
      gloss*=.55;
    }
  }
  float incidence=max(.0,dot(-ray,n));
  float cone=dot(aim,ray);
  float hotspot=pow(max(0.,cone),43.);
  float torch=flash*(.45*smoothstep(.83,.97,cone)+1.75*hotspot+.026)*
      (.23+.77*incidence)/(1.+.056*d*d);
  torch*=mix(.36,1.,smoothstep(.45,2.85,d));
  torch*=.92+.08*cos(acos(clamp(cone,-1.,1.))*47.);
  if(throwShadow>.5 && torch>.004)torch*=1.-.87*occluded(torchDepth,torchMatrix,pos,normalize(norm),torchSource,.00196);
  vec3 tint=vec3(1.,.962,.87)*torch;
  if(scoutPower>.001){
    vec3 toWall=pos-scout;
    float fall=dot(toWall,toWall);
    float coneLamp=dot(normalize(toWall),scoutAim);
    float value=smoothstep(.887,.991,coneLamp)*max(.05,dot(n,-normalize(toWall)))/(1.+fall*.33);
    tint+=vec3(2.4,1.33,.44)*scoutPower*value;
  }
  for(int i=0;i<3;i++){
    if(i>=beamCount)break;
    vec3 rd=pos-peers[i];
    vec3 facing=normalize(rd);
    float lamp=smoothstep(.84,.988,dot(facing,rays[i]))*max(0.,dot(n,-facing));
    tint+=vec3(1.,.924,.746)*lamp*1.35/(1.+.095*dot(rd,rd));
  }
  vec3 lamps=light*sceneLight;
  if(level==2 && kind!=4) {
    vec2 projected=pos.xz+(roomHeight-pos.y)*vec2(.61,-.27);
    vec2 cell=projected/2.6;
    vec2 sunlightUV=floor(cell)+.5+(smoothstep(.008,.053,fract(cell))-.5)*(1.-smoothstep(.07,.16,fract(cell)))+
      smoothstep(.943,.992,fract(cell))*.5;
    float sun=texture2D(skylights,sunlightUV/floorSize).r;
    float softSun=texture2D(skylights,cell/floorSize).r;
    float weight=clamp(dot(n,normalize(vec3(.61,1.,-.27))),0.,1.);
    vec3 radiance=vec3(1.,.936,.796)*(sun*.51+softSun*.31)*weight;
    float breadth=clamp(1.-abs(.47-pos.y)*.45,0.,1.);
    lamps=lamps*vec3(1.075,1.026,1.)+sceneLight*(radiance+vec3(.023,.051,.048)*breadth);
    if(kind==1)lamps=lamps*.87+vec3(.025,.035,.032);
    // 斜穿天窗的雾光只在开有天窗的格子内取样。
    vec3 mid=cameraPosition+ray*min(d*.56,6.);
    vec2 shaft=(mid.xz+(roomHeight-mid.y)*vec2(.61,-.27))/2.6;
    vec2 stepUV=(ray.xz-ray.y*vec2(.61,-.27))*min(d*.25,2.6)/2.6;
    float haze=texture2D(skylights,shaft/floorSize).r*.42+
       .29*(texture2D(skylights,(shaft-stepUV)/floorSize).r+texture2D(skylights,(shaft+stepUV)/floorSize).r);
    tint+=vec3(.098,.130,.117)*haze*min(1.,d*.16);
  }else if(level==0){
    vec2 bay=pos.xz/2.6;
    float bank=hash(floor(bay*.5));
    lamps*=.99+.02*bank;
    if(omen.w>0.)lamps*=1.-omen.w*(.18+.72*smoothstep(-1.,.55,cos(length(pos.xz-omen.xy)*.91-omen.z*1.8+bank*.3)));
  }else if(level==4){
    float shade=.5+.5*sin(pos.x*.59+pos.z*.617);
    lamps*=mix(vec3(.67,.81,.91),vec3(1.12,1.089,.94),shade);
    float kick=1.-smoothstep(.0,1.3,pos.y);
    lamps+=sceneLight*vec3(.001,.044,.031)*kick*(.5+.5*shade);
    if(omen.w>0.){
       vec2 relative=pos.xz-omen.xy;
       float sweep=dot(relative,vec2(cos(omen.z*1.51),sin(omen.z*1.51)))/max(.15,length(relative));
       float shutter=.29+.71*smoothstep(.19,.92,abs(sweep));
       tint+=vec3(.73,.13,.065)*omen.w*(.14+shutter/(1.+.014*dot(relative,relative)));
    }
  }else if(level==7){
    float rim=.5+.5*cos((pos.x+pos.z)*1.207);
    lamps*=mix(vec3(.91,.79,.73),vec3(1.085,1.03,.938),rim);
    lamps+=vec3(.008,.017,.033)*(1.-rim);
    float sconce=exp(-pow(abs(pos.y-1.75),2.)*1.21);
    lamps*=.84+.22*sconce+.1*rim;
    lamps+=sceneLight*vec3(.093,.038,.006)*rim*sconce;
    if(omen.w>0.){
       float slat=dot(pos.xz-omen.xy,drift)+pos.y*.85-omen.z*.93;
       tint+=vec3(.41,.218,.073)*omen.w*pow(.5+.5*cos(slat*3.),8.);
    }
  }
  // 桥架、档案架与舞台遮扉截光。条带固定在世界坐标，避免跟着镜头滑动。
  if(level==1||level==6||level==5){
    float reach=clamp((roomHeight-pos.y)*.31,.0,1.);
    float span=level==5?.68:level==1?.393:.51;
    float projected=(pos.x+.33*pos.z+.39*pos.y)/span;
    float shutter=smoothstep(.045,.12+.14*reach,abs(fract(projected)-.5));
    float fall=.5+.5*cos(pos.z*1.23-pos.y*.34);
    lamps*=1.-reach*(1.-shutter)*fall*.145;
    if(level==5)lamps*=mix(vec3(.74,.84,.96),vec3(1.12,1.05,.91),fall);
    if(level==6)lamps+=sceneLight*vec3(.061,.022,.004)*fall*(1.-reach);
    if(omen.w>0.){
      float cut=dot(pos.xz-omen.xy,drift)-omen.z*1.47;
      float surge=exp(-abs(cut)*.63)*omen.w;
      if(level==1) tint+=mix(vec3(.12,.33,.56),vec3(.76,.226,.052),alternate)*surge;
      if(level==5) lamps*=1.-omen.w*(alternate*.45+.45*(1.-shutter)*sin(cut));
      if(level==6)tint+=vec3(.47,.14,.034)*surge*(.51+.49*alternate);
    }
  }else if(level==3){
    lamps*=mix(vec3(.74,.92,1.08),vec3(1.04,1.02,.92),smoothstep(.12,2.4,pos.y));
    if(omen.w>0.){
      vec2 q=pos.xz-omen.xy;
      float crosslane=dot(q,vec2(-drift.y,drift.x))+.31*sin(omen.z*.87);
      float along=dot(q,drift);
      float width=.24+max(along,.0)*.101;
      float beam=exp(-pow(abs(abs(crosslane)-.79)/width,2.)-abs(pos.y-.63)*1.24);
      tint+=mix(vec3(1.1,1.,.74),vec3(1.,.081,.01),alternate)*beam*omen.w*smoothstep(-.33,1.,along);
    }
  }else if(level==8){
    vec2 marks=mod(pos.xz+vec2(pos.y*.48,0.)+vec2(3.9,2.6),vec2(7.8,5.2))-vec2(3.9,2.6);
    float stage=exp(-dot(marks,marks)*.58);
    lamps*=.77+.43*stage;
    tint+=vec3(.12,.059,.012)*stage*sceneLight;
    if(omen.w>0.){
      vec2 q=pos.xz-omen.xy-drift*(2.+sin(omen.z));
      tint+=vec3(.61,.38,.21)*(1.-smoothstep(.51,1.44,length(q)))*omen.w;
    }
  }
  if(keyPower>.01&&kind!=4){
    float blockage=occluded(ceilingDepth,ceilingMatrix,pos,normalize(norm),keyLamp,.0042);
    lamps*=1.-blockage*keyPower*(level==0?.38:.44)*(1.-smoothstep(1.,7.9,length(keyLamp-pos)));
  }
  if(level==3&&autoLamp>.001){
    vec3 rail=vec3(-autoDir.z,0.,autoDir.x);
    for(int side=0;side<2;side++){
      vec3 to=pos-autoSource-rail*(side==1?.573:-.573);
      float dist=length(to);
      vec3 forward=normalize(to);
      float spot=smoothstep(.86,.985,dot(autoDir,forward));
      float cutoff=1.-smoothstep(.24,.61,to.y);
      float nm=.16+.84*max(0.,dot(-forward,n));
      lamps+=autoLamp*vec3(1.,.824,.537)*spot*cutoff*nm*7.46/(1.+dist*dist*.136);
    }
  }
  lamps*=1.-.06*flicker*sin(pos.z*2.);
  lamps=mix(lamps,lamps*vec3(1.4,.27,.18),alarm);
  // 灯盘反射与近距离手电反射分别使用表面粗糙度，法线也影响漫反射。
  vec3 bulb=normalize(vec3(.34,.89,.295));
  vec3 sheen=vec3(0.), scatter=vec3(0.);
  if(kind!=4&&d<23.){
    for(int i=0;i<5;i++){
      vec4 source=practicals[i];
      if(source.w<=0.)break;
      vec3 incident=source.xyz-pos;
      float len2=dot(incident,incident);
      vec3 l=normalize(incident);
      float ndl=dot(l,n);
      if(i==0)bulb=l;
      if(ndl>0.){
        float tight=mix(122.,12.,rough);
        vec3 h=normalize(l-ray);
        float scale=pow(max(0.,dot(n,h)),tight)*(1.-.8*rough);
        if(ultra>.5){
          // GGX 粗糙度分布和 Smith 几何衰减。湿漆的窄高光随视角移动。
          float Nh=max(0.,dot(n,h)),Nv=max(.035,dot(n,-ray));
          float a=max(.12,rough*rough),a2=a*a;
          float f=Nh*Nh*(a2-1.)+1.;
          float D=a2/(3.14159*f*f);
          float k=(rough+1.)*(rough+1.)*.125;
          float G=Nv*ndl/((Nv*(1.-k)+k)*(ndl*(1.-k)+k));
          vec3 F=mix(vec3(.04),albedo,metal);
          F+=(1.-F)*pow(1.-clamp(dot(l,h),.0,1.),5.);
          sheen+=practicalTints[i]*source.w*min(vec3(.49),D*G*F/(4.*Nv+.001))*(1.8/(1.+len2*.22));
          scale*=.63;
        }
        sheen+=practicalTints[i]*source.w*scale*(gloss*.62+.072+.14*metal)*(.48+1.34/(1.+len2*.24));
      }
      vec3 lm=source.xyz-cameraPosition;
      float along=clamp(dot(lm,ray),0.,d);
      float radius=length(ray*along-lm);
      scatter+=practicalTints[i]*source.w*.034*exp(-radius*radius*.87)*smoothstep(.9,2.7,along);
    }
  }
  vec3 halfV=normalize(bulb-ray);
  float slope=max(0.,dot(n,bulb))-max(0.,dot(normalize(norm),bulb));
  float shininess=mix(108.,7.,rough*rough);
  float spec=pow(max(0.,dot(n,halfV)),shininess);
  float fresnel=.035+.965*pow(1.-min(1.,incidence),5.);
  float kSpec=(1.-rough*.75)*(.05+gloss+.28*metal+fresnel*.23);
  if(level==0){sheen*=kind==1?.18:.36;scatter*=.26;kSpec*=kind==1?.14:.4;}
  vec3 color=albedo*(lamps*(1.+slope*.63)+tint)*contact;
  color+=kSpec*contact*(spec*lamps+(.08+.86*pow(incidence,shininess))*torch);
  color+=(sheen*contact+scatter)*sceneLight;
  if(level==7&&scoutPower>.05){
     // 沿视线积分提灯的半透明光锥，视线在实体墙面截止。
     vec3 origin=cameraPosition-scout;
     float distanceToLamp=length(origin);
     float volume=.0;
     for(int i=0;i<6;i++){
       float h=clamp(distanceToLamp-3.+float(i)*1.12,0.,d);
       vec3 q=origin+ray*h;
       float depth=dot(q,scoutAim);
       float radial=length(q-depth*scoutAim);
       volume+=(1.-smoothstep(.09,max(.1,.42*depth),radial))*step(.1,depth)*step(h+.01,d)/(1.+depth*depth*.28);
     }
     color+=vec3(.126,.076,.031)*volume*scoutPower;
  }
  if(kind==1&&wet>.01){
    vec4 proj=mirrorVP*vec4(pos,1.);
    vec2 uv2=proj.xy/proj.w*.5+.5+n.xz*(level==2?.04:.028);
    vec3 reflection=texture2D(mirrorTex,clamp(uv2,.003,.997)).rgb;
    float slick=level==2?1.:smoothstep(.18,.71,texture2D(oxideTex,pos.xz*.23+.33).r);
    if(level==2){
      float coast=clamp(.04+.94*pow(1.-incidence,3.1),.095,.94);
      color=mix(color,reflection*vec3(.924,.977,.993),wet*coast);
      color+=reflection*.07;
    }else color=mix(color,reflection,(.33+.67*slick)*wet*(.23+.64*pow(1.-incidence,2.)));
  }
  if(kind==4)color=base*(1.-.22*flicker)*mix(vec3(1.),vec3(.14,.11,.09),emergency);
  if(kind==4&&omen.w>0.){
    color*=1.-.76*omen.w;
    if(level==4)color+=vec3(.65,.018,.008)*omen.w;
  }
  if(level==6&&blackoutCenter.w>.002){
    float r=distance(pos.xz,blackoutCenter.xz);
    float cut=blackoutCenter.w*(1.-smoothstep(1.2,8.7,r));
    color*=1.-cut*(kind==4?.945:.88-.18*min(1.,flash));
  }
  if(level==0&&kind==0&&omen.w>0.&&alternate<.5){
    // 余光里的细小隆起在正视时消退。只落在墙面上。
    float away=1.-smoothstep(.78,.962,dot(aim,ray));
    vec2 wall=vec2(abs(norm.x)>.5?pos.z:pos.x,pos.y);
    vec2 cell=vec2(2.1,1.31);
    vec2 id=floor(wall/cell);
    vec2 insect=mod(wall,cell)-cell*.5-vec2(.51*sin(id.x+clock*1.78),.24*cos(id.y+clock*2.13));
    insect.y+=.023*sin(insect.x*32.+clock*4.);
    float mark=length(insect*vec2(13.,39.));
    color*=1.-away*omen.w*(.67*exp(-mark*mark)-.18*exp(-pow(abs(mark-1.43),2.)*7.));
  }
  if(beacon.w>.0){
    vec3 delta=beacon.xyz-pos;
    float rr=dot(delta,delta);
    color+=vec3(1.,.54,.17)*beacon.w*max(.055,dot(n,normalize(delta)))*albedo/(.074+rr);
  }
  if(afterStep.w>.0){
     vec2 dp=pos.xz-afterStep.xy;
     float radius=length(dp);
     float shadow=exp(-dot(dp,dp)*.36)*afterStep.w;
     color*=1.-shadow*(kind==4?.84:.49);
     if(kind==1&&level==2){
        float ring=radius-.07-afterStep.z*1.62;
        color+=vec3(.31,.47,.56)*exp(-ring*ring*530.)*afterStep.w;
     }
  }
  if(ultra>.5&&level!=9&&kind!=4&&(keyPower>.01||throwShadow>.5)){
    color+=lightInAir(ray,d);
  }
  color*=exposure;
  if(level!=2 && kind!=4){
    vec3 high=max(vec3(0.),color-.69);
    color=min(color,vec3(.69))+.28*(1.-exp(-3.57*high));
  }
  if(level==2&&kind!=4){
    vec3 highlight=max(color-.485,vec3(0.));
    color=min(color,vec3(.485))+.515*(1.-exp(-highlight*1.81));
    color=mix(color,vec3(dot(color,vec3(.30,.55,.15))),.074);
  }
  if(level==6||level==3){
    vec3 mid=cameraPosition+ray*min(5.7,d*.65);
    float plume=texture2D(oxideTex,mid.xz*.096+vec2(clock*.031,mid.y*.11)).g;
    float steam=level==6?.16+.34*omen.w*(1.-alternate):.115+.12*omen.w;
    float low=1.-smoothstep(.2,2.2,mid.y);
    color=mix(color,level==6?vec3(.59,.53,.46):vec3(.34,.406,.43),steam*low*plume*smoothstep(.72,7.,d));
  }
  color=clamp(color,0.,1.28);
  color=mix(color,1.-.21*exp(-max(color-.79,vec3(0.))*4.76),step(.79,color));
  float distanceFog=1.-exp(-d*d*(level==2?.00068:level==0?.00104:.00112));
  color=mix(color,fog*(.78+.22*sceneLight),max(distanceFog,smoothstep(26.,36.,d)));
  color+=(hash(gl_FragCoord.xy+floor(clock*21.))-.5)*grain;
  gl_FragColor=vec4(color,1.);
}`
export function batches(env, tex, uniforms, scene) {
  const data = Array.from({ length: 6 }, () => ({
    position: [],
    normal: [],
    uv: [],
    tint: [],
    illumination: [],
    idx: [],
  }))
  const kinds = [...finishes[env.idx].slice(0, 2), ceilingType(env.idx)]
  function vertex(kind, x, y, z, nx, ny, nz, u, v, col, illum) {
    const a = data[kind]
    a.position.push(x, y, z)
    a.normal.push(nx, ny, nz)
    a.uv.push(u, v)
    a.tint.push(...col)
    a.illumination.push(...(illum || env.bake(x, y, z, nx, ny, nz)))
  }
  function surface(kind, x, y, z, nx, ny, nz, width, height, shade, size) {
    const a = data[kind],
      start = a.position.length / 3
    const count = 6,
      high = ny ? 6 : Math.ceil(height * 2.5)
    const ux = ny !== 0 ? 1 : nz,
      uz = -nx
    for (let j = 0; j <= high; j++)
      for (let i = 0; i <= count; i++) {
        const across = width * (i / count - 0.5),
          up = height * (j / high - 0.5)
        const px = x + ux * across,
          py = y + (ny === 0 ? up : 0),
          pz = z + uz * across - ny * up
        const s = ux * px + uz * pz,
          t = ny ? -pz * ny : py
        vertex(kind, px, py, pz, nx, ny, nz, s / size, t / size, shade)
        if (i < count && j < high) {
          const b = start + i + j * (count + 1)
          a.idx.push(b, b + 1, b + count + 1, b + count + 1, b + 1, b + count + 2)
        }
      }
  }
  // 道具合并为普通和自发光两个绘制批次，避免机柜与灯具带来大量独立绘制。
  const cube = new T.BoxGeometry(),
    round = new T.CylinderGeometry(0.5, 0.5, 1, 12)
  const mat = new T.Matrix4(),
    v = new T.Vector3(),
    n = new T.Vector3(),
    q = new T.Quaternion()
  function mesh(geo, x, y, z, w, h, d, col, ry = 0, rz = 0, rx = 0, lit = false, shade = null) {
    const k = lit === 'ceramic' ? 5 : lit ? 4 : 3,
      a = data[k],
      start = a.position.length / 3
    const color = typeof col === 'number' ? rgb(col) : col
    q.setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    mat.compose(v.set(x, y, z), q, n.set(w, h, d))
    const { position, normal } = geo.attributes
    const fixed = lit === true ? [1, 1, 1] : shade
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(mat)
      n.fromBufferAttribute(normal, i).applyQuaternion(q)
      vertex(k, v.x, v.y, v.z, n.x, n.y, n.z, 0, 0, color, fixed)
    }
    if (geo.index) for (const index of geo.index.array) a.idx.push(start + index)
    else for (let i = 0; i < position.count; i++) a.idx.push(start + i)
  }
  const box = (...args) => mesh(cube, ...args)
  const cyl = (...args) => mesh(round, ...args)
  function pack() {
    cube.dispose()
    round.dispose()
    return data.map((raw) => {
      const arrays = {}
      for (const k of Object.keys(raw))
        arrays[k] =
          k === 'idx'
            ? raw.position.length > 196605
              ? new Uint32Array(raw[k])
              : new Uint16Array(raw[k])
            : new Float32Array(raw[k])
      return arrays
    })
  }
  function finish(arrays = pack()) {
    const all = []
    for (let k = 0; k < 6; k++) {
      const a = arrays[k],
        name = kinds[k] || kinds[0],
        g = new T.BufferGeometry()
      if (!a.idx.length) continue
      for (const attr of ['position', 'normal', 'uv', 'tint', 'illumination'])
        g.setAttribute(attr, new T.BufferAttribute(a[attr], attr === 'uv' ? 2 : 3))
      g.setIndex(new T.BufferAttribute(a.idx, 1))
      const mat = new T.ShaderMaterial({
        uniforms: {
          ...uniforms,
          kind: { value: k },
          mean: { value: averages[name] },
          roomHeight: { value: env.h },
          heightTex: { value: tex[name + '-height'] },
          armTex: { value: tex[name + '-arm'] },
          oxideTex: { value: tex.rusty_metal_04 },
          oxideN: { value: tex['rusty_metal_04-n'] },
          oxideArm: { value: tex['rusty_metal_04-arm'] },
          colorTex: { value: tex[name] },
          normTex: { value: tex[name + '-n'] },
        },
        vertexShader: vert,
        fragmentShader: fragment,
      })
      const m = new T.Mesh(g, mat)
      m.userData.surface = k
      if (k === 0 || k === 3) m.layers.enable(4)
      g.computeBoundingSphere()
      scene.add(m)
      all.push(m)
    }
    cube.dispose()
    round.dispose()
    return all
  }
  return { box, cyl, surface, finish, mesh, pack }
}
