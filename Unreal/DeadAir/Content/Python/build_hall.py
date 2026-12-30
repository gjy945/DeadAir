"""Run in UnrealEditor after Tools/prepare.py. Only writes Generated and Imported."""
from pathlib import Path
import json
import sys
import unreal as u

project = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
sys.path.insert(0, str(project / "Content/Python"))
import hall
import night_desk
import pocket_assets
import bay
import film
import look_stages
import surfaces
import services
import parking
import power
import highway
import neighborhood
import harvest_map
import town_map
import stage_map
import hotel_map
import tide_map
import ward_map
import city_map
import culvert_map
import utility_map
import office_map
import airport_map
import erg_surfaces
import desert_map
import summit_map
import alpine_surfaces
import aerie_light
import aerie_map
import court_map
import court_light
import strand_light
import strand_map
import beacon_map
import beacon_light
import dive_map
import dive_light
import karst_map
import karst_light
import canopy_light
import canopy_map
import thermal_map
import thermal_light
import bath_map
import archive_map
import echo_map
import bath_light

transfer = project / "Saved/Transfer"
manifest = json.loads((transfer / "assets.json").read_text(encoding="utf8"))
assets = u.AssetToolsHelpers.get_asset_tools()
library = u.EditorAssetLibrary
edit = u.MaterialEditingLibrary
editor = u.get_editor_subsystem(u.UnrealEditorSubsystem)
levels = u.get_editor_subsystem(u.LevelEditorSubsystem)
meshes = u.get_editor_subsystem(u.StaticMeshEditorSubsystem)
V = u.Vector
R = u.Rotator


def load(source, dest, kind):
    # Give each GLB its own material namespace. Never guess which mesh a
    # multi-object import returned: prepare.py joins the pieces first.
    existing=library.list_assets(dest,recursive=True,include_folder=False) if library.does_directory_exist(dest) else []
    if existing:
        for item in existing:
            if kind!=u.StaticMesh and item.split(".")[-1] not in (source.stem,source.stem.replace("-","_")):
                continue
            loaded=library.load_asset(item)
            if isinstance(loaded,kind):
                return loaded
    u.log(f"Dead Air: importing {source.name}")
    task = u.AssetImportTask()
    task.set_editor_property("filename", str(source))
    task.set_editor_property("destination_path", dest)
    task.set_editor_property("automated", True)
    task.set_editor_property("replace_existing", True)
    task.set_editor_property("save", True)
    assets.import_asset_tasks([task])
    objects = [o for o in task.get_objects() if isinstance(o, kind)]
    if len(objects)!=1:
        raise RuntimeError(f"{source}: expected a single {kind}, got {objects}")
    return objects[0]


