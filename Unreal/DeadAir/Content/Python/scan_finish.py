"""Shared UE graph for metered scan coverage and secondary surface relief."""
import unreal as u
import surfaces as s

ST=u.MaterialSamplerType
CODE=u.CustomMaterialOutputType


def build(key,label,load,layer,strength,*,atlas=None,source=None,local=False,
          scale=None,stain_cm=453.,grain_cm=97.,grain="BayFloor/concrete_floor_worn_02",
          specular=.405,metal=None):
    m,n=s.graph(label)
    s.E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    def custom(y,description,body,kind,**pins):
        code=n("Custom",-1360,y,description=description,inputs=s.ports(*pins),output_type=kind,code=body)
        for pin,(node,channel) in pins.items():
            s.wire(node,code,pin,channel)
        return code
    def sample(uv,name,sampler,y):
        tex=load("Imported/Surfaces/"+name)
        return s.wire(uv,n("TextureSample",-2230,y,texture=tex,sampler_type=sampler),"UVs")
    p=n("WorldPosition",-3710,-530)
    # Anchor weathering to the rigid part on folding doors and vehicles.
    if local:
        p=s.wire(p,n("Subtract",-3410,-525),"A")
        s.wire(n("ObjectPositionWS",-3720,-270),p,"B")
    def projected(cm,y):
        return custom(y,"Continuous scan in centimetres",
                      f"return (P.xy+float2(.631,-.927)*P.z)/{cm:.2f};",CODE.CMOT_FLOAT2,P=(p,""))
    if source:
        # UVs on the cart and the bridge move with the source mesh.
        def original(name,kind,y):
            tex=s.E.get_material_instance_texture_parameter_value(source,name)
            if not tex:raise RuntimeError(f"{key} has no {name}")
            return n("TextureSample",-2690,y,texture=tex,sampler_type=kind)
        albedo=original("BaseColorTexture",ST.SAMPLERTYPE_COLOR,-930)
        orm=original("MetallicRoughnessTexture",ST.SAMPLERTYPE_LINEAR_COLOR,-518)
        normal=original("NormalTexture",ST.SAMPLERTYPE_NORMAL,-96)
        patch=n("TextureCoordinate",-2780,321,u_tiling=1.59,v_tiling=1.34)
        grit=n("TextureCoordinate",-2780,839,u_tiling=4.98,v_tiling=4.61)
    else:
        coord=n("TextureCoordinate",-3430,-1146)
        repeat=n("VectorParameter",-3490,-910,parameter_name="RepeatUV",default_value=u.LinearColor(1,1,0,0))
        xy=s.wire(repeat,n("ComponentMask",-3180,-920,r=True,g=True,b=False,a=False))
        uv=s.wire(coord,n("Multiply",-2950,-1189),"A")
        s.wire(xy,uv,"B")
        if scale:uv=projected(scale,-1360)
        albedo=sample(uv,atlas,ST.SAMPLERTYPE_COLOR,-930)
        orm=sample(uv,atlas+"-arm",ST.SAMPLERTYPE_MASKS,-518)
        normal=sample(uv,atlas+"-n",ST.SAMPLERTYPE_NORMAL,-96)
        patch=projected(stain_cm,1320)
        grit=projected(grain_cm,1680)
    damp=sample(patch,"PoolPlaster/damp",ST.SAMPLERTYPE_COLOR,301)
    wear=sample(grit,grain+"-arm",ST.SAMPLERTYPE_MASKS,689)
    bump=sample(grit,grain+"-n",ST.SAMPLERTYPE_NORMAL,1075)
    coating=custom(-655,key+" aged finish","""
float grey=dot(Diffuse,float3(.21,.715,.075));
float Patch=smoothstep(.028,.47,Stain);
"""+layer,CODE.CMOT_FLOAT4,Diffuse=(albedo,"RGB"),ORM=(orm,"RGB"),
                 Stain=(damp,"G"),Wear=(wear,"G"),P=(p,""))
    rgb=s.wire(coating,n("ComponentMask",-665,-703,r=True,g=True,b=True,a=False))
    gloss=s.wire(coating,n("ComponentMask",-665,-452,r=False,g=False,b=False,a=True))
    s.output(rgb,s.P.MP_BASE_COLOR)
    s.output(gloss,s.P.MP_ROUGHNESS)
    if metal is None:s.output(orm,s.P.MP_METALLIC,"B")
    else:s.output(n("Constant",-576,-114,r=metal),s.P.MP_METALLIC)
    s.output(orm,s.P.MP_AMBIENT_OCCLUSION,"R")
    a,b=strength
    micro=custom(315,"Fine scan relief",f"return normalize(float3(Surface.xy*{a}+Relief.xy*{b},max(.42,Surface.z)));",
                 CODE.CMOT_FLOAT3,Surface=(normal,"RGB"),Relief=(bump,"RGB"))
    s.output(micro,s.P.MP_NORMAL)
    s.output(n("Constant",-615,684,r=specular),s.P.MP_SPECULAR)
    return s.save(m)
