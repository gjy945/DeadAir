"""Level 27. Mineral salts in the bath give way to matte storm rock outside."""
import unreal as u
from surfaces import E,L,P,graph,wire,output,save,grade_source
from strand_light import call,sample,image,SC,SN,SM,HDR,dial


def check_sinter(m):
    samples=[node for node in E.get_material_expressions(m)
             if isinstance(node,u.MaterialExpressionTextureSample)]
    expected={label+suffix for label in ("Tufa","Drip","Chalk","Spar","Bar","Basalt")
              for suffix in ("Color","NormalDX","Masks")}
    textures=[node.get_editor_property("texture") for node in samples]
    if (len(samples)!=len(expected) or {tex.get_name() for tex in textures if tex}!=expected
            or any(node.get_editor_property("sampler_source")!=u.SamplerSourceMode.SSM_WRAP_WORLD_GROUP_SETTINGS
                   for node in samples)):
        raise RuntimeError("Level 27 needs all 18 rock textures with shared wrap sampling")


def sinter(scans=None):
    m,make_node=graph("M_TravertineRun")
    # All six scan sets tile in world space. Share the wrap sampler across
    # their 18 textures so the SM5 base pass stays within 16 sampler slots.
    def n(kind,x,y,**props):
        if kind=="TextureSample":
            props["sampler_source"]=u.SamplerSourceMode.SSM_WRAP_WORLD_GROUP_SETTINGS
        return make_node(kind,x,y,**props)

    m.set_editor_property("tangent_space_normal",False)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    pos=n("WorldPosition",-3410,-205)
    clock=n("Time",-3290,2274)
    normal=wire(n("VertexNormalWS",-3620,330),n("VertexInterpolator",-3300,352))
    w=call(n,-2810,-1130,3,"float3 v=pow(abs(N),4.);return v/max(v.x+v.y+v.z,.0001);",N=normal)
    tiles=[]
    for i,plane in enumerate(("yz","xz","xy")):
        uv=call(n,-2800,-780+706*i,2,"float3 p=Pos.xyz*.01;return p."+plane+
                "/5.748+float2(.015*cos(.73*p.y+.33*p.z),.023*sin(.22*p.x+.65*p.y));",Pos=pos)
        if scans:
            label=("Tufa","Drip","Chalk")[i]
            tiles.append([image(n,-2340+j*237,-940+645*i+167*j,scans[label+tail],uv,s)
                          for j,(tail,s) in enumerate((("Color",SC),("NormalDX",SN),("Masks",SM)))])
            continue
        tiles.append([sample(n,-2340+j*237,-940+645*i+167*j,"Sinter/calcite"+tail,uv,s)
                     for j,(tail,s) in enumerate((("",SC),("-n",SN),("-arm",SM)))])
    def blend(idx,y):
        return call(n,-1240,y,3,"return X*W.x+Y*W.y+Z*W.z;",W=w,
                    X=(tiles[0][idx],"RGB"),Y=(tiles[1][idx],"RGB"),Z=(tiles[2][idx],"RGB"))
    base,orm=blend(0,-1290),blend(2,194)
    uv=call(n,-2660,1390,2,"return Pos.xy/290.+Pos.z*float2(.0021,-.0008);",Pos=pos)
    if scans:
        # The spring deposits a lighter shell on sheltered ledges just
        # above the waterline. Break repetition at the scale of the cliff.
        spar=call(n,-2920,2838,2,"return (P.xy+P.z*float2(.77,-.58))*.0038;",P=pos)
        film=image(n,-2160,2660,scans["SparColor"],spar,SC)
        cut=image(n,-2160,2960,scans["SparMasks"],spar,SM)
        skin=image(n,-2160,3330,scans["SparNormalDX"],spar,SN)
        lens=call(n,-1680,3084,1,"""float3 p=P.xyz*.01;
float t=sin(p.x*.49+cos(p.z*.62))+sin(p.y*.62+.28*p.z);
return .54*smoothstep(.14,1.21,t+.54*(M.g-.44)+.41*N.r);""",P=pos,M=(cut,"RGB"),N=(skin,"RGB"))
        base=call(n,-918,-1630,3,"return lerp(C,S*.86,V);",C=base,S=(film,"RGB"),V=lens)
        orm=call(n,-1165,878,3,"return lerp(O,K,V);",O=orm,K=(cut,"RGB"),V=lens)
    grit=image(n,-2250,1044,scans["BarColor"],uv,SC) if scans else sample(n,-2250,1044,"ScreePool/flint",uv,SC)
    ripple=image(n,-1960,1310,scans["BarNormalDX"],uv,SN) if scans else sample(n,-1960,1310,"ScreePool/flint-n",uv,SN)
    if scans:
        bar=image(n,-2040,3642,scans["BarMasks"],uv,SM)
        orm=call(n,-963,1455,3,"return lerp(A,B,smoothstep(.84,.99,N.z));",A=orm,B=(bar,"RGB"),N=normal)
    uv=call(n,-2670,1770,2,"""float2 p=Pos.xy/375.;
float2 warp=float2(sin(p.y*.91+p.x*.47),cos(p.x*.86-p.y*.41));
return float2(.84*p.x-.54*p.y,.54*p.x+.84*p.y)+.21*warp+Pos.z*float2(.0012,.0024);""",Pos=pos)
    lava=image(n,-2330,1830,scans["BasaltColor"],uv,SC) if scans else sample(n,-2330,1830,"Basalt/rock",uv,SC)
    cracks=image(n,-1990,1920,scans["BasaltNormalDX"],uv,SN) if scans else sample(n,-1990,1920,"Basalt/rock-n",uv,SN)
    if scans:
        crust=image(n,-1840,4010,scans["BasaltMasks"],uv,SM)
        orm=call(n,-715,2328,3,"return lerp(A,C,smoothstep(1680.,1880.,P.z));",A=orm,C=(crust,"RGB"),P=pos)
    # A narrow chalk line marks changing water depth. The colour falls off
    # below the same height as the actual moving reflective surface.
    bands=call(n,-1530,1230,4,"""float3 p=Pos.xyz*.01;
float water=(p.x<2.3 && p.z<2.9)?.14:3.45+1.92*smoothstep(4.,22.,p.x);
water=lerp(water,5.71,smoothstep(21.,24.,p.x));
float dist=p.z-water+.04*sin(p.x*4.1+p.y*3.9)+.12*(S.r-.35);
// Sharp at the waterline, salt wicking further up the porous faces.
float wet=1.-smoothstep(-.02,.53+.25*S.g,dist);
wet=saturate(wet+.19*(1.-smoothstep(.2,1.12,dist))*smoothstep(.11,.44,S.b));
float granules=smoothstep(.82,.98,N.z)*saturate(.34+S.r+.2*sin(p.y*.38+p.x*.65));
float upper=smoothstep(16.7,18.91,p.z+.27*cos(.54*p.x+.43*p.y));
float salt=saturate(1.-abs(dist-.14)*13.);
return float4(wet,granules,upper,salt);""",Pos=pos,N=normal,S=(grit,"RGB"))
    output(call(n,-659,-1080,3,"""float3 rock=lerp(C*float3(.66,.68,.61),Bed*.61,K.y);
rock=rock*(1.-.47*K.x)+K.w*float3(.083,.076,.055)*(.45+1.8*Bed.r);
float3 shale=Lava*float3(.46,.51,.63)*(.58+.63*Bed.g+.42*C.r)+float3(.0014,.0017,.0022);
return lerp(rock,shale,K.z);""",
                C=base,Bed=(grit,"RGB"),K=bands,Lava=(lava,"RGB")),P.MP_BASE_COLOR)
    output(call(n,-779,-443,3,"""float3 v=float3(0.,A.xy)*W.x+float3(B.x,0.,B.y)*W.y+float3(C.xy,0.)*W.z;
v=lerp(lerp(v,float3(G.xy,0.),K.y),float3(H.xy,0.),K.z);
return normalize(N+.75*(v-dot(v,N)*N));""",W=w,K=bands,N=normal,A=(tiles[0][1],"RGB"),
                B=(tiles[1][1],"RGB"),C=(tiles[2][1],"RGB"),G=(ripple,"RGB"),H=(cracks,"RGB")),P.MP_NORMAL)
    output(call(n,-611,123,1,"""float dry=clamp(.19+.62*S.g+.06*K.y,.41,.87);
float wet=clamp(.075+.27*S.g+.16*G.r,.115,.48);
float shelf=clamp(.28+.41*S.g+.38*G.g-.24*smoothstep(.24,.61,G.b),.21,.81);
return lerp(lerp(dry,wet,K.x)+.05*K.w,shelf,K.z);""",
                K=bands,S=orm,G=(grit,"RGB")),P.MP_ROUGHNESS)
    output(call(n,-670,510,1,"return clamp((.09+.91*S.r)*(.81+.30*G.g),.08,1.);",
                S=orm,G=(grit,"RGB")),P.MP_AMBIENT_OCCLUSION)
    # Follow the same sinuous ridge as the two steam columns. Use the
    # photographed mineral seams, with a little light returning through them.
    output(call(n,-594,1790,3,"""float3 p=Pos.xyz*.01;
float t=saturate((p.x-22.)/29.);
float y=p.y-(.67+2.33*t*t*(3.-2.*t)-4.63*sin(6.283185*t)*sin(3.141593*t));
float zone=(1.-smoothstep(2.21,2.63,abs(p.x-36.)))*(1.-smoothstep(1.,2.4,abs(p.z-6.96)));
float splitDistance=abs(abs(y)-.64+.064*sin(9.1*p.x)+.31*G.r+.14*B.g);
float edge=(1.-smoothstep(.015,.218,splitDistance))*(.13+.84*saturate(4.*abs(B.r)+2.*abs(G.g)));
// Break up the shallow-water bounce with both rock normals. Restrict the
// moving patterns to submerged and splashed limestone, below the open rim.
float3 cue=float3(1.62,.59,.112)*zone*edge*(y<0.?Cold:Hot);
float2 uv=p.xy+float2(.36,-.26)*p.z+.096*G.xy;
float sw=sin(dot(uv,float2(7.3,4.3))+.84*T+sin(3.8*uv.y-.83*T));
float crosswave=cos(dot(uv,float2(-3.1,8.7))-.45*T+cos(4.1*uv.x+.71*T));
float caustic=1.-smoothstep(.015,.26,abs(sw+crosswave+.21*B.x));
return cue+float3(.031,.069,.064)*caustic*K.x*(1.-K.z)*saturate(.47+.74*B.z);""",
                Pos=pos,B=(tiles[2][1],"RGB"),G=(ripple,"RGB"),K=bands,T=clock,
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
float strand=saturate(1.-D)*smoothstep(.035,.26,abs(A.x-.69*B.y));
return saturate(.91*ring+.043*(1.-D)+.34*strand);""",P=pos,T=clock,A=(x,"RGB"),B=(y,"RGB"),D=fade)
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
    output(call(n,-633,432,1,"return .037+.103*V.g+.31*F;",V=(mask,"RGB"),F=foam),P.MP_ROUGHNESS)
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
float breakup=.25*A.r+.19*B.r;
float width=.24+.62*saturate(p.x+.5);
float shape=1.-smoothstep(.041,.49,length(float2(p.x,(p.y+breakup*.63)/width)));
float feather=1.-smoothstep(.37,.487,abs(p.y));
return D*shape*feather*clamp(.46+.96*B.g+.85*A.g,.042,.81);""",
                U=uv,A=(coords[0],"RGB"),B=(coords[1],"RGB"),D=fade),P.MP_OPACITY)
    # The low edge catches yellow light from the fracture before the steam
    # expands into the blue skylight. Fade the card into nearby rock.
    output(call(n,-535,174,3,"""float h=smoothstep(-.44,.38,U.x-.5+.12*A.g);
float silver=.75+.22*B.g+.16*A.r;
return lerp(float3(1.39,.96,.62),float3(.72,1.01,1.17),h)*silver;""",
                U=uv,A=(coords[0],"RGB"),B=(coords[1],"RGB")),P.MP_EMISSIVE_COLOR)
    return save(m)


