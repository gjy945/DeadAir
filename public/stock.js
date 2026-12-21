// 3 是通用设备和漆面，4、5 仍为发光和池砖。其余批次复用建筑的三张材质槽。
// 纹理绑定由批次决定，同一分块内几百张档案纸也只增加一次绘制。
export const substrates = [
  'wood_table_001',
  'denim_fabric_05',
  'leather_white',
  'brown_leather',
  'Plastic018B',
  'Metal032',
]
export const stockIndex = new Map([
  ['timber', 6],
  ['weave', 7],
  ['card', 8],
  ['hide', 9],
  ['bakelite', 10],
  ['machined', 11],
])
export const finishPart =
  (fn, name) =>
  (x, y, z, w, h, d, c, ry = 0, rz = 0, rx = 0) =>
    fn(x, y, z, w, h, d, c, ry, rz, rx, name)

// 用实际米制面宽、面高恢复边缘到像素的距离。导数来自世界坐标，转过方向的抽屉也能正确反光。
export const millwork = `
if(kind==3 && vUv.y<1.5){
  vec3 N=normalize(norm);
  vec3 an=abs(N);
  vec2 local=an.y>.63?pos.xz:an.x>an.z?pos.zy:pos.xy;
  vec2 p=damage.xy;
  vec2 span=damage.zw;
  bool panel=span.x>0.;
  vec2 metres=panel?p:local;
  vec2 delta=span-abs(p);
  float edge=panel?min(delta.x,delta.y):1.;
  float radius=panel?min(.0057,.35*min(span.x,span.y)):.005;
  float roll=1.-smoothstep(.0,max(.0001,radius),edge);
  float fade=(1.-smoothstep(5.,15.,d));
  vec3 dpdx=dFdx(pos),dpdy=dFdy(pos);
  vec3 ux=cross(dpdy,N),uy=cross(N,dpdx);
  float det=dot(dpdx,ux);
  vec3 T=(ux*dFdx(metres.x)+uy*dFdy(metres.x))*sign(det);
  vec3 B=(ux*dFdx(metres.y)+uy*dFdy(metres.y))*sign(det);
  T*=inversesqrt(max(1.e-22,dot(T,T)));
  B*=inversesqrt(max(1.e-22,dot(B,B)));
  vec3 turn=delta.x<delta.y?T*sign(p.x):B*sign(p.y);
  vec2 sampleAt=metres+vec2(.35,.57)*vUv.x;
  float dirt=texture2D(oxideTex,local*vec2(.91,.67)).g;
  float salts=texture2D(oxideTex,local*2.817-.234).r;
  float ageing=smoothstep(.304,.74,.52*dirt+.68*salts);
  float rim=(1.-smoothstep(.001,.008+.016*ageing,edge))*fade;
  if(stock!=0){
    vec2 stretch=stock==1?vec2(.59,1.06):stock==2?vec2(2.43,2.31):stock==3?vec2(1.52,1.29):vec2(1.37);
    vec2 coord=sampleAt*(stock>=5?vec2(3.32,3.14):stretch);
    vec3 scan=texture2D(colorTex,coord).rgb;
    vec3 micro=texture2D(normTex,coord).xyz*2.-1.;
    vec3 response=texture2D(armTex,coord).rgb;
    float stain=dot(scan,vec3(.299,.587,.114));
    float relief=.24;
    contact=.64+.36*response.r;
    metal=.0;
    if(stock==1){
      // 老清漆木材。磨穿的边露出浅色纤维，既散射也失去清漆的窄高光。
      vec3 dyed=base*(.23+2.31*scan+.54*stain);
      albedo=mix(dyed,vec3(.52,.351,.197),rim*(.27+.48*ageing));
      rough=clamp(.116+.551*response.g+.17*ageing+.224*rim,.217,.88);
      gloss=.28-.154*ageing;
      relief=.48;
    }else if(stock==2){
      albedo=base*(.659+1.06*stain+.196*response.r);
      albedo+=base*.18*pow(1.-clamp(dot(-ray,N),.0,1.),3.);
      rough=.647+.287*response.g;
      gloss=.042;
      relief=.47;
      // 救生圈的浸渍帆布和棉绳。纤维顺着包覆方向，染料在低垂的湿边褪色。
      if(level==2){
        vec2 woven=vec2(pos.x*1.16+pos.z*.57,pos.y*.91-pos.z*.43);
        float mould=texture2D(oxideTex,woven*2.08).g;
        float salt=texture2D(oxideTex,woven*6.37).r;
        float wet=1.-smoothstep(.31,.98,pos.y+.15*mould);
        float discoloration=smoothstep(.32,.65,.67*mould+.56*salt);
        albedo*=.81+.39*salt-.29*discoloration-.13*wet;
        albedo=mix(albedo,vec3(.39,.32,.218),discoloration*(.36+.23*wet));
        rough=mix(rough,.39,.16+.7*wet);
        gloss=.08+.25*wet;
        relief=.79;
      }
    }else if(stock==3){
      float tooth=texture2D(oxideTex,coord*vec2(4.9,1.5)).g;
      float flute=cos(1256.637*metres.x)*(1.-smoothstep(.0005,.003,fwidth(metres.x)));
      albedo=base*(.343+.679*stain+.16*tooth+.017*flute);
      albedo*=1.-vec3(.09,.142,.21)*(ageing+rim*.61);
      rough=.79+.17*response.g;
      gloss=.015; relief=.123;
    }else if(stock==4){
      albedo=base*(.532+1.02*stain+.19*response.r);
      rough=.248+.397*response.g+.1*ageing;
      gloss=.263;
      relief=.329;
    }else{
      // 贴近时看得到细小刮痕。电木和钢制旋钮共用按米展开的坐标，不套铁锈蒙版。
      bool steel=stock==6;
      contact=.94+.06*stain;
      albedo=base*clamp(.54+.91*stain,.58,1.23);
      rough=clamp((steel?.13:.22)+.61*response.g-.079*rim,.19,.86);
      metal=steel?.79:.014;
      relief=steel?.26:.42;
      gloss=steel?.41:.19;
      // 大片烤漆钢板的掉漆聚集在折边和溅水带。保留扫描件的锈斑、法线与粗糙度关联。
      if(steel && span.y>.32 && span.x>.14){
        vec2 sheet=metres*vec2(.58,.39)+vUv.x;
        vec3 coat=texture2D(oxideTex,sheet).rgb;
        vec2 scale=texture2D(oxideN,sheet).rg*2.-1.;
        float damp=1.-smoothstep(.14,.92,pos.y+.23*salts);
        float exposed=smoothstep(.42,.73,(coat.r-coat.g)*2.2+.31*dirt+.41*rim+.24*damp);
        float patina=clamp(exposed*.98+.068*damp,0.,1.);
        albedo=mix(albedo*(.78+.57*coat.g),coat*vec3(.85,.71,.55),patina);
        micro.xy+=scale*(.76+patina);
        relief=.47;
        rough=mix(.29+.36*response.g,.81,patina);
        metal=mix(.245,.11,patina);
        gloss=.24-.143*patina;
      }
    }
    n=normalize(N+relief*fade*(T*micro.x+B*micro.y));
  }else if(panel){
    // 冲压设备的漆层在折边脱落。背板、锈坑与裸露的铁皮分别响应灯带。
    float chip=rim*smoothstep(.24,.55,salts+.084*roll);
    float scuff=smoothstep(.49,.77,dirt+.11*salts);
    albedo=mix(albedo,vec3(.326,.294,.245),.47*chip);
    albedo*=1.-vec3(.084,.097,.12)*scuff;
    metal=mix(metal,.69,chip);
    rough=mix(rough,.31+.12*dirt,max(chip,roll*.61));
    gloss+=.25*chip;
  }
  n=normalize(n+turn*roll*.843*fade);
  // 仓库积尘沉降在朝上的面。低处保留溅水线，墙上的铭牌不受影响。
  float dust=smoothstep(.51,.99,N.y)*smoothstep(.31,.72,dirt+.28*salts);
  albedo=mix(albedo,vec3(.496,.449,.37),dust*.134);
  rough=mix(rough,.903,.28*dust);
  contact*=1.-(1.-smoothstep(.0,.116+.214*dirt,pos.y))*(.13+.27*ageing);
}
`