def material(name, obj):
    folder = "/Game/Imported/Surfaces"
    path = f"{folder}/M_{name}"
    mat = library.load_asset(path) if library.does_asset_exist(path) else assets.create_asset(
        "M_"+name, folder, u.Material, u.MaterialFactoryNew())
    edit.delete_all_material_expressions(mat)

    def node(cls, x, y, **props):
        result = edit.create_material_expression(mat,cls,x,y)
        for key,value in props.items():
            result.set_editor_property(key,value)
        return result

    def connect(expr, prop):
        if not edit.connect_material_property(expr,"",prop):
            raise RuntimeError("Failed to connect "+str(prop))

    def sample(channel,y):
        base_path=project/"Scans"/obj["scan"] if "scan" in obj else project.parents[1]/"public/tex"/obj.get("directory","trim")
        tex=load(base_path/obj["maps"][channel],folder+"/"+obj.get("textureGroup",name),u.Texture2D)
        normal=channel in ("normalgl","normal")
        color=channel in ("color","diffuse")
        tex.set_editor_property("srgb",color)
        if normal:
            tex.set_editor_property("compression_settings",u.TextureCompressionSettings.TC_NORMALMAP)
            tex.set_editor_property("flip_green_channel",True)
        elif not color:
            tex.set_editor_property("compression_settings",u.TextureCompressionSettings.TC_MASKS)
        library.save_loaded_asset(tex)
        sampler=u.MaterialSamplerType
        texture=node(u.MaterialExpressionTextureSample,-850,y,texture=tex,
                    sampler_type=sampler.SAMPLERTYPE_NORMAL if normal else
                    sampler.SAMPLERTYPE_COLOR if color else sampler.SAMPLERTYPE_MASKS)

        if uv:
            if not edit.connect_material_expressions(uv,"",texture,"UVs"):
                raise RuntimeError("texture UV connection failed")
        return texture

    uv=None
    prop=u.MaterialProperty
    def scalar(v,y):
        return node(u.MaterialExpressionConstant,-425,y,r=v)

    if name=="Fluorescent":
        connect(node(u.MaterialExpressionConstant3Vector,-355,0,
                     constant=u.LinearColor(8.8,7.6,5.1,1)),prop.MP_EMISSIVE_COLOR)
    else:
        paper=name in ("Paper","Brocade")
        if paper:
            uv=node(u.MaterialExpressionTextureCoordinate,-1260,100,u_tiling=2.,v_tiling=2.8)
        if name=="Felt":
            uv=node(u.MaterialExpressionTextureCoordinate,-1260,100,u_tiling=1.41,v_tiling=1.41)
        if "arm" in obj["maps"] or name in ("Brocade","Pile"):
            # Preserve the physical repeat length on beams and walls of different sizes.
            coord=node(u.MaterialExpressionTextureCoordinate,-1650,-220)
            repeat=node(u.MaterialExpressionVectorParameter,-1690,80,
                        parameter_name="RepeatUV",default_value=u.LinearColor(1,1,0,0))
            xy=node(u.MaterialExpressionComponentMask,-1420,80,r=True,g=True,b=False,a=False)
            uv=node(u.MaterialExpressionMultiply,-1150,-170)
            edit.connect_material_expressions(repeat,"",xy,"")
            edit.connect_material_expressions(xy,"",uv,"B")
            edit.connect_material_expressions(coord,"",uv,"A")
        if name=="SaltOak":
            # Continuous grain on the treads. Use both height and world XY
            # to avoid stretching the normal map over the ends of the risers.
            world=node(u.MaterialExpressionWorldPosition,-2100,-80)
            floor=node(u.MaterialExpressionComponentMask,-1830,-110,r=True,g=True,b=False,a=False)
            level=node(u.MaterialExpressionComponentMask,-1830,75,r=False,g=False,b=True,a=False)
            edit.connect_material_expressions(world,"",floor,"")
            edit.connect_material_expressions(world,"",level,"")
            shift=node(u.MaterialExpressionMultiply,-1590,93)
            edit.connect_material_expressions(level,"",shift,"A")
            edit.connect_material_expressions(node(u.MaterialExpressionConstant2Vector,-1820,269,r=.42,g=.85),"",shift,"B")
            xy=node(u.MaterialExpressionAdd,-1400,-140)
            edit.connect_material_expressions(floor,"",xy,"A")
            edit.connect_material_expressions(shift,"",xy,"B")
            uv=node(u.MaterialExpressionMultiply,-1150,-138,const_b=1./172.)
            edit.connect_material_expressions(xy,"",uv,"A")
        base=sample("diffuse" if paper else "color",0)
        tint=node(u.MaterialExpressionConstant3Vector,-800,365,
                  constant=u.LinearColor(*obj["tint"],1))
        mul=node(u.MaterialExpressionMultiply,-415,0)
        if name=="Paper":
            # Keep the woven floral pattern faint and narrow, with aged yellow paper underneath.
            under=node(u.MaterialExpressionConstant3Vector,-790,-330,constant=u.LinearColor(.41,.37,.32,1))
            blend=node(u.MaterialExpressionLinearInterpolate,-575,-125,const_alpha=.20)
            edit.connect_material_expressions(under,"",blend,"A")
            edit.connect_material_expressions(base,"RGB",blend,"B")
            # Old sizing comes through the yellow surface at broad, soft patches.
            age=node(u.MaterialExpressionTextureSample,-1110,-865,texture=sizing)
            faded=node(u.MaterialExpressionLinearInterpolate,-605,-600,const_alpha=.31)
            edit.connect_material_expressions(blend,"",faded,"A")
            edit.connect_material_expressions(age,"RGB",faded,"B")
            edit.connect_material_expressions(faded,"",mul,"A")
        else:
            edit.connect_material_expressions(base,"RGB",mul,"A")
        edit.connect_material_expressions(tint,"",mul,"B")
        packed="arm" in obj["maps"]
        normal=sample("normal" if paper else "normalgl",610)
        mask=sample("arm" if packed else "specular" if paper else "roughness",1050)
        surfaces.finish_surface(name,node,mul,normal,mask,packed,dirt)
        if name=="Trim":
            connect(scalar(.84,1360),prop.MP_METALLIC)
    edit.set_material_usage(mat,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    edit.recompile_material(mat)
    library.save_loaded_asset(mat,False)
    return mat


def spawn(cls,x,y,z,yaw=0,pitch=0):
    return u.DAMapAuthor.place_piece(editor.get_editor_world(),cls,V(x,y,z),R(roll=0,pitch=pitch,yaw=yaw))


def body(mesh,pos,yaw,scale,tag=None,mat=None,pitch=0):
    a=spawn(u.StaticMeshActor,*pos,yaw,pitch)
    c=a.static_mesh_component
    moving=tag in ("Seam","BayDoor","Load","ExitArm","EntryArm","Traffic","Roller","Purge","PowerDoor","Coach","Steering","ScreenGlass","Wiper")
    moving=moving or (tag and (tag.startswith("HouseDoor") or tag in ("StreetShutter","StreetGate")))
    moving=moving or tag in harvest_map.MOVABLE or town_map.moving(tag) or stage_map.moving(tag) or hotel_map.moving(tag) or tide_map.moving(tag) or ward_map.moving(tag) or city_map.moving(tag) or culvert_map.moving(tag) or utility_map.moving(tag) or office_map.moving(tag) or airport_map.moving(tag) or desert_map.moving(tag) or summit_map.moving(tag) or aerie_map.moving(tag) or court_map.moving(tag) or strand_map.moving(tag) or beacon_map.moving(tag) or dive_map.moving(tag) or karst_map.moving(tag) or canopy_map.moving(tag) or thermal_map.moving(tag) or bath_map.moving(tag) or archive_map.moving(tag) or echo_map.moving(tag)
    c.set_mobility(u.ComponentMobility.MOVABLE if moving else u.ComponentMobility.STATIC)
    c.set_static_mesh(mesh)
    c.set_collision_profile_name("BlockAllDynamic" if moving else "BlockAll")
    a.set_actor_scale3d(V(*scale))
    if mat:
        c.set_material(0,mat)
    if tag:
        a.set_editor_property("tags",[u.Name(tag)])
        a.set_actor_label("Exchange_"+tag)
    return a


instances={}
def box(key,pos,size,tag=None,yaw=0,pitch=0):
    mat=mats[key]
    if key in ("Linoleum","WainscotTile","Chalk","Acoustic","Brine","Tread","Flake","Brocade","Pile","StageOak","BayFloor","Rail","Poured","Shutter","Masonry","Asphalt","Tile","Verge","Shingle","Track","Canvas","Cobble","Sidewalk","WetArc","DrainStone","BlackSilt","Limewash","Oxide","CarbonPile","SmokePaint","TerminalTile","Apron","WakeOak","Dike","TombSlate") or key in court_light.SCALE:
        w,d,h=size
        a,b=(w,d) if h<=min(w,d) else (max(w,d),h)
        repeat={"Linoleum":307,"WainscotTile":258,"Chalk":377,"Acoustic":496,"Brine":316,"Flake":237,"Tread":276,"Brocade":154,"Pile":188,"StageOak":282,"BayFloor":300,"Rail":160,"Poured":320,"Shutter":310,"Masonry":138,"Tile":223,"Asphalt":430,"Verge":493,"Shingle":276,"Track":428,"Canvas":255,"Cobble":210,"Sidewalk":260,"WetArc":200,"DrainStone":200,"BlackSilt":200,"Limewash":280,"Oxide":180,"CarbonPile":319,"SmokePaint":307,"TerminalTile":365,"Apron":1040,"WakeOak":262,"Dike":314,"TombSlate":208,**court_light.SCALE}[key]
        label=f"MI_{key}_{round(a)}_{round(b)}"
        if label not in instances:
            folder="/Game/Imported/Surfaces"
            path=folder+"/"+label
            inst=library.load_asset(path) if library.does_asset_exist(path) else assets.create_asset(
                label,folder,u.MaterialInstanceConstant,u.MaterialInstanceConstantFactoryNew())
            edit.set_material_instance_parent(inst,mat)
            edit.set_material_instance_vector_parameter_value(inst,"RepeatUV",u.LinearColor(a/repeat,b/repeat,0,0))
            edit.update_material_instance(inst)
            library.save_loaded_asset(inst,False)
            instances[label]=inst
        mat=instances[label]
    return body(cube,pos,yaw,[v/100 for v in size],tag,mat,pitch)


def decorate(key,pos,yaw=0,tag=None,scale=1):
    return body(models[key],pos,yaw,[scale]*3,tag)


def fixture(x,y):
    X,Y,H=x*hall.CELL,y*hall.CELL,hall.HEIGHT
    box("Trim",(X,Y,H-4),(124,41,8))
    bank=(x,y) in hall.BANK
    if not bank:
        for offset in (-9,9):
            box("Fluorescent",(X,Y+offset,H-8),(117,13,2))
        for offset in (-48,-24,0,24,48):
            box("Rail",(X+offset,Y,H-9.5),(1.25,38,2.8))
    bright=spawn(u.RectLight,X,Y,H-13,pitch=-90)
    light=bright.get_component_by_class(u.RectLightComponent)
    light.set_mobility(u.ComponentMobility.MOVABLE)
    light.set_editor_property("intensity_units",u.LightUnits.LUMENS)
    bright.set_actor_rotation(R(roll=0,pitch=-90,yaw=0),False)
    light.set_intensity(1380+(x*79+y*37)%860)
    light.set_editor_property("attenuation_radius",530)
    light.set_editor_property("contact_shadow_length",.046)
    light.set_editor_property("volumetric_scattering_intensity",.72)
    light.set_editor_property("source_width",117)
    light.set_editor_property("source_height",32)
    light.set_editor_property("use_temperature",True)
    light.set_editor_property("temperature",4080+(x*13+y*19)%420)
    # A dim upward spill keeps the tile grid readable on non-Lumen renderers.
    fill=bay_light(X,Y,H-86,"Bank" if bank else "Spill",118,368,3920)
    fill.get_component_by_class(u.PointLightComponent).set_editor_property("cast_shadows",False)
    if bank:
        bright.set_editor_property("tags",[u.Name("Bank")])


def assemble():
    step,h=hall.CELL,hall.HEIGHT
    for y,row in enumerate(hall.PLAN):
        for x,tile in enumerate(row):
            if tile=="#":
                continue
            X,Y=x*step,y*step
            box("Felt",(X,Y,-10),(step,step,20),yaw=((x*13+y*17)%2)*180)
            box("Ceiling",(X,Y,h+10),(step,step,20))
            for dx,dy in hall.SIDES:
                if hall.walkable(x+dx,y+dy):
                    continue
                yaw=90 if dx else 0
                box("Paper",(X+dx*130,Y+dy*130,h/2),(step+1,20,h),yaw=yaw)
                box("Trim",(X+dx*119,Y+dy*119,5),(step,2,10),yaw=yaw)
    for tag,(x,y,dx,dy,model,z) in hall.DEVICES.items():
        if tag=="Seam":
            box("Paper",(x*step-107,y*step,h/2),(step,24,h),tag,yaw=90)
        else:
            inset={"Phone":107,"Tape":55,"RelayBox":94}[model]
            decorate(model,(x*step+inset*dx,y*step+inset*dy,z),
                     {(0,-1):0,(1,0):90,(-1,0):-90,(0,1):180}[dx,dy],tag,
                     1.58 if model=="Tape" else 1)
    for key,x,y,u0,v0,yaw in hall.DRESSING:
        decorate(key,(x*step+u0,y*step+v0,80 if key in ("TV","Lamp") else 160 if key=="Sconce" else 0),yaw)
    for x,y in hall.LAMPS:
        fixture(x,y)
    services.exchange(box,body,extras)
    night_desk.place(spawn,body,bay_light,{**models,**home,**ward,**bunker,**dispatch})
    # The operator left a torch on a carton next to the night bench.
    decorate("Box",(648,3207,0),-8)
    body(kit["Inspection"],(648,3207,34.3),-38,(1,1,1),"Torch")
    spawn(u.PlayerStart,hall.START[0]*step,hall.START[1]*step,96,-48)


def bay_light(x,y,z,tag,lumens,radius,kelvin):
    main=tag=="Mains"
    actor=spawn(u.SpotLight if main else u.PointLight,x,y,z,pitch=-90 if main else 0)
    actor.set_editor_property("tags",[u.Name(tag)])
    light=actor.get_component_by_class(u.PointLightComponent)
    light.set_mobility(u.ComponentMobility.MOVABLE)
    light.set_editor_property("intensity_units",u.LightUnits.LUMENS)
    light.set_intensity(lumens)
    light.set_editor_property("attenuation_radius",radius)
    light.set_editor_property("source_radius",15 if main else 8)
    light.set_editor_property("contact_shadow_length",.055)
    light.set_editor_property("volumetric_scattering_intensity",.62 if main else .82)
    if main:
        # ASpotLight has a native construction rotation. Set the *final* axis
        # after spawning instead of composing another pitch with that default.
        actor.set_actor_rotation(R(roll=0,pitch=-90,yaw=0),False)
        light.set_editor_property("inner_cone_angle",15.)
        light.set_editor_property("outer_cone_angle",60.)
        light.set_editor_property("source_length",28.)
        light.set_editor_property("cast_volumetric_shadow",True)
    light.set_editor_property("use_temperature",True)
    light.set_editor_property("temperature",kelvin)
    return actor

def assemble_bay():
    for key,pos,size,pitch,tag in bay.architecture():
        box(key,pos,size,tag,pitch=pitch)
    for tag,(model,pos,yaw) in bay.STATIONS.items():
        decorate(model,pos,yaw,tag)
    for key,x,y,z,yaw in bay.PROPS:
        decorate(key,(x,y,z),yaw)
    services.loading_bay(box,body,extras,spawn)
    # Enclose the compressor bay and give the desk and dispatch cart physical backs.
    for x,y,w,d,h in [(410,2670,38,555,301),(628,2870,421,29,183),(1440,2505,295,28,124),
                       (2670,2426,344,21,106),(3015,348,420,32,186),(530,612,360,24,244)]:
        box("Poured",(x,y,h/2),(w,d,h))
        box("Rail",(x,y,h+3),(w+6,d+6,6))
    for x in (427,474):
        box("Rail",(x,2420,277),(14,14,554))
        box("Rail",((x+1570)/2,2420,535),(1570-x,14,14))
    for y in (150,3415):
        for z in (394,436):
            box("Rail",(2600,y,z),(5160,22,22))
            for x in (550,1750,2990,4240):
                box("Rail",(x,y,z),(16,32,32))
    body(kit["Inspection"],(1490,2400,97.),-36,(1,1,1),"Torch")
    for x,y in bay.REFUGES:
        bay_light(x,y,214,"Refuge",840,475,2600)
        box("Rail",(x,y,432),(3,3,414))
        box("Fluorescent",(x,y,231),(28,28,12))
    bay_light(850,2100,286,"Load",1850,525,2870)
    box("Fluorescent",(850,2100,310),(85,39,9),"Load")
    for x,y in ((635,875),(1520,960),(2170,900),(3370,740),(4200,835),(4780,970),
                (632,2660),(1645,2590),(2300,2750),(2975,2260),(3790,3010),(4700,2990)):
        box("Rail",(x,y,565),(164,35,9))
        for dx in (-65,65):
            box("Rail",(x+dx,y,604),(3,3,72))
        box("Fluorescent",(x,y,558),(154,29,8),"Tube")
        lux=1340 if x in (1520,2300,4200) else 2600+(x%7)*295
        spot=bay_light(x,y,533,"Mains",lux,808+(y%31)*7,4690+(x%9)*215)
        if spot.get_actor_forward_vector().z>-.98:
            raise RuntimeError("Gantry light is not aimed at floor")
        # Small, dim reflected pool on each pendant. Tag it for the power cut.
        spill=bay_light(x,y,495,"Return",142,435,5140)
        spill.get_component_by_class(u.PointLightComponent).set_editor_property("cast_shadows",False)
    # Emergency strips under the landing point out its usable entrance.
    box("Fluorescent",(4556,2775,213),(11,309,4))
    bay_light(4570,2775,174,"Guide",315,432,4840)
    bay_light(5600,2150,234,"Headlight",2680,750,3610)
    spawn(u.PlayerStart,*bay.START,24)

hall.check()
bay.check()
maps={"L000":assemble,"L001":assemble_bay}
cube=library.load_asset("/Engine/BasicShapes/Cube")
models={k:load(transfer/v["file"],"/Game/Imported/Props/"+k,u.StaticMesh)
        for k,v in manifest["models"].items()}
for key,model in models.items():
    if meshes.get_simple_collision_count(model)==0:
        if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
            raise RuntimeError("Cannot create collision on "+key)
        library.save_loaded_asset(model,False)
    u.log(f"Dead Air: {key} dimensions {model.get_bounds().box_extent * 2.0}")
kit={k:load(transfer/v["file"],"/Game/Imported/Kit/"+k,u.StaticMesh) for k,v in manifest["equipment"].items()}
for key,model in kit.items():
    if meshes.get_simple_collision_count(model)==0:
        meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)
        library.save_loaded_asset(model,False)
    u.log(f"Dead Air: {key} kit {model.get_path_name()} {model.get_bounds()}")
