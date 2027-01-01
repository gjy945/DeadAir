"""Level 37. The character sim, reflected swells and glaze share one water line."""
import unreal as u
from surfaces import E,L,P,graph,wire,output,save
from strand_light import call,sample,image,SC,SN,SM,dial

SETS={"CeramicBay":("rounded_square_tiled_wall",2.),"PorcelainBed":("square_tiles",2.4),
      "WainscotTile":("long_white_tiles",1.27)}

# The game pauses this clock during menus. RealTime would move the water
# independently of the ball, float and slip.
WAVE="""float3 p=Pos.xyz*.01;
float sw=.023*sin(1.83*p.x+1.63*T)+.017*sin(2.41*p.y-1.01*T);
"""
DEPTH=WAVE+"""float height=p.x<25.5?.43:(p.x<40.5?.43+Lift:3.215-.162*Lift);
return height+sw-p.z;"""


# Each row names the wall and cap scans, surveyed width in metres and
# median linear luminance. Keep the glaze and aggregate at their own scale.
TILES={"CeramicBay":(("Chip",2.,.1522),("Lip",1.8,.1632)),
       "PorcelainBed":(("Grip",1.8,.2277),("Square",2.4,.0618)),
       "WainscotTile":(("Skirt",2.,.0957),("Cap",1.9,.3455))}


