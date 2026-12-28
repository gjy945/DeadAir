"""Fit the public-domain masonry to the drains and animate the licensed rat skin."""
import json
from math import cos, sin, pi, sqrt, atan2
import bpy
import bmesh
from mathutils import Quaternion, Vector


def brickwork(objects, narrow):
    # Only the arch changes height. Keep the stone ledges, submerged invert
    # and the 4 m end rings coincident with the full-size inspection chambers.
    ob, = objects
    m=bmesh.new()
    m.from_mesh(ob.data)
    m.transform(ob.matrix_world)
    # glTF splits the shell at UV boundaries. Stitch those splits *before*
    # measuring connectivity, otherwise random pieces retain the atlas.
    bmesh.ops.remove_doubles(m,verts=m.verts[:],dist=.00004)
    if narrow:
        for y in (-1.38,-.96,-.62,0.,.62,.96,1.38):
            bmesh.ops.bisect_plane(m,geom=m.verts[:]+m.edges[:]+m.faces[:],plane_co=(0,y,0),plane_no=(0,1,0))
    m.normal_update()
    uv=m.loops.layers.uv.active
    for label in ("WetArc","DrainStone","BlackSilt"):
        ob.data.materials.append(bpy.data.materials.new(label))
    start=len(ob.data.materials)-3
    # Classify each connected solid as a whole. Smaller traces, cables,
    # brackets, lamp housings, grating and conduits retain their original UV.
    seen=set()
    for root in m.verts:
        if root in seen:continue
        component=[root]
        seen.add(root)
        for v in component:
            for edge in v.link_edges:
                w=edge.other_vert(v)
                if w not in seen:
                    component.append(w)
                    seen.add(w)
        sx,sy,sz=[max(t)-min(t) for t in zip(*(v.co for v in component))]
        shell=sx>3.9 and sy>3.9 and sz>4.
        # Original cross ribs are red brick. Replace them with wet stone
        # voussoirs, with the texture wrapped around their curved underside.
        rib=max(sx,sy)>3.12 and sz>1.45
        if not (shell or rib):continue
        for f in {f for v in component for f in v.link_faces}:
            p=f.calc_center_median()
            normal=f.normal
            floor=abs(normal.z)>.92 and p.z<.05
            silt=floor and p.z<-.35
            f.material_index=start+(2 if silt else 1 if floor or not shell else 0)
            # Follow the entire intrados from one sill to the other. Use
            # one orientation per face, including its vertices at the seam.
            across=abs(normal.x)>=abs(normal.y)
            if abs(normal.z)>.96:across=abs(p.x)<=abs(p.y)
            side=p.x if across else p.y
            for loop in f.loops:
                x,y,z=loop.vert.co
                v,u=(x,y) if across else (y,x)
                if floor:st=(x*.5,y*.5)
                elif not shell and abs(normal.y)>.95:st=(x*.5,z*.5)
                else:
                    arc=min(z,1.2)+1.75*atan2(max(0.,z-1.2),abs(v))
                    if side<0:arc=2.4+pi*1.75-arc
                    st=(u/2.,arc/2.)
                loop[uv].uv=st
    if narrow:
        for v in m.verts:
            t=max(0.,min(1.,(2.-abs(v.co.y))/1.38))
            if v.co.z>0:v.co.z*=1.-.55*t*t*(3.-2.*t)
    m.transform(ob.matrix_world.inverted())
    m.to_mesh(ob.data)
    m.free()
    ob.data.update()
    for mat in ob.data.materials:
        for node in mat.node_tree.nodes if mat.node_tree else ():
            if node.type=="BSDF_PRINCIPLED":node.inputs["Emission Strength"].default_value=0.


