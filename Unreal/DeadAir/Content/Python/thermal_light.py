"""Level 27. Mineral salts in the bath give way to matte storm rock outside."""
import unreal as u
from surfaces import E,L,P,graph,wire,output,save,grade_source
from strand_light import call,sample,image,SC,SN,SM,HDR,dial


def sinter():
    m,n=graph("M_TravertineRun")
    m.set_editor_property("tangent_space_normal",False)
    pos=n("WorldPosition",-3410,-205)
    normal=wire(n("VertexNormalWS",-3620,330),n("VertexInterpolator",-3300,352))
    w=call(n,-2810,-1130,3,"float3 v=pow(abs(N),4.);return v/max(v.x+v.y+v.z,.0001);",N=normal)
    tiles=[]
    for i,plane in enumerate(("yz","xz","xy")):
        uv=call(n,-2800,-780+706*i,2,"float3 p=Pos.xyz*.01;return p."+plane+
                "/5.748+float2(.015*cos(.73*p.y+.33*p.z),.023*sin(.22*p.x+.65*p.y));",Pos=pos)
        tiles.append([sample(n,-2340+j*237,-940+645*i+167*j,"Sinter/calcite"+tail,uv,s)
                     for j,(tail,s) in enumerate((("",SC),("-n",SN),("-arm",SM)))])
    def blend(idx,y):
        return call(n,-1240,y,3,"return X*W.x+Y*W.y+Z*W.z;",W=w,
                    X=(tiles[0][idx],"RGB"),Y=(tiles[1][idx],"RGB"),Z=(tiles[2][idx],"RGB"))
    base,orm=blend(0,-1290),blend(2,194)
    uv=call(n,-2660,1390,2,"return Pos.xy/290.+Pos.z*float2(.0021,-.0008);",Pos=pos)
    grit=sample(n,-2250,1044,"ScreePool/flint",uv,SC)
    ripple=sample(n,-1960,1310,"ScreePool/flint-n",uv,SN)
    uv=call(n,-2670,1770,2,"""float2 p=Pos.xy/375.;
float2 warp=float2(sin(p.y*.91+p.x*.47),cos(p.x*.86-p.y*.41));
return float2(.84*p.x-.54*p.y,.54*p.x+.84*p.y)+.21*warp+Pos.z*float2(.0012,.0024);""",Pos=pos)
    lava=sample(n,-2330,1830,"Basalt/rock",uv,SC)
    cracks=sample(n,-1990,1920,"Basalt/rock-n",uv,SN)
    # A narrow chalk line marks changing water depth. The colour falls off
    # below the same height as the actual moving reflective surface.
    bands=call(n,-1530,1230,4,"""float3 p=Pos.xyz*.01;
float water=(p.x<2.3 && p.z<2.9)?.14:3.45+1.92*smoothstep(4.,22.,p.x);
water=lerp(water,5.71,smoothstep(21.,24.,p.x));
float dist=p.z-water+.04*sin(p.x*4.1+p.y*3.9)+.12*(S.r-.35);
float wet=1.-smoothstep(.01,.64,dist);
float granules=smoothstep(.82,.98,N.z)*saturate(.34+S.r+.2*sin(p.y*.38+p.x*.65));
float upper=smoothstep(16.7,18.91,p.z+.27*cos(.54*p.x+.43*p.y));
float salt=saturate(1.-abs(dist-.14)*13.);
return float4(wet,granules,upper,salt);""",Pos=pos,N=normal,S=(grit,"RGB"))
    output(call(n,-659,-1080,3,"""float3 rock=lerp(C*float3(.66,.68,.61),Bed*.61,K.y);
rock=rock*(1.-.52*K.x)+K.w*float3(.096,.082,.05);
return lerp(rock,Lava*float3(.15,.16,.235)*(.62+.53*Bed.g+.31*C.r),K.z);""",
                C=base,Bed=(grit,"RGB"),K=bands,Lava=(lava,"RGB")),P.MP_BASE_COLOR)
    output(call(n,-779,-443,3,"""float3 v=float3(0.,A.xy)*W.x+float3(B.x,0.,B.y)*W.y+float3(C.xy,0.)*W.z;
v=lerp(lerp(v,float3(G.xy,0.),K.y),float3(H.xy,0.),K.z);
return normalize(N+.75*(v-dot(v,N)*N));""",W=w,K=bands,N=normal,A=(tiles[0][1],"RGB"),
                B=(tiles[1][1],"RGB"),C=(tiles[2][1],"RGB"),G=(ripple,"RGB"),H=(cracks,"RGB")),P.MP_NORMAL)
    output(call(n,-611,123,1,"return lerp(clamp(.19+.61*S.g-.39*K.x+.08*K.y,.14,.84),.48+.37*S.g,K.z);",
                K=bands,S=orm),P.MP_ROUGHNESS)
    output(call(n,-670,510,1,"return .09+.91*S.r;",S=orm),P.MP_AMBIENT_OCCLUSION)
    # Follow the same sinuous ridge as the two steam columns. Use the
    # photographed mineral seams, with a little light returning through them.
    output(call(n,-594,1790,3,"""float3 p=Pos.xyz*.01;
float t=saturate((p.x-22.)/29.);
float y=p.y-(.67+2.33*t*t*(3.-2.*t)-4.63*sin(6.283185*t)*sin(3.141593*t));
float zone=(1.-smoothstep(2.21,2.63,abs(p.x-36.)))*(1.-smoothstep(1.,2.4,abs(p.z-6.96)));
float splitDistance=abs(abs(y)-.64+.064*sin(9.1*p.x)+.31*G.r+.14*B.g);
float edge=(1.-smoothstep(.015,.218,splitDistance))*(.13+.84*saturate(4.*abs(B.r)+2.*abs(G.g)));
return float3(1.62,.59,.112)*zone*edge*(y<0.?Cold:Hot);""",
                Pos=pos,B=(tiles[2][1],"RGB"),G=(ripple,"RGB"),
                Cold=dial(n,"WestHeat",2240),Hot=dial(n,"EastHeat",2490)),P.MP_EMISSIVE_COLOR)
    return save(m)