def glaze(key,scans=None):
    stem,width=SETS[key]
    m,n=graph("M_Bath_"+key)
    m.set_editor_property("tangent_space_normal",False)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    pos=n("WorldPosition",-3721,0)
    face=wire(n("VertexNormalWS",-3721,400),n("VertexInterpolator",-3448,415))
    clock=dial(n,"BathClock",1768)
    wet=call(n,-2810,1830,1,DEPTH,Pos=pos,T=clock,Lift=dial(n,"Lift",2034))
    weight=call(n,-2711,-1468,3,"float3 v=pow(abs(N),8.);return v/max(.0001,v.x+v.y+v.z);",N=face)
    planes=[]
    for index,plane in enumerate(("yz","xz","xy")):
        # Metres, not local UV. Adjacent modular pieces carry the same
        # grout line when a stair, vault or sill is resized.
        scale=width
        if scans:
            panel,scale,_=TILES[key][int(index==2)]
        uv=call(n,-2730,index*865-852,2,"return Pos."+plane+"/float2("+
                str(scale*100.)+","+str(-scale*100.)+");",Pos=pos)
        if scans:
            planes.append([image(n,-2383+237*j,index*843-1100+j*271,
                           scans[panel+suffix],uv,sampler) for j,(suffix,sampler) in
                           enumerate((("Color",SC),("NormalDX",SN),("Masks",SM)))])
        else:
            planes.append([sample(n,-2383+237*j,index*843-1100+j*271,
                           key+"/"+stem+suffix,uv,sampler) for j,(suffix,sampler) in
                           enumerate((("",SC),("-n",SN),("-arm",SM)))])
    def blend(i,y):
        return call(n,-1350,y,3,"return A*W.x+B*W.y+C*W.z;",W=weight,
                    A=(planes[0][i],"RGB"),B=(planes[1][i],"RGB"),C=(planes[2][i],"RGB"))
    color,arm=blend(0,-1115),blend(2,-428)
    # Linear-light medians of the three photographs. Neutralise the ochre
    # backing without losing the darker grout, crazing and individual tile tones.
    neutral,albedo={"CeramicBay":(.210,.56),"PorcelainBed":(.103,.364),
                    "WainscotTile":(.642,.602)}[key]
    if scans:
        edge,top=TILES[key]
        gray=call(n,-1691,-1802,1,"return lerp("+str(edge[2])+","+str(top[2])+",W.z);",W=weight)
        albedo={"CeramicBay":.499,"PorcelainBed":.342,"WainscotTile":.546}[key]
    else:gray=n("Constant",-1395,-1821,r=neutral)
    glaze_tone=call(n,-1035,-1230,3,"""float gray=dot(Source,float3(.2126,.7152,.0722));
float base=min(.88,Y*pow(max(gray/GrayRef,.002),.76));
return max(.006,base*float3(.933,.970,.959)+.148*(Source-gray));""",
               Source=color,Y=n("Constant",-1395,-1630,r=albedo),GrayRef=gray)
    # Reflected sunlight concentrates around crossings of the two waves.
    # The highlights disappear above water and fade as the pool deepens.
    caustic=call(n,-1510,1438,1,"""float3 p=Pos.xyz*.01;
float2 q=p.xy+p.z*float2(-.34,.63)+D*float2(.31,-.17);
float a=sin(5.49*q.x+2.81*q.y+2.33*T+.83*sin(q.x*4.6-T));
float b=cos(7.23*q.y-1.72*q.x-1.62*T+.64*cos(q.y*5.8+T));
float s=1.-smoothstep(.011,.176,abs(.61*a+.47*b+.13));
float sky=.24+.76*pow(.5+.5*cos(1.0472*q.y+.34*sin(q.x)),3.);
return s*sky*smoothstep(.01,.19,D)*exp(-.89*max(0.,D));""",D=wet,Pos=pos,T=clock)
    output(call(n,-693,-916,3,"""float wet=smoothstep(-.064,.023,D+.014*O.r);
float tint=saturate(max(D,0.)*.58);
float3 dry=C;
return saturate(dry*lerp(1.,.85,wet)*lerp(float3(1.,1.,1.),float3(.28,.81,.83),tint)
               +dry*float3(.28,.53,.51)*K);""",
        D=wet,C=glaze_tone,O=arm,K=caustic),P.MP_BASE_COLOR)
    output(call(n,-675,-375,1,"""float wet=smoothstep(-.08,.031,D+.044*O.r);
float pits=(1.-O.r)*(1.-O.r);
return clamp(.117+.61*O.g+.28*pits-.23*wet,.078,.9);""",D=wet,O=arm),P.MP_ROUGHNESS)
    output(call(n,-670,-105,1,"return lerp(.15,1.,O.r);",O=arm),P.MP_AMBIENT_OCCLUSION)
    output(call(n,-643,316,3,"""float3 d=W.x*float3(0.,A.x,-A.y)
                 +W.y*float3(B.x,0.,-B.y)+W.z*float3(C.x,-C.y,0.);
return normalize(N+.65*(d-N*dot(d,N)));""",N=face,W=weight,
           A=(planes[0][1],"RGB"),B=(planes[1][1],"RGB"),C=(planes[2][1],"RGB")),P.MP_NORMAL)
    output(n("Constant",-620,755,r=.37),P.MP_SPECULAR)
    return save(m)


