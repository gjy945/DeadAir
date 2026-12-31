"""L074: two ghost lights, an old dress circle and a working scene dock."""
from collections import Counter
import unreal as u
from surfaces import E,L,FOLDER,P
from crossing_finish import import_scans
from exchange_map import pose
from furrow_map import load_mesh
import footlights_finish

LOT="MatineeDressing"


def pieces():
    # Two ghost lights face the bowl, well clear of the swept door arcs.
    for sign,letter in ((-1,"L"),(1,"R")):
        yield "Town","Tripod",1168,1008*sign,0,180 if sign<0 else 0,1.,False,"ShowPole"+letter
        yield "Town","ClockLamp",1168,1014*sign,42.5,0 if sign<0 else 180,.55,False,"ShowMantle"+letter
    # The side lanterns are hung from the existing two crossbeams.
    for x,sign in ((1410,-1),(1410,1),(2570,-1),(2570,1)):
        yield "Farm","Pendant",x,629*sign,826,12,1.2,False,None
    # The wardrobe and the rehearsal gallery were closed separately. Only
    # loose dressing lacks collision. No small overlay intercepts the F key.
    yield "Home","Credenza",253,-1421,0,1,1.,True,None
    yield "Hotel","NightLamp",225,-1417,66,6,.92,False,None
    yield "Home","Album",278,-1416,66,-11,.96,False,None
    yield "Home","Porcelain",312,-1425,66,32,.83,False,None
    yield "Home","Portrait",259,-1444,125,0,.98,False,None
    yield "Office","CoatRail",692,-1443,158,0,1.26,False,None
    yield "Office","CoatRail",814,-1443,158,0,1.26,False,None
    yield "Props","Suitcase",792,-1412,0,3,.68,True,None
    yield "Props","Toolbox",1743,-1396,0,11,1.,True,None
    yield "Home","Portrait",2019,-1443,112,0,1.17,False,None
    yield "Home","Planter",2637,-1396,0,-5,1.72,True,None
    yield "Home","Credenza",1235,1422,0,180,1.27,True,None
    yield "Home","Radio",1232,1422,83.9,182,.85,False,None
    yield "Home","Album",1163,1425,83.9,-14,1.09,False,None
    yield "Hotel","Tulip",1309,1419,83.9,173,1.25,False,None
    yield "Home","Portrait",1254,1444,161,180,.99,False,None
    yield "Home","Planter",952,1410,0,6,1.52,True,None
    yield "Home","Porcelain",754,1299,49.8,44,.66,False,None
    yield "Office","CameraBody",731,1278,49.8,121,.84,False,None
    yield "Home","Portrait",433,1444,114,180,1.06,False,None
    yield "Props","Box",2274,1410,0,31,1.07,True,None
    # Film props and packing cases sit outside the fly truck, the swing of
    # the brake and the service lift's full path, including the space below.
    yield "Props","Box",3822,909,140,-11,1.32,True,None
    yield "Props","Toolbox",3825,912,185.1,6,.91,False,None
    yield "Props","Suitcase",3859,748,140,83,.92,True,None
    yield "Farm","Sack",3041,-663,-210,73,1.1,True,None
    yield "Farm","Sack",3030,-709,-210,28,1.,True,None
    yield "Farm","Sack",2990,-695,-210,13,.82,True,None
    yield "Props","Box",3471,882,-210,19,1.24,True,None
    yield "Props","Box",3542,872,-210,8,1.12,True,None
    yield "Props","Toolbox",3466,893,-167.7,3,.77,False,None
    yield "Home","Portrait",3907,481,-156,90,1.17,False,None
    yield "Props","Box",3355,-749,-210,6,1.,True,None
    yield "Props","Box",3360,-749,-175.9,-11,.73,False,None
    yield "Farm","Cask",3404,-813,-210,86,.88,True,None


