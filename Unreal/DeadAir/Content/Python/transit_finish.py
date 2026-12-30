"""Level 11 and 34. Worn route paint, rainwater, glazed stone and brake dust."""
import unreal as u
import surfaces as s
from scan_finish import build


# Albedo, roughness and relief all follow the underlying photographed grain.
# The same pressure chart shares two paint colours with the crosswalk. Keep
# the mark at eye level legible and apply tire scuffing at road level only.
def markings(pigment):
    return """
float traffic = 1.-smoothstep(14.,28.,abs(P.z));
float chipped = smoothstep(.24,.61,.51*Patch + .27*ORM.r + .22*Wear);
float coat = lerp(.91,.15+.78*chipped,traffic);
float3 binder = """+pigment+"""*(.65+.30*Patch);
return float4(lerp(Diffuse*float3(.59,.62,.67),binder,coat),.38+.23*ORM.g+.16*(1.-chipped));
"""


# Each tuple is (centimetres for object projection, normal strengths,
# metallic response, scan-based colour and roughness).
LAYERS={
"TransitRed":(33.,(.15,.026),.032,"""
float scuff=smoothstep(.35,.75,.32*Wear+.46*ORM.g+.22*Patch);
float contact=1.-smoothstep(1.2,4.3,length(P.xz));
float3 paint=float3(.53,.034,.019)*(.69+.65*grey+.19*Patch);
return float4(lerp(paint,paint*float3(1.29,1.65,1.57),scuff*.68),
              .37+.22*ORM.g+.095*scuff-.123*contact);"""),
"TransitBody":(174.,(.115,.041),.065,"""
float dust = saturate(.42*(1.-Patch)+.58*(1.-Wear)+.24*saturate(-P.z/130.));
float flake = (1.-smoothstep(.08,.32,grey))*.25+.10*(1.-ORM.r);
float3 enamel = float3(.066,.160,.158)*(.82+.26*Patch+.32*grey);
return float4(lerp(enamel,Diffuse*float3(.32,.26,.18),flake)*lerp(1.03,.63,dust),
              .21+.21*dust+.14*ORM.g);"""),
"TransitSeat":(59.,(.49,.043),0.,"""
float worn = smoothstep(.17,.82,.62*Patch+.38*Wear);
float3 textile = float3(.032,.091,.105)*(.73+1.86*grey);
return float4(lerp(textile,textile*float3(1.86,1.50,1.43),worn),.58+.23*ORM.g+.10*Wear);"""),
"TransitFloor":(132.,(.39,.095),0.,"""
float trodden = saturate(.67*(1.-Patch)+.33*(1.-Wear));
float3 rubber = (.13+.42*grey)*float3(.222,.237,.216);
return float4(rubber*lerp(1.17,.65,trodden),.39+.24*ORM.g+.16*(1.-trodden));"""),
"TransitHandle":(88.,(.24,.039),.18,"""
float grip = smoothstep(.12,.62,.63*Wear+.37*Patch);
return float4(lerp(float3(.138,.127,.108),float3(.59,.31,.066),grip)*(.67+.67*grey),
              .24+.19*ORM.g+.10*grip);"""),
"TransitAlloy":(87.,(.36,.051),.63,"""
float3 metal = float3(.071,.079,.076)*(.78+.86*grey);
return float4(metal*lerp(.76,1.06,Patch),.27+.25*ORM.g+.14*Wear);"""),
"TransitIvory":(256.,(.38,.115),0.,markings("float3(.69,.66,.565)")),
"TransitOchre":(256.,(.38,.115),0.,markings("float3(.74,.415,.055)")),
"Crossing":(None,(.78,.13),0.,"""
float x=abs(P.x);
float stripe = min(abs(x-556.),abs(x-222.));
float rubber = (1.-smoothstep(2.,36.,abs(stripe-71.)))*(.19+.76*Patch);
float gutter = (1.-smoothstep(10.,114.,abs(x-800.)))*.64;
float rain = smoothstep(.34,.92,.66*(1.-Patch)+.34*(1.-Wear)+gutter);
float3 tar = Diffuse*float3(.47,.50,.535)*lerp(.77,1.15,Patch);
return float4(tar*(1.-.31*rubber-.36*rain),lerp(.42+.31*ORM.g-.13*rubber,.19+.22*Wear,rain));"""),
"Sidewalk":(None,(.77,.087),0.,"""
float cracks = (1.-ORM.r);
float pooling = smoothstep(.38,.82,.62*(1.-Patch)+.32*(1.-Wear)+.31*cracks);
float3 slab = lerp(Diffuse,grey.xxx,.34)*float3(.64,.67,.64);
return float4(slab*lerp(.76,1.13,Patch)*lerp(1.,.57,pooling),
              lerp(.42+.28*ORM.g,.22+.12*Wear,pooling));"""),
"PumpScreed":(None,(.61,.086),0.,"""
float seep = 1.-smoothstep(35.,314.,length(P.xy-float2(5450.,8800.)));
float damp = smoothstep(.35,.81,.62*(1.-Patch)+.38*(1.-Wear)+.40*seep);
float3 cement = Diffuse*float3(.54,.61,.614)*lerp(.75,1.13,Patch);
return float4(cement*lerp(1.,.55,damp),lerp(.48+.28*ORM.g,.148+.16*Wear,damp));"""),
"PumpBrick":(None,(.78,.12),0.,"""
float height = P.z+207.;
float damp = saturate(1.-smoothstep(13.,128.,height-55.*Patch)+.24*(1.-Wear));
float3 brick = lerp(Diffuse,grey.xxx,.42)*float3(.70,.62,.54);
return float4(brick*lerp(float3(1.,1.,1.),float3(.39,.52,.473),damp),
              lerp(.54+.26*ORM.g,.26+.24*Wear,damp));"""),
"Interceptor":(None,(.82,.114),0.,"""
float tide = 1.-smoothstep(10.,98.,P.z-51.*Patch);
float stains = saturate(.55*(1.-Patch)+.37*(1.-Wear)+.25*tide);
float mortar = smoothstep(.056,.39,grey);
float3 brick = lerp(Diffuse,grey.xxx,.34)*float3(.66,.65,.592);
brick*=lerp(1.,.28+.21*Patch,mortar)*lerp(1.28,.60,stains);
float wet = saturate(tide*.73+.52*stains);
return float4(brick*lerp(float3(1.,.98,.91),float3(.63,.79,.72),wet),
              lerp(.41+.28*ORM.g,.147+.21*Wear,wet));"""),
"DrainStone":(None,(.72,.096),0.,"""
float pool = smoothstep(.14,.77,.50*(1.-Patch)+.40*(1.-Wear)+.23*(1.-ORM.r));
float3 stone = lerp(Diffuse,grey.xxx,.34)*float3(.55,.52,.485);
return float4(stone*lerp(1.11,.51,pool),lerp(.38+.28*ORM.g,.13+.13*Wear,pool));"""),
"BlackSilt":(None,(.50,.072),0.,"""
float3 silt=Diffuse*float3(.31,.385,.305);
return float4(silt*lerp(.71,1.14,Patch),.205+.21*ORM.g+.16*Wear);""")
}


