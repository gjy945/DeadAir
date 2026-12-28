"""Split guest doors, lift panels and wings at their fitted pivots in metres."""
from pathlib import Path
import hashlib
import json
import bmesh
from mathutils import Matrix,Vector
from motor import bake

FURNITURE={
    "CornicedBay":"bank-lobby-arched-window-wall","Coffer":"bank-lobby-coffered-ceiling",
    "Inlay":"bank-lobby-floor-tile","Flute":"bank-lobby-fluted-column","Marble":"bank-lobby-marble-wall",
    "Taper":"brass-candelabra","Passkey":"brass-door-key-on-ring","Tulip":"brass-wall-sconce",
    "Crimson":"crimson-runner-rug","NightLamp":"hotel-corridor-wall-lamp","Linen":"laundry-basket",
    "Medallion":"round-brass-mirror","Tiles":"mahjong-tile-set",
}
def crop(ob,reject):
    mesh=bmesh.new()
    mesh.from_mesh(ob.data)
    faces=[f for f in mesh.faces if reject([ob.matrix_world@v.co for v in f.verts])]
    bmesh.ops.delete(mesh,geom=faces,context="FACES")
    mesh.to_mesh(ob.data)
    mesh.free()
    ob.data.update()
    return len(faces)

def open_back(objects):
    # Both modules contain a false back wall just inside the threshold.
    # Remove only this liner, never the sill or reveals.
    for ob in objects:
        if ob.name=="door_wall_mesh":
            assert crop(ob,lambda pts:min(v.y for v in pts)>1.26)==34
        if ob.name=="lift_lobby_mesh":
            assert crop(ob,lambda pts:min(v.y for v in pts)>1.46)==68
    return objects

def porters_desk(objects):
    # The lobby asset includes its own floor, side walls and computer screens.
    # Isolate the walnut counter and drawer for the older interior.
    ob=next(a for a in objects if a.name=="reception-desk_mesh")
    assert crop(ob,lambda pts:any(abs(p.x)>2.1 or p.y<-1.2 or p.y>1.5 or p.z>1.15 for p in pts)
                or min(p.z for p in pts)>.80 and all(abs(p.x)<.9 and p.y>-.5 for p in pts))>10000
    return objects

def flight(objects):
    for ob in objects:
        ob.matrix_world=Matrix.Scale(.084,4) @ ob.matrix_world
        for m in ob.data.materials:
            if m:m.use_backface_culling=False
    return objects

def transfer(project,public,out,mesh,manifest):
    folder=project/"Scans/Hotel"
    cert=json.loads((folder/"sources.json").read_text())
    for key,slug in FURNITURE.items():
        mesh(key,slug,"Hotel","hotel")
    mesh("Pendant","chinese_chandelier","models","optics")
    def export(slug,groups,adjust):
        source=folder/(slug+".glb")
        info=cert[source.name]
        assert info["license"]=="CC0-1.0" and hashlib.sha256(source.read_bytes()).hexdigest()==info["sha256"]
        for key,r in bake(source,out,groups,adjust).items():
            manifest["hotel"][key]=dict(r,originalPath="Hotel/"+source.name,source=info["source"],original=info["sha256"])
    export("hotel-corridor-door-wall",[
        ("GuestFrame",lambda s:s=="door_wall_mesh",(0,0,0)),
        ("GuestLeaf",lambda s:s=="door_wall_leaf_geo",(-.45,.025,0))],open_back)
    export("hotel-corridor-lift-lobby",[
        ("LiftHall",lambda s:s=="lift_lobby_mesh",(0,0,0)),
        ("CarL",lambda s:s=="lift_lobby_door_1L_geo",(-1.2,.02,0)),
        ("CarR",lambda s:s=="lift_lobby_door_1R_geo",(-1.2,.02,0))],open_back)
    export("reception-desk",[("Porter",lambda s:s in ("reception-desk_mesh","drawer_mesh"),(0,0,0))],porters_desk)
    moth=public/"cast/moth.glb"
    right=json.loads((public/"cast/credits.txt").read_text())["moth"]
    assert right["license"]=="CC BY 4.0" and hashlib.sha256(moth.read_bytes()).hexdigest()==right["sha256"]
    pivot=tuple(round(d*.084,6) for d in (1.50,2.57,6.44))
    # Preserve the thorax and all four real wings. The four detached guide
    # solids outside the wing tips are 2 mm across and not part of a wing.
    groups=[("Imago",lambda s:"lowpolyHead:" in s or "lowpolyBody1:" in s,pivot)]
    for side in ("L","R"):
        for part,n in (("Fore","polySurface1_"),("Hind","polySurface3_")):
            groups.append((part+side,lambda s,k=n,left=side=="L":k in s and s.endswith(".001")==left,pivot))
    manifest["moth"]=bake(moth,out,groups,flight)
    for r in manifest["moth"].values():
        r.update(license=right["license"],source=right["page"],original=right["sha256"],author=right["author"])
