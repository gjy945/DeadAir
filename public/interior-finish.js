// 建筑材质使用单独的纹理采样，保留曝光、手电、遮挡和雾的公共渲染路径。
// 与设备材质互斥的 oxideArm 槽用来放底纸或旧绒面，避免占用第 17 个纹理单元。
export const interiorFinish = `
  vec3 tu=abs(n.x)>.5?vec3(0.,0.,-n.x):vec3(abs(n.z)>.5?n.z:1.,0.,0.);
  vec3 tv=cross(n,tu);
  vec2 plane=vec2(dot(tu,pos),dot(tv,pos));
  bool ceiling=kind==2, fabric=kind==1;
  float width=ceiling?3.9:fabric?(level==0?1.70:1.98):(level==0?.99:1.38);
  vec2 sheet=plane/width;
  float ridge=0.;
  if(ceiling){
    // 一张原图六块板，板宽与 1.30m × .65m 的灯框对齐。
    sheet.y+=.5/6.;
  }else if(!fabric){
    float uneven=texture2D(oxideTex,plane*vec2(.38,.132)).r-.43;
    sheet.x+=uneven*.005+.0014*sin(plane.y*4.21+plane.x);
    float strip=fract(sheet.x*2.+.25);
    ridge=(1.-smoothstep(.0008,.006+fwidth(sheet.x),min(strip,1.-strip)))*(1.-smoothstep(3.,11.,d));
    sheet.y+=.003*hash(vec2(floor(sheet.x*2.+.25),floor(dot(norm,pos))));
  }
  vec2 dx=dFdx(sheet),dy=dFdy(sheet);
  // 位移以实物毫米计。用显式梯度稳定斜视和接缝两侧的 mip，反光沿法线改变。
  float view=max(.19,dot(-ray,n));
  if(d<6.8 && ultra>.5){
    float depth=(ceiling?.015:fabric?.008:.0024)*(1.-smoothstep(2.4,6.8,d));
    vec2 travel=depth*vec2(dot(ray,tu),dot(ray,tv))/(view*width);
    float count=cinema>.5?18.:10.;
    vec2 stride=travel/count;
    sheet-=travel*(fabric?.49:ceiling?.43:.77);
    float prev=1.;
    for(int j=0;j<=18;j++){
      float err=1.-textureGrad(heightTex,sheet,dx,dy).r-float(j)/count;
      if(err<=0. || float(j)>=count){
        sheet-=stride*clamp(-err/max(.00001,prev-err),0.,1.);
        break;
      }
      prev=err;
      sheet+=stride;
    }
  }
  if(!(level==7 && !fabric && pos.y<.91))
    reliefVis=scanLight(sheet,dx,dy,tu,tv,n,(ceiling?.015:fabric?.008:.0024)/width,d);
  vec3 surface=textureGrad(colorTex,sheet,dx,dy).rgb;
  vec2 normalXY=textureGrad(normTex,sheet,dx,dy).rg*2.-1.;
  float response=textureGrad(armTex,sheet,dx,dy).g;
  float height=textureGrad(heightTex,sheet,dx,dy).r;
  vec2 weather=texture2D(oxideTex,plane*vec2(.151,.102)+.731).rg;
  if(ceiling){
    vec2 cell=sheet*6.;
    vec2 edge=abs(fract(cell+.5)-.5)*.65;
    float gap=min(edge.x,edge.y);
    float aa=max(.0001,.64*fwidth(gap));
    float tee=1.-smoothstep(.009-aa,.01+aa,gap);
    float contactEdge=(1.-smoothstep(.01-aa,.023+aa,gap))*(1.-tee);
    float panel=hash(floor(cell));
    float pores=clamp((height-.58)*.96,-.54,.24);
    float runoff=texture2D(oxideTex,plane*.347+weather*.18).r;
    float tide=smoothstep(.577,.741,.61*weather.r+.54*runoff+.089*panel);
    float rim=4.*tide*(1.-tide);
    if(cinema>.5){
      // Water wicks in from the edges of individual acoustic tiles.
      float wick=(1.-smoothstep(.001,.115,gap))*(.55+.45*runoff);
      float ring=smoothstep(.45,.78,weather.r+wick*.245)*(.3+.7*panel);
      albedo*=1.-vec3(.17,.26,.34)*ring;
      albedo*=1.-.19*wick*(1.-tee);
    }
    albedo*=(surface.r/.958)*(1.+pores+.135*(panel-.5));
    albedo*=1.-vec3(.15,.24,.32)*(tide+.45*rim);
    albedo=mix(albedo,base*vec3(.79,.768,.702),tee);
    contact*=1.-.46*contactEdge;
    rough=mix(clamp(.15+.92*response,.52,.97),.39,tee);
    gloss=.057+.18*tee;
    n=normalize(n+.65*(normalXY.x*tu+normalXY.y*tv));
  }else if(fabric){
    float wool=dot(surface,vec3(.3,.59,.11));
    float strand=clamp(wool/mean,.54,1.49);
    float walk=texture2D(oxideTex,plane*vec2(.43,.098)).g;
    float damp=texture2D(oxideTex,plane*.238-.743).r;
    float dark=smoothstep(.481,.783,damp*.78+weather.g*.44+.31*walk);
    float compression=texture2D(oxideTex,plane*vec2(.183,.047)).r;
    float nap=dot(ray.xz,normalize(vec2(.4*walk-.2,1.)));
    albedo*=clamp(1.+1.28*(strand-1.)+.48*(height-.514),.52,1.43);
    if(level==0){
      vec3 soil=texture2D(oxideArm,plane*.842+weather*.033).rgb;
      albedo*=clamp(.86+.72*soil.g,.76,1.19);
      albedo*=1.-vec3(.185,.222,.246)*dark;
      if(cinema>.5){
        // Overlap a second carpet swatch at a different scale and angle to
        // break the regular repeat, preserving the short pile at close range.
        vec2 worn=mat2(.8,.6,-.6,.8)*plane/4.81;
        vec3 swatch=texture2D(oxideArm,worn+.067*weather).rgb;
        float traffic=smoothstep(.34,.68,.57*compression+.6*damp+.22*swatch.g);
        albedo*=clamp(.82+.86*swatch.g,.66,1.25)*mix(1.03,.82,traffic);
        normalXY*=1.19-.48*traffic;
      }
    }
    float band=abs(fract(plane.x/3.66+.0009*weather.r)-.5);
    float join=1.-smoothstep(.00036,.0014+fwidth(band),band);
    albedo*=1.+.135*(walk-.43)+.135*(compression-.41)*nap-.17*join;
    rough=clamp(.33+.73*response-.109*dark,.62,.975);
    gloss=.035+.089*dark;
    n=normalize(n+.73*(normalXY.x*tu+normalXY.y*tv));
    contact*=clamp(.85+.29*height,.71,1.);
  }else{
    // 两种压花纸来自独立的原始花版。剥落、露底和受潮的分布不随花版重复。
    float pulp=texture2D(oxideArm,plane/2.83+weather*.029).g;
    float bleed=texture2D(oxideTex,plane*vec2(.65,.092)).g;
    float age=clamp(.54*weather.r+.72*bleed+.43*(.55-pulp),0.,1.);
    float fade=smoothstep(.41,.79,age);
    float ink=level==0?clamp((surface.r-.43)*1.01,-.4,.49):clamp((surface.g-.92)*3.5,-.41,.27);
    float pressure=hash(vec2(floor(sheet.x*2.+.25),floor(dot(norm,pos))));
    albedo*=1.+ink*(.52-.29*fade)+.056*(pressure-.5)+.62*(pulp-.46);
    float stain=(1.-smoothstep(.1,.48+.86*age,pos.y))*(.17+.17*fade);
    albedo*=1.-vec3(.65,.82,1.)*(stain+.13*fade);
    albedo*=1.-.19*ridge;
    rough=clamp(.746+.136*fade-.61*response-.088*ink,.43,.94);
    gloss=.082+.23*response;
    n=normalize(n+(normalXY.x*tu+normalXY.y*tv)*(1.18-.44*fade)+tu*ridge*.24);
    if(level==7 && pos.y<.91){
      vec3 wood=texture2D(oxideArm,vec2(plane.x*.69,plane.y*.34)).rgb;
      albedo=vec3(.37,.216,.134)*(.59+wood*1.38);
      rough=.329;
      n=normalize(norm);
    }
  }
`
