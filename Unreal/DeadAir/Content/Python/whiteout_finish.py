"""Actual snow, exposed scree and rescue cloth. Projection in centimetres."""
import unreal as u
from surfaces import E,L,P,graph,wire,output,save
from strand_light import call,SC,SN,SM


def swatch(n,images,name,uv,x,y):
    def get(k,suffix,kind):
        node=n("TextureSample",x,y+369*k,texture=images[name+suffix],sampler_type=kind,
               sampler_source=u.SamplerSourceMode.SSM_WRAP_WORLD_GROUP_SETTINGS)
        return wire(uv,node,"UVs"),"RGB"
    return get(0,"Color",SC),get(1,"NormalDX",SN),get(2,"Masks",SM)


def snow(n,images,base,normal,rough,ao,position,rock,wind,track,blue):
    # The 80 m survey breaks up long views. Local crust and compacted
    # snow retain their photographed wavelength at the player's feet.
    groups=[]
    for i,(name,span,projection) in enumerate((
            ("Drift",202.,"float2(P.x*.891+P.y*.454,P.y*.891-P.x*.454)"),
            ("Scour",203.,"float2(P.x*.52-P.y*.855,P.x*.855+P.y*.52)"),
            ("Crust",196.,"P.xy+float2(.311,-.167)*P.z"),
            ("Basin",8000.,"P.xy"),
            ("Shale",183.,"P.xy+P.z*float2(-.51,.75)"))):
        height=4137+1230*i
        coord=call(n,-5721,height,2,"return "+projection+f"/{span};",P=position)
        groups.append(swatch(n,images,name,coord,-5110,height))
    mix=call(n,-2826,4920,4,"""float2 world=P.xy*.01;
float apron=max(Path,1.-smoothstep(1.3,4.9,length((world-float2(127.2,10.))*float2(.78,.69))));
float stone=smoothstep(.26,.82,Rock+.4*(Map.r-.37)+.074*sin(.56*world.y));
float lee=smoothstep(.25,.86,Wind+.38*(Map.g-.38)+.094*sin(.22*world.x+.37*world.y));
return float4(lee,saturate(.93*apron+.52*Blue),stone,saturate(.16+.91*Map.b));""",
        P=position,Map=groups[3][0],Rock=rock,Wind=wind,Path=track,Blue=blue)
    def args(slot):
        return dict(zip(("D","W","F","B","S"),(g[slot] for g in groups)))
    tint=call(n,-1589,4134,3,"""float3 powder=lerp(D,W,M.x);
float3 frost=lerp(powder,F*float3(1.06,1.086,1.114),M.y*.59);
float3 air=frost*(.878+.211*M.w)*float3(.944,.988,1.02);
float3 stone=S*float3(.892,.916,.93)+.075*B;
return lerp(C,lerp(air,stone,M.z),.55-.22*M.y);""",C=base,M=mix,**args(0))
    relief=call(n,-1512,4657,3,"""float3 detail=lerp(lerp(lerp(D,W,M.x),F,M.y),S,M.z);
return normalize(float3(A.xy+.773*detail.xy+B.xy*.18,max(.47,A.z)));""",A=normal,M=mix,**args(1))
    mask=call(n,-1501,5154,2,"""float3 pack=lerp(lerp(lerp(D,W,M.x),F,M.y),S,M.z);
float r=lerp(.575+.36*pack.g,.253+.382*F.g,M.y);
return float2(clamp(lerp(Base,r,.53)+.065*(B.g-.62),.216,.954),AO*(.64+.36*pack.r));""",
              AO=ao,Base=rough,M=mix,**args(2))
    return tint,relief,call(n,-475,5233,1,"return A.x;",A=mask),call(n,-499,5630,1,"return A.y;",A=mask)


