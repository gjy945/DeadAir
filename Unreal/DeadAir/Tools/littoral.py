"""Verify CC0 coast scans and export two continuous meshes from one survey."""
from array import array
import json
from pathlib import Path
import sys
import bpy

SCENE={
    "Coconut":"palm","Feather":"tree-fern","Arum":"elephant-ear-plant","Heliconia":"bird-of-paradise-plant",
    "GroveFern":"bracken-fern","Banana":"banana-plant","BeachRock":"reef-rock-large","Pebble":"reef-rock-small",
    "ShoreRock":"reef-rock-medium","SeaStack":"sea-stack","GreyCrag":"rock-outcrop",
    "Skiff":"rowboat","Dory":"flat-bottom-boat","Trawler":"fishing-trawler","Cutter":"sailing-yacht",
    "Jetty":"wooden-jetty","Hatchling":"sea-turtle","DipNet":"fishing-landing-net",
    "SandChair":"sun-lounger","CoolBox":"cooler-box","Brolly":"beach-umbrella","Surfboard":"surfboard",
    "CabinSofa":"corner-sofa","BathTowels":"folded-towel-stack","SoundBox":"bookshelf-speaker",
    "BookOpen":"open-book","DuskOil":"coast-at-dusk-painting","SignalLamp":"storm-lantern",
    "HouseLamp":"table-lamp","FruitBox":"crate-of-apples","FruitPail":"wooden-apple-bucket",
    "Flex":"coiled-guitar-cable"
}
ISLE={"WhiteTower":"lighthouse","Anchor":"ship-anchor","SaltCask":"wooden-barrel","TallShip":"galleon"}
BANK={"Wrack":"bank","CoconutBark":"bark","RoseSand":"dry","Mangrove":"leaf",
      "BasaltReef":"reef","Strand":"sand","Littoral":"shore","Foreshore":"tide"}

def export(out,name,ocean,survey=None):
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"Content/Python"))
    import strand
    survey=survey or strand
    xs,ys=survey.grid(ocean)
    w=len(xs)
    # Store the bed on UV0. Interchange can repack UV1 for lightmaps.
    # The distance to the bottom varies under every wave
    # and costs no texture lookup or screen-space depth read.
    points=[(x,-y,survey.height(x,y)) for y in ys for x in xs]
    faces=[(i,i+w,i+w+1,i+1) for j in range(len(ys)-1) for i in range(j*w,j*w+w-1)]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    geo=bpy.data.meshes.new(name)
    geo.from_pydata([(x,y,0) for x,y,z in points] if ocean else points,[],faces)
    geo.update()
    geo.polygons.foreach_set("use_smooth",[True]*len(faces))
    layer=geo.uv_layers.new(name="Survey")
    coords=[(z,x/3.8+y/7.4) if ocean else (x/3.8,y/3.8) for x,y,z in points]
    layer.data.foreach_set("uv",array("f",(v for loop in geo.loops for v in coords[loop.vertex_index])))
    obj=bpy.data.objects.new(name,geo)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    target=out/(name+".glb")
    bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",use_selection=True,export_animations=False)
    return dict(file=target.name,vertices=len(points),triangles=2*len(faces))

def rest_pose(objects):
    # Freeze the glTF armature before determining the lowest flipper. The
    # importer's hidden bone gizmo must never enter the mesh or its bounds.
    deps=bpy.context.evaluated_depsgraph_get()
    for ob in objects:
        ob.data=bpy.data.meshes.new_from_object(ob.evaluated_get(deps),depsgraph=deps)
        ob.modifiers.clear()
    bpy.context.view_layer.update()

def transfer(mesh,manifest,public,digest,out):
    for k,v in SCENE.items():
        if k=="Hatchling":
            mesh(k,v,"coast","littoral",members=("sea-turtle",),clean=rest_pose)
        else:mesh(k,v,"coast","littoral")
    for k,v in ISLE.items():mesh(k,v,"island","littoral")
    folder=public/"coast"
    records=json.loads((folder/"sources.json").read_text())
    def check(n):
        data=records[n]
        assert data["license"]=="CC0-1.0" and data["sha256"]==digest(folder/n),n
        return data["sha256"]
    for key,name in BANK.items():
        maps=dict(color=name+".jpg",normalgl=name+"-n.jpg",arm=name+"-arm.jpg")
        manifest["surfaces"][key]=dict(source=records[maps["color"]]["source"],directory="../coast",
                maps=maps,hashes={n:check(n) for n in maps.values()},tint=[.82,.82,.80])
    for key,name in (("Afterglow","sky.hdr"),("WestLight","sun.hdr")):
        manifest["skies"][key]=dict(file="coast/"+name,source=records[name]["source"],original=check(name))
    for key in ("TidalFlat","SeaSheet"):
        manifest["geometry"][key]=export(out,key,key=="SeaSheet")
    normal=Path(__file__).resolve().parents[1]/"Scans/Swell"
    cert=json.loads((normal/"sources.json").read_text())["waternormals.jpg"]
    assert cert["license"]=="MIT" and digest(normal/"waternormals.jpg")==cert["sha256"]
    manifest["waterNormal"]=cert
    surf=json.loads((public/"audio/sources.txt").read_text())["surf"]
    assert surf["license"]=="CC0" and digest(public/"audio"/surf["file"])==surf["renderedSha256"]
