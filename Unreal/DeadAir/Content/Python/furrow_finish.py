"""Level 10. Wet clay, crop rows and a pump house seen at hand height."""
import unreal as u
from surfaces import E,L,FOLDER,P,graph,wire,output,save
from strand_light import call,image,SC,SN,SM,HDR
from motor_finish import pbr,local
from exchange_finish import finish,scan


def start(key):
    m,n=graph("M_Furrow"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def soil(scans,path):
    # The same ground projection crosses the edge of the road's collision
    # slab. Its 218.5 cm half-width is also the safe extent used by OnSoil.
    m,n=start("Lane" if path else "Earth")
    p=n("WorldPosition",-5632,616)
    uv=call(n,-4290,-1954,2,"return float2(P.y,-P.x)/225.;",P=p)
    a=call(n,-4499,-432,2,"return float2(.924*P.x-.38*P.y,.924*P.y+.38*P.x)/149.;",P=p)
    b=call(n,-4311,950,2,"return float2(P.x,P.y+.012*P.x+1.8*sin(P.x/98.))/210.;",P=p)
    c=call(n,-4770,2426,2,"return P.xy/float2(791.,584.)+float2(.17,.03);",P=p)
    track,tyre,marks=pbr(n,scans,"Rut",uv,-3463,-2304)
    earth,lumps,loam=pbr(n,scans,"Clay",a,-3322,-835)
    # The entire slab sits inside the no-drills strip, including its
    # blurred boundary. Reuse the clay inputs there and save three lookups.
    beds,ridges,furrow=(earth,lumps,loam) if path else pbr(n,scans,"Drill",b,-3588,522)
    mud=scan(n,"PoolPlaster/damp",c,2342)
    turf=image(n,-3021,2958,scans["BankColor"],a,SC)
    # Use the captured low-frequency pattern to interrupt the wheels,
    # restore grass between them and give the puddles feathered shoulders.
    field=call(n,-2328,-480,4,"""
float wander=9.*sin(P.x*.0041)+5.*sin(P.x*.0117)+7.*(T.r-.5);
float y=abs(P.y+wander);
float tyre=1.-smoothstep(10.,36.,abs(y-96.)+16.*(A.x-.5));
float lane=1.-smoothstep(141.,205.,y+27.*(D.g-.4));
float plant=max(1.-smoothstep(8.,60.,y),smoothstep(121.,226.,y));
float grass=plant*saturate(.87+.14*(T.r-.5)-2.1*E.g);
float drill=smoothstep(356.,550.,abs(P.y)+63.*D.r);
float yard=max(1.-smoothstep(670.,1310.,length((P.xy-float2(7950.,-1845.))*float2(.86,1.22))),
               1.-smoothstep(410.,896.,length((P.xy-float2(3700.,1300.))*float2(1.02,.92))));
yard=max(yard,1.-smoothstep(350.,719.,distance(P.xy,float2(1340.,-1075.))));
yard=max(yard,1.-smoothstep(304.,562.,min(distance(P.xy,float2(5620.,747.)),distance(P.xy,float2(5620.,-747.)))));
// Wheels stop at the pump. The bank was trampled by the crew hauling
// the flanges, with a narrow lead from the fork in the irrigation channel.
float bank=length((P.xy-float2(5695.,2054.))*float2(.89,1.13));
float lead=length((P.xy-float2(5680.,1440.))*float2(1.2,.68));
float wear=72.*(D.r-.46)+33.*(A.r-.5);
yard=max(yard,max(1.-smoothstep(558.,842.,bank+wear),1.-smoothstep(196.,456.,lead+wear)));
// A cart comes straight from the lane to the ramp. Keep drum-shaped
// planting ridges out of the unloading area but allow the grass to return.
float2 approach=P.xy-float2(7920.,-950.);
float apron=length(max(abs(approach)-float2(634.,432.),0.));
yard=max(yard,1.-smoothstep(88.,517.,apron+wear));
float field=drill*(1.-yard)*(.91-.25*T.r);
return float4(lane,tyre,(1.-field)*grass*(1.-.76*yard),field);
""",P=p,A=(loam,"RGB"),T=(turf,"RGB"),D=(mud,"RGB"),E=(earth,"RGB"))
    wet=call(n,-2092,864,1,"return 1.-smoothstep(.069,.213,.37*D+.21*A+.10*E-.105*G.y);",
             G=field,D=(mud,"R"),A=(loam,"R"),E=(earth,"G"))
    row=wire(field,n("ComponentMask",-2092,1136,r=False,g=False,b=False,a=True))
    coat=call(n,-1240,-1604,4,"""
float3 tread=lerp(D*float3(.96,.92,.87),T*float3(.76,.99,1.06),.74*G.x);
float3 soil=lerp(tread,B*.77,U);
float3 plants=H*float3(.68,.72,.54);
soil=lerp(soil,plants,G.z*.83)*(1.-.32*G.y);
float3 neutral=dot(soil,float3(.26,.61,.13)).xxx;
float gloss=lerp(.46+.41*O.g,.49+.36*A.g,G.x);
gloss=lerp(gloss,.68+.23*F.g,U);
float wet=W*(1.-.85*G.z);
return float4(lerp(soil,neutral,.32)*(1.-.31*wet)*1.21,lerp(gloss,.107+.095*A.g,wet));
""",G=field,U=row,W=wet,T=(track,"RGB"),D=(earth,"RGB"),B=(beds,"RGB"),
        H=(turf,"RGB"),A=(marks,"RGB"),O=(loam,"RGB"),F=(furrow,"RGB"))
    normal=call(n,-1304,260,3,"""
float2 clods=float2(.924*N.x+.38*N.y,-.38*N.x+.924*N.y);
float2 pair=lerp(clods*.89,float2(-T.y,T.x)*.93,G.x*.78);
float2 slope=lerp(pair,B.xy*1.12,U);
return normalize(float3(slope*(1.-.78*W*(1.-G.z)),1.));
""",T=(tyre,"RGB"),N=(lumps,"RGB"),B=(ridges,"RGB"),G=field,W=wet,U=row)
    ao=call(n,-1146,1100,1,"return .13+.87*lerp(lerp(D,T,G.x),B,U);",
            D=(loam,"R"),T=(marks,"R"),B=(furrow,"R"),U=row,G=field)
    finish(m,n,coat,normal,ao,.41)


def mound(scans):
    m,n=start("Mound")
    pos=local(n,381)
    uv=call(n,-3590,42,2,"return (P.xy+float2(.39,.12)*P.z)/143.;",P=pos)
    base,bump,arm=pbr(n,scans,"Clay",uv,-2740,-962)
    grit,ridges,other=pbr(n,scans,"Drill",uv,-2740,337)
    color=call(n,-1564,-628,4,"""
float broken=smoothstep(22.,94.,P.z+9.*G.x);
return float4(lerp(B*.66,G*.61,broken*.65)*(.72+.27*A.x),.29+.25*A.y);
""",P=pos,B=(base,"RGB"),G=(grit,"RGB"),A=(arm,"RGB"))
    normal=call(n,-1228,43,3,"return normalize(float3(N.xy*1.17+R.xy*.19,1.));",N=(bump,"RGB"),R=(ridges,"RGB"))
    finish(m,n,color,normal,call(n,-1162,572,1,"return .13+.87*M*lerp(1.,A,.32);",M=(arm,"R"),A=(other,"R")),.31)


def atlas(n,key,stem,group="Farm",suffix=""):
    uv=n("TextureCoordinate",-5010,-2526)
    samples=[]
    for i,(plane,sampler) in enumerate((("color",SC),("normal",SN),("orm",HDR))):
        path=f"/Game/Imported/{group}/{key}/{key}/Textures/{stem}_{plane}{suffix}"
        source=L.load_asset(path)
        if not source:raise RuntimeError("Missing farm atlas "+path)
        samples.append(image(n,-3412,-2781+i*380,source,uv,sampler))
    return samples


def siding(scans,barn):
    key="Barn" if barn else "Store"
    m,n=start(key)
    m.set_editor_property("two_sided",True)
    base,trim,arm=atlas(n,key,"hay-barn0" if barn else "tool-shed0")
    pos=local(n,31)
    land=wire(n("VertexNormalWS",-5430,-815),n("VertexInterpolator",-5032,-815))
    # Work in the kit's space to keep the grain attached to the sliding
    # and hinged doors. White battens retain the chipped, painted atlas.
    boards=call(n,-4150,-1288,2,"""
float3 N=abs(cross(ddx(P),ddy(P)));
float span=N.x>N.y?P.y:P.x;
return float2(-P.z,span)/157.;
""",P=pos)
    roof=call(n,-4131,480,2,"return float2(P.x,-P.y*1.19)/196.;",P=pos)
    wet=call(n,-4312,1762,2,"return float2((P.x+P.y)*.009,P.z*.0021);",P=pos)
    timber,grain,tarm=pbr(n,scans,"Lap",boards,-3406,-1347)
    sheets,crown,metal=pbr(n,scans,"Iron",roof,-3406,108)
    run=scan(n,"PoolPlaster/damp",wet,1608)
    factors=call(n,-2118,-743,4,"""
float gutter=step(.57,abs(N.z))*step("""+("429." if barn else "223.")+""",P.z);
float bare=1.-smoothstep(.012,.065,B.r-B.g);
float skirt=(1.-smoothstep(11.,103.,P.z-93.*D.r))*(1.-gutter);
float wear=saturate(.11+smoothstep(.073,.35,D.r)*.38+skirt*.28);
return float4(gutter,bare,skirt,wear);
""",N=land,P=pos,B=(base,"RGB"),D=(run,"RGB"))
    coat=call(n,-1304,-1733,4,"""
float3 timber=Wood*float3(.86,.94,.96);
float highlight=saturate((B.g-.08)*4.);
float3 paint=lerp(B*float3(.82,.97,1.01),B*.65,G.y*highlight);
float3 surface=paint*clamp(.58+4.97*Wood.g,.45,1.56);
surface=lerp(surface,timber,G.w*(1.-.84*G.y))*(1.-G.z*.41);
float3 roof=C*float3(.49,.53,.57)*(.72+.39*M.x);
float dry=lerp(.46+.41*A.g,.59+.31*M.g,G.y);
float water=.24+.23*S.g;
return float4(lerp(surface,roof,G.x),lerp(dry-.22*G.z,water,G.x));
""",B=(base,"RGB"),C=(sheets,"RGB"),Wood=(timber,"RGB"),G=factors,S=(metal,"RGB"),M=(arm,"RGB"),A=(tarm,"RGB"))
    normal=call(n,-1329,228,3,"""
float2 wood=T.xy*.66+float2(W.y,-W.x)*lerp(.74,.33,G.y);
return normalize(float3(lerp(wood,C.xy*.72,G.x),1.));
""",G=factors,W=(grain,"RGB"),T=(trim,"RGB"),C=(crown,"RGB"))
    ao=call(n,-1198,695,1,"return .10+.90*A*lerp(.53+.47*W,C,G.x);",A=(arm,"R"),W=(tarm,"R"),C=(metal,"R"),G=factors)
    output(call(n,-861,1016,1,"return .38*G.x;",G=factors),P.MP_METALLIC)
    finish(m,n,coat,normal,ao,.42)


def planks(scans,key):
    m,n=start(key)
    if key=="Paling":base,trim,arm=atlas(n,"Paddock","fence0","Sets")
    elif key=="Deck":base,trim,arm=atlas(n,"Boards","house-floor-kit0","Suburb")
    else:base,trim,arm=atlas(n,"Channel","timber")
    p=n("WorldPosition",-5093,640)
    uv=call(n,-4010,-1240,2,{"Deck":"return P.xy/206.;","Paling":"return float2(-P.z,P.x+P.y)/176.;",
         "Waterway":"return float2(P.x,P.y-P.z)/154.;"}[key],P=p)
    wood,bump,arm2=pbr(n,scans,"Board",uv,-3250,-1258)
    wear=call(n,-3572,426,2,"return float2(P.x*.003+P.y*.0006,(P.y+P.z)*.0034);",P=p)
    stain=scan(n,"PoolPlaster/damp",wear,642)
    body=call(n,-1577,-1386,4,"""
float shade=lerp(.84,1.11,A.r);
float3 tint=lerp(B*clamp(.57+3.4*W.g,.58,1.27),W,.58);
float3 neutral=dot(tint,float3(.22,.65,.13)).xxx;
float wet=saturate(.87-1.7*D.r);
"""+{"Deck":"""
wet*=.42+.52*(1.-smoothstep(45.,410.,abs(P.y+1752.)));
float3 c=lerp(tint,neutral,.27)*float3(.80,.77,.745);
""","Paling":"""
wet*=1.-smoothstep(0.,100.,P.z-D.g*107.);
float3 c=lerp(tint,neutral,.47)*float3(.71,.765,.73);
""","Waterway":"""
wet*=1.-smoothstep(18.,83.,P.z);
float3 c=lerp(tint,neutral,.28)*float3(.70,.74,.76);
"""}[key]+"""
return float4(c*shade*(1.-wet*.48),lerp(.53+.26*M.g+.1*A.g,.27+.16*A.g,wet));
""",P=p,D=(stain,"RGB"),B=(base,"RGB"),A=(arm,"RGB"),W=(wood,"RGB"),M=(arm2,"RGB"))
    normal=call(n,-1170,-84,3,"return normalize(float3(B.xy*.71+T.xy*.59,1.));",B=(bump,"RGB"),T=(trim,"RGB"))
    ao=call(n,-1104,306,1,"return .17+.83*M*(.57+.43*A);",M=(arm,"R"),A=(arm2,"R"))
    finish(m,n,body,normal,ao,.34)


def pump(scans,zinc):
    # Original UV islands keep bolt heads and edge wear on the moving blade.
    m,n=start("Zinc" if zinc else "Iron")
    m.set_editor_property("two_sided",True)
    base,trim,arm=atlas(n,"Rotor","galv" if zinc else "iron")
    p=local(n,472)
    uv=call(n,-4157,-922,2,"return float2(P.x+.41*P.y,-P.z+.29*P.y)/125.;",P=p)
    rust,bump,mix=pbr(n,scans,"Pump",uv,-3486,-998)
    mask=call(n,-2284,-564,1,"""
float patina=smoothstep(.004,.084,B.r-B.b);
return clamp("""+(".05+.43" if zinc else ".14+.67")+"""*patina+.14*(1.-A.x),.02,.92);
""",B=(rust,"RGB"),A=(arm,"RGB"))
    coat=call(n,-1577,-1439,4,"""
float3 grey=lerp(B,dot(B,float3(.32,.57,.11)).xxx,.53);
float3 alloy=lerp(grey,R*.68,K);
return float4(alloy,lerp(.237+.31*A.g,.38+.43*M.g,K));
""",K=mask,B=(base,"RGB"),R=(rust,"RGB"),A=(arm,"RGB"),M=(mix,"RGB"))
    normal=call(n,-1385,-208,3,"return normalize(float3(T.xy*.78+B.xy*K*.66,1.));",K=mask,T=(trim,"RGB"),B=(bump,"RGB"))
    ao=call(n,-1175,327,1,"return .12+.88*M*(.74+.26*A);",A=(mix,"R"),M=(arm,"R"))
    output(call(n,-888,790,1,"return .63*(1.-K);",K=mask),P.MP_METALLIC)
    finish(m,n,coat,normal,ao,.44)


def outlet(scans):
    # Mill water turns grey with fine sediment. The streaks travel with the
    # jet and the froth is confined to the last few centimetres at the pond.
    m,n=start("Spill")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("translucency_lighting_mode",u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    p=n("WorldPosition",-5108,-423)
    flow=call(n,-3779,-554,2,"return float2((P.x+.22*P.y)*.045,(-P.z+.29*P.y)*.016-T*1.84);",
              P=p,T=n("Time",-4650,146))
    ripple=L.load_asset("/Engine/Functions/Engine_MaterialFunctions02/ExampleContent/Textures/water_n")
    wave=image(n,-2788,164,ripple,flow,SN)
    streaks=image(n,-2803,-1002,scans["ClayMasks"],flow,SM)
    foam=call(n,-1779,-534,1,"return saturate((1.-smoothstep(3.,27.,P.z))*.58+smoothstep(.47,.89,A.g)*.4+abs(N.x)*.39);",
              A=(streaks,"RGB"),P=p,N=(wave,"RGB"))
    out=call(n,-1240,-1253,4,"return float4(lerp(float3(.028,.039,.043),float3(.47,.45,.39),F),.107+.26*F);",F=foam)
    output(call(n,-837,866,1,"return .26+.64*F;",F=foam),P.MP_OPACITY)
    normal=call(n,-1286,87,3,"return normalize(float3(B.xy*.49,1.));",B=(wave,"RGB"))
    finish(m,n,out,normal,n("Constant",-1224,469,r=1.),.45)


def pond(scans):
    # A waterlogged hollow. The scan breaks the shoreline, and the
    # server's actual pressure clock sets the radius of the wavefront.
    m,n=start("Pond")
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_MASKED)
    p=n("WorldPosition",-5360,-943)
    t=n("Time",-5379,202)
    pulse=n("ScalarParameter",-3493,1589,parameter_name="Outflow",default_value=0.)
    uv=call(n,-4481,-1878,2,"return P.xy/413.;",P=p)
    silt=image(n,-3598,-1756,scans["ClayMasks"],uv,SM)
    ripples=L.load_asset("/Engine/Functions/Engine_MaterialFunctions02/ExampleContent/Textures/water_n")
    left=call(n,-4356,-302,2,"return P.xy/float2(273.,169.)+float2(-.035,.009)*T;",P=p,T=t)
    cross=call(n,-4356,853,2,"return float2(P.y,-P.x)/float2(63.,154.)+float2(.017,-.033)*T;",P=p,T=t)
    swell=image(n,-3473,-367,ripples,left,SN)
    riffle=image(n,-3528,733,ripples,cross,SN)
    edge=call(n,-2182,-1569,1,"""
float2 q=abs((P.xy-float2(5734.,2596.))/float2(666.,595.));
return saturate((1.-pow(dot(q*q,q*q),.25))*7.2+.91*(D.g-.61)+.61*(D.r-.8));
""",P=p,D=(silt,"RGB"))
    output(edge,P.MP_OPACITY_MASK)
    rings=call(n,-2321,-67,3,"""
float2 offset=P.xy-float2(5670.,2068.);
float dist=max(1.,length(offset));
float alive=smoothstep(0.,.105,F)*(1.-smoothstep(3.67,4.08,F));
float radius=F*223.;
float amp=(1.-smoothstep(radius-29.,radius,dist))*alive;
float crest=cos(dist*.274-F*34.+N.x*2.3)*(1.-smoothstep(0.,295.,dist));
float white=(1.-smoothstep(4.,46.,dist+N.y*22.))*(.77+N.x*.54);
return float3(offset/dist*crest*.213,saturate(white))*amp;
""",P=p,F=pulse,N=(riffle,"RGB"))
    coat=call(n,-1264,-1396,4,"""
float3 black=lerp(float3(.044,.034,.02),float3(.011,.018,.017),E);
float3 foam=lerp(black,float3(.41,.45,.414),R.z);
return float4(foam,.078+.19*(1.-E)+.048*A.g+.219*R.z);
""",E=edge,R=rings,A=(silt,"RGB"))
    normal=call(n,-1351,-85,3,"return normalize(float3(S.xy*.168+float2(-A.y,A.x)*(.085+.63*R.z)+R.xy,1.));",
                S=(swell,"RGB"),A=(riffle,"RGB"),R=rings)
    finish(m,n,coat,normal,n("Constant",-1190,386,r=1.),.37)


def worn(scans,wood):
    m,n=start("Cask" if wood else "Hose")
    base,bump,orm=atlas(n,"Cask","barrel0") if wood else atlas(n,"Hose","hose_reel","Sets","0")
    p=local(n,-284)
    uv=call(n,-4178,-778,2,"return float2(P.x+P.y*.57,-P.z+.15*P.x)/87.;",P=p)
    grit,relief,age=pbr(n,scans,"Board" if wood else "Pump",uv,-3037,-932)
    coat=call(n,-1365,-1196,4,"""
float mud=1.-smoothstep(2.,29.,P.z-11.*D.g);
float3 neutral=dot(B,float3(.23,.65,.12)).xxx;
"""+("""float3 surface=lerp(B,neutral,.36)*clamp(.48+4.7*D.g,.43,1.24);
float grain=1.-smoothstep(.35,.85,A.b);
surface=lerp(surface,D*.59,grain*.33);
""" if wood else """float3 rubber=lerp(B,neutral,.73)*float3(.47,.48,.42);
float3 surface=lerp(rubber,D*.67,saturate((.38-D.r)*.48+A.b*.31));
""")+"""
return float4(surface*lerp(1.,.56,mud),.39+.24*A.g+.18*W.g-mud*.21);
""",P=p,B=(base,"RGB"),A=(orm,"RGB"),D=(grit,"RGB"),W=(age,"RGB"))
    normal=call(n,-1282,-76,3,"return normalize(float3(B.xy*.93+T.xy*.45,1.));",B=(bump,"RGB"),T=(relief,"RGB"))
    ao=call(n,-1125,263,1,"return .17+.83*A*(.62+.38*D);",A=(orm,"R"),D=(age,"R"))
    output(call(n,-991,977,1,"return A*.49;",A=(orm,"B")),P.MP_METALLIC)
    finish(m,n,coat,normal,ao,.37)


def build(scans):
    for path in (True,False):
        soil(scans,path)
        siding(scans,path)
        pump(scans,path)
        worn(scans,path)
    for key in ("Deck","Waterway","Paling"):planks(scans,key)
    mound(scans)
    outlet(scans)
    pond(scans)