cast={}
for key,entry in manifest["cast"].items():
    base="/Game/Imported/Creatures/"+key
    mesh=load(transfer/entry["file"],base,u.SkeletalMesh)
    cast[key]=mesh
    folder=f"{base}/{key}/SkeletalMeshes/{key}"
    take=library.load_asset(folder+"_Anim")
    bounds=mesh.get_bounds()
    if mesh.get_path_name()!=folder+"."+key or not isinstance(take,u.AnimSequence):
        raise RuntimeError("Missing skeletal mesh or performance for "+key)
    if abs(bounds.box_extent.z*2-entry["height"]*100)>.5 or abs(bounds.origin.z-bounds.box_extent.z)>.5:
        raise RuntimeError("Incorrect bind-pose dimensions for "+key)
    if abs(take.get_play_length()-(6.3 if key in ("Clump","Castaway") else 5.2))>.01:
        raise RuntimeError("Missing locomotion take for "+key)
    u.log(f"Dead Air: {key} height {bounds.box_extent.z*2:.1f} cm, {take.get_play_length():.2f}s")
for key,entry in {**manifest["sounds"],**manifest["beds"]}.items():
    snd=load(transfer/entry["file"],"/Game/Imported/Audio",u.SoundWave)
    if key in manifest["beds"] or key=="Drive":
        snd.set_editor_property("looping",True)
        library.save_loaded_asset(snd,False)
    if snd.get_name()!=key:
        raise RuntimeError("Audio import name differs from gameplay reference: "+key)
