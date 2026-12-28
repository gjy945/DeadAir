"""Level 69. The roads and driving simulation share their alignment in MotorRoute.h."""
import unreal as u


def assemble(spawn,body,box,parts,garage,models,sets,roads,motor,cube,spill,light,hubs):
    kit={**roads,"RimLeft":garage["RimLeft"],"RimRight":garage["RimRight"],"Parked":garage["Sedan"],"Burnt":garage["Burnt"],"Leak":cube}
    count=u.DAMapAuthor.build_motorway(u.get_editor_subsystem(u.UnrealEditorSubsystem).get_editor_world(),kit,spill,[u.Vector(*hub) for hub in hubs])
    if not count:raise RuntimeError("Incomplete motorway: "+str(count))
    u.log(f"Dead Air: road assembly placed {count} instances")
    for name,model in motor.items():
        piece=body(model,(0,0,0),-90,(1.,1.,1.23),name)
        piece.set_actor_enable_collision(False)
    # All three exits exist in the same world. The road number on the
    # dashboard decides which one leads to an occupied telephone booth.
    for i,(x,side) in enumerate(((5892,-1),(6168,1),(6444,-1))):
        # Made from the original scanned telephone and steel cabinet.
        cx=100*x
        for tag,y in (("Phone",895),("Lamp",894)):
            item=body(models[tag],(cx-184,side*y*100,102 if tag=="Phone" else 0),
                      180 if side>0 else 0,(1.3,)*3,"HighwayPhone"+str(i) if tag=="Phone" else None)
            if tag=="Lamp": item.set_actor_enable_collision(False)
        box("Rail",(cx-184,side*89500,51),(85,66,102))
        for off in (-288,295):
            body(models["Barrel"],(cx+off,side*89100,0),23,(1.,)*3)
        for y in (845,865,885,896,906):
            light(cx,side*y*100,550,"Mains",3190,1592,4720 if y<895 else 3460)
        light(cx-170,side*89365,205,"Booth",488,603,3200)
        # The last fire door falls behind the stalled car before dismount.
        tail=box("Shutter",(cx,side*81200,393),(1120,24,786),"RoadTail"+str(i))
        tail.set_actor_hidden_in_game(True)
        tail.set_actor_enable_collision(False)
        box("Shutter",(cx,side*90700,393),(1120,24,786))
        box("Asphalt",(cx,side*86800,-11),(758,11800,21))
        for offset in (-483,483):
            box("Poured",(cx+offset,side*86800,140),(18,11800,280))
        # Real illuminated AM roadside signs and their steel mounting plates.
        box("Rail",(cx-3285,side*692,292),(9,263,107))
        for d in (-78,78):box("Rail",(cx-3286,side*692+d,133),(9,9,266))
        light(cx-3550,side*610,369,"Marker",445,513,4800)
    sky=spawn(u.SkyLight,0,0,370).get_component_by_class(u.SkyLightComponent)
    sky.set_mobility(u.ComponentMobility.MOVABLE)
    sky.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    sky.set_cubemap(sets["Sky"])
    sky.set_light_color(u.LinearColor(.50,.68,.91,1))
    sky.set_intensity(.29)
    moon=spawn(u.DirectionalLight,0,0,3530)
    moon.set_actor_rotation(u.Rotator(roll=0,pitch=-33,yaw=116),False)
    sun=moon.get_component_by_class(u.DirectionalLightComponent)
    sun.set_mobility(u.ComponentMobility.MOVABLE)
    sun.set_editor_property("light_color",u.Color(158,184,226,255))
    sun.set_intensity(.56)
    spawn(u.PlayerStart,0,0,95)
