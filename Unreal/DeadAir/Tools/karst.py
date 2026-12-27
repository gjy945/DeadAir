"""Build the inside of a karst passage from the measured Poly Haven height scan."""
from array import array
from math import sin, cos, pi
import bpy


def passage(height_file,out,span):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    height=bpy.data.images.load(str(height_file))
    height.colorspace_settings.name="Non-Color"
    w,h=height.size
    pixels=array("f",[0.])*(w*h*4)
    height.pixels.foreach_get(pixels)
    def stone(u,v):
        return pixels[4*((int(v*h)%h)*w+int(u*w)%w)]-.5

    # The floor hides the two open edges. X follows the bed. Its direction
    # changes at the cold bend. UVs follow the rock even through the overhang.
    rings,segments=578,184
    verts=[]
    coords=[]
    for i in range(rings+1):
        x=-4+36*i/rings
        axis=.74*sin(.43*x-.48)+.24*cos(.79*x)+1.12*sin(.19*x)
        for j in range(segments+1):
            a=-.91+(pi+1.82)*j/segments
            side=cos(a)
            up=sin(a)
            u=x/span+.13*sin(2*a+.43*x)
            v=4.32*j/segments+.16*cos(x*.62)+.08*sin(a*4)
            offset=stone(u,v)*.48+.15*sin(a*8+x*1.65)+.19*cos(a*4.15-x*1.4)
            # Each shoulder recedes independently. No cylindrical wall or flat ceiling.
            radius=2.78+.28*sin(.97*x)+.49*cos(.59*x+side*1.84)+.23*sin(4.65*a+x*.38)
            y=axis+side*(radius+offset)+.28*sin(3*a+x*1.17)
            z=1.12+up*(2.43+offset+.42*sin(x*.74-1+.52*side)+.27*cos(4.1*a+x*.7))
            verts.append((x,y,z))
            coords.append((u,v))
    k=segments+1
    faces=[(p,p+k,p+k+1,p+1) for i in range(rings) for p in range(i*k,i*k+segments)]
    mesh=bpy.data.meshes.new("RockCut")
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    uv=mesh.uv_layers.new(name="Survey")
    uv.data.foreach_set("uv",array('f',(f for loop in mesh.loops for f in coords[loop.vertex_index])))
    mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
    obj=bpy.data.objects.new(mesh.name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    bpy.ops.export_scene.gltf(filepath=str(out/"RockCut.glb"),export_format="GLB",
                              use_selection=True,export_animations=False)
    return dict(file="RockCut.glb",triangles=2*len(faces),span=span)
