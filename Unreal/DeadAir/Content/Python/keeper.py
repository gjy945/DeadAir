"""Level 97. Wet basalt, sailor's slate, tower render, ship decking and the clock."""
from hashlib import sha256
import json
import unreal as u
import skerry
from surfaces import E,L,P,graph,output,save
from strand_light import call
from stillness import trio
from shore_finish import finish
from furrow_finish import atlas

STAMP="KeeperSetting97"
GRAVES=("RoundGrave","GableGrave","SplitSlab","StoneCross","Ledger")


def begin(label):
    m,n=graph("M_Keeper"+label)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def island(scans):
    m,n=begin("Island")
    pos=n("WorldPosition",-5350,-560)
    def layer(key,x,y,code):
        uv=call(n,-4780,y,2,"float3 p=P.xyz*.01;"+code,P=pos)
        return trio(n,scans,key,uv,x,y)
    # The macro scans are actual 90 m and 20 m survey patches. On the
    # ground they break up the smaller rock faces and washed gravel.
    loose=layer("Ground",-4146,-2475,"return p.xy/88.;")
    tide=layer("Seaweed",-3687,-1173,"return (p.xy+float2(-.24,.6)*p.z)/19.5;")
    grit=layer("Scree",-3319,-31,"return (p.xy+float2(.19,-.23)*p.z)*.51;")
    stone=layer("Shale",-2920,1261,"return float2(p.y-.23*p.z,p.x+.53*p.z)*.49;")
    cover=call(n,-2360,-1756,4,"""float3 p=P.xyz*.01;
float swale=dot(A,float3(.22,.67,.11));
float stain=saturate(1.6*(S.g-.24)+.43*(1.-M.r));
float salt=1.-smoothstep(.29,2.19,p.z-.75*stain);
float grass=smoothstep(.016,.09,A.g-A.r+.033*stain);
float wet=saturate(.88*salt+.49*stain+.19*(1.-M.g));
return float4(grass,wet,salt,saturate(.44+1.4*(swale-.17)+.18*S.r));""",
               P=pos,A=loose[0],S=tide[0],M=tide[2])
    def mix(j,y,code):
        return call(n,-1517,y,3,"""float3 r=lerp(D,C,.39+.56*F.w);
float3 hill=lerp(r,lerp(A,C,.51),F.x*.91);
float3 s=lerp(hill,lerp(B,D,.63),F.z);
"""+code,F=cover,A=loose[j],B=tide[j],C=grit[j],D=stone[j])
    albedo=mix(0,-1292,"return s*(.67+.84*B+.56*A)*lerp(float3(.72,.736,.662),float3(.34,.384,.37),F.y);")
    nr=mix(1,-263,"return normalize(float3(s.xy*1.09+B.xy*.25,max(.65,s.z)));")
    mask=mix(2,672,"return float3(s.r*(.74+.26*B.r),clamp(lerp(.38+.56*s.g,.14+.34*s.g,F.y),.19,.91),0.);")
    coat=call(n,-811,-697,4,"return float4(A,M.g);",A=albedo,M=mask)
    finish(n,coat,nr,call(n,-781,721,1,"return M.r;",M=mask),.294)
    return save(m)


def grave(scans):
    m,n=begin("Marker")
    # All five carved variants share the same original stone atlas.
    base,bump,arm=atlas(n,"StoneCross","gravestones_lod0","Beacon")
    p=n("WorldPosition",-4569,-612)
    uv=call(n,-4106,-809,2,"return float2(P.x+.56*P.y,-P.z)/203.;",P=p)
    shade=call(n,-4072,553,2,"return float2(P.y-.6*P.x,-P.z)/281.;",P=p)
    a,b,c=trio(n,scans,"Cross",uv,-3432,-923)
    x,y,z=trio(n,scans,"Garden",shade,-2960,386)
    coat=call(n,-1782,-2169,4,"""float grime=smoothstep(.11,.62,1.-M.r+.86*(R.g-.39)+.21*L.g);
float mottled=saturate(.68*grime+.26*(1.-W.g));
float3 coat=lerp(C*.83,lerp(L,A,.54)*.69,mottled);
return float4(coat,clamp(lerp(.32+.54*M.g,.28+.42*R.g,grime),.29,.87));""",
              C=(base,"RGB"),M=(arm,"RGB"),L=a,A=x,R=c,W=z)
    normal=call(n,-1789,-893,3,"return normalize(float3(N.xy+.42*B.xy+.21*G.xy,max(.57,N.z)));",
                N=(bump,"RGB"),B=b,G=y)
    ao=call(n,-1042,261,1,"return A.r*(.71+.22*M.r+.07*S.r);",A=(arm,"RGB"),M=c,S=z)
    finish(n,coat,normal,ao,.301)
    return save(m)