def shallow():
    m,n=graph("M_BathBackwash")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("tangent_space_normal",False)
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("screen_space_reflections",True)
    m.set_editor_property("translucency_lighting_mode",u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    m.set_editor_property("refraction_method",u.RefractionMode.RM_INDEX_OF_REFRACTION)
    texture=L.load_asset("/Game/Imported/Strand/Ripples/waternormals")
    pos=n("WorldPosition",-3450,-300)
    clock=dial(n,"BathClock",883)
    # The return draws ripples toward the dark arch on the unsafe side.
    eddy=call(n,-2620,693,1,"""float2 q=Pos.xy*.01;
return (1.-Seal)*smoothstep(8.3,12.7,q.x)*(1.-smoothstep(15.7,17.8,q.x))*
       (1.-smoothstep(.83,2.61,abs(q.y+6.*Clear)));""",Pos=pos,Clear=dial(n,"Clear",1182),Seal=dial(n,"Sealed",1562))
    ring=call(n,-2320,2093,2,"""float2 v=Pos.xy*.01-float2(X,Y);
float r=length(v);
float d=max(0.,r-.18);
float a=(1.-smoothstep(.22,1.42,r))*smoothstep(.04,.21,r);
float k=.081*sin(d*31.-T*8.6)+.057*cos(d*18.-T*7.2);
return a*k*v/max(.08,r);""",Pos=pos,X=dial(n,"FloatX",1951),Y=dial(n,"FloatY",2240),T=clock)
    a=call(n,-2380,-830,2,"return Pos.xy*.00237+float2(-.019,-.006)*T;",Pos=pos,T=clock)
    b=call(n,-2310,-70,2,"return Pos.yx*.0051+float2(-.012,-.041)*T;",Pos=pos,T=clock)
    va=image(n,-1880,-820,texture,a,SN)
    vb=image(n,-1880,-256,texture,b,SN)
    # One world-space field for the three sheets. The mask already belongs
    # to this map; weight stays zero until the local simulation is bound.
    # Explicit LOD works in both the vertex and the pixel shader.
    uv=call(n,-2600,2700,2,"return saturate((Pos.xy*.01+float2(8.,11.))/float2(70.,22.));",Pos=pos)
    default=L.load_asset("/Game/Imported/Surfaces/CeramicBay/rounded_square_tiled_wall-arm")
    response=wire(uv,n("TextureSampleParameter2D",-2170,2700,parameter_name="BasinResponse",
                       texture=default,sampler_type=SM,mip_value_mode=u.TextureMipValueMode.TMVM_MIP_LEVEL,
                       const_mip_value=0),"UVs")
    flow=call(n,-1600,2610,3,"return (F*255.-128.)*float3(.0045,.0045,.0007)*Bound;",
              F=(response,"RGB"),Bound=dial(n,"ResponseWeight",2800))
    # The steep face of a wave breaks the reflected lamp into small patches.
    # Derive local spray from slope and the photographic ripple normals so
    # the resting water stays clear, including when the grate is sealed.
    crest=call(n,-1300,2090,1,"""float slope=dot(Flow.xy,Flow.xy);
float ripple=saturate(.53+1.36*(A.x-B.y)+.63*(A.y+B.x));
return smoothstep(.00045,.017,slope)*(.23+.77*ripple);""",
               Flow=flow,A=(va,"RGB"),B=(vb,"RGB"))
    d=n("DepthFade",-1490,880,fade_distance_default=86.,opacity_default=1.)
    output(call(n,-1031,1354,3,WAVE+"return float3(0.,0.,100.*(sw+Flow.z));",Pos=pos,T=clock,Flow=flow),
           P.MP_WORLD_POSITION_OFFSET)
    output(call(n,-790,-932,3,"""float2 p=Pos.xy*.01;
float2 d=float2(.04209*cos(1.83*p.x+1.63*T),.04097*cos(2.41*p.y-1.01*T));
return normalize(float3((A.xy+B.yx)*(.128+.39*E+.20*Spray)-d+Ripples+Flow.xy,1.));""",
          Pos=pos,T=clock,A=(va,"RGB"),B=(vb,"RGB"),E=eddy,Ripples=ring,Flow=flow,Spray=crest),P.MP_NORMAL)
    output(call(n,-777,-479,3,"""float g=saturate(1.-D);
float3 water=lerp(float3(.014,.137,.141),float3(.19,.44,.42),g);
return lerp(water*(1.-.84*E),float3(.58,.78,.73),.64*Spray);""",
                D=d,E=eddy,Spray=crest),P.MP_BASE_COLOR)
    output(call(n,-839,-71,1,"return saturate(.084+.42*D+.24*E+.29*Spray);",
                D=d,E=eddy,Spray=crest),P.MP_OPACITY)
    output(call(n,-794,317,1,"return .054+.129*E+.032*abs(A.y)+.11*Spray;",
                E=eddy,A=(va,"RGB"),Spray=crest),P.MP_ROUGHNESS)
    output(n("Constant",-520,594,r=.38),P.MP_SPECULAR)
    # Limit the offset far from shore so the full-screen water plane never
    # pulls an off-screen edge across the arch. Let close wakes bend grout.
    output(call(n,-520,772,1,"return 1.019+.105*min(1.,8.*length(Flow.xy));",Flow=flow),P.MP_REFRACTION)
    return save(m)



def mosaic(load,transfer):
    # Original entrance mural from this project. Preserve the 3:1 composition.
    texture=load(transfer.parents[1]/"SourceAssets/tex/carp.png","/Game/Imported/Bath/Mosaic",u.Texture2D)
    m,n=graph("M_BathCarp")
    m.set_editor_property("two_sided",True)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    uv=n("TextureCoordinate",-2220,100)
    grout=call(n,-1870,492,2,"return U*float2(4.2,1.4);",U=uv)
    tile=sample(n,-1410,420,"CeramicBay/rounded_square_tiled_wall-arm",grout,SM)
    bumps=sample(n,-1410,930,"CeramicBay/rounded_square_tiled_wall-n",grout,SN)
    pic=image(n,-1292,-275,texture,uv,SC)
    output(call(n,-692,-135,3,"return C*(.52+.34*O.r);",C=(pic,"RGB"),O=(tile,"RGB")),P.MP_BASE_COLOR)
    output(call(n,-667,478,1,"return .12+.49*O.g;",O=(tile,"RGB")),P.MP_ROUGHNESS)
    output(bumps,P.MP_NORMAL,"RGB")
    return save(m)


def assets(load,manifest,transfer,sky):
    from surfaces import grade_source
    import court_light
    parts={}
    for key,info in manifest["natatorium"].items():
        obj=parts[key]=load(transfer/info["file"],"/Game/Imported/Bath/"+key,u.StaticMesh)
        for slot in obj.get_editor_property("static_materials"):
            grade_source(slot.get_editor_property("material_interface"),key)
        u.DAMapAuthor.use_surface_collision(obj)
        L.save_loaded_asset(obj,False)
    for key in ("IntakeWater","LiftWater","SpillWater"):
        parts[key]=load(transfer/manifest["geometry"][key]["file"],"/Game/Imported/Bath/"+key,u.StaticMesh)
    looks={key:glaze(key) for key in SETS}
    looks.update(Water=shallow(),Mural=mosaic(load,transfer),Sky=court_light.sky("Bath",sky,(3.1,3.3,3.4)))
    return parts,looks


def seat_grates(repair):
    # Upgrade previously generated maps too. At scale two the entire basket
    # is 71 cm high. Only the top 25 mm should project from the pool floor.
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L037"):raise RuntimeError("Missing basin")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    banks=[]
    for actor in actors.get_all_level_actors():
        for c in actor.get_components_by_class(u.InstancedStaticMeshComponent):
            if not c.static_mesh or c.static_mesh.get_name()!="Grate":continue
            for i in range(c.get_instance_count()):
                tr=c.get_instance_transform(i,world_space=True)
                x,y,z=tr.translation.x,tr.translation.y,tr.translation.z
                if abs(x-1367.)>.1 or abs(abs(y)-600.)>.1:continue
                if repair and abs(z+68.5)>.01:
                    actor.modify();c.modify()
                    tr.translation=u.Vector(x,y,-68.5)
                    if not c.update_instance_transform(i,tr,world_space=True,mark_render_state_dirty=True,teleport=True):
                        raise RuntimeError("Stuck drain")
                saved=c.get_instance_transform(i,world_space=True)
                if abs(saved.translation.z+68.5)>.1 or abs(saved.scale3d.z-2.)>.01:
                    raise RuntimeError("Raised drain at "+str(saved.translation))
                banks.append(y>0)
    if sorted(banks)!=[False,True]:raise RuntimeError("Missing drains "+repr(banks))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save bath")
    u.log("Glaze grates PASS both crowns 25 mm above bed")
