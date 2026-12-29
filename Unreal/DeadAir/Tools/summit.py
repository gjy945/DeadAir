"""Level 93. Inputs are the licensed field recordings, GLBs and scans in the project."""
from pathlib import Path
import json,os,sys,subprocess
from array import array
from math import sin,cos
import bpy

CLIMB={
    "SummitPine":"snowy-pine","Fir":"snowy-spruce","Snag":"dead-spruce",
    "StormLight":"storm-lantern","Waypost":"snow-marker-pole","BentPost":"bowed-snow-marker-pole",
    "Probe":"snow-poles","Shovel":"snow-shovel","RedCrossKit":"first-aid-kit",
    "CrevasseBridge":"rope-bridge","ClimbPack":"hiking-backpack","GasBottle":"propane-cylinder",
    "SkiSet":"skis-in-snow","AxlePoles":"ski-poles","RescueDish":"rooftop-satellite-dish-small","Alp":"mountain-peak"}
CLOUD={"CloudPier":"frontier-boardwalk-section","CloudBridge":"covered-wooden-bridge",
       "CloudRail":"red-wooden-house-porch-railing","CloudLamp":"white-paper-lantern-string"}

def feather(objects):
    # The original roadside scan tiles end to end. Keep all of its small
    # surface detail, but taper the four sheer edges into the snowpack.
    obj,=objects
    mesh=obj.data
    if mesh.has_custom_normals:
        bpy.context.view_layer.objects.active=obj
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    low,high=obj.bound_box[0],obj.bound_box[6]
    for v in mesh.vertices:
        x,y,z=v.co
        a,b=(2*x-low[0]-high[0])/(high[0]-low[0]),(2*y-low[1]-high[1])/(high[1]-low[1])
        cover=max(.018,1.-abs(a)**2.45)*max(.028,1.-abs(b)**2.)
        h=cover*(.926+.091*sin(5.*a+2.*b)+.06*cos(8.*b-3.*a))
        v.co.z=low[2]+(z-low[2])*h
        v.co.y+=.092*sin(4.2*a+.24)+.064*a+.027*cos(10.*a+2.*b)
        v.co.x+=.08*sin(b*3.1+.41)*(.23+.77*abs(a))
    mesh.update()

def terrain(out):
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"Content/Python"))
    import north_slope as slope
    xs,ys=slope.axes()
    points=[(x,-y,slope.height(x,y)) for y in ys for x in xs]
    w=len(xs)
    faces=[(i,i+w,i+w+1,i+1) for j in range(len(ys)-1) for i in range(j*w,j*w+w-1)]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m=bpy.data.meshes.new("NorthFace")
    m.from_pydata(points,[],faces)
    m.update()
    m.polygons.foreach_set("use_smooth",[True]*len(faces))
    uv=m.uv_layers.new(name="Spindrift")
    uv.data.foreach_set("uv",array("f",(a/3.28 for loop in m.loops for a in points[loop.vertex_index][:2])))
    colors=m.color_attributes.new(name="COLOR_0",type="FLOAT_COLOR",domain="POINT")
    colors.data.foreach_set("color",array("f",(c for x,y,z in points for c in slope.packed(x,-y,z))))
    obj=bpy.data.objects.new("NorthFace",m)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    target=out/"NorthFace.glb"
    bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",use_selection=True,
                              export_vertex_color="ACTIVE",export_animations=False)
    return dict(file=target.name,vertices=len(points),triangles=2*len(faces))

def steps(manifest,digest,out):
    folder=Path(__file__).resolve().parents[1]/"Scans/AlpineSteps"
    for name,entry in json.loads((folder/"sources.json").read_text()).items():
        original=folder/name
        snow=name.startswith("default_snow_")
        assert entry["license"]==("CC0-1.0" if snow else "CC-BY-3.0") and entry["sha256"]==digest(original)
        key=("SnowStep" if snow else "IceStep")+original.stem.split(".")[-1]
        target=out/(key+".wav")
        subprocess.run([os.getenv("FFMPEG","ffmpeg"),"-loglevel","error","-y","-i",str(original),
                        "-ac","1","-af","atrim=end=0.24,afade=t=out:st=0.198:d=0.032",
                        "-c:a","pcm_s16le",str(target)],check=True)
        manifest["sounds"][key]=dict(file=target.name,original=entry["sha256"],source=name,library="AlpineSteps")

def transfer(mesh,manifest,public,digest,out):
    for k,v in CLIMB.items():mesh(k,v,"summit","summit")
    for k,v in CLOUD.items():mesh(k,v,"aerie","summit")
    mesh("WindSlab","snowbank","summit","summit",clean=feather)
    folder=public/"summit"
    records=json.loads((folder/"sources.json").read_text(encoding="utf8"))
    def check(name):
        record=records[name]
        assert record["license"]=="CC0-1.0" and record["sha256"]==digest(folder/name)
        return record["sha256"]
    for key,name in (("FrostSky","morning.hdr"),("Squall","squall.hdr")):
        manifest["skies"][key]=dict(source=records[name]["source"],file="summit/"+name,original=check(name))
    for key,name,tint in (("Snowprint","print",[.81,.85,.89]),("Firn","wind",[.86,.89,.91]),
                          ("Basalt","rock",[.71,.76,.79])):
        maps=dict(color=name+".jpg",normalgl=name+"-n.jpg",arm=name+"-arm.jpg")
        manifest["surfaces"][key]=dict(source=records[maps["color"]]["source"],directory="../summit",
                     maps=maps,hashes={n:check(n) for n in maps.values()},tint=tint)
    ice=Path(__file__).resolve().parents[1]/"Scans/Ice003"
    record=json.loads((ice/"source.json").read_text())
    assert record["license"]=="CC0-1.0"
    maps={Path(n).stem.split("_")[-1].lower():n for n in record["files"]}
    for n,h in record["files"].items():assert h==digest(ice/n)
    manifest["surfaces"]["Ice"]=dict(source=record["source"],scan="Ice003",maps=maps,
                                     hashes=record["files"],tint=[.58,.79,.91])
    manifest["geometry"]["NorthFace"]=terrain(out)
    steps(manifest,digest,out)
