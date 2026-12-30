"""One continuous, inward-facing limestone survey including the free hanging pitch."""
import json
import bpy
import bmesh
import numpy as np
from PIL import Image
from mathutils import Matrix,Vector,Quaternion

PLANTS = {"Buttress":"swamp-root-tangle", "ShelfFern":"lady-fern", "Gills":"porcini-mushroom",
          "NurseLog":"rotting-swamp-log"}
ORIGIN = (-11.,-18.,-71.)
STEP = .20


def field(scan):
    # Metres in UE coordinates. Evaluate the thin upper and lower galleries
    # separately. Their union with the shaft has no seam at either landing.
    with Image.open(scan) as image:
        tile = np.asarray(image.convert("L"),np.float32)/255
    tile -= tile.mean()
    limits = np.array([177,18,21])
    data = np.full(np.ceil((limits-ORIGIN)/STEP).astype(int)+1,-8,np.float32)

    def relief(a,b):
        return tile[(a*tile.shape[0]).astype(np.int32)%tile.shape[0],
                    (b*tile.shape[1]).astype(np.int32)%tile.shape[1]]

    def layer(kind,left,right,bottom,top):
        for lo in range(left,right,5):
            sl = (slice(round((lo-ORIGIN[0])/STEP),round((min(lo+5,right)-ORIGIN[0])/STEP)),
                  slice(0,data.shape[1]),slice(round((bottom-ORIGIN[2])/STEP),round((top-ORIGIN[2])/STEP)))
            x,y,z = [ORIGIN[i]+STEP*np.arange(t.start,t.stop,dtype=np.float32).reshape(
                       tuple(-1 if i==j else 1 for j in range(3))) for i,t in enumerate(sl)]
            def hill(at,size):
                return np.exp(-((x-at)/size)**2)
            def ellipse(cx,cy,sx,sy):
                return np.hypot((x-cx)/sx,(y-cy)/sy)
            floor_noise = .075*relief(x/5,y/5)+.033*np.sin(x*1.24+y*.68)
            if kind=="well":
                base=-64+floor_noise
                r = 1+.047*np.cos(z*.41)+.032*np.sin(z*1.13)
                wall=(r-ellipse(50.8+.48*np.sin(z*.13),0,5.85,6.85))*5.85
                cap = 7-z
                column=99
            elif kind=="beach":
                base=floor_noise-1.28*np.clip((3.8-x)/6,0,1)
                h = 5+6.3*hill(4,7)+4*hill(39,8)+1.21*np.cos(x*.46)
                w = 5.0+4.6*hill(4,6)+5.1*hill(24,9)+3.5*hill(45,10)
                axis=.64*np.sin(x*.27)
                wall=np.minimum(np.minimum(x+7.8,56.4-x), w-np.abs(y-axis)-.047*(z-h*.39)**2)
                cap = h-.023*y*y-z
                column = (ellipse(23.3,.05,7.6,3.9)-1)*4
            else:
                # The pale spine is a continuous ridge, flanked by actual
                # shallow basins. Its centreline is shared with KarstRoute.h.
                spine=-5.7+1.39*np.sin((x-72)*.285)
                bend=np.clip((np.minimum(x-72,104-x))/3,0,1)
                depression=np.where(y<0,.67*np.clip((np.abs(y-spine)-1.18)/1.55,0,1),2.65)
                base=-64+floor_noise-depression*bend
                # Inset flood caisson, with an eight metre sill at the far lip.
                base=base+np.where((x>122)&(x<130),-4,np.where(x>=130,7.6,0))
                h=7.4+12*hill(88,17)+3.8*hill(108,9)+13*hill(130,12)+9*hill(157,18)+1.43*np.sin(.41*x)
                # The river has undercut the sill on both sides of the lift.
                # Keep the overhang clear of the entire moving footprint.
                bay=np.clip(np.minimum((x-114.)/7.,(138.-x)/7.),0.,1.)
                bay=bay*bay*(3.-2.*bay)
                w=6.25+6.9*hill(87,22)+2.5*hill(111,9)+4.15*hill(152,10)-2.1*hill(124,7)+3.7*bay
                axis=(.79*np.sin(x*.23)+1.08*np.cos(x*.12))*(1.-bay)
                wall=np.minimum(np.minimum(x-43.3,172-x),w-np.abs(y-axis)-(.037-.022*bay)*(z+64-h*.45)**2)
                cap=h-.026*y*y-(z+64)
                column = np.minimum((ellipse(86,0,9.15,2.42)-1)*2.42,(ellipse(148,4,3.2,2.85)-1)*2.85)
            # Displace the ceiling and the flowstone with three scales of
            # measured relief. Keep the topography underfoot predictable.
            a = x*.88+y*.49
            cliff = 1.67*relief(a/8.3,z/6.2)+.51*relief((y-.5*x)/2.1,z/2.25)
            beds = .26*np.sin(z*2.1-.41*x+.48*y)+.42*np.cos(.88*a-.35*z)
            ceiling = 2.7*relief(x/10,y/9)+.72*relief(x/2.7,y/3.1)+.39*np.cos(y*1.4+x*.41)
            solid = np.minimum(np.minimum(wall+cliff+beds,column+.56*cliff+.39*beds),
                               np.minimum(cap+ceiling,z-base))
            np.maximum(data[sl],solid,out=data[sl])
    layer("beach",-10,59,-4,19)
    layer("well",41,61,-67,12)
    layer("deep",40,176,-70,-36)
    # A narrow lower overhang can trap the operator against the lift handle
    # even though the upper landing looks completely open.
    def span(i,a,b):
        return slice(round((a-ORIGIN[i])/STEP),round((b-ORIGIN[i])/STEP)+1)
    clearance=data[span(0,122.2,129.8),span(1,-3.3,3.3),span(2,-64.,-54.)]
    if clearance.min()<.35:
        raise ValueError("rock crosses the caisson or the operator's line of sight")
    return data


