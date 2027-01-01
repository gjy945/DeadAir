"""Wet limestone, alluvium and surface film in the Ninth Way."""
import unreal as u
from surfaces import E,L,P,graph,wire,output,save,grade_source
from strand_light import call,sample,image,SC,SN,SM

ROCK=("EchoVault","FreePitch","GravelBank","NinthWay","CalcareousGate")


def lime(scans=None):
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
    if scans:
        # Mineral veins follow bedding planes. The high waterfall cuts
        # through pale calcite, the bottom galleries expose the dark bed.
        from stillness import trio
        vein=call(n,-4573,-2266,2,"return float2(P.x-.61*P.y,.19*P.x+.43*P.y+P.z)*.0029;",P=pos)
        crust=call(n,-4573,-971,2,"return float2(P.y+.39*P.x,P.z-.26*P.y+.1*P.x)*.0046;",P=pos)
        grain=call(n,-4573,208,2,"return float2(P.x-.13*P.z,P.y+.18*P.z)*.006;",P=pos)
        white=trio(n,scans,"Flow",vein,-3988,-2540)
        seam=trio(n,scans,"Vein",crust,-3988,-1218)
        shell=trio(n,scans,"Shell",grain,-3988,597)
        shift=call(n,-2751,-2119,1,"""float3 p=P.xyz*.01;
float joints=.18*sin(.41*p.y-.72*p.z+.092*p.x)+.15*(1.-A.r);
float column=1.-smoothstep(1.9,8.6,abs(p.x-49.));
return smoothstep(.11,.72,.13+column*.37+.17*(1.-N.z)+joints+.44*C.r-.18*D.g);""",
                   P=pos,N=normal,A=arm,C=white[0],D=seam[0])
        def grade(i,old,y,expr):
            return call(n,-1676,y,3,"float3 v=lerp(D,C,F);"+expr,A=old,F=shift,C=white[i],D=seam[i],B=shell[i])
        base=grade(0,base,-2452,"return A*(.59+.57*B)+.41*v;")
        arm=grade(2,arm,-1904,"return float3(A.r*(.58+.25*v.r+.17*B.r),.53*A.g+.31*v.g+.16*B.g,0.);")
        fracture=grade(1,normal,-1581,"return normalize(float3((v.xy+.33*B.xy)*.38,1.));")
    uv=call(n,-3020,1050,2,"return Pos.xy*.0049+float2(.216,.073)*Pos.z*.001;",Pos=pos)
    macro=call(n,-3020,1460,2,"return float2(Pos.x+.82*Pos.z,Pos.y-.58*Pos.z)*.0013;",Pos=pos)
    gravel=sample(n,-2540,982,"Scree/shale",uv,SC)
    grains=sample(n,-2240,982,"Scree/shale-n",uv,SN)
    mud=sample(n,-2410,1390,"Washout/mud",macro,SC)
    moss=sample(n,-2090,1420,"GraveMoss/moss",macro,SC)
    if scans:
        def bank(layer,uv,x,y):
            return [c[0] for c in trio(n,scans,layer,uv,x,y)]
        gravel,grains,beach=bank("Shore",uv,-3330,2377)
        mud,bedrock,earth=bank("Bed",macro,-2823,2643)
        arm=call(n,-1717,1148,3,"return lerp(A,.58*B+.42*D,smoothstep(.54,.94,N.z)*.68);",
                 A=arm,B=(beach,"RGB"),D=(earth,"RGB"),N=normal)
        grains=call(n,-1278,2234,3,"return normalize(float3(G.xy+.36*B.xy,G.z));",G=(grains,"RGB"),B=(bedrock,"RGB"))
    # Wash a vertical projection down each face. The waterline follows
    # the physical spillway, including the back wall behind the float.
    drips=call(n,-3040,1990,2,"""float3 p=Pos.xyz*.01;
return float2(.41*(p.x+p.y),.073*p.z)+float2(.31,.62);""",Pos=pos)
    leach=sample(n,-2560,1970,"GraveMoss/moss-arm",drips,SM)
    stain=call(n,-1760,2070,3,"""float3 p=Pos.xyz*.01;
float pit=smoothstep(118.,122.,p.x)*(1.-smoothstep(130.5,132.5,p.x));
float wall=1.-smoothstep(.43,.86,abs(N.z));
float lineZ=-63.78+pit*6.58;
float seam=p.z-lineZ+.19*(A.g-.52)+.043*(L.r-.5);
float tide=pit*wall*(1.-smoothstep(-.31,.34,seam));
float lime=pit*wall*(1.-smoothstep(.017,.14,abs(seam)));
float runs=smoothstep(.32,.81,.39*L.r+.68*L.g-.19*A.r+.18*D.g);
return float3(tide,lime,runs*wall);""",Pos=pos,N=normal,A=arm,L=(leach,"RGB"),D=(mud,"RGB"))
    mask=call(n,-1370,890,4,"""float3 p=Pos.xyz*.01;
float s=smoothstep(.57,.94,N.z);
float bed=p.z< -30. ? (-64.+7.6*step(130.,p.x)) : 0.;
float flow=sin(.33*p.y+.53*p.x-.34*p.z)+.36*sin(p.x*1.31+.82*p.z);
float stain=saturate(B.r*2.47+flow*.15);
float wet=saturate(.12+(.87-.84*stain)*(1.-smoothstep(-.29,1.95,p.z-bed))+.13*(1.-s)+.4*R.x+.28*R.z);
float green=smoothstep(127.,155.,p.x)*saturate(.34+stain+flow*.28);
float ridge=smoothstep(71.,76.,p.x)*(1.-smoothstep(101.,105.,p.x))*
   (1.-smoothstep(.81,1.75,abs(p.y+5.7-1.39*sin((p.x-72.)*.285))));
return float4(s,wet,green,ridge);""",Pos=pos,N=normal,B=(mud,"RGB"),R=stain)
    colour=call(n,-746,-835,3,"""float3 rock=C*float3(.93,.93,.89);
float3 sand=G*float3(.56,.59,.58);
float3 bed=lerp(sand,1.16*B,smoothstep(.32,.77,K.y));
float3 ground=lerp(rock,bed,K.x*.74);
ground=lerp(ground,lerp(ground*float3(.73,.89,.62),M,.65),K.z);
ground*=lerp(1.,.54,K.y);
ground=lerp(ground,ground*float3(.66,.79,.76)+M*.082,R.x);
ground=lerp(ground,float3(.34,.307,.24)*(.57+A.r*.42),R.y*.63);
ground*=lerp(1.03,.76,R.z);
return ground*(.89+.33*A.r)+K.w*(C*.43+G*.13);""",C=base,A=arm,G=(gravel,"RGB"),B=(mud,"RGB"),K=mask,M=(moss,"RGB"),R=stain)
    bump=call(n,-728,-372,3,"""float3 tx=float3(0.,X.x,X.y);
float3 ty=float3(Y.x,0.,Y.y);
float3 tz=float3(Z.x,Z.y,0.);
float3 b=tx*W.x+ty*W.y+tz*W.z;
b=lerp(b,b*.69+float3(G.xy,0.)*.65,K.x);
return normalize(N+(b-dot(b,N)*N)*.84);""",X=(tex[0][1],"RGB"),Y=(tex[1][1],"RGB"),
              Z=(tex[2][1],"RGB"),G=grains if scans else (grains,"RGB"),N=normal,W=weight,K=mask)
    if scans:
        bump=call(n,-560,-1610,3,"""float3 v=float3(F.x,-.49*F.x+.21*F.y,F.y);
return normalize(B+(v-dot(v,N)*N)*(1.-.75*K.x));""",B=bump,F=fracture,N=normal,K=mask)
    output(colour,P.MP_BASE_COLOR)
    output(bump,P.MP_NORMAL)
    output(call(n,-695,35,1,"return clamp(.23+.61*A.g-.35*K.y+.17*K.z+.07*(1.-A.r),.165,.91);",A=arm,K=mask),P.MP_ROUGHNESS)
    output(call(n,-655,279,1,"return lerp(.34,.49,K.y);",K=mask),P.MP_SPECULAR)
    output(call(n,-634,483,1,"return saturate(A.r*.96+.04);",A=arm),P.MP_AMBIENT_OCCLUSION)
    return save(m)