dirt=load(project.parents[1]/"public/tex/hd"/manifest["surfaces"]["Wear"]["maps"]["color"],
          "/Game/Imported/Surfaces/Wear",u.Texture2D)
sizing=load(project.parents[1]/"public/tex/hd/decrepit_wallpaper.jpg","/Game/Imported/Surfaces/Sizing",u.Texture2D)
glass=surfaces.lens()
liquid=surfaces.pool_water()
spill=surfaces.pool_water(dirt)
extras={k:load(transfer/v["file"],"/Game/Imported/Sets/"+k,u.StaticMesh) for k,v in manifest["sets"].items()}
garage={k:load(transfer/v["file"],"/Game/Imported/Parking/"+k,u.StaticMesh)
        for k,v in manifest["garage"].items()}
plant={k:load(transfer/v["file"],"/Game/Imported/Power/"+k,u.StaticMesh)
       for k,v in manifest["power"].items()}
for key,model in plant.items():
    if key=="Rails":
        # Painted flat steel on the gallery should retain the mill grain,
        # without the white interior enamel of the original stair kit.
        paint=model.get_material(0)
        edit.set_material_instance_vector_parameter_value(paint,"BaseColorFactor",u.LinearColor(.12,.11,.078,1))
        edit.update_material_instance(paint)
        library.save_loaded_asset(paint,False)
    if key in ("Transformer","Boiler","Hoist","Manifold","Switchyard"):
        u.DAMapAuthor.use_surface_collision(model)
    elif meshes.get_simple_collision_count(model)==0:
        if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
            raise RuntimeError("No collision on "+key)
    library.save_loaded_asset(model,False)
for key in ("Van","Pallet","Drain","Hose","Conduit"):
    if meshes.get_simple_collision_count(extras[key])==0:
        meshes.add_simple_collisions(extras[key],u.ScriptCollisionShapeType.BOX)
        library.save_loaded_asset(extras[key],False)
for key,model in garage.items():
    if key.startswith("Deck"):
        u.DAMapAuthor.use_surface_collision(model)
    elif meshes.get_simple_collision_count(model)==0:
        if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
            raise RuntimeError("No collision on "+key)
    library.save_loaded_asset(model,False)
    u.log(f"Garage bounds {key} {model.get_bounds().origin} {model.get_bounds().box_extent}")
extras["RockCut"]=load(transfer/manifest["geometry"]["Fault"]["file"],"/Game/Imported/Sets/RockCut",u.StaticMesh)
for key in ("RockCut","PoolArch","Shelter"):
    u.DAMapAuthor.use_surface_collision(extras[key])
    library.save_loaded_asset(extras[key],False)