def mineral(fall):
    m,n=graph("M_RillVeil" if fall else "M_QuarryWater")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    pos=n("WorldPosition",-2570,50)
    clock=n("Time",-2470,711)
    texture=L.load_asset("/Game/Imported/Strand/Ripples/waternormals")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("translucency_lighting_mode",u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    m.set_editor_property("screen_space_reflections",True)
    m.set_editor_property("refraction_method",u.RefractionMode.RM_INDEX_OF_REFRACTION)
    output(n("Constant",-340,899,r=1.018 if fall else 1.022),P.MP_REFRACTION)
    if fall:
        a=call(n,-2020,-137,2,"return float2(P.x+P.y,P.z)*float2(.014,.0038)+float2(.02,1.46)*T;",P=pos,T=clock)
        b=call(n,-2040,344,2,"return float2(P.x+P.y,P.z)*float2(.028,.0046)+float2(-.04,1.83)*T;",P=pos,T=clock)
    else:
        a=call(n,-2020,-137,2,"return P.xy*.00223+float2(.021,-.019)*T;",P=pos,T=clock)
        b=call(n,-2040,344,2,"return P.yx*.00484+float2(.012,.031)*T;",P=pos,T=clock)
    x=image(n,-1630,-290,texture,a,SN)
    y=image(n,-1630,214,texture,b,SN)
    mask=sample(n,-1540,761,"ScreePool/flint-arm",b,SM)
    output(call(n,-764,-348,3,"return normalize(float3((A.xy+B.yx)*"+
                (".41" if fall else ".205")+",1.));",A=(x,"RGB"),B=(y,"RGB")),P.MP_NORMAL)
    fade=n("DepthFade",-1750,1090,fade_distance_default=35.,opacity_default=1.)
    if fall:
        foam=call(n,-1210,1230,1,"""float3 q=P*.01;
float s=q.x<0.?q.x:q.y;
float threads=sin(66.*s+q.z*2.1+.68*sin(27.*s+8.7*q.z+T*5.7)+A.r*2.);
float f=smoothstep(.16,.84,.3*threads+.93*abs(A.x)+.85*abs(B.y));
return saturate(.68*f+.39*(1.-smoothstep(.1,.67,q.z))+.13*B.x);""",
                  P=pos,A=(x,"RGB"),B=(y,"RGB"),T=clock)
        output(call(n,-651,722,1,"return saturate((.13+.7*F)*(.45+.55*D));",F=foam,D=fade),P.MP_OPACITY)
        output(call(n,-552,68,3,"return lerp(float3(.018,.077,.083),float3(.49,.63,.61),F);",
                    F=foam),P.MP_BASE_COLOR)
        output(call(n,-591,1247,3,"""float3 p=P*.01;
float a=sin(4.6*T+p.z*15.+p.y*8.);
return float3(3.2*a,1.6*cos(T*6.4+p.x*4.72+p.z*11.),0.)*(1.-smoothstep(1.4,3.32,p.z));""",
                    P=pos,T=clock),P.MP_WORLD_POSITION_OFFSET)
    else:
        # Horizontal foam gathers under the actual lips of both cascades.
        # Restrict it to the shallow bath so it cannot appear on the shelf above.
        foam=call(n,-1210,1230,1,"""float3 p=P*.01;
float d=min(length((p.xy-float2(1.71,.67))*float2(1.37,.73)),
            length((p.xy-float2(-.76,-1.67))*float2(.8,1.2)));
float a=.084*sin(39.*d-6.5*T)+.31*A.x+.39*B.y;
float ring=(1.-smoothstep(.12,.94,d+a))*(1.-smoothstep(.25,.7,p.z));
return saturate(.9*ring+.08*(1.-D));""",P=pos,T=clock,A=(x,"RGB"),B=(y,"RGB"),D=fade)
        # Narrow the sheet into the waterfall lip. Its broad hidden margins
        # must not extend in front of the rock when viewed from the ladder.
        output(call(n,-645,1368,3,"""float3 p=P*.01;
float crest=smoothstep(2.97,3.24,p.z)*(1.-smoothstep(2.24,3.54,p.x));
float u=(p.y-.67)/2.157;
float shift=.022+.039*sin(u*19.);
return 100.*crest*float3(shift,-1.368*u+.029*sin(15.*u),-.027+.023*sin(9.*u));""",
                    P=pos),P.MP_WORLD_POSITION_OFFSET)
        output(call(n,-693,741,1,"""float3 p=P*.01;
float lip=smoothstep(2.92,3.24,p.z)*(1.-smoothstep(2.25,2.61,p.x+.06*A.g));
return saturate(.19+.34*D+.61*F)*(1.-lip);""",P=pos,D=fade,F=foam,A=(x,"RGB")),P.MP_OPACITY)
        output(call(n,-561,23,3,"return lerp(float3(.006,.052,.051)*(.63+.49*M.r),float3(.56,.69,.64),F);",
                    F=foam,M=(mask,"RGB")),P.MP_BASE_COLOR)
    output(call(n,-633,432,1,"return .044+.096*V.g+.24*F;",V=(mask,"RGB"),F=foam),P.MP_ROUGHNESS)
    output(n("Constant",-460,551,r=.38),P.MP_SPECULAR)
    return save(m)


def fumarole():
    m,n=graph("M_HotSpringPlume")
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    m.set_editor_property("two_sided",True)
    uv=n("TextureCoordinate",-2560,-60)
    pos=n("WorldPosition",-2520,350)
    time=n("Time",-2410,736)
    coords=[]
    for i in (0,1):
        tile=call(n,-1940,-70+i*481,2,"float2 u=float2(U.y,-P.z*.004);return u*"+
                  ("1.6+float2(.07,.47)" if i else "3.38+float2(-.19,.84)")+"*T;",U=uv,P=pos,T=time)
        coords.append(sample(n,-1570,-50+i*495,"ScreePool/flint-n" if i else "Sinter/calcite-n",tile,SN))
    fade=n("DepthFade",-1150,826,fade_distance_default=32.,opacity_default=1.)
    output(call(n,-862,-813,1,"""float2 p=U-.5;
float breakup=.34*A.r+.23*B.r;
float width=.21+.56*saturate(p.x+.49);
float shape=1.-smoothstep(.027,.51,length(float2(p.x,(p.y+breakup*.56)/width)));
return D*shape*clamp(.49+.95*B.g+.85*A.g,.085,.78);""",
                U=uv,A=(coords[0],"RGB"),B=(coords[1],"RGB"),D=fade),P.MP_OPACITY)
    output(n("Constant3Vector",-498,236,constant=u.LinearColor(.98,1.16,1.21,1)),P.MP_EMISSIVE_COLOR)
    return save(m)


def plain(sky):
    m,n=graph("M_ObsidianZenith")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    eye=wire(n("CameraVectorWS",-1720,162),n("Multiply",-1420,162,const_b=-1.),"A")
    pivot=call(n,-1190,-177,3,"return normalize(float3(-D.y,D.x,max(.016,D.z)));",D=eye)
    cloud=image(n,-911,-81,sky,pivot,HDR)
    output(call(n,-587,-111,3,"""float3 horizon=float3(.175,.193,.416);
float3 top=min(.37*C*float3(.44,.51,1.),float3(.225,.261,.59))+float3(.019,.021,.108);
return lerp(horizon,top,smoothstep(-.05,.72,E.z));""",
                C=(cloud,"RGB"),E=eye),P.MP_EMISSIVE_COLOR)
    return save(m)


def assets(load,manifest,transfer,meshes,sky):
    parts={}
    for key,info in manifest["thermal"].items():
        obj=parts[key]=load(transfer/info["file"],"/Game/Imported/HotSpring/"+key,u.StaticMesh)
        for slot in obj.get_editor_property("static_materials"):
            grade_source(slot.get_editor_property("material_interface"),key)
        u.DAMapAuthor.use_surface_collision(obj)
        L.save_loaded_asset(obj,False)
    cliff=parts["Thermocline"]=load(transfer/manifest["geometry"]["Thermocline"]["file"],
                                      "/Game/Imported/HotSpring/Cliff",u.StaticMesh)
    setting=meshes.get_nanite_settings(cliff)
    if setting.get_editor_property("enabled"):
        setting.set_editor_property("enabled",False)
        meshes.set_nanite_settings(cliff,setting,True)
    u.DAMapAuthor.use_surface_collision(cliff)
    L.save_loaded_asset(cliff,False)
    for tag in ("FirstFall","SecondFall","Rivulet"):
        parts[tag]=load(transfer/manifest["geometry"][tag]["file"],"/Game/Imported/HotSpring/"+tag,u.StaticMesh)
    return parts,(sinter(),mineral(False),mineral(True),plain(sky),fumarole())