def transfer(mesh,manifest,public,digest):
    src=json.loads((public/"sewer/sources.json").read_text(encoding="utf8"))
    for key,name,tint in (("WetArc","soot",[.54,.54,.52]),("DrainStone","drain",[.59,.45,.44]),("BlackSilt","silt",[.41,.42,.37])):
        maps={"color":name+".jpg","normalgl":name+"-n.jpg","arm":name+"-arm.jpg"}
        for f in maps.values():
            assert src[f]["license"]=="CC0-1.0" and digest(public/"sewer"/f)==src[f]["sha256"]
        manifest["surfaces"][key]=dict(source=src[maps["color"]]["source"],maps=maps,tint=tint,
            directory="../sewer",hashes={f:src[f]["sha256"] for f in maps.values()})
    for key,part in (("BarrelVault","straight"),("SquatVault","straight"),("BranchVault","t-junction"),
                     ("TurnVault","corner"),("EndVault","dead-end"),("SpoutVault","pipe-outlet"),("OpenVault","ladder-shaft")):
        mesh(key,"brick-sewer-tunnel-"+part,"sewer","culvert",("Mesh_2" if part=="ladder-shaft" else "Mesh_1",),
             clean=lambda items:brickwork(items,key=="SquatVault"))
    for key,name in (("Spanner","combination-wrench"),("Bags","sandbag-wall-straight"),
                     ("Shale","rubble-heap-small"),("Collapse","rubble-heap-medium"),("ReachLadder","extension-ladder")):
        mesh(key,name,"sewer","culvert")
    mesh("Firebox","boiler-room","sewer","culvert",("Mesh_1","firebox_door_mesh"))
    mesh("ValveDrum","boiler-room","sewer","culvert",("valve_wheel_1_mesh",),pivot="centre")


def scurry(rest,t,take,sample):
    if not take:
        # Native sniffing and breathing. Ease the last few frames into frame 0.
        pose=sample(t*57.)
        if t>.93:
            u=(t-.93)/.07
            pose=[(p.lerp(a,u),q.slerp(b,u)) for (p,q),(a,b) in zip(pose,rest)]
        return pose
    fast=take==2
    a=t*2*pi
    step=.29 if fast else .185
    pose=list(rest)
    origin=rest[5][0]
    lift=Vector((.009*cos(a),0.,.011*sin(2*a)-.012))
    flex=Quaternion((1,0,0),(.083 if fast else .036)*cos(a))
    for i,(base,q) in enumerate(rest):
        if i<5:continue
        rot=flex
        if 27<=i<=35:
            # Integrate the bend from the preceding tail segment.
            rot=Quaternion((0,0,1),.29*sin(a-.46*(i-27)))
            parent=26 if i==27 else i-1
            pt=pose[parent][0]+rot @ (base-rest[parent][0])
            pt.z=max(.016,pt.z)
            pose[i]=pt,rot
        else:
            if 37<=i<=40:rot=rot @ Quaternion((0,0,1),.09*sin(a-.38))
            pose[i]=origin+lift+rot @ (base-origin),rot
    for hip,foot,phase in ((7,2,0.),(17,48,.50),(12,45,.63),(22,51,.13)):
        h,k,f=(rest[j][0] for j in (hip,hip+1,foot))
        upper,lower=(k-h).length,(f-k).length
        u=(t+phase)%1.
        duty=.36 if fast else .52
        if u<duty:travel,rise=(u-duty*.5)*step,0.
        else:
            w=(u-duty)/(1.-duty)
            travel=duty*step*(.5-w*w*(3.-2.*w))
            rise=(.042 if fast else .027)*sin(pi*w)**2
        start=pose[hip][0]
        tip=f+Vector((0,travel,rise))
        axis=(tip-start).normalized()
        bend=Vector((.12 if hip>15 else -.12,1. if hip in (7,17) else -1.,0.))
        bend=(bend-axis*bend.dot(axis)).normalized()
        length=min((tip-start).length,upper+lower-.00001)
        along=(upper*upper-lower*lower+length*length)/(2*length)
        knee=start+axis*along+bend*sqrt(max(0.,upper*upper-along*along))
        pose[hip]=start,(k-h).rotation_difference(knee-start)
        pose[hip+1]=knee,(f-k).rotation_difference(tip-knee)
        for j in (hip+2,hip+3,foot,foot+1,foot+2):
            pose[j]=rest[j][0]+tip-f,Quaternion()
    return pose