def rock(images):
    m,n=graph("M_IcefallStone")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    pos=n("WorldPosition",-5900,154)
    up=wire(n("VertexNormalWS",-5900,564),n("VertexInterpolator",-5670,564))
    q=call(n,-4856,-963,2,"return float2(P.x+.28*P.y,P.z+.52*P.y)/203.;",P=pos)
    r=call(n,-4856,290,2,"return float2(P.y+.21*P.x,P.z-.37*P.x)/197.;",P=pos)
    v=call(n,-4856,1550,2,"return P.xy/234.;",P=pos)
    left=swatch(n,images,"Gneiss",q,-4060,-1360)
    right=swatch(n,images,"Strata",r,-4060,-90)
    cap=swatch(n,images,"Drift",v,-4060,1184)
    w=call(n,-2776,-439,2,"""float dust=.29*(D.r-.43)+.36*(R.g-.53)+.055*sin(P.z*.28+P.y*.051);
return float2(smoothstep(.33,.76,abs(U.x)),smoothstep(.49,.716,U.z+dust));""",
           U=up,D=cap[0],R=left[2],P=pos)
    def pins(i):return dict(L=left[i],R=right[i],D=cap[i],W=w)
    tone=call(n,-1512,-811,3,"""float3 mass=lerp(L,R*float3(.77,.85,.94),W.x);
return lerp(mass+float3(.013,.017,.022),D*float3(.91,.96,1.),W.y);""",**pins(0))
    grain=call(n,-1512,-241,3,"return normalize(lerp(lerp(L,R,W.x),D,W.y));",**pins(1))
    arm=call(n,-1512,460,3,"return lerp(lerp(L,R,W.x),D,W.y);",**pins(2))
    output(tone,P.MP_BASE_COLOR)
    output(grain,P.MP_NORMAL)
    output(call(n,-675,118,1,"return .34+.54*A.g;",A=arm),P.MP_ROUGHNESS)
    output(call(n,-675,508,1,"return .37+.63*A.r;",A=arm),P.MP_AMBIENT_OCCLUSION)
    output(n("Constant",-638,752,r=.303),P.MP_SPECULAR)
    return save(m)


def tent(images,source):
    m,n=graph("M_ExpeditionRed")
    m.set_editor_property("two_sided",True)
    # Keep stitched panels and normal folds from the licensed tent, adding
    # photographed warp and weft in UV space. Let rime settle on the crown.
    def atlas(key,sampler,y):
        tex=E.get_material_instance_texture_parameter_value(source,key)
        if not tex:raise RuntimeError("Flysheet atlas is incomplete "+key)
        return n("TextureSample",-3738,y,texture=tex,sampler_type=sampler),"RGB"
    a=atlas("BaseColorTexture",SC,-1363)
    b=atlas("NormalTexture",SN,-900)
    c=atlas("MetallicRoughnessTexture",u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR,-427)
    cloth=n("TextureCoordinate",-4523,391,u_tiling=14.8,v_tiling=14.8)
    dye,thread,stitch=swatch(n,images,"Ripstop",cloth,-3795,216)
    up=wire(n("VertexNormalWS",-4112,1475),n("VertexInterpolator",-3780,1475))
    pos=n("WorldPosition",-4080,1995)
    coord=call(n,-3502,1947,2,"return P.xy/193.;",P=pos)
    flakes=swatch(n,images,"Scour",coord,-2940,1890)
    ice=call(n,-2169,867,1,"""float lean=U.z-.15*U.x+.06*U.y;
return smoothstep(.879,1.045,lean+.42*(C.g-.56)+.35*(D.g-.5));""",U=up,C=flakes[0],D=stitch)
    value=call(n,-1390,-1281,3,"""float original=dot(A,float3(.26,.56,.18));
float wash=clamp(.65+original*2.5,.5,1.4);
float3 fabric=float3(.383,.044,.022)*wash*(.775+1.87*D.g);
float seam=smoothstep(.025,.088,original);
return lerp(lerp(A*.63,fabric,seam),F*float3(.903,.948,1.),I*.92);""",A=a,D=dye,I=ice,F=flakes[0])
    bump=call(n,-1372,-467,3,"""float3 fine=float3(B.xy+Y.xy*.41,max(.44,B.z));
return normalize(lerp(fine,N,I*.81));""",B=b,Y=thread,N=flakes[1],I=ice)
    output(value,P.MP_BASE_COLOR)
    output(bump,P.MP_NORMAL)
    output(call(n,-1364,116,1,"return lerp(.44+.235*A.g+.164*S.g,.67+.22*R.g,I);",A=c,S=stitch,I=ice,R=flakes[2]),P.MP_ROUGHNESS)
    output(call(n,-1364,572,1,"return (.58+.42*A.r)*(.69+.31*S.r);",A=c,S=stitch),P.MP_AMBIENT_OCCLUSION)
    output(n("Constant",-1049,983,r=.238),P.MP_SPECULAR)
    return save(m)
