"""L036 and L046. Keep lens sight lines, belt motion and dune collision intact."""
from hashlib import sha256
import json
import unreal as u
import surfaces as s
import pipework_finish
import erg_surfaces
from scan_finish import build
from strand_light import call, image, sample, SC, SN, SM
from surfaces import E, L, P, output, save, wire

GROUP=s.FOLDER+"/Crossing"
# Keep the original tile/ceiling/metal UV scale. Let the real scans break
# up longer patterns from repeated wheeled luggage, rainfall and footfall.
LAYERS={
    "ConcourseStone":(.91,.115,0.,78.,"""
float aisle=min(abs(P.y+38.*sin(P.x*.0053)),abs(P.x-7270.));
float tread=1.-smoothstep(61.,323.,aisle+84.*(Wear-.5)+69.*(Patch-.45));
float turn=abs(length((P.xy-float2(1140.,0.))*float2(1.46,.79))-835.);
tread=max(tread,.8*(1.-smoothstep(51.,229.,turn+42.*Patch)));
float wet=smoothstep(.43,.88,Patch*.74+Wear*.44);
float wash=.69+.30*Patch+.093*Wear+.083*tread-.16*wet;
float3 hue=lerp(Diffuse,grey*float3(1.10,1.035,.925),.28);
return float4(hue*wash,clamp(.25+.235*ORM.g+.13*Wear-.12*tread-.14*wet,.159,.62));"""),
    "RampConcrete":(1.1,.24,0.,165.,"""
float2 q=P.xy-float2(13320.,0.);
if(P.y < -2100.) q=P.xy-float2(12890.,-4220.);
else if(P.y > 2100.) q=P.xy-float2(12600.,4230.);
float2 cut=(P.xy+float2(201.,72.))/487.;
float2 span=max(float2(.0001,.0001),fwidth(cut));
float2 seams=(1.-smoothstep(.001,.003+span,abs(frac(cut+.5)-.5)))*saturate(.006/span);
float wheel=abs(abs(q.y+19.*sin(q.x*.004))-365.);
float skid=(1.-smoothstep(11.,67.,wheel))*smoothstep(-800.,980.,q.x)*(1.-smoothstep(3500.,4900.,q.x));
float fuel=1.-smoothstep(189.,634.,length(q*float2(.53,1.))+159.*(Patch-.52));
float wet=smoothstep(.49,.995,.56*Patch+.59*Wear+.14*fuel);
float3 coat=lerp(Diffuse,grey*float3(1.,.994,.957),.68);
coat*=.71+.359*Patch+.14*Wear-.29*wet-.25*fuel-.19*skid-.34*max(seams.x,seams.y);
return float4(coat,.486+.25*ORM.g-.29*wet-.079*fuel);"""),
    "Soffit":(.93,.18,0.,113.,"""
float soak=smoothstep(.48,.9,1.-Patch+.22*Wear);
float3 dust=lerp(float3(.92,.93,.94),float3(.81,.699,.578),soak*.65);
return float4(Diffuse*dust*(.92+.13*Wear),.53+.21*ORM.g+.13*Wear);"""),
    "BoardingRails":(.74,.13,.76,39.,"""
float printWear=smoothstep(.33,.89,.65*Patch+.43*Wear);
return float4(lerp(Diffuse,grey*float3(.834,.914,.958),.55)*(.71+.36*printWear),
              .224+.188*ORM.g+.19*Wear-.14*printWear);"""),
    "SkybridgeOak":(1.03,.18,0.,68.,"""
float centre=1.-smoothstep(59.,199.,abs(P.y)+39.*(Patch-.5));
return float4(Diffuse*float3(.90,.84,.76)*(.68+.42*Patch+.144*centre),
              .493+.216*ORM.g+.131*Wear-.191*centre);"""),
    "Cladding":(.88,.15,.36,80.,"""
float rain=smoothstep(.31,.85,Patch*.7+.44*Wear);
return float4(lerp(Diffuse,grey*float3(.879,.917,.918),.37)*(.82+.13*Patch-.22*rain),
              .438+.231*ORM.g-.14*rain+.153*Wear);"""),
    "TerminalPlaster":(1.12,.26,0.,131.,"""
float base=1.-smoothstep(11.,140.,P.z+32.*Patch);
return float4(Diffuse*float3(.958,.908,.821)*(.78+.25*Patch-.245*base),.56+.24*ORM.g+.103*Wear);"""),
}

