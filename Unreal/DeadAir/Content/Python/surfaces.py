"""Small editor-only material graphs. All maps keep their original resolution."""
import unreal as u
from film import SURFACES

E=u.MaterialEditingLibrary
L=u.EditorAssetLibrary
P=u.MaterialProperty
FOLDER="/Game/Imported/Surfaces"


def graph(name,folder=FOLDER):
    path=folder+"/"+name
    m=L.load_asset(path) if L.does_asset_exist(path) else u.AssetToolsHelpers.get_asset_tools().create_asset(
        name,folder,u.Material,u.MaterialFactoryNew())
    E.delete_all_material_expressions(m)
    def node(kind,x,y,**props):
        n=E.create_material_expression(m,getattr(u,"MaterialExpression"+kind),x,y)
        for k,v in props.items():
            n.set_editor_property(k,v)
        return n
    return m,node


def wire(a,b,pin="",channel=""):
    if not E.connect_material_expressions(a,channel,b,pin):
        raise ValueError(f"Cannot connect {a.get_name()}.{channel} to {b.get_name()}.{pin}")
    return b


def output(a,prop,channel=""):
    if not E.connect_material_property(a,channel,prop):
        raise ValueError(f"Cannot assign {prop}")


def refresh(m):
    # UE 5.9 applies graph/instance edits first, then reports that NullRHI
    # can't compile shaders. Cook compiles them for the target platform.
    try:
        errors=E.recompile_material(m)
    except RuntimeError as exc:
        if ("this editor has no renderer" not in str(exc) or
                not u.SystemLibrary.parse_param(u.SystemLibrary.get_command_line(),"NullRHI")):
            raise
        return
    if errors:
        raise RuntimeError(m.get_path_name()+"\n"+"\n".join(errors))


def save(m):
    refresh(m)
    if not L.save_loaded_asset(m,False):
        raise RuntimeError("Cannot save material "+m.get_path_name())
    return m


def lens():
    m,n=graph("M_RecorderGlass")
    m.set_editor_property("material_domain",u.MaterialDomain.MD_POST_PROCESS)
    # One bilinear read. The corners remain in bounds, the centre stays fixed.
    uv=n("ScreenPosition",-1710,0)
    mid=n("Constant2Vector",-1620,250,r=.5,g=.5)
    d=wire(uv,n("Subtract",-1420,0),"A")
    wire(mid,d,"B")
    radius=wire(d,n("DotProduct",-1200,80),"A")
    wire(d,radius,"B")
    curve=wire(radius,n("Multiply",-990,80,const_b=.021),"A")
    gain=wire(curve,n("Add",-800,80,const_b=.9895),"A")
    rc=wire(d,n("Multiply",-620,0),"A")
    wire(gain,rc,"B")
    coords=wire(rc,n("Add",-450,0),"A")
    wire(mid,coords,"B")
    sample=n("SceneTexture",-246,0,scene_texture_id=u.SceneTextureId.PPI_POST_PROCESS_INPUT0,filtered=True)
    wire(coords,sample)
    rgb=wire(sample,n("ComponentMask",-30,0,r=True,g=True,b=True,a=False))
    output(rgb,P.MP_EMISSIVE_COLOR)
    return save(m)


def macro(n,dirt,cm,local=False):
    # The same scan across every modular seam. An oblique projection gives
    # vertical walls two UV axes too. Moving props use bound UVs instead.
    if local:
        uv=n("TextureCoordinate",-2150,1150,u_tiling=.83,v_tiling=.83)
    else:
        world=n("WorldPosition",-2850,1300)
        axis=wire(world,n("ComponentMask",-2560,1210,r=True,g=True,b=False,a=False))
        height=wire(world,n("ComponentMask",-2560,1470,r=False,g=False,b=True,a=False))
        offset=wire(height,n("Multiply",-2310,1400),"A")
        wire(n("Constant2Vector",-2520,1710,r=.65,g=-.88),offset,"B")
        projection=wire(axis,n("Add",-2080,1210),"A")
        wire(offset,projection,"B")
        uv=wire(projection,n("Multiply",-1840,1210,const_b=1./cm),"A")
    # Use only low frequencies of the scan. Without a mip bias even a very
    # large repeat would reproduce individual carpet fibres on a brick wall.
    tex=n("TextureSample",-1530,1480,texture=dirt,mip_value_mode=u.TextureMipValueMode.TMVM_MIP_BIAS)
    wire(uv,tex,"UVs")
    wire(n("Constant",-1760,1640,r=4.3),tex,"Bias")
    centered=wire(tex,n("Subtract",-1290,1460,const_b=.017),"A","G")
    mod=wire(centered,n("Multiply",-1090,1460,const_b=31.),"A")
    return wire(mod,n("Saturate",-895,1460))


def finish_surface(name,make,base,normal,mask,packed,dirt):
    def n(kind,x,y,**props):
        return make(getattr(u,"MaterialExpression"+kind),x,y,**props)
    lo,hi,strength,cm=SURFACES[name]
    tone=macro(n,dirt,cm)
    dry=lo>=.75
    # Wide bands of polish follow the floor, with finer variation from the
    # material's actual roughness map. Clamp by construction, not by clipping.
    mixed=wire(tone,n("LinearInterpolate",-750,1090,const_alpha=.30 if dry else .21),"A")
    wire(mask,mixed,"B","G" if packed else "R")
    rough=wire(mixed,n("LinearInterpolate",-465,1120,const_a=lo,const_b=hi),"Alpha")
    output(rough,P.MP_ROUGHNESS)
    shade=wire(tone,n("LinearInterpolate",-730,-710,const_a=.81 if dry else .62,const_b=1.045),"Alpha")
    color=wire(base,n("Multiply",-190,-210),"A")
    wire(shade,color,"B")
    if name in ("Paper","Brocade","Masonry","Poured","WetArc"):
        # Capillary staining follows the actual floor and feathers out over
        # 35-80 cm. The same world-space mask crosses the panel boundaries.
        height=wire(n("WorldPosition",-1840,-985),n("ComponentMask",-1630,-995,r=False,g=False,b=True,a=False))
        distance=wire(height,n("Multiply",-1400,-995,const_b=.014),"A")
        shift=wire(tone,n("Multiply",-1440,-773,const_b=.59),"A")
        fade=wire(distance,n("Add",-1115,-1010),"A")
        wire(shift,fade,"B")
        band=wire(fade,n("Saturate",-870,-994))
        tide=wire(band,n("LinearInterpolate",-612,-980,const_a=.48,const_b=1.),"Alpha")
        color=wire(color,n("Multiply",39,-210),"A")
        wire(tide,color,"B")
    if name=="Tile":
        pos=wire(n("WorldPosition",-1700,-1070),n("ComponentMask",-1450,-1070,r=False,g=False,b=True,a=False))
        edge=wire(pos,n("Add",-1190,-1070,const_b=1.),"A")
        dist=wire(edge,n("Abs",-982,-1070))
        profile=wire(dist,n("Multiply",-745,-1070,const_b=1./12.),"A")
        soft=wire(profile,n("Saturate",-545,-1070))
        band=wire(soft,n("LinearInterpolate",-348,-1070,const_a=.23,const_b=1.),"Alpha")
        color=wire(color,n("Multiply",70,-305),"A")
        wire(band,color,"B")
        occlusion=wire(mask,n("Multiply",-43,1408),"A","R")
        output(wire(band,occlusion,"B"),P.MP_AMBIENT_OCCLUSION)
    if name in ("WetArc","DrainStone","BlackSilt"):
        amount=n("Constant",-95,-803,r=.49 if name=="WetArc" else .78)
        grey=wire(color,n("Desaturation",293,-220))
        wire(amount,grey,"Fraction")
        color=grey
    output(color,P.MP_BASE_COLOR)
    flat=n("Constant3Vector",-770,515,constant=u.LinearColor(0,0,1,1))
    low=wire(flat,n("LinearInterpolate",-465,517,const_alpha=strength),"A")
    wire(normal,low,"B","RGB")
    output(wire(low,n("Normalize",-222,517)),P.MP_NORMAL)
    if packed:
        if name!="Tile":output(mask,P.MP_AMBIENT_OCCLUSION,"R")
        output(mask,P.MP_METALLIC,"B")
    output(n("Constant",-168,870,r=.105 if name in ("Felt","Pile") else .21 if dry else .41),P.MP_SPECULAR)