def plaster(scans):
    m,n=begin("Tower")
    p=n("WorldPosition",-4881,-822)
    # Project around the masonry cylinder. Both circumferences end on
    # integer tile boundaries so the back of the lantern has no zipper.
    uv=call(n,-4210,-981,2,"return float2(atan2(P.y,P.x)*3.97887358,-P.z/180.);",P=p)
    tide=call(n,-4318,329,2,"return float2(atan2(P.y,P.x)*1.59154943,-P.z/681.);",P=p)
    a,b,c=trio(n,scans,"Watch",uv,-3283,-1363)
    x,y,z=trio(n,scans,"Salt",tide,-3000,149)
    coat=call(n,-1693,-948,4,"""float h=P.z*.01;
float low=1.-smoothstep(6.4,10.2,h);
float rain=saturate(1.84*(.49-R.g)+.59*(1.-M.r)+.27*low);
float3 render=A*float3(.917,.879,.808)*(.94+.36*B.g);
return float4(lerp(render,B*.361,rain*.68),clamp(.43+.46*M.g-.23*rain,.26,.89));""",
              A=a,B=x,M=c,R=z,P=p)
    normal=call(n,-1488,-144,3,"return normalize(float3(A.xy*.68+B.xy*.28,max(.78,A.z)));",A=b,B=y)
    occ=call(n,-1081,591,1,"return M.r*(.81+.19*R.r);",M=c,R=z)
    finish(n,coat,normal,occ,.283)
    return save(m)


def hull(scans,deck):
    m,n=begin("Deck" if deck else "Sides")
    m.set_editor_property("two_sided",True)
    uv=n("TextureCoordinate",-4719,-1844)
    pos=n("WorldPosition",-4626,7)
    salt=call(n,-4146,18,2,"return float2(P.y+.31*P.x,P.z+.14*P.x)/267.;",P=pos)
    a,b,c=trio(n,scans,"Deck" if deck else "Beam",uv,-3714,-1799)
    x,y,z=trio(n,scans,"Salt",salt,-3254,3)
    coat=call(n,-2087,-1287,4,"""float spray=1.-smoothstep(.6,3.37,P.z*.01);
float seep=saturate(.73*(1.-R.r)+.73*(.73-S.g)+.68*spray+.26*B.g);
float3 stain=lerp(A,A*float3(.45,.51,.55),seep);
return float4(stain*.76,clamp(lerp(.39+.46*R.g,.148+.31*S.g,seep),.17,.89));""",A=a,B=x,R=c,S=z,P=pos)
    bump=call(n,-1858,-317,3,"return normalize(float3(N.xy+.16*D.xy,max(.63,N.z)));",N=b,D=y)
    ao=call(n,-1362,466,1,"return M.r*(.8+.2*R.r);",M=c,R=z)
    finish(n,coat,bump,ao,.309)
    return save(m)


def field_take(project,repair,load):
    folder=project/"Scans/Keeper"
    name="WatchBell.wav"
    meta=json.loads((folder/"sources.json").read_text(encoding="utf8"))[name]
    if sha256((folder/name).read_bytes()).hexdigest()!=meta["sha256"]:raise RuntimeError("Clock recording")
    if repair:
        task=u.AssetImportTask()
        for k,v in dict(filename=str(folder/name),destination_path="/Game/Imported/Audio",
                        automated=True,save=True,replace_existing=True).items():
            task.set_editor_property(k,v)
        u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    wave=load("Imported/Audio/WatchBell")
    if wave.get_editor_property("looping") or abs(wave.get_editor_property("duration")-16.486)>.01:
        raise RuntimeError("Clock duration")
    u.log("Keeper clock PASS CC0 field take 16.486 seconds")


