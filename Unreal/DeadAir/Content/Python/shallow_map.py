"""L048. Atlas space on moving gear, world metres over the tidal flat."""
from hashlib import sha256
import json
import unreal as u
from surfaces import E,L,P,graph,wire,output,save
from strand_light import call,dial,sea
import strand
from shore_finish import finish
from stillness import trio
from furrow_finish import atlas

STAMP="GravelBar48"
TOOLS={"Boat":("Strand","Skiff","rowboat0","Hull",8.4),
       "Oar":("Strand","Skiff","rowboat0","Hull",7.1),
       "Drum":("Diving","GasFloat","drum0","Clasp",2.92),
       "Wheel":("Culvert","ValveDrum","boiler0","Stem",4.3)}


def beach(scans):
    # Image footprints of 30, 3, 1.87 and 2 m. The long wash track
    # breaks up close-range sand repeats without scrolling under the tide.
    m,n=graph("M_ShallowsBeach")
    pos=n("WorldPosition",-5490,-850)
    up=wire(n("VertexNormalWS",-5260,2310),n("VertexInterpolator",-4560,2250))
    def layer(key,x,y,code):
        uv=call(n,-4800,y,2,"float3 p=P.xyz*.01;"+code,P=pos)
        return trio(n,scans,key,uv,x,y)
    wash=layer("Wash",-4240,-2690,"return float2(dot(p.xy,float2(.93,.36)),dot(p.xy,float2(-.36,.93)))/30.;")
    tide=layer("Tide",-3931,-1442,"return (p.xy+float2(.22*sin(.36*p.y),.21*p.z))/3.;")
    sand=layer("Salt",-3604,-281,"return float2(p.x-.18*p.z,p.y+.22*p.z)/1.87;")
    bank=layer("Bank",-3290,888,"return float2(p.x-.41*p.z,.81*p.y+.56*p.z)*.5;")
    cliff=layer("Reef",-2934,2028,"return float2(p.x+.73*p.y,.36*p.y-p.z)*.48;")
    mask=call(n,-2281,-1820,4,"""float h=P.z*.01;
float s=h-.17*(M.r-.7)-.37*(L.g-.42)-.09*(G.r-.67);
float wet=max(1.-smoothstep(-.03,.235,s-Level),.75*(1.-smoothstep(.08,.91,s)));
float grit=smoothstep(.52,.76,.49+1.15*(L.g-.34)+.51*(M.g-.26)+.33*(1.-G.r));
float ledge=max(1.-smoothstep(.58,.946,abs(Up.z)),smoothstep(4.,8.6,h+L.g));
float ridge=1.-smoothstep(.05,.42,abs(s-.85));
return float4(wet,(.26+.65*ridge)*grit,ledge,smoothstep(.12,.52,L.g));""",
              P=pos,M=wash[2],L=wash[0],G=bank[2],Level=dial(n,"SeaLevel",-2840),Up=up)
    def mix(index,y,tail):
        return call(n,-1500,y,3,"""float3 sand=lerp(A,B,saturate(.18+.55*F.x+.26*F.w));
float3 c=lerp(lerp(sand,C,F.y),D,F.z);
"""+tail,A=tide[index],B=sand[index],C=bank[index],D=cliff[index],F=mask,L=wash[index])
    c=mix(0,-1528,"""float3 swash=clamp(.72+L*.69,.64,1.29);
return c*swash*lerp(float3(.82,.77,.72),float3(.36,.34,.31),F.x)*(1.-.32*F.z);""")
    nr=mix(1,-391,"return normalize(float3(c.xy*(.87-.21*F.x)+L.xy*.28,max(.62,c.z)));")
    arm=mix(2,742,"return float3(c.r*(.87+.13*L.r),c.g,L.g);")
    coat=call(n,-870,-1049,4,"""float dry=clamp(.31+.51*M.g+.12*M.b,.55,.94);
float gloss=clamp(.132+.27*M.g+.17*F.y+.14*F.z,.16,.58);
return float4(C,lerp(dry,gloss,F.x));""",M=arm,C=c,F=mask)
    finish(n,coat,nr,call(n,-793,619,1,"return A.r;",A=arm),.34)
    return save(m)


def rock(scans):
    m,n=graph("M_ShallowsCrust")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    pos=n("WorldPosition",-4850,-832)
    sample=call(n,-4307,-746,2,"return float2(P.x+.48*P.y,.78*P.y-.62*P.z)/203.;",P=pos)
    detail=call(n,-4356,512,2,"return float2(P.y-.73*P.x+.24*P.z,P.z-.6*P.x)/178.;",P=pos)
    a,b,c=trio(n,scans,"Reef",sample,-3571,-1224)
    x,y,z=trio(n,scans,"Rack",detail,-3041,218)
    coat=call(n,-2041,-1038,4,"""float damp=1.-smoothstep(-.11,.88,P.z*.01-.34*B.r);
float barnacle=saturate((1.-D.r)*1.21+.52*B.g+.08);
float3 rind=lerp(A,B,barnacle*.52)*lerp(float3(.64,.60,.52),float3(.235,.282,.247),damp);
return float4(rind,lerp(.51+.34*C.g,.12+.32*D.g,damp));""",A=a,B=x,C=c,D=z,P=pos)
    norm=call(n,-1683,13,3,"return normalize(float3(N.xy*.86+B.xy*.41,max(.67,N.z)));",N=b,B=y)
    occ=call(n,-1181,630,1,"return A.r*(.69+.31*B.r);",A=c,B=z)
    finish(n,coat,norm,occ,.317)
    return save(m)


