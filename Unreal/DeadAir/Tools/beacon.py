"""Lighthouse and graves. Preserve the online libraries' texture sets and receipts."""
import json
from pathlib import Path
import sys
import bpy
import bmesh
from mathutils import Vector
from littoral import export,rest_pose

RELICS={"Cairn":"stone-wall","SeaMoss":"hanging-moss-long","Pall":"moss-tufts","IsletBoulder":"mossy-rocks",
        "StoneFall":"jungle-temple-ruin-rubble-pile","DeckGun":"iron-naval-cannon","Bones":"skeleton",
        "Ledger":"weathered-ledger-gravestone","SplitSlab":"leaning-cracked-gravestone",
        "StoneCross":"weathered-stone-cross-gravestone","RoundGrave":"weathered-round-top-gravestone",
        "GableGrave":"weathered-pointed-top-gravestone"}
SOIL={"StingingGrass":"grass","Scree":"shale","Washout":"mud","GraveMoss":"moss",
      "Dike":"fort","Tarnish":"lichen","TombSlate":"slate"}

def refit(objects):
    # The walkable ship needs separately tiled deck and bulwark scans. Leave
    # the distant ship in Level 48, its atlas and the source glTF untouched.
    ob=next(o for o in objects if o.name=="body")
    geo=bmesh.new()
    geo.from_mesh(ob.data)
    geo.transform(ob.matrix_world)
    # Find integral gun parts across split normals and UV seams without
    # welding the rest of the rigging. Retain the ports and their shutters.
    same=bmesh.ops.find_doubles(geo,verts=geo.verts[:],dist=.0004)["targetmap"]
    parts={}
    for v in geo.verts:parts.setdefault(same.get(v,v),[]).append(v)
    dropped=[]
    for v in geo.verts:
        if v.tag:continue
        group=[v]
        v.tag=True
        for member in group:
            for edge in member.link_edges:
                q=edge.other_vert(member)
                for w in parts[same.get(q,q)]:
                    if not w.tag:
                        w.tag=True
                        group.append(w)
        if len({same.get(v,v) for v in group}) not in (16,20,24,56):continue
        lo=[min(v.co[i] for v in group) for i in range(3)]
        hi=[max(v.co[i] for v in group) for i in range(3)]
        if (min(abs(lo[0]),abs(hi[0]))>1.8 and lo[0]*hi[0]>0 and -10.2<lo[1] and hi[1]<7.72
            and 3.15<lo[2] and hi[2]<4.21 and hi[1]-lo[1]<.70 and hi[0]-lo[0]<1.5):
            dropped.append(group)
    # Bed, four wheels, breech, tube, trunnion and muzzle rings per station.
    assert len(dropped)==14*11,len(dropped)
    bmesh.ops.delete(geo,geom=[v for group in dropped for v in group],context="VERTS")
    deck=len(ob.data.materials)
    for label in ("PlankDeck","PlankSides"):
        ob.data.materials.append(bpy.data.materials.new(label))
    uv=geo.loops.layers.uv.active
    geo.normal_update()
    for f in geo.faces:
        center=f.calc_center_median()
        if center.z<2.93 or center.z>7.8 or abs(center.y)>17:continue
        if not ob.data.materials[f.material_index].name.startswith("galleon_body"):continue
        flat=abs(f.normal.z)>.67
        f.material_index=deck if flat else deck+1
        for loop in f.loops:
            x,y,z=loop.vert.co
            if flat:coord=(x,y)
            else:coord=(y if abs(f.normal.x)>.67 else x,z)
            loop[uv].uv=Vector(coord)/(2.09 if flat else 2.32)
    geo.transform(ob.matrix_world.inverted())
    geo.to_mesh(ob.data)
    geo.free()
    ob.data.update()

def transfer(mesh,manifest,public,digest,out):
    mesh("CapeHull","galleon","island","island",clean=refit)
    for k,v in RELICS.items():
        mesh(k,v,"island","island",clean=rest_pose if k=="Bones" else None)
    # Retain individual LOD0 clumps instead of tiling the display arrangement.
    for key,part in (("BentGrass","mid_b"),("SeaOats","tall_c"),("Hairgrass","tall_a"),("MeadowCut","small_b")):
        mesh(key,"grass_medium_01","models","grass",members=("grass_medium_01_"+part+"_LOD0",))
    folder=public/"island"
    records=json.loads((folder/"sources.json").read_text())
    def check(name,license="CC0-1.0"):
        cert=records[name]
        assert cert["license"]==license and cert["sha256"]==digest(folder/name),name
        return cert["sha256"]
    for key,stem in SOIL.items():
        maps=dict(color=stem+".jpg",normalgl=stem+"-n.jpg",arm=stem+"-arm.jpg")
        manifest["surfaces"][key]=dict(source=records[maps["color"]]["source"],directory="../island",
                maps=maps,hashes={n:check(n) for n in maps.values()},tint=[.78,.8,.79])
    manifest["moon"]=dict(file="island/lroc.jpg",source=records["lroc.jpg"]["source"],
                          original=check("lroc.jpg","NASA media guidelines"))
    scene_path=str(Path(__file__).resolve().parents[1]/"Content/Python")
    if scene_path not in sys.path:sys.path.insert(0,scene_path)
    import skerry
    for key in ("BlackIsle","Atlantic"):
        manifest["geometry"][key]=export(out,key,key=="Atlantic",skerry)