def plain(sky):
    m,n=graph("M_ObsidianZenith")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    eye=wire(n("CameraVectorWS",-1720,162),n("Multiply",-1420,162,const_b=-1.),"A")
    # Kloofendal overcast. Preserve the cloud bank just above the low,
    # empty plain and let a second, fainter layer drift at grazing angles.
    t=n("Time",-1942,644)
    pivot=call(n,-1360,-315,3,"""float a=.615+.0018*T;
float2 q=float2(cos(a)*E.x-sin(a)*E.y,sin(a)*E.x+cos(a)*E.y);
return normalize(float3(q,.105+1.48*max(0.,E.z)));""",E=eye,T=t)
    high=call(n,-1312,441,3,"""return normalize(float3(E.y,-E.x,.26+1.89*max(0.,E.z)));""",E=eye)
    cloud=image(n,-955,-286,sky,pivot,HDR)
    cover=image(n,-955,267,sky,high,HDR)
    output(call(n,-481,-117,3,"""float luma=dot(C,float3(.21,.72,.07));
float density=smoothstep(.728,1.98,luma);
float veil=smoothstep(.77,2.41,B.g);
float3 blue=lerp(float3(.038,.059,.136),float3(.41,.48,.69),density);
blue*=.85+.28*veil;
float h=saturate(E.z);
float glow=pow(saturate(dot(E.xy,float2(.827,.562))),6.);
blue+=glow*float3(.175,.133,.102)*(.6+.75*density)*exp(-3.1*h);
float3 haze=float3(.193,.235,.341)+.083*glow;
return lerp(blue*(1.-.56*smoothstep(.16,.84,h)),haze,.91*exp(-15.5*h));""",
                C=(cloud,"RGB"),B=(cover,"RGB"),E=eye),P.MP_EMISSIVE_COLOR)
    return save(m)


