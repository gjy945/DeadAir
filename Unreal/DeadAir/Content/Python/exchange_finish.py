"""Level 0 finishes. Centimetre-scale scans, independent of the bay boundaries."""
import unreal as u
import hall
from strand_light import call, image, SC, SN, SM
from surfaces import E, L, P, FOLDER, graph, wire, output, save


def graph_for(key):
    m,n=graph("M_Exchange"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def scan(n,name,uv,y,sampler=SC):
    tex=L.load_asset(FOLDER+"/"+name)
    if not tex:raise RuntimeError("Missing exchange scan "+name)
    return image(n,-2260,y,tex,uv,sampler)


def finish(m,n,coat,normal,ao,spec):
    rgb=wire(coat,n("ComponentMask",-620,-500,r=True,g=True,b=True,a=False))
    rough=wire(coat,n("ComponentMask",-620,-252,r=False,g=False,b=False,a=True))
    output(rgb,P.MP_BASE_COLOR)
    output(rough,P.MP_ROUGHNESS)
    output(normal,P.MP_NORMAL)
    output(ao,P.MP_AMBIENT_OCCLUSION)
    output(n("Constant",-525,772,r=spec),P.MP_SPECULAR)
    return save(m)


def paper(lift):
    m,n=graph_for("Lift" if lift else "Paper")
    p=n("WorldPosition",-4312,-650)
    if lift:
        # Keep the print and skirting stain on the moving panel, even halfway up.
        delta=wire(n("ObjectPositionWS",-4320,-315),n("Subtract",-4010,-320),"A")
        wire(n("Constant3Vector",-4315,-92,constant=u.LinearColor(0,0,hall.HEIGHT/2,1)),delta,"B")
        p=wire(p,n("Subtract",-3700,-570),"A")
        wire(delta,p,"B")
    face=call(n,-3360,-970,2,"return float2(Pos.x+Pos.y,-Pos.z);",Pos=p)
    uv=call(n,-2985,-1060,2,"return Wall/float2(60.,67.);",Wall=face)
    aged=call(n,-2980,267,2,"return Wall/float2(271.,316.);",Wall=face)
    streak=call(n,-2980,806,2,"return Wall/float2(152.,406.)+float2(.21,.07);",Wall=face)
    base=scan(n,"Paper/Wallpaper6_2K-JPG_diffuse",uv,-1280)
    relief=scan(n,"Paper/Wallpaper6_2K-JPG_normal",uv,-902,SN)
    varnish=scan(n,"Paper/Wallpaper6_2K-JPG_specular",uv,-510,SM)
    glue=scan(n,"Sizing/decrepit_wallpaper",aged,-83)
    damp=scan(n,"PoolPlaster/damp",streak,368)
    grain=scan(n,"Wear/dirty_carpet-arm",aged,796,SM)
    coat=call(n,-1550,-906,4,"""
float print = smoothstep(.025,.43,Ink.r);
float fibre = saturate((SizeG-.067)*5.3);
float2 m = Wall/60.;
float joinDist = abs(frac(m.x+.5)-.5)*60.;
float aa = clamp(fwidth(Wall.x),.04,2.5);
float join = (1.-smoothstep(.02,.12+aa,joinDist))*.28/(.28+aa);
float salt = saturate(1.12-Haze*3.9);
float z = -Wall.y;
float rise = 12.+salt*48.+16.*(fibre-.5)+7.*(Pile-.5);
float tide = 1.-smoothstep(rise-4.,rise+2.,z);
float rim = 1.-smoothstep(.07,1.52,abs(z-rise));
float ceiling = smoothstep(278.+43.*fibre,337.,z)*salt;
float shade = 1.-.20*exp(-max(0.,z-10.)/9.)-.16*exp(-abs(336.-z)/7.);
float3 pigment = lerp(float3(.311,.244,.091),float3(.445,.363,.159),print);
pigment *= shade*(.84+.33*fibre)*(.957+.071*Pile)*(1.-.32*join);
pigment *= 1.-float3(.25,.29,.32)*(tide*.63+rim*.25+ceiling*.84);
return float4(pigment,clamp(.79+.105*fibre-.105*print-.17*Varnish-.065*tide,.57,.94));
""",Wall=face,Ink=(base,"RGB"),SizeG=(glue,"G"),Varnish=(varnish,"R"),Haze=(damp,"G"),Pile=(grain,"R"))
    normal=call(n,-1336,218,3,"""
float edge=frac(Wall.x/60.+.5)-.5;
float lip=sign(edge)*exp(-abs(edge)*224.)*saturate(1.-fwidth(Wall.x));
return normalize(float3(N.xy*.64+float2(lip*.12,0.),max(.60,N.z)));
""",Wall=face,N=(relief,"RGB"))
    ao=call(n,-1360,628,1,"return .83+.17*Fibre;",Fibre=(grain,"R"))
    return finish(m,n,coat,normal,ao,.32)


def perimeter():
    # Encode the real neighbouring partitions. A corridor spanning ten bays
    # must not acquire ten dark transverse joints. No screen-space mask.
    rows=[sum(1<<i for i,tile in enumerate(row) if tile=="#") for row in hall.playable_plan()]
    assert len(hall.PLAN[0])<32
    return "const uint walls[]={"+",".join(str(bits)+"u" for bits in rows)+"};\n"+"""
int2 cell=clamp(int2(floor(Pt.xy/240.+.5)),int2(1,1),int2(21,13));
float2 local=Pt.xy-float2(cell)*240.;
uint mid=walls[cell.y];
float4 closed=float4((mid>>(cell.x-1))&1u,(mid>>(cell.x+1))&1u,
                     (walls[cell.y-1]>>cell.x)&1u,(walls[cell.y+1]>>cell.x)&1u);
float4 dist=120.+float4(local,-local).xzyw+(1.-closed)*300.;
return min(min(dist.x,dist.y),min(dist.z,dist.w));
"""


def horizontal(ceiling):
    m,n=graph_for("Tile" if ceiling else "Pile")
    point=n("WorldPosition",-4225,-420)
    border=call(n,-3020,1330,1,perimeter(),Pt=point)
    uv=call(n,-3210,-1003,2,"return Pt.xy/360.;" if ceiling else
            "return float2(.96*Pt.x+.28*Pt.y,.96*Pt.y-.28*Pt.x)/137.;",Pt=point)
    wide=call(n,-3210,477,2,"return float2(Pt.x-.47*Pt.y,Pt.y+.47*Pt.x)/478.;",Pt=point)
    fine=call(n,-3210,79,2,"return Pt.xy/89.+float2(.25,.52);",Pt=point)
    atlas="Ceiling/OfficeCeiling001_4K-JPG" if ceiling else "Felt/Carpet016_2K-JPG"
    base=scan(n,atlas+"_Color",uv,-1340)
    normal=scan(n,atlas+"_NormalGL",uv,-961,SN)
    rough=scan(n,atlas+"_Roughness",uv,-580,SM)
    grain=scan(n,"Wear/dirty_carpet-arm",fine,-159,SM)
    fibres=scan(n,"Wear/dirty_carpet-n",fine,242,SN)
    wear=scan(n,"Wear/dirty_carpet",wide,661)
    coat=call(n,-1450,-800,4,"""
float stain=saturate((WearR-.008)*19.);
float fine=saturate((Marks.r-.34)*1.66);
float border=exp(-max(0.,Edge)/19.);
""" + ("""
float2 grid=abs(frac(Pt.xy/60.+.5)-.5)*60.;
float d=min(grid.x,grid.y);
float joint=1.-smoothstep(.65,2.1,d);
float ring=(1.-smoothstep(.01,.09,abs(stain-.243)));
float3 tint=float3(.51,.436,.238)*(.86+.18*stain+.054*fine);
tint*=1.-float3(.065,.087,.12)*ring*(1.-smoothstep(.21,.47,stain));
return float4(tint*Albedo*(1.-.16*joint-.18*border),.66+.24*Rough);
""" if ceiling else """
float3 dye=float3(.49,.42,.264);
float track=smoothstep(.092,.69,stain);
float3 pile=pow(max(Albedo,.001),float3(1.48,1.46,1.31))*dye;
pile*=(.78+.30*track)*(.795+.205*fine)*(1.-.21*border);
return float4(pile,clamp(.60+.14*Marks.g+.155*Rough+.065*track,.65,.965));
"""),Pt=point,Edge=border,Albedo=(base,"RGB"),Marks=(grain,"RGB"),WearR=(wear,"R"),Rough=(rough,"G"))
    bump=call(n,-1425,223,3,"return normalize(float3(N.xy*1.09+B.xy*"+
              (".16" if ceiling else ".43")+",max(.54,N.z)));",N=(normal,"RGB"),B=(fibres,"RGB"))
    occ=call(n,-1408,705,1,"return (.78+.22*AO)*(1.-.39*exp(-max(0.,Edge)/6.));",AO=(grain,"R"),Edge=border)
    return finish(m,n,coat,bump,occ,.27 if ceiling else .24)


def glass(lamp):
    m,n=graph_for("Tube")
    def texture(key,sampler,y):
        # Both parts use the same atlas. Reference the housing copy of
        # diffuse and normal so Interchange aliases do not stream twice.
        parent=lamp.get_material(int(key=="EmissiveTexture"))
        tex=E.get_material_instance_texture_parameter_value(parent,key)
        if not tex:raise RuntimeError("Missing lamp glass channel "+key)
        return n("TextureSample",-1450,y,texture=tex,sampler_type=sampler)
    base=texture("BaseColorTexture",SC,-548)
    normal=texture("NormalTexture",SN,-173)
    emit=texture("EmissiveTexture",SC,278)
    power=n("ScalarParameter",-1500,671,parameter_name="Mains",default_value=1.)
    light=call(n,-843,315,3,"return float3(21.6,21.,16.6)*Mask*Power;",Mask=(emit,"RGB"),Power=power)
    output(base,P.MP_BASE_COLOR,"RGB")
    output(normal,P.MP_NORMAL,"RGB")
    output(n("Constant",-616,11,r=.315),P.MP_ROUGHNESS)
    output(light,P.MP_EMISSIVE_COLOR)
    return save(m)


def enamel():
    # A folded channel and a rolled lip share the same scratched sheet, not
    # the orange phosphor of the tube or the varnish of the skirting board.
    m,n=graph_for("Enamel")
    p=n("WorldPosition",-3910,-210)
    uv=call(n,-3120,-832,2,"return (Pos.xy+float2(.59,.86)*Pos.z)/83.;",Pos=p)
    base=scan(n,"Rail/metal_plate_02",uv,-895)
    normal=scan(n,"Rail/metal_plate_02-n",uv,-441,SN)
    arm=scan(n,"Rail/metal_plate_02-arm",uv,55,SM)
    coat=call(n,-1450,-568,4,"""
float y=dot(Plate,float3(.28,.6,.12));
return float4(float3(.42,.39,.304)*(.61+.53*saturate(y*2.)),.43+.29*Mask.g);
""",Plate=(base,"RGB"),Mask=(arm,"RGB"))
    normal=call(n,-1505,88,3,"return normalize(float3(N.xy*.36,N.z));",N=(normal,"RGB"))
    ao=call(n,-1525,523,1,"return .64+.36*AO;",AO=(arm,"R"))
    output(n("Constant",-602,498,r=.14),P.MP_METALLIC)
    return finish(m,n,coat,normal,ao,.44)


def casing(mesh,handset):
    # Read each manufacturer's UVs directly. Imported plugin parents may
    # lack HISM shader permutations in a cooked game.
    m,n=graph_for("Receiver" if handset else "Housing")
    parent=mesh.get_material(0)
    def original(key,y,kind):
        tex=E.get_material_instance_texture_parameter_value(parent,key)
        if not tex:raise RuntimeError("Missing fitting scan "+key)
        return n("TextureSample",-2412,y,texture=tex,sampler_type=kind)
    base=original("BaseColorTexture",-1004,SC)
    normal=original("NormalTexture",-522,SN)
    orm=original("MetallicRoughnessTexture",9,u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
    coat=call(n,-1524,-710,4,"""
float v=dot(Dye,float3(.28,.6,.12));
return float4(float3(.019,.016,.014)+Dye*.074,.29+.24*Map.g+.038*v);
""" if handset else """
return float4(Dye*float3(.87,.84,.74),clamp(.16+Map.g*.67,.27,.81));
""",Dye=(base,"RGB"),Map=(orm,"RGB"))
    bump=call(n,-1436,214,3,"return normalize(float3(N.xy*.86,N.z));",N=(normal,"RGB"))
    ao=call(n,-1470,597,1,"return .42+.58*Mask;",Mask=(orm,"R"))
    if not handset:output(orm,P.MP_METALLIC,"B")
    return finish(m,n,coat,bump,ao,.37 if handset else .45)


def flex():
    m,n=graph_for("Flex")
    p=n("WorldPosition",-3960,-780)
    uv=call(n,-3237,-800,2,"return (Pos.xy+float2(.52,.81)*Pos.z)/29.;",Pos=p)
    micro=scan(n,"Wear/dirty_carpet-n",uv,-496,SN)
    wear=scan(n,"Wear/dirty_carpet-arm",uv,154,SM)
    coat=call(n,-1540,-710,4,"return float4(float3(.016,.014,.011)*(.75+.6*Mask.r),.33+.26*Mask.g);",Mask=(wear,"RGB"))
    normal=call(n,-1321,132,3,"return normalize(float3(.096*N.xy,N.z));",N=(micro,"RGB"))
    ao=call(n,-1454,588,1,"return .78+.22*Mask;",Mask=(wear,"R"))
    return finish(m,n,coat,normal,ao,.37)


def skirting():
    m,n=graph_for("Skirting")
    p=n("WorldPosition",-3818,-690)
    uv=call(n,-3220,-729,2,"return float2(Pos.x+Pos.y,-Pos.z)/float2(154.,92.);",Pos=p)
    oak=scan(n,"MapleDrum/wood",uv,-1094)
    normal=scan(n,"MapleDrum/wood-n",uv,-620,SN)
    arm=scan(n,"MapleDrum/wood-arm",uv,-187,SM)
    coat=call(n,-1451,-664,4,"""
float ridge=smoothstep(8.5,10.2,Pt.z);
float grit=1.-smoothstep(.08,1.6,Pt.z);
float3 timber=(float3(.044,.027,.016)+Wood*float3(.39,.29,.22));
timber*=1.+ridge*.47-grit*.22;
return float4(timber,.27+.31*Mask.g+.14*grit-.07*ridge);
""",Pt=p,Wood=(oak,"RGB"),Mask=(arm,"RGB"))
    bump=call(n,-1485,174,3,"return normalize(float3(N.xy*.38,N.z));",N=(normal,"RGB"))
    ao=call(n,-1467,622,1,"return .6+.4*Occlusion;",Occlusion=(arm,"R"))
    return finish(m,n,coat,bump,ao,.38)
