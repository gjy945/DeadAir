"""Level 27. A still bath, a hidden feeder and one opening onto black stone."""
from math import atan2,cos,degrees,hypot,sin,pi
import random
import unreal as u
from surfaces import L,motorway_materials


def moving(tag):
    return bool(tag and tag.startswith("Rill") and tag not in ("RillCliff","RillSky","RillStream","RillSource"))


def assemble(spawn,body,p,mats,bulbs,light,looks,haze,hdr,world):
    stone,water,fall,sky,steam=looks
    rng=random.Random(270074)
    roll,pick=rng.uniform,rng.choice
    groups={}
    p.update(Pin=L.load_asset("/Engine/BasicShapes/Cylinder"),Ball=L.load_asset("/Engine/BasicShapes/Sphere"),
             Board=L.load_asset("/Engine/BasicShapes/Cube"),Veil=L.load_asset("/Engine/BasicShapes/Plane"))
    def pos(x,y,z):return 100*x,100*y,100*z
    def put(k,x,y,z,yaw=0,s=1.,tag=None,solid=False,pitch=0,bank=0,mat=None):
        scale=s if isinstance(s,tuple) else (s,s,s)
        rot=u.Rotator(yaw=yaw,pitch=pitch,roll=bank)
        if tag:
            ob=body(p[k],pos(x,y,z),yaw,scale,tag,mat,pitch)
            if bank:ob.set_actor_rotation(rot,False)
            if not solid:ob.set_actor_enable_collision(False)
            return ob
        t=u.Transform()
        t.translation=u.Vector(*pos(x,y,z))
        t.rotation=rot.quaternion()
        t.scale3d=u.Vector(*scale)
        groups.setdefault((k,solid,mat),[]).append(t)
    def rod(a,b,width=.048,key="Oxide",tag=None,solid=False):
        x,y,z=a
        dx,dy,dz=b[0]-x,b[1]-y,b[2]-z
        put("Pin",x+.5*dx,y+.5*dy,z+.5*dz,degrees(atan2(dy,dx)),
            (width,width,hypot(dx,dy,dz)),tag,solid,pitch=degrees(atan2(dz,hypot(dx,dy)))-90.,mat=mats[key])
    def lit(x,y,z,tag,lm=425,r=625,t=3180,shade=False,tint=None):
        c=light(*pos(x,y,z),tag,lm*.54,r,t).get_component_by_class(u.PointLightComponent)
        c.set_cast_shadows(shade)
        c.set_editor_property("volumetric_scattering_intensity",.25 if t>5000 else .59)
        if tint:c.set_light_color(u.LinearColor(*tint,1))
        c.set_editor_property("source_radius",17 if shade else 28)
        return c
    def cone(start,end,lumens,reach,temp,angle):
        x,y,z=(a-b for a,b in zip(end,start))
        lamp=light(*pos(*start),"Mains",lumens*.61,reach,temp)
        lamp.set_actor_rotation(u.Rotator(pitch=degrees(atan2(z,hypot(x,y))),yaw=degrees(atan2(y,x))),False)
        c=lamp.get_component_by_class(u.SpotLightComponent)
        c.set_editor_property("inner_cone_angle",angle*.36)
        c.set_editor_property("outer_cone_angle",angle)
        c.set_editor_property("volumetric_scattering_intensity",.51)
        c.set_cast_shadows(True)
    def wick(x,y,z,tag,lm=445,ice=False):
        put("SignalLamp",x,y,z,roll(0,150),1.43)
        put("Ball",x,y,z+.18,s=(.097,.097,.145),mat=bulbs["Milk" if ice else "Apricot"])
        lit(x,y,z+.32,tag,lm,797,7360 if ice else 2730)

    def flake(x,y,z,count,r):
        for j in range(count):
            a=roll(0,2*pi)
            d=roll(.1,r)
            k=pick(("Chipstone","Pebble","Shard","CreekStone"))
            fx,fy=x+cos(a)*d,y+sin(a)*d
            bed=u.DAMapAuthor.ground_at(shell,u.Vector(*pos(fx,fy,z+.48)),375.)*.01
            sink,spin,slope,tilt,bank=roll(.015,.123),roll(0,360),roll(.11,.63),roll(-11.,11.),roll(-16.,16.)
            if bed< -2. or (x>23. and bed<5.57):continue
            put(k,fx,fy,bed-.023-sink*slope,spin,slope,pitch=tilt,bank=bank)
    def ridge(x):
        u=max(0.,min(1.,(x-23.)/22.))
        t=max(0.,min(1.,(x-22.)/29.))
        y=.67+2.33*t*t*(3.-2.*t)-4.63*sin(2.*pi*t)*sin(pi*t)
        return y,5.18+2.37*u*u*(3.-2.*u)
    shell=put("Thermocline",0,0,0,tag="RillCliff",solid=True,mat=stone)
    put("Rivulet",0,0,0,tag="RillStream",mat=water)
    put("FirstFall",0,0,0,tag="RillSource",mat=fall)
    put("SecondFall",0,0,0,tag="RillSpout",mat=fall)
    put("Veil",0,0,.14,s=(6.2,5.6,1.),mat=water)
    put("Veil",47.,1.3,5.71,s=(51.71,51.,1.),mat=water)
    spawn(u.PlayerStart,*pos(-1.46,.22,1.43),0)
    # Two different sounds meet here. The gauge has a moving brass pointer;
    # its ink mark coincides with 32.2 C. The enamel cup is a depth cue.
    put("BathStair",-1.71,-1.73,-.33,39.,(.16,.18,.091))
    put("Ledge",-.83,-2.13,1.64,-26.,(.92,.51,.39))
    put("Ledge",2.29,.69,-.28,-113.,(.85,.38,.46))
    put("Nodule",-1.05,-1.91,-.21,20.,(.59,.65,.57))
    put("Grate",-1.79,.83,.042,21.,.56)
    put("CoatBench",-1.22,1.58,.064,-19.,.64)
    put("Rucksack",-1.61,1.12,.08,11.,.69)
    put("Inspection",-.58,1.38,.57,-33.,1.36,"Torch",True)
    put("BookOpen",-1.14,1.48,.56,-51.,1.07)
    put("Tape",-1.29,1.32,.58,128.,1.05,"RillTape",True)
    wick(-1.99,-.79,.27,"Underfall",198)
    put("Bedroll",-.21,1.71,.005,177.,1.16)
    put("TinMug",.63,-1.52,.018,37.,1.91,bank=-19.)
    # Valve shaft and analogue thermometer share one axis.
    rod((1.28,-1.41,-.15),(1.28,-1.41,1.81),.096)
    rod((1.28,-1.41,.89),(.92,-1.41,.89),.088)
    put("ValveDrum",.91,-1.41,.89,0.,1.14,"RillDial",True)
    rod((1.12,-1.41,1.6),(1.36,-1.41,1.6),.415)
    rod((1.101,-1.41,1.6),(1.123,-1.41,1.6),.34,"Chalk")
    rod((1.07,-1.41,1.6),(1.135,-1.41,1.6),.051,"SilverRail")
    put("Board",1.048,-1.41,1.6,s=(.016,.022,.293),tag="RillNeedle",mat=mats["Oxide"])
    for i in range(-6,7):
        a=i*pi/12.
        x,y,z=1.093,-1.41+.16*sin(a),1.6+.16*cos(a)
        put("Board",x,y,z,s=(.008,.014,.052 if not i else .027),bank=-15.*i,
            mat=mats["Oxide"] if i else bulbs["Apricot"])
    # The grip is in front of the cascade. The actual mantle climbs into
    # the opening and travels over its lip, preserving the view direction.
    rod((1.51,.001,1.32),(1.51,1.31,1.32),.068,"SilverRail","RillGrip",True)
    for y in (.03,1.29):
        rod((1.51,y,1.32),(2.48,y,1.49),.045)
        put("SkyLadder",2.11,y,-.019,90.,1.13)
    for i in range(13):
        # Local spray rises above the water line, never across the sight target.
        px,py=(1.74,.69) if i%3 else (-.81,-1.72)
        put("Veil",px+.082*sin(i*1.27),py+.59*cos(i*2.81),.27+.12*sin(i*.45),
            90.+16.*i,(1.19,.81,1.),pitch=79.,mat=haze)
    for i in range(9):
        a=i*.68
        flake(1.82*cos(a),1.71*sin(a),-.015,6,.52)
    for i in range(8):
        x,y=roll(-1.2,1.71),roll(-1.29,1.55)
        put("Veil",x,y,roll(.15,.5),roll(-90.,90.),(1.56,1.11,1.),"RillMist"+str(i),pitch=86.,mat=haze)
    cone((-.42,.67,3.77),(.94,-.59,0.),1750,704,5240,43.)
    lit(1.62,.44,2.68,"Underfall",783,520,6870,True,(.56,.83,1.))
    lit(-.93,-1.47,1.38,"Underfall",132,441,3390,False)
    # A shallow channel keeps the ceiling legible when the carried torch is
    # off. Marker studs follow the actual bends and disappear in the vault.
    for i in range(28):
        x=3.27+i*.646
        t=max(0.,min(1.,(x-4.)/18.))
        y=.67+1.24*sin((x-6.2)*.39)*min(1.,max(0.,(x-5.)/2.))
        z=3.26+1.92*t*t*(3.-2.*t)
        if not i%5:
            lit(x,y,z+.93,"RillBounce",315 if i%2 else 178,513,7120,False,(.49,.84,.96))
        if i%3==0:
            put("Ball",x,y+.46,z+.21,s=(.03,.042,.019),mat=bulbs["Apricot"])
        flake(x,y-.46,z,5,.39)
    # A borrowed camera and a flask survive on the last dry projection.
    put("Pallet",22.33,2.14,5.18,90.,(1.36,1.67,3.94))
    put("CameraStand",22.33,2.2,5.77,0.,.91)
    put("CameraBody",22.33,2.2,7.037,90.,1.58,"RillSurvey",True)
    put("Bottle",22.,1.78,5.81,90.,1.31)
    put("Tape",22.48,1.82,5.78,43.,1.1,bank=78.)
    lit(22.19,1.92,7.33,"RillFlash",1,1920,7100,True)
    wick(22.66,1.96,5.8,"RillBounce",322)
    cone((28.,3.,10.17),(22.,1.,5.71),3820,1290,7040,36.)
    # Keep the ridge narrow at the vents. Paired banks of real basalt
    # columns cast the long reflected line visible from the feeder.
    for i in range(35):
        a=i*pi*2/35.
        x=46.+22.26*cos(a)
        y=1.8+19.53*sin(a)
        if x<31. and abs(y)<7.7:continue
        yaw,tall,rake=roll(0,360),roll(.42,1.96),roll(0,360)
        size=roll(.67,1.52)
        if i%5 in (1,2):
            put("ColumnJoint",x,y,4.91,yaw,(.91,1.16,tall),pitch=7.*sin(a),bank=8.*cos(a))
        elif i%3:
            # This scan flares at both ends. Sink the upper bell into the
            # actual roof so it reads as a column instead of a cut-off stump.
            roof=u.DAMapAuthor.ground_at(shell,u.Vector(*pos(x,y,8.4)),-897.)*.01
            if roof>8.42:
                put("Calcite",x,y,4.75,yaw,(.64+.41*tall,.91+.33*tall,(roof-4.75+1.77)/6.17),
                    pitch=3.1*cos(a),bank=3.7*sin(a))
        put("ChalkSet",x-1.5*cos(a),y-2.44*sin(a),4.86,rake,size,bank=-7.*sin(a*3))
        if i%4!=0:put("Granite",x-3.*cos(a),y-3.*sin(a),5.23,rake,(1.52,1.31,.61*tall))
    for i in range(42):
        x=24.+i*.61
        y,z=ridge(x)
        side=1 if i%2 else -1
        flake(x,y+side*1.05,z-.03,6,1.32)
        if i in (9,20,31,39):
            lit(x,y,z+3.72,"Reflection",2150,1355,6710,True,(.52,.79,1.))
        if i in (13,23,34):
            hy=y-side*.68
            gz=u.DAMapAuthor.ground_at(shell,u.Vector(*pos(x,hy,z+.41)),145.)*.01
            if gz<5.4:raise RuntimeError("Cannot seat ridge lantern at "+str(x))
            wick(x,hy,gz-.016,"Reflection",297)
    for sign,label in ((-1,"A"),(1,"B")):
        for i in range(6):
            x=33.9+i*.78
            y,z=ridge(x)
            y+=sign*.68
            put("Veil",x,y,z+.71,roll(-80,80),(2.17,2.84,1.),"RillSteam"+label+str(i),pitch=87.,mat=steam)
            edge=y+sign*.46
            bed=u.DAMapAuthor.ground_at(shell,u.Vector(*pos(x,edge,z+.5)),365.)*.01
            if bed>5.45:put("Shard",x,edge,bed-.105,roll(0,360),.71)
        y,z=ridge(36.)
        lit(36.,y+sign*.63,z+.32,"RillWarn"+label,185,343,2780,False,(1.,.74,.32))
    cone((52.3,4.17,18.1),(39.,7.,5.7),25800,2850,7600,29.)
    cone((47.7,2.05,18.22),(35.1,-.16,5.63),17200,3020,6300,19.)
    for i in range(28):
        x=30.+1.14*i
        py=-5.8+2.3*sin(i*1.36) if i%2 else 12.97+3.*cos(i)
        put("Veil",x,py,5.96+.26*sin(i),i*39.,(7.82,2.08,1.),pitch=79.,mat=haze)
    lit(49.,2.68,13.25,"Reflection",4481,1987,6850,True)
    # Emergency retrieval line. Neither the line nor the cover sheet blocks
    # the capsule while crossing the rim of the opening.
    put("ClimbPack",50.7,3.,7.54,147.,1.12,"RillLine",True)
    put("BoatLine",50.87,2.28,7.58,18.,1.32)
    for i in range(2):
        rod((50.71,3.09+.19*i,7.62),(50.71,3.09+.19*i,21.67),.035,"Canvas","RillLead"+str(i))
    rod((50.5,3.21,21.67),(58.73,3.21,21.67),.19,"Oxide","RillArm")
    rod((58.56,3.21,18.92),(58.56,3.21,21.91),.16,"Oxide","RillPylon")
    # The traveller passes beneath the projecting arm. The two leads wrap a
    # narrow sheave, with a stayed mast and opposing feet on solid rock.
    for i,(a,b,w,finish) in enumerate((
        ((50.71,2.98,21.47),(50.71,3.37,21.47),.41,"Oxide"),
        ((50.71,2.94,21.47),(50.71,3.01,21.47),.53,"SilverRail"),
        ((50.71,3.35,21.47),(50.71,3.42,21.47),.53,"SilverRail"),
        ((50.71,2.9,21.47),(50.71,3.47,21.47),.11,"Oxide"),
        ((58.56,3.21,21.69),(58.56,3.21,23.15),.128,"Oxide"),
        ((58.56,3.21,23.09),(50.74,3.21,21.74),.042,"SilverRail"),
        ((58.56,3.21,23.09),(61.28,1.99,19.),.045,"SilverRail"),
        ((58.56,3.21,23.09),(61.28,4.46,19.),.045,"SilverRail"),
        ((58.56,3.21,19.58),(55.66,3.21,21.67),.111,"Oxide"),
        ((58.56,3.21,20.44),(59.35,4.16,19.),.103,"Oxide"),
        ((58.56,3.21,20.44),(59.35,2.26,19.),.103,"Oxide"))):
        rod(a,b,w,finish,"RillStay"+str(i))
    put("Pin",50.7,3.,18.792,0,(14.21,14.22,.52),"RillSeal",True,mat=stone)
    # An unbroken black horizon, a table laid for one, and a disconnected
    # strip of white tile foreshadow the water rooms across the arch.
    put("Desk",65.72,2.8,18.99,-11.,1.04,solid=True)
    put("Chair",65.46,3.94,19.034,-63.,1.16,solid=True)
    put("ColdCoffee",65.28,3.11,19.825,-41.,1.54,"RillCoffee",True)
    put("BookOpen",65.83,2.54,19.814,95.,.88)
    wick(66.26,3.1,19.83,"RillTable",583)
    lit(64.,3.15,21.5,"RillTable",1088,1007,4510,True)
    for i in range(4):
        put("BathPaver",69.12+i*2.9,.08,19.13,0.,1.,tag="RillTile"+str(i))
    put("PoolArch",76.,.08,19.08,90.,1.1,"RillArch",True)
    put("Veil",78.29,.08,19.19,0,(3.48,3.,1.),"RillBasin",mat=water)
    # A short vaulted return opens onto the next pool. Keep its entire
    # physical doorway free and carry the same tiled sill across the cut.
    for i in range(2):
        put("PoolArch",77.43+i*1.56,.08,19.081,90.,1.1,"RillRecess"+str(i),True)
    for i,sign in enumerate((-1,1)):
        put("BathPaver",77.57,.08+sign*1.53,20.56,0.,(1.12,1.,1.),"RillJamb"+str(i),bank=90.*sign)
    put("BathPaver",77.57,.08,22.29,0.,(1.12,1.,1.),"RillLid",bank=180.)
    put("BathPaver",79.24,.08,20.56,0.,1.08,"RillEnd",pitch=90.)
    put("BathPaver",79.24,.08,22.82,0.,1.08,"RillEndHigh",pitch=90.)
    put("TinMug",77.27,-.23,19.19,-56.,1.84,"RillExit",True)
    lit(77.27,0.,20.49,"RillBeyond",2370,833,5640,True,(.65,.92,1.))
    put("Ball",41.,0,0,s=8270.,tag="RillSky",mat=sky)
    excluded=("Pin","Ball","Board","Veil")
    motorway_materials([p[k] for k in sorted({k for k,_,_ in groups}) if k not in excluded])
    for (k,solid,mat),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[k],mat,batch,solid)!=len(batch):raise RuntimeError(k)
    bounce=spawn(u.SkyLight,0,0,1430.).get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(hdr)
    bounce.set_intensity(.078)
    key=spawn(u.DirectionalLight,0,0,5800.,151.,-63.)
    key.set_actor_rotation(u.Rotator(yaw=151.,pitch=-63.),False)
    sun=key.get_component_by_class(u.DirectionalLightComponent)
    sun.set_mobility(u.ComponentMobility.MOVABLE)
    sun.set_light_color(u.LinearColor(.56,.66,1.,1.))
    sun.set_intensity(2.82)
    sun.set_editor_property("light_source_angle",2.81)
    sun.set_cast_shadows(True)
    u.log(f"Spring: {sum(len(v) for v in groups.values())} fixed details, two feeders and one open roof")
