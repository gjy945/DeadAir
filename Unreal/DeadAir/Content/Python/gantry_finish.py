"""Worn concrete, freight fittings and the two independent circuits in Level 1."""
import unreal as u
from exchange_finish import scan, finish
from strand_light import call, SC, SN, SM, HDR
from surfaces import E, P, graph, output, wire


def material(key):
    m,n=graph("M_Gantry"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def slab():
    m,n=material("Slab")
    p=n("WorldPosition",-4440,-235)
    uv=call(n,-3290,-1000,2,"return Pos.xy/486.;",Pos=p)
    big=call(n,-3250,630,2,"return float2(Pos.x*.84-Pos.y*.54,Pos.x*.54+Pos.y*.84)/1183.;",Pos=p)
    base=scan(n,"BayFloor/concrete_floor_worn_02",uv,-1310)
    normal=scan(n,"BayFloor/concrete_floor_worn_02-n",uv,-862,SN)
    arm=scan(n,"BayFloor/concrete_floor_worn_02-arm",uv,-400,SM)
    patches=scan(n,"PoolPlaster/damp",big,728)
    # Water sits in depressions near the trench, the leaky pump and the
    # unloading bay. Break the waterline with both fine and large scan detail.
    wet=call(n,-1720,522,1,"""
float trench=length(float2(max(abs(Pos.x-1800.)-1390.,0.),(Pos.y-1800.)*1.13));
float pump=length((Pos.xy-float2(791.,2350.))*float2(.83,1.37));
float sill=length((Pos.xy-float2(5140.,2080.))*float2(.63,1.09));
float d=min(pump,min(trench,sill))+(Stain.g-.29)*320.+(Stone.r-.24)*84.;
return 1.-smoothstep(80.,115.,d);
""",Pos=p,Stain=(patches,"RGB"),Stone=(base,"RGB"))
    coat=call(n,-936,-687,4,"""
float2 d=abs(Pos.xy-float2(2780.,2100.));
float curb=(1.-smoothstep(3.3,4.2,abs(d.y-111.)))*(1.-smoothstep(1995.,1998.,d.x));
float end=(1.-smoothstep(3.,3.8,abs(abs(Pos.x-4750.)-105.)))*(1.-smoothstep(142.,143.,d.y));
float ink=saturate(curb+end)*smoothstep(.08,.32,Stone.g)*smoothstep(.54,.84,Mask.g);
float3 colour=Stone*float3(.86,.91,.94)*(.71+.63*Stain.g);
colour=lerp(colour,float3(.51,.295,.082)*(.48+Stone.g),ink*.81);
float r=clamp(.11+.69*Mask.g-.082*ink,.37,.82);
return float4(colour*(1.-.51*Wet),lerp(r,.112+.108*Stone.g,Wet));
""",Pos=p,Stone=(base,"RGB"),Mask=(arm,"RGB"),Stain=(patches,"RGB"),Wet=wet)
    bump=call(n,-1020,151,3,"return normalize(float3(N.xy*lerp(.87,.064,Wet),N.z));",N=(normal,"RGB"),Wet=wet)
    ao=call(n,-1202,886,1,"return .36+.64*AO;",AO=(arm,"R"))
    return finish(m,n,coat,bump,ao,.45)


def shell(kind):
    m,n=material(kind)
    brick=kind=="Masonry"
    key="Masonry/brown_brick_02" if brick else "Poured/concrete"
    p=n("WorldPosition",-4340,-188)
    # Both sides of every corner meet at the same course. Slab undersides
    # have a planar projection, including the pieces instanced by the importer.
    direction=wire(n("VertexNormalWS",-4270,-530),n("VertexInterpolator",-3850,-530))
    uv=call(n,-3147,-860,2,"""
float2 wall=float2(Pos.x+Pos.y,-Pos.z);
return lerp(wall,Pos.xy,step(.72,abs(Dir.z)))/"""+("184.;" if brick else "378.;"),Pos=p,Dir=direction)
    leak=call(n,-3110,490,2,"return float2(Pos.x+Pos.y*.92,-Pos.z+.18*Pos.y)/float2(425.,960.);",Pos=p)
    base=scan(n,key,uv,-1238)
    normal=scan(n,key+"-n",uv,-740,SN)
    arm=scan(n,key+"-arm",uv,-286,SM)
    patch=scan(n,"Oxide/flaking",leak,346)
    stain=scan(n,"PoolPlaster/damp",leak,795)
    coat=call(n,-1287,-922,4,("""
float y=dot(Dye,float3(.27,.61,.12));
float3 stone=lerp(Dye*.89,float3(.86,.87,.805)*(.13+.88*y),smoothstep(.057,.28,Flake.g)*.86);
""" if brick else """
float y=dot(Dye,float3(.27,.61,.12));
float3 stone=lerp(Dye,float3(.92,.96,.9)*y,.51)*1.08;
""")+"""
float chip=smoothstep(.026,.18,Flake.g+.24*(Dye.r-.27));
float belt=1.-smoothstep(143.,144.,Pos.z);
float stripe=1.-smoothstep(2.5,3.,abs(Pos.z-153.));
float damp=(1.-smoothstep(0.,76.,Pos.z-62.*(Runoff.r-.29)));
float3 paint=lerp(float3(.067,.135,.137),float3(.57,.364,.11),stripe);
float3 colour=lerp(stone,paint*(.54+1.19*y),chip*saturate(belt+stripe)*.95);
colour*=lerp(.72,1.17,saturate(1.7*Runoff.g))*(1.-.48*damp);
return float4(colour,clamp(.22+.66*Mask.g-.13*chip*belt-.14*damp,.34,.91));
""",Pos=p,Dye=(base,"RGB"),Flake=(patch,"RGB"),Runoff=(stain,"RGB"),Mask=(arm,"RGB"))
    bump=call(n,-1285,46,3,"return normalize(float3(N.xy*.76,N.z));",N=(normal,"RGB"))
    ao=call(n,-1219,519,1,"return .29+.71*AO;",AO=(arm,"R"))
    return finish(m,n,coat,bump,ao,.36)


def hardware(key):
    m,n=material(key)
    # Local projections keep scratches attached to a moving clamp.
    uv=n("TextureCoordinate",-3022,-466)
    base=scan(n,"Rail/metal_plate_02",uv,-1020)
    normal=scan(n,"Rail/metal_plate_02-n",uv,-492,SN)
    arm=scan(n,"Rail/metal_plate_02-arm",uv,-40,SM)
    coat=call(n,-1425,-706,4,"""
float y=dot(Plate,float3(.28,.6,.12));
float wear=.43+.57*smoothstep(.08,.29,y+.185*Mask.b);
return float4(lerp(Plate*.43,float3(.83,.416,.066)*(.49+.91*y),wear),.23+.55*Mask.g);
""" if key=="Mark" else """
float y=dot(Plate,float3(.28,.6,.12));
return float4(float3(.064,.076,.078)*(.48+2.29*y),.17+.59*Mask.g);
""",Plate=(base,"RGB"),Mask=(arm,"RGB"))
    if key in ("Signal","Glass"):
        if key=="Signal":
            state=n("ScalarParameter",-2227,649,parameter_name="Tolerance",default_value=0.)
            lit=call(n,-1190,777,3,"""
float3 light=State<.5?float3(.49,.038,.006):State<1.5?float3(.18,4.75,1.17):float3(.024,.37,.23);
return light*(.56+.86*Plate.g);
""",State=state,Plate=(base,"RGB"))
        else:
            lit=call(n,-1256,728,3,"return float3(1.95,.67,.081)*(.59+.72*Plate.g);",Plate=(base,"RGB"))
        output(lit,P.MP_EMISSIVE_COLOR)
    else:output(n("Constant",-702,512,r=.22 if key=="Mark" else .54),P.MP_METALLIC)
    bump=call(n,-1350,50,3,"return normalize(float3(N.xy*.42,N.z));",N=(normal,"RGB"))
    ao=call(n,-1324,406,1,"return .45+.55*AO;",AO=(arm,"R"))
    return finish(m,n,coat,bump,ao,.43)


def original(key,mesh):
    m,n=material(key)
    parent=mesh.get_material(0)
    uv=n("TextureCoordinate",-3048,-677,coordinate_index=0)
    def sample(name,y,sampler):
        tex=E.get_material_instance_texture_parameter_value(parent,name+"Texture")
        if not tex:raise RuntimeError("Missing gantry channel "+key+"/"+name)
        return wire(uv,n("TextureSample",-2303,y,texture=tex,sampler_type=sampler),"UVs")
    base=sample("BaseColor",-1170,SC)
    normal=sample("Normal",-658,SN)
    arm=sample("MetallicRoughness",-112,HDR)
    if key in ("Lamp","Work","Shade"):
        mask=sample("Emissive",473,SC)
        power=n("ScalarParameter",-2150,895,parameter_name="Ballast",default_value=1.)
        tint={"Lamp":"7.4,7.7,6.8","Work":"9.6,4.8,1.55","Shade":"2.3,.88,.16"}[key]
        light=call(n,-1144,694,3,"return float3("+tint+")*Mask*Power;",Mask=(mask,"RGB"),Power=power)
        output(light,P.MP_EMISSIVE_COLOR)
    if key=="Shutter":
        # The old finish survives on the drum. Darken the edges of each
        # stamped fold with dirt sampled from the original steel sheets.
        coat=call(n,-1306,-736,4,"""
float u=UV.x;
float sheet=step(.247,UV.y)*(1.-step(.784,u));
float seam=1.-smoothstep(.012,.091,abs(frac((u-.001)*42./.781+.5)-.5));
float3 metal=pow(max(Dye,.001),1.48)*float3(.44,.57,.61);
metal*=1.-.41*seam*sheet;
return float4(metal,.26+.48*Mask.g);
""",UV=uv,Dye=(base,"RGB"),Mask=(arm,"RGB"))
    elif key=="Freight":
        coat=call(n,-1305,-732,4,"""
float3 boards=pow(max(Dye,.002),1.08)*float3(1.19,1.03,.87);
return float4(boards,clamp(.18+.74*Mask.g,.35,.89));
""",Dye=(base,"RGB"),Mask=(arm,"RGB"))
    else:
        coat=call(n,-1295,-731,4,"return float4(Dye*.74,clamp(.12+.79*Mask.g,.235,.92));",
                  Dye=(base,"RGB"),Mask=(arm,"RGB"))
    output(arm,P.MP_METALLIC,"B")
    ao=call(n,-1276,297,1,"return .34+.66*AO;",AO=(arm,"R"))
    bump=call(n,-1214,-114,3,"return normalize(N);",N=(normal,"RGB"))
    return finish(m,n,coat,bump,ao,.44)


def build(meshes):
    slab()
    for key in ("Concrete","Masonry"):shell(key)
    for key in ("Steel","Mark","Signal","Glass"):hardware(key)
    for key,name in (("Lamp","Pendant"),("Work","Pendant"),("Shade","Refuge"),("Shutter","Shutter"),("Freight","Freight")):
        original(key,meshes[name])
