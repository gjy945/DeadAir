"""CC0 airside machinery and baggage equipment, retaining the original UVs."""
import json
from array import array
from math import pi,sin,cos,exp
import bpy
from mathutils import Matrix
import bmesh

HALL={
    "Roller":"conveyor-roller-straight","Bend":"conveyor-roller-curve","BeltEnd":"conveyor-belt-transfer",
    "ConcourseSeat":"metro-platform-bench","FlutedPost":"metro-platform-column",
    "AirRoof":"empty-mall-skylight-ceiling","PaddedBench":"leather-banquette-bench",
    "BagDesk":"coffee-bar-counter","Kiosk":"data-terminal","ScanGate":"ticket-gate-row",
    "Cashpoint":"atm-kiosk","ApronLamp":"floodlight-mast","Ficus":"empty-mall-planter",
    "BagCart":"blue-hand-trolley","DisplayCase":"glass-table-display-case",
    "Jetway":"jet-bridge","Airliner":"narrowbody-airliner","Charter":"business-jet",
    "Hangar":"aircraft-hangar","MallBench":"empty-mall-bench","Agency":"reception-desk",
}
RAMP={"AirStairs":"airstair-truck","ControlTower":"control-tower","FuelTruck":"fuel-truck",
      "Pushback":"pushback-tug","TurboProp":"regional-turboprop"}


def flight(objects):
    for ob in objects:
        ob.matrix_world=Matrix.Rotation(-pi/2,4,'Z')@ob.matrix_world


def tread(objects):
    # One real nosing, tread and riser. Animate it around the two return
    # paths without a second copy of the source's stationary staircase.
    ob,=objects
    # The other escalator lane shares this mesh. Isolate it before editing.
    ob.data=ob.data.copy()
    m=bmesh.new()
    m.from_mesh(ob.data)
    m.transform(ob.matrix_world)
    remove=[v for v in m.verts if not (-.364<v.co.y<.061 and 2.38<v.co.z<2.59)]
    bmesh.ops.delete(m,geom=remove,context='VERTS')
    assert 10<=len(m.faces)<=34,len(m.faces)
    m.normal_update()
    m.to_mesh(ob.data)
    m.free()
    ob.matrix_world=Matrix.Rotation(-pi/2,4,'Z')


def hand(objects):
    # Zero the original glTF animation before baking. Keep the needle mesh,
    # including the counterweight, in its real 15.4 cm length.
    ob,=objects
    ob.animation_data_clear()
    ob.parent=None
    ob.matrix_world=Matrix.Diagonal((.077,.077,.077,1.))


def drift(out):
    # A shallow tongue of windblown sand on the last few metres of the
    # bridge. Its raised shoulders run up the sill but never lift the pawn.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    vertices=[]
    coords=[]
    nx,ny=184,86
    for i in range(nx+1):
        for j in range(ny+1):
            x,y=i*11/nx-7.4,4.05*(j/ny-.5)
            t=max(0.,min(1.,.13*(x+6.+.48*sin(4*y)+.25*sin(9*y))))
            z=-.014+.052*t*t+.18*t**3*abs(y)**2+.017*t*cos(15.*x+2.*sin(4*y))
            z+=.084*exp(-2.*(x+2.2)**2-3.5*(y-1.3)**2)+.056*t*sin(3*x+3*y)
            vertices.append((x,y,z))
            coords.append((x/2.1+.021*sin(y*3),y/2.1))
    pitch=ny+1
    faces=[(k,k+pitch,k+pitch+1,k+1) for i in range(nx) for k in range(i*pitch,i*pitch+ny)]
    mesh=bpy.data.meshes.new("FirstDrift")
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    uv=mesh.uv_layers.new(name="Wind")
    uv.data.foreach_set("uv",array("f",(v for loop in mesh.loops for v in coords[loop.vertex_index])))
    mesh.polygons.foreach_set("use_smooth",[True]*len(faces))
    ob=bpy.data.objects.new(mesh.name,mesh)
    bpy.context.scene.collection.objects.link(ob)
    ob.select_set(True)
    bpy.context.view_layer.objects.active=ob
    bpy.ops.export_scene.gltf(filepath=str(out/"FirstDrift.glb"),export_format="GLB",use_selection=True,export_animations=False)
    return dict(file="FirstDrift.glb",triangles=2*len(faces),surface="Dune")


def transfer(mesh,manifest,public,digest,out):
    source=public/"airport"
    cert=json.loads((source/"sources.json").read_text(encoding="utf8"))
    for key,name,tint in (("TerminalTile","stone",[.52,.56,.54]),("Apron","runway",[.64,.64,.58])):
        files={"color":name+".jpg","normalgl":name+"-n.jpg","arm":name+"-arm.jpg"}
        for f in files.values():
            assert digest(source/f)==cert[f]["sha256"] and cert[f]["license"]=="CC0-1.0"
        manifest["surfaces"][key]=dict(source=cert[files['color']]["source"],maps=files,directory="../airport",
            hashes={f:cert[f]["sha256"] for f in files.values()},tint=tint)
    sky=cert["sky.hdr"]
    assert sky["license"]=="CC0-1.0" and digest(source/"sky.hdr")==sky["sha256"]
    manifest["skies"]["DuskAir"]=dict(file="airport/sky.hdr",source=sky["source"],original=sky["sha256"])
    for key,name in HALL.items():mesh(key,name,"airport","airport")
    for key,name in RAMP.items():mesh(key,name,"Airport","airport")
    mesh("StairMotor","escalator","airport","airport",("escalator_body",),clean=flight)
    mesh("StairPan","escalator","airport","airport",("steps_left_mesh",),clean=tread)
    mesh("DeparturesClock","wall-clock","town","airport",("wall-clock",))
    mesh("MinuteArm","wall-clock","town","airport",("hand_second_mesh",),clean=hand)
    for key,name in (("Potsherd","broken-amphora"),("ColonnadeEnd","broken-doric-column"),
                     ("ShardStone","small-sandstone-pebble"),("DuneRock","red-sandstone-fallen-slabs")):
        mesh(key,name,"desert","airport")
    coast=public/"desert"
    sand=json.loads((coast/"sources.json").read_text())
    scans=dict(color="sand.jpg",normalgl="sand-n.jpg",arm="sand-arm.jpg")
    for name in scans.values():
        assert sand[name]["license"]=="CC0-1.0" and digest(coast/name)==sand[name]["sha256"]
    manifest["surfaces"]["Dune"]=dict(source=sand["sand.jpg"]["source"],maps=scans,directory="../desert",
        hashes={name:sand[name]["sha256"] for name in scans.values()},tint=[.91,.75,.55])
    manifest["geometry"]["FirstDrift"]=drift(out)
