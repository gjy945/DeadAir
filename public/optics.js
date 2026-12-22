import { valleyFog, wellFog, fieldMist } from './valley-fog.js'
import * as T from './vendor/three.module.min.js'

// 三维场景先输出一张带深度的影像。按反投影后的米制深度采样附近遮挡，
// 再由低分辨率亮部纹理产生荧光管和警示灯的镜头光晕。HUD 始终保持清晰。
const vertexShader = `
varying vec2 st;
void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }
`
const brightPass = `
varying vec2 st;
uniform sampler2D frame;
uniform vec2 pixel;
uniform bool lobby;
void main(){
  vec3 c=vec3(0.);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec3 s=texture2D(frame,st+vec2(float(i),float(j))*pixel*1.8).rgb;
    float v=max(max(s.r,s.g),s.b);
    c+=s*(lobby?smoothstep(.825,.96,min(s.r,s.g)):smoothstep(.755,.97,v))*.1111;
  }
  gl_FragColor=vec4(c,1.);
}
`
// 机内点测光。两张 1×1 纹理轮换保存亮度、焦距倒数和冷暖偏差，避免逐帧回读 GPU。
const meterPass = `
uniform sampler2D frame, zBuffer, metered;
uniform float clipNear,clipFar,elapsed,focus;
void main(){
  float light=0., weight=0., warmth=0., lens=0., center=0.;
  for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
    vec2 d=vec2(float(i),float(j));
    float w=1./(1.+dot(d,d)*.45);
    vec3 s=texture2D(frame,.5+d*vec2(.183,.19)).rgb;
    light+=w*log2(.04+dot(s,vec3(.24,.64,.12)));
    warmth+=w*(s.r-s.b);
    weight+=w;
    if(i*i+j*j<=1){
      float z=texture2D(zBuffer,.5+d*.026).x;
      float k=(i==0&&j==0)?4.:1.;
      lens+=k*clamp((clipFar-z*(clipFar-clipNear))/(clipNear*clipFar),.04,1.5);
      center+=k;
    }
  }
  vec3 goal=vec3(exp2(light/weight),lens/(1.5*center),.5+.5*warmth/weight);
  vec3 old=texture2D(metered,vec2(.5)).rgb;
  vec3 decay=exp(-elapsed*vec3(goal.r>old.r?4.4:1.45,7.+focus*12.,1.1));
  gl_FragColor=vec4(mix(goal,old,decay),1.);
}
`
const fragmentShader = `
varying vec2 st;
uniform sampler2D frame,zBuffer,bloom,metered;
uniform vec2 pixel,frustum;
uniform float clipNear,clipFar,clock,tape,panic,roll,pressure,emulsion;
uniform vec4 stock;
uniform vec2 smear;
uniform float blackout,echoGhost,sonar,focus,reveal,strain,seam,rewind;
uniform int taps;
uniform bool lobby;
float jitter(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
${valleyFog}
${wellFog}
${fieldMist}
// Clip the view ray to the rotating wedge before integrating extinction. A nearby
// stone, a hand or a figure terminates the sample interval at the visible surface.
uniform vec4 lighthouse;
uniform int ocean;
uniform bool cave,garden;
vec3 caveMist(vec3 point,vec3 scene){
  vec3 eye=lensToWorld[3].xyz;
  vec3 dir=mat3(lensToWorld)*normalize(point);
  int count=taps>24?48:24;
  float ds=min(length(point),44.)/float(count);
  float j=jitter(gl_FragCoord.xy);
  vec3 scatter=vec3(0.);
  float trans=1.;
  for(int i=0;i<48;i++){
    if(i>=count)break;
    vec3 at=eye+dir*(float(i)+j)*ds;
    vec2 uv=at.xz+vec2(.17,-.24)*clock+at.y*.49;
    float curl=textureLod(hazeNoise,uv*.034,3.).g;
    float veil=textureLod(hazeNoise,uv*.112+vec2(.007*clock,at.y*.15),2.).g;
    float mist=smoothstep(.25,.72,curl*.66+veil*.34)*(.37+.63*(1.-smoothstep(-1.8,.39,at.y-eye.y)));
    vec3 light=vec3(.12,.16,.19);
    for(int k=0;k<5;k++){
      vec3 delta=hazeLights[k].xyz-at;
      float r2=dot(delta,delta);
      light+=hazeTints[k]*hazeLights[k].w*max(0.,1.9/(.74+r2)-.017);
    }
    float a=1.-exp(-ds*.021*mist);
    scatter+=a*light*trans;
    trans*=1.-a;
  }
  return scene*trans+scatter;
}
vec3 underwater(vec3 pos,vec3 image){
  vec3 ray=mat3(lensToWorld)*normalize(pos);
  vec3 eye=lensToWorld[3].xyz;
  float d=length(pos);
  float deep=smoothstep(60.,3960.,-eye.y);
  float stepLen=min(85.,d)/18.;
  float veil=0.;
  float j=jitter(gl_FragCoord.xy);
  for(int i=0;i<18;i++){
    float at=(float(i)+j)*stepLen;
    vec3 q=eye+at*ray;
    vec2 uv=q.xz+q.y*vec2(.34,-.18)+clock*vec2(.29,.18);
    vec2 f=uv*.31+sin(uv.yx*.093+clock*.113);
    float density=.5+.5*cos(f.x+1.57*sin(f.y*.8));
    float caustic=pow(density,6.)*(.54+.46*cos(f.y));
    veil+=stepLen*(.008+caustic*.023)*exp(-at*.014);
  }
  vec3 haze=mix(vec3(.126,.39,.426),vec3(.045,.153,.193),deep);
  float up=.69+max(0.,ray.y)*.86;
  return mix(image,haze*up,1.-exp(-veil*1.56))
     +vec3(.16,.32,.36)*pow(max(dot(ray,normalize(vec3(.34,1.,-.18))),0.),4.)*(1.-deep)*veil;
}
vec3 ceilingMist(vec3 pos,vec3 image){
  vec3 ray=mat3(lensToWorld)*normalize(pos);
  float depth=min(580.,length(pos));
  float mist=0.;
  for(int i=0;i<17;i++){
    vec3 q=lensToWorld[3].xyz+ray*depth*(float(i)+jitter(gl_FragCoord.xy))/17.;
    float fold=sin(q.x*.087+clock*.22+cos(q.z*.19))+.51*sin(q.z*.31+q.x*.24+clock*.19);
    mist+=exp(-abs(q.y-1.36-.31*fold)*1.76)*(.013+.006*fold);
  }
  return mix(image,vec3(.284,.435,.466),1.-exp(-depth*(mist/17.+.0042)));
}
void clipLight(inout vec2 span,float offset,float rate){
  if(rate>.000001)span.x=max(span.x,-offset/rate);
  else if(rate<-.000001)span.y=min(span.y,-offset/rate);
  else if(offset<0.)span.y=-1.;
}
vec3 saltMist(vec3 pos,vec3 scene){
  vec3 eye=lensToWorld[3].xyz;
  vec3 ray=mat3(lensToWorld)*normalize(pos);
  float depth=min(1450.,length(pos));
  float seed=jitter(gl_FragCoord.xy);
  float stepSize=min(195.,depth)/20.;
  float veil=0.;
  for(int k=0;k<20;k++){
    vec3 v=eye+ray*(float(k)+seed)*stepSize;
    vec2 f=v.xz+clock*vec2(.57,-.15);
    float surge=.82*sin(f.x*.057+sin(f.y*.12))+.69*cos(f.y*.084+f.x*.018);
    float ridge=6.*(1.-smoothstep(22.,552.,length(v.xz-vec2(720.))));
    float ribbon=exp(-abs(v.y-4.5-ridge-surge*1.56)*.64);
    veil+=stepSize*(.00082+.014*ribbon*smoothstep(-1.24,.89,surge))*exp(-max(0.,v.y-12.)*.085);
  }
  scene=mix(scene,vec3(.208,.294,.367),1.-exp(-veil));
  if(lighthouse.z<=0.)return scene;
  vec3 origin=eye-vec3(720.,lighthouse.w,720.);
  vec2 dir=lighthouse.xy, perp=vec2(dir.y,-dir.x);
  vec2 span=vec2(0.,depth);
  float u=dot(origin.xz,dir),v=dot(ray.xz,dir);
  float x=dot(origin.xz,perp),y=dot(ray.xz,perp);
  clipLight(span,1.+u*.061-x,v*.061-y);
  clipLight(span,1.+u*.061+x,v*.061+y);
  clipLight(span,u-1.,v);
  clipLight(span,810.-u,-v);
  clipLight(span,1.-origin.y-.012*u,-ray.y-.012*v);
  clipLight(span,origin.y+2.+1.42*u,ray.y+1.42*v);
  float brightness=0.;
  if(span.y>span.x){
    float stepLen=(span.y-span.x)/20.;
    for(int k=0;k<20;k++){
      float t=span.x+(float(k)+seed)*stepLen;
      float r=u+t*v;
      float h=origin.y+t*ray.y;
      float width=1.+.061*r;
      float side=abs(x+t*y)/width;
      float dy=(h+.091*r)/width;
      float cone=exp(-.72*dy*dy)+.24*exp(-abs(h+.14*r)/max(1.,r*.34));
      brightness+=stepLen*(1.-smoothstep(.47,1.,side))*cone*exp(-r*.0018-t*.0008)/(width+1.);
    }
  }
  float flare=smoothstep(length(origin)-3.,length(origin),depth)*pow(max(0.,dot(ray,-normalize(origin))),1800.)*max(0.,dot(normalize(origin.xz),dir));
  return scene+vec3(1.,.882,.635)*(1.-exp(-brightness*.233-.42*flare));
}
uniform bool sunlitDust, sandAir, alpine;
uniform float snowFront, snowBed;
uniform vec3 climateMix;
// Depth-bounded wind ribbons. The avalanche shares the authoritative front in world metres.
vec3 spindrift(vec3 pos,vec3 scene){
  vec3 ray=mat3(lensToWorld)*normalize(pos);
  vec3 eye=lensToWorld[3].xyz;
  float storm=climateMix.x;
  float stepSize=min(length(pos),96.)/18.;
  float seed=jitter(gl_FragCoord.xy);
  float fog=0.;
  for(int k=0;k<18;k++){
    vec3 q=ray*stepSize*(float(k)+seed);
    vec3 w=eye+q;
    float x=w.x-clock*(3.6+4.*storm);
    float curl=sin(x*.32+w.z*.12+sin(w.z*.53)+w.y*.72)+.56*cos(w.z*.42+x*.19-w.y*1.34);
    float veil=exp(-abs(q.y+1.6+.41*curl)*.55)*smoothstep(.12,1.46,curl);
    fog+=stepSize*(veil*(.002+storm*.035)+storm*storm*.004*(1.+.5*curl));
    if(snowFront>0.){
      float edge=w.z-snowFront-.86*curl-2.*sin(w.x*.31);
      float roll=5.+3.*cos(w.x*.26+curl)+2.*curl;
      float surge=(1.-smoothstep(44.,54.,abs(w.x-440.)))*(1.-smoothstep(3.,10.,abs(edge+2.)));
      fog+=stepSize*.65*surge*(1.-smoothstep(roll,roll+3.,w.y-snowBed));
    }
  }
  vec3 light=mix(vec3(.83,.89,.95),vec3(.59,.68,.77),storm)+climateMix.z;
  return mix(scene,light,1.-exp(-fog));
}
vec3 blowingSand(vec3 pos,vec3 scene){
  float depth=min(length(pos),134.);
  vec3 ray=mat3(lensToWorld)*normalize(pos);
  vec3 eye=lensToWorld[3].xyz;
  float storm=climateMix.z;
  float sun=climateMix.x;
  float night=climateMix.y;
  float ds=depth/14.;
  float j=jitter(gl_FragCoord.xy);
  float plume=0.;
  for(int k=0;k<14;k++){
    float d=ds*(float(k)+j);
    vec3 q=ray*d;
    vec2 p=eye.xz+q.xz+vec2(-clock*6.5,clock*1.36);
    float curl=sin(p.x*.31+sin(p.y*.24)+q.y*.85)+.48*cos(p.y*.53+p.x*.09+q.y*.33);
    float strand=smoothstep(.08,1.43,curl)*exp(-abs(q.y+1.2)*.67);
    plume+=ds*((.002+storm*.07)*strand+storm*storm*.010*(1.+.36*curl));
  }
  vec3 dust=mix(vec3(.86,.65,.42),vec3(.44,.35,.29),night);
  return mix(scene,dust,1.-exp(-plume));
}

uniform sampler2D sunDepth;
uniform mat4 sunUV;
// Ray march through the directional shadow map. Sampling terminates on the
// nearest surface, so roofs, luggage and passengers interrupt the light.
vec3 terminalLight(vec3 viewPos,vec3 scene){
  float d=min(48.,length(viewPos));
  vec3 ray=mat3(lensToWorld)*normalize(viewPos);
  float stepSize=d/24.;
  vec3 delta=(sunUV*vec4(ray*stepSize,0.)).xyz;
  vec3 sampleUV=(sunUV*lensToWorld[3]).xyz+jitter(gl_FragCoord.xy)*delta;
  float lit=0.;
  for(int k=0;k<24;k++){
    vec4 packedSun=texture2D(sunDepth,sampleUV.xy);
    float blocker=dot(packedSun,vec4(.99609375,.00389099,.000015199,.0000000596));
    lit+=step(sampleUV.z-.00013,blocker);
    sampleUV+=delta;
  }
  float facing=max(0.,dot(ray,normalize(vec3(58.,34.,-120.))));
  float fill=stepSize*lit*(.0017+.0053*pow(facing,5.));
  return scene*exp(-d*.0016)+vec3(1.,.779,.519)*(1.-exp(-fill));
}
// Integrate damp air and the local insect lights along the same ray. The permanent
// star drops behind the forest floor on descent, leaving the light caves below.
vec3 groveLight(vec3 viewPos,vec3 color){
  vec3 eye=lensToWorld[3].xyz;
  vec3 ray=mat3(lensToWorld)*normalize(viewPos);
  float ds=min(54.,length(viewPos))/36.;
  float jittered=jitter(gl_FragCoord.xy);
  float daylight=smoothstep(-37.,23.,eye.y);
  float scatter=.005+.018*pow(max(0.,dot(ray,normalize(vec3(.731,.57,-.682)))),6.);
  vec3 glow=vec3(0.);
  float along=0.,trans=1.;
  for(int i=0;i<36;i++){
    vec3 p=eye+ray*(float(i)+jittered)*ds;
    vec2 uv=(p.xz+.34*p.y+vec2(.11,-.174)*clock)*.024;
    float cloud=textureLod(hazeNoise,uv,3.).g;
    float density=.29+.71*smoothstep(.28,.79,cloud);
    float lightBank=1.-smoothstep(-1.2,.8,p.y-eye.y);
    float a=1.-exp(-ds*density*(.009+.029*lightBank));
    vec3 light=mix(vec3(.081,.138,.158),vec3(.31,.43,.44),daylight);
    for(int k=0;k<5;k++){
      vec3 delta=hazeLights[k].xyz-p;
      float r2=dot(delta,delta);
      light+=hazeTints[k]*hazeLights[k].w*max(0.,2.25/(.78+r2)-.025);
    }
    vec3 tc=(sunUV*vec4(p,1.)).xyz;
    float blocker=dot(texture2D(sunDepth,tc.xy),vec4(.99609375,.00389099,.000015199,.0000000596));
    along+=trans*step(tc.z-.00018,blocker)*ds*density;
    glow+=a*light*trans;
    trans*=1.-a;
  }
  vec3 base=color*trans+glow;
  return base+(1.-min(base,vec3(1.)))*vec3(1.,.816,.53)*daylight*(1.-exp(-along*scatter));
}
vec3 reconstruct(vec2 coord){
  float z=texture2D(zBuffer,coord).x;
  float distance=clipNear*clipFar/(clipFar-z*(clipFar-clipNear));
  return vec3((coord-.5)*frustum,-1.)*distance;
}
// 深度缓冲中追踪墙裙、金属和瓷砖的反射。到画面边缘、遮挡突变或没有命中时退回原材质。
vec3 glossyHit(vec3 p,vec3 n,vec3 scene,float mask){
  if(mask<.035||-p.z<.41||-p.z>18.)return scene;
  vec3 v=normalize(p);
  if(dot(v,n)>-.03)return scene;
  vec3 ray=reflect(v,n);
  vec3 start=p+n*(.021+.0016*abs(p.z));
  float previous=.025;
  for(int k=0;k<32;k++){
    float t=.067+float(k)*(.079+.0087*float(k));
    vec3 q=start+ray*t;
    if(q.z>-.18)break;
    vec2 st=.5+q.xy/(-q.z*frustum);
    vec2 edge=min(st,1.-st);
    if(min(edge.x,edge.y)<.001)break;
    float depth=reconstruct(st).z;
    if(depth>q.z){
      float lo=previous, hi=t;
      for(int b=0;b<4;b++){
        float middle=(lo+hi)*.5;
        vec3 m=start+ray*middle;
        st=.5+m.xy/(-m.z*frustum);
        float gap=reconstruct(st).z-m.z;
        if(gap>0.)hi=middle;
        else lo=middle;
      }
      vec3 hit=start+ray*hi;
      st=.5+hit.xy/(-hit.z*frustum);
      float error=abs(reconstruct(st).z-hit.z);
      float confidence=(1.-smoothstep(.037,.131,error))*smoothstep(.0,.116,min(edge.x,edge.y));
      confidence*=smoothstep(.22,.65,-hit.z)*smoothstep(.05,.24,hi)*(1.-smoothstep(5.4,10.,hi));
      float fresnel=.126+.693*pow(1.-clamp(dot(-v,n),0.,1.),3.);
      vec2 a=pixel*(1.5+hi*(1.-mask)*2.2),b=vec2(-a.x,a.y);
      vec3 reflected=.32*texture2D(frame,st).rgb+.17*(texture2D(frame,st+a).rgb+
          texture2D(frame,st-a).rgb+texture2D(frame,st+b).rgb+texture2D(frame,st-b).rgb);
      return mix(scene,reflected,confidence*fresnel*mask);
    }
    previous=t;
  }
  return scene;
}
vec3 contact(vec2 uv,vec3 scene){
  // Lens warp lives between pixel centers. Snap to a texel before estimating the normal,
  // otherwise the radial distortion creates moving interference rings on flat surfaces.
  vec2 base=(floor(uv/pixel)+.5)*pixel;
  vec3 p=reconstruct(base);
  vec3 u0=p-reconstruct(base-vec2(pixel.x,0.)),u1=reconstruct(base+vec2(pixel.x,0.))-p;
  vec3 v0=p-reconstruct(base-vec2(0.,pixel.y)),v1=reconstruct(base+vec2(0.,pixel.y))-p;
  vec3 n=normalize(cross(abs(u0.z)<abs(u1.z)?u0:u1,abs(v0.z)<abs(v1.z)?v0:v1));
  float radius=clamp(-p.z*.073,.16,.68);
  float wide=taps>24?min(1.85,radius*3.6):radius;
  vec2 stepSize=radius/(-p.z*frustum);
  float phi=jitter(floor(gl_FragCoord.xy))*.71;
  vec2 turn=vec2(cos(phi),sin(phi));
  float shadow=0.;
  vec3 reflected=vec3(0.);
  if(taps>24)scene=glossyHit(p,n,scene,1.-texture2D(frame,base).a);
  for(int i=0;i<36;i++){
    if(i>=taps)break;
    float scale=(float(i)+.67)/float(taps);
    // Interleave a second, wider sample spiral for soft grounding at wall
    // junctions. Keep the fine spiral dense near feet and small props.
    bool outer=taps>24 && i%3==2;
    float reach=outer?wide:radius;
    vec2 pos=base+turn*stepSize*scale*scale*(reach/radius);
    vec3 delta=reconstruct((floor(clamp(pos,.001,.999)/pixel)+.5)*pixel)-p;
    float dist=length(delta);
    float projection=max(0.,dot(n,delta)/(dist+.001)-.18)*smoothstep(.002,.013,dist);
    vec2 edge=min(pos,1.-pos);
    float weight=projection*(1.-smoothstep(reach*.1,reach,dist))*smoothstep(.0,.025,min(edge.x,edge.y));
    shadow+=weight;
    if(taps>24&&weight>.005){
      vec3 sampleColor=texture2D(frame,pos).rgb;
      // Reduce colour leaks at silhouettes and on the far side of thin walls.
      vec3 source=reconstruct(pos);
      vec3 du=reconstruct(pos+vec2(pixel.x,0.))-source;
      vec3 dv=reconstruct(pos+vec2(0.,pixel.y))-source;
      vec3 front=cross(du,dv);
      float facing=clamp(-dot(front,delta)/max(1.e-9,length(front)*dist),.0,1.);
      reflected+=sampleColor*sampleColor*weight*facing;
    }
    turn=mat2(-.73737,.67549,-.67549,-.73737)*turn;
  }
  float fade=1.-smoothstep(8.,22.,-p.z);
  float occ=min(taps>24?.69:.53,shadow*((taps>24?3.38:1.97)/float(taps)))*fade;
  return scene*(1.-occ*(lobby?.68:.84))+scene*reflected*(fade*1.64/float(taps));
}
void main(){
  vec2 v=(st-.5)*2.;
  float r=dot(v,v);
  float tick=floor(clock*25.);
  float scan=floor(st.y*484.);
  float rowNoise=jitter(vec2(scan,tick));
  float weave=(rowNoise-.5)*.00016+.000075*sin(52.*st.y+clock*13.);
  // 磁头切换扫过画面下沿，平常只保留很小的通道误差。
  float tear=smoothstep(.969,.999,1.-st.y)*(.25+.75*panic);
  vec2 uv=.5+(st-.5)*(1.-tape*.039*(1.6-r*.76));
  if(sandAir&&climateMix.x>.01){
    vec3 ray=reconstruct(uv);
    float shimmer=smoothstep(48.,167.,length(ray))*(1.-smoothstep(.09,.28,abs((mat3(lensToWorld)*normalize(ray)).y)));
    float ripple=sin(uv.y*396.+clock*5.7+2.2*sin(uv.x*46.-clock*1.9));
    uv.y+=pixel.y*.76*shimmer*ripple*climateMix.x*(1.-climateMix.z);
  }
  uv.x+=tape*(weave+.0024*tear*rowNoise)+roll*(st.y-.5);
  vec3 value=texture2D(frame,uv).rgb;
  float noise=jitter(gl_FragCoord.xy+tick*vec2(5.13,13.28))-.5;
  float clump=jitter(floor(gl_FragCoord.xy*.53)+tick*.71)-.5;
  float dye=jitter(vec2(floor(gl_FragCoord.x/4.),floor(st.y*240.))+tick)-.5;
  noise*=lobby?.24:.39;clump*=.34;dye*=.29;rowNoise=.5+(rowNoise-.5)*.39;
  // 只有闪光和扑脸这类能显示正常画面的帧才需要做常规成像。
  if(blackout<.5 || reveal>0.){
  vec2 ca=(pixel*v*(.49*r+.14)+pixel*vec2(.47,0.))*tape;
  vec3 a=texture2D(frame,uv+ca).rgb,b=texture2D(frame,uv-ca).rgb;
  value.r=mix(value.r,a.r,.62);
  value.b=mix(value.b,b.b,.74);
  vec2 shift=pixel*vec2(1.54,0.);
  vec3 skew=texture2D(frame,uv-shift).rgb*.61+texture2D(frame,uv+shift).rgb*.39;
  vec3 blend=mix(value,skew,.38);
  float loma=dot(value,vec3(.299,.587,.114));
  float lumb=dot(blend,vec3(.299,.587,.114));
  value=mix(value,blend+(loma-lumb)*.8,tape);
  if(dot(smear,smear)>.0000004){
    vec3 trail=texture2D(frame,uv-smear*.4).rgb*.32+texture2D(frame,uv-smear*.85).rgb*.28+
      texture2D(frame,uv-smear*1.31).rgb*.21+texture2D(frame,uv-smear*1.67).rgb*.19;
    value=mix(value,trail,lobby?.21:.25);
  }
  if(tape>.5 && blackout<.5){
    vec3 m=texture2D(metered,vec2(.5)).rgb;
    float d=1./max(.6,-reconstruct(uv).z);
    float blur=min(1.35,max(0.,abs(m.g*1.5-d)-.23)*1.31);
    if(blur>.29){
      vec2 dx=pixel*blur,dy=vec2(dx.x,-dx.y);
      vec3 ring=texture2D(frame,uv+dx).rgb+texture2D(frame,uv-dx).rgb+
                texture2D(frame,uv+dy).rgb+texture2D(frame,uv-dy).rgb;
      value=mix(value,ring*.25,.37*smoothstep(.29,1.5,blur));
    }
    float gain=clamp((lobby?.46:.445)-m.r,-.23,.21)*(lobby?.38:.45);
    value*=1.+gain*(1.-value)+vec3(-.155,.008,.178)*(m.b-.5)*(lobby?.28:.39);
  }
  if(taps>12){
    // 轻微反锐化补偿镜头滤波，限制轮廓两侧的亮边。
    vec2 hor=vec2(pixel.x*1.35,0.),ver=vec2(0.,pixel.y*1.35);
    vec3 soft=.25*(texture2D(frame,uv-hor).rgb+texture2D(frame,uv+hor).rgb+
                    texture2D(frame,uv-ver).rgb+texture2D(frame,uv+ver).rgb);
    vec3 detail=texture2D(frame,uv).rgb-soft;
    value+=clamp(detail,-.084,.084)*(lobby?.17:.21);
  }
  value=contact(uv,value);
  if(garden)value=groveLight(reconstruct(uv),value);
  else if(cave)value=caveMist(reconstruct(uv),value);
  else if(ocean==1)value=underwater(reconstruct(uv),value);
  else if(ocean==2)value=ceilingMist(reconstruct(uv),value);
  else if(lighthouse.w>0.)value=saltMist(reconstruct(uv),value);
  else if(alpine)value=spindrift(reconstruct(uv),value);
  else if(sandAir)value=blowingSand(reconstruct(uv),value);
  else if(sunlitDust)value=terminalLight(reconstruct(uv),value);
  else if(meadow)value=lowBank(reconstruct(uv),value);
  if(valley)value=marchFog(reconstruct(uv),value);
  if(stairwell)value=wellMist(reconstruct(uv),value);
  vec3 halo=texture2D(bloom,uv).rgb*.14;
  vec2 dir=vec2(1.,0.);
  for(int i=0;i<12;i++){
    float dist=3.5+float(i)*2.45;
    halo+=texture2D(bloom,uv+dir*pixel*dist).rgb*.072;
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  value+=stock.z*halo*(lobby?vec3(.135)*(1.-value):(.158+.033*tape)*(1.-value));
  // 高光在感光面溢出，沿读出方向拖色。低亮度区域保留原来的黑位。
  if(tape>.5 && !lobby){
    vec3 bleed=texture2D(bloom,uv-vec2(pixel.x*16.,0.)).rgb*.62+
               texture2D(bloom,uv-vec2(pixel.x*43.,pixel.y*1.4)).rgb*.38;
    vec3 ghost=texture2D(bloom,.5-(uv-.5)*.76).rgb;
    value+=bleed*vec3(.045,.027,.016)*(1.-value)+ghost*vec3(.013,.031,.025)*r;
    value+=halo*vec3(.05,.026,.01)*smoothstep(.14,.42,halo.r);
  }
  float lum=dot(value,vec3(.29,.56,.15));
  float dark=1.-smoothstep(.06,.53,lum);
  vec3 shoulder=vec3(.018,.022,.023)*dark;
  vec3 colorCast=mix(vec3(.978,1.01,.958),vec3(1.018,1.012,.965),smoothstep(.08,.81,lum));
  if(lobby){
    // 解析式暖色曲线。暗部保留黄灰反光，灯罩高光靠近乳白。
    value=mix(value,vec3(lum),.095);
    vec3 paper=mix(vec3(1.,.973,.865),vec3(1.,.996,.956),smoothstep(.16,.95,lum));
    value=mix(value,value*paper+vec3(.022,.018,.009)*dark,.66);
  }else{
  value=mix(value,vec3(lum),.08+.08*tape);
  value=(value-.4)*1.037+.386;
  value=mix(value,value*colorCast+shoulder,.73+.27*tape);
  }
  // 以连续曲线压住中间调，避开单纯减曝光导致的死黑。
  vec3 film=clamp(value,0.,1.);
  value=mix(film,film*film*(3.-2.*film),lobby?.17:.29);
  value+=vec3(.012,.015,.019)*(1.-smoothstep(.02,.27,lum));
  float edgeStress=tape*pressure*smoothstep(.22,1.54,r);
  if(edgeStress>.001){
    vec2 offset=v*pixel*(2.+3.*pressure);
    vec3 drag=(texture2D(frame,uv-offset).rgb+texture2D(frame,uv+offset).rgb)*.5;
    value=mix(value,drag,.27*edgeStress);
  }
  value=(value-.34)*stock.x+.34+stock.y*(1.-smoothstep(.0,.34,value));
  value*=1.-stock.w*(lobby?.055:.073+.026*tape)*r-.093*smoothstep(.6,2.,r)-.235*edgeStress;
  value+=emulsion*(noise*(.011+tape*(.017+dark*.036))+tape*clump*.022);
  value+=tape*vec3(dye,-dye*.4,dye*.87)*(.009+.024*dark);
  value+=tape*((rowNoise-.5)*.012+tear*clump*.096);
  value*=1.-tape*(lobby?.006:.009)*mod(scan,2.);
  value+=vec3(.008,.011,.008);
  }
  if(blackout>.5) {
    // 感光元件读不到可见光。手持机以声脉冲还原近处表面，远端永远是全黑。
    vec3 q=reconstruct(uv);
    float range=length(q);
    vec3 n=normalize(cross(dFdx(q),dFdy(q)));
    float grazing=1.-abs(dot(n,normalize(q)));
    vec2 offsets=pixel*1.35;
    float change=max(abs(q.z-reconstruct(uv+vec2(offsets.x,0.)).z),
                     abs(q.z-reconstruct(uv-vec2(0.,offsets.y)).z));
    float border=smoothstep(.007,.047,change/max(.5,range));
    float fade=1.-smoothstep(2.8,11.6,range);
    float sweep=fract((clock-range*.081)/2.83);
    float light=.59+.41*exp(-sweep*4.9);
    float printTone=dot(texture2D(frame,uv).rgb,vec3(.27,.61,.12));
    float fleck=.88+.24*jitter(floor(uv/pixel*.67)+floor(tick*.29));
    float ribbon=.072*exp(-sweep*26.);
    float echo=(.131+.108*grazing+.303*border+.196*printTone+ribbon)*light;
    // 远处只保留回波中的轮廓，不把材质和机关一起照出来。
    float fringe=abs(q.z-reconstruct(uv-vec2(pixel.x*3.3,0.)).z);
    float ridge=smoothstep(.018,.093,fringe/max(.6,range));
    echo+=ridge*.145*light;
    float detail=(1.-smoothstep(1.87,4.85,range))*mix(.631,1.235,focus);
    float sensed=echo*fleck*fade+printTone*detail;
    vec3 pitch=vec3(.791,.938,.877)*sensed*sonar;
    if(echoGhost>.0 && sonar>.5){
      float phase=fract((clock-range*.097)/2.83+.41);
      pitch+=echoGhost*fade*exp(-phase*18.)*vec3(.049,.123,.156)*(.62+border);
    }
    pitch*=1.-.183*r;
    pitch+=vec3(.022,.028,.021)+(.017+.037*tape)*noise+.025*clump*tape;
    value=mix(pitch,value,reveal);
  }
  value*=1.-rewind*.045*rowNoise;
  if(seam>.001){
    value=mix(value,vec3(noise+.3),seam*(.10+.09*step(.87,rowNoise)));
  }
  if(strain>.001){
    float pressure=smoothstep(.04,1.47,r)*strain;
    value=mix(value,vec3(dot(value,vec3(.21,.67,.12)))*vec3(.44,.23,.14),pressure);
  }
  gl_FragColor=vec4(value,1.);
}
`
function quad(fragmentShader, uniforms) {
  const scene = new T.Scene()
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false }),
  )
  mesh.frustumCulled = false
  scene.add(mesh)
  return scene
}
export class Optics {
  constructor() {
    this.target = new T.WebGLRenderTarget(2, 2, { depthTexture: new T.DepthTexture(2, 2, T.UnsignedIntType) })
    this.reduced = new T.WebGLRenderTarget(2, 2, { depthBuffer: false })
    this.history = [0, 1].map(
      () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type: T.UnsignedByteType }),
    )
    this.blockDepth = new T.ShaderMaterial({
      vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
      colorWrite: false,
      depthWrite: true,
    })
    const u = (this.u = {
      valley: { value: false },
      meadow: { value: false },
      cave: { value: false },
      garden: { value: false },
      ocean: { value: 0 },
      lighthouse: { value: new T.Vector4(0,0,0,0) },
      sunlitDust: { value: false },
      alpine: { value: false },
      snowFront: { value: -1 },
      snowBed: { value: 0 },
      sandAir: { value: false },
      climateMix: { value: new T.Vector3() },
      sunDepth: { value: null },
      sunUV: { value: new T.Matrix4() },
      puppetSky: { value: -1 },
      stairwell: { value: false },
      seaWindow: { value: new T.Vector3() },
      lensToWorld: { value: new T.Matrix4() },
      hazeLights: { value: Array.from({ length: 5 }, () => new T.Vector4()) },
      hazeTints: { value: Array.from({ length: 5 }, () => new T.Color()) },
      hazeNoise: { value: null },
      hazeMap: { value: null },
      townSize: { value: new T.Vector2() },
      frame: { value: this.target.texture },
      zBuffer: { value: this.target.depthTexture },
      metered: { value: this.history[0].texture },
      elapsed: { value: 0 },
      bloom: { value: this.reduced.texture },
      pixel: { value: new T.Vector2() },
      frustum: { value: new T.Vector2() },
      clipNear: { value: 0 },
      clipFar: { value: 0 },
      clock: { value: 0 },
      lobby: { value: false },
      taps: { value: 12 },
      echoGhost: { value: 0 },
      blackout: { value: 0 },
      sonar: { value: 0 },
      reveal: { value: 0 },
      focus: { value: 0 },
      strain: { value: 0 },
      seam: { value: 0 },
      rewind: { value: 0 },
      tape: { value: 1 },
      stock: { value: new T.Vector4(1, 0, 1, 1) },
      emulsion: { value: 1 },
      panic: { value: 0 },
      pressure: { value: 0 },
      roll: { value: 0 },
      smear: { value: new T.Vector2() },
    })
    this.meter = quad(meterPass, u)
    this.lights = quad(brightPass, { frame: u.frame, pixel: u.pixel, lobby: u.lobby })
    this.composite = quad(fragmentShader, u)
    this.size = new T.Vector2()
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  }
  render(renderer, scene, cam, quality, t, opt = {}, motion = {}) {
    if (!scene.userData.valley && quality < 0.8 && !motion.dark && !motion.seam && !motion.intensity) {
      renderer.render(scene, cam)
      return
    }
    const { x: w, y: h } = renderer.getDrawingBufferSize(this.size)
    this.target.setSize(w, h)
    const divider = quality > 1 ? 3 : 5
    this.reduced.setSize(Math.ceil(w / divider), Math.ceil(h / divider))
    const u = this.u,
      hy = 2 * Math.tan((cam.fov * Math.PI) / 360)
    u.pixel.value.set(1 / w, 1 / h)
    u.frustum.value.set(hy * cam.aspect, hy)
    u.clipNear.value = cam.near
    u.clipFar.value = cam.far
    u.valley.value = !!scene.userData.valley
    u.meadow.value = !!scene.userData.meadow
    u.puppetSky.value = scene.userData.puppetSky?.value ?? -1
    u.stairwell.value = !!scene.userData.stairwell
    u.clock.value = t
    u.lobby.value = !!scene.userData.lobby
    u.echoGhost.value = motion.echo || 0
    u.blackout.value = +!!motion.dark
    const stock = scene.userData.stock
    if (stock) {
      u.stock.value.fromArray(stock, 2)
      u.emulsion.value = stock[6]
    }
    u.sonar.value = +!!motion.sonar
    u.focus.value = +!!opt.focus
    u.strain.value = motion.intensity || 0
    u.reveal.value = motion.reveal || 0
    u.seam.value = motion.seam || 0
    u.rewind.value = opt.recording === false ? 0 : motion.rewind || 0
    u.tape.value = opt.recording === false ? 0 : 1
    u.pressure.value = motion.pressure || 0
    u.panic.value = opt.flicker ? motion.panic || 0 : 0
    u.smear.value.set(motion.dx || 0, motion.dy || 0)
    u.roll.value = motion.roll || 0
    u.taps.value = quality >= 1.5 ? 36 : quality > 1 ? 24 : quality === 1 ? 12 : 7
    renderer.setRenderTarget(this.target)
    if (scene.userData.occlusion) {
      // 实墙和凸出的木质护墙板先只写一次深度，跳过它们后面的法线、湿度和阴影采样。
      const background = scene.background,
        layers = cam.layers.mask,
        auto = renderer.autoClear
      cam.layers.set(4)
      scene.overrideMaterial = this.blockDepth
      renderer.render(scene, cam)
      scene.overrideMaterial = null
      cam.layers.mask = layers
      scene.background = null
      renderer.autoClear = false
      renderer.render(scene, cam)
      renderer.autoClear = auto
      scene.background = background
    } else renderer.render(scene, cam)
    const sun = scene.userData.terminalSun
    u.sunlitDust.value = !!sun?.map
    u.sunDepth.value = sun?.map?.texture ?? null
    if (sun) u.sunUV.value.copy(sun.matrix)
    u.sandAir.value = !!scene.userData.desertAir
    if (u.sandAir.value) u.climateMix.value.copy(scene.userData.desertAir.value)
    u.alpine.value = !!scene.userData.alpine
    if (u.alpine.value) {
      u.climateMix.value.copy(scene.userData.alpine.value)
      u.snowFront.value = scene.userData.snowFront
      u.snowBed.value = scene.userData.snowBed
    }
    if (scene.userData.lighthouse) u.lighthouse.value.copy(scene.userData.lighthouse)
    else u.lighthouse.value.w = 0
    u.ocean.value = scene.userData.ocean || 0
    u.cave.value = !!scene.userData.karst
    u.garden.value = !!scene.userData.garden
    if (u.cave.value || u.ocean.value || u.lighthouse.value.w || u.sunlitDust.value || u.alpine.value || u.sandAir.value || u.meadow.value || u.valley.value || u.stairwell.value) u.lensToWorld.value.copy(cam.matrixWorld)
    if (u.tape.value && !motion.dark) {
      const dt = t - this.lastMeter
      u.elapsed.value = dt >= 0 && dt < 0.5 && opt.flicker !== false ? dt : 8
      this.lastMeter = t
      const [previous, next] = this.history
      u.metered.value = previous.texture
      renderer.setRenderTarget(next)
      renderer.render(this.meter, this.camera)
      u.metered.value = next.texture
      this.history.reverse()
    }
    renderer.setRenderTarget(this.reduced)
    renderer.render(this.lights, this.camera)
    renderer.setRenderTarget(null)
    renderer.render(this.composite, this.camera)
  }
  // World 被下一关接替时，释放不再复用的后处理几何体和程序。
  dispose() {
    for (const pass of [this.meter, this.lights, this.composite]) {
      const mesh = pass.children[0]
      mesh.material.dispose()
      mesh.geometry.dispose()
    }
    this.blockDepth.dispose()
  }
  reset() {
    this.target.dispose()
    this.reduced.dispose()
    this.history.forEach((rt) => rt.dispose())
    this.lastMeter = undefined
  }
}
// 静态着色器和相机合成使用同一显示色域。Three 内建材质在离屏绘制时也作一次线性转 sRGB。
export function matchOutput(root) {
  root.traverse((node) => {
    const mat = node.material
    if (
      node.isMesh &&
      mat &&
      !mat.transparent &&
      node.userData.surface !== 1 &&
      node.userData.surface !== 2 &&
      node.userData.surface !== 4
    )
      node.layers.enable(2)
    if (!mat || mat.isShaderMaterial || mat.userData.encoded) return
    mat.userData.encoded = true
    mat.onBeforeCompile = (program) => {
      program.fragmentShader = program.fragmentShader.replace(
        '#include <colorspace_fragment>',
        // Alpha in the opaque camera pass is the inverse screen reflection
        // mask. Custom wet surfaces can still override it in fog_fragment.
        `gl_FragColor = sRGBTransferOETF(gl_FragColor);
#if defined(STANDARD) && defined(OPAQUE) && !defined(USE_TRANSMISSION)
        float daCameraPolish=1.-smoothstep(.135,.57,roughnessFactor);
        // The reflected and submerged camera passes store optical depth.
        #ifdef DA_ROOM
        if(waterPass==0)
        #endif
        gl_FragColor.a=1.-daCameraPolish*mix(.39,.88,metalnessFactor);
#endif
`,
      )
    }
  })
}
