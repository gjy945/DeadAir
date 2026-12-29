"""Wet limestone, alluvium and surface film in the Ninth Way."""
import unreal as u
from surfaces import E,L,P,graph,wire,output,save,grade_source
from strand_light import call,sample,image,SC,SN,SM

ROCK=("EchoVault","FreePitch","GravelBank","NinthWay","CalcareousGate")


def lime():
    m,n=graph("M_Speleothem")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    m.set_editor_property("tangent_space_normal",False)
    pos=n("WorldPosition",-3820,-163)
    normal=wire(n("VertexNormalWS",-3740,683),n("VertexInterpolator",-3450,683))
    weight=call(n,-2980,-1260,3,"float3 w=pow(abs(N),4.);return w/max(.001,w.x+w.y+w.z);",N=normal)
    tex=[]
    for i,plane in enumerate(("yz","xz","xy")):
        uv=call(n,-3020,-900+710*i,2,"float3 p=Pos.xyz*.01;return p."+plane+
                "*float2(.216,.242)+float2(.011*sin(.55*p.z+.30*p.x),.027*sin(.35*p.y+.28*p.x));",Pos=pos)
        tex.append([sample(n,-2580+259*j,-1020+637*i,"Fault/rock_face_03"+tail,uv,s)
                    for j,(tail,s) in enumerate((("",SC),("-n",SN),("-arm",SM)))])
    def blend(ch,y):
        return call(n,-1380,y,3,"return X*W.x+Y*W.y+Z*W.z;",W=weight,
                    X=(tex[0][ch],"RGB"),Y=(tex[1][ch],"RGB"),Z=(tex[2][ch],"RGB"))
    base,arm=blend(0,-1160),blend(2,163)
    uv=call(n,-3020,1050,2,"return Pos.xy*.0049+float2(.216,.073)*Pos.z*.001;",Pos=pos)
    macro=call(n,-3020,1460,2,"return float2(Pos.x+.82*Pos.z,Pos.y-.58*Pos.z)*.0013;",Pos=pos)
    gravel=sample(n,-2540,982,"Scree/shale",uv,SC)
    grains=sample(n,-2240,982,"Scree/shale-n",uv,SN)
    mud=sample(n,-2410,1390,"Washout/mud",macro,SC)
    moss=sample(n,-2090,1420,"GraveMoss/moss",macro,SC)
    mask=call(n,-1370,890,4,"""float3 p=Pos.xyz*.01;
float s=smoothstep(.57,.94,N.z);
float bed=p.z< -30. ? (-64.+7.6*step(130.,p.x)) : 0.;
float flow=sin(.33*p.y+.53*p.x-.34*p.z)+.36*sin(p.x*1.31+.82*p.z);
float stain=saturate(B.r*2.47+flow*.15);
float wet=saturate(.17+(.78-.71*stain)*(1.-smoothstep(-.29,1.95,p.z-bed))+.24*(1.-s));
float green=smoothstep(127.,155.,p.x)*saturate(.34+stain+flow*.28);
float ridge=smoothstep(71.,76.,p.x)*(1.-smoothstep(101.,105.,p.x))*
   (1.-smoothstep(.81,1.75,abs(p.y+5.7-1.39*sin((p.x-72.)*.285))));
return float4(s,wet,green,ridge);""",Pos=pos,N=normal,B=(mud,"RGB"))
    colour=call(n,-746,-835,3,"""float3 rock=C*float3(.93,.93,.89);
float3 sand=G*float3(.56,.59,.58);
float3 bed=lerp(sand,1.16*B,smoothstep(.32,.77,K.y));
float3 ground=lerp(rock,bed,K.x*.74);
ground=lerp(ground,lerp(ground*float3(.73,.89,.62),M,.65),K.z);
ground*=lerp(1.,.59,K.y);
return ground*(.89+.33*A.r)+K.w*(C*.43+G*.13);""",C=base,A=arm,G=(gravel,"RGB"),B=(mud,"RGB"),K=mask,M=(moss,"RGB"))
    bump=call(n,-728,-372,3,"""float3 tx=float3(0.,X.x,X.y);
float3 ty=float3(Y.x,0.,Y.y);
float3 tz=float3(Z.x,Z.y,0.);
float3 b=tx*W.x+ty*W.y+tz*W.z;
b=lerp(b,b*.69+float3(G.xy,0.)*.65,K.x);
return normalize(N+(b-dot(b,N)*N)*.84);""",X=(tex[0][1],"RGB"),Y=(tex[1][1],"RGB"),
              Z=(tex[2][1],"RGB"),G=(grains,"RGB"),N=normal,W=weight,K=mask)
    output(colour,P.MP_BASE_COLOR)
    output(bump,P.MP_NORMAL)
    output(call(n,-695,35,1,"return clamp(.29+.5*A.g-.29*K.y+.18*K.z,.19,.86);",A=arm,K=mask),P.MP_ROUGHNESS)
    output(call(n,-655,279,1,"return lerp(.34,.49,K.y);",K=mask),P.MP_SPECULAR)
    output(call(n,-634,483,1,"return saturate(A.r*.96+.04);",A=arm),P.MP_AMBIENT_OCCLUSION)
    return save(m)


