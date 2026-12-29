"""Material graphs for the north face. The weather follows the game clock."""
import unreal as u
from surfaces import E,L,P,FOLDER,graph,wire,output,save,ports,grade_source

def needles(mesh,key):
    # Preserve the alpha channel of the actual glTF needles at distance.
    # On these three atlases 81-95 percent of the texels are transparent.
    name="M_AlpineCanopy_"+key
    for index,slot in enumerate(mesh.get_editor_property("static_materials")):
        source=slot.get_editor_property("material_interface")
        if not source.get_name().endswith(("_needles","_twigs")) and source.get_name()!=name:
            continue
        m,n=graph(name)
        E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
        m.set_editor_property("blend_mode",u.BlendMode.BLEND_MASKED)
        m.set_editor_property("opacity_mask_clip_value",.34 if key=="Fir" else .29)
        m.set_editor_property("two_sided",True)
        m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE)
        prefix={"Fir":"snowy_spruce_needles","Snag":"dead_spruce_cards","SummitPine":"snowy_pine_needles"}[key]
        base="/Game/Imported/Summit/"+key+"/"+key+"/Textures/"+prefix
        color=L.load_asset(base+"_color" if key!="Snag" else base.rsplit("/",1)[0]+"/cards_color")
        bump=L.load_asset(base+"_normal")
        if not color or not bump:raise RuntimeError("Missing alpine branch textures for "+key)
        diffuse=n("TextureSample",-1280,-366,texture=color,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_COLOR)
        normal=n("TextureSample",-1280,182,texture=bump,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
        output(diffuse,P.MP_OPACITY_MASK,"A")
        output(diffuse,P.MP_BASE_COLOR,"RGB")
        output(wire(diffuse,n("Multiply",-646,-317,const_b=.27),"A","RGB"),P.MP_SUBSURFACE_COLOR)
        output(normal,P.MP_NORMAL,"RGB")
        output(n("Constant",-632,67,r=.82),P.MP_ROUGHNESS)
        output(n("Constant",-637,238,r=.19),P.MP_SPECULAR)
        mesh.set_material(index,save(m))
        return
    raise RuntimeError("No needle cutout found on "+key)

def import_slope(load,manifest,transfer,meshes):
    models={}
    for key,record in manifest["summit"].items():
        model=models[key]=load(transfer/record["file"],"/Game/Imported/Summit/"+key,u.StaticMesh)
        if key in ("CrevasseBridge","CloudBridge","CloudRail","CloudPier","RescueDish","WindSlab"):
            u.DAMapAuthor.use_surface_collision(model)
        elif key not in ("Alp","Fir","SummitPine","Snag","CloudLamp") and meshes.get_simple_collision_count(model)==0:
            if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
                raise RuntimeError("Missing trace shape for "+key)
        for slot in model.get_editor_property("static_materials"):
            grade_source(slot.get_editor_property("material_interface"),key)
        if key in ("Fir","Snag","SummitPine"):needles(model,key)
        L.save_loaded_asset(model,False)
    face=models["NorthFace"]=load(transfer/manifest["geometry"]["NorthFace"]["file"],
                                   "/Game/Imported/Summit/NorthFace",u.StaticMesh)
    detail=meshes.get_nanite_settings(face)
    if (detail.get_editor_property("fallback_target")!=u.NaniteFallbackTarget.PERCENT_TRIANGLES
        or detail.get_editor_property("fallback_percent_triangles")!=1.
        or detail.get_editor_property("fallback_relative_error")!=0.):
        detail.set_editor_property("fallback_target",u.NaniteFallbackTarget.PERCENT_TRIANGLES)
        detail.set_editor_property("fallback_percent_triangles",1.)
        detail.set_editor_property("fallback_relative_error",0.)
        meshes.set_nanite_settings(face,detail,True)
    u.DAMapAuthor.use_surface_collision(face)
    L.save_loaded_asset(face,False)
    return models

def cloudlight(skies):
    m,n=graph("M_NorthLight")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    direction=wire(n("CameraVectorWS",-1510,-50),n("Multiply",-1320,-50,const_b=-1.),"A")
    blends=n("LinearInterpolate",-424,40)
    # In these HDR files the median green between the horizon and 18°
    # elevation measures 0.641 and 0.855 respectively, in linear light.
    for i,(cube,gain) in enumerate(zip(skies,(10.9,5.14))):
        y=456*i-328
        sample=wire(direction,n("TextureSample",-1080,y,texture=cube,
                  sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR),"UVs")
        light=wire(sample,n("Multiply",-697,y,const_b=gain),"A","RGB")
        wire(light,blends,("A","B")[i])
    wire(n("ScalarParameter",-692,480,parameter_name="Squall",default_value=0.),blends,"Alpha")
    output(blends,P.MP_EMISSIVE_COLOR)
    return save(m)

def snow():
    m,n=graph("M_NorthFace")
    st=u.MaterialSamplerType
    pos=n("WorldPosition",-3320,1150)
    normal=wire(n("VertexNormalWS",-3300,1320),n("VertexInterpolator",-3080,1310))
    packed=n("Custom",-2660,931,description="Exposed rock, wind crust, packed snow",
        inputs=ports("Where","Up","Deposit"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT4,
        code="""float3 p=Where.xyz*.01;
float r=.32*cos(.46*p.y-.83*p.x)+.35*sin(.31*p.x+.61*p.y)+.21*sin(1.72*p.y+.42*p.x);
float facing=dot(Up.xyz, float3(-.63,.31,0.));
float stone=1.-smoothstep(.55,.85,abs(Up.z)+r*.105+facing*.065);
float cracks=smoothstep(55.,60.,p.x)*(1.-smoothstep(70.,75.,p.x))*(1.-smoothstep(8.,15.7,p.z));
float wind=saturate(Deposit.r*.75+r*.35+.1+.2*facing);
float pack=saturate(Deposit.g*.88+.09+.19*r);
return float4(wind,pack,stone,max(Deposit.b*.44,cracks*.83));""")
    wire(pos,packed,"Where")
    wire(normal,packed,"Up")
    wire(n("VertexColor",-3100,849),packed,"Deposit")
    wind,track,rock,blue=[wire(packed,n("ComponentMask",-2090,801+i*150,r=i==0,g=i==1,b=i==2,a=i==3)) for i in range(4)]
    coords=[n("TextureCoordinate",-3320+480*i,-1670,u_tiling=t,v_tiling=t) for i,t in enumerate((.97,.21,1.62))]
    vertical=n("Custom",-1830,-1610,inputs=ports("Where"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT2,
        code="""float3 p=Where.xyz*.01;
return float2(.19*p.x+.176*p.y+.065*sin(.52*p.z),p.z*.236+.028*sin(.88*p.y));""")
    coords.append(wire(pos,vertical,"Where"))
    def blend(a,b,amount,x,y):
        v=n("LinearInterpolate",x,y)
        for src,pin in ((a,"A"),(b,"B")):
            wire(src,v,pin,"RGB" if isinstance(src,u.MaterialExpressionTextureSample) else "")
        return wire(amount,v,"Alpha")
    def layer(suffix,kind,y):
        items=[]
        for i,folder in enumerate(("Drift/drift","Firn/wind","Snowprint/print","Basalt/rock")):
            path=FOLDER+"/"+folder+suffix
            tex=L.load_asset(path)
            if not tex:raise RuntimeError("Missing scan "+path)
            items.append(wire(coords[i],n("TextureSample",-3260+i*452,y,texture=tex,sampler_type=kind,
                        sampler_source=u.SamplerSourceMode.SSM_WRAP_WORLD_GROUP_SETTINGS),"UVs"))
        a,b,c,d=items
        snowpack=blend(blend(a,b,wind,-2170,y-141),c,track,-1810,y-129)
        return blend(snowpack,d,rock,-1406,y)
    color=layer("",st.SAMPLERTYPE_COLOR,-1100)
    bump=layer("-n",st.SAMPLERTYPE_NORMAL,-500)
    arm=layer("-arm",st.SAMPLERTYPE_MASKS,134)
    tint=blend(n("Constant3Vector",-1160,-1400,constant=u.LinearColor(.76,.8,.85,1)),
               n("Constant3Vector",-1170,-1206,constant=u.LinearColor(.19,.44,.56,1)),blue,-862,-1210)
    value=wire(color,n("Multiply",-445,-863),"A")
    wire(tint,value,"B")
    output(value,P.MP_BASE_COLOR)
    flat=n("Constant3Vector",-1036,-308,constant=u.LinearColor(0,0,1,1))
    grain=wire(flat,n("LinearInterpolate",-820,-356,const_alpha=.76),"A")
    wire(bump,grain,"B")
    output(wire(grain,n("Normalize",-417,-332)),P.MP_NORMAL)
    rough=wire(arm,n("ComponentMask",-1155,110,r=False,g=True,b=False,a=False))
    powder=wire(rough,n("LinearInterpolate",-885,115,const_a=.67,const_b=.94),"Alpha")
    output(blend(powder,n("Constant",-851,318,r=.33),blue,-422,219),P.MP_ROUGHNESS)
    ao=wire(arm,n("ComponentMask",-785,507,r=True,g=False,b=False,a=False))
    output(ao,P.MP_AMBIENT_OCCLUSION)
    output(n("Constant",-451,427,r=.29),P.MP_SPECULAR)
    return save(m)
