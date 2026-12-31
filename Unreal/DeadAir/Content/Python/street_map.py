"""Level 9. Keep the six real hinges, search volumes, porch collision and lamplight independent."""
from collections import Counter
from random import Random
import unreal as u
from crossing_finish import import_scans
from exchange_map import pose
from surfaces import L,E,FOLDER,P
from motor_map import BINDINGS
import street_finish

FRONTS={"Boards":166,"Steps":1,"Cladding":49,"Casement":24,"Jamb":6,"Quoin":16,"Gable":6,
        "Roofing":18,"Partition":17,"Passage":6,"Leaf":6}
GROUND={"MI_Asphalt_8980_760":"Crown","MI_Verge_9580_3410":"Bank","MI_Poured_180_196":"Footway"}
BATCH="StreetGarden"
RIG="NightMoth"


def garden():
    """Deterministic patches of wild grass and windfall. Leave the three paths clear."""
    rng=Random(9127)
    grass,twigs,thorns=[],[],[]
    for sign in (-1,1):
        entries=[1980.,4980.] if sign<0 else [3680.,6600.]
        for i in range(116):
            x=rng.uniform(545,7390)
            y=rng.uniform(602,1186)
            if any(abs(x-p)<123 for p in entries):continue
            if sign>0 and x>6240 and y>975:continue
            k=rng.uniform(.42,.94)
            for j in range(1+i%3):
                grass.append(pose(x+rng.uniform(-27,27),sign*y+rng.uniform(-26,26),.4,
                                  (k,k,k*rng.uniform(.37,.79)),rng.randrange(360)))
        for x in ((906,1490,2440,3060,3710,4560,5360,5810,6320,6920) if sign<0
                  else (745,1060,2070,2410,2780,3960,4770,5410,5900,7250)):
            k=rng.uniform(.19,.32)
            thorns.append(pose(x,sign*rng.uniform(772,1110),-.3,(k,k,k*.88),rng.randrange(360)))
        for i in range(65):
            x=rng.uniform(585,7110)
            y=rng.uniform(296,365) if i%4 else rng.uniform(594,1020)
            if 4050<x<4840 and sign>0:continue
            k=rng.uniform(.16,.49)
            twigs.append(pose(x,sign*y,.32 if y<380 else 3.2,(k,k,k*.58),rng.randrange(360)))
    # The cut strip in front of the porch stays thin. Around the drains and
    # under each hedge the grass survives in clumps. No cards facing the eye.
    patches={"Hairgrass":[],"BentGrass":[],"MeadowCut":[]}
    for side in (-1,1):
        paths=(1980.,4980.) if side<0 else (3680.,6600.)
        for i in range(321):
            cx=rng.uniform(580,7250)
            cy=rng.uniform(596,1231) if i%3 else rng.uniform(590,678)
            for j in range(4+i%9):
                x,y=cx+rng.gauss(0,36.),cy+rng.gauss(0,22.)
                if y<=577 or y>=1217 or (side>0 and x>6195 and y>999):continue
                gap=min(abs(x-p)for p in paths)
                if gap<74:continue
                tuft=rng.choice(("BentGrass","MeadowCut","Hairgrass" if cy<682 or gap>194 else "MeadowCut"))
                w=rng.uniform(1.24,2.25)
                h=rng.uniform(.7,1.15)*min(1.,(gap-53.)/105.)
                patches[tuft].append(pose(x,y*side,2.4,(w,w,h),rng.randrange(360)))
    return {"Grass":grass,"Shrub":thorns,"Branches":twigs,**patches}


# A gardener left a barrow and reel at the west end. The east family was
# packing the car. Nothing is placed in the sill, road or either escape lane.
YARD=(
    ("Farm","Barrow",1616,-1063,3,121,.96),
    ("Sets","Hose",1743,-1146,3,22,.84),
    ("Desert","WaterCan",1690,-1067,3,11,1.),
    ("Desert","WaterCan",1664,-1101,3,-18,.93),
    ("City","CurbBin",1564,-766,3,-164,.96),
    ("Sets","Pallet",5494,-1068,3,23,.92),
    ("Strand","FruitBox",5494,-1065,16.95,18,.97),
    ("Strand","CoolBox",5379,-1033,3,3,.76),
    ("Props","Toolbox",5325,-1074,3,22,.95),
    ("City","CurbBin",5567,-743,3,151,.94),
    ("City","CurbBin",5628,-755,3,157,1.),
    ("Sets","Hose",3147,1193,3,21,.91),
    ("Court","BudVase",1634,-1682,115,104,1.),
    ("Court","BudVase",5371,-1916,40,-34,1.),
)