def saucer():
    # A small virtual arcade below the surface. Only the cup shows it while
    # the way out is hidden. No planar capture or second world render.
    m,n=graph("M_StillCup","/Game/Imported/Surfaces/Shore")
    time=n("Time",-2480,317)
    pos=n("WorldPosition",-2300,-278)
    origin=n("ObjectPositionWS",-2310,8)
    uv=call(n,-1905,50,2,"return (P.xy-O.xy)*.066+float2(-.009,.014)*T;",P=pos,O=origin,T=time)
    wave=image(n,-1627,53,L.load_asset("/Game/Imported/Strand/Ripples/waternormals"),uv,SN)
    iris=call(n,-978,-268,4,"""float2 d=(P.xy-O.xy)/6.423;
float2 u=float2(dot(d,float2(-.603,.798)),-dot(d,float2(.798,.603)));
float3 eye=normalize(float3(dot(V.xy,float2(-.603,.798)),-dot(V.xy,float2(.798,.603)),abs(V.z)));
float rim=1.-smoothstep(.864,.995,length(u));
float2 v=u+.29*float2(eye.x,eye.y-.468)+.041*N.xy;
float3 light=float3(0.,0.,0.);
for(int i=0;i<3;i++) {
    float depth=.92+.43*float(i);
    float2 pt=v*depth;
    float span=length(float2(pt.x,max(0.,pt.y-.164)));
    float shell=1.-smoothstep(.021,.087,abs(span-.467));
    float apron=smoothstep(-.665,-.548,pt.y);
    float edge=1.-smoothstep(.42,.51,span);
    float joint=step(.044,frac((pt.y+.14*pt.x)*7.8));
    light+=float3(.62,.86,1.)*(shell*(.56+.39*joint)+.16*edge)*apron/(depth*depth);
}
float glint=pow(saturate(dot(eye,normalize(float3(.29,.45,.8)))),33.);
return float4(rim*(light*1.46+glint*float3(.61,.41,.225)),rim);""",
              P=pos,O=origin,V=n("CameraVectorWS",-1451,-477),N=(wave,"RGB"))
    output(wire(iris,n("ComponentMask",-572,-279,r=True,g=True,b=True,a=False)),P.MP_EMISSIVE_COLOR)
    output(call(n,-613,184,3,"return lerp(float3(.121,.044,.013),float3(.016,.006,.002),K.a);",K=iris),P.MP_BASE_COLOR)
    output(call(n,-703,533,3,"return normalize(float3(N.xy*.064,1.));",N=(wave,"RGB")),P.MP_NORMAL)
    output(n("Constant",-470,415,r=.146),P.MP_ROUGHNESS)
    return save(m)


def finish(sky,scans=None):
    saucer()
    return sinter(scans),mineral(False),mineral(True),plain(sky),fumarole()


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
    return parts,finish(sky)
