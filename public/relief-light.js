// 光线从视差交点朝光源走，在扫描高度场中找挡光的边缘。步长按材质自身 UV 计算。
// 两个通道分别代表顶灯和手电，灯灭时保留静态间接光，不给水面或发光体投假阴影。
export const reliefLighting = `
float horizonVisibility(vec2 uv,vec2 dx,vec2 dy,float h,vec3 local,float amplitude){
  if(local.z<=.012 || local.z>.97 || h>.98)return 1.;
  float reach=min(1.-h,.48*local.z+.16);
  vec2 search=local.xy*(amplitude*reach/max(.12,local.z));
  float samples=cinema>.5?10.:6.;
  float ridge=0.;
  for(int j=1;j<=10;j++){
    if(float(j)>samples)break;
    float stepAt=float(j)/samples;
    float z=textureGrad(heightTex,uv+search*stepAt,dx,dy).r;
    ridge=max(ridge,(z-h-reach*stepAt-.018)/(stepAt+.21));
  }
  float grazing=smoothstep(.01,.16,local.z)*(1.-smoothstep(.68,.97,local.z));
  return 1.-grazing*smoothstep(.0,.29,ridge);
}
vec2 scanLight(vec2 uv,vec2 dx,vec2 dy,vec3 tu,vec3 tv,vec3 normal,float amplitude,float d){
  if(ultra<.5 || d>7.5 || amplitude<=.0)return vec2(1.);
  mat3 frame=mat3(tu,tv,normal);
  float h=textureGrad(heightTex,uv,dx,dy).r;
  vec2 vis=vec2(1.);
  if(keyPower>.01){
    vec3 lightDir=normalize(keyLamp-pos)*frame;
    vis.x=horizonVisibility(uv,dx,dy,h,lightDir,amplitude);
  }
  if(throwShadow>.5 && dot(aim,pos-cameraPosition)>.81*d){
    vec3 lightDir=normalize(torchSource-pos)*frame;
    vis.y=horizonVisibility(uv,dx,dy,h,lightDir,amplitude);
  }
  return mix(vis,vec2(1.),smoothstep(3.1,7.5,d));
}
`

// 两张光源深度图的近平面均为 8.5 cm。用深度差还原遮挡物与接收面的间距比例。
// 沿接收面深度梯度修正比较值，避免斜墙在扩大滤波核后产生条带。
export const penumbra = `
  vec2 slope=vec2(0.);
  if(ultra>.5){
    vec3 axis=abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.);
    vec3 t=cross(n,axis);
    vec4 a=view*vec4(t,0.),b=view*vec4(cross(n,t),0.);
    vec3 u=a.xyz-a.w*h.xyz/h.w, w=b.xyz-b.w*h.xyz/h.w;
    vec3 plane=cross(u,w);
    if(abs(plane.z)>.00001)slope=clamp(-plane.xy/plane.z,vec2(-.25),vec2(.25));
    float nearBlock=0., mass=0.;
    vec2 tap=vec2(.337,.171);
    for(int i=0;i<8;i++){
      vec2 q=stepSize*tap*(.54+float(i)*.39);
      float difference=uv.z+dot(q,slope)-textureLod(map,uv.xy+q,0.).r;
      float cover=smoothstep(bias,bias*2.5,difference);
      float gap=max(.0,difference-bias)*h.w;
      nearBlock+=cover*gap/(.085+gap);
      mass+=cover;
      tap=mat2(-.7374,-.6755,.6755,-.7374)*tap;
    }
    float separation=nearBlock/max(1.,mass);
    float radius=mix(.32,stepSize>.003?3.25:1.62,smoothstep(0.,.37,separation));
    stepSize=max(.81/float(textureSize(map,0).x),stepSize*radius);
  }
`
