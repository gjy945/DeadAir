"""One-time, in-place repair of pre-existing UE skeletal material slots."""
from pathlib import Path
import json
import sys

SKINS=("Wire","Keeper","Hound","Clump","Duller","Castaway","Spearfisher")
EXPECTED={name:("M_Skin_"+name,) for name in SKINS}
EXPECTED.update(Hound=("M_Skin_Hound","Hair"),Passenger=("M_Witness","M_Ivory"),
                Whisker=("M_Whisker",),Agnathan=("M_Branchial",),
                SandSpirit=("teethMaterial_001","tongue01Material_001","Eye_brown_001","M_Eroded"))

def mesh_path(name):
    return f"Imported/Creatures/{name}/{name}/SkeletalMeshes/{name}"

def stamp(project):
    return project/"Saved/Transfer/CastBindings.ready"

def signature(project):
    records={}
    for name in EXPECTED:
        stat=(project/"Content"/(mesh_path(name)+".uasset")).stat()
        records[name]=(stat.st_size,stat.st_mtime_ns)
    return json.dumps([1,EXPECTED,records],sort_keys=True)

def ready(project):
    try:
        return stamp(project).read_text(encoding="utf8")==signature(project)
    except (OSError,UnicodeError):
        return False

def check_or_repair():
    import unreal as u
    project=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
    sys.path.insert(0,str(project/"Content/Python"))
    import surfaces as s
    import culvert_map,erg_surfaces,dive_light
    marker=stamp(project)
    fix=not ready(project)
    if fix:marker.unlink(missing_ok=True)
    u.log("CastBindings mode="+("repair" if fix else "reload"))
    for name,expected in EXPECTED.items():
        mesh=s.L.load_asset("/Game/"+mesh_path(name))
        if not mesh:raise RuntimeError("Missing skeletal mesh "+name)
        if fix:
            if name in SKINS:s.skin(mesh,name)
            elif name=="Passenger":s.passenger(mesh,s.L.load_asset(s.FOLDER+"/Wear/dirty_carpet"))
            elif name=="Whisker":culvert_map.pelage(s,mesh)
            elif name=="Agnathan":dive_light.eel(mesh)
            elif name=="SandSpirit":erg_surfaces.spirit(mesh)
        paths=[v.get_editor_property("material_interface").get_path_name()
               for v in mesh.get_editor_property("materials")]
        if len(paths)!=len(expected) or not all(
            path==(s.FOLDER+"/"+key+"."+key) if key.startswith("M_") else path.endswith("."+key)
            for path,key in zip(paths,expected)):
            raise RuntimeError(f"Wrong materials on {name}: {paths}")
        u.log(f"CastBindings {name} {','.join(expected)} PASS")
    if fix:marker.write_text(signature(project),encoding="utf8")

if __name__=="__main__":
    check_or_repair()
