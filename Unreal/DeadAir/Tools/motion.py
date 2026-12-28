"""Tevy's original pivots are shared by the gate, shutters and clockwork figures."""
import hashlib
import json
import bpy
import sys
from motor import bake

PARTS={
    "gatehouse":[("Castle",lambda n:not n.startswith("portcullis"),(0,0,0)),
                 ("Grille",lambda n:n.startswith("portcullis"),(0,0,0))],
    "nutcracker-soldier":[("Uniform",lambda n:n=="Jacket",(0,0,0)),
                        ("WoodArmL",lambda n:n=="ArmLeft",(.036,0,.234)),
                        ("WoodArmR",lambda n:n=="ArmRight",(-.036,0,.234)),
                        ("WoodLegL",lambda n:n=="LegLeft",(.0175,0,.146)),
                        ("WoodLegR",lambda n:n=="LegRight",(-.0175,0,.146)),
                        ("Mandible",lambda n:n=="jaw_geo",(0,0,.238))],
    "carousel":[("RideBase",lambda n:n.startswith("body_"),(0,0,0)),
                ("Roundabout",lambda n:not n.startswith("body_"),(0,0,0))],
    "quadruped-robot":[("Patrol",lambda n:n.startswith(("body","hip_","fittings")),(0,0,0)),
                       ("Scanner",lambda n:n.startswith("head"),(0,-.43,.52))],
}
for label in ("FL","FR","RL","RR"):
    dx=.207 if label[1]=="L" else -.207
    dy=-.305 if label[0]=="F" else .315
    PARTS["quadruped-robot"]+=[
        ("Femur"+label,lambda n,s=label:n.startswith("thigh_"+s),(dx,dy,.5)),
        ("Shin"+label,lambda n,s=label:n.startswith("shin_"+s),(dx,dy+.088,.283))]
for key,name in {
    "Piano":"grand-piano","Bandstand":"bakers-awning-stall","PorchShop":"cloth-merchants-stall",
    "Pillar":"dungeon-stone-pillar","Canopy":"great-hall-oak-roof-bay","Dais":"empty-statue-plinth",
    "Statue":"gold-funerary-mask","KingSeat":"oak-throne","ModelTable":"oak-trestle-table",
    "Fountain":"stone-water-basin-bamboo-spout","Tripod":"camera-tripod","Flowers":"wildflower-patch",
    "Prism":"round-brass-mirror","Turret":"round-tower","Clockface":"wall-clock",
    "Curtain":"crimson-hanging-banner","ClockLamp":"brass-wall-sconce","Lantern":"brass-candelabra",
    "Boulevard":"street-lamp","Recess":"park-bench","Rampart":"castle-curtain-wall-straight",
    "Bedstead":"double-bed","GrainTank":"water-tower","Postcard":"framed-mountain-photo",
    "PianoSeat":"armchair","FairWheel":"ferris-wheel",
}.items():
    PARTS[name]=[(key,lambda n:True,(0,0,0))]


def joints(objects):
    # Classify contiguous wooden pieces in a welded *copy*. The source faces,
    # split normals and original UV islands remain untouched for export.
    import bmesh
    import bpy
    shell,=[m for m in objects if m.name!="jaw_geo"]
    work=bmesh.new()
    work.from_mesh(shell.data)
    face_id=work.faces.layers.int.new("source_index")
    for i,f in enumerate(work.faces): f[face_id]=i
    bmesh.ops.remove_doubles(work,verts=list(work.verts),dist=.000005)
    seen=set()
    groups={}
    for v in work.verts:
        if v in seen: continue
        seen.add(v)
        connected=[v]
        for a in connected:
            for edge in a.link_edges:
                neighbor=edge.other_vert(a)
                if neighbor not in seen:
                    connected.append(neighbor)
                    seen.add(neighbor)
        points=[shell.matrix_world @ a.co for a in connected]
        low=min(p.z for p in points)
        top=max(p.z for p in points)
        x=(min(p.x for p in points)+max(p.x for p in points))*.5
        side="Right" if x<0 else "Left"
        if top<.032:part="ToyStand"
        elif abs(x)>.033 and top<.251:part="Arm"+side
        elif low>=.029 and top<.151:part="Leg"+side
        else:part="Jacket"
        groups.setdefault(part,set()).update(f[face_id] for a in connected for f in a.link_faces)
    work.free()
    # Welding ornamental seams may remove a few zero-area triangles.
    groups["Jacket"].update(set(range(len(shell.data.polygons)))-set.union(*groups.values()))
    assert sum(map(len,groups.values()))==len(shell.data.polygons)
    result=[m for m in objects if m!=shell]
    for name,faces in groups.items():
        if name=="ToyStand":continue
        part=shell.data.copy()
        work=bmesh.new()
        work.from_mesh(part)
        bmesh.ops.delete(work,geom=[f for f in work.faces if f.index not in faces],context="FACES")
        work.to_mesh(part)
        work.free()
        part.update()
        ob=bpy.data.objects.new(name,part)
        bpy.context.scene.collection.objects.link(ob)
        ob.matrix_world=shell.matrix_world.copy()
        result.append(ob)
    return result


