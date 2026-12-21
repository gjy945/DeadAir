// 低处每隔一阵有雾涌过。感知与图像共用位置和时间，天气不靠客户端随机数。
export function fogPulse(x, z, t) {
  return Math.max(
    0,
    Math.min(
      1,
      (Math.sin(0.071 * t - 0.035 * z + 0.023 * x) + 0.54 * Math.cos(0.078 * z - 0.032 * t) - 0.36) * 1.02,
    ),
  )
}
// 室内掩码按米采样，射线到深度缓冲的第一处表面为止。灯在墙后的像素没有散射贡献。
export const valleyFog = `
uniform bool valley;
uniform mat4 lensToWorld;
uniform vec4 hazeLights[5];
uniform vec3 hazeTints[5];
uniform sampler2D hazeMap,hazeNoise;
uniform vec2 townSize;
vec3 marchFog(vec3 viewPos,vec3 source){
  float reach=min(length(viewPos),56.);
  if(reach<.4)return source;
  vec3 eye=lensToWorld[3].xyz;
  vec3 path=mat3(lensToWorld)*normalize(viewPos);
  float stride=reach/28.;
  float transmittance=1.;
  vec3 light=vec3(0.);
  float first=jitter(gl_FragCoord.xy);
  for(int i=0;i<28;i++){
    float along=(float(i)+first)*stride;
    vec3 pos=eye+path*along;
    if(pos.y>10.)break;
    float outside=textureLod(hazeMap,pos.xz/townSize,0.).r;
    if(outside<.01)continue;
    vec2 wind=vec2(-.19,.07)*clock;
    float rolling=clamp((sin(.071*clock-.035*pos.z+.023*pos.x)+.54*cos(.078*pos.z-.032*clock)-.36)*1.02,0.,1.);
    float n=textureLod(hazeNoise,(pos.xz+wind+pos.y*.67)*.023,3.8).r;
    float wisp=textureLod(hazeNoise,(pos.zx-wind.yx*.51-pos.y*.83)*.074,4.).r;
    float cold=exp(-max(0.,pos.y-.37)*(1.24-.71*rolling));
    float density=(.005+.032*cold+.037*rolling)*max(.08, .71+3.9*(n-.5)+1.8*(wisp-.5));
    float amount=1.-exp(-density*stride*outside*(1.-smoothstep(3.,10.,pos.y)));
    vec3 scatter=vec3(.154,.202,.244)+rolling*vec3(.041,.048,.055);
    for(int j=0;j<5;j++){
      vec3 delta=hazeLights[j].xyz-pos;
      float d2=dot(delta,delta);
      float cone=smoothstep(-.2,1.,delta.y*inversesqrt(.08+d2));
      scatter+=hazeTints[j]*hazeLights[j].w*(.36+cone)*max(0.,2.65/(1.+d2)-.036);
    }
    light+=scatter*amount*transmittance;
    transmittance*=1.-amount;
  }
  // 浓雾仍保留远处房脊、树行和路灯的剪影。
  float alpha=min(.81,1.-transmittance);
  return source*(1.-alpha)+light*alpha/max(.00001,1.-transmittance);
}
`

// 从镜头积分到第一个不透明表面，窗框投影和可见薄雾使用同一个窗洞。
export const wellFog = `
uniform bool stairwell;
uniform vec3 seaWindow;
vec3 wellMist(vec3 viewPos,vec3 source){
  float reach=min(length(viewPos),21.);
  vec3 eye=lensToWorld[3].xyz;
  vec3 path=mat3(lensToWorld)*normalize(viewPos);
  float stride=reach/24.;
  float first=jitter(gl_FragCoord.xy);
  vec3 cloud=vec3(0.);
  for(int i=0;i<24;i++){
    vec3 at=eye+path*(float(i)+first)*stride;
    vec3 q=at-seaWindow;
    float wet=textureLod(hazeNoise,(at.xz+at.y*.223+clock*vec2(.026,-.051))*.117,4.).r;
    vec3 scatter=vec3(.034,.054,.069);
    if(abs(q.x)<3.87 && q.z>0. && q.z<7.75 && abs(q.y)<1.68){
      vec2 pane=q.xy+vec2(-.34,.43)*q.z;
      float edge=min(1.71-abs(pane.x),1.09-abs(pane.y));
      float frame=min(abs(pane.y+.11),abs(mod(pane.x+.435,.87)-.435));
      scatter+=vec3(.69,.81,.93)*smoothstep(.0,.13,edge)*smoothstep(.02,.11,frame)*exp(-.2*q.z);
    }
    for(int j=0;j<5;j++){
      vec3 d=hazeLights[j].xyz-at;
      float r=dot(d,d);
      float glow=max(0.,1./(.24+r)-.065);
      scatter+=hazeTints[j]*hazeLights[j].w*glow*(.52+.35*smoothstep(-.3,1.,d.y));
    }
    cloud+=scatter*max(.14,1.+2.9*(wet-.52))*stride;
  }
  return source+(1.-source)*cloud*.035;
}
`

// 田间雾带在地表两米内最浓。采样止于实际几何，保证室内和手上的物件清楚。
export const fieldMist = `
uniform bool meadow;
uniform float puppetSky;
vec3 lowBank(vec3 viewPos,vec3 source){
  vec3 eye=lensToWorld[3].xyz;
  vec3 ray=mat3(lensToWorld)*normalize(viewPos);
  float span=min(length(viewPos),240.);
  float stepM=span/16.;
  float veil=0.;
  vec3 shafts=vec3(0.);
  float j=jitter(gl_FragCoord.xy);
  for(int i=0;i<16;i++){
    vec3 a=eye+ray*((float(i)+j)*stepM);
    float height=max(0.,a.y);
    if(puppetSky>.005){
      for(int k=0;k<5;k++){
        vec3 l=hazeLights[k].xyz-a;
        float d2=dot(l,l);
        float cone=smoothstep(.31,.97,l.y*inversesqrt(.04+d2));
        shafts+=hazeTints[k]*hazeLights[k].w*max(0.,1./(.5+d2)-.019)*stepM*(.029+.11*cone);
      }
    }
    vec2 b=a.xz+clock*vec2(.67,-.35);
    float stream=.49+.28*sin(b.x*.096+b.y*.037)+.17*cos(b.y*.187-b.x*.04)+.06*sin(b.x*.29-b.y*.43);
    veil+=stepM*(.00165+.011*smoothstep(.36,.91,stream))*exp(-height*.37);
  }
  float glint=clamp(dot(ray,normalize(vec3(-41.,27.,-34.))),0.,1.);
  vec3 haze=mix(vec3(.61,.65,.65),vec3(.86,.826,.73),glint*glint);
  if(puppetSky>=0.){
    haze=mix(haze,vec3(.073,.105,.143),puppetSky);
    veil*=.68+.24*puppetSky;
  }
  return mix(source,haze,1.-exp(-veil))+min(shafts,vec3(.21));
}
`