FINISH={
    "StairPan":(.76,.094,.72,.397,"Rail/metal_plate_02","""
float lane=smoothstep(.18,.79,Patch+.22*Wear);
return float4(lerp(Diffuse,grey*float3(.92,.963,.985),.31)*(.77+.34*lane),
              .23+.22*ORM.g+.15*Wear-.128*lane);"""),
    "CreekStone":(1.07,.35,0.,.195,"SandRock/rock","""
float dust=smoothstep(.29,.77,.68*Patch+.56*Wear);
float3 rock=lerp(Diffuse,grey*float3(1.19,.85,.57),.63);
return float4(rock*(.46+.274*dust)+float3(.05,.032,.012)*dust,.657+.156*ORM.g+.164*Wear);"""),
    "Flysheet":(.92,.23,0.,.228,"Canvas/denim_fabric_05","""
float crust=smoothstep(.48,.94,.72*Wear+.53*Patch);
return float4(lerp(Diffuse*float3(.96,.85,.72),grey*float3(1.29,1.08,.757),.31+.42*crust)
              *(.71+.28*Patch+.14*Wear),.535+.236*ORM.g+.192*Wear);"""),
}


def import_scans(project,keys,repair,load,folder="Crossing",mip_sizes=None,*,source_folder=None):
    root=project/"Scans"/(source_folder or folder)
    group=s.FOLDER+"/"+folder
    tag=folder+"SHA256"
    sources=json.loads((root/"sources.json").read_text(encoding="utf8"))
    textures={}
    for name in keys:
        src=root/(name+".jpg")
        digest=sha256(src.read_bytes()).hexdigest()
        if digest!=sources[src.name]["sha256"]:
            raise RuntimeError("Unverified surface "+name)
        path=group+"/"+name
        size=(mip_sizes or {}).get(name)
        color=name.endswith("Color")
        kind=(u.TextureCompressionSettings.TC_DEFAULT if color else u.TextureCompressionSettings.TC_NORMALMAP
              if name.endswith("NormalDX") else u.TextureCompressionSettings.TC_MASKS)
        if repair and (not L.does_asset_exist(path) or L.get_metadata_tag(L.load_asset(path),tag)!=digest):
            task=u.AssetImportTask()
            for key,value in (("filename",str(src)),("destination_path",group),("replace_existing",True),
                              ("automated",True),("save",True)):
                task.set_editor_property(key,value)
            u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
            tex=L.load_asset(path)
            if not tex:raise RuntimeError("Import failed for "+name)
            tex.set_editor_property("compression_settings",kind)
            tex.set_editor_property("flip_green_channel",False)
            tex.set_editor_property("srgb",color)
            L.set_metadata_tag(tex,tag,digest)
            L.save_loaded_asset(tex,False)
        tex=textures[name]=load("Imported/Surfaces/"+folder+"/"+name)
        if size:
            # A non-power-of-two photograph can lose its mip chain on import.
            # Build each aligned channel at the same size, retaining the file.
            opts=dict(power_of_two_mode=u.TexturePowerOfTwoSetting.RESIZE_TO_SPECIFIC_RESOLUTION,
                      resize_during_build_x=size,resize_during_build_y=size,
                      mip_gen_settings=u.TextureMipGenSettings.TMGS_FROM_TEXTURE_GROUP,
                      compression_settings=kind,flip_green_channel=False,srgb=color)
            if repair and any(tex.get_editor_property(k)!=v for k,v in opts.items()):
                for k,v in opts.items():tex.set_editor_property(k,v)
                L.save_loaded_asset(tex,False)
            if any(tex.get_editor_property(k)!=v for k,v in opts.items()):
                raise RuntimeError("Incorrect mip settings "+name)
        if (tex.get_editor_property("compression_settings")!=kind or tex.get_editor_property("srgb")!=color
            or tex.get_editor_property("flip_green_channel") or L.get_metadata_tag(tex,tag)!=digest):
            raise RuntimeError("Incorrect texture import "+name)
        u.log(folder+"Source "+name+" PASS")
    return textures


