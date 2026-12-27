"""Run in UnrealEditor after Tools/prepare.py. Only writes Generated and Imported."""
from pathlib import Path
import json
import sys
import unreal as u

project = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
sys.path.insert(0, str(project / "Content/Python"))
import hall

transfer = project / "Saved/Transfer"
manifest = json.loads((transfer / "assets.json").read_text(encoding="utf8"))
assets = u.AssetToolsHelpers.get_asset_tools()
library = u.EditorAssetLibrary
edit = u.MaterialEditingLibrary
actors = u.get_editor_subsystem(u.EditorActorSubsystem)
levels = u.get_editor_subsystem(u.LevelEditorSubsystem)
V = u.Vector
R = u.Rotator


def load(source, dest, kind):
    # Give each GLB its own material namespace. Never guess which mesh a
    # multi-object import returned: prepare.py joins the pieces first.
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
        tex=load(project.parents[1]/"public/tex/trim"/obj["maps"][channel],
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
        return node(u.MaterialExpressionTextureSample,-850,y,texture=tex,
                    sampler_type=sampler.SAMPLERTYPE_NORMAL if normal else
                    sampler.SAMPLERTYPE_COLOR if color else sampler.SAMPLERTYPE_MASKS)

    prop=u.MaterialProperty
    def scalar(v,y):
        return node(u.MaterialExpressionConstant,-425,y,r=v)

    if name=="Fluorescent":
        connect(node(u.MaterialExpressionConstant3Vector,-355,0,
                     constant=u.LinearColor(8.8,7.6,5.1,1)),prop.MP_EMISSIVE_COLOR)
    else:
        paper=name=="Paper"
        base=sample("diffuse" if paper else "color",0)
        tint=node(u.MaterialExpressionConstant3Vector,-800,365,
                  constant=u.LinearColor(*obj["tint"],1))
        mul=node(u.MaterialExpressionMultiply,-415,0)
        edit.connect_material_expressions(base,"RGB",mul,"A")
        edit.connect_material_expressions(tint,"",mul,"B")
        connect(mul,prop.MP_BASE_COLOR)
        connect(sample("normal" if paper else "normalgl",610),prop.MP_NORMAL)
        mask=sample("specular" if paper else "roughness",1050)
        if paper:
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
    return actors.spawn_actor_from_class(cls,V(x,y,z),R(roll=0,pitch=pitch,yaw=yaw))


def body(mesh,pos,yaw,scale,tag=None,mat=None):
    a=spawn(u.StaticMeshActor,*pos,yaw)
    c=a.static_mesh_component
    c.set_mobility(u.ComponentMobility.MOVABLE if tag=="Seam" else u.ComponentMobility.STATIC)
    c.set_static_mesh(mesh)
    c.set_collision_profile_name("BlockAllDynamic" if tag=="Seam" else "BlockAll")
    a.set_actor_scale3d(V(*scale))
    if mat:
        c.set_material(0,mat)
    if tag:
        a.set_editor_property("tags",[u.Name(tag)])
        a.set_actor_label("Exchange_"+tag)
    return a


def box(key,pos,size,tag=None,yaw=0):
    return body(cube,pos,yaw,[v/100 for v in size],tag,mats[key])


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
    light.set_intensity(2180+(x*79+y*37)%1150)
    light.set_editor_property("attenuation_radius",610)
    light.set_editor_property("source_width",117)
    light.set_editor_property("source_height",32)
    light.set_editor_property("use_temperature",True)
    light.set_editor_property("temperature",4080+(x*13+y*19)%420)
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
    fog.set_editor_property("volumetric_fog",True)
    spawn(u.PlayerStart,hall.START[0]*step,hall.START[1]*step,96,-48)


hall.check()
target="/Game/Generated/L000"
if library.does_asset_exist(target):
    raise RuntimeError("L000 already exists. Move it in the Content Browser before regenerating.")
cube=library.load_asset("/Engine/BasicShapes/Cube")
models={k:load(transfer/v["file"],"/Game/Imported/Props/"+k,u.StaticMesh)
        for k,v in manifest["models"].items()}
for key,entry in manifest["sounds"].items():
    snd=load(transfer/entry["file"],"/Game/Imported/Audio",u.SoundWave)
    if snd.get_name()!=key:
        raise RuntimeError("Audio import name differs from gameplay reference: "+key)
mats={k:material(k,v) for k,v in manifest["surfaces"].items()}
mats["Fluorescent"]=material("Fluorescent",{})
if not levels.new_level(target):
    raise RuntimeError("Cannot create Level 0")
assemble()
if not levels.save_current_level():
    raise RuntimeError("Cannot save Level 0")
library.save_directory("/Game/Imported",only_if_is_dirty=False,recursive=True)
(transfer/"L000.ready").write_text(target,encoding="utf8")
u.log("Dead Air: authored Level 0 saved")