def hardware(scans,key):
    group,model,stem,detail,scale=TOOLS[key]
    m,n=graph("M_Shallows"+key)
    base,normal,arm=atlas(n,model,stem,group)
    uv=n("TextureCoordinate",-4689,-849,u_tiling=scale,v_tiling=scale)
    a,b,c=trio(n,scans,detail,uv,-3599,-836)
    timber=detail=="Hull"
    metal=key=="Wheel"
    coat=call(n,-1924,-2130,4,"""float luma=dot(D,float3(.27,.59,.14));
float edge=saturate(.22+1.88*(.68-R.r)+.66*(luma-.39));
float gloss=clamp(.21+.53*M.g+.16*R.g,.18,.89);
""" + ("""float3 grain=lerp(C,C*float3(.89,.914,.975),.44)*(.77+.51*luma);
return float4(grain*(.89+.19*R.r),clamp(gloss-.13*edge,.26,.84));""" if timber else
"""float3 flake=lerp(C*.83,D*.71,saturate(edge*.72+.061));
return float4(flake,lerp(gloss,.49+.38*R.g,edge));""" if metal else
"""float3 paint=lerp(C*.81,D*.54,.56*edge);
return float4(paint,clamp(gloss-.19*R.r,.21,.83));"""),
              C=(base,"RGB"),D=a,M=(arm,"RGB"),R=c)
    bump=call(n,-1412,-924,3,"return normalize(float3(N.xy*.88+A.xy*.51,max(.66,N.z)));",N=(normal,"RGB"),A=b)
    ao=call(n,-1077,-350,1,"return M.r*(.84+.16*B.r);",M=(arm,"RGB"),B=c)
    finish(n,coat,bump,ao,.292 if timber else .344)
    output(arm,P.MP_METALLIC,"B")
    return save(m)


def rowing(project,repair,keys):
    # Match the rowlocks in the stored launch. The glTF exporter and
    # Interchange change Y handedness between Blender and Unreal.
    folder=project/"Scans/Shallows"
    catalog=json.loads((folder/"sources.json").read_text(encoding="utf8"))
    editor=u.get_editor_subsystem(u.StaticMeshEditorSubsystem)
    parts={}
    for name in keys:
        source=folder/(name+".glb")
        spec=catalog[source.name]
        if sha256(source.read_bytes()).hexdigest()!=spec["sha256"]:raise RuntimeError("Damaged launch "+name)
        dest="/Game/Imported/Shallows"
        path=f"{dest}/{name}/StaticMeshes/{name}"
        if repair:
            job=u.AssetImportTask()
            for k,v in dict(filename=str(source),destination_path=dest,automated=True,
                            save=True,replace_existing=True).items():
                job.set_editor_property(k,v)
            u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([job])
        part=L.load_asset(path)
        if not part or len(part.static_materials)!=1:raise RuntimeError("Missing boat part "+name)
        ns=editor.get_nanite_settings(part)
        if repair and (ns.enabled or part.get_num_triangles(0)!=spec["triangles"]):
            ns.set_editor_property("enabled",False)
            ns.set_editor_property("fallback_target",u.NaniteFallbackTarget.PERCENT_TRIANGLES)
            ns.set_editor_property("fallback_percent_triangles",1.)
            ns.set_editor_property("fallback_relative_error",0.)
            editor.set_nanite_settings(part,ns,True)
            L.save_loaded_asset(part,False)
        if part.get_num_triangles(0)!=spec["triangles"]:raise RuntimeError("Loss of hull geometry "+name)
        box=part.get_bounding_box()
        if name!="LaunchHull" and (abs(box.min.y+147.603)>.05 or abs(box.max.y-60.265)>.05):
            raise RuntimeError("Rowlock drift "+name)
        u.log(f"Shallows geometry {name} {part.get_num_triangles(0)} triangles")
        parts[name]=part
    return parts


