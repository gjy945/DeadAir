"""Level 93 and Level 63. New imports and existing maps use the same material assets."""
import unreal as u
import alpine_surfaces
import aerie_light
from crossing_finish import import_scans
from scan_finish import build
from strand_light import call,image,sample,SC,SN,SM
from surfaces import E,L,P,graph,wire,output,save


def ice(scans):
    # The twelve sliding slabs are instances of a rock scan. Anchor layers
    # relative to each slab, so veins never crawl as the passage closes.
    m,n=graph("M_Ice")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    up=wire(n("VertexNormalWS",-3460,1280),n("VertexInterpolator",-3240,1280))
    p=wire(n("WorldPosition",-3450,-550),n("Subtract",-3167,-513),"A")
    origin=n("ObjectPositionWS",-3450,-298)
    wire(origin,p,"B")
    # Only the part above a standing player's reach breaks away. The twelve
    # ice faces slide in Y, but never leave their own half of a lane. Keep
    # the fracture fixed to the column throughout both halves of its cycle.
    notch=call(n,-2310,1920,3,"""float col=round((O.x-15330.)/470.);
float bank=(O.y<-1220.?0.:(O.y<-800.?1.:(O.y<-380.?2.:3.)));
float key=1.+col+bank*3.;
float crest=smoothstep(72.,274.,D.z);
float ridge=abs(D.x*.49+D.y*.31+71.*sin(key*2.37));
float cut=1.-smoothstep(6.,68.,ridge);
float wear=sin(D.x*.038+key)*cos(D.y*.023-D.z*.019);
float edge=22.+34.*(1.+sin(key*3.692))+49.*cut+13.*wear;
return crest*float3(32.*sin(key*2.51)+.19*D.y,-.117*D.y,-edge);""",O=origin,D=p)
    output(notch,P.MP_WORLD_POSITION_OFFSET)
    uv=call(n,-2944,-982,2,"""float3 q=W.xyz*.00382;
return float2(q.x-.69*q.y+.047*sin(1.82*q.z),-.83*q.z+.27*q.x+.12*q.y);""",W=p)
    cracks=call(n,-2944,488,2,"return float2(.0021*W.y+.00234*W.x,.00571*W.z-.00158*W.x);",W=p)
    base="Ice/Ice003_2K-JPG_"
    face=sample(n,-2430,-1170,base+"Color",uv,SC)
    bump=sample(n,-2430,-725,base+"NormalGL",uv,SN)
    shine=sample(n,-2430,-245,base+"Roughness",uv,SM)
    vein=sample(n,-2430,200,base+"Color",cracks,SC)
    powder=image(n,-2430,649,scans["PowderDisplacement"],cracks,SM)
    rime=image(n,-2430,1110,scans["PowderNormalDX"],cracks,SN)
    coat=call(n,-1560,-749,4,"""float cap=smoothstep(.235,.795,Up.z+.97*(H-.525));
float rim=pow(1.-saturate(abs(dot(normalize(Up),Ray))),2.75);
float veins=smoothstep(.034,.359,dot(C2,float3(.37,.51,.12)));
float sediment=.21+.55*H+.19*veins;
float3 deep=float3(.029,.087,.127)+float3(.101,.134,.14)*sediment;
float3 frost=float3(.504,.609,.687)*(.76+.44*H);
float3 body=deep+C*float3(.55,.593,.524)+float3(.087,.124,.132)*veins;
body+=rim*float3(.054,.087,.112);
return float4(lerp(body,frost,cap),cap);""",Up=up,H=(powder,"R"),C=(face,"RGB"),
              C2=(vein,"RGB"),Ray=n("CameraVectorWS",-2080,1490))
    output(wire(coat,n("ComponentMask",-654,-749,r=True,g=True,b=True,a=False)),P.MP_BASE_COLOR)
    output(call(n,-703,57,1,"return lerp(.168+.256*R,.66+.18*H,Film.w);",
                R=(shine,"R"),Film=coat,H=(powder,"R")),P.MP_ROUGHNESS)
    output(call(n,-704,356,3,"return normalize(lerp(float3(B.xy*1.12,B.z),F,Film.w));",
                B=(bump,"RGB"),F=(rime,"RGB"),Film=coat),P.MP_NORMAL)
    output(call(n,-696,747,1,"return .704+.287*H;",H=(powder,"R")),P.MP_AMBIENT_OCCLUSION)
    output(n("Constant",-700,954,r=.309),P.MP_SPECULAR)
    return save(m)


FITTINGS={
    "WindSlab":("Summit","snowbank_lod0","M_WindSlab","Drift/drift",(.92,.32),"""
float crust=smoothstep(.41,.92,.74*Wear+.38*Patch);
float3 frost=lerp(Diffuse,grey*float3(.748,.865,1.05),.62);
return float4(frost*(.63+.24*crust+.082*Patch),.57+.238*ORM.g+.105*Wear);"""),
    "SkyLadder":("Aerie","ladder_wood_0","M_HoistRungs","WakeOak/weathered",(1.12,.31),"""
float hand=smoothstep(.37,.84,.61*Patch+.51*Wear);
float3 worn=lerp(Diffuse,grey*float3(1.058,.949,.792),.43+.31*hand);
return float4(worn*(.579+.276*Patch+.19*hand),.363+.331*ORM.g+.103*Wear-.21*hand);"""),
}