def timber(scans=None):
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
    moss=sample(n,-1520,1420,"MossBeam/lichen",uv,SC)
    if scans:
        # Irregular wear at the two handrails, where feet tend to land.
        from stillness import trio
        a=trio(n,scans,"Timber",uv,-3298,-1200)
        uv2=call(n,-3791,380,2,"return UV.yx*float2(.82,1.51)+float2(.34,.06);",UV=uv)
        b=trio(n,scans,"Lath",uv2,-3276,296)
        def cut(i,y,expr):
            return call(n,-2247,y,3,"""float worn=smoothstep(.24,1.1,abs(P.y*.01-5.45)+.31*G.r);
float3 v=lerp(A,B,.18+.66*worn);"""+expr,P=pos,A=a[i],B=b[i],G=a[0])
        c=cut(0,-1274,"return v;")
        g=cut(1,-778,"return normalize(float3(lerp(A.xy,B.yx,.26+.55*worn),max(.55,v.z)));")
        pack=cut(2,-254,"return v;")
    worn=call(n,-975,902,3,"""float2 q=Pos.xy*.01;
float joint=abs(frac((q.x-71.7245)/.311)-.5);
float endgrain=smoothstep(.26,1.25,abs(q.y-5.36)+.35*D.r+.16*A.g);
float wick=smoothstep(.33,.495,joint);
float damp=saturate(endgrain*.52+.28*wick+(.76-A.g)*1.12+.42*D.g);
return float3(endgrain,wick,damp);""",Pos=pos,A=pack if scans else (pack,"RGB"),D=(moss,"RGB"))
    output(call(n,-710,-510,3,"""float a=dot(C,float3(.23,.68,.09));
float3 oak=lerp(C,a.xxx,.38)*float3(.45,.371,.313);
oak=lerp(oak,D*float3(.25,.28,.24),W.x*W.z*.51);
return oak*(1.-.42*W.z)*(1.-.22*W.y);""",C=c if scans else (c,"RGB"),W=worn,D=(moss,"RGB")),P.MP_BASE_COLOR)
    output(call(n,-710,-123,3,"return normalize(float3(B.yx*.84,B.z));",B=g if scans else (g,"RGB")),P.MP_NORMAL)
    output(call(n,-690,277,1,"return clamp(.24+.52*P.g-.285*W.z+.14*W.y,.19,.85);",P=pack if scans else (pack,"RGB"),W=worn),P.MP_ROUGHNESS)
    if scans:output(call(n,-622,569,1,"return A.r;",A=pack),P.MP_AMBIENT_OCCLUSION)
    else:output(pack,P.MP_AMBIENT_OCCLUSION,"R")
    return save(m)


