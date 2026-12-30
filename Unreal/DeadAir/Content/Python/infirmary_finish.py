"""Wear on the salt shaft and triage wing, using the imported CC0 scans."""
import unreal as u
import surfaces as s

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
    from scan_finish import build
    return build(key,label,load,LAYERS[key],STRENGTH[key],atlas=atlas,source=source,
                 local=key=="Flake",scale=168. if key=="Flake" else None,
                 grain_cm=118. if key in ("Flake","Brine") else 97.,
                 grain="Tread/stair_planks" if key in ("Flake","OakFlight","Pier") else "BayFloor/concrete_floor_worn_02",
                 specular=.205 if key in ("Chalk","Acoustic") else .405)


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