extras["Sky"]=load(project.parents[1]/"public"/manifest["skies"]["Night"]["file"],"/Game/Imported/Sets/NightSky",u.TextureCube)
for kind,category in [(k,"Props") for k in models]+[(k,"Kit") for k in kit]+[(k,"Creatures") for k in manifest["cast"]]:
    for path in library.list_assets(f"/Game/Imported/{category}/{kind}",recursive=True,include_folder=False):
        if "/Materials/" in path:
            surfaces.grade_source(library.load_asset(path),kind)
for key,mesh in cast.items():
    if key in ("Hound","Wire","Keeper","Clump","Duller","Castaway","Spearfisher"):surfaces.skin(mesh,key)
    if key=="Agnathan":dive_light.eel(mesh)
master=surfaces.industrial_master(models["Barrel"].get_material(0),dirt)
for key in ("Barrel","ToolCart","CabinetSwitch","RelayBox","Rack","Trolley","Toolbox","Generator","Compressor","Waste","Desk"):
    surfaces.industrial(models[key],key,master)
for key in ("Vessel","Boiler","Hoist","Junction","Manifold"):
    surfaces.industrial(plant[key],key,master)
mats={k:material(k,v) for k,v in manifest["surfaces"].items() if k!="Wear"}
mats["Fluorescent"]=material("Fluorescent",{})
surfaces.passenger(cast["Passenger"],dirt)
roads={k:load(transfer/v["file"],"/Game/Imported/Highway/"+k,u.StaticMesh) for k,v in manifest["highway"].items()}
motor={k:load(transfer/v["file"],"/Game/Imported/Motor/"+k,u.StaticMesh) for k,v in manifest["motor"].items()}
motor["ScreenGlass"].set_material(0,surfaces.windscreen(dirt))
library.save_loaded_asset(motor["ScreenGlass"],False)
if meshes.get_simple_collision_count(motor["Coach"])==0:
    if meshes.add_simple_collisions(motor["Coach"],u.ScriptCollisionShapeType.BOX)<0:
        raise RuntimeError("Missing parked vehicle collision")
    library.save_loaded_asset(motor["Coach"],False)
surfaces.motorway_materials([*roads.values(),*(garage[k] for k in ("Sedan","Burnt","RimLeft","RimRight"))])
surfaces.retaining_wall(roads["Palisade"],dirt)
for key in ("Liner","Portal"):
    u.DAMapAuthor.use_surface_collision(roads[key])
    library.save_loaded_asset(roads[key],False)
roads["RoadBed"].set_material(0,surfaces.deck_surface(dirt,True))
library.save_loaded_asset(roads["RoadBed"],False)
paving=surfaces.deck_surface(dirt)
for key in ("DeckBase","DeckSpan","DeckTop"):
    garage[key].set_material(0,paving)
    library.save_loaded_asset(garage[key],False)
maps["L035"]=lambda: parking.assemble(spawn,body,box,models,kit,extras,garage,bay_light,manifest["garage"]["Sedan"]["hubs"])
maps["L003"]=lambda: power.assemble(spawn,body,box,models,kit,extras,garage,plant,bay_light,cube,spill)
maps["L069"]=lambda: highway.assemble(spawn,body,box,kit,garage,models,extras,roads,motor,cube,spill,bay_light,manifest["garage"]["Sedan"]["hubs"])
houses={k:load(transfer/v["file"],"/Game/Imported/Suburb/"+k,u.StaticMesh) for k,v in manifest["suburb"].items()}
home={k:load(transfer/v["file"],"/Game/Imported/Home/"+k,u.StaticMesh) for k,v in manifest["home"].items()}
for key,model in {**houses,**home,"Paddock":extras["Paddock"],"Streetlight":extras["Streetlight"],"Pole":extras["Pole"]}.items():
    if key in ("Jamb","Leaf","Stoop","Awning","Passage","Steps","Well","Shed","Streetlight","Pole"):
        u.DAMapAuthor.use_surface_collision(model)
    elif meshes.get_simple_collision_count(model)==0:
        if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
            raise RuntimeError("No collision on "+key)
    library.save_loaded_asset(model,False)
    for slot in model.get_editor_property("static_materials"):
        surfaces.grade_source(slot.get_editor_property("material_interface"),key)
night_sky=surfaces.night_sky(extras["Sky"])
maps["L009"]=lambda: neighborhood.assemble(spawn,body,box,models,kit,extras,houses,home,roads,garage,cube,spill,night_sky,bay_light)
field={k:load(transfer/v["file"],"/Game/Imported/Farm/"+k,u.StaticMesh)
       for group in ("farm","pasture","optics") for k,v in manifest[group].items()}
for key,model in field.items():
    if key in ("Barn","BarnLeft","BarnRight","Tower","Store","StoreLeft","StoreRight","Tractor","Trailer","Silos","Tankhouse","Channel","FarmWell"):
        u.DAMapAuthor.use_surface_collision(model)
    elif key not in ("Gauge","Reeds","Poplar","Mound") and meshes.get_simple_collision_count(model)==0:
        if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
            raise RuntimeError("No collision on "+key)
    library.save_loaded_asset(model,False)
    for slot in model.get_editor_property("static_materials"):
        surfaces.grade_source(slot.get_editor_property("material_interface"),key)
    u.log(f"Field bounds {key} {model.get_bounds().origin} {model.get_bounds().box_extent}")
surfaces.motorway_materials([field["Poplar"],field["Reeds"],houses["Hedge"],
                            *(extras[k] for k in ("Grass","Alder","Shrub","Beech","Branches","Paddock"))])
cloud=load(project.parents[1]/"public"/manifest["skies"]["Cloud"]["file"],"/Game/Imported/Sets/Cloud",u.TextureCube)
overcast=surfaces.night_sky(cloud,True)
grain=surfaces.wheat(extras["Corn"],dirt)
timber={}
for kind,name in (("Boards","old_planks_02"),("Tiles","grey_roof_tiles_02")):
    for suffix in ("","-n","-arm"):
        tex=load(project.parents[1]/"public"/"tex"/"hd"/(name+suffix+".jpg"),
                 "/Game/Imported/Surfaces/Facade/"+kind,u.Texture2D)
        tex.set_editor_property("srgb",not suffix)
        if suffix=="-n":
            tex.set_editor_property("compression_settings",u.TextureCompressionSettings.TC_NORMALMAP)
            tex.set_editor_property("flip_green_channel",True)
        elif suffix=="-arm":tex.set_editor_property("compression_settings",u.TextureCompressionSettings.TC_MASKS)
        library.save_loaded_asset(tex,False)
        timber[kind+suffix]=tex