def belongings(actors,repair,stock):
    for index,(group,key,x,y,z,angle,size) in enumerate(YARD):
        label="StreetYard"+str(index)
        mesh=L.load_asset(f"/Game/Imported/{group}/{key}/{key}/StaticMeshes/{key}")
        if not mesh:raise RuntimeError("Missing household prop "+key)
        tr=pose(x,y,z,(size,)*3,angle)
        # The little vases and cans are scenery. The trolley, reel, pallet
        # and bins are large enough to stand on or block a player.
        solid=key not in ("BudVase","Toolbox","WaterCan")
        if repair:
            a=actors.spawn_actor_from_object(mesh,tr.translation)
            a.set_actor_transform(tr,False,True)
            a.static_mesh_component.set_collision_profile_name("BlockAll" if solid else "NoCollision")
            a.set_actor_enable_collision(solid)
            a.set_actor_label(label)
            a.tags=[u.Name(label),u.Name(BATCH)]
        else:a,=[a for a in stock if a.actor_has_tag(label)]
        if (a.static_mesh_component.static_mesh!=mesh or a.get_actor_enable_collision()!=solid or
            (a.get_actor_location()-tr.translation).length()>.15):
            raise RuntimeError("Unsecured household prop "+key)
    u.log("Porch props PASS items="+str(len(YARD)))


def fit(actors,repair):
    stage=u.get_editor_subsystem(u.UnrealEditorSubsystem).get_editor_world()
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(BATCH) or a.actor_has_tag(RIG):actors.destroy_actor(a)
    stock=actors.get_all_level_actors()
    known={a.get_path_name() for a in stock}
    blooms=0
    for key,items in garden().items():
        family="Beacon" if key in ("BentGrass","MeadowCut","Hairgrass") else "Sets"
        mesh=L.load_asset(f"/Game/Imported/{family}/{key}/{key}/StaticMeshes/{key}")
        label=BATCH+key
        if repair:
            if not mesh or u.DAMapAuthor.plant(stage,mesh,None,items,False)!=len(items):
                raise RuntimeError("Cannot set verge foliage "+key)
            a,=[a for a in actors.get_all_level_actors() if a.get_path_name() not in known]
            known.add(a.get_path_name())
            a.set_actor_label(label)
            a.tags=[u.Name(label),u.Name(BATCH)]
        else:a,=[a for a in stock if a.actor_has_tag(label)]
        c=a.get_component_by_class(u.InstancedStaticMeshComponent)
        if c.static_mesh!=mesh or c.get_instance_count()!=len(items) or str(c.get_collision_profile_name())!="NoCollision":
            raise RuntimeError("Unsafe verge planting "+key)
        blooms+=len(items)
    belongings(actors,repair,stock)
    count=0
    for k in ("Imago","ForeL","ForeR","HindL","HindR"):
        mesh=L.load_asset(f"/Game/Imported/Hotel/{k}/{k}/StaticMeshes/{k}")
        if not mesh:raise RuntimeError("Missing moth piece "+k)
        for i,scale in enumerate((.46,.241,.222)):
            tag="StreetWing"+str(i)+k
            if repair:
                item=actors.spawn_actor_from_object(mesh,u.Vector(2310,-210,565))
                item.static_mesh_component.set_mobility(u.ComponentMobility.MOVABLE)
                item.static_mesh_component.set_collision_profile_name("NoCollision")
                item.set_actor_enable_collision(False)
                item.set_actor_scale3d(u.Vector(scale,scale,scale))
                item.set_actor_label(tag)
                item.tags=[u.Name(tag),u.Name(RIG)]
            else:item,=[a for a in stock if a.actor_has_tag(tag)]
            c=item.static_mesh_component
            if (c.mobility!=u.ComponentMobility.MOVABLE or item.get_actor_enable_collision() or c.static_mesh!=mesh
                or abs(item.get_actor_scale3d().x-scale)>.001 or str(item.tags[0])!=tag):
                raise RuntimeError("Incorrect wing rig "+tag)
            count+=1
    u.log(f"Porch garden PASS foliage={blooms} wings={count}")