def rail(timber_scans):
    # Most of the balusters on the porch scan share exactly the same UVs.
    # Use centimetres in instance space so a rotating bridge carries the grain.
    m,n=graph("M_SilverRail")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    space=u.MaterialPositionTransformSource
    point=wire(n("WorldPosition",-3540,0),n("TransformPosition",-3230,0,
        transform_source_type=space.TRANSFORMPOSSOURCE_WORLD,transform_type=space.TRANSFORMPOSSOURCE_INSTANCE))
    loc=wire(point,n("VertexInterpolator",-2940,0))
    coord=call(n,-2600,-702,2,"""float rail=smoothstep(95.,97.,P.z);
float2 post=float2(.0141*P.x+.0123*P.y,-.0067*P.z+.00053*P.x);
float2 cap=float2(.018*(P.y+.53*P.z),.0062*P.x);
return lerp(post,cap,rail);""",P=loc)
    patch=call(n,-2590,608,2,"return float2(.0051*P.x+.0083*P.y,.0071*P.z-.0029*P.x);",P=loc)
    from stillness import trio
    timber,grain,orm=trio(n,timber_scans,"Polish",coord,-2150,-1550)
    wear,scar,stain=trio(n,timber_scans,"Bower",patch,-2150,-120)
    # Rail grain is anchored to the moving span. Scratches run the full
    # length of the handrail and collect in the wetter lower ends.
    timber,grain,orm,wear,scar,stain=[pin[0] for pin in (timber,grain,orm,wear,scar,stain)]
    film=call(n,-1460,-542,4,"""float rub=smoothstep(94.,101.,P.z);
float wet=(1.-smoothstep(-6.,28.,P.z))*(.31+.69*H.g);
float marks=clamp(.38+.67*(H.g-.48)+.42*(R.g-.42)+.32*wet,.16,.86);
float3 grain=lerp(C*float3(.75,.67,.571),W*float3(.634,.523,.401),marks);
float ash=dot(grain,float3(.27,.56,.17));
float3 oak=lerp(grain,ash*float3(1.04,1.,.91),.12+.54*wet);
oak*=clamp(.79+.62*(R.g-.43)+.24*rub-.44*wet,.23,1.14);
return float4(oak,clamp(.36+.399*R.g+.118*H.g-.171*rub-.167*wet,.27,.86));""",
        P=loc,H=(stain,"RGB"),R=(orm,"RGB"),C=(timber,"RGB"),W=(wear,"RGB"))
    output(wire(film,n("ComponentMask",-800,-656,r=True,g=True,b=True,a=False)),P.MP_BASE_COLOR)
    output(wire(film,n("ComponentMask",-800,-322,r=False,g=False,b=False,a=True)),P.MP_ROUGHNESS)
    output(call(n,-803,32,3,"return normalize(float3(.88*A.xy+.45*B.xy,A.z));",
                A=(grain,"RGB"),B=(scar,"RGB")),P.MP_NORMAL)
    output(call(n,-805,419,1,"return saturate(.32+.68*V);",V=(orm,"R")),P.MP_AMBIENT_OCCLUSION)
    output(n("Constant",-795,714,r=.273),P.MP_SPECULAR)
    return save(m)


def check(mat,name,leaf=False):
    if not mat or mat.get_name()!=name:raise RuntimeError("Incorrect alpine binding "+name)
    pins=[P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_SPECULAR,P.MP_AMBIENT_OCCLUSION]
    if name=="M_Ice":pins.append(P.MP_WORLD_POSITION_OFFSET)
    if leaf:
        pins.extend([P.MP_OPACITY_MASK,P.MP_SUBSURFACE_COLOR])
        if not mat.get_editor_property("two_sided"):raise RuntimeError("One-sided canopy "+name)
    for pin in pins:
        if not E.get_material_property_input_node(mat,pin):raise RuntimeError(f"Disconnected {name} {pin}")
    if E.get_material_property_input_node(mat,P.MP_EMISSIVE_COLOR):raise RuntimeError("Luminous surface "+name)
    u.log("AlpineMaterials "+name+" PASS")


def apply(project,keys,masters,vines,repair,load,ridge,timber):
    if vines!=aerie_light.LEAVES:raise RuntimeError("Wrong canopy atlas")
    scans=import_scans(project,keys,repair,load,folder="Alpine")
    if repair:
        alpine_surfaces.snow(scans,ridge)
        ice(scans)
        rail(timber)
        aerie_light.worn_oak(load("Imported/Surfaces/Crossing/PaneOpacity"),timber)
    for key,(folder,source,name,grain,strength,code) in FITTINGS.items():
        path=f"Imported/{folder}/{key}/{key}"
        mesh=load(path+"/StaticMeshes/"+key)
        if repair:
            mat=build(key,name,load,code,strength,source=load(path+"/Materials/"+source),
                      metal=0.,grain=grain,specular=.275)
            mat.set_editor_property("two_sided",True)
            E.recompile_material(mat)
            L.save_loaded_asset(mat,False)
            mesh.set_material(0,mat)
            L.save_loaded_asset(mesh,False)
        if mesh.get_material(0).get_name()!=name:raise RuntimeError("Incorrect mesh slot "+key)
    for name in masters:check(load("Imported/Surfaces/"+name),name)
    for key in vines:
        mesh=load(f"Imported/Aerie/{key}/{key}/StaticMeshes/{key}")
        if repair:
            mesh.set_material(0,aerie_light.fronds(key))
            L.save_loaded_asset(mesh,False)
        check(mesh.get_material(0),"M_Bower_"+key,True)