earth=surfaces.field_soil(dirt)
siding=surfaces.granary(field["Barn"],timber)
maps["L010"]=lambda: harvest_map.assemble(spawn,body,box,{**models,**kit,**houses,**plant,**extras,**field},
        cube,spill,liquid,cloud,overcast,grain,earth,siding,bay_light,editor.get_editor_world())
town={k:load(transfer/v["file"],"/Game/Imported/Town/"+k,u.StaticMesh) for k,v in manifest["town"].items()}
town["Hills"]=load(transfer/manifest["geometry"]["Hills"]["file"],"/Game/Imported/Town/Hills",u.StaticMesh)
for key,model in town.items():
    if key in ("Hills","Castle","Grille","Turret","RideBase","Rampart","GrainTank","FairWheel","Bandstand","PorchShop","Piano"):
        u.DAMapAuthor.use_surface_collision(model)
    elif key not in town_map.FIGURES and key not in ("Flowers","Roundabout") and meshes.get_simple_collision_count(model)==0:
        if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
            raise RuntimeError("No collision for "+key)
    for slot in model.get_editor_property("static_materials"):
        surfaces.grade_source(slot.get_editor_property("material_interface"),key)
    library.save_loaded_asset(model,False)
    u.log(f"Town bounds {key} {model.get_bounds().origin} {model.get_bounds().box_extent}")
surfaces.motorway_materials([town["Flowers"],extras["Boulder"]])
surfaces.fairground_enamel(town)
day=load(project.parents[1]/"public"/manifest["skies"]["Day"]["file"],"/Game/Imported/Sets/Day",u.TextureCube)
sky_time=surfaces.moving_sky(day,extras["Sky"])
slope=surfaces.hillside(dirt)
glass_walk=motor["ScreenGlass"].get_material(0)
maps["L094"]=lambda: town_map.assemble(spawn,body,box,{**models,**kit,**houses,**home,**plant,**extras,**field,**town},
        cube,spill,day,sky_time,slope,glass_walk,bay_light,editor.get_editor_world())
stage={k:load(transfer/v["file"],"/Game/Imported/Stage/"+k,u.StaticMesh) for k,v in manifest["stage"].items()}
for key,model in stage.items():
    if key in ("Cordon","Chair"):
        if meshes.get_simple_collision_count(model)==0 and meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
            raise RuntimeError("Missing theatre collision for "+key)
    for slot in model.get_editor_property("static_materials"):
        surfaces.grade_source(slot.get_editor_property("material_interface"),key)
    library.save_loaded_asset(model,False)
surfaces.motorway_materials([stage["Chair"]])
maps["L074"]=lambda: stage_map.assemble(spawn,body,box,{**models,**kit,**houses,**home,**plant,**extras,**field,**town,**stage},
        bay_light,editor.get_editor_world(),glass_walk)
hotel={k:load(transfer/v["file"],"/Game/Imported/Hotel/"+k,u.StaticMesh)
       for group in ("hotel","moth") for k,v in manifest[group].items()}
for key,model in hotel.items():
    if key in ("GuestFrame","GuestLeaf","Porter"):
        u.DAMapAuthor.use_surface_collision(model)
    elif key not in manifest["moth"] and meshes.get_simple_collision_count(model)==0:
        if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
            raise RuntimeError("Missing hotel collision for "+key)
    for slot in model.get_editor_property("static_materials"):
        surfaces.grade_source(slot.get_editor_property("material_interface"),key)
    library.save_loaded_asset(model,False)
maps["L005"]=lambda: hotel_map.assemble(spawn,body,box,
    {**models,**kit,**houses,**home,**plant,**extras,**field,**town,**stage,**hotel,"Cables":garage["Cables"]},
    bay_light,glass_walk,spill,cube)
tide={k:load(transfer/v["file"],"/Game/Imported/Tide/"+k,u.StaticMesh) for k,v in manifest["tide"].items()}
for key,model in tide.items():
    if key not in ("StormSash","Pier","OakFlight","Balustrade") and meshes.get_simple_collision_count(model)==0:
        if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
            raise RuntimeError("Missing tide collision for "+key)
    for slot in model.get_editor_property("static_materials"):
        surfaces.grade_source(slot.get_editor_property("material_interface"),key)
    library.save_loaded_asset(model,False)
coast=load(project.parents[1]/"public"/manifest["skies"]["Coast"]["file"],"/Game/Imported/Sets/Coast",u.TextureCube)
breaker,phosphor=surfaces.tidal_window(coast)
maps["L054"]=lambda:tide_map.assemble(spawn,body,box,
    {**models,**kit,**houses,**home,**plant,**extras,**field,**town,**stage,**hotel,**tide,"Cables":garage["Cables"]},
    bay_light,liquid,spill,cube,breaker,phosphor,mats)
ward={k:load(transfer/v["file"],"/Game/Imported/Ward/"+k,u.StaticMesh) for k,v in manifest["ward"].items()}
for key,model in ward.items():
    if meshes.get_simple_collision_count(model)==0 and key not in ("GridLight","Trauma","Tower"):
        if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
            raise RuntimeError("Missing ward collision for "+key)
    for slot in model.get_editor_property("static_materials"):
        surfaces.grade_source(slot.get_editor_property("material_interface"),key)
    library.save_loaded_asset(model,False)
radiographs={k:load(project/"Scans/Ward"/f,"/Game/Imported/Ward/Films/"+k,u.Texture2D)
             for k,f in (("Chest","Chest.png"),("Hand","Hand.jpg"))}
ward_lamps=ward_map.lenses(surfaces,radiographs)
maps["L109"]=lambda:ward_map.assemble(spawn,body,box,
    {**models,**kit,**houses,**home,**plant,**extras,**field,**town,**stage,**hotel,**tide,**ward,
     "Cables":garage["Cables"],"Bollard":garage["Bollard"],"Sedan":garage["Sedan"]},
    bay_light,cube,ward_lamps,mats,night_sky)
city,street_paint=city_map.load_city(library,meshes,load,manifest["city"],transfer,surfaces,dirt,motor["ScreenGlass"].get_material(0))
rooftop=load(project.parents[1]/"public"/manifest["skies"]["Rooftop"]["file"],"/Game/Imported/Sets/Rooftop",u.TextureCube)
city_sky=city_map.daylight(surfaces,day)
maps["L011"]=lambda:city_map.assemble(spawn,body,box,
    {**models,**kit,**houses,**home,**plant,**extras,**field,**town,**stage,**hotel,**tide,**ward,**garage,**city},
    cube,street_paint,ward_lamps,day,city_sky,bay_light,manifest,editor.get_editor_world())