def lighting(actors,repair):
    # Do not alter the photometric reference used by the other night levels.
    # A pale back light lands behind the houses. The two signal heads retain
    # their original power, cut time and trigger radius.
    spots={"DropWest":1.16,"DropEast":1.16,"ApproachLamp":.91,"LandingLamp":1.12,"GarageLamp":.84}
    mast=sky=moons=0
    for a in actors.get_all_level_actors():
        if isinstance(a,u.SkyLight):
            c=a.get_component_by_class(u.SkyLightComponent)
            if repair:
                a.modify();c.modify()
                c.set_light_color(u.LinearColor(.56,.696,.91,1))
                c.set_intensity(.59)
            sky+=1
        elif isinstance(a,u.DirectionalLight):
            c=a.get_component_by_class(u.DirectionalLightComponent)
            if repair:
                a.modify();c.modify()
                a.set_actor_rotation(u.Rotator(roll=0,pitch=-24,yaw=-137),False)
                c.set_intensity(1.22)
                c.set_editor_property("light_source_angle",3.4)
                c.set_editor_property("volumetric_scattering_intensity",.77)
            moons+=1
        elif a.tags and str(a.tags[0]) in spots:
            c=a.get_component_by_class(u.SpotLightComponent)
            if not c:raise RuntimeError("Missing street spot")
            if repair:
                a.modify();c.modify()
                c.set_editor_property("volumetric_scattering_intensity",spots[str(a.tags[0])])
                c.set_editor_property("cast_volumetric_shadow",True)
                c.set_editor_property("source_radius",10.)
                c.set_editor_property("contact_shadow_length",.061)
            mast+=1
    if (sky,moons,mast)!=(1,1,5):raise RuntimeError("Suburb light count "+str((sky,moons,mast)))
    u.log("Porch lamps PASS 5 sources and lunar fill")


def apply(project,repair,layers,keys):
    scans=import_scans(project,keys,repair,lambda key:L.load_asset("/Game/"+key),"Verge")
    for stem in ("Pits","Blacktop"):
        for plane in ("Color","NormalDX","Masks"):
            key=stem+plane
            scans[key]=L.load_asset(FOLDER+"/Cutting/"+key)
            if not scans[key]:raise RuntimeError("Incomplete road scan "+key)
    if repair:street_finish.build(scans,layers)
    mats={key:L.load_asset(FOLDER+"/M_Verge"+key)for key in layers}
    for key,mat in mats.items():
        props=[P.MP_BASE_COLOR,P.MP_ROUGHNESS,P.MP_NORMAL,P.MP_AMBIENT_OCCLUSION]
        if not mat or not all(E.get_material_property_input_node(mat,k)for k in props):
            raise RuntimeError("Missing material input on "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L009"):raise RuntimeError("Missing L009")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    fit(actors,repair)
    lighting(actors,repair)
    sky=L.load_asset(FOLDER+"/M_VergeOvercast")
    if not sky or not E.get_material_property_input_node(sky,P.MP_EMISSIVE_COLOR):
        raise RuntimeError("Night dome material is missing")
    counts=Counter()
    known={**GROUND,**{"M_Verge"+key:key for key in GROUND.values()}}
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        name=c.static_mesh.get_name()
        def assign(i,mat):
            if not mat:raise RuntimeError("Material asset missing")
            if repair:
                a.modify();c.modify()
                c.set_material(i,mat)
            if c.get_material(i)!=mat:raise RuntimeError("Incorrect street layer "+name)
        if name=="Sphere":
            assign(0,sky)
            counts["Sky"]+=1
        if name in ("Portal","Liner"):
            for slot,surface in BINDINGS[name]:assign(slot,L.load_asset(FOLDER+"/M_Cutting"+surface))
            counts[name]+=1
        layer=known.get(c.get_material(0).get_name()) if name=="Cube" else name if name in FRONTS else None
        if not layer:continue
        assign(0,mats[layer])
        counts[layer]+=c.get_instance_count() if isinstance(c,u.InstancedStaticMeshComponent)else 1
        if name=="Casement" and c.get_material(1)!=c.static_mesh.get_material(1):
            raise RuntimeError("Window glazing replaced")
    if counts!={**FRONTS,"Footway":96,"Bank":2,"Crown":1,"Portal":1,"Liner":1,"Sky":1}:
        raise RuntimeError("Incorrect street counts "+str(counts))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L009")
    u.log("Street finishes PASS "+str(counts))