def caisson():
    # The float translates 7.6 m vertically. Project only onto XY, so knots,
    # screw holes and mineral deposits travel with the planks as it rises.
    m,n=graph("M_CaissonOak","/Game/Imported/Surfaces/Shore")
    pos=n("WorldPosition",-3180,0)
    board=call(n,-2740,-421,4,"""float2 p=Pos.xy*.01-float2(126.,0.);
float row=(p.y+2.685)*26./5.37;
float i=floor(row);
float hash=frac(i*.7548777+.123);
return float4(p.x+1.78*hash,p.y+.813*hash,frac(row)-.5,hash);""",Pos=pos)
    uv=call(n,-2390,-802,2,"return P.xy*float2(.42,.54);",P=board)
    c=sample(n,-2010,-1323,"WakeOak/weathered",uv,SC)
    g=sample(n,-2010,-870,"WakeOak/weathered-n",uv,SN)
    pack=sample(n,-2010,-463,"WakeOak/weathered-arm",uv,SM)
    macro=call(n,-2530,493,2,"return Pos.xy*.0037;",Pos=pos)
    moss=sample(n,-2040,30,"MossBeam/lichen",macro,SC)
    damp=sample(n,-2040,523,"Washout/mud-arm",macro,SM)
    edge=call(n,-1580,210,4,"""float2 p=Pos.xy*.01-float2(126.,0.);
float side=min(4.07-abs(p.x),2.685-abs(p.y));
float tide=1.-smoothstep(.03,.73,side+.31*(D.g-.71)+.29*(C.r-.36));
float seam=abs(P.z)+.014*(D.r-.65);
float split=smoothstep(.469,.498,seam);
float wick=smoothstep(.325,.491,seam);
float wet=saturate(.24+.45*tide+.27*wick+.63*(.71-D.g)+.38*D.r-.29*C.r);
return float4(tide,wet,split,wick);""",Pos=pos,P=board,D=(damp,"RGB"),C=(c,"RGB"))
    output(call(n,-950,-1012,3,"""float l=dot(C,float3(.29,.63,.08));
float3 oak=lerp(C,l*float3(1.09,.95,.81),.45)*(.66+.32*P.w);
oak=lerp(oak,M*float3(.42,.52,.43),.36*E.x+.14*E.w);
return oak*(1.-.49*E.y)*(1.-.83*E.z)*(1.-.25*E.w);""",
                C=(c,"RGB"),E=edge,P=board,M=(moss,"RGB")),P.MP_BASE_COLOR)
    output(call(n,-950,-434,3,"""float2 grain=N.xy*(1.-.34*E.y);
grain.y+=sign(P.z)*.47*E.w*(1.-E.z);
return normalize(float3(grain,max(.41,N.z)));""",N=(g,"RGB"),P=board,E=edge),P.MP_NORMAL)
    output(call(n,-916,127,1,"return clamp(.39+.51*A.g-.47*E.y+.38*E.z,.196,.88);",
                A=(pack,"RGB"),E=edge),P.MP_ROUGHNESS)
    output(call(n,-925,587,1,"return A.r*(1.-.67*E.z-.13*E.w);",A=(pack,"RGB"),E=edge),P.MP_AMBIENT_OCCLUSION)
    return save(m)