drain_kit=culvert_map.load_parts(load,manifest["culvert"],transfer,library,meshes,surfaces,mats)
vapour=culvert_map.condensate(surfaces)
culvert_map.pelage(surfaces,cast["Whisker"])
effluent=surfaces.pool_water(brackish=True)
maps["L034"]=lambda:culvert_map.assemble(spawn,body,box,
    {**models,**kit,**extras,**plant,**field,**town,**tide,**drain_kit},
    cube,mats,street_paint,ward_lamps,effluent,spill,bay_light,vapour)
utility=utility_map.import_plant(load,manifest["utility"],transfer,library,meshes,surfaces)
surfaces.motorway_materials([extras["Steam"],extras["Loom"],plant["PipeTray"],utility["Gantry"],utility["Bracing"]])
mist=culvert_map.condensate(surfaces,leak=True)
maps["L002"]=lambda:utility_map.assemble(spawn,body,box,
    {**models,**kit,**home,**plant,**extras,**field,**town,**tide,**ward,**drain_kit,**utility},
    cube,mats,street_paint,ward_lamps,bay_light,spill,mist,motor["ScreenGlass"].get_material(0),editor.get_editor_world())
office,silver,prints=office_map.assets(load,manifest["office"],transfer,library,meshes,surfaces,dirt)
maps["L004"]=lambda:office_map.assemble(spawn,body,box,
    {**models,**kit,**home,**plant,**extras,**field,**town,**ward,**city,**office},
    cube,street_paint,ward_lamps,bay_light,glass_walk,silver,prints,city_sky,spill)
dusk_air=load(project.parents[1]/"public"/manifest["skies"]["DuskAir"]["file"],"/Game/Imported/Sets/DuskAir",u.TextureCube)
terminal,apron_sky=airport_map.assets(load,manifest["airport"],transfer,library,meshes,surfaces,dusk_air)
terminal["FirstDrift"]=load(transfer/manifest["geometry"]["FirstDrift"]["file"],"/Game/Imported/Airport/FirstDrift",u.StaticMesh)
windblown=airport_map.windblown(surfaces,dirt)
maps["L036"]=lambda:airport_map.assemble(spawn,body,box,
    {**models,**kit,**home,**plant,**extras,**field,**town,**ward,**city,**office,**terminal},
    cube,street_paint,ward_lamps,bay_light,glass_walk,silver,dusk_air,apron_sky,editor.get_editor_world(),mats["Dune"],windblown)
erg=erg_surfaces.import_camp(load,manifest,transfer,meshes)
desert_skies=[load(project.parents[1]/"public"/manifest["skies"][key]["file"],"/Game/Imported/Sets/"+key,u.TextureCube)
              for key in ("RoseDawn","Zenith","ColdSky")]
erg_surfaces.spirit(cast["SandSpirit"])
sands=erg_surfaces.sand(dirt)
sand_sky=erg_surfaces.heavens(desert_skies)
maps["L046"]=lambda:desert_map.assemble(spawn,body,{**models,**kit,**town,**terminal,**erg},
    ward_lamps,bay_light,liquid,desert_skies[0],sand_sky,sands,windblown,editor.get_editor_world())
alpine=alpine_surfaces.import_slope(load,manifest,transfer,meshes)
summit_skies=[load(project.parents[1]/"public"/manifest["skies"][k]["file"],"/Game/Imported/Sets/"+k,u.TextureCube)
              for k in ("FrostSky","Squall")]
snowpack=alpine_surfaces.snow()
northlight=alpine_surfaces.cloudlight(summit_skies)
maps["L093"]=lambda:summit_map.assemble(spawn,body,{**extras,**models,**kit,**home,**town,**erg,**alpine},
    ward_lamps,bay_light,northlight,summit_skies[0],snowpack,mats["Ice"],editor.get_editor_world())
grove=aerie_light.import_wood(load,manifest,transfer,meshes,mats)
open_air=[load(project.parents[1]/"public"/manifest["skies"][k]["file"],"/Game/Imported/Sets/"+k,u.TextureCube)
          for k in ("HighAir","LongDay")]
undercast=aerie_light.air(open_air)
maps["L063"]=lambda:aerie_map.assemble(spawn,body,{**kit,**town,**tide,**office,**drain_kit,**erg,**alpine,**grove},
    mats,bay_light,undercast,open_air[0],editor.get_editor_world())
rain_hdr=load(project.parents[1]/"public"/manifest["skies"]["RainCourt"]["file"],"/Game/Imported/Sets/RainCourt",u.TextureCube)
yard,yard_glass=court_light.assets(load,manifest["court"],transfer,meshes,summit_skies[1],open_air[0],coast,desert_skies[0],dirt)
maps["L188"]=lambda:court_map.assemble(spawn,body,box,{**models,**kit,**houses,**home,**plant,**extras,**field,**town,
    **stage,**hotel,**tide,**ward,**office,**terminal,**erg,**alpine,**grove,**yard},mats,ward_lamps,bay_light,glass_walk,
    yard_glass,prints,editor.get_editor_world(),rain_hdr)
sunset=[load(project.parents[1]/"public"/manifest["skies"][k]["file"],"/Game/Imported/Sets/"+k,u.TextureCube)
        for k in ("Afterglow","WestLight")]
littoral,tideline=strand_light.assets(load,manifest,transfer,meshes,sunset,project)
maps["L048"]=lambda:strand_map.assemble(spawn,body,box,{**models,**kit,**houses,**home,**plant,**extras,**field,
    **town,**stage,**hotel,**tide,**ward,**office,**terminal,**erg,**alpine,**grove,**yard,**drain_kit,**littoral},
    mats,ward_lamps,bay_light,tideline,sunset[0],editor.get_editor_world())
isle,nocturne=beacon_light.assets(load,manifest,transfer,meshes,extras["Sky"],project,littoral)
maps["L097"]=lambda:beacon_map.assemble(spawn,body,box,{**models,**kit,**home,**plant,**extras,**field,**tide,**ward,
    **office,**erg,**hotel,**town,**littoral,**isle},mats,ward_lamps,bay_light,nocturne,extras["Sky"],editor.get_editor_world())
deep,soundings=dive_light.assets(load,manifest,transfer,meshes,summit_skies[1])
maps["L007"]=lambda:dive_map.assemble(spawn,body,box,{**models,**kit,**houses,**home,**plant,**extras,**field,
    **town,**stage,**hotel,**tide,**ward,**office,**erg,**alpine,**drain_kit,**yard,**littoral,**isle,**deep},
    mats,ward_lamps,bay_light,(*soundings,breaker),summit_skies[1],editor.get_editor_world())
