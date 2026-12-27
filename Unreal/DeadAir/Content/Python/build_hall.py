"""Run in UnrealEditor after Tools/prepare.py. Only writes Generated and Imported."""
from pathlib import Path
import json
import sys
import unreal as u

project = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
sys.path.insert(0, str(project / "Content/Python"))
import hall
import bay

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
        tex=load(project.parents[1]/"public/tex"/obj.get("directory","trim")/obj["maps"][channel],
                 folder+"/"+name,u.Texture2D)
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
        paper=name=="Paper"
        if paper:
            uv=node(u.MaterialExpressionTextureCoordinate,-1260,100,u_tiling=3.,v_tiling=4.2)
        if name=="Felt":
            uv=node(u.MaterialExpressionTextureCoordinate,-1260,100,u_tiling=1.41,v_tiling=1.41)
        if "arm" in obj["maps"]:
            # Preserve the physical repeat length on beams and walls of different sizes.
            coord=node(u.MaterialExpressionTextureCoordinate,-1650,-220)
            repeat=node(u.MaterialExpressionVectorParameter,-1690,80,
                        parameter_name="RepeatUV",default_value=u.LinearColor(1,1,0,0))
            xy=node(u.MaterialExpressionComponentMask,-1420,80,r=True,g=True,b=False,a=False)
            uv=node(u.MaterialExpressionMultiply,-1150,-170)
            edit.connect_material_expressions(repeat,"",xy,"")
            edit.connect_material_expressions(xy,"",uv,"B")
            edit.connect_material_expressions(coord,"",uv,"A")
        base=sample("diffuse" if paper else "color",0)
        tint=node(u.MaterialExpressionConstant3Vector,-800,365,
                  constant=u.LinearColor(*obj["tint"],1))
        mul=node(u.MaterialExpressionMultiply,-415,0)
        if paper:
            # Keep the woven floral pattern faint and narrow, with aged yellow paper underneath.
            under=node(u.MaterialExpressionConstant3Vector,-790,-330,constant=u.LinearColor(.41,.37,.32,1))
            blend=node(u.MaterialExpressionLinearInterpolate,-575,-125,const_alpha=.29)
            edit.connect_material_expressions(under,"",blend,"A")
            edit.connect_material_expressions(base,"RGB",blend,"B")
            edit.connect_material_expressions(blend,"",mul,"A")
        elif name=="Felt":
            # Apply the second carpet scan in continuous floor space, across the tile seams.
            scan=manifest["surfaces"]["Wear"]
            dirt=load(project.parents[1]/"public/tex/hd"/scan["maps"]["color"],folder+"/Wear",u.Texture2D)
            world=node(u.MaterialExpressionWorldPosition,-1720,-430)
            axes=node(u.MaterialExpressionComponentMask,-1450,-430,r=True,g=True,b=False,a=False)
            scale=node(u.MaterialExpressionMultiply,-1190,-430,const_b=1./630.)
            detail=node(u.MaterialExpressionTextureSample,-950,-430,texture=dirt)
            gain=node(u.MaterialExpressionMultiply,-690,-430,const_b=8.1)
            low=node(u.MaterialExpressionAdd,-460,-430,const_b=.42)
            patch=node(u.MaterialExpressionMultiply,-420,-205)
            for src,out,dst,inlet in [(world,"",axes,""),(axes,"",scale,"A"),(scale,"",detail,"UVs"),
                                     (detail,"RGB",gain,"A"),(gain,"",low,"A"),(low,"",patch,"A"),
                                     (base,"RGB",patch,"B"),(patch,"",mul,"A")]:
                if not edit.connect_material_expressions(src,out,dst,inlet):
                    raise RuntimeError("Cannot connect carpet scan")
        else:
            edit.connect_material_expressions(base,"RGB",mul,"A")
        edit.connect_material_expressions(tint,"",mul,"B")
        connect(mul,prop.MP_BASE_COLOR)
        connect(sample("normal" if paper else "normalgl",610),prop.MP_NORMAL)
        packed="arm" in obj["maps"]
        mask=sample("arm" if packed else "specular" if paper else "roughness",1050)
        if packed:
            edit.connect_material_property(mask,"R",prop.MP_AMBIENT_OCCLUSION)
            edit.connect_material_property(mask,"B",prop.MP_METALLIC)
            rough=node(u.MaterialExpressionMultiply,-320,1150,const_b=obj["roughness"])
            edit.connect_material_expressions(mask,"G",rough,"A")
            connect(rough,prop.MP_ROUGHNESS)
        elif paper:
            # The ShareTextures map represents specular response, not roughness.
            edit.connect_material_property(mask,"R",prop.MP_SPECULAR)
            connect(scalar(.78,970),prop.MP_ROUGHNESS)
        else:
            edit.connect_material_property(mask,"R",prop.MP_ROUGHNESS)
        if name=="Trim":
            connect(scalar(.84,1360),prop.MP_METALLIC)
    edit.recompile_material(mat)
    library.save_loaded_asset(mat,False)
    return mat