def enamel_uv(objects):
    # Solid-colour trim in both fairground kits ships with collapsed UVs.
    # Box-project only those faces, never the photographed seats or boards.
    # Use object-space metres before joining so the paint turns with the ride.
    paint={"p_teal","p_cream","p_green","p_pink","p_blue","gold","blue","yellow"}
    for ob in objects:
        mesh=ob.data
        slots={i for i,m in enumerate(mesh.materials) if m and m.name in paint}
        if not slots:continue
        if mesh.users>1:
            mesh=ob.data=mesh.copy()
        uv=mesh.uv_layers.active or mesh.uv_layers.new(name="UVMap")
        normal=ob.matrix_world.to_3x3().inverted_safe().transposed()
        for f in mesh.polygons:
            if f.material_index not in slots:continue
            n=normal @ f.normal
            side=max(range(3),key=lambda i:abs(n[i]))
            a,b=(side+1)%3,(side+2)%3
            for li in f.loop_indices:
                v=ob.matrix_world @ mesh.vertices[mesh.loops[li].vertex_index].co
                uv.data[li].uv=(v[a]/1.14,v[b]/1.14)
    return objects


def transfer(project,public,out,manifest):
    sys.path.insert(0,str(project/"Content/Python"))
    import hills
    base=public/"town"
    data=json.loads((base/"sources.json").read_text(encoding="utf8"))
    for name,r in data.items():
        assert r["license"]=="CC0-1.0" and r["sha256"]==hashlib.sha256((base/name).read_bytes()).hexdigest(),name
    items=manifest["town"]={}
    preprocess={"nutcracker-soldier":joints,"ferris-wheel":enamel_uv,"carousel":enamel_uv}
    for name,parts in PARTS.items():
        path=base/(name+".glb")
        rec=data[path.name]
        for key,record in bake(path,out,parts,preprocess.get(name)).items():
            items[key]=dict(record,source=rec["source"],original=rec["sha256"],originalPath="town/"+path.name)
    for folder,name,key in (("garden","hanging-moss-drape","MossDrape"),("island","mossy-rocks","Rubble")):
        path=public/folder/(name+".glb")
        cert=json.loads((path.parent/"sources.json").read_text())[path.name]
        assert cert["license"]=="CC0-1.0" and cert["sha256"]==hashlib.sha256(path.read_bytes()).hexdigest()
        obj=bake(path,out,[(key,lambda n:True,(0,0,0))])[key]
        items[key]=dict(obj,source=cert["source"],original=cert["sha256"],originalPath=folder+"/"+path.name)
    manifest["skies"]["Day"]=dict(file="town/day.hdr",source=data["day.hdr"]["source"],original=data["day.hdr"]["sha256"])
    for key,name in (("Meadow","grass"),("Cobble","paving"),("Bank","rock")):
        maps={"color":name+".jpg","normalgl":name+"-n.jpg","arm":name+"-arm.jpg"}
        manifest["surfaces"][key]=dict(source=data[maps["color"]]["source"],maps=maps,directory="../town",
            hashes={n:data[n]["sha256"] for n in maps.values()},tint=[.76,.73,.67])
    scans=json.loads((public/"court/sources.json").read_text())
    moss={"color":"moss.jpg","normalgl":"moss-n.jpg","arm":"moss-arm.jpg"}
    for file in moss.values():
        assert scans[file]["license"]=="CC0-1.0" and scans[file]["sha256"]==hashlib.sha256((public/"court"/file).read_bytes()).hexdigest()
    manifest["surfaces"]["Thatch"]=dict(source=scans["moss.jpg"]["source"],maps=moss,directory="../court",
        hashes={n:scans[n]["sha256"] for n in moss.values()},tint=[.75,.8,.59])
    manifest["geometry"]["Hills"]=terrain(hills,out)


def terrain(hills,out):
    # 40 cm sampling at the paths, falling back to a 3 m grid beyond the hedges.
    # The surface itself supplies the walkable triangles and vertex path weight.
    def axis(lo,hi):
        return [lo-3*i for i in range(86,0,-1)]+[i*.4 for i in range(int(lo*2.5),int(hi*2.5)+1)]+[hi+3*i for i in range(1,87)]
    xs=axis(-10,56)
    ys=axis(-34,34)
    width=len(xs)
    vertices=[(x,-y,hills.height(x,y)) for y in ys for x in xs]
    faces=[]
    for i in range(len(ys)-1):
        for j in range(width-1):
            p=i*width+j
            faces.extend([(p,p+width,p+width+1),(p,p+width+1,p+1)])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    data=bpy.data.meshes.new("Hills")
    data.from_pydata(vertices,[],faces)
    data.update()
    for f in data.polygons:f.use_smooth=True
    uv=data.uv_layers.new(name="Ground")
    for v in data.loops:
        x,y,_=vertices[v.vertex_index]
        uv.data[v.index].uv=(x*.25,y*.25)
    colors=data.color_attributes.new(name="COLOR_0",type="FLOAT_COLOR",domain="POINT")
    for i,(x,y,z) in enumerate(vertices):
        colors.data[i].color=(hills.path(x,-y),hills.ease(abs(y),12,30),0.,1.)
    obj=bpy.data.objects.new("Hills",data)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    target=out/"Hills.glb"
    bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",use_selection=True,
                            export_vertex_color="ACTIVE",export_animations=False)
    return dict(file=target.name,vertices=len(vertices),triangles=len(faces))
