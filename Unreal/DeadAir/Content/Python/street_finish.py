"""Night street. Follow the surveying grid in centimetres, not actor bounds."""
import unreal as u
from strand_light import call,image,SC,SN,HDR,SM
from surfaces import E,L,FOLDER,P,graph,wire,save,output
from motor_finish import pbr,local
from exchange_finish import finish,scan


def start(key):
    m,n=graph("M_Verge"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n,n("WorldPosition",-5654,-730)


def street(scans):
    m,n,p=start("Crown")
    road=call(n,-4302,-1791,2,"return P.xy/382.;",P=p)
    wet=call(n,-4302,-237,2,"return P.xy/float2(713.,549.)+float2(.31,.74);",P=p)
    bank=call(n,-4302,1345,2,"return float2(P.x,-P.y)/130.;",P=p)
    base,bump,arm=pbr(n,scans,"Blacktop",road,-3372,-1902)
    old,splits,marks=pbr(n,scans,"Pits",wet,-3372,-339)
    weeds,relief,edge=pbr(n,scans,"Gutter",bank,-3372,1180)
    mix=call(n,-2300,-213,3,"""
float shoulder=abs(P.y);
float wheel=1.-smoothstep(9.,35.,abs(abs(shoulder-175.)-77.));
float dip=1.-smoothstep(.049,.151,B.g*.32+C.g*.58+A.g*.07);
float joint=smoothstep(269.,382.,shoulder+68.*(1.-A.g)-287.*D.g);
float tracks=(1.-wheel*.6)*smoothstep(.064,.16,C.g);
float film=saturate(.36+dip*.56+.26*wheel+.11*joint-.21*tracks);
float erosion=smoothstep(.21,.71,tracks+.52*joint);
return float3(film,joint,erosion);
""",P=p,B=(base,"RGB"),C=(old,"RGB"),D=(weeds,"RGB"),A=(marks,"RGB"))
    color=call(n,-1688,-1130,4,"""
float3 tooth=lerp(B,C*.63,T.z*.42);
float luma=dot(tooth,float3(.299,.587,.114));
tooth=lerp(tooth,luma.xxx,.49)*float3(.78,.87,.95);
float3 verge=D*float3(.68,.62,.57);
float3 hue=lerp(tooth,verge,T.y)*float3(.89,.93,.98);
float rough=lerp(.28+.54*A.g,.48+.38*S.g,T.z);
rough=lerp(rough,.112+.122*M.g,T.x*(1.-.59*T.y));
return float4(hue*(1.-.47*T.x),clamp(rough,.103,.9));
""",T=mix,B=(base,"RGB"),C=(old,"RGB"),A=(arm,"RGB"),S=(marks,"RGB"),M=(edge,"RGB"),D=(weeds,"RGB"))
    normal=call(n,-1465,242,3,"""
float2 detail=B.xy*.51+C.xy*T.z*.35;
return normalize(float3(lerp(detail,D.xy*.97,T.y)*(1.-T.x*.79),1.));
""",T=mix,B=(bump,"RGB"),C=(splits,"RGB"),D=(relief,"RGB"))
    ao=call(n,-1490,629,1,"return .13+.87*lerp(A*(.68+.32*M),D,T.y);",T=mix,A=(arm,"R"),M=(marks,"R"),D=(edge,"R"))
    finish(m,n,color,normal,ao,.48)


def verge(scans,walk):
    m,n,p=start("Footway" if walk else "Bank")
    pattern="return (P.xy+float2(878.,98.))/float2(180.,196.);" if walk else "return P.xy/200.;"
    uv=call(n,-4190,-1368,2,pattern,P=p)
    uv2=call(n,-4190,268,2,"return float2(P.y-.26*P.x,P.x+.26*P.y)/130.;",P=p)
    wide=call(n,-4190,1714,2,"return P.xy/683.;",P=p)
    base,bump,arm=pbr(n,scans,"Footway" if walk else "Bank",uv,-3167,-1419)
    earth,leaf,soil=pbr(n,scans,"Gutter",uv2,-3167,172)
    blotch=scan(n,"PoolPlaster/damp",wide,1563)
    if walk:
        factors="""
float kerb=abs(abs(P.y)-478.);
float weeds=smoothstep(62.,117.,kerb+28.*(M.g-.12)-75.*D.g);
float stain=1.-smoothstep(.054,.24,M.g+.283*B.g);
return float2(weeds,saturate(.33+.56*stain+.16*weeds));
"""
    else:
        factors="""
float toWest=abs(P.x-1980.);
float toEast=abs(P.x-4980.);
float path=P.y<0.?min(toWest,toEast):abs(P.x-3680.);
float lane=1.-smoothstep(22.,127.,path+104.*D.g-48.*M.g);
float trampled=lane*(1.-smoothstep(1040.,1220.,abs(P.y)));
float roots=smoothstep(.04,.24,M.g);
return float2(saturate(.053+trampled*.87+roots*.34),.07+trampled*.43);
"""
    mix=call(n,-2080,40,2,factors,P=p,M=(blotch,"RGB"),D=(earth,"RGB"),B=(base,"RGB"))
    color=call(n,-1610,-920,4,"""
float3 hue=lerp(B*float3(.84,.86,.88),E*float3(.83,.75,.62),F.x);
float grunge=saturate(.82+.56*D.g);
float rough=lerp(.32+.60*A.g,.48+.37*R.g,F.x);
return float4(hue*grunge*(1.-.43*F.y),clamp(rough-.39*F.y,.19,.97));
""",F=mix,B=(base,"RGB"),A=(arm,"RGB"),E=(earth,"RGB"),R=(soil,"RGB"),D=(blotch,"RGB"))
    normal=call(n,-1406,231,3,"return normalize(float3(lerp(N.xy,L.xy,F.x)*(.94-.5*F.y),1.));",
                F=mix,N=(bump,"RGB"),L=(leaf,"RGB"))
    ao=call(n,-1455,618,1,"return .11+.89*lerp(A,B,F.x);",A=(arm,"R"),B=(soil,"R"),F=mix)
    finish(m,n,color,normal,ao,.4 if walk else .29)


def kit(n,key):
    # The painted strips, exterior boards, reveal and lining share an atlas.
    # Keep the authored UVs, silhouettes and baked edge shadows of each part.
    stem={"Partition":"interior-wall-kit","Passage":"interior-wall-kit",
          "Roofing":"house-roof-kit","Gable":"house-roof-kit","Quoin":"house-corner-kit",
          "Boards":"house-floor-kit","Steps":"house-floor-kit"}.get(key,"house-wall-kit")
    uv=n("TextureCoordinate",-4050,-2558)
    def slot(i,channel,sampler):
        path=f"/Game/Imported/Suburb/{key}/{key}/Textures/{stem}0_{channel}"
        tex=L.load_asset(path)
        if not tex:raise RuntimeError("Missing house kit "+path)
        return image(n,-3252,-2873+i*424,tex,uv,sampler)
    return slot(0,"color",SC),slot(1,"normal",SN),slot(2,"orm",HDR)


def house(scans,key):
    m,n,p=start(key)
    base,trim,arm=kit(n,key)
    face=wire(n("VertexNormalWS",-5250,200),n("VertexInterpolator",-4680,200))
    floor=key in ("Boards","Steps")
    roof=key=="Roofing"
    wall=key in ("Partition","Passage")
    geom=p
    if key=="Leaf":
        geom=local(n,1640)
        coord="return float2(P.x+P.y,-P.z);"
    elif floor:coord="return float2(P.x,P.y+.17*P.z);"
    elif roof:coord="return float2(P.x,abs(P.y-(P.y>0.?1690.:-1640.))*1.18);"
    else:coord="return float2(P.x+P.y,-P.z);"
    cm=300. if roof else 200. if floor else 287. if wall else 160.
    plane=call(n,-4570,-927,2,coord,P=geom)
    uv=call(n,-4034,-1311,2,f"return Q/{cm};",Q=plane)
    layer="Shingle" if roof else "Floorboard" if floor else "Clapboard"
    if wall:
        wood=scan(n,"Chalk/painted_plaster_wall",uv,-1422)
        bump=scan(n,"Chalk/painted_plaster_wall-n",uv,-1014,SN)
        orm=scan(n,"Chalk/painted_plaster_wall-arm",uv,-598,SM)
    else:
        wood,bump,orm=pbr(n,scans,layer,uv,-3143,-1418)
    uv2=call(n,-3979,294,2,"return Q/float2(492.,349.)+float2(.51,.18);",Q=plane)
    dirt=scan(n,"PoolPlaster/damp",uv2,320)
    if floor:
        factors="""
float stair=1.-smoothstep(.23,.65,N.z);
float plank=smoothstep(.62,.88,N.z);
float traffic=1.-smoothstep(48.,143.,abs(abs(P.y)-1650.));
return float3(plank,traffic*.82+.13,.12+.15*stair);
"""
        colour="""
float3 cedar=lerp(float3(.71,.82,.91),float3(.8,.9,.97),T.y);
float3 dye=lerp(B*float3(.59,.64,.71),W*cedar,T.x*.93);
float gloss=lerp(.36+.57*M.g,.30+.51*S.g-.15*T.y,T.x);
"""
    elif roof:
        factors="""
float outward=smoothstep(.44,.69,N.z);
float face=1.-smoothstep(.037,.23,B.g);
return float3(outward*face,saturate(.38+.42*(1.-S.r)),.12);
"""
        colour="""
float3 dye=lerp(B*.71,W*float3(.68,.78,.84),T.x);
float gloss=lerp(.4+.49*M.g,.15+.51*S.g-.07*T.y,T.x);
"""
    elif wall:
        factors="""
float edge=abs(frac((P.z-40.)/280.+.5)-.5)*280.;
float damp=(1.-smoothstep(1.,43.,edge+59.*D.g))*saturate(1.-D.g*2.1);
return float3(.65,damp,.13);
"""
        colour="""
float3 paint=(P.y>0.?float3(.65,.68,.62):P.x<3500.?float3(.69,.61,.46):float3(.55,.63,.6));
float3 dye=B*paint*(.59+.68*W.g)*(1.-.31*T.y);
float gloss=.6+.27*S.g-.21*T.y;
"""
    else:
        factors="""
float oxide=smoothstep(.01,.077,B.r-B.g*1.55);
float wear=1.-smoothstep(.029,.122,W.r-W.g);
float foot=1.-smoothstep(35.,111.,P.z+36.*D.g);
return float3(oxide,foot,1.-wear);
"""
        colour="""
float3 iron=P.y>0.?float3(.84,.176,.092):P.x<3500.?float3(.86,.146,.093):float3(.79,.139,.096);
float pigment=1.-smoothstep(.063,.228,D.g);
float flake=saturate(T.z*(.14+.79*pigment));
float3 chip=lerp(W*iron,lerp(W*iron,W*float3(1.09,1.02,.96),.81),flake);
float3 washed=B*float3(.74,.74,.72)*(.71+1.72*W.g);
float3 dye=lerp(washed,lerp(B*.57,chip,.76),T.x)*(1.-.32*T.y);
float gloss=lerp(.31+.51*M.g,.26+.53*S.g,T.x)-.091*T.y+.12*T.z;
"""
    factors=call(n,-1950,-946,3,factors,B=(base,"RGB"),W=(wood,"RGB"),D=(dirt,"RGB"),S=(orm,"RGB"),N=face,P=geom)
    color=call(n,-1310,-1480,4,colour+"""
float stain=.78+.29*smoothstep(.016,.31,D.g);
return float4(dye*stain*(.81+.19*M.r),clamp(gloss,.18,.95));
""",B=(base,"RGB"),M=(arm,"RGB"),S=(orm,"RGB"),W=(wood,"RGB"),D=(dirt,"RGB"),T=factors,P=geom)
    normal=call(n,-1353,-65,3,"return normalize(float3(N.xy*(.63-.32*T.x)+W.xy*(.39+.46*T.x),1.));",
                T=factors,N=(trim,"RGB"),W=(bump,"RGB"))
    ao=call(n,-1309,444,1,"return .08+.92*M*(.41+.59*A);",M=(arm,"R"),A=(orm,"R"))
    finish(m,n,color,normal,ao,.39 if floor or roof else .32)


def build(scans,keys):
    lantern_sky()
    street(scans)
    verge(scans,True)
    verge(scans,False)
    for key in keys:
        if key not in ("Footway","Bank","Crown"):house(scans,key)


def lantern_sky():
    # Reuse the recorded star field and a real cloud panorama. The measured
    # median of Cloud.g varies from .79 near the skyline to 1.75 overhead.
    sky,n=graph("M_VergeOvercast")
    sky.set_editor_property("two_sided",True)
    sky.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    view=wire(n("CameraVectorWS",-2488,-810),n("Multiply",-2209,-810,const_b=-1.),"A")
    stars=L.load_asset("/Game/Imported/Sets/NightSky/night")
    clouds=L.load_asset("/Game/Imported/Sets/Cloud/cloud")
    if not stars or not clouds:raise RuntimeError("Missing night panorama")
    uv=call(n,-1816,16,3,"""
float shift=.00174*Seconds;
float2 axis=float2(cos(shift),sin(shift));
return normalize(float3(axis.x*D.x-axis.y*D.y,axis.y*D.x+axis.x*D.y,max(.016,D.z*.84+.17)));
""",D=view,Seconds=n("Time",-2180,184))
    dark=image(n,-1281,-597,stars,view,HDR)
    veil=image(n,-1281,-97,clouds,uv,HDR)
    grade=call(n,-677,-478,3,"""
float altitude=saturate(D.z);
float diffuse=C.g/(1.03+.67*altitude);
float vapor=smoothstep(.73,1.49,diffuse);
float night=smoothstep(.095,.4,altitude);
float3 hue=lerp(float3(.098,.129,.162),float3(.094,.14,.2),night);
float3 horizon=min(S,float3(.38,.45,.5))*.32;
float3 patch=hue*(.24+.92*vapor)*min(1.46,diffuse);
float separation=1.-saturate(dot(normalize(D),normalize(float3(.668,.623,.407))));
float corona=exp(-separation*49.)*.14+exp(-separation*396.)*.24;
float pearl=1.-smoothstep(.000015,.000062,separation);
float3 moon=float3(.69,.82,.91)*(corona+2.46*pearl)*(1.-.84*vapor);
return horizon*(1.-.69*vapor)+patch+moon;
""",S=(dark,"RGB"),C=(veil,"RGB"),D=view)
    output(grade,P.MP_EMISSIVE_COLOR)
    save(sky)
