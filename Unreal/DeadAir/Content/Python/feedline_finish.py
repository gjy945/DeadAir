"""Level 2. Lime powder, a brushed skirting stripe and oil tracked along the grade."""
import unreal as u
from surfaces import E,L,P,FOLDER,graph,wire,output
from strand_light import call,image,SC,SN,HDR
from motor_finish import pbr
from exchange_finish import finish
from furrow_finish import atlas


def begin(key):
    m,n=graph("M_Feedline"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def masonry(scans,key):
    m,n=begin(key)
    p=n("WorldPosition",-7760,-1701)
    axis=wire(n("VertexNormalWS",-8040,-1182),n("VertexInterpolator",-7690,-1182))
    q=call(n,-7340,-1167,2,"return abs(N.z)>.67?P.xy:float2(abs(N.x)>.68?P.y:P.x,-P.z);",N=axis,P=p)
    grain=call(n,-6512,124,2,"return float2(Q.x*.0039+Q.y*.00027,Q.y*.00242);",Q=q)
    fleck=image(n,-5250,437,scans["PitColor"],grain,SC)
    rain=call(n,-6563,929,2,"return float2(Q.x*.0069+.15,Q.y*.00157-.42);",Q=q)
    stain=image(n,-5370,1086,L.load_asset(FOLDER+"/Cutting/RunoffColor"),rain,SC)
    stem,size={"Apron":("Deck",200.),"Course":("Enamel",180.),"Vault":("Crown",300.),
               "Spall":("Pit",200.),"Exchange":("Crown",300.)}[key]
    base=call(n,-6620,-1891,2,f"return Q/{size}+float2(.03,.147);",Q=q)
    tex,bump,arm=pbr(n,scans,stem,base,-5577,-2257)
    color,tangent,masks=(tex,"RGB"),(bump,"RGB"),(arm,"RGB")
    if key=="Course":
        s=call(n,-6627,-781,2,"return Q/200.+float2(.24,.37);",Q=q)
        under,normal,ao=pbr(n,scans,"Skirt",s,-4961,-894)
        # Paint follows the falling track, including the break of grade.
        chip=call(n,-3887,870,1,"""
float top=240.*saturate((5100.-P.x)/2800.);
float scratch=saturate(.92-D.r*4.4+.7*(1.-A.r)+.55*(1.-M.r));
float t=P.z-top-121.+(scratch-.42)*2.4;
return (1.-smoothstep(.04,.57,t))*(1.-.94*smoothstep(.69,.91,scratch));
""",P=p,A=(ao,"RGB"),M=masks,D=(fleck,"RGB"))
        def blend(a,b,y):
            return call(n,-3010,y,3,"return lerp(A,B,T);",A=(a,"RGB"),B=(b,"RGB"),T=chip)
        color,tangent,masks=blend(tex,under,-2211),blend(bump,normal,-1642),blend(arm,ao,-956)
    common="""
float l=dot(C,float3(.26,.63,.11));
float3 tone=lerp(C,l.xxx,.42);
float fade=saturate(D.r*3.92);
float streak=saturate(W.r*4.12);
float h=240.*saturate((5100.-P.x)/2800.);
float z=P.z-h;
float soil=saturate(.35*(1.-fade)+.43*(1.-streak)+.24*(1.-A.r));
"""
    film=call(n,-2574,212,1,common+("""
float rail=abs(abs(P.y-20.)-61.);
float drips=1.-smoothstep(2.,13.+fade*18.,rail);
float service=1.-smoothstep(6.,62.,abs(abs(P.y-2000.)-174.));
float lane=P.x<7480.?drips:P.x>9350.?service:1.-smoothstep(21.,195.,abs(P.x-8661.));
float patch=.49*soil+.27*lane+.26*(1.-fade)+.19*(1.-A.g);
return smoothstep(.408,.626,patch);""" if key=="Apron" else "return 0.;"),
        C=color,A=masks,D=(fleck,"RGB"),W=(stain,"RGB"),P=p)
    coat=call(n,-1620,-2136,4,common+{
        "Course":"""
float low=1.-smoothstep(1.,41.+31.*fade,z);
float lintel=smoothstep(245.,405.,z);
float grime=saturate(soil+.27*lintel+.50*low);
float3 chalk=tone*float3(.83,.827,.758)/(1.+1.42*l);
float eddy=saturate((1.-streak)*.65+(1.-fade)*.32);
float seam=1.-smoothstep(.64,1.53,abs(z-125.5+(fade-.5)*1.04));
float3 wash=lerp(chalk*float3(.75,.89,.84),chalk,z<121.?.15:1.);
return float4(wash*(1.24-.571*grime-.23*low-.41*seam*eddy),clamp(.373+.412*A.g-.142*low+.09*eddy,.29,.89));""",
        "Apron":"""
float3 deck=pow(max(tone,.0001),.79)*float3(.845,.807,.733);
float traffic=1.-smoothstep(.4,6.,abs(abs(P.y-20.)-61.));
return float4(deck*(.91+.48*fade+.14*traffic-.48*F),lerp(.289+.41*A.g+.09*streak,.117+.093*fade,F));""",
        "Vault":"""
float band=1.-smoothstep(.2,2.,abs(frac(P.x/307.)-.5)*307.);
return float4(tone*float3(.50,.486,.434)*(1.-.41*soil-.33*band),.48+.31*A.g);""",
        "Spall":"""
return float4(tone*float3(.61,.659,.676)*(1.02-.44*soil),.31+.46*A.g);""",
        "Exchange":"""
float band=1.-smoothstep(7.,14.,z);
float grime=soil*.55+.23*band+.24*(1.-smoothstep(4.,56.,z));
float3 paint=tone*float3(.687,.711,.662)/(1.+.88*l);
return float4(paint*(1.12-.66*grime),.419+.338*A.g);"""
    }[key],P=p,C=color,D=(fleck,"RGB"),A=masks,W=(stain,"RGB"),F=film)
    strength={"Course":.71,"Apron":.54,"Exchange":.39,"Spall":.69,"Vault":.57}[key]
    normal=call(n,-1444,-492,3,f"return normalize(float3(N.xy*{strength}*(1.-.86*F),max(.4,N.z)));",N=tangent,F=film)
    ao=call(n,-1627,847,1,"return .11+.89*A.r;",A=masks)
    finish(m,n,coat,normal,ao,.36)


METAL={
    # Stock, scale (cm), surviving top coat in linear light, exposed steel.
    "Crossing":("Rivet",50.,(.145,.149,.144),.69),
    "Foot":("Rivet",50.,(.254,.198,.077),.50),
    "Track":("Sleeve",190.,(.107,.114,.119),.76),
    "Strut":("Sleeve",126.,(.175,.102,.065),.46),
    "ApronPlate":("Sleeve",158.,(.103,.162,.142),.32),
    "Partition":("Louvre",243.,(.171,.206,.172),.36),
}


def stock(scans,key):
    m,n=begin(key)
    origin=n("ObjectPositionWS",-7667,-1643)
    p=n("WorldPosition",-7667,-791)
    normal=wire(n("VertexNormalWS",-7618,-326),n("VertexInterpolator",-7149,-382))
    # Subtract the assembly centre on moving parts, so their pitting does
    # not slide in the opposite direction to the door, carriage or treadle.
    q=call(n,-6445,-929,2,"""
float3 d=P-C;
return abs(N.z)>.67?d.xy:float2(abs(N.x)>.68?d.y:d.x,-d.z);
""",P=p,C=origin,N=normal)
    stem,span,tint,ferrous=METAL[key]
    uv=call(n,-5527,-1941,2,f"return Q/{span}+float2(.39,.673);",Q=q)
    coarse=call(n,-5781,266,2,"return Q*float2(.0077,.0073)+float2(.41,.77);",Q=q)
    steel,relief,arm=pbr(n,scans,stem,uv,-4819,-2115)
    rust,grit,rarm=pbr(n,scans,"Sleeve",coarse,-4553,-600)
    chip=call(n,-2823,-397,1,"""
float b=dot(D,float3(.29,.56,.15));
return smoothstep(.12,.63,.61*(1.-smoothstep(.023,.32,b))+.3*(1.-B.r)+.23*B.g);
""",D=(rust,"RGB"),B=(rarm,"RGB"))
    coat=call(n,-1809,-2105,4,f"""
float3 base=float3({tint[0]},{tint[1]},{tint[2]});
float edge=1.-smoothstep(.9,3.6,abs(abs(P.y-20.)-61.));
float l=dot(C,float3(.27,.61,.12));
float3 sheet=lerp(C,base*(.62+1.97*l),.64);
float3 patina=lerp(D*float3(.895,.773,.657),base*.39,.28);
float3 paint=lerp(sheet,patina,W*.573);
float rough=.215+.317*A.g+.21*W;
"""+{
        "Foot":"""
float contact=1.-smoothstep(15.,45.,length(Q*float2(.77,1.)));
float border=smoothstep(.82,.87,max(abs(Q.x)/55.,abs(Q.y)/40.));
float3 ochre=float3(.425,.236,.041)*(.46+2.3*l);
return float4(lerp(paint,ochre,border*(1.-.79*W))*(.94+.23*contact),rough-.13*contact);""",
        "Track":"""
float shiny=P.x>1570. && P.x<7200. && abs(P.z-240.*saturate((5100.-P.x)/2800.))<14.?edge:0.;
return float4(lerp(paint,float3(.33,.314,.291)*(.71+.6*l),shiny),lerp(rough,.206,shiny));""",
        "ApronPlate":"""
float rim=smoothstep(81.,100.,max(abs(Q.x),abs(Q.y)));
return float4(lerp(paint,patina,rim*.47),rough);""",
        "Partition":"return float4(lerp(sheet,patina,W*.39),rough);"
    }.get(key,"return float4(paint,rough);"),C=(steel,"RGB"),D=(rust,"RGB"),W=chip,A=(arm,"RGB"),Q=q,P=p)
    detail=call(n,-1861,-741,3,"return normalize(float3(N.xy*.78+M.xy*W*.18,max(N.z,.42)));",
                N=(relief,"RGB"),M=(grit,"RGB"),W=chip)
    ao=call(n,-1668,161,1,"return .14+.86*A.r;",A=(arm,"RGB"))
    output(call(n,-1004,524,1,f"return {ferrous}*(1.-.67*W);",W=chip),P.MP_METALLIC)
    finish(m,n,coat,detail,ao,.39)


KITS={
    "Wheel":("Culvert","ValveDrum","boiler0","",6.4),
    "Bank":("Power","Manifold","boiler0","",5.8),
    "Reel":("Sets","Hose","hose_reel","0",2.7),
    "Grating":("Sets","Grate","drain_set","",2.3),
    "Guard":("Utility","Breather","steam_stack","",4.1),
    "Tank":("Utility","Receiver","grey_steel","",6.8),
    "Drier":("Utility","Separator","equipment_paint","",5.8),
    "Pipe":("Sets","Steam","steam_pipe_run","",4.9),
    "Fan":("Sets","Fan","wall_vent_fan","",3.1),
    "Radiator":("Power","Radiator","interior-fixtures0","",4.1),
}


def fitting(scans,key):
    m,n=begin(key)
    group,model,stem,suffix,k=KITS[key]
    partial=key in ("Pipe","Fan")
    if partial:
        path=f"/Game/Imported/{group}/{model}/{model}/Textures/"
        uv=n("TextureCoordinate",-5151,-2608)
        tex,relief,orm=[image(n,-3788,-2560+i*408,L.load_asset(path+file),uv,typ)
            for i,(file,typ) in enumerate(zip(("body_color",stem+"_nrm0",stem+"_rough0"),(SC,SN,HDR)))]
    else:tex,relief,orm=atlas(n,model,stem,group,suffix)
    uv=n("TextureCoordinate",-5088,-693,u_tiling=k,v_tiling=k)
    corrosion,bump,arm=pbr(n,scans,"Sleeve",uv,-3711,-942)
    wear=call(n,-2607,-415,1,"""
return smoothstep(.255,.679,(1.-A.r)*.64+.46*(1.-smoothstep(.028,.33,D.r))+.17*A.g);
""",A=(arm,"RGB"),D=(corrosion,"RGB"))
    # Original painted identifiers, cast lettering, rings and fittings keep
    # their authored UVs. Let greasy handles take a narrower highlight.
    coat=call(n,-1793,-1945,4,"""
float l=dot(C,float3(.23,.65,.12));
float3 paint=lerp(C,l.xxx,.26)*float3(.909,.914,.885);
float3 oxidation=lerp(D*float3(.908,.73,.623),paint*.42,.41);
float3 face=lerp(paint,oxidation,W*.43);
"""+('return float4(face,.204+.30*A.g+.183*W);' if key in ("Wheel","Bank","Reel") else
      'return float4(face,.247+.331*A.g+.164*W);'),C=(tex,"RGB"),A=(orm,"RGB"),D=(corrosion,"RGB"),W=wear)
    norm=call(n,-1518,-632,3,"return normalize(float3(N.xy*.91+M.xy*(.052+.19*W),max(.43,N.z)));",
              N=(relief,"RGB"),M=(bump,"RGB"),W=wear)
    ao=call(n,-1321,28,1,"return .73+.27*D;" if partial else "return .13+.87*R*(.91+.09*D);",
            R=(orm,"R"),D=(arm,"R"))
    output(call(n,-998,590,1,"return .38-.22*W;" if partial else "return .84*B*(1.-.76*W);",
                B=(orm,"B"),W=wear),P.MP_METALLIC)
    finish(m,n,coat,norm,ao,.39)


def lamp():
    m,n=begin("Lamp")
    root="/Game/Imported/Farm/CageLight/CageLight/Textures/industrial_caged_sconce_"
    def read(suffix,sampler,y):
        tex=L.load_asset(root+suffix)
        if not tex:raise RuntimeError("Missing pilot channel "+suffix)
        return n("TextureSample",-2790,y,texture=tex,sampler_type=sampler)
    color=read("diff",SC,-1484)
    norm=read("nor_gl",SN,-1061)
    mask=read("emissive",SC,271)
    arm=read("metal-industrial_caged_sconce_rough",HDR,-475)
    power=n("ScalarParameter",-2027,925,parameter_name="Feed",default_value=0.)
    glow=call(n,-1270,603,3,"return float3(8.5,4.1,1.67)*M*P;",M=(mask,"RGB"),P=power)
    output(glow,P.MP_EMISSIVE_COLOR)
    output(call(n,-1288,132,1,"return A.b*.84;",A=(arm,"RGB")),P.MP_METALLIC)
    coat=call(n,-1485,-1554,4,"return float4(C,clamp(.13+.77*A.g,.18,.84));",C=(color,"RGB"),A=(arm,"RGB"))
    relief=call(n,-1592,-907,3,"return normalize(N);",N=(norm,"RGB"))
    ao=call(n,-1483,-503,1,"return .53+.47*A.r;",A=(arm,"RGB"))
    finish(m,n,coat,relief,ao,.37)


def build(scans):
    lamp()
    for key in ("Course","Vault","Apron","Spall","Exchange"):masonry(scans,key)
    for key in METAL:stock(scans,key)
    for key in KITS:fitting(scans,key)