def set_dressing(actors,repair):
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(LOT):actors.destroy_actor(a)
    cached={str(a.tags[0]):a for a in actors.get_all_level_actors() if a.actor_has_tag(LOT)}
    count=0
    for i,(group,key,x,y,z,yaw,scale,solid,tag) in enumerate(pieces()):
        label=tag or "MatineeProp"+str(i)
        mesh=load_mesh(group,key)
        desired=pose(x,y,z,(scale,)*3,yaw)
        if repair:
            a=actors.spawn_actor_from_object(mesh,desired.translation)
            a.set_actor_transform(desired,False,True)
            a.set_actor_label(label)
            a.tags=[u.Name(label),u.Name(LOT)]
            a.static_mesh_component.set_collision_profile_name("BlockAll" if solid else "NoCollision")
            a.set_actor_enable_collision(solid)
            if key=="ClockLamp":
                # The point source is inside the bulb. Do not project the
                # opaque glass envelope onto the wall or the adjacent seats.
                a.static_mesh_component.set_cast_shadow(False)
        else:a=cached[label]
        if (a.static_mesh_component.static_mesh!=mesh or a.get_actor_enable_collision()!=solid or
                (a.get_actor_location()-desired.translation).length()>.3):raise RuntimeError("Stage prop "+label)
        if key=="ClockLamp" and a.static_mesh_component.get_editor_property("cast_shadow"):
            raise RuntimeError("Ghost light cannot cast its own silhouette")
        count+=1
    lamps=(("ShowGhostL",1168,-1008,151,22.,295.,(.94,.68,.41)),
           ("ShowGhostR",1168,1008,151,22.,295.,(.94,.68,.41)),
           ("MatineeDesk",225,-1402,99,69.,249.,(.96,.61,.31)),
           ("MatineeSpill",3534,819,-42,127.,480.,(.52,.64,.81)),
           ("MatineeReturn0",1410,-629,811,552.,1218.,(.95,.75,.54)),
           ("MatineeReturn1",1410,629,811,471.,1221.,(.95,.75,.54)),
           ("MatineeReturn2",2570,-629,811,286.,1271.,(.82,.72,.61)),
           ("MatineeReturn3",2570,629,811,344.,1271.,(.87,.73,.55)),
           ("MatineeReturn4",413,25,402,471.,702.,(.55,.63,.72)),
           ("MatineeReturn5",829,-1233,305,158.,636.,(.55,.66,.74)),
           ("MatineeReturn6",2133,-1239,294,209.,667.,(.69,.67,.64)),
           ("MatineeReturn7",913,1238,306,174.,663.,(.7,.68,.57)),
           ("MatineeReturn8",2137,1230,292,149.,718.,(.61,.65,.74)))
    for label,x,y,z,flux,reach,color in lamps:
        if repair:
            a=actors.spawn_actor_from_class(u.PointLight,u.Vector(x,y,z))
            a.tags=[u.Name(label),u.Name(LOT)]
            a.set_actor_label(label)
            c=a.get_component_by_class(u.PointLightComponent)
            c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_intensity(flux)
            bounce=label.startswith("MatineeReturn")
            c.set_cast_shadows(not bounce)
            if bounce:c.set_editor_property("specular_scale",.0)
            c.set_light_color(u.LinearColor(*color,1.))
            for k,v in (("source_radius",67. if bounce else 11.),("soft_source_radius",81. if bounce else 15.),
                        ("attenuation_radius",reach),("volumetric_scattering_intensity",.11 if bounce else .43)):
                c.set_editor_property(k,v)
        else:a=cached[label]
        c=a.get_component_by_class(u.PointLightComponent)
        if (not c or abs(c.intensity-flux)>.1 or abs(c.get_editor_property("attenuation_radius")-reach)>.1 or
                (a.get_actor_location()-u.Vector(x,y,z)).length()>.1):raise RuntimeError("Ghost lamp "+label)
    if not repair and len(cached)!=count+len(lamps):raise RuntimeError("Stale theatre dressing")
    u.log(f"Matinee props PASS items={count} lights={len(lamps)}")


