"""The airport and basin share the sand and fragments, with one import per source."""
from pathlib import Path
from array import array
import sys,json,bpy
from math import sin,cos

SCENE={
    "SpringJar":"painted-terracotta-amphora","WaterJug":"standing-amphora","SpillJug":"lying-amphora",
    "Pump":"pump-water-filter","Bottle":"steel-canteen","OilLamp":"clay-oil-lamp","JarRack":"wooden-amphora-rack",
    "DuneArch":"red-sandstone-arch","Mesa":"red-sandstone-mesa","Hoodoo":"red-sandstone-hoodoo",
    "Ruins":"ruined-colonnade","Drum":"fluted-doric-column-drum","BrokenBase":"broken-statue-plinth",
    "Shaft":"fallen-doric-column","Thorns":"savanna-thornbush","Brush":"spreading-thornbush",
    "Withered":"dead-thornbush","CampMast":"radio-mast-camp","FieldTruck":"military-utility-vehicle",
    "Flysheet":"camping-tent","Rucksack":"canvas-backpack-bedroll","FirePit":"campfire-ring",
    "StoveBowl":"bronze-tripod-brazier","Bedroll":"rolled-sleeping-bag","WaterCan":"jerry-can",
    "Gunny":"sandbag-wall-curved","WreckedCrate":"pine-supply-crate-broken","Cord":"coiled-rope",
    "DesertScope":"roof-prism-binoculars","Compass":"baseplate-compass","Platter":"ancient-coin-tray",
    "CreekStone":"sandstone-river-stone"}
FRESH={"Acacia":"umbrella-acacia","Agave":"agave-rosette","DryTuft":"savanna-grass-patch","Rush":"sedge-tuft",
       "SurveySheet":"open-parchment-scroll","SurveyRoll":"rolled-parchment-map","Butte":"sandstone-formation-set",
       "FieldStove":"canister-camp-stove","SpringWell":"frontier-stone-well"}

# The source vignettes include soil and weeds that belong on the ground.
# Keep only the actual prop on the balance, atop the columns and in the braziers.
PARTS={"WaterJug":("amphora_upright_terra",),"Drum":("drum_marble",),
       "JarRack":("amphora_rack_terra","amphora_rack_wood"),
       "StoveBowl":("brazier_ash","brazier_bronze","brazier_dark")}

def terrain(out):
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"Content/Python"))
    import basin
    # Dense 40 cm footfall grid, then 90 cm and 4 m for the distant skyline.
    def axis(lo,hi):
        edge=[.9*i for i in range(1,16)]+[13.5+4*i for i in range(1,76)]
        return [lo-x for x in reversed(edge)]+[i*.4 for i in range(round(lo/.4),round(hi/.4)+1)]+[hi+x for x in edge]
    xs,ys=axis(-22,190),axis(-70,62)
    w=len(xs)
    points=[(x,-y,basin.height(x,y)) for y in ys for x in xs]
    faces=[(i,i+w,i+w+1,i+1) for j in range(len(ys)-1) for i in range(j*w,j*w+w-1)]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m=bpy.data.meshes.new("Erg")
    m.from_pydata(points,[],faces)
    m.update()
    m.polygons.foreach_set("use_smooth",[True]*len(faces))
    uv=m.uv_layers.new(name="Wind")
    coords=[(x/3.53+.14*sin(.15*y)+.031*cos(x*.67),y/3.53+.1*sin(.21*x+.13*y)) for x,y,z in points]
    uv.data.foreach_set("uv",array("f",(a for loop in m.loops for a in coords[loop.vertex_index])))
    colors=m.color_attributes.new(name="COLOR_0",type="FLOAT_COLOR",domain="POINT")
    colors.data.foreach_set("color",array("f",(a for x,y,z in points for a in basin.weights(x,-y,z))))
    obj=bpy.data.objects.new("Erg",m)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    target=out/"Erg.glb"
    bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",use_selection=True,
                    export_vertex_color="ACTIVE",export_animations=False)
    return dict(file=target.name,vertices=len(points),triangles=2*len(faces))

def transfer(mesh,manifest,public,digest,out):
    for key,name in SCENE.items():mesh(key,name,"desert","desert",PARTS.get(key))
    for key,name in FRESH.items():mesh(key,name,"Desert","desert")
    mesh("Kilim","flatweave-kilim-rug","coast","desert")
    for key,name in (("Moraine","snowy-boulder"),("Snowbank","snowbank"),("FrostRidge","mountain-ridge")):
        mesh(key,name,"summit","desert")
    folder=public/"desert"
    cert=json.loads((folder/"sources.json").read_text(encoding="utf8"))
    def original(n):
        assert cert[n]["sha256"]==digest(folder/n) and cert[n]["license"]=="CC0-1.0"
        return cert[n]["sha256"]
    for key,name in (("RoseDawn","dawn.hdr"),("Zenith","day.hdr"),("ColdSky","moon.hdr")):
        manifest["skies"][key]=dict(source=cert[name]["source"],file="desert/"+name,original=original(name))
    for key,name,tint in (("LeeSand","red",[.84,.75,.69]),("Gravel","grit",[.84,.78,.68]),("SandRock","rock",[.84,.73,.62])):
        maps=dict(color=name+".jpg",normalgl=name+"-n.jpg",arm=name+"-arm.jpg")
        manifest["surfaces"][key]=dict(source=cert[maps["color"]]["source"],directory="../desert",maps=maps,
                                       hashes={n:original(n) for n in maps.values()},tint=tint)
    manifest["surfaces"]["Drift"]=snow_drift(public,digest)
    manifest["geometry"]["Erg"]=terrain(out)

def snow_drift(public,digest):
    folder=public/"summit"
    records=json.loads((folder/"sources.json").read_text(encoding="utf8"))
    maps=dict(color="drift.jpg",normalgl="drift-n.jpg",arm="drift-arm.jpg")
    hashes={n:digest(folder/n) for n in maps.values()}
    for n,h in hashes.items():
        assert records[n]["license"]=="CC0-1.0" and h==records[n]["sha256"]
    return dict(source=records[maps["color"]]["source"],directory="../summit",maps=maps,
                hashes=hashes,tint=[.84,.88,.91])
