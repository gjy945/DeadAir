import { solid } from './levels.js'
import { fixture, footprint } from './placement.js'

// 每格四个字节。保留照明的 R 通道及原线性过滤，材质着色器单独用 texelFetch
// 读取精确的占地。半尺寸单位为厘米。空地的 B、A 表示两个方向的通行强度。
export function fabricGrid({ map, idx, lamps, sky }) {
  const { w, h, at } = map
  const cells = new Uint8Array(w * h * 4)
  const open = (x, z) => {
    return !solid(at(x, z))
  }
  function lane(x, z, dx, dz) {
    if (!open(x + dx, z + dz) || !open(x - dx, z - dz)) return 0
    // 长走廊、狭道磨损多。大厅里只有少数贯穿的路线，不给每一格画十字。
    const length = +open(x + dx * 2, z + dz * 2) + +open(x - dx * 2, z - dz * 2)
    const sides = +open(x + dz, z + dx) + +open(x - dz, z - dx)
    const axis = dx ? z : x
    const used = (axis * 37 + (dx ? 19 : 7) + idx * 13) % 11
    const emphasis = sides === 0 ? 1 : sides === 1 ? 0.58 : used < 3 ? 0.77 : 0.043
    return Math.round(255 * emphasis * (0.52 + length * 0.24))
  }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = 4 * (j * w + i)
      const s = at(i, j)
      cells[k] = sky?.[j * w + i] ? 255 : 0
      const shape = (type, x, z = x) => {
        cells[k + 1] = type
        cells[k + 2] = Math.round(x * 100)
        cells[k + 3] = Math.round(z * 100)
      }
      const model = fixture(map.episode === 11 ? 11 : idx, s, i, j)
      if (s === '#') shape(1, 1.3)
      else if (s === 'P') shape(1, idx === 3 ? 0.48 : idx === 0 ? 0.61 : 0.59)
      else if (model) shape(2, ...footprint(model))
      else if (s === 'R') shape(2, 1.195, idx === 1 ? 0.66 : 0.716)
      else if (s === 'O' && idx === 2 && map.district(i, j)) shape(3, 1.084)
      else if (s === 'O' && idx !== 2) shape(4, 0.78)
      else if (open(i, j)) {
        cells[k + 2] = lane(i, j, 1, 0)
        cells[k + 3] = lane(i, j, 0, 1)
      }
    }
  if (idx === 0) for (const l of lamps) cells[4 * (l.j * w + l.i)] = Math.min(255, Math.round(l.energy * 200))
  return cells
}

// 最近四个格心就能覆盖 1.3 米以内的墙角、圆柱与柜脚。磨痕沿道路纵向插值，
// 墙脚按实际轮廓的距离着色，不能直接插值半径，否则直角会被磨圆。
export const floorField = `
vec4 floorField(vec2 p, bool ceiling){
  vec2 grid=p/2.6-.5;
  ivec2 origin=ivec2(floor(grid));
  vec2 part=fract(grid);
  float nearest=1.3, furnishing=1.3;
  vec2 track=vec2(0.);
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){
    ivec2 id=origin+ivec2(i,j);
    vec3 data=texelFetch(skylights,clamp(id,ivec2(0),ivec2(floorSize)-1),0).gba;
    int code=int(data.x*255.+.5);
    vec2 q=abs(part-vec2(float(i),float(j)));
    if(code==0){
      track+=data.yz*(1.-q.x)*(1.-q.y);
    }else{
      vec2 extent=data.yz*2.55;
      float dist=code>=3 ? max(0.,length(q*2.6)-extent.x) : length(max(q*2.6-extent,vec2(0.)));
      if(code==1||code==3)nearest=min(nearest,dist);
      else if(!ceiling)furnishing=min(furnishing,dist);
    }
  }
  return vec4(nearest,furnishing,track);
}
`

