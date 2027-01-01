"""Level 23. Flowing water under the existing stone arches."""
import unreal as u
from surfaces import L, P, graph, output, save
from strand_light import call, image, SN


def falling():
    m,n=graph("M_CrownRain")
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("two_sided",True)
    m.set_editor_property("translucency_lighting_mode",u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    m.set_editor_property("screen_space_reflections",True)
    wave=L.load_asset("/Game/Imported/Strand/Ripples/waternormals")
    pos=n("WorldPosition",-3200,-460)
    clock=n("Time",-3100,460)
    # Both faces move down in world space. Thin rivulets fan out into
    # spray near the ground. Use the same sea normal as the sluice.
    one=call(n,-2660,-795,2,"""float2 p=P.yz*.01;
return float2(p.x*1.94+.028*sin(.6*T+1.13*p.y),p.y*.18+.93*T);""",P=pos,T=clock)
    two=call(n,-2630,78,2,"return P.yz*float2(.041,.0033)+T*float2(.022,1.69);",P=pos,T=clock)
    streak=image(n,-2020,-840,wave,one,SN)
    fleck=image(n,-2020,-62,wave,two,SN)
    rain=call(n,-1470,-549,4,"""float2 p=P.yz*.01;
float rim=abs(abs(p.x)-15.5);
float edge=1.-smoothstep(.91,1.25,rim+.061*A.x+.032*B.y);
float spray=1.-smoothstep(19.01,19.48,p.y-.22*B.x-.15*A.y);
float column=smoothstep(-.27,.34,.66*A.r+.35*B.g+.17*sin(33.*p.x+.83*A.y+.06*T));
float foam=saturate(spray*.78+.24*abs(B.x-A.y));
return float4((.24+.52*column+.11*foam)*edge,foam,column,edge);""",
        A=(streak,"RGB"),B=(fleck,"RGB"),P=pos,T=clock)
    output(call(n,-822,-825,3,"""return lerp(float3(.07,.121,.104),float3(.6,.69,.64),.24+.49*R.y+.19*R.z);""",R=rain),P.MP_BASE_COLOR)
    output(call(n,-622,-325,3,"return normalize(float3(.19*A.y+.13*B.x,.72*A.x+.34*B.y,1.));",
        A=(streak,"RGB"),B=(fleck,"RGB")),P.MP_NORMAL)
    output(call(n,-709,54,1,"return .12+.29*R.y+.08*R.z;",R=rain),P.MP_ROUGHNESS)
    output(call(n,-747,387,1,"return R.x;",R=rain),P.MP_OPACITY)
    return save(m)


def apply(repair,load):
    if repair:falling()
    rain=load("Imported/Surfaces/M_CrownRain")
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L023"):raise RuntimeError("Missing crown map")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    keys=("BudVeilA","BudVeilB")
    if repair:
        for a in actors.get_all_level_actors():
            if any(a.actor_has_tag(k) for k in keys):actors.destroy_actor(a)
        plane=L.load_asset("/Engine/BasicShapes/Plane")
        for side,key in zip((-1,1),keys):
            sheet=actors.spawn_actor_from_object(plane,u.Vector(5918.,side*1550.,2047.),u.Rotator(pitch=90.))
            sheet.set_actor_label(key)
            sheet.set_editor_property("tags",[u.Name(key)])
            c=sheet.static_mesh_component
            c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_cast_shadow(False)
            c.set_collision_profile_name("NoCollision")
            c.set_material(0,rain)
            sheet.set_actor_enable_collision(False)
            sheet.set_actor_scale3d(u.Vector(3.02,2.53,1.))
        if not levels.save_current_level():raise RuntimeError("Cannot save upper garden")
    for side,key in zip((-1,1),keys):
        sheet,=[a for a in actors.get_all_level_actors() if a.actor_has_tag(key)]
        c=sheet.static_mesh_component
        mid,half=sheet.get_actor_bounds(False)
        if (c.get_material(0)!=rain or sheet.get_actor_enable_collision() or abs(mid.y-1550.*side)>1. or
                half.x>4. or abs(half.y-126.5)>3. or abs(half.z-151.)>3.):
            raise RuntimeError(f"Wet arch mounting {key} {mid} {half}")
    u.log("Crown rain PASS twin archways, no pawn or use collision")
