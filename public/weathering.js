// 室内墙面从墙脚吸潮，顶板渗漏沿重力方向冲刷。地坪只在硬质材料上保留开裂边。
// 每次绘制只读一张对应的基材扫描图，留在 WebGL 2 的 16 个片元纹理单元内。
export const baseLayer = [
  'cracked_concrete_wall',
  'damaged_plaster',
  'damaged_plaster',
  'cracked_concrete_wall',
  'blue_plaster_weathered',
  'damaged_plaster',
  'damaged_plaster',
  'cracked_concrete_wall',
  'damaged_plaster',
  'cracked_concrete_wall',
]
export const weathering = `
if(ultra>.5&&(kind<3||kind==5)&&!(kind==1&&(level==2||level==8))){
  bool flatSurface=kind==1||kind==2;
  vec2 plane=flatSurface?pos.xz:vec2(abs(norm.x)>.5?pos.z:pos.x,pos.y);
  float seed=flatSurface?0.:floor((abs(norm.x)>.5?pos.x:pos.z)/2.6+.17);
  vec2 offset=vec2(hash(vec2(seed,float(level))),hash(vec2(float(level),seed)));
  vec2 coords=plane+offset*7.61;
  float nearDetail=1.-smoothstep(11.,24.,d);
  float quality=(.71+.29*cinema)*nearDetail;
  if(kind==1){
    vec2 fuv=mat2(.836,.549,-.549,.836)*coords*.139;
    vec3 sampleA=texture2D(failureTex,fuv).rgb;
    float hairline=1.-smoothstep(.123,.247,sampleA.g);
    float contactDirt=textureLod(failureTex,coords*.041+.12,4.6).g;
    float irregular=texture2D(oxideTex,coords*.136+.813).g;
    float water=smoothstep(.32,.62,irregular*.86+.72*(.43-contactDirt));
    if(level==0||level==7){
      // 地毯上的深色水圈，边界受毛细渗透影响。滤掉碎裂的水泥细纹。
      float wetCarpet=1.-smoothstep(.25,.301,contactDirt+.019*(irregular-.32));
      float ring=wetCarpet*(1.-wetCarpet);
      albedo*=1.-quality*vec3(.88,.94,1.03)*(.133*wetCarpet+.22*ring+.047*water);
      rough=mix(rough,.701,wetCarpet*.41);
    }else if(level!=2 && level!=8){
      float spread=smoothstep(.23,.55,water*.52+irregular*.75);
      float crack=hairline*spread*quality;
      albedo*=1.+quality*(sampleA.g-.318)*(.39+.38*spread)-crack*.58;
      rough=clamp(rough+.17*crack-.071*water,.084,.98);
      contact*=1.-crack*.23;
    }
  }else{
    vec2 scale=kind==2?vec2(.138):vec2(.19,.217);
    vec2 lookup=coords*scale;
    vec3 rock=texture2D(failureTex,lookup).rgb;
    float coarse=texture2D(oxideTex,coords*vec2(.082,.134)+offset).g;
    float spots=texture2D(oxideTex,coords*vec2(.345,.287)+.412).g;
    float drag=texture2D(oxideTex,coords*vec2(1.2,.069)+.295).g;
    float edge=kind==2?.22:1.-smoothstep(.025,.96,min(pos.y,roomHeight-pos.y));
    // 檐下深色流痕，底部向上爬的返潮。重复墙段使用同一世界坐标，分块处不断线。
    float salt=kind==2?0.:1.-smoothstep(.015,.132,abs(pos.y-.152-.42*coarse-.114*spots));
    float rain=kind==2?0.:smoothstep(roomHeight-1.73,roomHeight,pos.y)*smoothstep(.21,.69,drag);
    float field=coarse*.49+spots*.32+drag*.13+edge*.173;
    float attack=smoothstep(.314,.582,field);
    float peeling=smoothstep(.499,.567,field+.133*(.49-rock.g));
    float cracks=1.-smoothstep(.43,.637,rock.g);
    float brick=smoothstep(.048,.145,rock.r-rock.g);
    float lip=peeling*(1.-peeling)*4.;
    float weight=kind==2?.42:level==7?.52:level==0?.75:level==4?.89:1.;
    if(level==2)weight*=mix(.48,1.,smoothstep(1.35,1.89,pos.y));
    if(level==7||level==8)weight*=smoothstep(.84,1.3,pos.y);
    weight*=quality;
    vec3 substrate=mix(vec3(dot(rock,vec3(.32,.56,.12))),rock,.84);
    float exposure=peeling*(.64+.28*brick);
    if(level==0||level==7||level==3||level==9)exposure*=.58+.4*cracks;
    if(kind==2)exposure*=.27;
    albedo*=1.-weight*vec3(.86,.96,1.)*(.22*rain+.104*salt+.162*cracks*attack+.16*lip);
    albedo=mix(albedo,substrate*vec3(.81,.774,.72),exposure*weight);
    rough=mix(rough,.922,weight*peeling);
    contact*=1.-.24*weight*(cracks+.21)*attack;
    // 用扫描图局部亮度差估计剥落边缘的坡度，法线与粗糙度同时变化。
    vec2 relief=rock.gg-vec2(texture2D(failureTex,lookup+vec2(.0011,0.)).g,texture2D(failureTex,lookup+vec2(0.,.0011)).g);
    vec3 bump=flatSurface?vec3(relief.x,0.,relief.y):(abs(norm.x)>.5?vec3(0.,relief.y,relief.x):vec3(relief,0.));
    n=normalize(n+bump*weight*(.19+1.23*peeling+.33*attack));
  }
}
`
