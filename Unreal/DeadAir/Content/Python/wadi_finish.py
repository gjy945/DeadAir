"""Photogrammetry in the wadi. One shared surface for the travelling wet patches."""
import unreal as u
from surfaces import wire
from strand_light import call,SC,SN,SM


def read(n,texture,uv,kind,x,y):
    return wire(uv,n("TextureSample",x,y,texture=texture,sampler_type=kind,
                     sampler_source=u.SamplerSourceMode.SSM_WRAP_WORLD_GROUP_SETTINGS),"UVs")


def ground(n,images,base,normal,rough,ao,cliff,frost,wet,pebbles):
    pos=n("WorldPosition",-6690,4430)
    samples=[]
    for i,(name,width,orient) in enumerate((("Hamada",2000.,"float2(.82*P.x-.572*P.y,.572*P.x+.82*P.y)"),
            ("Ruts",2000.,"float2(P.x*.899+P.y*.438,P.y*.899-P.x*.438)"),
            ("Barchan",253.,"P.xy"),("Talus",400.,"float2(.88*P.x-.475*P.y,.475*P.x+.88*P.y)"),
            ("Silt",400.,"float2(.954*P.x+.3*P.y,.954*P.y-.3*P.x)"))):
        y=3734+1240*i
        uv=call(n,-5886,y,2,"return "+orient+f"/{width};",P=pos)
        samples.append(tuple((read(n,images[name+slot],uv,kind,-5051,y+k*391),"RGB") for k,(slot,kind) in
                             enumerate((("Color",SC),("NormalDX",SN),("Masks",SM)))))
    # Two aerial surveys set the colour at a distance. Medium aggregate, silt and fine
    # gravel retain their own normal and roughness data at walking height.
    blend=call(n,-3934,4123,4,"""
float2 q=(P.xy-float2(438.,-127.))*.01;
float camp=1.-smoothstep(4.,19.,length(q*float2(.76,1.08)));
float run=1.-smoothstep(68.,419.,abs(P.y+1312.-462.*sin(P.x*.00073)));
float flats=smoothstep(.32,.86,.42*H.r+.34*R.r+.4*Pe+.27*run);
float bank=length((P.xy-float2(4800.,-4100.))*float2(.8,1.23));
float silt=(1.-smoothstep(522.,870.,bank+126.*(R.r-.38)))*(1.-smoothstep(.62,.98,Wet));
return float4(camp,flats,silt,saturate((1.-Rock)*(1.-Snow)));""",
               P=pos,H=samples[0][0],R=samples[1][0],Pe=pebbles,Rock=cliff,Snow=frost,Wet=wet)
    params=[n("VectorParameter",-3615,5438+i*292,parameter_name="Seep"+k,
              default_value=u.LinearColor(0.,0.,0.,1.)) for i,k in enumerate("ABC")]
    damp=call(n,-2907,5696,1,"""
float3 dist=float3(length(P.xy-A.xy),length(P.xy-B.xy),length(P.xy-C.xy));
float noise=17.*(D.r-.31)+32.*(S.g-.45)+11.*sin(.089*P.x+.012*P.y)*cos(.073*P.y);
float3 moisture=float3(A.b,B.b,C.b);
float3 rim=dist+(1.-moisture)*28.;
float3 mask=(1.-smoothstep(93.+noise,156.+noise,rim))*moisture;
mask*=clamp(.98+.19*(D.r-.44)+.22*(S.g-.51),.76,1.);
return saturate(max(mask.x,max(mask.y,mask.z)));""",
              P=pos,A=params[0],B=params[1],C=params[2],D=samples[2][0],S=samples[4][0])
    def args(channel):
        return dict(zip(("H","R","F","T","S"),(group[channel] for group in samples)))
    tint=call(n,-1465,4050,3,"""
float3 plate=lerp(H,R,L.x);
float3 debris=lerp(F,T,L.y);
float3 earth=lerp(plate,debris,.52)*float3(1.135,1.024,.884);
float3 dry=lerp(Base,earth,saturate(.32+.13*L.x+.17*L.y));
dry=lerp(dry,S*float3(.875,.739,.61),L.z*.59);
return lerp(Base,dry,L.w)*lerp(float3(1.,1.,1.),float3(.458,.398,.337),Damp);""",
              Base=base,L=blend,Damp=damp,**args(0))
    relief=call(n,-1373,4768,3,"""
float2 fine=lerp(lerp(F.xy,T.xy,L.y),S.xy,L.z);
float2 broad=lerp(H.xy,R.xy,L.x);
float2 detail=Base.xy+L.w*(.29*fine+.19*broad);
return normalize(float3(detail*(1.-.11*Damp),max(.46,Base.z)));""",
                Base=normal,L=blend,Damp=damp,**args(1))
    mask=call(n,-1364,5286,2,"""
float2 broad=lerp(H.rg,R.rg,L.x);
float2 grain=lerp(lerp(F.rg,T.rg,L.y),S.rg,L.z);
float2 baked=lerp(float2(AO,Base),.37*broad+.63*grain,L.w*.31);
return float2(baked.x,lerp(baked.y,.361+.234*grain.y,Damp));""",
              Base=rough,AO=ao,L=blend,Damp=damp,**args(2))
    return tint,relief,call(n,-496,5075,1,"return M.y;",M=mask),call(n,-496,5496,1,"return M.x;",M=mask)
