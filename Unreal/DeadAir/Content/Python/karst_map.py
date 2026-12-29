"""Level 8. Survey stakes 72–74, the pitch and the living cave."""
from math import atan2,cos,degrees,hypot,sin,pi
import random
import unreal as u
from karst_light import ROCK
from surfaces import L,motorway_materials


def moving(tag):
    return bool(tag and tag.startswith("Pit") and tag[3:] not in ROCK)


def assemble(spawn,body,p,mats,bulbs,light,looks,hdr,world):
    lime,oil,water,timber=looks
    rng=random.Random(8074)
    roll,pick=rng.uniform,rng.choice
    groups={}
    p.update(Pin=L.load_asset("/Engine/BasicShapes/Cylinder"),Ball=L.load_asset("/Engine/BasicShapes/Sphere"),
             Board=L.load_asset("/Engine/BasicShapes/Cube"))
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
        # Survey lamps hang from the spine of an overhead cable. Place the
        # source just below the lens to keep the metal cap out of the cone.
        sx,sy,sz=start
        if sx<131.:
            rod((sx,sy,sz+.37),(sx+.12,sy+.24,sz+11.),.034)
            put("Pin",sx,sy,sz+.3,s=(.66,.66,.109),mat=mats["Oxide"])
            put("Pin",sx,sy,sz+.21,s=(.49,.49,.071),mat=bulbs["Opal"])
            put("StormLight",sx,sy,sz+.35,8.,1.18)
            for j in (-1,1):rod((sx+j*.247,sy,sz+.33),(sx,sy,sz+.73),.026,"SilverRail")

    def wick(x,y,z,tag,lm=445,ice=False):
        put("SignalLamp",x,y,z,roll(0,150),1.43)
        put("Ball",x,y,z+.18,s=(.097,.097,.145),mat=bulbs["Milk" if ice else "Apricot"])
        lit(x,y,z+.32,tag,lm,797,7360 if ice else 2730)
    def cairn(x,y,z,number):
        put("BentPost",x,y,z-.28,90.,.94)
        put("Board",x-.07,y,z+1.47,s=(.06,.56,.36),mat=mats["Hide"])
        # Enamelled route number fixed to actual iron stakes. No guide text.
        strokes={7:"abc",2:"abged",3:"abgcd",4:"fbgc"}
        for j,n in enumerate(divmod(number,10)):
            for mark in strokes[n]:
                i="abcdefg".index(mark)
                dy=(0,1,1,0,-1,-1,0)[i]*.067
                dz=(2,1,-1,-2,-1,1,0)[i]*.061
                size=(.011,.146,.023) if i in (0,3,6) else (.011,.021,.119)
                put("Board",x-.107,y-.113+j*.226+dy,z+1.47+dz,s=size,mat=bulbs["Milk"])
        put("Board",x-.045,y,z+1.16,s=(.105,.135,.071),mat=bulbs["Apricot"])
    def talus(x,y,z,extent,number=13):
        for i in range(number):
            theta=roll(-pi,pi)
            r=extent*roll(.13,1.)
            size=roll(.11,.36)*(1.-.71*r/extent)
            put(pick(("Shard","Chipstone","Nodule","Ledge")),x+r*cos(theta),y+r*sin(theta),z-.02,
                roll(-180,180),size,pitch=roll(-19,12),bank=roll(-23,19),mat=lime)

    for mesh in ROCK:put(mesh,0,0,0,tag="Pit"+mesh,mat=lime,solid=True)
    spawn(u.PlayerStart,*pos(4.12,0,1.08),0)
    # A submerged skiff and the inspection cage carry the last room into this one.
    put("Board",-1.75,-.6,-.24,s=(10.,17.,.06),mat=water)
    put("Skiff",.14,-1.94,-.53,57.,1.23,bank=17.)
    put("GasFloat",2.12,2.06,-.29,66.,.85,bank=28.)
    put("DipNet",2.05,-.9,-.13,68.,1.31)
    put("BoatLine",3.04,1.23,-.14,-31.,1.62)
    lit(.98,-.54,1.42,"SumpHaze",3200,1170,8630,True,(.56,.83,1.))
    cone((3.45,-2.,7.76),(1.,.9,-.7),7200,1900,8490,32.)
    put("Pallet",6.93,-1.24,-.02,-11.)
    put("Box",6.79,-1.09,.13,15.,1.28)
    put("Inspection",6.79,-1.09,.57,-52.,1.36,"Torch",True)
    put("Toolbox",7.12,1.05,0.,-18.,1.67,"PitCase",True)
    put("Flex",7.14,1.04,.456,52.,.43,"PitClip")
    put("ClimbPack",7.82,1.86,-.03,112.,1.1,bank=12.)
    put("BoatLine",7.53,1.46,.004,47.,1.28)
    put("SurveyRoll",7.91,1.14,-.008,29.,.83)
    put("DryTuft",5.7,-2.36,-.044,-12.,.89)
    put("RedCrossKit",6.78,-.74,.13,-14.,.76)
    for j in range(41):
        x,y=roll(3.3,11.3),pick((-1.,1.))*roll(1.55,3.2)
        put(pick(("Chipstone","Shard","Nodule")),x,y,-.035,
            roll(0,360),roll(.05,.24),bank=roll(-12.,16.),mat=lime)
    wick(6.89,-1.57,.15,"WarmSand",336)
    cairn(9.34,1.88,0,72)
    lit(10.76,1.18,2.65,"ChalkFirst",2230,990,4260,True)
    # The hollow rock next to the fork is struck once. The long return
    # loosens dust on the side where the old cavers stashed the rope.
    put("Nodule",13.65,.11,-.22,45.,1.25,mat=lime)
    put("Pin",13.37,.01,1.03,s=(.126,.126,.91),tag="PitChime",solid=True,mat=mats["SilverRail"])
    rod((13.36,-.37,1.27),(13.36,.32,1.27),.084,"HoneyOak")
    put("Toolbox",13.77,-1.,0.,28.,.87)
    wick(13.18,.38,.69,"ForkOil",228)
    for i in range(14):
        put("Chipstone",roll(15.7,16.48),roll(-.53,.53),roll(3.3,3.9),roll(0,360),roll(.04,.14),
            "PitDust"+str(i),mat=lime)
    for side in (-1,1):
        label="L" if side<0 else "R"
        put("Pallet",25.77,side*6.98,-.005,8.)
        put("WreckedCrate",25.9,side*7.,.13,16.)
        put("BoatLine",25.91,side*7.,.74,17.,(1.73,1.73,3.32),"PitCoil"+label,True)
        put("Rucksack",26.3,side*7.82,-.03,116.,1.1,bank=13.)
        wick(25.5,side*7.41,.12,"Return"+label,628,side>0)
        lit(19.34,side*5.46,2.44,"Sand"+label,1690,837,7310 if side<0 else 3550,True)
        lit(29.95,side*5.18,2.86,"SandEnd"+label,1480,817,5460)
        for j,x in enumerate((15.7,18.,21.2,26.4,30.8,35.4,41.)):
            y=side*(3.6 if 18<x<28 else 6.46)
            put(pick(("Spire","Calcite","Boulder")),x,y,-.44,roll(-70,70),roll(.39,.82),mat=lime)
            talus(x,y,0.,2.5,22)
        # Rope is stored on the wall until clipped, then hangs freely to the foot.
        y=1.72*side
        put("Boulder",43.62,y,-.72,28.,1.03,mat=lime)
        put("Pin",43.57,y,.86,s=(.22,.22,.83),tag="PitPin"+label,mat=mats["Oxide"],solid=True)
        put("BoatLine",43.57,y,1.24,22.,.72)
        for z in (1.09,1.16):put("Pin",43.57,y,z,s=(.241,.241,.047),mat=bulbs["Milk"])
        rod((43.63,y,1.15),(48.89,y,1.26),.035,"Canvas")
        rod((48.89,y,1.3),(48.89,y,-63.98),.043,"Canvas","PitLine"+label)
        put("Pin",44.3,side*3.26,.12,s=(.124,.124,2.02),mat=mats["Oxide"])
        wick(44.28,side*3.26,1.14,"WarmWall"+label,595)
    rod((48.89,0.,1.2),(48.89,0.,-63.98),.043,"Canvas","PitTail")
    cone((40.6,-4.,6.79),(44.,-.26,-.6),5900,1370,5310,41.)
    lit(35.,.71,2.16,"LipLoom",1820,976,7420)
    # A mineral curtain and mist on opposite walls warn where to push off.
    for i,(d,side) in enumerate(((17.,-1),(45.,1))):
        for j in range(23):
            x=49.25+j*.091
            y=side*roll(1.19,3.16)
            rod((x,y,-d+roll(3.33,8.1)),(x+.71,y+.32*side,-d-roll(4.8,10.)),
                roll(.009,.041),"Ice")
        lit(50.,side*3.4,1.-d,"CoolJet"+str(i),2150,1140,8950,False,(.52,.88,1.))
        cone((51.,side*2.44,6.-d),(49.,side*2.2,-d-6.2),6900,1590,8210,29.)
    for j in range(86):
        a=roll(0,pi*2)
        z=roll(-62,-1)
        x,y=50.8+5.66*cos(a),6.43*sin(a)
        put(pick(("Nodule","Chipstone","Boulder","Ledge")),x,y,z,roll(0,360),
            (roll(.5,1.22),roll(.46,1.43),roll(.75,2.48)),bank=roll(-41,31),mat=lime)
    for j,depth in enumerate((2,9,27,35,55,60)):
        y=(-1 if j%2 else 1)*3.5
        lit(49.77,y,-depth,"PitWell"+str(j),1740,1080,3630 if j%2 else 7780,True)
        put("StormLight",48.6,y,-depth,0,.97)
        rod((48.6,y,-depth+.1),(46.,y*1.28,-depth+1.),.032,"Rail")
    lit(51.,.35,-60.04,"PitchFoot",3190,1270,7470,True)
    cone((49.1,-1.1,-53.2),(53.,.18,-64.),7600,1460,8790,36.)
    for x,y,a in ((56.,-3.9,-23.),(54.,5.8,35.),(60.5,4.52,77.),(62.4,-5.57,-49.)):
        put("Boulder",x,y,-64.46,a,1.34,mat=lime)
        talus(x,y,-64.,2.94,35)
    cairn(59.5,-2.18,-64.,73)
    put("Flysheet",61.,-3.9,-64.,16.,1.02)
    put("Bedroll",60.4,-3.42,-63.98,79.)
    put("StoveBowl",61.45,-2.64,-63.99,67.)
    put("WaterCan",59.64,-2.78,-64.,-33.)
    wick(61.6,-2.29,-63.94,"Camp",861)
    lit(63.,1.34,-60.48,"Ridge",2610,1150,3950,True)
    put("Pallet",64.97,5.43,-64.04,0.,1.16)
    put("ToolCart",65.17,5.97,-63.83,0.,.95)
    put("Pin",65.,5.33,-63.42,s=(.16,.16,1.37),mat=mats["Oxide"])
    put("Board",64.9,5.24,-63.01,s=(.28,.44,.14),tag="PitSend",solid=True,mat=mats["Rail"])
    put("SignalLamp",65.,5.4,-62.82,19.,1.64,"PitLantern")
    put("Ball",65.,5.4,-62.6,s=.13,tag="PitFilament",mat=bulbs["Apricot"])
    lit(65.,5.4,-62.41,"PitAmber",743,716,2870,True)
    def wirepoint(t):
        return 65.+34.5*t,5.4+2.1*t,-62.32+3.85*t-.55*sin(t*pi)
    for j in range(18):rod(wirepoint(j/18),wirepoint((j+1)/18),.034,"Oxide")
    for part in ("Imago","ForeL","ForeR","HindL","HindR"):
        put(part,92.,6.8,-59.2,0,1.11,"Pit"+part)
    # Exactly nine independent boards separate from the two permanent spans.
    for x,span,tag in ((79.24,14.72,"PitPlate"),(88.,2.81,"PitLoose"),(97.,15.24,"PitLanding")):
        put("Board",x,5.4,-64.185,s=(span,2.28,.29),tag=tag,solid=True,mat=timber)
    for i in range(105):
        x=71.88+.311*i
        if 86.56<x<89.41:continue
        put("Board",x,5.4+roll(-.07,.07),-64.055,roll(-1.4,1.4),(.298,roll(2.37,2.55),.094),
            bank=roll(-1.23,1.38),mat=timber)
    for i in range(9):
        put("Board",86.74+.311*i,5.4,-64.055,s=(.303,2.43,.109),tag="PitPlank"+str(i),mat=timber)
    for side in (-1,1):
        y=5.4+1.23*side
        for j in range(9):
            x=72.+4*j
            put("Board",x,y,-64.79,s=(.126,.139,3.78),pitch=roll(-3.,3.),mat=mats["HoneyOak"])
            if j==8:continue
            for a in range(6):
                x1=x+4*a/6
                x2=x1+4/6
                rod((x1,y,-63.18-.25*sin(pi*a/6)),(x2,y,-63.18-.25*sin(pi*(a+1)/6)),.046,"Canvas")
            if j in (1,4,7) and side==(1 if j==4 else -1):wick(x,y,-62.91,"Bridge"+str(j),497)
    put("Board",88.,6.9,-65.88,s=(32.1,14.,.12),mat=water)
    put("Board",88.,-7.45,-64.294,s=(32.1,15.1,.075),mat=oil)
    for i in range(10):
        x=74.+2.98*i
        y=-5.7+1.39*sin((x-72.)*.285)+(-1 if i%2 else 1)*2.29
        put("GripCast",x,y,-65.29,roll(-180.,180.),roll(1.05,1.44),"PitHand"+str(i),bank=roll(-18,18),mat=oil)
    for i,(x,y,z,size) in enumerate(((75.,.01,-65.,7.5),(81.,-9.55,-65.,9.6),(87.,1.,-65.,12.6),
              (94.,9.9,-67.,12.7),(100.,-.48,-65.,8.6),(98.,-10.,-65.,5.9))):
        put("GripCast",x,y,z,roll(-28.,48.),size,bank=roll(-18.,13.),mat=lime)
        put("Calcite",x,y,z-1.,roll(-80,100),size*.084,bank=roll(-16,18),mat=lime)
        talus(x,y,z+.82,2.6,24)
    for i,(x,y,z) in enumerate(((68.,-3.,-61.),(75.,-7.,-60.),(81.,-4.1,-58.),(88.,-8.1,-59.),
               (97.,-4.,-61.),(102.,-6.,-61.),(78.,7.,-58.),(90.,6.1,-58.),(98.,4.2,-58.),(108.,.4,-60.))):
        lit(x,y,z,"Biota"+str(i),2340 if i<6 else 3180,1120,8100,True,(.57,.86,1.))
        if i in (2,4,6,8):cone((x-2,y+1,z+5.6),(x+2,y,z-5.),8100,1780,4380 if i==6 else 8760,39.)
        if i in (2,4,7):
            rod((x,y,z+.35),(x+.45,y+.73,z+14.),.026)
            put("StormLight",x,y,z-.19,5.,1.43)
            put("Ball",x,y,z,s=(.106,.106,.18),mat=bulbs["Milk"])
        if y>0:continue
        for j in range(18):
            px=x+roll(-.91,.96)
            py=-5.7+1.39*sin((px-72.)*.285)+(-1 if i%2 else 1)*roll(.78,1.26)
            r=roll(.32,1.02)
            put("Gills",px,py,-64.048,roll(-130,130),r)
            if j%3==0:put("Ball",px,py,-64.037+r*.134,s=.039*r,mat=bulbs["Milk"])
    # A flooded timber caisson is the only way to clear the stone sill.
    wick(111.,-2.14,-64.,"PumpLamp",597)
    put("Pump",111.7,-2.34,-64.,36.,1.19)
    for j in range(2):
        y=(-1 if j else 1)*2.75
        for x in (122.4,129.25):
            rod((x,y,-67.),(x,y,-53.),.182)
            rod((x,y,-56.91),(x,y,-56.56),.213,"Rail")
            put("Board",x,y,-55.31,s=(.23,.29,.074),mat=bulbs["Apricot"])
        rod((122.4,y,-53.32),(129.25,y,-53.32),.163)
        rod((121.35,y,-63.86),(120.,y,-61.38),.091)
        put("SaltCask",118.9,y,-63.98,-32.,1.13)
    put("Board",126.,0.,-64.169,s=(8.14,5.37,.343),tag="PitRaft",solid=True,mat=mats["QuayOak"])
    put("Board",126.,0.,-64.44,s=(7.97,5.18,.34),tag="PitFloat",mat=mats["Oxide"])
    put("Board",126.,0.,-64.31,s=(8.07,15.,.081),tag="PitFoam",mat=water)
    put("Board",125.9,2.41,-63.04,s=(7.97,.079,.12),tag="PitRail",mat=mats["Rail"])
    put("Board",127.22,1.12,-63.44,s=(.19,.23,1.18),tag="PitSpindle",mat=mats["Oxide"])
    put("ValveDrum",127.08,1.03,-62.94,0.,1.61,"PitValve",True)
    put("Board",129.12,1.97,-63.4,s=(.12,.12,1.31),tag="PitSill",mat=mats["Oxide"])
    put("Board",129.12,1.97,-62.91,s=(.15,.15,.083),tag="PitPaint",mat=bulbs["Apricot"])
    lit(118.,-.82,-60.33,"LiftRoom",2145,1090,4150,True)
    lit(126.68,-1.32,-61.62,"Caisson",2210,991,5770)
    lit(128.8,-1.21,-54.13,"CaissonHead",2830,1160,3110,True)
    cone((131.,1.13,-47.56),(126.,-.71,-63.),10120,2250,6800,37.)
    # Light filters through old roots before the stone gives way to Level 23.
    for i in range(62):
        x=roll(131.,169.)
        y=pick((-1.,1.))*roll(2.13,8.9)
        put(pick(("Buttress","Branches","NurseLog","ShelfFern")),x,y,-56.53,roll(0,360),
            roll(.77,2.31),bank=roll(-5,12))
        talus(x,y,-56.38,1.81,5)
    for i in range(25):
        x,y=roll(132.,166.),pick((-1.,1.))*roll(4.4,6.68)
        put("Buttress",x,y,-53.35,roll(-19.,19.),(1.88,2.93,1.42),bank=89.)
        put("MossDrape",x,y*.81,-54.51,roll(-24.,24.),roll(1.2,1.98))
        for j in range(3):
            put("ShelfFern",x+roll(-1.2,1.2),y*roll(.42,.93),-56.48,roll(0,360),roll(.56,1.94))
    for j,(x,y,z) in enumerate(((133.,-2.7,-52.3),(142.,-1.6,-49.7),(151.,3.43,-51.3),(162.,-.5,-49.))):
        if j in (1,3):
            put("Buttress",x,y,z+.27,29.,2.44,bank=171.)
            cone((x,y,z),(x+2.8,y+.61,-56.5),4980,1360,6250,48.)
        lit(x,y,-53.1,"Roots"+str(j),1380,1100,5250,False,(.54,1.,.72))
    cairn(157.,2.16,-56.43,74)
    wick(157.,1.78,-56.39,"LastLamp",395)
    for i in range(260):
        x=roll(1.,164.)
        if 43.<x<52. or 119.<x<132.:continue
        z=0. if x<43. else -56.4 if x>130. else -64.
        y=pick((-1,1))*roll(3.8,7.6)
        if 70.<x<105.:y*=1.75
        if 13.<x<34. or 56.<x<68.:y*=1.48
        k=pick(("Nodule","Chipstone","Nodule","Shard","Chipstone"))
        size=roll(.32,1.73)
        # The side chambers have real convex rock hulls. Keep large scree
        # against the outer walls, clear of both coils and their approach.
        if 13.<x<34. and size>.58:
            edge=8.95 if 20.<x<29. else 7.45
            y=(1 if y>0 else -1)*max(abs(y),edge+.25*size)
        put(k,x,y,z-roll(.056,.38),roll(0,360),size,solid=k!="Shard" and size>.83,
            bank=roll(-24,17),mat=lime)
    # Reuse the project's instancing-compatible glTF parent, preserving
    # the source alpha masks on fern leaves, rope fibres and mushroom caps.
    motorway_materials([p[k] for k in sorted({k for k,_,_ in groups}) if k not in ("Ball","Pin","Board","GripCast")])
    for (k,solid,mat),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[k],mat,batch,solid)!=len(batch):raise RuntimeError(k)
    bounce=spawn(u.SkyLight,0,0,620.).get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(hdr)
    bounce.set_intensity(.093)
    u.log(f"Ninth Way: {sum(len(b) for b in groups.values())} instances, five shells and one 64 m pitch")
