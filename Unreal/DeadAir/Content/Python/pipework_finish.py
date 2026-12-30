"""Finish the haulage room and photographic lab with their measured scans."""
import unreal as u
import surfaces as s
from scan_finish import build

# Separate the high contacts from dust on protected edges. Do not bake an
# artificial highlight into the albedo: fluorescent reflections move with view.
TRACK="""
float travel=smoothstep(1770.,2310.,P.x)*(1.-smoothstep(6820.,7315.,P.x));
float wheels=abs(abs(P.y-20.)-61.);
float runs=(1.-smoothstep(3.,18.+23.*Patch,wheels))*travel;
float drip=smoothstep(.18,.63,.6*(1.-Patch)+.26*(1.-ORM.r)+.22*(1.-Wear));
float oil=saturate(runs*(.41+.52*drip)+drip*.54);
float3 base=Diffuse*float3(.575,.62,.632)*lerp(.82,1.12,Patch);
return float4(base*lerp(float3(1.,1.,1.),float3(.49,.43,.34),oil),
    lerp(.36+.28*ORM.g+.145*Wear,.145+.064*Wear,oil));"""

WASH="""
float floorZ=240.*saturate((5100.-P.x)/2800.);
float low=1.-smoothstep(5.,119.+77.*Patch,P.z-floorZ);
float dirt=saturate(.31*(1.-ORM.r)+.37*(1.-Patch)+low*(.26+.34*Wear));
float3 wall=Diffuse*float3(.635,.648,.62);
return float4(wall*lerp(float3(1.15,1.115,1.12),float3(.41,.343,.281),dirt),
              .56+.23*ORM.g+.075*Wear-.20*low*Patch);"""

ENAMEL="""
float oxide=smoothstep(.03,.234,Diffuse.r-Diffuse.b+.084*(1.-Patch));
float3 metal=lerp(float3(.103,.129,.119),float3(.306,.316,.247),saturate(grey*1.7));
float3 seam=Diffuse*float3(.445,.295,.187);
return float4(lerp(metal,seam,oxide)*(.72+.36*Patch+.09*Wear),
              .26+.19*ORM.g+.127*Wear+.20*oxide);"""

# Trolley and switch housings translate. Sample the secondary marks around
# each object's centre, keeping patina attached when the lamp returns.
SHIELD="""
float chipped=smoothstep(.10,.315,.32*Diffuse.r-.31*Diffuse.b+.18*(1.-Patch)+.075*(1.-Wear));
float3 primer=float3(.105,.147,.108)*(.67+1.2*grey);
float3 exposed=Diffuse*float3(.45,.31,.193);
return float4(lerp(primer,exposed,chipped),.32+.20*ORM.g+.12*Wear+.123*chipped);"""

