"""Level 6. The transducer reads the rendered surface, including the moving leaf."""
import unreal as u
import surfaces as s


def moving(tag):
    return tag in ("EchoWheel","EchoSteel","EchoPhones","EchoWall","EchoSpool","EchoErase")


def assets(load,manifest,transfer,meshes):
    kit={}
    for key,rec in manifest["echo"].items():
        mesh=kit[key]=load(transfer/rec["file"],"/Game/Imported/Echo/"+key,u.StaticMesh)
        if key in ("HushSteel","HushWheel","HushPhones"):
            if not meshes.get_simple_collision_count(mesh):
                if meshes.add_simple_collisions(mesh,u.ScriptCollisionShapeType.BOX)<0:raise RuntimeError(key)
        else:
            u.DAMapAuthor.use_surface_collision(mesh)
        for slot in mesh.get_editor_property("static_materials"):
            s.grade_source(slot.get_editor_property("material_interface"),key)
        s.L.save_loaded_asset(mesh,False)
    return kit


def receiver():
    m,n=s.graph("M_EchoReturn")
    m.set_editor_property("material_domain",u.MaterialDomain.MD_POST_PROCESS)
    def parameter(label,value,i):
        return n("ScalarParameter",-1120,430+182*i,parameter_name=u.Name(label),default_value=value)
    src=n("SceneTexture",-1410,-330,scene_texture_id=u.SceneTextureId.PPI_POST_PROCESS_INPUT0,filtered=True)
    rgb=s.wire(src,n("ComponentMask",-1110,-330,r=True,g=True,b=True,a=False))
    wave=n("Custom",-450,80,description="Binaural range, depth breaks and surface return",
           output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
           inputs=s.ports("Picture","Surface","Ear","Sweep","Listen","Dark","Gain","Heel","Contact"),code="""
// Derive a view-dependent return from real surfaces only. No through-wall markers.
float3 D=Surface-Ear;
float R=max(length(D),1.);
float3 Dx=ddx(Surface), Dy=ddy(Surface);
float3 C=cross(Dx,Dy);
float3 N=C*rsqrt(max(1.e-6,dot(C,C)));
float2 gradient=float2(ddx(R),ddy(R));
float ridge=smoothstep(.004,.023,length(gradient)/R);
float front=abs(dot(N,D/R));
float glint=pow(1.-saturate(front),2.);
float ripple=frac(Sweep-R/1260.);
float age=exp2(-2.86*ripple);
float peak=exp2(-63.*ripple);
float falloff=1.-smoothstep(435.,1090.,R);
float f=max(.014,fwidth(Surface.z*.087));
float elevation=1.-smoothstep(.008,.041+f,abs(frac(Surface.z*.087+.5)-.5));
elevation*=1.-smoothstep(.06,.39,f);
float slice=1.-smoothstep(.004,.034+min(.086,fwidth(R*.019)),abs(frac(R*.019+.5)-.5));
float grain=frac(52.982*frac(dot(floor(Surface.xy*.91+Surface.zz*float2(.19,.53)),float2(.06711,.005837))));
float strength=.88+.135*grain;
float3 body=Picture*(.14+.5*age)+float3(.038,.105,.094)*(.17+front*.67);
float3 echo=body+float3(.36,.79,.62)*(peak*(.25+.32*front)+
    (.055*elevation+.10*slice+.61*ridge+.115*glint)*(.2+age));
float3 wash=lerp(float3(1.,1.,1.),float3(1.38,.81,.64),Gain);
float3 black=Picture*.028+float3(.004,.006,.007);
float3 trace=black+echo*strength*falloff*Listen*wash*smoothstep(12.,38.,R);
// A brief return from the floor. No repeat phase, silhouettes behind
// geometry, held brightness or replacement of the source material.
float reach=190.+247.*Contact;
float t=1.-Heel;
float ageAtPoint=t-R/910.;
float band=exp2(-58.*abs(ageAtPoint));
float damp=(1.-smoothstep(.64*reach,reach,R))*smoothstep(.0,.19,Heel);
float foot=step(0.,ageAtPoint)*exp2(-3.1*abs(ageAtPoint));
float low=1.-smoothstep(-24.,129.,D.z);
float3 toe=Picture*(.37+.38*front)+float3(.075,.104,.112)*(.19+.42*front+.27*elevation);
toe=foot*toe+float3(.40,.61,.64)*(.08*foot*slice+ridge*(.44*foot+.53*band)+.17*band);
trace+=toe*strength*low*damp*Contact*(1.-Listen)*smoothstep(22.,55.,R);
// Absorption starts at the arch, even while the observer is in the lit booth.
float inTunnel=smoothstep(-198.,47.,Surface.x);
return lerp(Picture,trace,max(saturate(Dark),inTunnel));""")
    s.wire(rgb,wave,"Picture")
    s.wire(n("WorldPosition",-1284,-34),wave,"Surface")
    s.wire(n("CameraPositionWS",-1238,185),wave,"Ear")
    for i,key in enumerate(("Sweep","Listen","Dark","Gain","Heel","Contact")):s.wire(parameter(key,0.,i),wave,key)
    s.output(wave,s.P.MP_EMISSIVE_COLOR)
    return s.save(m)


