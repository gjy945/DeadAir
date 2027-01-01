"""Level 115. Keep the reading room, the stacks and the scorched bay local to this map."""
import unreal as u
from surfaces import E,P,graph,wire,output,save
from strand_light import call
from stillness import trio
from shore_finish import finish

# Original archive box materials, not names of shared parent assets.
BAYS={"Linoleum":"Intake","BayFloor":"Stack","Apron":"Freight","Acoustic":"Ceiling",
      "SmokePaint":"Fire","Brine":"Fire","Limewash":"Wash","Chalk":"Wash",
      "Poured":"Coping","Rail":"Iron","Oxide":"Iron"}
# Photographic repeat in metres. The second take breaks up the main scan
# only where the stack rails run, the paint is missing or the feed has burnt.
SKINS={"Intake":("Resilient",1.99,"Buffer",2.,.86,.29),
       "Stack":("Screed",3.,"Mark",2.,1.58,.16),
       "Freight":("Mark",2.,"Screed",3.,1.33,.26),
       "Ceiling":("Ceiling",2.,"Marl",1.8,1.87,.37),
       "Fire":("Soot",1.15,"Lath",1.85,.99,.32),
       "Wash":("Marl",1.8,"Lath",1.85,1.68,.3),
       "Coping":("Soot",1.15,"Marl",1.8,1.48,.33),
       "Iron":("Paint",2.2,"Scale",2.,.8,.15)}


def print_surface(scans,label):
    first,a,second,b,gain,matte=SKINS[label]
    m,n=graph("M_Folio"+label)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    pos=n("WorldPosition",-5032,-1170)
    face=wire(n("VertexNormalWS",-5072,-593),n("VertexInterpolator",-4740,-606))
    uv=call(n,-4390,-1180,2,"""float3 v=abs(N);
return .01*(v.z>.59?P.xy:float2(v.x>v.y?P.y:P.x,-P.z));""",N=face,P=pos)
    one=call(n,-4050,-1540,2,"return UV/"+str(a)+";",UV=uv)
    two=call(n,-4050,-123,2,"return (UV+float2(.67,-.89))/"+str(b)+";",UV=uv)
    main,bump,mask=trio(n,scans,first,one,-3630,-1893)
    wear,grain,orm=trio(n,scans,second,two,-3630,-455)
    # UV-independent attenuation near the trolley and the actual damaged span.
    age=call(n,-2770,571,3,"""float3 p=P*.01;
float dust=saturate((.44-X.r)*1.68+.38*(1.-M.r)+.48*D.g);
float bay=1.-smoothstep(.8,5.67,length((p.xy-float2(26.82,-2.43))*float2(1.,.83)));
float skirt=1.-smoothstep(-.06,.47,p.z+X.r*.13);
float feet=1.-smoothstep(.42,1.66,abs(p.y-.35+.48*D.r));
float rail=(1.-smoothstep(.014,.28,abs(abs(p.y)-1.01)))*smoothstep(7.1,9.,p.x)*(1.-smoothstep(15.,17.2,p.x));
return float3(saturate(dust+.33*skirt),saturate(bay*(.77+.29*dust)),saturate(rail+.45*feet));""",
             P=pos,X=orm,M=mask,D=wear)
    blend={"Intake":"saturate(.27+.37*T.z+.14*T.x)",
           "Stack":"saturate(.07+.27*T.x+.36*T.z)",
           "Freight":"saturate(.22+.32*T.x+.23*T.y+.21*T.z)",
           "Fire":"smoothstep(.19,.8,T.x)*.59",
           "Iron":"smoothstep(.01,.63,T.x+.41*(1.-A.r))"}.get(label,".51*smoothstep(.21,.79,T.x)")
    mix=call(n,-2300,-775,1,"return "+blend+";",T=age,A=mask)
    dish={"Intake":"c=lerp(c*float3(.78,.88,1.),gray*float3(.97,.946,.851),.63);",
          "Fire":"c=lerp(c,gray*float3(.74,.7,.64),.65)*(1.-.69*T.y);",
          "Freight":"c*=float3(.79,.78,.75)*(1.-.63*T.y);",
          "Iron":"c=lerp(c*float3(.74,.95,1.),gray*float3(.68,.74,.79),.75-.48*K);",
          "Stack":"c=lerp(c,gray*float3(.89,.91,.96),.38);"
          }.get(label,"c=lerp(c,gray*float3(.94,.96,.94),.66);")
    coat=call(n,-1606,-841,4,"""float3 c=lerp(D,X,K);
float gray=dot(c,float3(.2126,.7152,.0722));
"""+dish+"""
float gloss=lerp(A.g,B.g,K)*.57+""" +str(matte)+"""+.061*T.x-.088*T.z;
return float4(clamp(c*"""+str(gain)+"""*(1.-.19*T.x),.009,.764),clamp(gloss,.185,.92));""",
              D=main,X=wear,K=mix,A=mask,B=orm,T=age)
    if label=="Iron":output(call(n,-1310,887,1,"return saturate(.48+.28*A.b-.45*K);",A=mask,K=mix),P.MP_METALLIC)
    normal=call(n,-1531,56,3,"""float3 b=lerp(A,B,K);
return normalize(float3(b.xy*.76,max(.43,b.z)));""",A=bump,B=grain,K=mix)
    ao=call(n,-1411,437,1,"return saturate(lerp(A.r,B.r,K)*(1.-.16*T.x));",A=mask,B=orm,T=age,K=mix)
    finish(n,coat,normal,ao,.39)
    return save(m)


