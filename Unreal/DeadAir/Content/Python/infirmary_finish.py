"""Wear on the salt shaft and triage wing, using the imported CC0 scans."""
import unreal as u
import surfaces as s

ST=u.MaterialSamplerType
CODE=u.CustomMaterialOutputType
# The large mask crosses wall joins. Small scratches stay in tangent space.
# The ceramic grout and linoleum print keep the original physical repeat.
LAYERS={
"Linoleum":"""
float damp=smoothstep(.18,.73,Patch*.71+.29*(1.-Wear));
float wax=saturate(.42*ORM.g+.58*Wear);
float3 old=lerp(Diffuse,grey.xxx,.47)*float3(.43,.61,.65);
float3 rgb=old*lerp(.56,1.13,Patch)*lerp(1.,.77,damp);
return float4(rgb,lerp(.29+.31*wax,.135+.16*wax,damp));""",
"WainscotTile":"""
float wick=1.-smoothstep(.0,33.,abs(P.z)+17.*Patch);
float stain=saturate(.22+wick*.49+.47*(1.-Patch));
float3 glaze=lerp(Diffuse,grey.xxx,.29)*float3(.28,.49,.46);
return float4(glaze*lerp(float3(.99,1.07,1.05),float3(.57,.53,.46),stain),
              .146+.29*ORM.g+.11*Wear+.075*stain);""",
"Chalk":"""
float edge=1.-smoothstep(0.,43.,abs(P.z-115.)+24.*Patch);
float mark=saturate(.62*(1.-Patch)+.38*(1.-Wear)+edge*.41);
float3 paint=lerp(Diffuse,grey.xxx,.30)*float3(.72,.79,.76);
return float4(paint*lerp(float3(1.08,1.07,1.05),float3(.59,.56,.48),mark),
              .56+.24*ORM.g+.12*Wear);""",
"Acoustic":"""
float sepia=smoothstep(.20,.81,(1.-Patch)*.77+.23*Wear);
return float4(Diffuse*lerp(float3(.60,.66,.68),float3(.42,.39,.33),sepia),
              .67+.16*ORM.g+.085*Wear);""",
"Flake":"""
float rubbed=saturate(.55*Patch+.45*Wear);
float3 wood=lerp(Diffuse,grey.xxx,.53)*float3(.29,.32,.315);
return float4(wood*lerp(.68,1.32,rubbed),.26+.26*ORM.g+.19*(1.-rubbed));""",
"Brine":"""
float damp=saturate(.68*(1.-Patch)+.32*(1.-Wear)+saturate(-P.z/1900.)*.19);
float3 lime=lerp(Diffuse,grey.xxx,.34)*float3(.43,.54,.57);
return float4(lime*lerp(float3(1.07,1.04,1.03),float3(.39,.44,.41),damp),
              lerp(.56+.29*ORM.g,.33+.21*Wear,damp));""",
"Gurney":"""
float enamel=(1.-ORM.b)*smoothstep(.018,.57,grey);
float3 pigment=lerp(Diffuse,grey.xxx,.18)*lerp(.49,1.035,Patch);
return float4(pigment*lerp(float3(.91,.94,.99),float3(.83,.94,.89),enamel),
              .126+.37*ORM.g+.15*Wear+.09*enamel);""",
"OakFlight":"""
float salt=saturate(.48*Patch+.52*Wear);
// The original domestic staircase has freshly painted white risers.
// Preserve the plank grain. Only the enamel gets a dark salt-stained coat.
float painted=smoothstep(.23,.62,grey)*(1.-smoothstep(.05,.21,abs(Diffuse.r-Diffuse.b)));
float3 oak=lerp(Diffuse,grey.xxx,.23)*float3(.51,.48,.415);
float3 rail=Diffuse*lerp(float3(.047,.052,.051),float3(.13,.138,.119),salt);
return float4(lerp(oak*lerp(.50,1.05,salt),rail,painted),.25+.26*ORM.g+.20*salt);""",
"Pier":"""
float wet=saturate(.8*Patch+.2*(1.-Wear));
float3 oak=lerp(Diffuse,grey.xxx,.35)*float3(.51,.48,.44);
return float4(oak*lerp(1.04,.48,wet),.18+.18*ORM.g+.26*(1.-wet));"""
}
# Keep ceiling stipple shallow. Painted reveals need less relief than oak.
STRENGTH={"Linoleum":(.33,.078),"WainscotTile":(.56,.039),"Chalk":(.41,.097),
          "Acoustic":(.18,.046),"Brine":(.66,.16),"Flake":(.52,.15),
          "Gurney":(.91,.047),"Pier":(.82,.16),"OakFlight":(.77,.128)}