def assemble(spawn,body,box,p,mats,bulbs,light,sky):
    def pos(x,y,z):return x*100.,y*100.,z*100.
    def prop(key,x,y,z,yaw=0.,scale=1.,tag=None,solid=False,pitch=0.,mat=None):
        size=scale if isinstance(scale,tuple) else (scale,)*3
        actor=body(p[key],pos(x,y,z),yaw,size,tag,mat,pitch)
        if not solid:actor.set_actor_enable_collision(False)
        return actor
    def slab(k,x,y,z,w,d,h):
        return box(k,pos(x,y,z),pos(w,d,h))
    def glow(x,y,z,power,radius,tint,shadow=True):
        actor=light(*pos(x,y,z),"HushLamp",power,radius,tint)
        lamp=actor.get_component_by_class(u.PointLightComponent)
        lamp.set_cast_shadows(shadow)
        lamp.set_editor_property("source_radius",24.)
        lamp.set_editor_property("volumetric_scattering_intensity",.23)
    # The same lime-stained fire corridor as the far side of Level 115.
    spawn(u.PlayerStart,*pos(-8.44,-.14,1.02),0.)
    slab("SmokePaint",-7.95,0.,-.12,3.9,2.11,.24)
    slab("SmokePaint",-7.95,0.,2.91,3.9,2.11,.22)
    slab("SmokePaint",-9.9,0.,1.4,.16,2.11,2.8)
    for side in (-1.,1.):
        slab("SmokePaint",-7.95,side*1.05,1.4,3.9,.15,2.8)
        slab("Rail",-7.95,side*.93,.045,3.9,.046,.09)
        slab("SmokePaint",-6.,side*1.84,1.58,.14,1.67,3.16)
        slab("Poured",-4.,side*2.61,1.63,4.,.2,3.26)
        slab("Poured",-2.,side*2.,1.63,.18,1.04,3.26)
    slab("Poured",-6.,0.,3.03,.2,2.13,.46)
    slab("Apron",-4.,0.,-.13,4.,5.22,.26)
    slab("Poured",-4.,0.,3.36,4.,5.22,.2)
    prop("CageLight",-5.77,1.65,2.31,90.,.57)
    prop("Desk",-3.63,-1.86,.003,182.,1.16,solid=True)
    prop("HushPhones",-3.77,-1.51,.928,-26.,1.67,"EchoPhones",True)
    prop("Radio",-3.04,-1.89,.921,172.,1.47)
    prop("BookOpen",-4.41,-1.85,.926,16.,1.09)
    prop("Inspection",-4.41,-1.53,.936,-16.,1.32,"Torch",True)
    prop("Cabinet",-4.96,2.19,.004,180.,1.06,solid=True)
    prop("IndexCartons",-3.14,1.91,.006,12.,.87,solid=True)
    prop("Swivel",-4.97,-1.03,.003,-36.,.95)
    prop("IndexFire",-5.68,1.37,.003,14.,1.05)
    prop("Toolbox",-3.11,1.14,.002,24.,1.13)
    prop("Box",-3.34,1.83,.746,-16.,.87)
    for j in range(3):
        slab("Oxide",-4.01,2.34,2.47+.124*j,4.0,.051,.048)
        slab("Rail",-4.01,-2.38,2.79+.11*j,4.0,.047,.046)
    glow(-7.48,-.44,2.27,94,333,4400)
    glow(-5.28,1.46,2.65,415,480,3050)
    glow(-3.33,-1.56,2.64,537,514,5070)
    # Openings are given in plan view. Each cell has 4 m sides, a 40 cm
    # footing, and separate floor and vault surfaces. Both routes rejoin.
    upper=[
        ("Tube",0,0,90),("Split",4,0,-90),("Split",8,0,90),("Tube",12,0,90),("Split",16,0,-90),
        ("Studio",8,4,180),("Tube",4,-4,0),("Elbow",4,-8,0),("Split",8,-8,-90),
        ("Studio",8,-12,0),("Tube",12,-8,90),("Elbow",16,-8,90),("Tube",16,-4,0)]
    for key,x,y,rot in upper:prop("Hush"+key,x,y,-.4,rot,solid=True)
    prop("HushSteps",20.,0.,-2.6,90.,solid=True)
    for key,x in (("Tube",24),("Baffle",28),("Tube",32),("Studio",36)):
        prop("Hush"+key,x,0.,-2.6,90.,solid=True)
    # Hinged door and wheel retain the relative offsets of the supplied kit.
    prop("HushSteel",27.335,-.0825,-2.09,90.,1.,"EchoSteel",True)
    prop("HushWheel",27.056,.0,-1.10,90.,1.,"EchoWheel",True)
    # The control surface of the surveyed cabinet is .825 m above its floor.
    prop("RelayBox",9.366,4.33,.829,90.,.813,"EchoWall",True)
    prop("SoundBox",8.12,-13.237,.829,1.,1.24,"EchoTrap",True)
    prop("Bakelite",35.52,-1.253,-1.372,-3.,1.51,"EchoSpool",True)
    prop("Tape",36.43,-1.24,-1.371,-8.,1.61,"EchoErase",True)
    prop("BookOpen",35.99,-1.259,-1.372,3.,1.21)
    prop("Album",8.52,-13.18,.827,-12.,1.09)
    prop("Toolbox",7.24,5.21,.829,11.,.96)
    prop("Swivel",7.35,-11.84,.002,52.,.83)
    for x,y,z,angle,k in ((1.77,1.07,.0,32.,.71),(6.81,.99,.0,3.,.89),
            (16.98,-5.06,.0,-17.,.94),(22.98,-1.06,-2.2,-11.,.73)):
        prop("Box",x,y,z+.003,angle,k,solid=True)
    prop("IndexFire",11.72,-1.28,.002,23.,1.11,solid=True)
    prop("ToolCart",13.49,-9.01,.004,12.,.85,solid=True)
    prop("IndexCartons",15.44,-8.81,.001,5.,.74,solid=True)
    prop("Toolbox",31.74,.946,-2.198,17.,1.14,solid=True)
    prop("Radio",37.25,.46,-1.37,97.,.78)
    prop("Box",25.16,1.22,-2.199,-3.,.83,solid=True)
    for x,y in ((2.,0.),(4.,-5.),(8.,-11.49),(11.,-8.),(8.,3.29),(12.,0.),(16.,-4.),(16.,.24)):
        glow(x,y,2.44,373,506,4630 if y<0. else 5570,False)
    for x in (19.,23.,26.,30.,33.,36.):
        glow(x,.29,.56 if x>=23. else 1.51,449,412,4820 if x<34 else 3340,x in (19.,26.,36.))
    bounce=spawn(u.SkyLight,0,0,918.).get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(sky)
    bounce.set_intensity(.079)
    u.log("Echo: 18 lined cells, two routes, one pressure door and a recording booth")
