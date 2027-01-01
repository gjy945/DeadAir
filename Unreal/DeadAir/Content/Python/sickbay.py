"""L188 only. The court and the transfers ward share no live material edits
with either the neon hospital or the pool. Lengths below are centimetres."""
import unreal as u
from surfaces import E,L,P,graph,wire,output,save
from strand_light import call
from shore_finish import finish
from stillness import trio
from furrow_finish import atlas

WALLS={"M_WardRunoff":"Exterior","M_PoolPlaster":"Partitions","M_LimeStucco":"Dado"}
SURFACES={**WALLS,"M_NursesTile":"Terrazzo"}
TRUCK={"YBlanket":("Veil","Ward","Screen","hospital0","Drape"),
       "YBed":("Gurney","Tide","Gurney","hospital0","Cotton"),
       "YBar":("Sheet","Hotel","Linen","basket0","Cotton")}


def begin(label):
    m,n=graph("M_Sickbay"+label)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def wall(scans,label):
    m,n=begin(label)
    pos=n("WorldPosition",-4850,-861)
    plaster=call(n,-4310,-1374,2,"return float2(P.x+P.y,-P.z)/100.;",P=pos)
    damp=call(n,-4330,-79,2,"return float2((P.x+P.y)*.00327,-P.z*.00203);",P=pos)
    lower=call(n,-4320,1211,2,"return float2(P.x+P.y,-P.z)*.005+float2(.31,.13);",P=pos)
    a,n1,r1=trio(n,scans,"Chalk",plaster,-3820,-1881)
    b,n2,r2=trio(n,scans,"Damp",damp,-3820,-565)
    c,n3,r3=trio(n,scans,"Scuff" if label=="Dado" else "Board",lower,-3820,724)
    ext=label=="Exterior"
    # Lintels, projecting sills and their narrow jambs have different bounds.
    # Stay in world space across each seam, with one pair of streaks per bay.
    exposure=call(n,-2410,-1224,3,"""float h=frac((P.z+.25)/450.)*450.;
float u=abs(P.x)>abs(P.y)?P.y:P.x;
float bx=floor((u+300.)/600.);
float bay=u-600.*bx;
float cell=frac(sin(bx*7.13+floor(P.z/450.)*17.4+sign(bay)*4.37)*243.71);
float stain=saturate(.49+1.07*(.41-R.g)+.52*(1.-Q.r)+.36*(.46-B.g));
float crease=(1.-smoothstep(2.,7.+16.*stain,abs(abs(bay)-105.-.055*(72.-h))))*(1.-smoothstep(61.,74.,h));
float toe=(1.-smoothstep(4.,39.+13.*stain,h));
"""+("""float rim=1.-smoothstep(70.,155.,abs(bay));
float mask=crease*(.33+.66*cell)+rim*(1.-smoothstep(40.,77.,h))*.26;
float wet=saturate(.13*stain+.26*toe+.76*mask+.42*(1.-smoothstep(5.,143.,P.z)));
return float3(saturate(wet+.18*stain),.23*toe,wet);""" if ext else """
float band=1.-smoothstep(126.8,127.6,h+.83*(B.g-.51));
float impact=1.-smoothstep(4.,22.,abs(h-104.));
float rubbed=smoothstep(.29,.69,.62*stain+.26*Q.g+.11*cell)*impact;
return float3(saturate(.15*stain+.42*toe+.24*rubbed),band,.53*toe+.14*rubbed);"""),
                  P=pos,R=r1,Q=r2,B=b)
    base="float3(.84,.858,.83)" if ext else "float3(.794,.742,.67)"
    tint=call(n,-1646,-914,4,"""float3 lime=A*"""+base+""";
float3 paint=lerp(C,float3(.126,.181,.175),.32);
float3 c=lerp(lime,paint,X.y*.72);
float3 sediment=lerp(B*float3(.61,.626,.56),c*.43,.33);
float3 face=lerp(c,sediment,saturate(X.x*.89));
float rough=lerp(L.g,S.g,X.y)*.36+.49-.18*X.z;
return float4(face,clamp(rough,.39,.91));""",A=a,B=b,C=c,X=exposure,L=r1,S=r3)
    relief=call(n,-1222,70,3,"""float3 f=lerp(A,C,X.y);
return normalize(float3(f.xy*.43+B.xy*(.17+.48*X.x),max(.65,f.z)));""",A=n1,B=n2,C=n3,X=exposure)
    occ=call(n,-1188,504,1,"return saturate(lerp(lerp(A.r,C.r,X.y),B.r,X.x)*(1.-.23*X.z));",
             A=r1,B=r2,C=r3,X=exposure)
    finish(n,tint,relief,occ,.274)
    return save(m)


