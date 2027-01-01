"""Level 63. The last trellis sheds real leaf silhouettes over the piers."""
import unreal as u
from surfaces import E,L,P,graph,wire,output,save
from strand_light import call,SC,SN,SM

MARK="LooseCanopy63"
FOLIAGE=("M_LooseLeaf","M_CopperLeaf")


def trio(n,scans,label,uv,x,y):
    def sample(i,suffix,kind):
        t=n("TextureSample",x,y+i*362,texture=scans[label+suffix],sampler_type=kind,
            sampler_source=u.SamplerSourceMode.SSM_WRAP_WORLD_GROUP_SETTINGS)
        return wire(uv,t,"UVs"),"RGB"
    return sample(0,"Color",SC),sample(1,"NormalDX",SN),sample(2,"Masks",SM)


def leaf(scans,variant):
    m,n=graph(FOLIAGE[variant])
    m.set_editor_property("two_sided",True)
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_MASKED)
    m.set_editor_property("opacity_mask_clip_value",.292)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE)
    # The atlas has eight separate leaves. Sample the same cut on every map
    # and leave two or more texels of transparent space outside the stem.
    uv=n("TextureCoordinate",-2740,-175)
    rect=("float4(.157,.009,.186,.396)","float4(.670,.008,.162,.418)")[variant]
    window=call(n,-2450,-188,2,"float4 R="+rect+";return R.xy+R.zw*V;",V=uv)
    color,bump,orm=trio(n,scans,"Flutter",window,-2040,-842)
    edge=wire(window,n("TextureSample",-2040,358,texture=scans["FlutterCutout"],sampler_type=SM),"UVs")
    output(edge,P.MP_OPACITY_MASK,"R")
    pigment=("float3(1.24,1.07,.83)","float3(1.46,.87,.71)")[variant]
    tint=call(n,-1060,-849,3,"return C*"+pigment+";",C=color)
    output(tint,P.MP_BASE_COLOR)
    output(call(n,-785,-429,3,"return C*float3(.71,.51,.234);",C=tint),P.MP_SUBSURFACE_COLOR)
    output(bump[0],P.MP_NORMAL,"RGB")
    output(call(n,-919,176,1,"return .287+.56*R.g;",R=orm),P.MP_ROUGHNESS)
    output(orm[0],P.MP_AMBIENT_OCCLUSION,"R")
    output(n("Constant",-483,319,r=.224),P.MP_SPECULAR)
    # Offset along the card's own normal. The midrib stays rigid and the two
    # edges fold differently, even while the whole leaf banks in a crosswind.
    bend=call(n,-831,675,3,"""float edge=2.*V.x-1.;
float a=V.y*3.141593;
return N*(1.66*edge*edge*sin(a)+1.26*sin(a*1.48)+.87*edge*sin(7.8*T+5.8*V.y));""",
              V=uv,N=n("VertexNormalWS",-1489,970),T=n("Time",-1495,1292))
    output(bend,P.MP_WORLD_POSITION_OFFSET)
    return save(m)