def glass(scans):
    m,n=s.graph("M_ConcourseGlass",GROUP)
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("two_sided",False)
    m.set_editor_property("translucency_lighting_mode",u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    m.set_editor_property("screen_space_reflections",True)
    pos=n("WorldPosition",-2974,182)
    uv=call(n,-2546,124,2,"return float2((Pos.x+.93*Pos.y)/270.,-Pos.z/240.);",Pos=pos)
    marks=image(n,-2104,63,scans["PaneOpacity"],uv,SM)
    bump=image(n,-2093,594,scans["PaneNormalDX"],uv,SN)
    soil=call(n,-1552,70,1,"""
float sill=Pos.x>8420.?594.:(Pos.x<2900.?378.:500.);
float grime=1.-smoothstep(2.,52.,abs(Pos.z-sill));
return saturate((.96+.34*grime)*D+.235*grime);""",Pos=pos,D=(marks,"R"))
    edge=n("Fresnel",-1274,-372,exponent=4.,base_reflect_fraction=.031)
    output(call(n,-698,-584,3,"return lerp(float3(.079,.145,.15),float3(.37,.318,.216),Dust);",Dust=soil),P.MP_BASE_COLOR)
    output(call(n,-693,-330,1,"return clamp(.036+.305*Dust+.266*F,.04,.58);",F=edge,Dust=soil),P.MP_OPACITY)
    output(call(n,-703,-45,1,"return .093+.443*D;",D=soil),P.MP_ROUGHNESS)
    output(call(n,-699,290,3,"return normalize(float3(N.xy*.044,1.));",N=(bump,"RGB")),P.MP_NORMAL)
    output(n("Constant",-577,516,r=.48),P.MP_SPECULAR)
    save(m)


def tread(label,scans):
    # Local UVs ride with each moving plate. Fade subpixel grooves into
    # their average instead of producing moiré down the length of the belt.
    m,n=s.graph(label,GROUP)
    uv=n("TextureCoordinate",-3217,841)
    q=call(n,-2887,611,2,"return U*float2(1.38,.57);",U=uv)
    albedo=sample(n,-2527,-962,"Rail/metal_plate_02",q,SC)
    rough=sample(n,-2530,-493,"Rail/metal_plate_02-arm",q,SM)
    normal=sample(n,-2520,-50,"Rail/metal_plate_02-n",q,SN)
    dust=image(n,-2508,426,scans["PaneOpacity"],q,SM)
    shape=call(n,-1850,741,3,"""
float phase=UV.x*127.;
float fade=1.-smoothstep(.18,.56,fwidth(phase));
float bevel=sin(6.283185*phase)*fade;
float channel=.5-.5*cos(6.283185*phase)*fade;
float edge=1.-smoothstep(.009,.017,abs(UV.x-.5)-.44);
return float3(bevel,channel,edge);""",UV=uv)
    stripe=n("Constant",-1570,-697,r=1. if label=="M_AttentionTread" else 0.)
    paint=call(n,-1146,-681,3,"""
float trim=1.-smoothstep(.006,.016,abs(abs(UV.x-.5)-.452));
float end=max(trim,Mark*(1.-smoothstep(.018,.027,abs(UV.y-.06))));
float luma=dot(Base,float3(.21,.715,.075));
float3 steel=lerp(Base,luma*float3(.86,.94,1.),.41)*(.31+.69*Groove.y);
float3 amber=float3(.735,.367,.046)*(.53+.61*luma)*(.61+.39*Groove.y);
return lerp(steel,amber,end*saturate(1.11-.86*Dust))*(.72+.28*Groove.z);""",
               Base=(albedo,"RGB"),Mark=stripe,UV=uv,Groove=shape,Dust=(dust,"R"))
    output(paint,P.MP_BASE_COLOR)
    output(call(n,-890,-213,1,"return .231+.218*R+.19*D+.135*(1.-G.y);",R=(rough,"G"),D=(dust,"R"),G=shape),P.MP_ROUGHNESS)
    output(call(n,-901,109,3,"return normalize(float3(N.xy*.44+float2(G.x*.58,0.),1.));",N=(normal,"RGB"),G=shape),P.MP_NORMAL)
    output(rough,P.MP_AMBIENT_OCCLUSION,"R")
    output(n("Constant",-693,576,r=.63),P.MP_METALLIC)
    output(n("Constant",-683,785,r=.37),P.MP_SPECULAR)
    save(m)


def marble(load):
    # The weathered marble drum was authored without an ORM. Keep the
    # quarry's photos, and use a limestone scan for pores and packed sand.
    src=load("Imported/Desert/Drum/Drum/Materials/weathered_marble_drum")
    m,n=s.graph("M_SaltRim")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    uv=n("TextureCoordinate",-2702,-68)
    q=n("TextureCoordinate",-2694,617,u_tiling=3.42,v_tiling=2.35)
    colour=image(n,-2214,-910,E.get_material_instance_texture_parameter_value(src,"BaseColorTexture"),uv,SC)
    normal=image(n,-2214,-499,E.get_material_instance_texture_parameter_value(src,"NormalTexture"),uv,SN)
    limestone=sample(n,-2100,25,"SandRock/rock",q,SC)
    pore=sample(n,-2100,451,"SandRock/rock-n",q,SN)
    arm=sample(n,-2100,897,"SandRock/rock-arm",q,SM)
    output(call(n,-1106,-774,3,"""
float grade=smoothstep(.09,.58,dot(S,float3(.39,.49,.12)));
return lerp(M*float3(.58,.50,.406),S*.58,.19+.34*(1.-grade))*(.65+.35*A);""",
                M=(colour,"RGB"),S=(limestone,"RGB"),A=(arm,"R")),P.MP_BASE_COLOR)
    output(call(n,-1008,-318,3,"return normalize(float3(N.xy*.92+B.xy*.331,N.z));",
                N=(normal,"RGB"),B=(pore,"RGB")),P.MP_NORMAL)
    output(call(n,-912,209,1,"return .538+.298*R;",R=(arm,"G")),P.MP_ROUGHNESS)
    output(arm,P.MP_AMBIENT_OCCLUSION,"R")
    output(n("Constant",-720,536,r=.215),P.MP_SPECULAR)
    return save(m)


def check(mat,label):
    if not mat or mat.get_name()!=label:raise RuntimeError("Wrong binding "+label)
    for pin in (P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_SPECULAR,
                P.MP_OPACITY if label=="M_ConcourseGlass" else P.MP_AMBIENT_OCCLUSION):
        if not E.get_material_property_input_node(mat,pin):raise RuntimeError(f"Disconnected {label} {pin}")
    if E.get_material_property_input_node(mat,P.MP_EMISSIVE_COLOR):
        raise RuntimeError("Unexpected emission "+label)
    u.log("CrossingMaterials "+label+" PASS")


def formation(key,root,slots,repair,load,wadi):
    mesh=load(root+"/StaticMeshes/"+key)
    if len(mesh.get_editor_property("static_materials"))!=len(slots):
        raise RuntimeError("Sandstone slot count changed for "+key)
    if repair:
        erg_surfaces.sandstone(mesh,key,[load(root+"/Materials/"+name) for name in slots],wadi)
        L.save_loaded_asset(mesh,False)
    for i,_ in enumerate(slots):
        label=f"M_Strata_{key}_{i}"
        mat=mesh.get_material(i)
        if not mat.get_editor_property("two_sided"):raise RuntimeError("Open rock backface "+label)
        check(mat,label)


def apply(project,terminal,instances,keys,masters,props,repair,load,wadi):
    scans=import_scans(project,keys,repair,load)
    pipework_finish.apply(terminal,instances,repair,load,layers=LAYERS,chapter="Crossing")
    if repair:
        glass(scans)
        for label in masters[1:]:tread(label,scans)
        erg_surfaces.sand(load("Imported/Surfaces/Wear/dirty_carpet"),scans,wadi)
    for name in masters:
        check(load("Imported/Surfaces/Crossing/"+name),name)
    for name in ("M_Sandbar","M_Eroded"):
        check(load("Imported/Surfaces/"+name),name)
    params=set(map(str,E.get_vector_parameter_names(load("Imported/Surfaces/M_Sandbar"))))
    if not {"SeepA","SeepB","SeepC"}<=params:raise RuntimeError("Wet sand parameters "+str(params))
    u.log("Wet sand uniforms PASS")
    for key,(group,instance,label) in props.items():
        root=f"Imported/{group}/{key}/{key}"
        mesh=load(root+"/StaticMeshes/"+key)
        if repair:
            if key=="Drum":
                finish=marble(load)
            else:
                a,b,metal,glint,grain,code=FINISH[key]
                finish=build(key,label,load,code,(a,b),metal=metal,grain=grain,
                             source=load(root+"/Materials/"+instance),specular=glint)
            mesh.set_material(0,finish)
            L.save_loaded_asset(mesh,False)
        check(mesh.get_material(0),label)
