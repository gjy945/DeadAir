// 玻璃、光束、落地窗影共用以米为单位的窗坐标。只能从开口看到相邻空间。
export const transmission = `
// 同一张全景在两个深度截取不同树丛。透过近枝孔隙看远景，倒影也按虚拟眼位求交。
vec3 parkAt(vec2 anchor, vec2 slope, float lod){
  vec2 farPoint=anchor+slope*8.7;
  vec2 nearPoint=anchor+slope*1.92;
  vec2 uv=vec2(.367,.516)+farPoint*vec2(.0114,.0215);
  vec2 uv2=vec2(.173,.51)+nearPoint*vec2(.014,.026);
  uv.y=clamp(uv.y,.498,.809);
  uv2.y=clamp(uv2.y,.499,.782);
  vec3 farSide=textureLod(outsideTex,uv,lod).rgb;
  vec3 limb=textureLod(outsideTex,uv2,max(.0,lod-.47)).rgb;
  float leaf=1.-smoothstep(.37,.72,limb.b+.25*(limb.b-limb.g));
  float cluster=smoothstep(-.54,.78,sin(nearPoint.x*1.437)+.69*cos(nearPoint.x*.765+1.3));
  return mix(farSide,limb*(.68+.18*limb.g),leaf*cluster);
}
float sashSeed(vec2 coord){
  return hash(floor(coord)*vec2(1.462,3.796)+float(level)*.947);
}
// 根据窗框上实际钉住的木板角度和百叶条数，求出太阳光线穿到这一点的比例。
float shutter(float x,float below,float h,float packedCode,float reach){
  float code=floor(packedCode*255.+.5);
  bool boarded=code<72.5;
  float seed=boarded?(code-.5)*.28/72.:.28+(code-72.5)*.72/183.;
  float radius=.011+reach*.006;
  float tr=1.;
  if(boarded){
    for(int k=0;k<3;k++){
      float lean=(float(k)-1.)*.126;
      float line=.62+seed-.086*float(k)-lean*(h*.5-below-.116);
      tr*=.095+.905*smoothstep(.076-radius,.076+radius,abs(x-line));
    }
  }
  float dist=below+.081-.069;
  float n=clamp(floor(dist/.071+.5),0.,1.+floor(seed*5.));
  float blade=abs(dist-n*.071-(n==4.?-.047*x:0.));
  return tr*(.315+.685*smoothstep(.026-radius,.026+radius,blade));
}
float throughPane(float x,float y,vec2 square,float reach){
  float seed=sashSeed(square);
  float tr=.69+.45*seed;
  // 水雾磨砂窗把树影滤成较软的暗部，破片区域留下窄而亮的透光边。
  if(level==2){
    vec3 branch=parkAt(vec2(x,y),vec2(0.,.51),1.4+.26*reach);
    float sky=smoothstep(.258,.782,dot(branch,vec3(.09,.24,.67)));
    tr*=.235+1.14*sky;
  }else{
    float shade=textureLod(oxideTex,vec2(.173*x,.199*y),2.65+reach*.33).g;
    tr*=.55+.67*smoothstep(.18,.64,shade);
  }
  return tr;
}
vec3 oldPane(vec3 rayDir,float film,vec2 distortion){
  float low=level==2?1.27:1.16;
  vec2 across=vec2(norm.z,-norm.x);
  float x=dot(pos.xz,across);
  float y=pos.y-low;
  vec2 slope=vec2(dot(rayDir.xz,across),rayDir.y)/max(.115,-dot(norm,rayDir));
  vec2 grid=vec2((mod(x,2.6)-1.3)/.354,y*(level==2?7.:4.)/(roomHeight-.328-low));
  vec2 local=fract(grid);
  float seed=sashSeed(grid+vec2(8.*floor(x/2.6),0.));
  float gap=min(min(local.x,1.-local.x),min(local.y,1.-local.y));
  float edge=1.-smoothstep(.015,.255,gap+.062*distortion.x);
  float fog=clamp(.21+.33*film+.21*edge+.31*seed,.0,.93);
  float chip=0., rim=0.;
  vec2 footprintUV=fwidth(grid);
  if(seed<.112){
    vec2 p=local;
    if(seed<.054)p.x=1.-p.x;
    if(fract(seed*37.)>.5)p.y=1.-p.y;
    float cut=p.y-.22-.39*p.x+.36*abs(p.x-.42)-.235*abs(fract(p.x*2.64+seed*5.)-.5)+.072*abs(fract(p.x*7.)-.5);
    float aa=min(.15,max(.004,footprintUV.y));
    chip=1.-smoothstep(-aa,aa,cut);
    rim=1.-smoothstep(.0,.012+aa,abs(cut));
    fog*=1.-chip;
  }
  float grime=.82+.22*seed-.27*edge-.13*film;
  vec3 tint=vec3(.927,.961,.953)*grime;
  if(level==2){
    vec2 bend=(distortion*.099+.008*vec2(seed-.5,.5-seed))*(1.-chip);
    float footprint=max(length(fwidth(vec2(x,y))),.0001);
    float mip=clamp(log2(footprint*116.)+1.17*fog,.0,6.);
    vec3 tree=parkAt(vec2(x,y),slope+bend,mip);
    float luma=dot(tree,vec3(.29,.59,.12));
    vec3 view=mix(tree,vec3(luma),.53)*vec3(1.34,1.28,1.14);
    view+=vec3(.637,.553,.437)*smoothstep(.445,.78,tree.b);
    tint=mix(view,vec3(1.15,1.08,.913),fog*.719)*mix(grime,1.22,chip);
  }else{
    float room=textureLod(oxideTex,vec2(x*.084,y*.151)+slope*.077,4.9).g;
    tint*=.95+.34*room+.19*chip;
  }
  return tint+vec3(.235,.222,.208)*rim;
}
`
