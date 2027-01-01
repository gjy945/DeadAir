"""Stormstone fragments above the second waterfall and the old grab rail."""
from math import cos,sin
import unreal as u
from surfaces import L,P,graph,output,save
from strand_light import call
from stillness import trio
from shore_finish import finish


def finish_detail(scans,iron):
    m,n=graph("M_GeyserRail" if iron else "M_Stormstone")
    uv=n("TextureCoordinate",-3820,-669,u_tiling=1.77 if iron else .68,v_tiling=3.21 if iron else .82)
    main,bump,mask=trio(n,scans,"Enamel" if iron else "Cinder",uv,-3320,-1345)
    vein,grain,orm=trio(n,scans,"Flake" if iron else "Shingle",uv,-3320,-179)
    coat=call(n,-2114,-978,1,"return smoothstep(.32,.81,.79*(1.-O.r)+.41*M.g+.26*G.y);",
              O=orm,M=mask,G=grain)
    if iron:
        colour=call(n,-1476,-1025,4,"""float pits=lerp(A.g,B.g,K);
return float4(lerp(D*.55,E*.38,K),clamp(.13+.52*pits+.15*K,.23,.81));""",
            K=coat,A=mask,B=orm,D=main,E=vein)
        output(call(n,-805,649,1,"return saturate(.16+.49*M.b-.21*K);",K=coat,M=mask),P.MP_METALLIC)
    else:
        colour=call(n,-1476,-1025,4,"""float3 ore=lerp(D*float3(.28,.38,.55),E*.29,K*.38);
return float4(ore,clamp(.136+.31*A.g+.15*B.g-.088*K,.16,.68));""",
            K=coat,A=mask,B=orm,D=main,E=vein)
    normal=call(n,-1438,-375,3,"return normalize(float3(G.xy*.82+K*.42*N.xy,max(.38,G.z)));",
                G=bump,K=coat,N=grain)
    ao=call(n,-1357,50,1,"return lerp(A.r,min(A.r,B.r),K);",K=coat,A=mask,B=orm)
    finish(n,colour,normal,ao,.39)
    return save(m)


def apply(repair,scans,load):
    if repair:
        finish_detail(scans,False)
        finish_detail(scans,True)
    ore,iron=[load("Imported/Surfaces/M_"+k) for k in ("Stormstone","GeyserRail")]
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L027"):raise RuntimeError("Missing thermal map")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    marker="CalderaMount"
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(marker):actors.destroy_actor(a)
        model=load("Imported/Desert/CreekStone/CreekStone/StaticMeshes/CreekStone")
        box=model.get_bounding_box()
        width=max(box.max.x-box.min.x,box.max.y-box.min.y)
        for i,(x,y,size) in enumerate(((-53,4,53),(-30,34,28),(42,-7,52),(11,-46,47),
                                      (12,17,41),(-33,-27,42),(37,38,32),(-3,61,25),(-8,-13,56))):
            yaw=(i*137+32)%360
            theta=yaw*.01745329252
            k=size/width
            dx=.5*(box.max.x+box.min.x)*k
            dy=.5*(box.max.y+box.min.y)*k
            at=u.Vector(6245.+x-cos(theta)*dx+sin(theta)*dy,45.+y-sin(theta)*dx-cos(theta)*dy,
                        1900.-(box.min.z+.21*(box.max.z-box.min.z))*k)
            actor=actors.spawn_actor_from_object(model,at,u.Rotator(yaw=yaw))
            key="RillFlake"+str(i)
            actor.set_actor_label(key)
            actor.set_editor_property("tags",[u.Name(key),u.Name(marker)])
            c=actor.static_mesh_component
            c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_collision_profile_name("NoCollision")
            c.set_material(0,ore)
            actor.set_actor_scale3d(u.Vector(k,k,k))
            actor.set_actor_enable_collision(False)
        lamp=actors.spawn_actor_from_class(u.PointLight,u.Vector(6245.,45.,1932.))
        lamp.set_actor_label("RillGlow")
        lamp.set_editor_property("tags",[u.Name("RillGlow"),u.Name(marker)])
        c=lamp.get_component_by_class(u.PointLightComponent)
        c.set_mobility(u.ComponentMobility.MOVABLE)
        c.set_editor_property("intensity_units",u.LightUnits.LUMENS)
        c.set_light_color(u.LinearColor(.36,.68,1.,1.))
        c.set_intensity(0.)
        c.set_attenuation_radius(480.)
        c.set_cast_shadows(True)
        c.set_editor_property("volumetric_scattering_intensity",.84)
    scene=actors.get_all_level_actors()
    for k in ("RillGrip","RillNeedle"):
        handle,=[a for a in scene if a.actor_has_tag(k)]
        c=handle.static_mesh_component
        if repair:
            handle.modify();c.modify();c.set_material(0,iron)
        if c.get_material(0)!=iron:raise RuntimeError("Unbound metal "+k)
    for i in range(9):
        rock,=[a for a in scene if a.actor_has_tag("RillFlake"+str(i))]
        mid,half=rock.get_actor_bounds(False)
        if (abs(mid.x-6245.)>88. or abs(mid.y-45.)>88. or mid.z+half.z<1901. or
            rock.get_actor_enable_collision() or rock.static_mesh_component.get_material(0)!=ore):
            raise RuntimeError(f"Rock {i} out of seat {mid} {half}")
    light,=[a for a in scene if a.actor_has_tag("RillGlow")]
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L027")
    u.log("Caldera storm PASS nine loose pieces, two grab surfaces, one discharge light")