def net(data,origin=ORIGIN,spacing=STEP):
    positive = data>=0
    def corner(d):
        return tuple(slice(i,i-1 or None) for i in d)
    first=positive[:-1,:-1,:-1]
    crosses=np.zeros_like(first)
    for offset in np.ndindex(2,2,2):
        crosses |= positive[corner(offset)]!=first
    cells=np.argwhere(crosses).astype(np.int32)
    index=np.full(crosses.shape,-1,np.int32)
    index[tuple(cells.T)]=np.arange(len(cells),dtype=np.int32)
    count=np.zeros((len(cells),1),np.int32)
    total=np.zeros(cells.shape,np.float32)
    faces=[]
    for axis in range(3):
        d,b,c = np.roll(np.eye(3,dtype=np.int32),-axis,axis=0)
        for offset in (0*d,b,c,b+c):
            a0=data[tuple((cells+offset).T)]
            a1=data[tuple((cells+offset+d).T)]
            changed=(a0>=0)!=(a1>=0)
            count[changed]+=1
            total[changed]+=offset+d*(a0[changed]/(a0[changed]-a1[changed]))[:,None]
            if not np.any(offset):
                p=cells[changed]
                quads=np.stack([index[tuple((p-s).T)] for s in (0*d,b,b+c,c)],axis=1)
                assert quads.min()>=0
                # Negating Y on export reverses the Blender winding.
                reverse=a1[changed]>=0
                quads[reverse]=quads[reverse,::-1]
                faces.append(quads)
    assert np.all(count)
    return (cells+total/count)*spacing+origin,np.concatenate(faces)


def write_mesh(out,name,points,faces):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    geo=bpy.data.meshes.new(name)
    points=points*np.array([1.,-1.,1.])
    geo.from_pydata(points.tolist(),[],faces.tolist())
    geo.update()
    geo.polygons.foreach_set("use_smooth",np.ones(len(faces),dtype=bool))
    layer=geo.uv_layers.new(name="Rock")
    uv=points@np.array([[.31,.073],[.091,.36],[.26,-.13]])
    layer.data.foreach_set("uv",uv[faces.ravel()].astype(np.float32).ravel())
    obj=bpy.data.objects.new(name,geo)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/(name+".glb")),export_format="GLB",use_selection=True,export_animations=False)
    return dict(file=name+".glb",vertices=len(points),triangles=2*len(faces))


def galleries(out,scan):
    points,quads=net(field(scan))
    mid=points[quads].mean(axis=1)
    # Share exact vertex positions at section boundaries. The material uses
    # absolute position so the scans also stay registered across imports.
    part=np.where(mid[:,2]>-4,0,np.where(mid[:,2]>-51,
                  np.where(mid[:,0]<62,1,3),np.where(mid[:,0]<70,2,np.where(mid[:,0]<112,3,4))))
    part=np.where((mid[:,0]>112)&(mid[:,2]<-4),4,part)
    sections={}
    for i,key in enumerate(("EchoVault","FreePitch","GravelBank","NinthWay","CalcareousGate")):
        unique,local=np.unique(quads[part==i],return_inverse=True)
        sections[key]=write_mesh(out,key,points[unique],local.reshape(-1,4))
    return sections


def reach(public,out):
    # DJMaesen's rig, previously used for the operator. Open the thumb and
    # splay the proximal joints before baking a one metre long stone cast.
    import hashlib
    src=public/"cast/arms.glb"
    rec=json.loads((public/"cast/credits.txt").read_text())["arms"]
    assert rec["license"]=="CC BY 4.0" and hashlib.sha256(src.read_bytes()).hexdigest()==rec["sha256"]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(src))
    rig=next(o for o in bpy.context.scene.objects if o.type=="ARMATURE")
    skin=next(o for o in bpy.context.scene.objects if o.type=="MESH" and o.vertex_groups)
    for finger,angle in zip(("thumb","point","middle","ring","pink"),(.26,.21,.04,-.13,-.33)):
        b=next(b for b in rig.pose.bones if b.name.startswith("R_"+finger+"1_"))
        axis=(rig.matrix_world @ b.matrix).to_quaternion().inverted() @ Vector((0,0,1))
        b.rotation_quaternion=b.rotation_quaternion @ Quaternion(axis,angle)
    graph=bpy.context.evaluated_depsgraph_get()
    geo=bpy.data.meshes.new_from_object(skin.evaluated_get(graph),depsgraph=graph)
    geo.transform(skin.matrix_world)
    bm=bmesh.new()
    bm.from_mesh(geo)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x>=0 or v.co.y>5.0],context="VERTS")
    bm.to_mesh(geo)
    bm.free()
    geo.transform(Matrix.Scale(1/39.,4) @ Matrix.Rotation(-1.57079633,4,"X") @ Matrix.Translation((19,-5,5)))
    geo.materials.clear()
    ob=bpy.data.objects.new("GripCast",geo)
    bpy.context.scene.collection.objects.link(ob)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/"GripCast.glb"),export_format="GLB",use_selection=True,export_animations=False)
    return dict(file="GripCast.glb",vertices=len(geo.vertices),triangles=len(geo.loop_triangles),source=rec["page"],original=rec["sha256"])


def transfer(mesh,manifest,public,out,scan):
    for key,name in PLANTS.items():
        mesh(key,name,"garden","sink")
    for key,name in (("Nodule","limestone-boulder-medium"),("Chipstone","limestone-boulder-small")):
        mesh(key,name,"karst","sink")
    manifest["geometry"].update(galleries(out,scan))
    manifest["geometry"]["GripCast"]=reach(public,out)