def lighting(actors,repair):
    filled=0
    for a in actors.get_all_level_actors():
        if not a.actor_has_tag("WallLight"):continue
        c=a.get_component_by_class(u.PointLightComponent)
        q=a.get_actor_location()
        if not c:continue
        if abs(abs(q.y)-1372.)<1. and 240.<q.z<249.:
            i=round((q.x-362)/580)
            power=(251.,119.,187.,279.)[i]
            reach=587.;fog=.44
        elif abs(abs(q.y)-991.)<1. and abs(q.z-193.)<1.:
            power=127. if q.x<1130 else 79. if q.x<1630 else 143.
            reach=486.;fog=.37
        else:continue
        if repair:
            a.modify();c.modify()
            c.set_intensity(power)
            c.set_cast_shadows(True)
            for k,v in (("source_radius",9.),("soft_source_radius",13.),("attenuation_radius",reach),
                        ("volumetric_scattering_intensity",fog)):
                c.set_editor_property(k,v)
        if abs(c.intensity-power)>.1:raise RuntimeError("Wall light")
        filled+=1
    if filled!=16:raise RuntimeError("Theatre wall lamps "+str(filled))
    u.log("Matinee light PASS 16 wall lamps")


def finish_for(a,c,key):
    if key!="Cube":
        if key=="ClockLamp" and a.actor_has_tag(LOT):return 1,"Ghost"
        return 0,dict(Velvet="Velvet",Runner="Runner",Chair="Chair",Jamb="HouseDoor",Leaf="HouseDoor").get(key)
    name=c.get_material(0).get_name()
    # Each landing wall is a four-instance batch. Its actor origin need
    # not coincide with the world-space centre of the wall.
    pos=a.get_actor_bounds(False)[0]
    if name=="M_FootlightsCellar" and pos.x>4090 and abs(pos.y)>100.:
        return 0,"Lobby"
    if name.startswith("M_Footlights"):return 0,name[len("M_Footlights"):]
    if name.startswith("MI_Masonry"):
        if pos.x>2950:return 0,"Flies"
        if abs(pos.y)>1120:return 0,"Lobby"
        return 0,"Boiserie"
    if name.startswith("MI_StageOak"):return 0,"Board"
    if name.startswith("MI_Rail"):return 0,"Rail"
    if name.startswith("MI_Poured"):
        if pos.z<0 and pos.x<2500:return 0,"Parquet"
        if pos.z>290.:return 0,"Vault"
        if pos.x>4090 and abs(pos.y)>100.:return 0,"Lobby"
        return 0,"Cellar"
    raise RuntimeError("Unknown stage construction "+name)


def apply(project,repair,layers,keys):
    scans=import_scans(project,keys,repair,lambda name:L.load_asset("/Game/"+name),"Footlights")
    for channel in ("Color","NormalDX","Masks"):
        scans["CurtainWall"+channel]=L.load_asset(FOLDER+"/Toytown/CurtainWall"+channel)
    if repair:footlights_finish.build(scans)
    mats={key:L.load_asset(FOLDER+"/M_Footlights"+key) for key in layers}
    for key,mat in mats.items():
        ports=[P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION]
        if key=="Ghost":ports.append(P.MP_EMISSIVE_COLOR)
        if not mat or not all(E.get_material_property_input_node(mat,k) for k in ports):
            raise RuntimeError("Missing theatre material "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L074"):raise RuntimeError("Missing theatre")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    set_dressing(actors,repair)
    lighting(actors,repair)
    counts=Counter()
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        name=c.static_mesh.get_name()
        i,key=finish_for(a,c,name)
        if not key:continue
        if repair:
            a.modify();c.modify();c.set_material(i,mats[key])
        if c.get_material(i)!=mats[key]:raise RuntimeError("Stage slot "+name)
        counts[key]+=1
    expected={"Board":39,"Rail":48,"Parquet":1,"Cellar":3,"Vault":3,"Chair":1,
              "Ghost":2,"Velvet":30,"Runner":17,"HouseDoor":16}
    if any(counts[k]!=v for k,v in expected.items()) or sum(counts[k] for k in ("Flies","Boiserie","Lobby"))!=24:
        raise RuntimeError("Theatre material coverage "+str(counts))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L074")
    u.log("Matinee finishes PASS "+str(counts))