def seat_rocks(actors,repair):
    # A scaled cliff can overhang a steep slope even when its origin is
    # below ground. Seat outer headland rocks using the downhill edge of
    # their footprint. Never move a surveyed offshore obstacle.
    fixed=0
    for a in actors.get_all_level_actors():
        for c in a.get_components_by_class(u.InstancedStaticMeshComponent):
            if not c.static_mesh or c.static_mesh.get_name()!="GreyCrag":continue
            for i in range(c.get_instance_count()):
                tr=c.get_instance_transform(i,world_space=True)
                x,y,z=tr.translation.x*.01,tr.translation.y*.01,tr.translation.z*.01
                if abs(x)<109. or abs(x)>174. or not -49.01<y<13.01:continue
                reach=min(2.8,1.6*tr.scale3d.x)
                ground=min(strand.height(x+dx,y+dy) for dx in (-reach,0.,reach) for dy in (-reach,0.,reach))
                foot=min(strand.height(x,y)-2.,ground-.64)
                if repair and z>foot+.015:
                    a.modify();c.modify()
                    tr.translation=u.Vector(x*100.,y*100.,foot*100.)
                    if not c.update_instance_transform(i,tr,world_space=True,mark_render_state_dirty=True,teleport=True):
                        raise RuntimeError("Shore rock seating")
                if c.get_instance_transform(i,world_space=True).translation.z>foot*100.+1.6:
                    raise RuntimeError("Overhanging sea cliff")
                fixed+=1
    if fixed!=48:raise RuntimeError("Cliff survey "+str(fixed))
    u.log("Shallows shore PASS 48 shelf rock footings")


def apply(project,repair,scans,load,keys):
    parts=rowing(project,repair,keys)
    if repair:
        sea(load("Imported/Sets/Afterglow/sky"),load("Imported/Strand/Ripples/waternormals"))
        beach(scans)
        rock(scans)
        for key in TOOLS:hardware(scans,key)
    mats={k:load("Imported/Surfaces/M_Shallows"+k) for k in ("Beach","Crust",*TOOLS)}
    for mat in mats.values():
        for pin in (P.MP_BASE_COLOR,P.MP_ROUGHNESS,P.MP_NORMAL,P.MP_AMBIENT_OCCLUSION):
            if not E.get_material_property_input_node(mat,pin):raise RuntimeError(mat.get_name())
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L048"):raise RuntimeError("Missing beach")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    seat_rocks(actors,repair)
    extra={"SurfPort":("PortOar","Oar",(7968.996,-156.726,109.991),(1.,1.,1.)),
           "SurfStarboard":("StarboardOar","Oar",(7831.004,-156.726,109.991),(1.,1.,1.)),
           "SurfBank":("LavaReef","Crust",(11150.,10800.,-134.37),(4.30,4.68,1.)),
           "SurfDrumEast":("GasFloat","Drum",(11991.,10800.,-38.),(1.,1.,1.)),
           "SurfDrumWest":("GasFloat","Drum",(10309.,10800.,-38.),(1.,1.,1.))}
    for key in ("GasFloat","LavaReef"):
        parts[key]=load(f"Imported/Diving/{key}/{key}/StaticMeshes/{key}")
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(STAMP):actors.destroy_actor(a)
        for tag,(mesh,label,pos,scale) in extra.items():
            a=actors.spawn_actor_from_object(parts[mesh],u.Vector(*pos))
            a.set_actor_label("Shallows_"+tag)
            a.set_editor_property("tags",[u.Name(tag),u.Name(STAMP)])
            c=a.static_mesh_component
            if tag!="SurfBank":c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_collision_profile_name("NoCollision")
            a.set_actor_enable_collision(False)
            a.set_actor_scale3d(u.Vector(*scale))
            a.set_actor_location(u.Vector(*pos),False,True)
    titles={"SurfFlat":"Beach","SurfBoat":"Boat","SurfCapstan":"Wheel","SurfBrake1":"Wheel","SurfBrake-1":"Wheel",
            **{k:row[1] for k,row in extra.items()}}
    count=dict.fromkeys(titles,0)
    reefs=0
    for a in actors.get_all_level_actors():
        if not a.tags:continue
        tag=str(a.tags[0])
        label=titles.get(tag)
        if tag.startswith("SurfRock"):
            reefs+=1
            label="Crust"
        elif label:count[tag]+=1
        if not label:continue
        c=a.get_component_by_class(u.StaticMeshComponent)
        if repair:
            a.modify()
            c.modify()
            if tag=="SurfBoat":c.set_static_mesh(parts["LaunchHull"])
            c.set_material(0,mats[label])
        if c.get_material(0)!=mats[label]:raise RuntimeError("Shore finish "+tag)
        if tag=="SurfBoat" and (c.static_mesh!=parts["LaunchHull"] or not a.get_actor_enable_collision()):
            raise RuntimeError("Boarding hull")
        if tag in extra:
            if c.static_mesh!=parts[extra[tag][0]] or a.get_actor_enable_collision():raise RuntimeError("Moving shore gear "+tag)
            if tag!="SurfBank" and c.get_editor_property("mobility")!=u.ComponentMobility.MOVABLE:
                raise RuntimeError("Anchored rowlock "+tag)
    if reefs!=16 or set(count.values())!={1}:raise RuntimeError(f"Beach names {reefs} {count}")
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save beach")
    u.log("Shallows survey PASS 16 crags, five launch fittings, two rowlocks, two drums and a gravel bar")
