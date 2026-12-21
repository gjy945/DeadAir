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