def seat(scans):
    m,n=graph("M_BenchSlat")
    pos=n("WorldPosition",-3500,-943)
    grain=call(n,-2920,-1158,2,"return float2(.0081*W.y+.00084*W.z,.0112*W.x+.0104*W.z);",W=pos)
    ground=call(n,-2960,313,2,"return float2(.0059*W.x-.001*W.y,.0077*W.y+.0055*W.z);",W=pos)
    sun,n1,r1=trio(n,scans,"Seat",grain,-2485,-1571)
    shade,n2,r2=trio(n,scans,"Shade",ground,-2485,-402)
    debris,n3,r3=trio(n,scans,"Fallen",ground,-2460,781)
    # Both benches sit on round timber landings, at 0 and 1000 cm.
    layer=call(n,-1650,-727,3,"""float h=W.z-1000.*step(500.,W.z);
float rot=1.-smoothstep(3.,23.,h);
float touch=smoothstep(24.,42.,h)*(1.-smoothstep(53.,69.,h));
float b=saturate(.32+rot*.41+.38*(D.g-.49)+.33*(A.r-.67)-.2*touch);
return float3(b,rot*.41,touch);""",W=pos,A=r1,D=r3)
    output(call(n,-844,-711,3,"""float3 c=lerp(A*float3(.46,.38,.281),B*.71,X.x);
return lerp(c,C*.59,X.y)*(1.+.18*X.z);""",A=sun,B=shade,C=debris,X=layer),P.MP_BASE_COLOR)
    output(call(n,-848,-192,3,"return normalize(lerp(lerp(A,B,X.x*.72),C,X.y));",
                A=n1,B=n2,C=n3,X=layer),P.MP_NORMAL)
    output(call(n,-871,215,1,"return clamp(.29+.61*lerp(A.g,B.g,X.x)+.14*X.y-.16*X.z,.33,.86);",
                A=r1,B=r2,X=layer),P.MP_ROUGHNESS)
    output(call(n,-802,513,1,"return lerp(lerp(A.r,B.r,X.x),C.r,X.y);",
                A=r1,B=r2,C=r3,X=layer),P.MP_AMBIENT_OCCLUSION)
    output(n("Constant",-599,850,r=.247),P.MP_SPECULAR)
    return save(m)


def apply(repair,scans,load):
    if repair:
        seat(scans)
        for index in range(2):leaf(scans,index)
    foliage=[load("Imported/Surfaces/"+key) for key in FOLIAGE]
    timber=load("Imported/Surfaces/M_BenchSlat")
    for mat in [timber,*foliage]:
        pins=[P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION]
        if mat in foliage:pins.extend([P.MP_OPACITY_MASK,P.MP_SUBSURFACE_COLOR,P.MP_WORLD_POSITION_OFFSET])
        for pin in pins:
            if not E.get_material_property_input_node(mat,pin):raise RuntimeError("Unconnected "+mat.get_name())
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L063"):raise RuntimeError("Missing windward pier")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    labels={f"AirLoose{i}_{k}":(i+k)%2 for i in range(3) for k in range(13)}
    if repair:
        for actor in actors.get_all_level_actors():
            if actor.actor_has_tag(MARK):actors.destroy_actor(actor)
        card=L.load_asset("/Engine/BasicShapes/Plane")
        for index,(tag,variant) in enumerate(labels.items()):
            at=u.Vector(11606,7.*(index%13)-42.,1269.+3.*(index//13))
            a=actors.spawn_actor_from_object(card,at)
            a.set_actor_label(tag)
            a.set_editor_property("tags",[u.Name(tag),u.Name(MARK)])
            c=a.static_mesh_component
            c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_collision_profile_name("NoCollision")
            c.set_material(0,foliage[variant])
            a.set_actor_enable_collision(False)
            a.set_actor_scale3d(u.Vector(.14,.29,1.))
            a.set_actor_hidden_in_game(True)
    benches=set()
    for a in actors.get_all_level_actors():
        tag=str(a.tags[0]) if a.tags else ""
        if a.actor_has_tag(MARK):
            c=a.static_mesh_component
            if c.get_editor_property("mobility")!=u.ComponentMobility.MOVABLE or a.get_actor_enable_collision():
                raise RuntimeError("Leaf collision or mobility "+tag)
            if c.get_material(0)!=foliage[labels.pop(tag)]:raise RuntimeError("Wrong leaf "+tag)
        if tag in ("AirRest","AirListen"):
            c=a.static_mesh_component
            if repair:
                a.modify();c.modify()
                c.set_material(0,timber)
            if c.get_material(0)!=timber:raise RuntimeError("Incorrect slats "+tag)
            benches.add(tag)
    if labels or len(benches)!=2:raise RuntimeError("Incomplete canopy or resting places")
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L063")
    u.log("Three piers, 39 drifting leaves and two benches PASS")