sink,chasm=karst_light.assets(load,manifest,transfer,meshes)
maps["L008"]=lambda:karst_map.assemble(spawn,body,{**models,**kit,**extras,**hotel,**tide,**erg,**alpine,
    **littoral,**isle,**deep,**drain_kit,**sink,"MossDrape":town["MossDrape"]},mats,ward_lamps,bay_light,chasm,summit_skies[1],editor.get_editor_world())
arbour,woodland=canopy_light.assets(load,manifest,transfer,meshes)
springs,thermal_look=thermal_light.assets(load,manifest,transfer,meshes,summit_skies[1])
maps["L027"]=lambda:thermal_map.assemble(spawn,body,{**models,**kit,**home,**extras,**town,**stage,**tide,**office,
    **terminal,**erg,**alpine,**grove,**yard,**littoral,**isle,**drain_kit,**sink,**arbour,**springs},
    mats,ward_lamps,bay_light,thermal_look,vapour,summit_skies[1],editor.get_editor_world())
maps["L023"]=lambda:canopy_map.assemble(spawn,body,{**models,**kit,**home,**extras,**town,**tide,
    **terminal,**erg,**alpine,**grove,**yard,**littoral,**isle,**drain_kit,**sink,**arbour},
    mats,ward_lamps,bay_light,(*woodland,silver),chasm,vapour,undercast,open_air[0],editor.get_editor_world())
basin,glaze=bath_light.assets(load,manifest,transfer,open_air[0])
maps["L037"]=lambda:bath_map.assemble(spawn,body,{**models,**kit,**home,**extras,**town,**stage,**tide,
    **ward,**office,**terminal,**erg,**grove,**yard,**littoral,**drain_kit,**springs,**basin},
    mats,ward_lamps,bay_light,glaze,open_air[0],editor.get_editor_world())
filing=archive_map.assets(load,manifest,transfer,meshes)
maps["L115"]=lambda:archive_map.assemble(spawn,body,box,{**models,**kit,**home,**extras,**plant,**ward,**office,
    **terminal,**littoral,**filing,**{k:drain_kit[k] for k in ("ValveDrum","Shale","Collapse")},
    "Reel":field["Reel"],"CageLight":field["CageLight"]},
    mats,ward_lamps,bay_light,vapour,open_air[0],editor.get_editor_world())
bunker=echo_map.assets(load,manifest,transfer,meshes)
dispatch=night_desk.assets(load,manifest,transfer,meshes)
pocket_assets.assets(load,manifest,transfer,project,meshes)
maps["L006"]=lambda:echo_map.assemble(spawn,body,box,
    {**models,**kit,**home,**ward,**littoral,**filing,**bunker,"CageLight":field["CageLight"]},
    mats,ward_lamps,bay_light,open_air[0])
for code in look_stages.LOOKS:
    maps[code]=lambda code=code: look_stages.assemble(code,spawn,body,box,extras,cube,liquid,mats["Fault"])
for code,author in maps.items():
    target="/Game/Generated/"+code
    ready=transfer/(code+".ready")
    if library.does_asset_exist(target):
        if ready.exists():
            continue
        raise RuntimeError("Incomplete map already exists: "+target)
    if not levels.new_level(target):
        raise RuntimeError("Cannot create "+code)
    author()
    saved=u.DAMapAuthor.batch_structure(editor.get_editor_world(),cube)
    u.log(f"Dead Air: {code} batching removed {saved} static actors, all instances retained")
    volume=spawn(u.PostProcessVolume,0,0,0)
    atmosphere=spawn(u.ExponentialHeightFog,0,0,0)
    environment={"L037":open_air[0],"L027":summit_skies[1],"L023":open_air[0],"L008":summit_skies[1],"L007":summit_skies[1],"L048":sunset[1],"L188":rain_hdr,"L063":open_air[0],"L093":summit_skies[0],"L046":desert_skies[0],"L036":dusk_air,"L054":coast,"L094":day,"L011":rooftop,"L010":cloud}.get(code,extras["Sky"])
    u.DAMapAuthor.apply_film(volume,atmosphere,(look_stages.LOOKS[code] if code in look_stages.LOOKS else film.SLOTS[code]),echo_map.receiver() if code=='L006' else glass,environment)
    if code=="L023":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.066,.113,.084,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_density",.028)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.027,.054,.049,1))
        fog.set_editor_property("fog_max_opacity",.69)
    if code=="L008":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.047,.072,.097,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.019,.035,.047,1))
        fog.set_editor_property("fog_max_opacity",.73)
    if code=="L097":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.42,.51,.59,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.071,.104,.141,1))
        fog.set_editor_property("fog_max_opacity",.56)
    if code=="L048":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.57,.59,.67,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.48,.41,.36,1))
        fog.set_editor_property("fog_max_opacity",.68)
    if code=="L188":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.52,.62,.69,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.33,.435,.505,1))
        fog.set_editor_property("fog_max_opacity",.72)
    if code=="L063":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.72,.79,.87,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.53,.66,.79,1))
        fog.set_editor_property("fog_max_opacity",.79)
    if code=="L093":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.64,.77,.92,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.58,.68,.82,1))
        fog.set_editor_property("fog_max_opacity",.78)
    if code=="L011":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.84,.80,.74,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.46,.52,.57,1))
        fog.set_editor_property("fog_max_opacity",.80)
    if code=="L036":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.57,.62,.69,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.38,.32,.26,1))
        fog.set_editor_property("fog_max_opacity",.81)
    if code=="L004":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.59,.68,.74,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.089,.118,.131,1))
    if code=="L002":
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.025,.032,.038,1.))
    if code=="L034":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.47,.54,.6,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.031,.044,.047,1.))
    if code=="L054":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.34,.49,.58,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.017,.039,.052,1))
    if code=="L010":
        settings=volume.get_editor_property("settings")
        settings.set_editor_property("ambient_cubemap_tint",u.LinearColor(.225,.265,.331,1))
        volume.set_editor_property("settings",settings)
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.33,.38,.43,1))
        fog.set_editor_property("fog_max_opacity",.97)
    if code in ("L069","L009","L109"):
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.014,.021,.035,1))
        fog.set_editor_property("fog_max_opacity",1.)
    if code=="L035":
        fog=atmosphere.get_component_by_class(u.ExponentialHeightFogComponent)
        fog.set_editor_property("fog_inscattering_luminance",u.LinearColor(.007,.011,.018,1))
    volume.set_actor_label("Recorder_"+code)
    if not levels.save_current_level():
        raise RuntimeError("Cannot save "+code)
    library.save_directory("/Game/Imported",only_if_is_dirty=True,recursive=True)
    ready.write_text(target,encoding="utf8")
    u.log("Dead Air: authored "+code+" saved")