def apply(scans,instances,vaults,repair,load):
    if scans.keys()!=LAYERS.keys():
        raise RuntimeError("Transit finish registration incomplete")
    materials={}
    for key,base in scans.items():
        label="M_"+key
        if repair:
            scale,strength,metal,code=LAYERS[key]
            build(key,label,load,code,strength,atlas=base,scale=scale,metal=metal,
                  local=key.startswith("Transit") and key not in ("TransitIvory","TransitOchre"),
                  stain_cm=267. if scale else 519.,grain_cm=86. if scale else 153.)
        mat=materials[key]=load("Imported/Surfaces/"+label)
        for pin in (s.P.MP_NORMAL,s.P.MP_ROUGHNESS,s.P.MP_BASE_COLOR,s.P.MP_METALLIC,s.P.MP_AMBIENT_OCCLUSION):
            if not s.E.get_material_property_input_node(mat,pin):
                raise RuntimeError(f"Disconnected {label} output {pin}")
        u.log(f"TransitMaterials {key} {label} PASS")
    for key,path in instances:
        inst=load(path)
        if repair:
            s.E.set_material_instance_parent(inst,materials[key])
            s.E.update_material_instance(inst)
            s.L.save_loaded_asset(inst,False)
        if inst.get_editor_property("parent")!=materials[key]:
            raise RuntimeError(f"Wrong parent on {path}")
        repeat=s.E.get_material_instance_vector_parameter_value(inst,"RepeatUV")
        if repeat.r<=0. or repeat.g<=0.:
            raise RuntimeError(f"Lost UV repeat on {path}")
        u.log(f"TransitInstance {path.split('/')[-1]} {key} PASS")
    # Do not change the brick master shared with the high garden and Level 7.
    for path in vaults:
        model=load(path)
        slots={"WetArc":"Interceptor","DrainStone":"DrainStone","BlackSilt":"BlackSilt"}
        for i,slot in enumerate(model.get_editor_property("static_materials")):
            name=str(slot.get_editor_property("material_slot_name"))
            if name not in slots:continue
            desired=materials[slots.pop(name)]
            if repair:model.set_material(i,desired)
            if model.get_material(i)!=desired:
                raise RuntimeError(f"Wrong lining {path} {i}")
        if slots:raise RuntimeError(f"Missing channel surfaces on {path}: {slots}")
        if repair:s.L.save_loaded_asset(model,False)
        u.log(f"TransitVault {model.get_name()} PASS")
