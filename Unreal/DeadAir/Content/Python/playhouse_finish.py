"""Real glTF albedo/normal/ORM with fine weave and broad traffic wear."""
import unreal as u
import surfaces as s

# Each recipe returns linear diffuse and perceptual roughness. The fine map
# is anchored to the source mesh. No projection slides on a moving curtain.
RECIPES={
    "Velvet": """
float nap = saturate(.36 * Dirt + .64 * Thread);
float3 dye = lerp(float3(.175,.018,.023),float3(.51,.055,.044),nap);
float3 glint = float3(.045,.027,.022)*Edge*nap;
return float4(Base*dye + glint, .58+.25*Packed.g+.08*nap);""",
    "Chair": """
float seat = smoothstep(.013,.059,Base.r-Base.g)*(1.-saturate(Packed.b*3.));
float faded = saturate(.58*Seed+.29*Dirt+.13*Thread);
float3 dye = lerp(float3(.48,.58,.59),float3(1.19,1.23,1.13),faded);
float3 textile=Base*dye+float3(.023,.015,.014)*faded*Edge;
return float4(lerp(Base*.81,textile,seat),
              lerp(.19+.5*Packed.g,.57+.23*Packed.g+.13*faded,seat));""",
    "Runner": """
float wear = saturate(.60*Dirt+.40*Thread);
float3 wool = lerp(float3(.41,.47,.49),float3(.86,.95,.99),wear);
return float4(Base*wool + Edge*wear*.009,.53+.29*Packed.g+.11*wear);""",
    "Inlay": """
float pale = smoothstep(.07,.36,dot(Base,float3(.24,.65,.11)));
float scuff = saturate(.64*Dirt+.36*Thread);
float brass = smoothstep(.32,.74,Packed.b);
float polish = .053+.20*Packed.g+.061*pale+.145*scuff;
float3 stone = Base*lerp(float3(.53,.59,.62),float3(.95,.97,.95),scuff);
return float4(stone,lerp(polish,.21+.17*scuff,brass));""",
    "Porter": """
float rub = saturate(Dirt*.57+Thread*.43);
float enamel = smoothstep(.18,.31,min(Base.g,Base.r))*(1.-Packed.b);
float3 patina = lerp(float3(.36,.34,.31),float3(.89,.9,.85),rub);
float3 body = Base*lerp(.70,patina,enamel);
return float4(body,.16+.34*Packed.g+.18*rub);"""
}
RECIPES["Crimson"]=RECIPES["Runner"]


# These glTFs contain thin, open-backed surfaces. In particular the
# upstage drapes face the back wall from the house camera.
TWO_SIDED={"Velvet","Chair","Crimson"}


def make(key,source,label,dirt):
    m,n=s.graph(label)
    m.set_editor_property("two_sided",key in TWO_SIDED)
    st=u.MaterialSamplerType
    fabric=key in ("Velvet","Chair","Crimson","Runner")
    def atlas(pin,y,kind):
        tex=s.E.get_material_instance_texture_parameter_value(source,pin)
        if not tex:raise RuntimeError(f"{key} missing {pin}")
        return n("TextureSample",-2950,y,texture=tex,sampler_type=kind)
    base=atlas("BaseColorTexture",-1060,st.SAMPLERTYPE_COLOR)
    packed=atlas("MetallicRoughnessTexture",-584,st.SAMPLERTYPE_LINEAR_COLOR)
    surface=atlas("NormalTexture",12,st.SAMPLERTYPE_NORMAL)
    broad=s.macro(n,dirt,463 if key=="Inlay" else 315,local=key=="Velvet")
    tile={"Chair":5.1,"Runner":6.9,"Crimson":8.4,"Velvet":7.3,"Inlay":2.43,"Porter":3.7}[key]
    uv=n("TextureCoordinate",-2950,556,u_tiling=tile,v_tiling=tile)
    root="Canvas/denim_fabric_05" if fabric else "BayFloor/concrete_floor_worn_02"
    def detail(suffix,y,kind):
        tex=s.L.load_asset(s.FOLDER+"/"+root+suffix)
        if not tex:raise RuntimeError("Missing relief scan "+root)
        return s.wire(uv,n("TextureSample",-2530,y,texture=tex,sampler_type=kind),"UVs")
    thread=detail("-arm",390,st.SAMPLERTYPE_MASKS)
    fibers=detail("-n",762,st.SAMPLERTYPE_NORMAL)
    pins={"Base":(base,"RGB"),"Packed":(packed,"RGB"),"Dirt":(broad,""),"Thread":(thread,"G")}
    if fabric:
        pins["Edge"]=(n("Fresnel",-1779,-1053),"")
    if key=="Chair":
        s.E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
        pins["Seed"]=(n("PerInstanceRandom",-1730,-752),"")
    finish=n("Custom",-1005,-591,description=key+" worn surface",inputs=s.ports(*pins),
             output_type=u.CustomMaterialOutputType.CMOT_FLOAT4,code=RECIPES[key])
    for pin,(node,channel) in pins.items():s.wire(node,finish,pin,channel)
    rgb=s.wire(finish,n("ComponentMask",-491,-622,r=True,g=True,b=True,a=False))
    rough=s.wire(finish,n("ComponentMask",-491,-398,r=False,g=False,b=False,a=True))
    s.output(rgb,s.P.MP_BASE_COLOR)
    s.output(rough,s.P.MP_ROUGHNESS)
    s.output(packed,s.P.MP_METALLIC,"B")
    s.output(n("Constant",-478,-135,r=.27 if fabric else .48),s.P.MP_SPECULAR)
    # Preserve the glTF folds, stitching and stone joints beneath the fine
    # relief. No extra geometry or scene capture per seat or floor section.
    scale=.24 if fabric else .061 if key=="Inlay" else .107
    bump=n("Custom",-1082,245,description="Add fine relief in tangent space",
           inputs=s.ports("Original","Grain"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
           code=f"return normalize(Original+float3(Grain.xy*{scale},0.));")
    s.wire(surface,bump,"Original","RGB")
    s.wire(fibers,bump,"Grain","RGB")
    s.output(bump,s.P.MP_NORMAL)
    return s.save(m)


def apply(items,repair,load):
    dirt=load("Imported/Surfaces/Wear/dirty_carpet")
    for key,(group,instance,label) in items.items():
        root=f"Imported/{group}/{key}/{key}"
        mesh=load(root+"/StaticMeshes/"+key)
        if repair:
            # Always read the glTF source instance, including on a second
            # repair after the mesh has already been rebound.
            material=make(key,load(root+"/Materials/"+instance),label,dirt)
            mesh.set_material(0,material)
            s.L.save_loaded_asset(mesh,False)
        current=mesh.get_material(0)
        if not current or current.get_path_name()!=s.FOLDER+"/"+label+"."+label:
            raise RuntimeError("Unexpected material on "+key)
        if current.get_editor_property("two_sided")!=(key in TWO_SIDED):
            raise RuntimeError("Incorrect glTF sidedness on "+key)
        for pin in (s.P.MP_NORMAL,s.P.MP_ROUGHNESS,s.P.MP_BASE_COLOR,s.P.MP_METALLIC):
            if not s.E.get_material_property_input_node(current,pin):
                raise RuntimeError(f"Disconnected {label} output {pin}")
        u.log(f"PlayhouseMaterials {key} {label} PASS")