def spawn(cls,x,y,z,yaw=0,pitch=0):
    return u.DAMapAuthor.place_piece(editor.get_editor_world(),cls,V(x,y,z),R(roll=0,pitch=pitch,yaw=yaw))


def body(mesh,pos,yaw,scale,tag=None,mat=None,pitch=0):
    a=spawn(u.StaticMeshActor,*pos,yaw,pitch)
    c=a.static_mesh_component
    moving=tag in ("Seam","BayDoor","Load")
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
    if key in ("BayFloor","Rail","Poured","Shutter","Masonry"):
        w,d,h=size
        a,b=(w,d) if h<=min(w,d) else (max(w,d),h)
        repeat={"BayFloor":300,"Rail":160,"Poured":320,"Shutter":310,"Masonry":280}[key]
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
        box("Fluorescent",(X,Y,H-8),(119,36,2))
    bright=spawn(u.RectLight,X,Y,H-13,pitch=-90)
    light=bright.get_component_by_class(u.RectLightComponent)
    light.set_mobility(u.ComponentMobility.MOVABLE)
    light.set_editor_property("intensity_units",u.LightUnits.LUMENS)
    light.set_intensity(1380+(x*79+y*37)%860)
    light.set_editor_property("attenuation_radius",610)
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
    fog=spawn(u.ExponentialHeightFog,0,0,0).get_component_by_class(u.ExponentialHeightFogComponent)
    fog.set_editor_property("fog_density",.012)
    fog.set_volumetric_fog(True)
    spawn(u.PlayerStart,hall.START[0]*step,hall.START[1]*step,96,-48)


def bay_light(x,y,z,tag,lumens,radius,kelvin):
    actor=spawn(u.PointLight,x,y,z)
    actor.set_editor_property("tags",[u.Name(tag)])
    light=actor.get_component_by_class(u.PointLightComponent)
    light.set_mobility(u.ComponentMobility.MOVABLE)
    light.set_editor_property("intensity_units",u.LightUnits.LUMENS)
    light.set_intensity(lumens)
    light.set_editor_property("attenuation_radius",radius)
    light.set_editor_property("source_radius",10)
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
    for x,y in bay.REFUGES:
        bay_light(x,y,248,"Refuge",1190,415,2460)
        box("Rail",(x,y,432),(3,3,414))
        box("Fluorescent",(x,y,231),(28,28,12))
    bay_light(850,2100,286,"Load",1850,525,2870)
    box("Fluorescent",(850,2100,310),(85,39,9),"Load")
    for x in (635,1550,2310,3360,4270,4780):
        for y in (875,2550 if x<3300 else 3140):
            box("Rail",(x,y,565),(164,35,9))
            for dx in (-65,65):
                box("Rail",(x+dx,y,604),(3,3,72))
            box("Fluorescent",(x,y,558),(154,29,8),"Tube")
            bay_light(x,y,485,"Mains",3300+(x%7)*400,1110,6600+(x%9)*170)
    bay_light(5600,2150,234,"Headlight",2680,750,3610)
    fog=spawn(u.ExponentialHeightFog,0,0,0).get_component_by_class(u.ExponentialHeightFogComponent)
    fog.set_editor_property("fog_density",.022)
    fog.set_volumetric_fog(True)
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
for key,entry in manifest["cast"].items():
    base="/Game/Imported/Creatures/"+key
    mesh=load(transfer/entry["file"],base,u.SkeletalMesh)
    folder=f"{base}/{key}/SkeletalMeshes/{key}"
    take=library.load_asset(folder+"_Anim")
    bounds=mesh.get_bounds()
    if mesh.get_path_name()!=folder+"."+key or not isinstance(take,u.AnimSequence):
        raise RuntimeError("Missing skeletal mesh or performance for "+key)
    if abs(bounds.box_extent.z*2-entry["height"]*100)>.5 or abs(bounds.origin.z-bounds.box_extent.z)>.5:
        raise RuntimeError("Incorrect bind-pose dimensions for "+key)
    if abs(take.get_play_length()-5.2)>.01:
        raise RuntimeError("Missing locomotion take for "+key)
    u.log(f"Dead Air: {key} height {bounds.box_extent.z*2:.1f} cm, {take.get_play_length():.2f}s")
for key,entry in manifest["sounds"].items():
    snd=load(transfer/entry["file"],"/Game/Imported/Audio",u.SoundWave)
    if snd.get_name()!=key:
        raise RuntimeError("Audio import name differs from gameplay reference: "+key)
mats={k:material(k,v) for k,v in manifest["surfaces"].items() if k!="Wear"}
mats["Fluorescent"]=material("Fluorescent",{})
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
    if not levels.save_current_level():
        raise RuntimeError("Cannot save "+code)
    library.save_directory("/Game/Imported",only_if_is_dirty=True,recursive=True)
    ready.write_text(target,encoding="utf8")
    u.log("Dead Air: authored "+code+" saved")