def make(key,label,load,atlas=None,source=None):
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
    # Rail sections are narrow box meshes. One UV aspect ratio cannot
    # cover all six faces. Keep damp grain attached to the dropping bridge.
    if key=="Flake":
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
        if key=="Flake":uv=projected(168.,-1360)
        albedo=sample(uv,atlas,ST.SAMPLERTYPE_COLOR,-930)
        orm=sample(uv,atlas+"-arm",ST.SAMPLERTYPE_MASKS,-518)
        normal=sample(uv,atlas+"-n",ST.SAMPLERTYPE_NORMAL,-96)
        patch=projected(453.,1320)
        grit=projected(118. if key in ("Flake","Brine") else 97.,1680)
    damp=sample(patch,"PoolPlaster/damp",ST.SAMPLERTYPE_COLOR,301)
    detail="Tread/stair_planks" if key in ("Flake","OakFlight","Pier") else "BayFloor/concrete_floor_worn_02"
    wear=sample(grit,detail+"-arm",ST.SAMPLERTYPE_MASKS,689)
    bump=sample(grit,detail+"-n",ST.SAMPLERTYPE_NORMAL,1075)
    layer=custom(-655,key+" aged finish","""
float grey=dot(Diffuse,float3(.21,.715,.075));
float Patch=smoothstep(.028,.47,Stain);
"""+LAYERS[key],CODE.CMOT_FLOAT4,Diffuse=(albedo,"RGB"),ORM=(orm,"RGB"),
                 Stain=(damp,"G"),Wear=(wear,"G"),P=(p,""))
    rgb=s.wire(layer,n("ComponentMask",-665,-703,r=True,g=True,b=True,a=False))
    gloss=s.wire(layer,n("ComponentMask",-665,-452,r=False,g=False,b=False,a=True))
    s.output(rgb,s.P.MP_BASE_COLOR)
    s.output(gloss,s.P.MP_ROUGHNESS)
    s.output(orm,s.P.MP_METALLIC,"B")
    s.output(orm,s.P.MP_AMBIENT_OCCLUSION,"R")
    a,b=STRENGTH[key]
    micro=custom(315,"Fine scan relief",f"return normalize(float3(Surface.xy*{a}+Relief.xy*{b},max(.42,Surface.z)));",
                 CODE.CMOT_FLOAT3,Surface=(normal,"RGB"),Relief=(bump,"RGB"))
    s.output(micro,s.P.MP_NORMAL)
    s.output(n("Constant",-615,684,r=.205 if key in ("Chalk","Acoustic") else .405),s.P.MP_SPECULAR)
    return s.save(m)


def apply(scans,props,repair,load):
    def verify(key,label,material):
        if not material or material.get_path_name()!=s.FOLDER+"/"+label+"."+label:
            raise RuntimeError("Unexpected surface on "+key)
        for pin in (s.P.MP_NORMAL,s.P.MP_ROUGHNESS,s.P.MP_BASE_COLOR,s.P.MP_METALLIC,s.P.MP_AMBIENT_OCCLUSION):
            if not s.E.get_material_property_input_node(material,pin):
                raise RuntimeError(f"Disconnected {label} output {pin}")
        u.log(f"InfirmaryMaterials {key} {label} PASS")
    for key,base in scans.items():
        label="M_"+key
        if repair:make(key,label,load,atlas=key+"/"+base)
        verify(key,label,load("Imported/Surfaces/"+label))
    for key,(instance,label) in props.items():
        root=f"Imported/Tide/{key}/{key}"
        mesh=load(root+"/StaticMeshes/"+key)
        if repair:
            src=load(root+"/Materials/"+instance)
            mesh.set_material(0,make(key,label,load,source=src))
            s.L.save_loaded_asset(mesh,False)
        verify(key,label,mesh.get_material(0))
