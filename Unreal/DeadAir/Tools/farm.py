"""Prepare the licensed field kit in the source manufacturer's coordinate system."""
import hashlib
import math
import json
import bpy
import bmesh
from motor import bake


def barn(path, out):
    # This particular exterior scan has two sliding leaves and an opaque
    # photographic backstop 2.5 m behind them. Keep the actual sloping ramp.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    source,=[ob for ob in bpy.context.scene.objects if ob.type=="MESH"]
    data=source.data.copy()
    data.transform(source.matrix_world)
    groups={}
    for f in data.polygons:
        points=[data.vertices[i].co for i in f.vertices]
        if all(2.18<abs(p.x)<2.21 and -5.01<p.y<-2.49 for p in points) and any(p.y>-2.51 for p in points):
            continue
        leaf=all(-6.1<p.y<-4.7 and abs(p.x)<2.1 and .99<p.z<4.35 for p in points)
        # The lintel spans both leaves and stays attached to the wall.
        if min(p.x for p in points)<0<max(p.x for p in points):
            leaf=False
        name=("BarnLeft" if sum(p.x for p in points)<0 else "BarnRight") if leaf else "Barn"
        groups.setdefault(name,set()).add(f.index)
    assert set(groups)=={"Barn","BarnLeft","BarnRight"}
    assert sum(map(len,groups.values()))==len(data.polygons)-10
    records={}
    for key,faces in groups.items():
        part=data.copy()
        work=bmesh.new()
        work.from_mesh(part)
        bmesh.ops.delete(work,geom=[f for f in work.faces if f.index not in faces],context="FACES")
        work.to_mesh(part)
        work.free()
        if key=="BarnRight":
            # The scanned leaf is ajar by 24 degrees. Bring the door
            # flush with its jamb before measuring the sliding travel.
            c,s=math.cos(math.radians(24)),math.sin(math.radians(24))
            for v in part.vertices:
                if v.co.x<.05:continue  # lintel trim at the centre seam
                x,y=v.co.x-2.,v.co.y+5.
                v.co.x,v.co.y=2.+x*c+y*s,-5.-x*s+y*c
        part.update()
        obj=bpy.data.objects.new(key,part)
        obj.name=obj.data.name=key
        bpy.context.scene.collection.objects.link(obj)
        bpy.ops.object.select_all(action="DESELECT")
        bpy.context.view_layer.objects.active=obj
        obj.select_set(True)
        target=out/(key+".glb")
        bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",use_selection=True,
                                  export_image_format="AUTO",export_animations=False)
        records[key]=dict(file=target.name,triangles=len(part.loop_triangles),meters=list(obj.dimensions),
                          pivot=[0,0,0])
    return records


def transfer(public,out,manifest):
    root=public/"field"
    catalog=json.loads((root/"sources.json").read_text(encoding="utf8"))
    pieces={}
    def add(name,groups):
        path=root/(name+".glb")
        cert=catalog[path.name]
        assert cert["license"]=="CC0-1.0"
        original=hashlib.sha256(path.read_bytes()).hexdigest()
        assert cert["sha256"]==original
        imported=barn(path,out) if name=="hay-barn" else bake(path,out,groups)
        for key,record in imported.items():
            pieces[key]=dict(record,source=cert["source"],original=original,originalPath="field/"+path.name)
    add("frontier-windpump",[
        ("Tower",lambda n:not n.startswith(("windpump_rotor","windpump_head")),(0,0,0)),
        ("Vane",lambda n:n.startswith("windpump_head"),(0,0,7.77)),
        ("Rotor",lambda n:n.startswith("windpump_rotor"),(0,-.66,7.77))])
    add("tool-shed",[
        ("Store",lambda n:not n.startswith("door_"),(0,0,0)),
        ("StoreLeft",lambda n:n=="door_L_mesh",(.73,-1.26,.25)),
        ("StoreRight",lambda n:n=="door_R_mesh",(-.73,-1.26,.25))])
    add("frontier-water-trough",[
        ("Channel",lambda n:n!="water_trough_water",(0,0,0)),
        ("Gauge",lambda n:n=="water_trough_water",(0,0,.22))])
    add("hay-barn",None)
    for name,key in (("farm-tractor","Tractor"),("grain-silos","Silos"),("square-straw-bale","Bale"),
                     ("tied-burlap-sack","Sack"),("laden-wooden-handcart","HandCart"),("common-reed","Reeds"),
                     ("lombardy-poplar","Poplar"),("grain-trailer","Trailer"),("wheelbarrow","Barrow"),
                     ("frontier-stone-well","FarmWell")):
        add(name,[(key,lambda n:True,(0,0,0))])
    manifest["farm"]=pieces


def reel(project,public,out,manifest):
    # The 24 cm reel is a two-flange print. Fit the matching spindle on
    # the Y axis, meter the STL once and reuse the scanned steel finish.
    src=project/"Scans"/"Harvest"
    source="https://www.thingiverse.com/thing:5626561"
    metal=public/"models"/"rusted_wheel_rim_01.glb"
    hashes={"FilmReel.stl":"3bdd589a94e3d56f74bb2eae7c68f82f09386f8086b9c82273c2f7140d24f8d6",
            "Spindle.stl":"74c0ca2f3f21fab4d29153d7d265b331e828224ee1952c088f1b994e3da5bbb2"}
    for name,digest in hashes.items():
        assert hashlib.sha256((src/name).read_bytes()).hexdigest()==digest
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(metal))
    steel=next(o for o in bpy.context.scene.objects if o.type=="MESH").data.materials[0]
    parts=[]
    for name,offset,direction in (("FilmReel.stl",-.008,1),("FilmReel.stl",.008,-1),("Spindle.stl",-.008,1)):
        bpy.ops.wm.stl_import(filepath=str(src/name),global_scale=.001)
        ob=bpy.context.active_object
        assert abs(ob.dimensions.z-(.06 if name.startswith("Spindle") else .24))<.0001
        ob.location=(0,offset,.12)
        if direction<0: ob.rotation_euler.z=3.141592653589793
        ob.data.materials.append(steel)
        parts.append(ob)
    bpy.ops.object.select_all(action="DESELECT")
    for ob in parts:ob.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    ob=bpy.context.active_object
    ob.name=ob.data.name="Reel"
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=.31)
    bpy.ops.object.mode_set(mode="OBJECT")
    target=out/"Reel.glb"
    bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",use_selection=True,
                              export_image_format="AUTO",export_animations=False,export_morph=False)
    manifest["optics"]["Reel"]=dict(source=source,license="CC BY 4.0",parts=hashes,
        original=hashlib.sha256(metal.read_bytes()).hexdigest(),file=target.name,
        triangles=len(ob.data.loop_triangles),meters=list(ob.dimensions))
