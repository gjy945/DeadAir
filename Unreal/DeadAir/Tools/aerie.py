"""Level 63. Condition the licensed boardwalk rather than tiling a flat floor."""
import json
import os
from pathlib import Path
import subprocess
import bpy
import bmesh
from math import sqrt, sin

GROVE={"Ivy":"creeping-ivy","DrapeVine":"hanging-vine-curtain","RunnerVine":"long-hanging-vine",
       "Tassel":"short-hanging-vine","Garland":"vine-swag","Beacon":"large-red-paper-lantern",
       "RoughFence":"roundpole-fence","MoonBridge":"vermilion-arched-garden-bridge",
       "SkyLadder":"wooden-ladder","QuietBench":"oak-plank-bench"}
OAK={"QuayOak":("deck",[.74,.61,.52]),"HoneyOak":("beam",[.69,.55,.45]),
     "SilverRail":("rail",[.44,.39,.36]),"SeatOak":("seat",[.71,.63,.52]),
     "WakeOak":("weathered",[.79,.71,.68]),"MossBeam":("lichen",[.73,.73,.62])}


def floorboards(objects, circle=False):
    # The 4 m source is an atlas on a single plane. Keep its substructure,
    # but split the walking surface into individual edged, weathered boards.
    face=next(o for o in objects if o.data.materials[0].name.startswith("deck2"))
    frame=next(o for o in objects if o!=face)
    if circle:
        # Trim both stringers to the chord of the listening platform.
        for v in frame.data.vertices:
            v.co.y*=.84
            v.co.x*=.79*sqrt(max(.15,1.-(v.co.y*frame.matrix_world.to_scale().y/1.72)**2))
    bm=bmesh.new()
    layer=bm.loops.layers.uv.new("OakGrain")
    for i in range(21):
        x=(i-10)*4./21
        r=sqrt(4.-x*x) if circle else 1.357+.009*sin(i*24.55)
        for v in bmesh.ops.create_cube(bm,size=1.)["verts"]:
            v.co.x=x+v.co.x*(4./21-.0055)
            v.co.y=v.co.y*2*r-.16
            v.co.z=.368+v.co.z*.064+.0024*sin(i*4.43)+.00088*v.co.y*sin(i)
    bmesh.ops.bevel(bm,geom=list(bm.edges),offset=.0046,segments=3,affect="EDGES")
    bm.normal_update()
    for poly in bm.faces:
        for loop in poly.loops:
            x,y,z=loop.vert.co
            loop[layer].uv=((y+.16+.61*(z-.4))/2.72,(x+.36*(z-.4))/2.72)
    # Mesh parts have separate pivots and scales in the source atlas.
    bm.transform(face.matrix_world.inverted())
    bm.to_mesh(face.data)
    bm.free()
    face.data.update()


def transfer(mesh,manifest,public,digest,out):
    for k,v in GROVE.items():mesh(k,v,"aerie","aerie")
    for k in ("OakSpan","ListeningDisc"):
        mesh(k,"frontier-boardwalk-section","aerie","aerie",clean=lambda obs:floorboards(obs,k=="ListeningDisc"))
    mesh("Shade","white-roller-blind","court","aerie")
    folder=public/"aerie"
    records=json.loads((folder/"sources.json").read_text())
    def check(name):
        record=records[name]
        assert record["license"]=="CC0-1.0" and record["sha256"]==digest(folder/name)
        return record["sha256"]
    for key,name in (("HighAir","high.hdr"),("LongDay","low.hdr")):
        manifest["skies"][key]=dict(source=records[name]["source"],file="aerie/"+name,original=check(name))
    for key,(name,tint) in OAK.items():
        maps=dict(color=name+".jpg",normalgl=name+"-n.jpg",arm=name+"-arm.jpg")
        manifest["surfaces"][key]=dict(source=records[maps["color"]]["source"],directory="../aerie",
                     maps=maps,hashes={n:check(n) for n in maps.values()},tint=tint)
    audio=Path(__file__).resolve().parents[1]/"Scans/Boardwalk"
    for name,entry in json.loads((audio/"sources.json").read_text()).items():
        original=audio/name
        board=name.startswith("default_wood")
        assert entry["license"]=="CC-BY-SA-3.0" and entry["sha256"]==digest(original)
        key=("OakStep" if board else "Frond")+original.stem.split(".")[-1]
        target=out/(key+".wav")
        trim=["-af","atrim=end=0.23,afade=t=out:st=0.185:d=0.04"] if board else []
        subprocess.run([os.getenv("FFMPEG","ffmpeg"),"-loglevel","error","-y","-i",str(original),
                        "-ac","1",*trim,"-c:a","pcm_s16le",str(target)],check=True)
        manifest["sounds"][key]=dict(file=target.name,original=entry["sha256"],source=name,library="Boardwalk")
