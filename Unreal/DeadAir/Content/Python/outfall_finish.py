"""L034. Keep the masonry in arch UVs and let infiltration cross module boundaries."""
import unreal as u
from surfaces import E,FOLDER,L,P,graph,output,save,wire
from strand_light import call,image,SC,SN,SM,HDR
from motor_finish import pbr
from furrow_finish import atlas
from exchange_finish import finish


def start(key):
    mat,n=graph("M_Outfall"+key)
    E.set_material_usage(mat,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return mat,n


def lining(scans,key):
    m,n=start(key)
    p=n("WorldPosition",-7940,-2233)
    normal=wire(n("VertexNormalWS",-8040,-1560),n("VertexInterpolator",-7668,-1560))
    # Never project bricks from above onto the curve. The original arc unwrap
    # is in 2 m units. At the seams, two repeats fit a complete 4 m vault.
    uv=n("TextureCoordinate",-7770,-845)
    flat=call(n,-7139,51,2,"""
return abs(N.z)>.68?P.xy:float2(abs(N.x)>.68?P.y:P.x,-P.z);
""",P=p,N=normal)
    frost=call(n,-6671,711,2,"""return float2(Q.x/286.,Q.y/487.)+float2(.39,.51);""",Q=flat)
    dirt=call(n,-6680,1143,2,"""return float2(.0071*Q.x+.00117*Q.y,.00221*Q.y-.00043*Q.x);""",Q=flat)
    runoff=image(n,-5345,1123,L.load_asset(FOLDER+"/Cutting/RunoffColor"),frost,SC)
    scar=image(n,-5345,1519,scans["SpallColor"],dirt,SC)
    if key=="Brick":
        # A course of rough stone is laid below the brick springing. Keying the
        # joint to world elevation keeps it level under the collapsed sections.
        uv2=call(n,-6788,-720,2,"return float2(U.x,-P.z/200.+.46);",U=uv,P=p)
        brick,bn,ba=pbr(n,scans,"Bond",uv,-5100,-2156)
        stone,sn,sa=pbr(n,scans,"Plinth",uv2,-4970,-857)
        mask=call(n,-3320,106,1,"""
float gap=clamp(7.*(V.r-.28)+2.1*(M.r-.93),-2.5,2.);
return 1.-smoothstep(78.+gap,81.+gap,P.z);
""",P=p,V=(scar,"RGB"),M=(sa,"RGB"))
        def both(top,base,y):
            return call(n,-2723,y,3,"return lerp(T,S,R);",T=(top,"RGB"),S=(base,"RGB"),R=mask)
        color,relief,orm=(both(brick,stone,-2247),both(bn,sn,-1765),both(ba,sa,-1232))
    else:
        source,size={"Rib":("Ledge",191.),"Sludge":("Sediment",130.),
                     "BoilerWall":("Arch",150.),"BoilerFloor":("Slab",350.)}[key]
        coord=uv if key=="Rib" else call(n,-6555,-826,2,f"return V/{size}+float2(.136,.238);",V=flat)
        raw,norm,arm=pbr(n,scans,source,coord,-4856,-1325)
        color,relief,orm=(raw,"RGB"),(norm,"RGB"),(arm,"RGB")
    # Damp height follows the high-water mark at the three reaches, and the
    # moss gets a foothold in pits. Surface sheen is independent of hue.
    # Capillary wetting follows fine fractures and larger porous patches.
    # The reflected highlight is part of the stone BRDF, not a translucent quad.
    film=call(n,-2668,615,1,"""
float wet=.45*saturate(V.g*4.8)+.43*(1.-saturate(S.g*3.7))+.31*(1.-M.r)+.19*(1.-M.g);
return (1.-smoothstep(1.,8.,abs(P.z)))*smoothstep(.474,.671,wet);
""",V=(scar,"RGB"),S=(runoff,"RGB"),M=orm,P=p)
    coat=call(n,-1505,-1780,4,"""
float l=dot(C,float3(.27,.63,.10));
float patch=saturate(dot(D,float3(.26,.59,.15))*3.9);
float cut=saturate(dot(W,float3(.25,.62,.13))*5.26);
float stain=smoothstep(.24,.75,.57*(1.-cut)+.61*patch+.22*(1.-A.r));
float upper=(abs(abs(P.x)-1200.)<209. && P.y>1000. && P.y<2200.) ||
            (P.x>200. && P.x<1800. && abs(P.y-4000.)<208.) ||
            (abs(P.x+2000.)<207. && P.y>4200. && P.y<5400.) ? 72. : 11.;
float z=P.z-upper+23.*(cut-.54)+7.*(patch-.55);
float low=1.-smoothstep(-6.,32.,z);
float rim=1.-smoothstep(.4,3.3,abs(z-2.));
float water=saturate(.47*stain+.57*low+.183*(1.-A.r));
float3 body=lerp(C,l*float3(.98,1.,.97),.34);
"""+{
        "Brick":"""
float lime=1.-smoothstep(.95,2.7,abs(P.z-79.5+2.4*(patch-.57)));
float3 peat=lerp(body,body*float3(.49,.655,.55),stain*.60+low*.32);
// Tonal shoulder for lime deposits, without clamping the entire image.
float3 aged=peat/(1.+2.83*l);
float3 face=aged*float3(.84,.76,.70)*(.84+.22*cut+.19*patch-.24*water-.30*lime)+float3(.019,.016,.012)*rim;
return float4(face,clamp(.245+.47*A.g+.07*cut-.355*water,.18,.81));""",
        "Rib":"""
float wet=max(water,.59*(1.-cut));
float3 sill=lerp(body,l*float3(.735,.817,.806),.64);
float3 foot=sill*(.54+.268*cut+.168*patch-.241*wet)/(1.+1.26*l);
return float4(foot*(1.-.39*F),lerp(.31+.40*A.g+.07*patch-.25*wet,.137+.056*cut,F));""",
        "Sludge":"""
return float4(body*float3(.23,.266,.218)*(.68+.38*patch),.32+.24*A.g+.066*cut);""",
        "BoilerWall":"""
float3 mortar=lerp(body,l*float3(.89,.775,.67),.28);
return float4(mortar*(.72+.27*patch+.146*cut-.34*water),.28+.45*A.g-.31*water);""",
        "BoilerFloor":"""
float drain=length((P.xy-float2(356.,9010.))*float2(.91,1.2));
float wet=smoothstep(.32,.75,.42*patch+.36*(1.-cut)+.47*(1.-smoothstep(64.,354.,drain)));
return float4(body*float3(.83,.925,.91)*(.93+.31*cut-.35*wet),.27+.38*A.g+.06*patch-.31*wet);"""
    }[key],P=p,C=color,A=orm,D=(scar,"RGB"),W=(runoff,"RGB"),F=film)
    depth={"Brick":.85,"Rib":.72,"Sludge":.61,"BoilerWall":.78,"BoilerFloor":.62}[key]
    shape=call(n,-1415,22,3,f"return normalize(float3(N.xy*{depth}*(1.-.81*F),max(.39,N.z)));",
               N=relief,F=film)
    ao=call(n,-1450,519,1,"return .12+.88*A.r;",A=orm)
    finish(m,n,coat,shape,ao,.302 if key=="Brick" else .356)


# Retain the original unwrap of every fitting. Chipped enamel and scratches
# must rotate with the wheel, even on the moving sluice and the free can.
PARTS={
    "Iron":("Town","Grille","iron","",5.2),
    "Baffle":("Town","Grille","wood","",4.3),
    "Wheel":("Culvert","ValveDrum","boiler0","",7.7),
    "Spanner":("Culvert","Spanner","combination_wrench","0",2.4),
    "Boiler":("Culvert","Firebox","boiler0","",6.7),
    "Stack":("Power","Vessel","boiler0","",7.6),
    "Supply":("Power","Manifold","boiler0","",6.5),
    "Rungs":("Culvert","ReachLadder","extension_ladder","0",4.1),
    "Drop":("Power","Radiator","interior-fixtures0","",4.7),
    "Pipe":("Sets","Steam","steam_pipe_run","",4.6),
    "Rope":("Tide","BoatLine","tools_rope_coil0","",2.4),
    "Pallet":("Sets","Pallet","pallet0","",3.8),
    "Grating":("Sets","Grate","drain_set","",2.3),
    "Latch":("Power","Hoist","body","",2.8),
    "Fuel":("Switchroom","FuelTin","metal_jerrycan_green","",1.6),
}


def enamel(scans,key):
    m,n=start(key)
    group,mesh,stem,suffix,scale=PARTS[key]
    rough_only=key in ("Pipe","Latch")
    if key=="Fuel" or rough_only:
        if key=="Fuel":
            path="/Game/Imported/Switchroom/FuelTin/Textures/metal_jerrycan_green_"
            files=("diff_2k","nor_gl_2k","arm_2k")
        else:
            path=f"/Game/Imported/{group}/{mesh}/{mesh}/Textures/"
            pref="" if key=="Latch" else "steam_pipe_run_"
            files=("body_color",pref+"nrm0",pref+"rough0")
        uv=n("TextureCoordinate",-5442,-2300)
        raw,bump,orm=[image(n,-3655,-2484+i*388,L.load_asset(path+file),uv,kind)
                      for i,(file,kind) in enumerate(zip(files,(SC,SN,HDR)))]
    else:
        raw,bump,orm=atlas(n,mesh,stem,group,suffix)
    fabric=key in ("Pallet","Rope")
    uv=n("TextureCoordinate",-5362,-791,u_tiling=scale,v_tiling=scale)
    dirt,grit,mask=pbr(n,scans,"Spall" if fabric else "Ochre",uv,-4009,-937)
    wear=call(n,-2380,0,1,"""
float tone=dot(D,float3(.29,.58,.13));
return smoothstep(.115,.81,.78*(1.-A.r)+.56*(1.-smoothstep(.018,.29,tone))+.109*A.g);
""",A=(mask,"RGB"),D=(dirt,"RGB"))
    dark=key in ("Baffle","Iron","Grating","Rungs","Spanner")
    coat=call(n,-1615,-1880,4,"""
float l=dot(C,float3(.235,.635,.13));
float3 dull=lerp(C,l.xxx,.29);
float3 exposed=lerp(float3(.047,.032,.023),float3(.207,.126,.073),saturate(D.r*3.6));
float shade=.84+.17*A.g-.12*W;
"""+("""
float3 wood=lerp(dull*float3(.84,.785,.681),l*float3(.53,.48,.38),.42);
return float4(wood*(.8+.19*D.r-.22*W),.41+.32*A.g+.055*W);""" if fabric else """
float3 paint=lerp(dull,float3(.293,.076,.029)*(.71+.7*l),.74);
return float4(lerp(paint,exposed,.86*W)*shade,.21+.22*A.g+.21*W);""" if key=="Wheel" else """
float3 cold=lerp(float3(.069,.08,.083),float3(.221,.211,.185),saturate(l*2.39));
return float4(lerp(cold,exposed,.73*W)*shade,.192+.253*A.g+.24*W);""" if dark else """
float3 tint1=lerp(dull,dull*(.89+.41*D.r),.48);
return float4(lerp(tint1,exposed,.31*W)*shade,.235+.32*A.g+.154*W);"""),
        A=(orm,"RGB"),C=(raw,"RGB"),D=(dirt,"RGB"),W=wear)
    shape=call(n,-1548,-318,3,"return normalize(float3(N.xy*.93+M.xy*(.105+.13*W),max(.36,N.z)));",
               N=(bump,"RGB"),M=(grit,"RGB"),W=wear)
    ao=call(n,-1278,238,1,"return .81+.19*D;" if rough_only else "return .165+.835*A*(.91+.09*D);",
            A=(orm,"R"),D=(mask,"R"))
    if not fabric:
        metal="return .65-.46*W;" if dark else "return .38-.23*W;" if rough_only else "return .78*B*(1.-.71*W);"
        output(call(n,-988,744,1,metal,B=(orm,"B"),W=wear),P.MP_METALLIC)
    finish(m,n,coat,shape,ao,.39)


def build(scans):
    for key in ("Brick","Rib","Sludge","BoilerWall","BoilerFloor"):lining(scans,key)
    for key in PARTS:enamel(scans,key)
    channel(scans)


def channel(scans):
    """A single water surface across the six eastern modules, with a world-space wake."""
    m,n=start("Wake")
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("translucency_lighting_mode",u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    m.set_editor_property("screen_space_reflections",True)
    m.set_editor_property("refraction_method",u.RefractionMode.RM_INDEX_OF_REFRACTION)
    p=n("WorldPosition",-6303,-1332)
    uv=wire(p,n("ComponentMask",-5641,-1132,r=True,g=True,b=False,a=False))
    pos=n("VectorParameter",-4718,389,parameter_name="CanHull",default_value=u.LinearColor(2400,5250,0,0))
    ripple=L.load_asset("/Engine/Functions/Engine_MaterialFunctions02/ExampleContent/Textures/water_n")
    rolls=[]
    for i,(cm,dx,dy) in enumerate(((413.,.028,-.081),(231.,-.015,-.047))):
        scale=wire(uv,n("Multiply",-4921,-1505+424*i,const_b=1./cm),"A")
        flow=wire(scale,n("Panner",-4360,-1505+424*i,speed_x=dx,speed_y=dy))
        rolls.append(image(n,-3752,-1505+424*i,ripple,flow,SN))
    # The rear arms of the wake follow the hull across water tile boundaries.
    # Fade to background chop before reaching the stone lip or the final bend.
    normal=call(n,-1772,-642,3,"""
float2 q=XY-H.xy;
float back=-q.y;
float d=abs(q.x)-.27*back-8.;
float bank=1.-smoothstep(37.,59.,abs(XY.x-2400.));
float wash=smoothstep(-10.,8.,back)*(1.-smoothstep(35.,186.,back))*H.z*bank;
float tail=sin(d*.61)*exp(-.086*abs(d))*wash;
float ring=length(q*float2(1.,.82));
float crest=sin(.45*ring)*exp(-.061*ring)*H.z*bank;
float2 wake=float2(sign(q.x),.27)*(.39*tail)+q*(.19*crest/max(2.,ring));
return normalize(float3(.144*N.xy+.094*K.xy+wake,1.));
""",XY=uv,H=(pos,"RGB"),N=(rolls[0],"RGB"),K=(rolls[1],"RGB"))
    output(normal,P.MP_NORMAL)
    scale=wire(uv,n("Multiply",-4963,1287,const_b=.0053),"A")
    sand=image(n,-3806,1296,scans["SedimentColor"],scale,SC)
    fade=n("DepthFade",-3024,715,fade_distance_default=34.,opacity_default=1.)
    output(call(n,-1624,358,3,"""return float3(.013,.022,.018)*(.67+.65*F+.32*saturate(S*4.));""",
                S=(sand,"R"),F=fade),P.MP_BASE_COLOR)
    output(call(n,-1511,792,1,"return .72-.26*F;",F=fade),P.MP_OPACITY)
    output(call(n,-1569,1063,1,"return .144+.072*saturate(S*3.);",S=(sand,"G")),P.MP_ROUGHNESS)
    output(n("Constant",-1313,-990,r=.305),P.MP_SPECULAR)
    output(n("Constant",-1564,-1278,r=1.012),P.MP_REFRACTION)
    save(m)