def tile(scans):
    m,n=begin("Terrazzo")
    pos=n("WorldPosition",-4701,172)
    uv=call(n,-4100,-1518,2,"return (P.xy+P.z*float2(.49,.35))*.005;",P=pos)
    wide=call(n,-4102,-285,2,"return (P.xy+P.z*.08)*.00192;",P=pos)
    close=call(n,-4110,1102,2,"return (P.xy-P.z*float2(.23,.18))*.00555;",P=pos)
    a,n1,r1=trio(n,scans,"Pebble",uv,-3560,-1791)
    b,n2,r2=trio(n,scans,"Strip",wide,-3560,-574)
    c,n3,r3=trio(n,scans,"Wax",close,-3560,699)
    # Hand polishing, pooled runoff and a pair of 78 cm gauge caster tracks.
    traffic=call(n,-2646,-822,3,"""float track=abs(abs(P.y-2361.)-39.);
float wheelTrail=(1.-smoothstep(1.6,9.,track))*(1.-smoothstep(1120.,1265.,abs(P.x)));
float boundary=1.-smoothstep(160.,310.,abs(abs(P.y)-2220.));
float wet=smoothstep(.24,.78,.26*boundary+.39*B.g+.35*(1.-R.r)+.25*C.g);
float worn=saturate(.34+.09*wheelTrail+.45*(R.g-.53)+.38*(B.r-.24));
return float3(wheelTrail,wet,worn);""",P=pos,B=b,R=r2,C=c)
    coat=call(n,-1598,-1078,4,"""float l=dot(A,float3(.27,.61,.12));
float3 face=lerp(A*float3(.79,.9,.99),l*float3(.68,.723,.701),.72);
float3 grit=lerp(B*.56,C*.57,.32);
float3 base=lerp(face,grit,.5*X.z)*(1.-.25*X.y-.095*X.x);
float gloss=.162+.43*G.g+.098*(R.g-.4)-.18*X.y-.077*X.x+.17*(1.-G.r);
return float4(base,clamp(gloss,.171,.74));""",A=a,B=b,C=c,X=traffic,G=r1,R=r3)
    bump=call(n,-1026,65,3,"return normalize(float3(A.xy*.67+B.xy*.09+C.xy*.085,max(A.z,.66)));",A=n1,B=n2,C=n3)
    def probe(z,y):
        v=call(n,-2504,y,3,f"return P+float3(0.,0.,{z}.);",P=pos)
        return wire(v,n("DistanceToNearestSurface",-2077,y))
    contact=call(n,-1510,1071,1,"return saturate(.6*(1.-smoothstep(1.,17.,Lo))+.48*(1.-smoothstep(5.,36.,Hi)));",
                 Lo=probe(21,1500),Hi=probe(56,1821))
    dark=call(n,-892,-731,4,"return float4(C.rgb*(1.-.32*R),C.a);",C=coat,R=contact)
    ao=call(n,-856,622,1,"return A.r*(1.-.49*R);",A=r1,R=contact)
    finish(n,dark,bump,ao,.348)
    return save(m)


def rig(scans,record):
    label,group,mesh,stem,detail=record
    m,n=begin(label)
    m.set_editor_property("two_sided",True)
    base,normal,arm=atlas(n,mesh,stem,group)
    uv=n("TextureCoordinate",-4890,-944,u_tiling=10.3 if detail=="Drape" else 8.8,v_tiling=9.7)
    color,n2,r2=trio(n,scans,detail,uv,-3847,-1121)
    coat=call(n,-2028,-2267,4,"""float l=dot(C,float3(.27,.61,.12));
float dye=dot(D,float3(.28,.59,.13));
float cloth=saturate((1.-M.b)*smoothstep(.19,.65,M.g));
float3 yarn=lerp(C,l*float3(.87,.98,.96),.327)*(.893+.49*dye);
float3 c=lerp(C*.81,yarn,cloth);
return float4(c,clamp(lerp(.22+.52*M.g,.53+.33*R.g,cloth),.24,.91));""",
              C=(base,"RGB"),D=color,M=(arm,"RGB"),R=r2)
    relief=call(n,-1726,-1251,3,"return normalize(float3(N.xy*.81+D.xy*.56*(1.-M.b),max(.73,N.z)));",
                N=(normal,"RGB"),D=n2,M=(arm,"RGB"))
    occ=call(n,-1110,-461,1,"return A.r*(.82+.18*R.r);",A=(arm,"RGB"),R=r2)
    finish(n,coat,relief,occ,.293)
    output(arm,P.MP_METALLIC,"B")
    return save(m)


def apply(repair,scans,load):
    if repair:
        for label in WALLS.values():wall(scans,label)
        tile(scans)
        for record in TRUCK.values():rig(scans,record)
    labels=(*SURFACES.values(),*(v[0] for v in TRUCK.values()))
    finishes={label:load("Imported/Surfaces/M_Sickbay"+label) for label in labels}
    aliases={**SURFACES,**{m.get_name():k for k,m in finishes.items()}}
    for mat in finishes.values():
        for pin in (P.MP_BASE_COLOR,P.MP_ROUGHNESS,P.MP_NORMAL,P.MP_AMBIENT_OCCLUSION):
            if not E.get_material_property_input_node(mat,pin):raise RuntimeError(mat.get_name())
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L188"):raise RuntimeError("Missing court")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    count=dict.fromkeys(labels,0)
    for actor in actors.get_all_level_actors():
        tag=str(actor.tags[0]) if actor.tags else ""
        for component in actor.get_components_by_class(u.StaticMeshComponent):
            for index in range(component.get_num_materials()):
                mat=component.get_material(index)
                if not mat:continue
                part=TRUCK[tag][0] if tag in TRUCK else aliases.get(mat.get_name())
                if not part:continue
                if repair:
                    actor.modify();component.modify()
                    component.set_material(index,finishes[part])
                if component.get_material(index)!=finishes[part]:raise RuntimeError("Unfinished surface "+part)
                count[part]+=1
    if not all(count.values()):raise RuntimeError("Incomplete courtyard "+str(count))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save court")
    u.log("Ward doors, rail and sill finishes PASS "+str(count))
