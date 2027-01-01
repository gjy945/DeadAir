"""Level 6. Keep the atlas on the original bunker and the pads on the headphones."""
import unreal as u
import echo_map
from surfaces import E,P,graph,wire,output,save
from strand_light import call
from stillness import trio
from shore_finish import finish

# Two scans per surface at independent frequencies. The metal door and
# headband use mesh coordinates, so the grain follows the swinging mesh.
LAYERS={"Plank":("Board","Dust"),"Sill":("Screed","Wear"),"Plate":("Blue","Flake"),
        "Tunnel":("Dust","Mat"),"Steel":("Lacquer","Stipple"),"Phones":("Leather","Mat")}
LINING={"SmokePaint":"Plank","Poured":"Plank","Apron":"Sill","Rail":"Plate","Oxide":"Plate"}


def finish_room(scans,label,load):
    m,n=graph("M_Quiet"+label)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    rig=label in ("Phones","Steel","Tunnel")
    if rig:
        mat=load("Imported/Echo/HushPhones/HushPhones/Materials/headphones" if label=="Phones" else
                 "Imported/Echo/HushTube/HushTube/Materials/bunker_main")
        def atlas(key,sampler,y):
            tex=E.get_material_instance_texture_parameter_value(mat,key)
            if not tex:raise RuntimeError(label+" missing "+key)
            return n("TextureSample",-3140,y,texture=tex,sampler_type=sampler),"RGB"
        st=u.MaterialSamplerType
        colour=atlas("BaseColorTexture",st.SAMPLERTYPE_COLOR,-2188)
        normal=atlas("NormalTexture",st.SAMPLERTYPE_NORMAL,-1831)
        packed=atlas("MetallicRoughnessTexture",st.SAMPLERTYPE_LINEAR_COLOR,-1450)
        uv=n("TextureCoordinate",-4540,-863,u_tiling=5.2 if label=="Phones" else 9.4,
             v_tiling=5.2 if label=="Phones" else 9.4)
    else:
        pos=n("WorldPosition",-4980,-1240)
        face=wire(n("VertexNormalWS",-4950,-798),n("VertexInterpolator",-4640,-798))
        uv=call(n,-4180,-918,2,"""float3 v=abs(N);
return (v.z>.63?P.xy:float2(v.x>v.y?P.y:P.x,-P.z))/245.;""",P=pos,N=face)
    cut=call(n,-4140,627,2,"return A*1.513+float2(.274,.91);",A=uv)
    primary,secondary=LAYERS[label]
    d1,n1,o1=trio(n,scans,primary,uv,-3500,-974)
    d2,n2,o2=trio(n,scans,secondary,cut,-3500,333)
    if rig:
        # Retain the scuffs, printed controls, material changes and seams of
        # the source UV map. Add compression grain and surviving finish.
        detail=call(n,-2579,96,4,"""float c=dot(D,float3(.22,.7,.08));
float fibre=lerp(c,X.r,.27);
float pits=saturate((1.-O.r)*1.14+.39*(1.-B.r));
float r=clamp(.55*R.g+.14*B.g+.19*O.g+.09+.14*pits,.18,.87);
float v=clamp(.865+.46*fibre-.16*pits,.67,1.21);
return float4(lerp(C,C*float3(.93,.978,1.),.32)*v,r);""",
                    C=colour,D=d1,X=d2,O=o1,B=o2,R=packed)
        raised=call(n,-1712,182,3,"""float2 detail=U.xy*.22+V.xy*.13;
return normalize(float3(N.xy+detail,max(.32,N.z)));""",N=normal,U=n1,V=n2)
        occ=call(n,-1712,526,1,"return saturate(R.r*(.68+.32*O.r));",R=packed,O=o1)
        metal=call(n,-1712,885,1,"return saturate(.86*R.b);",R=packed)
    else:
        k=call(n,-2471,284,1,"return smoothstep(.14,.85,.93*(1.-O.r)+.23*X.g+.36*A.g);",A=o1,O=o2,X=d2)
        gain={"Plank":"float3(.63,.68,.71)","Sill":"float3(.88,.91,.94)","Plate":"float3(.57,.61,.64)"}[label]
        detail=call(n,-1672,-564,4,"""float3 base=lerp(D,X,.32*K);
float g=dot(base,float3(.2126,.7152,.0722));
return float4(lerp(base,g.xxx,.34)*"""+gain+""",clamp(.16+.57*A.g+.1*B.g+.09*K,.21,.89));""",
                    D=d1,X=d2,K=k,A=o1,B=o2)
        raised=call(n,-1467,125,3,"return normalize(float3(.74*N.xy+.34*H.xy*K,max(.48,N.z)));",N=n1,H=n2,K=k)
        occ=call(n,-1501,569,1,"return lerp(A.r,min(A.r,B.r),K*.74);",A=o1,B=o2,K=k)
        metal=n("Constant",-1699,940,r=.44 if label=="Plate" else 0.)
    output(metal,P.MP_METALLIC)
    finish(n,detail,raised,occ,.37)
    return save(m)


def apply(repair,scans,load):
    if repair:
        echo_map.receiver()
        for label in LAYERS:finish_room(scans,label,load)
    units={label:load("Imported/Surfaces/M_Quiet"+label) for label in LAYERS}
    aliases={item.get_name():label for label,item in units.items()}
    screen=load("Imported/Surfaces/M_EchoReturn")
    for key in ("Listen","Dark","Heel","Contact","Gain","Sweep"):
        if u.Name(key) not in E.get_scalar_parameter_names(screen):raise RuntimeError("Missing receive control "+key)
    for label,mat in units.items():
        for pin in (P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION):
            if not E.get_material_property_input_node(mat,pin):raise RuntimeError("Missing acoustic wall channel "+label)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L006"):raise RuntimeError("No recording booth")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    count=dict.fromkeys(LAYERS,0)
    for actor in actors.get_all_level_actors():
        for comp in actor.get_components_by_class(u.StaticMeshComponent):
            if not comp.static_mesh:continue
            mesh=comp.static_mesh.get_name()
            for index in range(comp.get_num_materials()):
                mat=comp.get_material(index)
                if not mat:continue
                name=mat.get_name()
                label=aliases.get(name)
                if name.startswith("MI_"):label=LINING.get(name.split("_")[1])
                if index==0 and mesh.startswith("Hush"):
                    label="Phones" if mesh=="HushPhones" else "Steel" if mesh in ("HushSteel","HushWheel") else "Tunnel"
                if not label:continue
                if repair:
                    actor.modify();comp.modify();comp.set_material(index,units[label])
                if comp.get_material(index)!=units[label]:raise RuntimeError("Stale booth finish "+label)
                count[label]+=1
    if not all(count.values()):raise RuntimeError("Missing acoustic surfaces "+str(count))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save recording booth")
    u.log("Quiet check PASS physical pickup, door, room and headphones "+str(count))
