"""Level 94. Painted sets below, a damp stone parade ground above."""
import unreal as u
from surfaces import E,L,FOLDER,P,graph,wire,output
from strand_light import call,image,SC,SN,SM,HDR
from exchange_finish import finish,scan
from motor_finish import local,pbr
from furrow_finish import atlas


def start(key):
    m,n=graph("M_Toytown"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def lawn(scans,fair):
    # The paths follow the actual footprints of the cottages, the fountain
    # and the narrow ramp. Paving does not continue off the set.
    m,n=start("Fair" if fair else "Green")
    p=n("WorldPosition",-5196,-1649)
    cobble=call(n,-4313,-1926,2,"return float2(P.x,-P.y)/217.5;",P=p)
    grass=call(n,-4306,-397,2,"return float2(.83*P.x-.56*P.y,.56*P.x+.83*P.y)/201.;",P=p)
    trail=call(n,-4294,849,2,"return P.yx/float2(165.,129.);",P=p)
    broad=call(n,-4269,2159,2,"return float2(P.x*.00146,P.y*.00193);",P=p)
    stone,shape,rock=pbr(n,scans,"Setts",cobble,-3470,-2171)
    moss,turf,green=pbr(n,scans,"Square" if fair else "Bank",grass,-3470,-802)
    dirt,soil,earth=pbr(n,scans,"Trail",trail,-3470,614)
    stain=scan(n,"PoolPlaster/damp",broad,2173)
    factors=call(n,-2267,-1076,4,"""
float variation=57.*(T.r-.38)+73.*(D.g-.24);
"""+("""float border=min(1500.-abs(P.y),min(P.x-7987.,11684.-P.x));
float ride=distance(P.xy,float2(9820.,-779.));
float moss=1.-smoothstep(37.,347.,border+variation);
float footprints=1.-smoothstep(83.,164.,abs(ride-780.)+variation);
float stone=1.-max(moss*.93,(1.-footprints)*.37);
float grass=.81+.19*moss;
float wet=(1.-smoothstep(.07,.285,D.g))*(1.-footprints*.69);
""" if fair else """float path=abs(P.y-132.*sin(P.x*.0018));
float yard=distance(P.xy,float2(750.,0.))-303.;
float stairs=max(abs(P.x-1600.)+52.,abs(P.y+335.)-399.);
float bed=max(abs(P.x-2700.)+58.,abs(P.y-349.)-406.);
float street=min(min(stairs,bed),min(path,yard))+variation;
float stone=(1.-smoothstep(128.,222.,street))*(1.-smoothstep(4210.,4790.,P.x))*
            (1.-smoothstep(580.,1060.,-P.x));
float grass=smoothstep(191.,304.,street+16.*variation*.01);
float run=min(distance(P.xy,float2(734.,153.)),distance(P.xy,float2(2166.,48.)));
float puddle=1.-smoothstep(23.,144.,run+93.*(T.g-.5)+54.*(D.r-.5));
float wet=max(puddle,1.-smoothstep(.09,.31,D.r))*(1.-grass);
""")+"""
return float4(stone,grass,wet,saturate(.53+.48*D.g+.47*T.r));
""",T=(earth,"RGB"),D=(stain,"RGB"),P=p)
    body=call(n,-1346,-1540,4,"""
float3 shade=G*float3(.78,.88,.66);
float3 rim=lerp(T*.79,shade,W.y);
float3 cobble=lerp(S,dot(S,float3(.29,.57,.14)).xxx,.23)*float3(.89,.81,.72);
float3 color=lerp(rim,cobble,W.x)*(.56+.58*W.w);
float rough=lerp(.62+.28*H.g,.38+.44*A.g,W.x);
return float4(color*(1.-.34*W.z),lerp(rough,.13+.19*A.g,W.z));
""",W=factors,S=(stone,"RGB"),G=(moss,"RGB"),T=(dirt,"RGB"),A=(rock,"RGB"),H=(green,"RGB"))
    normal=call(n,-1328,-104,3,"""
float2 grass=float2(.83*B.x+.56*B.y,-.56*B.x+.83*B.y);
float2 slope=lerp(lerp(T.yx,grass,W.y),float2(S.x,-S.y)*.96,W.x);
return normalize(float3(slope*(.91-.61*W.z),1.));
""",W=factors,S=(shape,"RGB"),T=(soil,"RGB"),B=(turf,"RGB"))
    ao=call(n,-1146,444,1,"return .14+.86*lerp(lerp(E,G,W.y),R,W.x);",
            E=(earth,"R"),G=(green,"R"),R=(rock,"R"),W=factors)
    finish(m,n,body,normal,ao,.38)


def house(scans,door):
    # Exterior face is local +Y for every wall module. The inside face gets
    # a papered upper wall with a worn dado below. Original glass stays put.
    m,n=start("Door" if door else "House")
    m.set_editor_property("two_sided",True)
    base,trim,orm=atlas(n,"Leaf" if door else "Cladding","house-wall-kit0","Suburb")
    pos=local(n,-1306)
    world=n("WorldPosition",-5344,492)
    boards=call(n,-4255,-743,2,"return float2(-P.z,P.x)/169.;",P=pos)
    paper=call(n,-4260,652,2,"return float2(P.x+P.y,-P.z)/243.;",P=world)
    wood,grain,masks=pbr(n,scans,"Clapboard",boards,-3441,-1039)
    print_,relief,wall=pbr(n,scans,"Paper",paper,-3436,236)
    stain=scan(n,"PoolPlaster/damp",paper,1672)
    wear=call(n,-2275,-725,4,"""
float skirt=1.-smoothstep(3.,45.,P.z-D.r*62.);

float inner="""+("0." if door else "1.-smoothstep(-1.,1.,P.y)") +""";
float paper=inner*smoothstep(87.,89.,P.z)*(1.-smoothstep(253.,276.,P.z));
float bare=smoothstep(.299,.57,D.g)*.53+.39*skirt;
return float4(skirt,inner,paper,bare);
""",D=(stain,"RGB"),P=pos,B=(base,"RGB"))
    color=call(n,-1426,-1476,4,"""
float3 grain=B*clamp(.43+3.71*W.g,.47,1.44);
float3 paint=lerp(grain,grain.ggg,.26)*float3(.93,.89,.82);
paint=lerp(paint,W*.64,min(.78,G.w+.08))*(1.-G.x*.43);
float3 sash=float3(.104,.121,.114)*clamp(.49+W.r*2.71,.47,1.22);
paint=lerp(paint,sash,G.y*(.77-.36*G.x));
float3 paper=R*float3(1.18,1.12,.986)*(.92+.37*U.r);
float gloss=.45+.38*A.g-.22*G.x;
return float4(lerp(paint,paper,G.z),lerp(gloss,.58+.29*U.g,G.z));
""",G=wear,B=(base,"RGB"),W=(wood,"RGB"),R=(print_,"RGB"),A=(masks,"RGB"),U=(wall,"RGB"))
    normal=call(n,-1415,-197,3,"""
float2 grain=B.xy*.84+float2(W.y,-W.x)*lerp(.61,.29,G.y);
return normalize(float3(lerp(grain,R.xy*.54+B.xy*.13,G.z),1.));
""",B=(trim,"RGB"),W=(grain,"RGB"),R=(relief,"RGB"),G=wear)
    ao=call(n,-1310,342,1,"return .12+.88*A*(.54+.46*lerp(M,R,G.z));",
            A=(orm,"R"),M=(masks,"R"),R=(wall,"R"),G=wear)
    finish(m,n,color,normal,ao,.36)


def plane(scans,key):
    m,n=start(key)
    roof=key=="Tile"
    if roof:base,relief,orm=atlas(n,"Roofing","house-roof-kit0","Suburb")
    else:base,relief,orm=atlas(n,"Boards","house-floor-kit0","Suburb")
    p=n("WorldPosition",-5314,-624)
    uv=call(n,-4258,-972,2,{"Tile":"return float2(P.x,P.y*1.13)/246.;",
        "Parquet":"return float2(P.x,-P.y)/327.;","Floor":"return float2(P.y,-P.x)/209.;"}[key],P=p)
    layer={"Tile":"Shingle","Parquet":"Herring","Floor":"Board"}[key]
    panel,bump,age=pbr(n,scans,layer,uv,-3441,-879)
    wide=call(n,-4361,941,2,"return P.xy/389.;",P=p)
    stain=scan(n,"PoolPlaster/damp",wide,851)
    coat=call(n,-1506,-1431,4,"""
float damp=1.-smoothstep(.1,.4,D.r);
"""+{"Tile":"""float3 color=lerp(B*.55,T*float3(.54,.56,.62),.84);
float rough=.38+.42*U.g-.19*damp;""",
      "Parquet":"""float3 color=lerp(B,T,.92)*float3(.79,.76,.74);
float rough=.26+.26*U.g+.16*damp;""",
      "Floor":"""float3 color=lerp(B*.68,T*.87,.82);
float rough=.48+.28*U.g-.27*damp;"""}[key]+"""
return float4(color*(.76+.23*A.r)*(1.-.19*damp),rough);
""",D=(stain,"RGB"),T=(panel,"RGB"),B=(base,"RGB"),U=(age,"RGB"),A=(orm,"RGB"))
    normal=call(n,-1310,-65,3,'return normalize(float3(N.xy*.33+'+
                ('T.xy' if roof else 'float2(T.x,-T.y)' if key=='Parquet' else 'float2(-T.y,T.x)')+
                '*.73,1.));',T=(bump,"RGB"),N=(relief,"RGB"))
    finish(m,n,coat,normal,call(n,-1030,418,1,"return .14+.86*T*(.59+.41*A);",T=(age,"R"),A=(orm,"R")),.35)


def masonry(scans,key):
    # Flatten onto the dominant face, with the dressed stone texture
    # limited to reveals, plinths and the irons' inner arch.
    m,n=start(key)
    m.set_editor_property("two_sided",True)
    p=n("WorldPosition",-5344,0)
    stem,size={"Masonry":("CurtainWall",171.),"Ashlar":("Facade",258.),
               "Tower":("Facade",203.),"Slate":("Slate",257.)}[key]
    tex=call(n,-4184,-1538,2,"""
float3 N=abs(cross(ddx(P),ddy(P)));
float2 xy=N.z>max(N.x,N.y)?P.xy:float2(N.x>N.y?P.y:P.x,-P.z);
return xy/"""+str(size)+";",P=p)
    uv=call(n,-4185,132,2,"return float2(P.x*.0023+P.y*.0021,-P.z*.0017);",P=p)
    brick,shape,rock=pbr(n,scans,stem,tex,-3312,-1850)
    stain=scan(n,"PoolPlaster/damp",uv,563)
    tint={"Masonry":".79,.73,.66","Ashlar":"1.05,.97,.83","Tower":".85,.63,.53","Slate":".41,.52,.64"}[key]
    tone=call(n,-1344,-1336,4,"""
float z=P.z-(P.x>7200.?1180.:162.);
float course=1.-smoothstep(5.,197.,z-91.*D.g);
float wet=min(.95,.37*course+.49*(1.-smoothstep(.11,.44,D.r)));
float3 paint=lerp(B,dot(B,float3(.22,.66,.12)).xxx,.26)*float3("""+tint+""");
float3 surface=paint*(.71+.51*D.r)*lerp(float3(1.,1.,1.),float3(.49,.55,.39),wet);
return float4(surface,.41+.4*M.g-.24*wet);
""",P=p,B=(brick,"RGB"),D=(stain,"RGB"),M=(rock,"RGB"))
    normal=call(n,-1135,73,3,"return normalize(float3(N.xy*.82,1.));",N=(shape,"RGB"))
    finish(m,n,tone,normal,call(n,-1076,617,1,"return .11+.89*M;",M=(rock,"R")),.38)


def objects(scans,key):
    # Keep every original UV island on the moving props. The micro-texture
    # rides with each hinge, stave or jaw, including while the frame is held.
    m,n=start(key)
    piano=key in ("Piano","Shellac")
    if piano:base,bump,orm=atlas(n,"Piano","grand_piano","Town","1" if key=="Shellac" else "")
    elif key=="Lamppost":base,bump,orm=atlas(n,"Boulevard","street_lamp","Town")
    elif key=="Deck":base,bump,orm=atlas(n,"Roundabout","deck","Town")
    else:
        model,paths={"Clockwork":("Uniform",("nutcracker_color","nutcracker_normal","nutcracker_metal-nutcracker_rough")),
                     "Enamel":("Patrol",("body_color","nrm0","rough0"))}[key]
        uv=n("TextureCoordinate",-5142,-2800)
        sources=[L.load_asset(f"/Game/Imported/Town/{model}/{model}/Textures/"+stem) for stem in paths]
        base,bump,orm=(image(n,-3270,-2960+490*i,a,uv,kind) for i,(a,kind) in enumerate(zip(sources,(SC,SN,HDR))))
    p=local(n,377)
    uv=call(n,-4457,-764,2,"return float2(P.x+.29*P.y,-P.z+.62*P.y)/"+{
             "Piano":"72.","Shellac":"68.","Lamppost":"122.","Deck":"197.","Clockwork":"18.","Enamel":"43."}[key]+";",P=p)
    grain,ridge,wear=pbr(n,scans,"Pump" if key in ("Lamppost","Enamel") else "Board",uv,-3268,-1001)
    rate={"Piano":.018,"Shellac":.023,"Lamppost":.31,"Deck":.34,"Clockwork":.148,"Enamel":.122}[key]
    body=call(n,-1454,-1754,4,"""
float3 grey=dot(B,float3(.29,.62,.09)).xxx;
float age=saturate(.18+W.g*.38-D.g*.31+.12*(1.-M.g));
"""+{
        "Piano":"""float3 hue=lerp(B,grey,.19)*(.76+.36*D.r);
float rough=.29+.38*M.g+.08*age;""",
        "Shellac":"""float3 hue=B*float3(.91,.88,.87)*(.87+.24*D.r);
float rough=.086+.15*M.g+.14*age;""",
        "Clockwork":"""float3 paint=lerp(B,grey,.35)*float3(.81,.73,.63);
float loss=smoothstep(.31,.58,D.g)*.67;
float3 hue=lerp(paint*(.66+.57*D.g),D*.72,loss);
float rough=.27+.32*M.g+.22*age;""",
        "Enamel":"""float3 enamel=lerp(B,grey,.63)*float3(.42,.39,.35);
float3 hue=lerp(enamel,D*.42,min(.45,.20*age+.51*smoothstep(.14,.46,D.r)));
float rough=.22+.29*M.g+.21*age;""",
        "Lamppost":"""float3 hue=lerp(B*.72,D*.41,.19+.34*smoothstep(.13,.39,D.r));
float rough=.29+.23*M.g+.31*W.g;""",
        "Deck":"""float3 hue=lerp(lerp(B,grey,.29),D,.43)*float3(.7,.64,.57);
float rough=.46+.28*M.g-.16*age;"""}[key]+"""
return float4(hue,rough);
""",B=(base,"RGB"),M=(orm,"RGB"),D=(grain,"RGB"),W=(wear,"RGB"))
    normal=call(n,-1388,17,3,"return normalize(float3(B.xy*.93+N.xy*"+str(rate)+",1.));",N=(ridge,"RGB"),B=(bump,"RGB"))
    if key in ("Clockwork","Enamel"):
        ao=call(n,-971,449,1,"return .68+.32*D;",D=(wear,"R"))
    else:ao=call(n,-971,449,1,"return .12+.88*A*(.73+.27*D);",A=(orm,"R"),D=(wear,"R"))
    if key in ("Lamppost","Enamel"):
        output(call(n,-851,924,1,"return .21+.27*M.b;",M=(orm,"RGB")),P.MP_METALLIC)
    finish(m,n,body,normal,ao,.46 if piano else .35)


def build(scans):
    for key in (False,True):
        lawn(scans,key)
        house(scans,key)
    for key in ("Tile","Parquet","Floor"):plane(scans,key)
    for key in ("Masonry","Ashlar","Tower","Slate"):masonry(scans,key)
    for key in ("Clockwork","Piano","Shellac","Lamppost","Deck","Enamel"):objects(scans,key)
    # The real glass insert on the bracket, lit by the same pulse which
    # controls the shadow-casting point light above the camera.
    m,n=start("Bulb")
    pulse=n("ScalarParameter",-2589,329,parameter_name="Magnesium",default_value=0.)
    uv=n("TextureCoordinate",-3237,-479)
    glass=scan(n,"PoolPlaster/damp",uv,-456)
    body=call(n,-1331,-984,4,"return float4(float3(.13,.156,.171)*(.69+M),.119+.23*M);",M=(glass,"R"))
    halo=call(n,-1216,-386,3,"return float3(.71,.84,.91)*A*(.64+.62*M);",M=(glass,"R"),A=pulse)
    output(halo,P.MP_EMISSIVE_COLOR)
    normal=call(n,-1019,46,3,"return normalize(float3(.13*(D.xy-.5),1.));",D=(glass,"RGB"))
    finish(m,n,body,normal,n("Constant",-965,514,r=1.),.44)