def timber():
    # Physical grain on the crosscut deck. Use the board axis along Y, and
    # vary the sample origin per plank so adjacent cuts do not share a knot.
    m,n=graph("M_SawnSpan")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    pos=n("WorldPosition",-2600,74)
    uv=call(n,-2110,170,2,"""float3 p=Pos.xyz*.01;
float index=floor((p.x-71.725)/.311);
return float2(p.y*.48+frac(index*.392),p.x*.52+frac(index*.669)+p.z*.48);""",Pos=pos)
    c=sample(n,-1580,-420,"WakeOak/weathered",uv,SC)
    g=sample(n,-1580,90,"WakeOak/weathered-n",uv,SN)
    pack=sample(n,-1580,590,"WakeOak/weathered-arm",uv,SM)
    worn=call(n,-975,902,1,"""float2 q=Pos.xy*.01;
return smoothstep(.18,1.17,abs(q.y-5.36)+.079*sin(q.x*16.));""",Pos=pos)
    output(call(n,-710,-510,3,"""float a=dot(C,float3(.23,.68,.09));
return lerp(C,a.xxx,.46)*float3(.43,.354,.29)*lerp(1.,.52,W);""",C=(c,"RGB"),W=worn),P.MP_BASE_COLOR)
    output(call(n,-710,-123,3,"return normalize(float3(B.yx*.84,B.z));",B=(g,"RGB")),P.MP_NORMAL)
    output(call(n,-690,277,1,"return clamp(.31+.37*P.g-.18*W,.24,.77);",P=(pack,"RGB"),W=worn),P.MP_ROUGHNESS)
    output(pack,P.MP_AMBIENT_OCCLUSION,"R")
    return save(m)


def pool(oil):
    m,n=graph("M_PitchBlack" if oil else "M_Cistern")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    pos=n("WorldPosition",-2740,210)
    clock=n("Time",-2670,685)
    tex=L.load_asset("/Game/Imported/Strand/Ripples/waternormals")
    a=call(n,-2130,-146,2,"return Pos.xy*.00117+float2(.012,-.019)*T;",Pos=pos,T=clock)
    b=call(n,-2170,342,2,"return Pos.yx*.00213+float2(-.013,-.009)*T;",Pos=pos,T=clock)
    n1=image(n,-1690,-173,tex,a,SN)
    n2=image(n,-1690,358,tex,b,SN)
    s=sample(n,-1690,877,"Washout/mud-arm",b,SM)
    output(call(n,-775,-349,3,"return normalize(float3((A.xy+B.yx)*"+
                (".045" if oil else ".17")+",1.));",A=(n1,"RGB"),B=(n2,"RGB")),P.MP_NORMAL)
    output(call(n,-720,78,3,"return "+("float3(.015,.011,.007)" if oil else "float3(.013,.055,.065)")+
                "*(.72+S.r*.72);",S=(s,"RGB")),P.MP_BASE_COLOR)
    output(call(n,-655,491,1,"return .067+.175*S.g;",S=(s,"RGB")),P.MP_ROUGHNESS)
    output(n("Constant",-637,735,r=.57 if oil else .39),P.MP_SPECULAR)
    return save(m)


def assets(load,manifest,transfer,meshes):
    result={}
    for key,v in manifest["sink"].items():
        model=result[key]=load(transfer/v["file"],"/Game/Imported/Chasm/"+key,u.StaticMesh)
        if key in ("Nodule","Chipstone","NurseLog"):u.DAMapAuthor.use_surface_collision(model)
        for slot in model.get_editor_property("static_materials"):
            grade_source(slot.get_editor_property("material_interface"),key)
        L.save_loaded_asset(model,False)
    for key in (*ROCK,"GripCast"):
        model=result[key]=load(transfer/manifest["geometry"][key]["file"],"/Game/Imported/Chasm/"+key,u.StaticMesh)
        if key in ROCK:
            settings=meshes.get_nanite_settings(model)
            if settings.get_editor_property("enabled"):
                settings.set_editor_property("enabled",False)
                meshes.set_nanite_settings(model,settings,True)
            u.DAMapAuthor.use_surface_collision(model)
        L.save_loaded_asset(model,False)
    return result,(lime(),pool(True),pool(False),timber())