export const patina = `
if((kind==1||kind==2)&&d<28.){
  bool overhead=kind==2;
  bool submerged=level==2&&!overhead;
  vec2 floorAt=submerged?bedPoint:pos.xz;
  vec4 field=floorField(floorAt,overhead);
  float gap=field.x;
  float foot=field.y;
  float coverage=1.-smoothstep(16.,28.,d);
  vec2 q=mat2(.824,.566,-.566,.824)*floorAt;
  float broad=texture2D(oxideTex,q*.097+vec2(.32,.78)).g;
  float grit=texture2D(oxideTex,q*1.248).g;
  float fleck=texture2D(oxideTex,q*4.92+.317).r;
  float dirt=smoothstep(.21,.64,broad*.65+grit*.41+fleck*.21);
  float shelter=1.-smoothstep(.045,.36+.69*dirt,gap);
  float crevice=exp(-gap*16.);
  if(overhead){
    contact*=1.-coverage*(.25*crevice+.085*shelter);
    albedo*=1.-vec3(.082,.12,.175)*shelter*dirt*coverage;
  }else if(submerged){
    // 水底沉积在折射后的池砖上，不能随反射法线贴着水面滑行。
    float silt=coverage*shelter*smoothstep(.3,.6,.53*grit+.37*broad+.28*fleck);
    albedo*=1.-silt*vec3(.32,.428,.48)-.28*coverage*crevice;
    albedo+=silt*vec3(.048,.034,.006);
  }else{
    float tight=exp(-foot*10.);
    float fuzz=1.-smoothstep(.03,.48,foot);
    float dust=coverage*max(shelter,.7*fuzz)*(.24+.76*dirt);
    float gritEdge=smoothstep(.55,.735,grit*.64+fleck*.55)*dust;
    contact*=1.-coverage*max(.31*crevice+.119*shelter,.18*tight+.126*fuzz);
    vec3 pigment=level==5?vec3(.126,.102,.078):level==4?vec3(.242,.269,.201):
                 level==0||level==7?vec3(.37,.274,.178):vec3(.205,.171,.137);
    albedo=mix(albedo,pigment*(.63+grit),dust*.352);
    albedo*=1.-.34*gritEdge;
    rough=mix(rough,.875,dust*.69);
    gloss*=1.-dust*.59;
    // 两条轨迹共享一条缓慢偏移的中线，旧印受颗粒侵蚀。压绒只改变颜色和顺毛反光。
    vec2 across=mod(floorAt.yx,2.6)-1.3;
    vec2 along=floorAt;
    vec2 wander=.142*sin(along*.84+.83*sin(along*.39)+floor((floorAt.yx)/2.6)*2.14);
    vec2 axis=abs(across-wander);
    vec2 edgeAA=min(vec2(.095),fwidth(floorAt.yx)*.73);
    vec2 band=1.-smoothstep(vec2(.075),vec2(.91),axis);
    float polish=coverage*max(field.z*band.x,field.w*band.y)*(.57+.78*broad)*(1.-dust);
    if(level==0||level==7){
      float nap=.19+.71*smoothstep(.17,.67,grit+.13*fleck);
      float grazing=pow(1.-clamp(dot(-ray,n),0.,1.),2.);
      albedo*=1.-polish*nap*(vec3(.19,.18,.15)-.26*grazing);
      rough=mix(rough,.63,polish*.56);
      gloss+=.034*polish;
    }else{
      bool tyres=level==3;
      bool wheels=level==4||level==5;
      vec2 marks=abs(axis-(tyres?.734:wheels?.322:.154));
      float width=tyres?.104:wheels?.017:.064;
      vec2 path=1.-smoothstep(vec2(width*.52),vec2(width)+edgeAA,marks);
      float rub=max(field.z*path.x,field.w*path.y);
      float breaks=smoothstep(.21,.59,broad*.6+grit*.59+.12*fleck);
      float trace=coverage*rub*breaks*(1.-dust)*(tyres?.54:wheels?.396:.125);
      albedo*=1.-trace-.084*polish;
      rough=mix(rough,level==8?.48:.23,polish*.58);
      rough=mix(rough,.71,trace);
      gloss+=.103*polish;
    }
  }
}
`