def pool(oil,scans=None):
    m,n=graph("M_PitchBlack" if oil else "M_Cistern")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    pos=n("WorldPosition",-2740,210)
    clock=n("Time",-2670,685)
    tex=L.load_asset("/Game/Imported/Strand/Ripples/waternormals")
    a=call(n,-2130,-146,2,"return Pos.xy*.00117+float2(.012,-.019)*T;",Pos=pos,T=clock)
    b=call(n,-2170,342,2,"return Pos.yx*.00213+float2(-.013,-.009)*T;",Pos=pos,T=clock)
    n1=image(n,-1690,-173,tex,a,SN)
    n2=image(n,-1690,358,tex,b,SN)
    # Keep ripples moving but anchor silt to the basin. Most of the
    # surface should reflect the vault, with a broken meniscus at the rim.
    bed=call(n,-2190,965,2,"return Pos.xy*.0024;",Pos=pos)
    s=sample(n,-1690,877,"Washout/mud-arm",bed,SM)
    fine=sample(n,-1690,1320,"Washout/mud",bed,SC)
    if oil and scans:
        from stillness import trio
        stain,ripple,film=trio(n,scans,"Slick",bed,-3647,1091)
        s,fine=film[0],stain[0]
        n1=call(n,-2091,1736,3,"return normalize(float3(A.xy+.64*B.xy,A.z));",A=(n1,"RGB"),B=ripple)
    skim=call(n,-1135,966,2,"""float2 p=Pos.xy*.01;
float edge=min(4.02-abs(p.x-126.),abs(abs(p.y)-2.67));
float rim=smoothstep(121.75,122.35,p.x)*(1.-smoothstep(129.7,130.3,p.x));
float froth=rim*(1.-smoothstep(.01,.26,abs(edge)))*saturate(.53+2.*A.x-1.7*B.y+S.r*.31);
return float2(froth,smoothstep(.13,.95,.62*S.g+.32*S.r+.63*(A.y-B.y)));""",
              Pos=pos,A=n1 if oil and scans else (n1,"RGB"),B=(n2,"RGB"),S=(s,"RGB"))
    output(call(n,-775,-349,3,"return normalize(float3((A.xy+B.yx)*"+
                (".085" if oil else ".335")+"*(.69+D.g),1.));",A=n1 if oil and scans else (n1,"RGB"),B=(n2,"RGB"),D=skim),P.MP_NORMAL)
    output(call(n,-720,78,3,"return "+("float3(.012,.008,.005)" if oil else "float3(.006,.018,.019)")+
                "*(.38+.81*S.r+.31*D.g)+C*(.033+.053*D.g)+D.r*float3(.124,.14,.139);",
                S=(s,"RGB"),D=skim,C=(fine,"RGB")),P.MP_BASE_COLOR)
    output(call(n,-655,491,1,"return .068+.141*D.g+.32*D.r;",D=skim),P.MP_ROUGHNESS)
    output(n("Constant",-637,735,r=.53 if oil else .31),P.MP_SPECULAR)
    output(s,P.MP_AMBIENT_OCCLUSION,"R")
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
    caisson()
    return result,(lime(),pool(True),pool(False),timber())