def apply(repair,scans,load):
    if repair:
        for label in SKINS:print_surface(scans,label)
    mats={k:load("Imported/Surfaces/M_Folio"+k) for k in SKINS}
    for value in mats.values():
        for pin in (P.MP_NORMAL,P.MP_BASE_COLOR,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION):
            if not E.get_material_property_input_node(value,pin):raise RuntimeError(value.get_name())
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L115"):raise RuntimeError("Missing archive")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    scene=actors.get_all_level_actors()
    if repair:
        for obj in scene:
            if obj.actor_has_tag("FileLeader"):actors.destroy_actor(obj)
        source,=[a for a in scene if a.actor_has_tag("FileTakeL")]
        mesh=source.static_mesh_component.get_editor_property("static_mesh")
        # Spare cassette lies flat on the near corner of the transfer desk.
        leader=actors.spawn_actor_from_object(mesh,u.Vector(3411.,-67.,97.9),u.Rotator(yaw=68.))
        leader.set_actor_label("FileLeader")
        leader.set_editor_property("tags",[u.Name("FileLeader")])
        leader.static_mesh_component.set_mobility(u.ComponentMobility.MOVABLE)
        leader.set_actor_scale3d(u.Vector(1.04,1.04,1.04))
        leader.set_actor_enable_collision(False)
        scene=actors.get_all_level_actors()
    spare,=[a for a in scene if a.actor_has_tag("FileLeader")]
    if spare.get_actor_enable_collision():raise RuntimeError("Spare snag")
    index={m.get_name():k for k,m in mats.items()}
    count=dict.fromkeys(mats,0)
    for actor in scene:
        for comp in actor.get_components_by_class(u.StaticMeshComponent):
            for slot in range(comp.get_num_materials()):
                mat=comp.get_material(slot)
                if not mat:continue
                name=mat.get_name()
                label=index.get(name)
                if not label and name.startswith("MI_"):label=BAYS.get(name.split("_")[1])
                if not label:continue
                if repair:
                    actor.modify();comp.modify();comp.set_material(slot,mats[label])
                if comp.get_material(slot)!=mats[label]:raise RuntimeError("Unbound "+name)
                count[label]+=1
    if not all(count.values()):raise RuntimeError("Missing reading room surfaces "+str(count))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save archive")
    u.log("Folio check PASS loose leader, typed finishes "+str(count))