def install(actors,load):
    for a in actors.get_all_level_actors():
        if a.actor_has_tag(STAMP):actors.destroy_actor(a)
    def item(k,group,tag,x,y,z,yaw,scale):
        model=load(f"Imported/{group}/{k}/{k}/StaticMeshes/{k}")
        box=model.get_bounding_box()
        at=u.Vector(x,y,z-box.min.z*scale)
        a=actors.spawn_actor_from_object(model,at)
        a.set_actor_label("Keeper_"+tag)
        a.set_editor_property("tags",[u.Name(tag),u.Name(STAMP)])
        c=a.static_mesh_component
        if tag=="CapeClock":c.set_mobility(u.ComponentMobility.MOVABLE)
        c.set_collision_profile_name("BlockAll")
        a.set_actor_enable_collision(True)
        a.set_actor_scale3d(u.Vector(scale,scale,scale))
        a.set_actor_location_and_rotation(at,u.Rotator(yaw=yaw),False,True)
        return z+(box.max.z-box.min.z)*scale
    def shelf(x,y,roll,scale,tag):
        return item("SaltCask","Strand",tag,x,y,100.*skerry.height(x*.01,y*.01)-5.,roll,scale)
    top=shelf(-2212.,1943.,13.,1.09,"KeeperCask")
    item("DeskClock","Dispatch","CapeClock",-2212.,1937.,top,171.,1.54)
    step=shelf(-2137.,1952.,-27.,.78,"KeeperStand")
    item("SignalLamp","Strand","KeeperOil",-2137.,1952.,step,24.,1.31)
    lamp=actors.spawn_actor_from_class(u.PointLight,u.Vector(-2152.,1938.,step+26.))
    lamp.set_actor_label("Keeper_Lantern")
    lamp.set_editor_property("tags",[u.Name("KeeperLantern"),u.Name(STAMP)])
    c=lamp.get_component_by_class(u.PointLightComponent)
    c.set_mobility(u.ComponentMobility.MOVABLE)
    c.set_editor_property("intensity_units",u.LightUnits.LUMENS)
    c.set_light_color(u.LinearColor(1.,.516,.24,1.))
    c.set_intensity(197.)
    c.set_attenuation_radius(546.)
    c.set_cast_shadows(True)
    c.set_editor_property("volumetric_scattering_intensity",.68)


def apply(project,repair,scans,load):
    field_take(project,repair,load)
    if repair:
        island(scans)
        grave(scans)
        plaster(scans)
        hull(scans,True)
        hull(scans,False)
    mats={k:load("Imported/Surfaces/M_Keeper"+k) for k in ("Island","Marker","Tower","Deck","Sides")}
    for mat in mats.values():
        for pin in (P.MP_BASE_COLOR,P.MP_ROUGHNESS,P.MP_NORMAL,P.MP_AMBIENT_OCCLUSION):
            if not E.get_material_property_input_node(mat,pin):raise RuntimeError(mat.get_name())
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L097"):raise RuntimeError("Missing beacon")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    if repair:install(actors,load)
    count=dict.fromkeys(mats,0)
    clock=0
    for a in actors.get_all_level_actors():
        for c in a.get_components_by_class(u.StaticMeshComponent):
            if not c.static_mesh:continue
            key=c.static_mesh.get_name()
            if a.actor_has_tag("CapeClock"):
                if key!="DeskClock" or c.get_editor_property("mobility")!=u.ComponentMobility.MOVABLE or not a.get_actor_enable_collision():
                    raise RuntimeError("Clock reach")
                clock+=1
            if key not in (*GRAVES,"BlackIsle","WhiteTower","CapeHull"):continue
            for i,slot in enumerate(c.static_mesh.static_materials):
                label=str(slot.get_editor_property("imported_material_slot_name")).lower()
                part=None
                if key=="BlackIsle":part="Island"
                elif key in GRAVES:part="Marker"
                elif key=="WhiteTower" and "render" in label:part="Tower"
                elif key=="CapeHull":
                    if "plankdeck" in label:part="Deck"
                    elif "planksides" in label:part="Sides"
                if not part:continue
                if repair:
                    a.modify();c.modify()
                    c.set_material(i,mats[part])
                if c.get_material(i)!=mats[part]:raise RuntimeError("Lost island surface "+key)
                count[part]+=1
    if clock!=1 or not all(count.values()):raise RuntimeError(f"Tower crew {clock} {count}")
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L097")
    u.log("Keeper survey PASS "+str(count))