def grade_source(inst,kind):
    # Keep transparent glass and all original packed map conventions. The
    # adjustment targets the imported project copy, never the source file.
    if not isinstance(inst,u.MaterialInstanceConstant): return
    tex=E.get_material_instance_texture_parameter_value(inst,"BaseColorTexture")
    if not tex or not tex.get_path_name().startswith("/Game/Imported/"): return
    creature=kind in ("Wire","Keeper","Clump","Understudy","Spectator","Whisker","Duller","Castaway","Spearfisher","Agnathan")
    tex.set_editor_property("adjust_saturation",.48 if kind=="Inspection" else .72 if not creature else .67)
    tex.set_editor_property("adjust_brightness",.84 if not creature else (.94 if kind=="Wire" else .69))
    L.save_loaded_asset(tex)
    if kind in ("Imago","ForeL","ForeR","HindL","HindR"):
        E.set_material_instance_scalar_parameter_value(inst,"MetallicFactor",.015)
        E.set_material_instance_scalar_parameter_value(inst,"RoughnessFactor",.88)
        E.set_material_instance_vector_parameter_value(inst,"EmissiveFactor",u.LinearColor(0,0,0,1))
    if kind=="Velvet":
        E.set_material_instance_vector_parameter_value(inst,"BaseColorFactor",u.LinearColor(.37,.043,.039,1))
    if kind in ("Understudy","Spectator"):
        E.set_material_instance_scalar_parameter_value(inst,"MetallicFactor",.074)
        E.set_material_instance_scalar_parameter_value(inst,"RoughnessFactor",.79)
        E.set_material_instance_vector_parameter_value(inst,"EmissiveFactor",u.LinearColor(0,0,0,1))
    if kind in ("Glove","Inspection"):
        E.set_material_instance_scalar_parameter_value(inst,"MetallicFactor",0.)
        E.set_material_instance_scalar_parameter_value(inst,"RoughnessFactor",1.)
        E.set_material_instance_vector_parameter_value(inst,"EmissiveFactor",u.LinearColor(0,0,0,1))
        if kind=="Glove":
            E.set_material_instance_vector_parameter_value(inst,"BaseColorFactor",u.LinearColor(.19,.165,.14,1))
    E.update_material_instance(inst)
    L.save_loaded_asset(inst)


def bind_skin(mesh,slots):
    # UE returns a new SkeletalMaterial struct each time a TArray element is
    # read. Write back the edited Python list, then verify the real mesh.
    def paths(items):
        return [v.get_editor_property("material_interface").get_path_name() for v in items]
    expected=paths(slots)
    mesh.set_editor_property("materials",slots)
    if paths(mesh.get_editor_property("materials"))!=expected or not L.save_loaded_asset(mesh,False):
        raise RuntimeError("Could not persist material slots on "+mesh.get_path_name())


def skin(mesh,kind):
    # A scalar multiplier in the stock glTF material can leave black roughness
    # pixels mirror-smooth. Remap the measured range explicitly. The keeper has
    # no roughness scan, so use his concave folds to retain local moisture.
    slots=list(mesh.get_editor_property("materials"))
    hound=kind=="Hound"
    packed=kind in ("Clump","Spearfisher")
    assert len(slots)==(2 if hound else 1),kind
    label="M_Skin_"+kind
    # Keep the imported, alpha-tested fur cards in their own material slot.
    body=next(s for s in slots if not hound or s.get_editor_property("material_interface").get_name() in ("Dreadhound",label))
    src=body.get_editor_property("material_interface")
    if src.get_name()==label:return
    m,n=graph(label)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_SKELETAL_MESH)
    def sample(key,y,sampler):
        tex=E.get_material_instance_texture_parameter_value(src,key)
        if not tex or not tex.get_path_name().startswith("/Game/Imported/Creatures/"):
            raise ValueError(f"{kind}: missing {key}")
        return n("TextureSample",-1380,y,texture=tex,sampler_type=sampler)
    st=u.MaterialSamplerType
    albedo=sample("BaseColorTexture",-595,st.SAMPLERTYPE_COLOR)
    detail=sample("NormalTexture",-120,st.SAMPLERTYPE_NORMAL)
    mask=sample("MetallicRoughnessTexture" if hound or packed else "OcclusionTexture",384,st.SAMPLERTYPE_LINEAR_COLOR)
    wire_skin=kind=="Wire"
    value=wire(albedo,n("Multiply",-712,-592,const_b=1.18 if wire_skin else 1.47 if kind=="Spearfisher" else .79),"A","RGB")
    output(value,P.MP_BASE_COLOR)
    output(detail,P.MP_NORMAL,"RGB")
    ao=n("Constant",-730,410,r=.94) if hound or packed else wire(mask,n("LinearInterpolate",-730,410,const_a=.31,const_b=1.),"Alpha","R")
    output(ao,P.MP_AMBIENT_OCCLUSION)
    gloss=wire(mask,n("LinearInterpolate",-694,627,const_a=.28 if kind=="Castaway" else .55 if wire_skin else .35 if kind=="Clump" else .40 if hound else .45,
                      const_b=.59 if kind=="Castaway" else .79 if wire_skin else .66 if kind=="Clump" else .75 if hound else .78),"Alpha","G" if wire_skin or kind=="Duller" or hound or packed else "R")
    output(gloss,P.MP_ROUGHNESS)
    output(n("Constant",-531,115,r=.23 if wire_skin else .28),P.MP_SPECULAR)
    body.set_editor_property("material_interface",save(m))
    bind_skin(mesh,slots)


