"""Level 8. A real inspection ladder and metalwork on the sump lift."""
import unreal as u
from surfaces import E,L,P,graph,output,save
from strand_light import call
from stillness import trio
from shore_finish import finish
from furrow_finish import atlas


def new_metal(scans,rungs):
    m,n=graph("M_Fissure"+("Rungs" if rungs else "Ledge"))
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    grain=n("TextureCoordinate",-4880,-653,u_tiling=4.2 if rungs else 7.1,v_tiling=3.6 if rungs else 1.1)
    c,b,a=trio(n,scans,"Rust" if rungs else "Step",grain,-3450,-710)
    if rungs:
        albedo,d,arm=atlas(n,"ReachLadder","extension_ladder","Culvert","0")
        coat=call(n,-1290,-1403,4,"""float pit=saturate(.22+.62*(1.-R.r)+.13*(1.-A.r));
float3 paint=lerp(A*float3(.87,.91,.92),C*.78,pit);
return float4(paint,clamp(.09+.34*R.g+.46*M.g+.05*pit,.21,.78));""",
                  A=(albedo,"RGB"),R=(arm,"RGB"),M=a,C=c)
        bump=call(n,-1137,-439,3,"return normalize(float3(N.xy+.37*G.xy,max(.43,N.z)));",N=(d,"RGB"),G=b)
        ao=call(n,-940,92,1,"return R.r*(.42+.58*A.r);",R=(arm,"RGB"),A=a)
        output(call(n,-919,488,1,"return saturate(.16+.65*R.b+.09*A.b);",R=(arm,"RGB"),A=a),P.MP_METALLIC)
    else:
        coat=call(n,-1272,-1115,4,"return float4(C*float3(.56,.52,.48),.16+.49*M.g);",M=a,C=c)
        bump=call(n,-1145,-407,3,"return normalize(B);",B=b)
        ao=call(n,-936,81,1,"return .1+.9*M.r;",M=a)
        output(call(n,-925,540,1,"return .33+.39*M.b;",M=a),P.MP_METALLIC)
    finish(n,coat,bump,ao,.37)
    save(m)


def apply(repair,scans,load):
    if repair:
        for key in (True,False):new_metal(scans,key)
    rail,iron=[load("Imported/Surfaces/M_Fissure"+k) for k in ("Rungs","Ledge")]
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L008"):raise RuntimeError("Missing Level 8")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag("PitLadder"):actors.destroy_actor(a)
        model=load("Imported/Culvert/ReachLadder/ReachLadder/StaticMeshes/ReachLadder")
        box=model.get_bounding_box()
        if not 365.<box.max.x-box.min.x<366.:raise RuntimeError("Reach ladder span")
        at=u.Vector(8446.-.5*(box.max.x+box.min.x),476.-.5*(box.max.y+box.min.y),-6399.-box.min.z)
        rack=actors.spawn_actor_from_object(model,at)
        rack.set_actor_label("PitLadder")
        rack.set_editor_property("tags",[u.Name("PitLadder")])
        rack.static_mesh_component.set_mobility(u.ComponentMobility.MOVABLE)
        rack.set_actor_location(at,False,True)
        # The moving mesh must not knock a diver off the intact boards.
        # Runtime handles input and walkability on separate channels.
        rack.static_mesh_component.set_collision_profile_name("NoCollision")
    count=0
    for a in actors.get_all_level_actors():
        if not any(a.actor_has_tag(tag) for tag in ("PitLadder","PitRail","PitSill","PitSpindle")):continue
        mat=rail if a.actor_has_tag("PitLadder") else iron
        c=a.static_mesh_component
        if repair:
            a.modify();c.modify();c.set_material(0,mat)
        if c.get_material(0)!=mat:raise RuntimeError("Missing cave metal")
        count+=1
    if count!=4:raise RuntimeError(f"Cave fittings {count}")
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L008")
    u.log("Fissure survey PASS 365.7 cm ladder and three lift fittings")