LAYERS={
    # normal strength, fine relief, metal, grain span in cm, colour / roughness
    "OiledTrack":(.47,.098,0.,113.,TRACK),
    "SteamWash":(.55,.126,0.,98.,WASH),
    "PipeEnamel":(.47,.079,.195,81.,ENAMEL),
    "TrolleyShield":(.48,.082,.18,75.,SHIELD),
    "Railhead":(.31,.05,.78,61.,"""
float contact=1.-smoothstep(1.1,3.75,abs(abs(P.y-20.)-61.));
float3 steel=lerp(Diffuse*float3(.302,.224,.151),float3(.332,.321,.298)*(.69+.47*Patch),contact);
return float4(steel,lerp(.45+.19*ORM.g,.187+.127*Wear,contact));"""),
    "SteelWalk":(.54,.096,.57,75.,"""
float boots=1.-smoothstep(42.,152.,abs(P.y+521.));
float scuff=saturate(boots*(.58+.45*Patch)+.2*(1.-Wear));
return float4(Diffuse*float3(.56,.594,.592)*(.77+.58*scuff),
              .295+.216*ORM.g+.135*Wear-.177*scuff);"""),
    "ReturnGate":(.51,.061,.36,71.,"""
float bloom=saturate(.57*Patch+.43*Wear);
return float4(Diffuse*float3(.461,.498,.517)*(.72+.48*bloom),.285+.246*ORM.g+.175*bloom);"""),
    "OfficePile":(.46,.18,0.,61.,"""
float aisle=(1.-smoothstep(55.,235.,abs(P.y+22.)))*smoothstep(-480.,420.,P.x);
float crushed=saturate(.18*(1.-ORM.r)+.26*Patch+aisle*(.37+.26*Wear));
float3 cloth=lerp(Diffuse,grey.xxx,.39)*float3(.396,.49,.478);
float3 worn=lerp(cloth,cloth*float3(1.42,1.38,1.31),crushed);
return float4(worn*(.74+.51*Patch+.13*Wear),.66+.17*ORM.g+.09*Wear-.105*crushed);"""),
    "LightWell":(.395,.075,0.,106.,"""
float edge=min(abs(frac((P.x+600.)/124.+.5)-.5),abs(frac((P.y+1984.)/124.+.5)-.5));
float frame=1.-smoothstep(.005,.041,edge);
float tide=smoothstep(.44,.76,.42*(1.-Patch)+.28*(1.-ORM.r)+.30*Wear);
float3 paper=Diffuse*float3(.595,.654,.706)*lerp(1.,.765,frame);
return float4(paper*lerp(float3(1.,1.,1.),float3(.67,.538,.381),tide),.652+.18*ORM.g+.065*Wear);"""),
    "DevelopingFloor":(.41,.051,0.,90.,"""
float stain=1.-smoothstep(38.,347.,abs(P.y+1850.));
float film=smoothstep(.28,.76,.46*(1.-Patch)+.24*(1.-Wear)+.30*stain);
float3 floorColour=lerp(Diffuse,grey.xxx,.225)*float3(.476,.578,.596);
return float4(floorColour*(1.03-.28*film)*(.86+.25*Patch),
              lerp(.265+.26*ORM.g+.13*Wear,.153+.063*ORM.g,film));"""),
    "WashRoomPaint":(.427,.088,0.,97.,"""
float skirting=1.-smoothstep(10.,57.+71.*Patch,P.z);
float ceiling=smoothstep(301.,351.,P.z);
float rub=1.-smoothstep(15.,48.,abs(P.z-98.));
float soil=saturate(.14*(1.-Wear)+.26*(1.-Patch)+.45*skirting+.245*ceiling+.105*rub*(1.-Patch));
float3 emulsion=Diffuse*float3(.76,.795,.789);
return float4(emulsion*lerp(float3(1.11,1.1,1.09),float3(.41,.368,.29),soil),
              .48+.24*ORM.g+.092*Wear-.115*rub);"""),
    "RegistryPost":(.52,.087,0.,103.,"""
float kicked=(1.-smoothstep(8.,82.,P.z))*(1.-Patch);
float3 plaster=Diffuse*float3(.66,.685,.687);
return float4(plaster*(.79+.326*Patch-.36*kicked),.52+.197*ORM.g+.087*Wear-.153*kicked);"""),
}


def apply(scans,instances,repair,load,*,layers=LAYERS,chapter="Pipework"):
    if scans.keys()!=layers.keys():
        raise RuntimeError(f"{chapter} finish register incomplete")
    materials={}
    for key,(base,_) in scans.items():
        label="M_"+key
        if repair:
            normal,micro,metal,grain,body=layers[key]
            build(key,label,load,body,(normal,micro),atlas=base,metal=metal,grain_cm=grain,
                  stain_cm=372. if metal else 563.,local=key in ("ReturnGate","TrolleyShield"),
                  grain="Wear/dirty_carpet" if key=="OfficePile" else "BayFloor/concrete_floor_worn_02")
        mat=materials[key]=load("Imported/Surfaces/"+label)
        for pin in (s.P.MP_NORMAL,s.P.MP_BASE_COLOR,s.P.MP_ROUGHNESS,s.P.MP_METALLIC,s.P.MP_AMBIENT_OCCLUSION):
            if not s.E.get_material_property_input_node(mat,pin):
                raise RuntimeError(f"Missing {label} output {pin}")
        u.log(f"{chapter}Materials {label} PASS")
    for key,path in instances:
        inst=load(path)
        size=s.E.get_material_instance_vector_parameter_value(inst,"RepeatUV")
        if repair:
            s.E.set_material_instance_parent(inst,materials[key])
            s.E.update_material_instance(inst)
            s.L.save_loaded_asset(inst,False)
        if inst.get_editor_property("parent")!=materials[key]:
            raise RuntimeError(f"Wrong parent on {path}")
        repeat=s.E.get_material_instance_vector_parameter_value(inst,"RepeatUV")
        if repeat.r<=0. or repeat.g<=0. or (size.r,size.g)!=(repeat.r,repeat.g):
            raise RuntimeError(f"Changed scale on {path}")
        u.log(f"{chapter}Instance {path.split('/')[-1]} {key} PASS")