def industrial_master(inst,dirt):
    # Reuse the real normal and roughness texture of each scanned object.
    # The local scan modulates the actual albedo and the width of the highlight.
    # A subsequent import sees the previously assigned workshop instance on
    # the barrel. Read its source maps before clearing its parent expression tree.
    textures={}
    for key,alias in (("BaseColorTexture","Paint"),("NormalTexture","Detail"),("MetallicRoughnessTexture","Finish")):
        value=E.get_material_instance_texture_parameter_value(inst,key) or E.get_material_instance_texture_parameter_value(inst,alias)
        if not value: raise RuntimeError("Workshop is missing "+key)
        textures[key]=value
    source=textures.__getitem__
    m,n=graph("M_Workshop")
    # Carriers and cable assemblies share this shader with standalone gear.
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    diffuse=n("TextureSampleParameter2D",-1650,-120,parameter_name="Paint",texture=source("BaseColorTexture"))
    normals=n("TextureSampleParameter2D",-1140,440,parameter_name="Detail",texture=source("NormalTexture"),
              sampler_type=u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
    arm=n("TextureSampleParameter2D",-1190,735,parameter_name="Finish",texture=source("MetallicRoughnessTexture"),
          sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
    patina=macro(n,dirt,0,True)
    dust=wire(patina,n("Multiply",-880,170,const_b=.088),"A")
    mix=wire(diffuse,n("LinearInterpolate",-475,0),"A","RGB")
    wire(n("Constant3Vector",-825,-120,constant=u.LinearColor(.23,.19,.145,1)),mix,"B")
    wire(dust,mix,"Alpha")
    output(mix,P.MP_BASE_COLOR)
    output(normals,P.MP_NORMAL,"RGB")
    output(arm,P.MP_METALLIC,"B")
    split=wire(patina,n("LinearInterpolate",-710,850,const_alpha=.69),"A")
    wire(arm,split,"B","G")
    output(wire(split,n("LinearInterpolate",-421,850,const_a=.25,const_b=.65),"Alpha"),P.MP_ROUGHNESS)
    return save(m)


def industrial(mesh,kind,master):
    for i,slot in enumerate(mesh.get_editor_property("static_materials")):
        src=slot.get_editor_property("material_interface")
        if not isinstance(src,u.MaterialInstanceConstant):continue
        textures={target:E.get_material_instance_texture_parameter_value(src,key) for target,key in
                  (("Paint","BaseColorTexture"),("Detail","NormalTexture"),("Finish","MetallicRoughnessTexture"))}
        if not all(t and t.get_path_name().startswith("/Game/Imported/") for t in textures.values()):continue
        if any(s in src.get_name().lower() for s in ("glass","bulb","lens")):continue
        label=f"MI_Paint_{kind}_{i}"
        inst=L.load_asset(FOLDER+"/"+label) if L.does_asset_exist(FOLDER+"/"+label) else u.AssetToolsHelpers.get_asset_tools().create_asset(
            label,FOLDER,u.MaterialInstanceConstant,u.MaterialInstanceConstantFactoryNew())
        E.set_material_instance_parent(inst,master)
        for key,value in textures.items(): E.set_material_instance_texture_parameter_value(inst,key,value)
        E.update_material_instance(inst)
        L.save_loaded_asset(inst,False)
        mesh.set_material(i,inst)
    L.save_loaded_asset(mesh)


def pool_water(spill=None,brackish=False):
    m,n=graph("M_Runoff" if brackish else "M_DrainSpill" if spill else "M_FilterTank")
    if spill:E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("translucency_lighting_mode",u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    m.set_editor_property("screen_space_reflections",True)
    m.set_editor_property("refraction_method",u.RefractionMode.RM_INDEX_OF_REFRACTION)
    # Engine-shipped ripple normal, referenced in place, never redistributed as source.
    ripple=L.load_asset("/Engine/Functions/Engine_MaterialFunctions02/ExampleContent/Textures/water_n")
    if not ripple: raise RuntimeError("UE water normal missing")
    axes=wire(n("WorldPosition",-2130,250),n("ComponentMask",-1900,250,r=True,g=True,b=False,a=False))
    waves=[]
    for i,(cm,dx,dy) in enumerate(((603,.012,-.006),(287,-.008,.017))):
        y=i*380
        scale=wire(axes,n("Multiply",-1670,y,const_b=1./cm),"A")
        flow=wire(scale,n("Panner",-1450,y,speed_x=dx,speed_y=dy))
        normal=n("TextureSample",-1190,y,texture=ripple,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
        waves.append(wire(flow,normal,"UVs"))
    wave=wire(waves[0],n("LinearInterpolate",-880,120,const_alpha=.41),"A","RGB")
    wire(waves[1],wave,"B","RGB")
    swell=wire(n("Constant3Vector",-860,-140,constant=u.LinearColor(0,0,1,1)),
               n("LinearInterpolate",-626,100,const_alpha=.26),"A")
    wire(wave,swell,"B")
    output(wire(swell,n("Normalize",-380,100)),P.MP_NORMAL)
    output(n("Constant",-440,630,r=1.012 if brackish else 1.029),P.MP_REFRACTION)
    output(n("Constant",-440,830,r=.198 if brackish else .123),P.MP_ROUGHNESS)
    output(n("Constant",-440,1000,r=.31),P.MP_SPECULAR)
    # Dark, dense meniscus where water meets supports. The back wall remains readable.
    fade=n("DepthFade",-1050,-600,fade_distance_default=19.,opacity_default=1.)
    opacity=wire(fade,n("LinearInterpolate",-470,-580,const_a=.78,const_b=.31),"Alpha")
    if spill:
        # A thin film follows the stains in the concrete. Keep the pool's
        # deep-water meniscus out of the shallow drain and erode all four edges.
        uv=n("TextureCoordinate",-3030,-650)
        centre=wire(uv,n("Subtract",-2800,-650,const_b=.5),"A")
        absolute=wire(centre,n("Abs",-2570,-650))
        x=wire(absolute,n("ComponentMask",-2350,-780,r=True,g=False,b=False,a=False))
        y=wire(absolute,n("ComponentMask",-2350,-535,r=False,g=True,b=False,a=False))
        edge=wire(x,n("Max",-2150,-710),"A")
        wire(y,edge,"B")
        inward=wire(edge,n("Subtract",-1920,-666,const_a=.5),"B")
        lip=wire(inward,n("Multiply",-1710,-621,const_b=12.),"A")
        coat=wire(macro(n,spill,164),n("Multiply",-1600,-960,const_b=1.33),"A")
        patch=wire(lip,n("Subtract",-1300,-918),"A")
        wire(coat,patch,"B")
        coverage=wire(patch,n("Saturate",-1080,-922))
        opacity=wire(coverage,n("Multiply",-360,-825,const_b=.49),"A")
    output(opacity,P.MP_OPACITY)
    tint=n("LinearInterpolate",-455,-330)
    wire(n("Constant3Vector",-760,-451,constant=u.LinearColor(.014,.019,.014,1) if brackish else u.LinearColor(.003,.015,.016,1)),tint,"A")
    wire(n("Constant3Vector",-760,-274,constant=u.LinearColor(.041,.054,.039,1) if brackish else u.LinearColor(.027,.137,.153,1)),tint,"B")
    wire(fade,tint,"Alpha")
    output(tint,P.MP_BASE_COLOR)
    return save(m)


def deck_surface(dirt,street=False):
    """Keep the imported stall markings, relief and AO over a metre-scale floor scan."""
    src=L.load_asset("/Game/Imported/Highway/RoadBed/RoadBed/Materials/scramble" if street else
                     "/Game/Imported/Parking/DeckBase/DeckBase/Materials/car_park")
    m,n=graph("M_Express" if street else "M_Deck")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    m.set_editor_property("two_sided",True)
    samplers=u.MaterialSamplerType
    def read(key,y,kind):
        tex=E.get_material_instance_texture_parameter_value(src,key)
        if not tex: raise RuntimeError("Missing car park atlas "+key)
        return n("TextureSample",-1640,y,texture=tex,sampler_type=kind)

    atlas=read("BaseColorTexture",-570,samplers.SAMPLERTYPE_COLOR)
    original=read("NormalTexture",40,samplers.SAMPLERTYPE_NORMAL)
    arm=read("MetallicRoughnessTexture",743,samplers.SAMPLERTYPE_LINEAR_COLOR)
    world=n("WorldPosition",-3090,-327)
    xy=wire(world,n("ComponentMask",-2860,-345,r=True,g=True,b=False,a=False))
    z=wire(world,n("ComponentMask",-2850,34,r=False,g=False,b=True,a=False))
    shift=wire(z,n("Multiply",-2530,31),"A")
    wire(n("Constant2Vector",-2850,280,r=.57,g=-.94),shift,"B")
    uv=wire(xy,n("Add",-2310,-158),"A")
    wire(shift,uv,"B")
    uv=wire(uv,n("Multiply",-2095,-130,const_b=.0031),"A")

    def scan(suffix,y,kind):
        tex=L.load_asset(FOLDER+("/Asphalt/asphalt_02" if street else "/BayFloor/concrete_floor_worn_02")+suffix)
        return wire(uv,n("TextureSample",-1317,y,texture=tex,sampler_type=kind),"UVs")
    grain=scan("",-522,samplers.SAMPLERTYPE_COLOR)
    relief=scan("-n",89,samplers.SAMPLERTYPE_NORMAL)
    wear=scan("-arm",705,samplers.SAMPLERTYPE_MASKS)
    tone=macro(n,dirt,741)
    stain=wire(tone,n("LinearInterpolate",-755,-710,const_a=.44,const_b=1.33),"Alpha")
    tint=wire(grain,n("Multiply",-938,-445),"A","RGB")
    wire(stain,tint,"B")
    # Headroom for the line paint. The atlas should survive the roughness pass.
    patina=wire(tint,n("Add",-619,-455,const_b=.23 if street else .155),"A")
    color=wire(atlas,n("Multiply",-315,-235),"A","RGB")
    output(wire(patina,color,"B"),P.MP_BASE_COLOR)
    detail=wire(original,n("LinearInterpolate",-654,294,const_alpha=.61),"A","RGB")
    wire(relief,detail,"B","RGB")
    output(wire(detail,n("Normalize",-350,318)),P.MP_NORMAL)
    damp=wire(tone,n("LinearInterpolate",-624,750,const_alpha=.32),"A")
    wire(wear,damp,"B","G")
    polish=wire(damp,n("LinearInterpolate",-355,754,const_a=.25 if street else .26,const_b=.57 if street else .78),"Alpha")
    output(polish,P.MP_ROUGHNESS)
    output(arm,P.MP_METALLIC,"B")
    output(arm,P.MP_AMBIENT_OCCLUSION,"R")
    output(n("Constant",-94,870,r=.34),P.MP_SPECULAR)
    return save(m)


def windscreen(dirt):
    m,n=graph("M_Laminated")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("two_sided",True)
    m.set_editor_property("translucency_lighting_mode",u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    output(n("Constant3Vector",-545,-480,constant=u.LinearColor(.048,.066,.075,1)),P.MP_BASE_COLOR)
    output(n("Constant",-496,150,r=.24),P.MP_ROUGHNESS)
    output(n("Constant",-496,485,r=.22),P.MP_SPECULAR)
    rain=n("ScalarParameter",-1190,-200,parameter_name="Wet",default_value=0.)
    drops=macro(n,dirt,0,True)
    alpha=wire(drops,n("LinearInterpolate",-911,-180,const_a=.09,const_b=.63),"Alpha")
    mask=wire(alpha,n("Multiply",-714,-190),"A")
    wire(rain,mask,"B")
    output(wire(mask,n("Add",-449,-203,const_b=.034),"A"),P.MP_OPACITY)
    return save(m)


def passenger(mesh,dirt):
    # The rig was painted with two untextured colours. Keep the source
    # face separate and use photographed grain on the new body UVs.
    slots=list(mesh.get_editor_property("materials"))
    assert len(slots)==2
    st=u.MaterialSamplerType
    for i,slot in enumerate(slots):
        m,n=graph("M_Witness" if i==0 else "M_Ivory")
        E.set_material_usage(m,u.MaterialUsage.MATUSAGE_SKELETAL_MESH)
        m.set_editor_property("two_sided",True)
        if i:
            output(n("Constant3Vector",-440,-405,constant=u.LinearColor(.32,.27,.19,1)),P.MP_BASE_COLOR)
            output(n("Constant3Vector",-443,-669,constant=u.LinearColor(.032,.021,.013,1)),P.MP_EMISSIVE_COLOR)
            output(n("Constant",-463,78,r=.46),P.MP_ROUGHNESS)
        else:
            uv=n("TextureCoordinate",-2010,-287,u_tiling=4.6,v_tiling=4.6)
            def read(suffix,y,kind):
                tex=L.load_asset(FOLDER+"/Hide/brown_leather"+suffix)
                return wire(uv,n("TextureSample",-1580,y,texture=tex,sampler_type=kind),"UVs")
            albedo=read("",-816,st.SAMPLERTYPE_COLOR)
            leather=read("-n",-280,st.SAMPLERTYPE_NORMAL)
            wear=read("-arm",292,st.SAMPLERTYPE_MASKS)
            # The leather's red channel is already linear (median 0.082).
            # Preserve a dark, visible diffuse return in backlight. Broken
            # grain and oil share UVs with the pores as the joints deform.
            finish=n("Custom",-868,-736,description="Scanned hide and damp folds",
                     inputs=ports("Hide","Packed","Rub"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT4,
                     code="""
float ridge=smoothstep(.045,.138,Hide.r);
float wet=saturate(.48*(1.-Rub)+.34*(1.-Packed.r)+.18*(1.-ridge));
float3 charcoal=lerp(float3(.011,.014,.015),float3(.047,.053,.055),ridge);
float3 stain=lerp(float3(.80,.88,.94),float3(1.25,1.06,.94),Rub);
return float4(charcoal*stain*(1.-.23*wet),.347+.237*Packed.g+.089*ridge-.199*wet);""")
            wire(albedo,finish,"Hide","RGB")
            wire(wear,finish,"Packed","RGB")
            wire(macro(n,dirt,0,True),finish,"Rub")
            output(wire(finish,n("ComponentMask",-413,-748,r=True,g=True,b=True,a=False)),P.MP_BASE_COLOR)
            output(wire(finish,n("ComponentMask",-413,-526,r=False,g=False,b=False,a=True)),P.MP_ROUGHNESS)
            flat=n("Constant3Vector",-1252,-20,constant=u.LinearColor(0,0,1,1))
            detail=wire(flat,n("LinearInterpolate",-845,-144,const_alpha=.51),"A")
            wire(leather,detail,"B","RGB")
            output(wire(detail,n("Normalize",-501,-149)),P.MP_NORMAL)
            output(wear,P.MP_AMBIENT_OCCLUSION,"R")
        output(n("Constant",-551,223,r=.345 if not i else .31),P.MP_SPECULAR)
        slot.set_editor_property("material_interface",save(m))
    bind_skin(mesh,slots)


def retaining_wall(mesh,dirt):
    # The highway kit has racing stripes on its sill. Project the existing
    # scanned concrete in metres over the curved sections, keeping the fence.
    m,n=graph("M_Retaining")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    st=u.MaterialSamplerType
    world=n("WorldPosition",-2820,-290)
    xz=wire(world,n("ComponentMask",-2570,-307,r=True,g=False,b=True,a=False))
    uv=wire(xz,n("Multiply",-2260,-196),"A")
    wire(n("Constant2Vector",-2590,45,r=.00279,g=-.00279),uv,"B")
    def scan(suffix,y,kind):
        tex=L.load_asset(FOLDER+"/Poured/concrete"+suffix)
        return wire(uv,n("TextureSample",-1650,y,texture=tex,sampler_type=kind),"UVs")
    grain=scan("",-520,st.SAMPLERTYPE_COLOR)
    relief=scan("-n",157,st.SAMPLERTYPE_NORMAL)
    wear=scan("-arm",748,st.SAMPLERTYPE_MASKS)
    stain=wire(macro(n,dirt,957),n("LinearInterpolate",-890,42,const_a=.17,const_b=.62),"Alpha")
    color=wire(grain,n("Multiply",-543,-212),"A","RGB")
    output(wire(stain,color,"B"),P.MP_BASE_COLOR)
    flat=n("Constant3Vector",-1042,380,constant=u.LinearColor(0,0,1,1))
    normal=wire(flat,n("LinearInterpolate",-650,306,const_alpha=.54),"A")
    wire(relief,normal,"B","RGB")
    output(wire(normal,n("Normalize",-419,319)),P.MP_NORMAL)
    output(wear,P.MP_AMBIENT_OCCLUSION,"R")
    output(wire(wear,n("LinearInterpolate",-632,687,const_a=.75,const_b=.91),"Alpha","G"),P.MP_ROUGHNESS)
    output(n("Constant",-477,97,r=.21),P.MP_SPECULAR)
    slot=next(i for i,item in enumerate(mesh.get_editor_property("static_materials"))
              if item.get_editor_property("material_interface").get_name() in ("concrete_wall","M_Retaining"))
    mesh.set_material(slot,save(m))
    L.save_loaded_asset(mesh,False)


def motorway_materials(meshes):
    # Interchange's stock glTF parents ship without the instancing permutation.
    # Duplicate both levels of the parent chain inside this project. Reuse the
    # imported child parameters, including cut-outs and transparent reflectors.
    parents={}
    def local(source):
        origin=source.get_path_name()
        if origin in parents:return parents[origin]
        if origin.startswith(FOLDER+"/Road_"):return source
        if not origin.startswith("/InterchangeAssets/"):
            raise RuntimeError("Unexpected road shader "+origin)
        name=FOLDER+"/Road_"+source.get_name()
        copy=L.load_asset(name) if L.does_asset_exist(name) else L.duplicate_loaded_asset(source,name)
        if isinstance(copy,u.Material):
            E.set_material_usage(copy,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
            refresh(copy)
        else:
            E.set_material_instance_parent(copy,local(source.get_editor_property("parent")))
            E.update_material_instance(copy)
        L.save_loaded_asset(copy,False)
        parents[origin]=copy
        return copy
    for model in meshes:
        for slot in model.get_editor_property("static_materials"):
            child=slot.get_editor_property("material_interface")
            if not isinstance(child,u.MaterialInstanceConstant): continue
            parent=child.get_editor_property("parent")
            if not parent.get_path_name().startswith("/InterchangeAssets/"):continue
            E.set_material_instance_parent(child,local(parent))
            E.update_material_instance(child)
            L.save_loaded_asset(child,False)


def tidal_window(cube):
    # Look out through a genuine opening. A distant headland stays on the
    # horizon while the shutters, sill and water drops have near parallax.
    m,n=graph("M_TidalWindow")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    direction=wire(n("CameraVectorWS",-983,0),n("Multiply",-760,0,const_b=-1.),"A")
    # The opening faces north. Bias the sightline towards the open bay
    # between the headlands, keeping the eye-height horizon level.
    bay=wire(direction,n("Add",-678,0),"A")
    wire(n("Constant3Vector",-916,254,constant=u.LinearColor(.69,0,.023,1)),bay,"B")
    hdr=wire(bay,n("TextureSample",-487,0,texture=cube,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR),"UVs")
    sea=wire(hdr,n("Multiply",-245,-126),"A","RGB")
    wire(n("Constant3Vector",-495,245,constant=u.LinearColor(.31,.88,1.48,1)),sea,"B")
    output(sea,P.MP_EMISSIVE_COLOR)
    horizon=save(m)
    m,n=graph("M_TideBeacon")
    rim=n("Fresnel",-630,0,exponent=3.5,base_reflect_fraction=.05)
    glass=wire(rim,n("LinearInterpolate",-472,0,const_a=.6,const_b=3.7),"Alpha")
    glow=wire(glass,n("Multiply",-210,0),"A")
    wire(n("Constant3Vector",-457,218,constant=u.LinearColor(.06,.82,1.84,1)),glow,"B")
    output(glow,P.MP_EMISSIVE_COLOR)
    output(n("Constant",-178,290,r=.137),P.MP_ROUGHNESS)
    return horizon,save(m)


def night_sky(cube,overcast=False):
    m,n=graph("M_Overcast" if overcast else "M_Midnight")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    direction=wire(n("CameraVectorWS",-1090,-140),n("Multiply",-893,-140,const_b=-1.),"A")
    panorama=wire(direction,n("TextureSample",-608,-170,texture=cube,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR),"UVs")
    value=wire(panorama,n("Multiply",-284,-188,const_b=.86 if overcast else .48),"A","RGB")
    output(value,P.MP_EMISSIVE_COLOR)
    return save(m)


def wheat(corn,dirt):
    # Per-vertex bending keeps roots fixed and moves only the upper stems.
    # The approaching underground wake pushes stems aside against the wind.
    inst=corn.get_material(0)
    m,n=graph("M_Wheat")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_MASKED)
    m.set_editor_property("opacity_mask_clip_value",.47)
    m.set_editor_property("two_sided",True)
    m.set_editor_property("tangent_space_normal",False)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE)
    sampler=u.MaterialSamplerType
    def sample(key,kind,y):
        tex=E.get_material_instance_texture_parameter_value(inst,key)
        if not tex: raise RuntimeError("Missing wheat scan "+key)
        if key=="BaseColorTexture":
            # The finest awns disappear as a mip level averages an opaque
            # stalk with the empty space beside it. Preserve area per mip.
            tex.set_editor_property("alpha_coverage_thresholds",u.Vector4(0.,0.,0.,.47))
            tex.set_editor_property("do_scale_mips_for_alpha_coverage",True)
            tex.set_editor_property("compression_settings",u.TextureCompressionSettings.TC_BC7)
            if not L.save_loaded_asset(tex,False):raise RuntimeError("Wheat atlas not saved")
        return n("TextureSample",-1570,y,texture=tex,sampler_type=kind)
    color=sample("BaseColorTexture",sampler.SAMPLERTYPE_COLOR,-735)
    normal=sample("NormalTexture",sampler.SAMPLERTYPE_NORMAL,-170)
    output(color,P.MP_OPACITY_MASK,"A")
    # Crossed stems need the same illumination from either side. Blend the
    # source normal into a bent, upward-facing canopy in world space.
    output(n("Constant",-320,-44,r=.82),P.MP_ROUGHNESS)
    output(n("Constant",-315,-280,r=.155),P.MP_SPECULAR)
    pos=n("WorldPosition",-3280,404,world_position_shader_offset=u.WorldPositionIncludedOffsets.WPT_EXCLUDE_ALL_SHADER_OFFSETS)
    wind=n("VectorParameter",-3510,610,parameter_name="Wind",default_value=u.LinearColor(1,0,0,1))
    wake=n("VectorParameter",-3430,930,parameter_name="Wake",default_value=u.LinearColor(0,0,0,1))
    upright=n("Custom",-875,-88,description="Bent ear normals",
        inputs=ports("P","Leaf","Flow"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
        code="""float tip=smoothstep(15.,127.,P.z);
float2 lean=float2(sin(P.x*.053+P.y*.025),cos(P.y*.059-P.x*.013));
return normalize(float3(Leaf.xy*.76+lean*.21+Flow.xy*Flow.z*tip*.28,.62+.32*tip));""")
    wire(pos,upright,"P")
    wire(normal,upright,"Leaf","RGB")
    wire(wind,upright,"Flow")
    output(upright,P.MP_NORMAL)
    diffuse=n("Custom",-812,-782,description="Damp stalks, ripe tips",
        inputs=ports("P","Pigment","Wear"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
        code="""float tip=smoothstep(21.,132.,P.z);
float clump=sin(P.y*.044+P.x*.026)*cos(P.x*.019-.034*P.y);
float ripe=saturate(Wear+.28*clump+.14*cos(P.y*.017-P.x*.005));
float3 stalk=lerp(float3(.117,.146,.111),float3(.516,.48,.393),tip);
float3 tipColor=lerp(float3(.71,.81,.77),float3(1.34,1.16,.93),ripe);
return Pigment*stalk*tipColor*(.79+.21*smoothstep(46.,151.,P.z+18.*clump));""")
    wire(pos,diffuse,"P")
    wire(color,diffuse,"Pigment","RGB")
    wire(macro(n,dirt,472),diffuse,"Wear")
    output(diffuse,P.MP_BASE_COLOR)
    output(wire(diffuse,n("Multiply",-332,-710,const_b=.52),"A"),P.MP_SUBSURFACE_COLOR)
    v=n("Custom",-1570,524,description="Stem bend and pressure front",
        inputs=ports("Pos","Flow","Centre","Clock"),
        output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
        code="""float h = saturate(Pos.z * .0078);
float2 delta = Pos.xy - Centre.xy;
float d = max(length(delta),1.);
float2 dir = delta/d;
float wave = .66 + .22*sin(dot(Pos.xy,Flow.xy)*.009 - Clock*2.9)
                     + .12*sin(Pos.x*.019 + Pos.y*.006 - Clock*4.);
float hit = (1.-smoothstep(95.,320.,d))*Centre.z;
float tussock = .5+.31*cos(Pos.y*.03-Pos.x*.021)+.19*sin(Pos.x*.041+Pos.y*.033);
float headland = 1.-smoothstep(174.,529.,abs(Pos.y));
float lodged = smoothstep(.56,.93,tussock)*(.49+.51*headland);
float2 bend = Flow.xy*(7.+Flow.z*29.)*wave + dir*hit*93.;
bend += float2(1.,.38)*lodged*32.*(1.-hit);
return float3(bend,-hit*117.-dot(bend,bend)*.0013-31.*lodged*(1.-hit)-9.*tussock)*h*h;""")
    for source,pin in ((pos,"Pos"),(wind,"Flow"),(wake,"Centre"),(n("Time",-3067,1157),"Clock")):
        wire(source,v,pin)
    output(v,P.MP_WORLD_POSITION_OFFSET)
    return save(m)


def ports(*names):
    result=[]
    for name in names:
        item=u.CustomInput()
        item.set_editor_property("input_name",u.Name(name))
        result.append(item)
    return result


def field_soil(dirt):
    # Match the scanned soil across the field, raised track and moving
    # earth. Irregular margins expose the wet clay at the foot of the fence.
    m,n=graph("M_Headland")
    pos=n("WorldPosition",-3200,125)
    worn=macro(n,dirt,532)
    uv=n("Custom",-2640,180,description="Earth and compressed wheel track",
         inputs=ports("P","Wear"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
         code="""float bend=16.*sin(P.x*.004)+6.*sin(P.x*.017);
float verge=abs(P.y+bend)+27.*(Wear-.55);
float rut=1.-smoothstep(116.,204.,verge);
return float3((P.xy+P.z*float2(.18,.42))/271.,rut);""")
    wire(pos,uv,"P")
    wire(worn,uv,"Wear")
    mud_uv=wire(uv,n("ComponentMask",-2200,180,r=True,g=True,b=False,a=False))
    path_uv=wire(mud_uv,n("Multiply",-2200,-290,const_b=.634),"A")
    blend=wire(uv,n("ComponentMask",-2100,540,r=False,g=False,b=True,a=False))
    def surface(suffix,y,kind):
        def sample(path,coords,x):
            texture=L.load_asset(FOLDER+"/"+path+suffix)
            return wire(coords,n("TextureSample",x,y,texture=texture,sampler_type=kind),"UVs")
        road=sample("Track/grass_path_2",path_uv,-1510)
        mud=sample("Shingle/brown_mud_02",mud_uv,-1900)
        mix=wire(mud,n("LinearInterpolate",-1040,y),"A","RGB")
        wire(road,mix,"B","RGB")
        wire(blend,mix,"Alpha")
        return mix
    st=u.MaterialSamplerType
    base=surface("",-813,st.SAMPLERTYPE_COLOR)
    normal=surface("-n",-400,st.SAMPLERTYPE_NORMAL)
    masks=surface("-arm",107,st.SAMPLERTYPE_MASKS)
    # Wheel ruts meander together. Shallow water collects where the
    # photographed soil is recessed, leaving the central grass intact.
    ruts=n("Custom",-925,-362,description="Rain held in compressed ruts",
        inputs=ports("P","Wear","Packed"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT1,
        code="""float across=abs(P.y+16.*sin(P.x*.004)+6.*sin(P.x*.017));
float rut=1.-smoothstep(9.,32.,abs(across-82.+9.*(Wear-.5)));
float flow=.14*sin(P.x*.032+P.y*.021)+.12*cos(P.x*.009-P.y*.045);
float basin=saturate(1.-Packed.r+.25*(1.-Packed.g));
return saturate(smoothstep(.35,.77,Wear+flow+.33*basin)*(.25+.75*rut)+rut*.18);""")
    wire(pos,ruts,"P")
    wire(worn,ruts,"Wear")
    wire(masks,ruts,"Packed")
    intensity=wire(worn,n("LinearInterpolate",-682,-896,const_a=.31,const_b=.62),"Alpha")
    shade=wire(intensity,wire(base,n("Multiply",-590,-674),"A"),"B")
    wet=wire(ruts,n("LinearInterpolate",-436,-928,const_a=1.,const_b=.52),"Alpha")
    output(wire(wet,wire(shade,n("Multiply",-246,-689),"A"),"B"),P.MP_BASE_COLOR)
    relief=wire(normal,n("LinearInterpolate",-484,-318),"A")
    wire(n("Constant3Vector",-889,-207,constant=u.LinearColor(0.,0.,1.,1.)),relief,"B")
    wire(wire(ruts,n("Multiply",-648,-210,const_b=.80),"A"),relief,"Alpha")
    output(wire(relief,n("Normalize",-284,-361)),P.MP_NORMAL)
    rough=wire(masks,n("ComponentMask",-731,347,r=False,g=True,b=False,a=False))
    dry=wire(rough,n("LinearInterpolate",-509,372,const_a=.36,const_b=.79),"Alpha")
    output(wire(ruts,wire(dry,n("LinearInterpolate",-295,310,const_b=.135),"A"),"Alpha"),P.MP_ROUGHNESS)
    ao=wire(masks,n("ComponentMask",-731,106,r=True,g=False,b=False,a=False))
    output(ao,P.MP_AMBIENT_OCCLUSION)
    output(n("Constant",-251,128,r=.35),P.MP_SPECULAR)
    return save(m)


def granary(mesh,scans):
    # The atlas still supplies all painted trim, door bracing and stone.
    # Layer finer captured grain in physical units. Use actor space so a
    # sliding panel never drags the grain across its own surface.
    m,n=graph("M_Granary")
    m.set_editor_property("two_sided",True)
    st=u.MaterialSamplerType
    inst=mesh.get_material(0)
    def sample(tex,kind,x,y):
        if not tex:raise RuntimeError("Missing granary surface")
        return n("TextureSample",x,y,texture=tex,sampler_type=kind)
    def atlas(name,kind,y):
        return sample(E.get_material_instance_texture_parameter_value(inst,name),kind,-940,y)
    paint=atlas("BaseColorTexture",st.SAMPLERTYPE_COLOR,-767)
    normal=atlas("NormalTexture",st.SAMPLERTYPE_NORMAL,-246)
    masks=atlas("MetallicRoughnessTexture",st.SAMPLERTYPE_LINEAR_COLOR,326)
    local=wire(n("WorldPosition",-3050,-340),n("Subtract",-2720,-340),"A")
    wire(n("ActorPositionWS",-3050,42),local,"B")
    basis=n("Custom",-2460,-181,inputs=ports("P"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
        description="Metre-scale boards or sloping roof",code="""float3 N=abs(normalize(cross(ddx(P),ddy(P))));
float roof=step(434.,P.z)*step(.61,N.z);
float2 board=float2(-P.z,N.x>N.y?P.y:P.x)/187.;
float2 tiles=float2(P.x,abs(P.y)*1.17)/301.;
return float3(lerp(board,tiles,roof),roof);""")
    wire(local,basis,"P")
    uv=wire(basis,n("ComponentMask",-2170,-410,r=True,g=True,b=False,a=False))
    roof=wire(basis,n("ComponentMask",-2170,122,r=False,g=False,b=True,a=False))
    def mix(a,b,k,x,y,source="",channel=""):
        v=wire(a,n("LinearInterpolate",x,y,const_alpha=k if isinstance(k,float) else .5),"A",source)
        wire(b,v,"B",channel)
        if not isinstance(k,float):wire(k,v,"Alpha")
        return v
    def details(suffix,kind,y):
        a,b=[wire(uv,sample(scans[name+suffix],kind,x,y),"UVs") for name,x in (("Boards",-1860),("Tiles",-1520))]
        return mix(a,b,roof,-1190,y,"RGB","RGB")
    grain=details("",st.SAMPLERTYPE_COLOR,-790)
    relief=details("-n",st.SAMPLERTYPE_NORMAL,-254)
    rough=details("-arm",st.SAMPLERTYPE_MASKS,330)
    level=wire(grain,n("Multiply",-680,-860,const_b=4.2),"A")
    level=wire(level,n("Add",-480,-860,const_b=.44),"A")
    tint=wire(paint,n("Multiply",-201,-703),"A","RGB")
    wire(level,tint,"B")
    tile=wire(grain,n("Multiply",-400,-1100,const_b=.78),"A")
    output(mix(tint,tile,roof,18,-776),P.MP_BASE_COLOR)
    weight=wire(roof,n("LinearInterpolate",-615,-395,const_a=.41,const_b=.87),"Alpha")
    combined=mix(normal,relief,weight,-340,-106,"RGB")
    output(wire(combined,n("Normalize",-16,-128)),P.MP_NORMAL)
    g=wire(rough,n("ComponentMask",-738,683,r=False,g=True,b=False,a=False))
    finish=mix(masks,g,.45,-385,427,"G")
    output(wire(finish,n("LinearInterpolate",-93,366,const_a=.38,const_b=.88),"Alpha"),P.MP_ROUGHNESS)
    output(masks,P.MP_AMBIENT_OCCLUSION,"R")
    output(masks,P.MP_METALLIC,"B")
    return save(m)


def moving_sky(day,night):
    m,n=graph("M_PaperSky")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    direction=wire(n("CameraVectorWS",-1330,20),n("Multiply",-1090,20,const_b=-1.),"A")
    mix=n("LinearInterpolate",-294,-47)
    def sky(cube,y):
        return wire(direction,n("TextureSample",-911,y,texture=cube,
            sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR),"UVs")
    cloud=sky(day,-380)
    stars=sky(night,79)
    wire(wire(cloud,n("Multiply",-548,-380,const_b=1.65),"A","RGB"),mix,"B")
    # Keep the same cloud deck during the clock transition. Compress the
    # sun in the daytime HDR so it cannot burn a white hole in the night.
    overcast=n("Custom",-575,76,description="Cloud cover over stars",
        inputs=ports("Cloud","Stars","Ray"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
        code="""float radiance=dot(Cloud,float3(.2126,.7152,.0722));
float lobe=radiance/(radiance+.42);
float cloud=smoothstep(.22,.64,lobe);
float horizon=1.-smoothstep(0.,.58,Ray.z);
return Stars*lerp(.54,.075,cloud)+float3(.028,.043,.073)*(.08+.82*cloud+.38*horizon);""")
    wire(cloud,overcast,"Cloud","RGB")
    wire(stars,overcast,"Stars","RGB")
    wire(direction,overcast,"Ray")
    wire(overcast,mix,"A")
    wire(n("ScalarParameter",-660,410,parameter_name="Daylight",default_value=1.),mix,"Alpha")
    output(mix,P.MP_EMISSIVE_COLOR)
    return save(m)


def hillside(dirt):
    m,n=graph("M_Orchard")
    # Frame the path in centimetres so UE's fallback vertex colour never
    # turns the whole hillside into gravel. The cut edge follows the scan.
    pos=n("WorldPosition",-3570,-845)
    uv=wire(pos,n("ComponentMask",-3073,-538,r=True,g=True,b=False,a=False))
    wear=macro(n,dirt,960)
    lanes=n("Custom",-2686,622,description="Market square and footpaths",
        inputs=ports("P","Wear"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
        code="""float2 p=P.xy*.01;
float wobble=abs(p.y-1.32*sin(p.x*.18));
float yard=length(p-float2(7.5,0))-3.47;
float porch=min(max(abs(p.x-16.)+.45,abs(p.y+3.5)-3.9),
                max(abs(p.x-27.)+.45,abs(p.y-3.5)-3.9));
float dist=min(yard,min(porch,wobble))+.68*(Wear-.56);
float street=(1.-smoothstep(1.38,2.09,dist))*(1.-smoothstep(47.,51.,p.x))*(1.-smoothstep(5.,12.,-p.x));
return float3(street,smoothstep(15.,28.,abs(p.y)),smoothstep(.08,.86,Wear));""")
    wire(pos,lanes,"P")
    wire(wear,lanes,"Wear")
    path=wire(lanes,n("ComponentMask",-2240,560,r=True,g=False,b=False,a=False))
    banks=wire(lanes,n("ComponentMask",-2240,886,r=False,g=True,b=False,a=False))
    patch=wire(lanes,n("ComponentMask",-2215,1158,r=False,g=False,b=True,a=False))
    scatter=wire(patch,n("LinearInterpolate",-1773,1005,const_a=.47,const_b=.85),"Alpha")
    porch=wire(uv,n("Multiply",-2330,-96,const_b=.0058),"A")
    turf=wire(uv,n("Multiply",-2330,-298,const_b=.00124),"A")
    sod=wire(uv,n("Multiply",-2330,-610,const_b=.00336),"A")
    def mix(a,b,mask,x,y):
        result=wire(a,n("LinearInterpolate",x,y),"A","RGB" if isinstance(a,u.MaterialExpressionTextureSample) else "")
        wire(b,result,"B","RGB")
        return wire(mask,result,"Alpha")
    def surface(suffix,y,kind):
        def sample(path,coord,x):
            scan=L.load_asset(FOLDER+"/"+path+suffix)
            if not scan:raise RuntimeError("Missing ground material "+path+suffix)
            return wire(coord,n("TextureSample",x,y,texture=scan,sampler_type=kind),"UVs")
        gravel=sample("Meadow/grass",sod,-1950)
        ground=sample("Thatch/moss",porch,-2290)
        meadow=mix(gravel,ground,scatter,-1902,y-184)
        cobble=sample("Cobble/paving",porch,-1570)
        hill=sample("Bank/rock",turf,-1230)
        return mix(mix(meadow,hill,banks,-936,y+28),cobble,path,-672,y)
    st=u.MaterialSamplerType
    base=surface("",-819,st.SAMPLERTYPE_COLOR)
    detail=surface("-n",-388,st.SAMPLERTYPE_NORMAL)
    arm=surface("-arm",42,st.SAMPLERTYPE_MASKS)
    shade=wire(wear,n("LinearInterpolate",-712,-1086,const_a=.54,const_b=1.04),"Alpha")
    field=wire(n("Constant3Vector",-1189,-1780,constant=u.LinearColor(.64,1.11,.63,1)),
           n("LinearInterpolate",-909,-1675),"A")
    wire(n("Constant3Vector",-1199,-1468,constant=u.LinearColor(.95,.99,1.09,1)),field,"B")
    wire(path,field,"Alpha")
    base=wire(field,wire(base,n("Multiply",-594,-1324),"A"),"B")
    # The moss and the shoulders stay rough. Darken the wet stone in the
    # shallow dips and flatten only the part covered by standing water.
    rain=n("Custom",-1074,380,description="Water held between paving stones",
        inputs=ports("P","Wear","Packed","Path"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT1,
        code="""float2 p=P.xy*.01;
float grade=.15*sin(1.8*p.x+.91*p.y)+.12*cos(3.3*p.y-1.37*p.x)+.065*sin(6.7*p.x+4.*p.y);
float hollows=saturate((1.-Packed.r)*.65+(1.-Packed.g)*.25);
return Path*(.08+.92*smoothstep(.44,.82,Wear+grade+hollows));""")
    wire(pos,rain,"P")
    wire(wear,rain,"Wear")
    wire(arm,rain,"Packed")
    wire(path,rain,"Path")
    dry=wire(shade,wire(base,n("Multiply",-471,-712),"A"),"B")
    stain=wire(rain,n("LinearInterpolate",-434,-927,const_a=1.,const_b=.48),"Alpha")
    output(wire(stain,wire(dry,n("Multiply",-207,-712),"A"),"B"),P.MP_BASE_COLOR)
    relief=wire(detail,n("LinearInterpolate",-416,-369),"A")
    wire(n("Constant3Vector",-868,-293,constant=u.LinearColor(0.,0.,1.,1.)),relief,"B")
    wire(wire(rain,n("Multiply",-682,-161,const_b=.74),"A"),relief,"Alpha")
    output(wire(relief,n("Normalize",-196,-340)),P.MP_NORMAL)
    paving=wire(path,n("LinearInterpolate",-724,408,const_a=.68,const_b=.30),"Alpha")
    dry_rough=wire(paving,n("LinearInterpolate",-454,336,const_b=.90),"A")
    finish=wire(arm,n("ComponentMask",-674,207,r=False,g=True,b=False,a=False))
    wire(finish,dry_rough,"Alpha")
    wet=wire(dry_rough,n("LinearInterpolate",-206,271,const_b=.155),"A")
    output(wire(rain,wet,"Alpha"),P.MP_ROUGHNESS)
    output(wire(arm,n("ComponentMask",-284,554,r=True,g=False,b=False,a=False)),P.MP_AMBIENT_OCCLUSION)
    output(wire(path,n("LinearInterpolate",-301,771,const_a=.26,const_b=.43),"Alpha"),P.MP_SPECULAR)
    return save(m)


def fairground_enamel(town):
    # Only replace the flat swatches. Reuse the site's Metal Plate 02
    # scan under the paint and its exposed areas. UV0 turns with each car.
    m,n=graph("M_FairgroundEnamel")
    st=u.MaterialSamplerType
    def read(suffix,kind,y):
        tex=L.load_asset(FOLDER+"/Rail/metal_plate_02"+suffix)
        if not tex:raise RuntimeError("Missing metal plate scan")
        return n("TextureSample",-1620,y,texture=tex,sampler_type=kind)
    base=read("",st.SAMPLERTYPE_COLOR,-450)
    arm=read("-arm",st.SAMPLERTYPE_MASKS,154)
    detail=read("-n",st.SAMPLERTYPE_NORMAL,672)
    channel=wire(arm,n("ComponentMask",-1326,138,r=False,g=True,b=False,a=False))
    pigment=n("VectorParameter",-1059,-766,parameter_name="Pigment",default_value=u.LinearColor(.42,.32,.13,1))
    shade=wire(base,n("Multiply",-1180,-354,const_b=4.7),"A","RGB")
    shade=wire(shade,n("Add",-885,-312,const_b=.38),"A")
    color=wire(shade,n("Multiply",-560,-390),"A")
    wire(pigment,color,"B")
    chipped=wire(channel,n("LinearInterpolate",-841,111,const_a=.27,const_b=.045),"Alpha")
    surface=wire(color,n("LinearInterpolate",-257,-235),"A")
    wire(base,surface,"B","RGB")
    output(wire(chipped,surface,"Alpha"),P.MP_BASE_COLOR)
    output(wire(channel,n("LinearInterpolate",-460,234,const_a=.30,const_b=.78),"Alpha"),P.MP_ROUGHNESS)
    brushed=n("ScalarParameter",-811,432,parameter_name="Brass",default_value=.09)
    metal=wire(brushed,n("LinearInterpolate",-411,449,const_b=.81),"A")
    output(wire(chipped,metal,"Alpha"),P.MP_METALLIC)
    face=n("Constant3Vector",-1130,888,constant=u.LinearColor(0,0,1,1))
    normal=wire(face,n("LinearInterpolate",-708,791,const_alpha=.42),"A")
    output(wire(wire(detail,normal,"B","RGB"),n("Normalize",-393,774)),P.MP_NORMAL)
    output(wire(arm,n("ComponentMask",-691,1030,r=True,g=False,b=False,a=False)),P.MP_AMBIENT_OCCLUSION)
    save(m)
    tones={"p_teal":(.047,.18,.17),"p_cream":(.58,.46,.33),"p_green":(.07,.161,.085),
           "p_pink":(.34,.076,.078),"p_blue":(.036,.086,.19),"gold":(.48,.245,.059),
           "blue":(.029,.063,.137),"yellow":(.45,.204,.049)}
    instances={}
    for key in ("Roundabout","RideBase","FairWheel"):
        mesh=town[key]
        for index,slot in enumerate(mesh.get_editor_property("static_materials")):
            name=str(slot.get_editor_property("imported_material_slot_name")).lower()
            if name not in tones:continue
            if name not in instances:
                label="MI_Fairground_"+name
                path=FOLDER+"/"+label
                inst=L.load_asset(path) if L.does_asset_exist(path) else u.AssetToolsHelpers.get_asset_tools().create_asset(
                    label,FOLDER,u.MaterialInstanceConstant,u.MaterialInstanceConstantFactoryNew())
                E.set_material_instance_parent(inst,m)
                E.set_material_instance_vector_parameter_value(inst,"Pigment",u.LinearColor(*tones[name],1))
                E.set_material_instance_scalar_parameter_value(inst,"Brass",.64 if name=="gold" else .09)
                E.update_material_instance(inst)
                L.save_loaded_asset(inst,False)
                instances[name]=inst
            mesh.set_material(index,instances[name])
        L.save_loaded_asset(mesh,False)
    if set(instances)!=set(tones):raise RuntimeError("Missing enamel slots "+str(set(tones)-set(instances)))
