"""Sunset Beach. Open veranda, cut through the headland and a steerable launch."""
import random
import re
from math import atan2,cos,degrees,hypot,radians,sin
from pathlib import Path
import unreal as u
import strand
from surfaces import L,motorway_materials

def moving(tag):
    return bool(tag and tag.startswith("Surf") and tag not in ("SurfFlat","SurfBeachDoor"))

def assemble(spawn,body,box,p,mats,bulbs,light,looks,hdr,world):
    sky,ocean,dry=looks
    rng=random.Random(480012)
    roll,pick=rng.uniform,rng.choice
    groups={}
    cube=L.load_asset("/Engine/BasicShapes/Cube")
    sphere=L.load_asset("/Engine/BasicShapes/Sphere")
    cyl=L.load_asset("/Engine/BasicShapes/Cylinder")
    p.update(Board=cube,Ring=cyl)
    h=strand.height
    def pos(x,y,z):return 100*x,100*y,100*z
    def put(key,x,y,z=0,yaw=0,s=1.,tag=None,solid=False,pitch=0,bank=0,material=None):
        scale=s if isinstance(s,tuple) else (s,s,s)
        where=pos(x,y,z)
        if tag:
            a=body(p[key],where,yaw,scale,tag,material,pitch)
            if bank:a.set_actor_rotation(u.Rotator(roll=bank,pitch=pitch,yaw=yaw),False)
            if not solid:a.set_actor_enable_collision(False)
            return a
        t=u.Transform()
        t.translation=u.Vector(*where)
        t.rotation=u.Rotator(yaw=yaw,pitch=pitch,roll=bank).quaternion()
        t.scale3d=u.Vector(*scale)
        groups.setdefault((key,solid,material),[]).append(t)
    def beach(k,x,y,off=0,*a,**kw):return put(k,x,y,h(x,y)+off,*a,**kw)
    def plank(x,y,z,l,w,d,kind="WakeOak",yaw=0,pitch=0,tag=None,solid=False):
        a=box(kind,pos(x,y,z),pos(l,w,d),tag,yaw,pitch)
        if not solid:a.set_actor_enable_collision(False)
        return a
    def rod(a,b,r,kind="Oxide",tag=None):
        x,y,z=a
        dx,dy,dz=b[0]-x,b[1]-y,b[2]-z
        return put("Ring",x+dx*.5,y+dy*.5,z+dz*.5,degrees(atan2(dy,dx)),
                   (r,r,hypot(dx,dy,dz)),tag,False,degrees(atan2(dz,hypot(dx,dy)))-90,material=mats[kind])
    def glow(x,y,z,size=.1,key="Apricot",tag=None):
        a=body(sphere,pos(x,y,z),0,(size,)*3,tag,bulbs[key])
        a.set_actor_enable_collision(False)
        a.static_mesh_component.set_cast_shadow(False)
        return a
    def practical(x,y,z,k,lm=330,r=430,temp=2350):
        lamp=light(*pos(x,y,z),k,lm,r,temp)
        lamp.get_component_by_class(u.PointLightComponent).set_cast_shadows(False)
        return lamp
    def hurricane(x,y,z,tag):
        put("SignalLamp",x,y,z,31,1.43)
        glow(x,y,z+.187,.088)
        practical(x,y,z+.22,tag)
    spawn(u.PlayerStart,*pos(-92,-31.9,4.27),65,-6)
    body(p["TidalFlat"],(0,0,0),0,(1,1,1),"SurfFlat",dry)
    sheet=body(p["SeaSheet"],(0,0,0),0,(1,1,1),"SurfSea",ocean)
    sheet.set_actor_enable_collision(False)
    sheet.static_mesh_component.set_cast_shadow(False)
    sheet.static_mesh_component.set_editor_property("bounds_scale",2.2)
    # The shore stays open past the two coves. A forest behind the beach and
    # islands on the horizon carry the silhouette well beyond the play space.
    for i in range(225):
        x=roll(-327,324)
        y=roll(-212,-68)
        s=roll(6.,11.)
        beach("Coconut",x,y,-.58,roll(-180,180),s,pitch=roll(-9,8))
        if i%3==0:beach("Feather",x+2,y+3,-.28,roll(-180,180),roll(1.5,3.3))
    for i in range(129):
        x=roll(-157,161)
        y=roll(-65,-43)
        if abs(x)<12:continue
        beach(pick(("Coconut","Coconut","Banana","Feather")),x,y,-.24,roll(-180,180),
              roll(4.25,8.42) if i%4==0 else roll(1.21,2.33))
    for side in (-1,1):
        for i in range(24):
            x=side*roll(109,174)
            y=roll(-49,13)
            beach("GreyCrag",x,y,-2.,roll(-180,180),(roll(.9,1.82),roll(.78,2.),roll(.8,3.)),solid=abs(x)<126)
        for i in range(10):
            x=side*roll(189,451)
            y=roll(26,225)
            if x<0 or x>251:
                put("GreyCrag",x,y,-6.,roll(-150,150),(roll(2.3,6.2),roll(2.2,4.7),roll(2.7,7.1)),bank=roll(-21,19))
    for i,(x,y,s,r) in enumerate(((-100,-18,5.8,-24),(-104,-23,7.8,100),(-74,-28,5.5,-70),(-79,-17,7,20),
            (-104,-5,7.3,-100),(-69,-14,5.7,50),(-61,-17,6.4,-10),(-57,-12,4.7,98),
            (-48,-31,8.3,91),(-43,-16,5.33,46),(-33,-11,6.6,-8),(-25,-35,4.81,38),
            (31,-14,5.6,18),(35,-9,7.4,129),(48,-23,5.1,-50),(51,-30,6.5,98),
            (54,-11,6.7,44),(66,-13,7.8,144),(83,-21,7.6,-30),(84,-15,6.4,28),
            (90,-7,6.8,110),(94,-29,5.33,54),(80,-38,6.9,10),(-9,-17,5.3,72),
            (12,-13,4.7,1),(-16,-34,6.5,34),(16,-38,5.6,120))):
        beach("Coconut",x,y,-.23,r,s,solid=True,pitch=roll(-10,7))
        for j in range(14):
            a,b=x+roll(-3.1,3.1),y+roll(-2.6,2.6)
            if abs(a)<9 or abs(b+24)<1.7:continue
            beach(pick(("Arum","Heliconia","GroveFern","Rush","Agave")),a,b,-.077,roll(-180,180),roll(.45,.97))
        if i%2:beach("Banana",x+1,y-1.8,-.31,r+55,.91)
    for i in range(145):
        x,y=roll(-122,112),roll(-43,2)
        if (abs(x)<46 and abs(y+24)<4) or min(hypot(x-a,y-b) for a,b in ((-92,-30),(68,-27)))<12:continue
        for _ in range(rng.randint(3,9)):
            a,b=x+roll(-2.3,2.3),y+roll(-1.7,1.7)
            beach(pick(("Pebble","CreekStone")),a,b,-.048,roll(0,360),roll(.15,.62))
        if y< -11:beach(pick(("Rush","GroveFern","DryTuft")),x,y,-.095,roll(-175,176),roll(.53,1.16))
    # Furnished houses stand just above the tideline. Sliding glass panels
    # are stacked to one side, the whole ocean frontage is traversable.
    for i,(x,y,z) in enumerate(((-92,-30,3.15),(68,-27,2.91))):
        plank(x,y,z-.051,14.7,11.4,.24,"SaltOak",solid=True)
        # Cut through the wall behind the scanned plaster reveal. The
        # sill and timber muntins support objects and block climbing.
        sx=x+.31
        for a,b in ((x-7.33,sx-.59),(sx+.59,x+7.33)):
            plank((a+b)/2,y-5.64,z+1.92,b-a,.24,3.85,"Chalk",solid=True)
        for a,b in ((0.,1.125),(2.57,3.845)):
            plank(sx,y-5.64,z+(a+b)/2,1.18,.24,b-a,"Chalk",solid=True)
        put("StormSash",sx,y-5.465,z+.16,0,(1.18,1.11,1.12))
        plank(sx,y-5.36,z+1.121,1.53,.4,.083,"SaltOak",solid=True)
        for dx in (-.586,0.,.586):
            plank(sx+dx,y-5.57,z+1.84,.054,.123,1.46,"WakeOak",solid=True)
        plank(sx,y-5.57,z+2.17,1.17,.111,.051,"WakeOak",solid=True)
        put("BudVase",sx+.35,y-5.283,z+1.168,32,1.49)
        put("Planter",sx-.43,y-5.34,z+1.163,8,.98)
        put("GroveFern",sx-.43,y-5.34,z+1.34,39,.26)
        beach("Banana",sx+1.71,y-10.25,-.17,-62,1.08)
        beach("Arum",sx-.3,y-7.25,-.08,27,1.48)
        beach("Feather",sx-2.37,y-12.31,-.25,122,1.04)
        plank(x,y,z+3.94,16.6,12.92,.26,"Poured",solid=True)
        plank(x,y+4.28,z+3.674,16.4,.28,.33,"HoneyOak")
        for end in (-1,1):
            plank(x+end*7.24,y-2.45,z+1.91,.24,6.43,3.82,"Chalk",solid=True)
            for k in (-1,1):
                plank(x+end*(7.05 if k>0 else 3.82),y+4.31,z+1.91,.22,.25,3.82,"HoneyOak",solid=True)
            plank(x+end*7.15,y+2.45,z+.23,.27,3.3,.39,"Chalk",solid=True)
            put("RunnerVine",x+end*7.05,y+4.44,z+1.24,90*end,1.05)
        for j in range(14):
            plank(x-7.56+j*1.155,y,z+3.747,.128,12.44,.194,"WakeOak")
        for j in range(10):
            plank(x+3.82+j*.327,y+3.01,z+1.96,.079,.18,3.67,"SeatOak",yaw=28)
        for j in range(4):
            plank(x-5.71+j*.089,y+3.89,z+1.8,.065,.14,3.44,"SilverRail")
        put("DuskOil",x+3.2,y-5.45,z+1.43,0,2.74)
        put("CabinSofa",x+3.9,y-3.7,z+.074,181,1.14,solid=True)
        put("Kilim",x+3.06,y-1.5,z+.08,17,1.45)
        put("Tea",x+3.44,y-1.63,z+.091,0,1.23,solid=True)
        put("BookOpen",x+3.66,y-1.58,z+.714,-13,1.33)
        put("Heliconia",x+6.32,y-3.72,z+.076,39,1.55)
        put("Credenza",x-3.6,y-5.13,z+.08,180,1.62,solid=True)
        put("HouseLamp",x-4.1,y-5.11,z+1.149,1,1.3)
        practical(x-4.1,y-4.9,z+1.63,"CabinLight"+str(i),710)
        put("SaltCask",x-6.15,y+3.17,z+.07,23,1.12,solid=True)
        put("BathTowels",x+3.29,y+2.58,z+.07,18,1.46)
        put("CoolBox",x+2.92,y+1.82,z+.07,-13,1.07,solid=True)
        put("SandChair",x-2.87,y+3.98,z+.07,25+12*i,1.15,solid=True)
        put("Desk",x-1.4,y-.81,z+.073,0,(1.25,1.07,1.))
        put("FruitBox",x-6.62,y-1.21,z+.07,-2,1.17,solid=True)
        put("FruitPail",x-5.83,y-1.84,z+.07,30,1.17)
        put("SoundBox",x-2.38,y-.7,z+.866,-15,1.3)
        if not i:
            put("Kilim",x+1.17,y+2.9,z+.075,-14,1.06)
            put("SandChair",x+1.16,y+3.1,z+.114,-15,1.12,solid=True)
            put("BoatLine",x+2.95,y+1.83,z+.545,2,.89)
            put("Surfboard",x+3.46,y+3.72,z+1.18,-32,1.07,bank=78)
            put("FruitPail",x+4.17,y+2.6,z+.073,15,1.)
            put("SignalLamp",x+2.33,y+3.15,z+.084,18,1.26)
            put("Inspection",x-1.86,y-1.1,z+.865,-21,1.22,"Torch",True)
            put("DesertScope",x-.791,y-.912,z+.87,18,1.66,"SurfMirror",True)
            put("SurveySheet",x-1.18,y-.69,z+.865,7,.83)
            put("Drapes",x+.25,y-5.1,z+.075,0,(1.67,1.05,1.14))
            put("LiBooks",x-3.01,y-5.12,z+1.16,2,1.4)
        else:
            put("SurveySheet",x-.92,y-.88,z+.872,-12,.78)
            put("LiBooks",x+3.32,y-1.86,z+.714,26,1.04)
            put("Chair",x-2.16,y-2.,z+.076,196,1.08,solid=True)
            put("Bottle",x-1.92,y-.99,z+.87,-5,1.14)
            put("SeaPrint",x-2.8,y-5.43,z+1.74,0,1.67)
            put("Kilim",x-1.35,y-1.73,z+.074,-2,1.46)
            put("SaltCask",x+5.98,y-.64,z+.07,-9,1.29,solid=True)
            put("BoatLine",x+5.93,y-.63,z+1.247,1,1.5)
            put("DipNet",x+6.79,y-1.51,z+1.04,96,1.94,bank=76)
            put("Trolley",x+5.3,y+1.02,z+.08,-23,.93)
            put("Radio",x-1.39,y-.796,z+.87,0,1.17,"SurfRadio",True)
            put("Cord",x-.58,y-.894,z+.88,2,.85)
            put("Flex",x-3,y-5.12,z+1.16,-6,1.)
            put("RescueDish",x-5.6,y+2.49,z+.081,14,1.84)
    for i,(x,y,r) in enumerate(((-99,-10,14),(-75,-13,-28),(-53,-7,28),(62,-9,-13),(95,-11,25))):
        beach("Brolly",x,y,-.24,r,1.29,solid=True,bank=-5.)
        beach("SandChair",x-.61,y+.93,.01,r,1.16,solid=True)
        beach("CoolBox",x+1.4,y+.65,0,-12,1.04,solid=True)
        beach("Surfboard",x-2.3,y+.6,-.016,19,1.18)
    # The two stacks leave a clear optical slit at yaw 68 degrees.
    for x,y,z,w,k,tilt in ((-71,45,-3,(.55,.64,.56),13,6),(-48,45,-4.1,(.64,.74,.51),90,-14),
                           (-109,33,-6,(.94,1.2,1.06),34,24)):
        put("SeaStack",x,y,z,k,w,bank=tilt)
        put("GreyCrag",x-3,y+1,-2.8,k+47,(1.61,1.45,3.33),bank=-tilt*.52)
        for j in range(6):
            put("GreyCrag",x+roll(-10,10),y+roll(-9,9),-1.67,roll(0,180),roll(.61,1.41))
    put("CameraStand",-82,-8,1.04,159,1.02,solid=True)
    put("CameraBody",-82,-8,2.42,158,1.73,"SurfGlass",True)
    hurricane(-83.76,-8.12,1.04,"WestFlicker")
    beach("Dory",-87,-5.03,-.1,58,1.07,solid=True,bank=-13)
    put("Cutter",-117,94,-2.68,98,1.32)
    put("Trawler",-47.2,78,-3.05,97,1.,"SurfTrawler")
    glow(-47.2,78,7.95,.76,"Opal","SurfReply")
    # Wrong rope hangs slack. Pulling the loaded end lifts the lip of the net.
    put("Hatchling",-44,-3,.526,180,.99,"SurfTurtle")
    put("DipNet",-44,-3,.669,15,1.43,"SurfNet")
    for i in range(2):
        x=-45.86+3.72*i
        put("SaltCask",x,-4.12,.52,7,.9,solid=True)
        put("BoatLine",x,-4.12,1.335,0,1.32,"SurfCleat"+str(i),True)
        put("Ring",x,-4,1,0,(.03,.03,1.),"SurfLine"+str(i),material=mats["HoneyOak"])
    beach("Dory",-49,.32,-.18,-42,1.13,bank=12)
    # The rock rib splits into a sandbar to the south and a high crossing.
    for i in range(29):
        x=roll(-18,17)
        if abs(x)<6.8:continue
        put("GreyCrag",x,4.14,1.19,roll(-19,19),(.97,1.,2.5),solid=True,bank=roll(-8,8))
    # Rounded talus, weed and shell hash gather in the lee of the cliff.
    for j in range(96):
        x=roll(-32.,32.)
        if abs(x)<5.2:continue
        y=roll(4.62,6.4)
        beach(pick(("BeachRock","ShoreRock","GreyCrag")),x,y,-.47,roll(0,360),
              (roll(.42,.98),roll(.33,.67),roll(.69,1.63)),bank=roll(-27,32))
    for j in range(164):
        x=roll(-105.,100.)
        if 74<x<84:continue
        y=1.9*sin(.306*x)+roll(-2.4,1.3)
        for _ in range(rng.randrange(2,9)):
            beach(pick(("Pebble","ShoreRock","CreekStone")),x+roll(-1.3,1.3),y+roll(-.44,.44),
                  -.028,roll(-180,180),roll(.054,.257),bank=roll(-20,28))
    for side in (-1.,1.):
        for j in range(12):
            x=side*roll(10,25)
            y=roll(-42,2)
            if abs(y+24)<5.58:continue
            beach("GreyCrag",x,y,-1.53,roll(-86,91),roll(.8,1.49),solid=True)
        for j in range(8):
            x=side*(9.61+j*3.98)
            y=-26.4
            beach("RoughFence",x,y,-.16,0,1.02)
        beach("BentPost",side*11.,-22.34,-.13,32,1.)
        hurricane(side*10.19,-22.51,7.63,"BridgeWick"+str(int(side)))
        beach("SaltCask",side*10.6,-25.1,0,0,1.,solid=True)
        put("Ring",side*10.6,-24.718,8.09,90,(.592,.592,.078),pitch=90,material=mats["Oxide"])
        put("ValveDrum",side*10.6,-24.64,8.09,90,1.34,"SurfBrake"+str(int(side)),True)
        beach("Cord",side*10.65,-25.17,.91,6,1.32)
        for y in (-25.35,-22.65):
            for x in (side*8.9,side*14.2):
                plank(x,y,8.52,.19,.22,2.58,"HoneyOak",solid=True)
                plank(x,y,9.51,.24,.25,.111,"Oxide")
            rod((side*9,y,9.41),(side*14.26,y,7.76),.047)
    # The suspended deck comes up as one body from the bed of the gully.
    # Its four scanned board sections share one smooth collision hull.
    for j in range(4):
        put("OakSpan",-6.51+j*4.34,-24.,7.21,0,(1.085,1.,1.),"SurfDeck"+str(j))
    deck=plank(0,-24.,7.499,17.36,2.67,.202,"WakeOak",tag="SurfLift",solid=True)
    deck.set_actor_hidden_in_game(True)
    deck.static_mesh_component.set_cast_shadow(False)
    for s in range(2):
        y=-25.28+s*2.56
        rod((-9,y,9.4),(9,y,9.4),.056)
        for j in range(2):
            x=-8.43+16.86*j
            rod((x,y,7.42),(x,y,9.43),.053,tag="SurfCable"+str(s*2+j))
    for i,x in enumerate((-22,-6,14,26)):
        y=12.18+.44*sin(x)
        z=h(x,y)
        plank(x,y,z+1.,.16,.16,2.44,"WakeOak",yaw=5,solid=True)
        for j in range(5):plank(x,y,z+.19+.39*j,.192,.184,.162,"Chalk" if j%2 else "Oxide")
        put("SignalLamp",x,y,z+2.23,1,1.21)
        glow(x,y,z+2.385,.093)
    # Slipway. The striped batten and moving carriage use the same datum.
    for x in (77.18,80.82):
        put("Jetty",x,.39,-1.29,0,(.83,1.02,1.))
        plank(x,.39,.791,1.67,10.02,.194,"SaltOak",solid=True)
    plank(79,-4.79,.741,5.44,2.1,.22,"SaltOak",solid=True)
    for y in (-2.,1.25,4.45):
        for x in (76.46,81.56):
            plank(x,y,.59,.21,.22,2.03,"HoneyOak",solid=True)
            put("Ring",x,y,1.43,0,(.324,.324,.116),material=mats["Oxide"])
    for j in range(2):
        plank(78.34+1.32*j,.3,.49,.11,9.82,.115,"Oxide")
    put("SaltCask",77,-3.5,.89,-6,1.19,solid=True)
    put("Ring",77,-3.919,1.754,90,(1.07,1.07,.078),pitch=90,material=mats["Oxide"])
    put("ValveDrum",77,-3.998,1.754,-90,1.86,"SurfCapstan",True)
    # Pointer and target band are visible against the dark barrel head.
    for i in range(-3,4):
        a=radians(i*34)
        plank(77+.465*sin(a),-3.962,1.754+.465*cos(a),.07,.052,.116,"Chalk",pitch=-34*i)
    plank(77,-4.053,1.989,.066,.03,.422,"Oxide",tag="SurfNeedle")
    glow(77,-4.062,2.222,.095,"Apricot","SurfGate")
    put("Skiff",79,-1.35,.52,0,1.,"SurfBoat",True)
    put("SignalLamp",79,0.,1.068,-10,.89,"SurfBow")
    glow(79,0.,1.19,.086,"Apricot","SurfBowLight")
    # A timber bollard gives the loose coil a solid centre. A ray through
    # the middle of a flat ring of rope otherwise hits the deck below it.
    put("Ring",77.69,4.26,1.127,0,(.32,.32,.49),"SurfBollard",True,material=mats["HoneyOak"])
    put("Ring",77.69,4.26,1.327,0,(.47,.47,.10),"SurfHorn",True,material=mats["Oxide"])
    put("BoatLine",77.69,4.26,1.38,8,1.17,"SurfPainter",True)
    put("Ring",78.22,4.17,.98,0,(.027,.027,.96),"SurfTie",material=mats["HoneyOak"])
    hurricane(76.5,4.42,1.69,"SlipFire")
    beach("Anchor",74,-7,.043,29,.77,solid=True)
    beach("BoatLine",75,-5.77,.016,19,1.8)
    beach("FruitBox",82.28,-5.21,0,-39,1.31,solid=True)
    beach("SaltCask",82.53,-6.27,0,1,1.3,solid=True)
    beach("WreckedCrate",73,-12,-.06,3,.9,solid=True)
    beach("Trolley",71.1,-13.43,-.03,40,.92,solid=True)
    beach("Dory",91,-4,-.13,-37,1.22,solid=True,bank=-9.)
    # Shared nautical chart. Each hull collision has a visible volcanic reef.
    source=Path(__file__).resolve().parents[2]/"Source/DeadAir/Soundings.inl"
    marks=re.findall(r"^SHOAL\(([^)]+)\)",source.read_text(),re.M)
    for j,row in enumerate(marks):
        x,y,r,high=map(float,row.split(","))
        tag="SurfRock"+str(j)
        if j in (3,8):
            put("SeaStack",x,y,-2.,j*91.,(r*.074,r*.117,(high+2.)/26.87),tag,bank=9. if j==3 else -8.)
        else:
            put("GreyCrag",x,y,-2.,j*91.,(.182*r,.263*r,(high+2.)/2.9),tag,bank=roll(-10.,12.))
        for i in range(7):
            a=roll(-3.14,3.14)
            w=roll(.034,.084)*r
            put("GreyCrag",x+.58*r*cos(a),y+.58*r*sin(a),-1.34,degrees(a)+90,
                (w,.93*w,(high*roll(.11,.59)+1.34)/2.9),bank=roll(-17,15))
    # A coastal galleon seen through the haze is the first trace of Level 97.
    put("WhiteTower",148,305,-.09,39,1.13,"SurfTower")
    put("TallShip",195,259,-4.,112,.85,"SurfGalleon")
    for i in range(16):
        a=roll(-3.14,3.14)
        put("GreyCrag",148+12*cos(a),305+9*sin(a),-3.,degrees(a),roll(1.21,2.55))
    # The lighthouse origin belongs to the whole island, including the
    # keeper's house. Centre the lens on the lantern room in mesh space.
    a=radians(39)
    lx=148.+1.13*(-5.83*cos(a)-.02*sin(a))
    ly=305.+1.13*(-5.83*sin(a)+.02*cos(a))
    lz=-.09+26.32*1.13
    glow(lx,ly,lz,1.44,"Opal","SurfBeacon")
    practical(lx,ly,lz,"SurfBulb",36000,2310,4790)
    projector=spawn(u.SpotLight,*pos(lx,ly,lz),-91,-9)
    projector.set_editor_property("tags",[u.Name("SurfSearch")])
    cone=projector.get_component_by_class(u.SpotLightComponent)
    cone.set_mobility(u.ComponentMobility.MOVABLE)
    cone.set_editor_property("intensity_units",u.LightUnits.LUMENS)
    cone.set_intensity(468000.)
    cone.set_outer_cone_angle(5.9)
    cone.set_inner_cone_angle(2.36)
    cone.set_editor_property("attenuation_radius",29700.)
    cone.set_editor_property("volumetric_scattering_intensity",1.76)
    cone.set_cast_shadows(False)
    motorway_materials([p[k] for k in sorted({k for k,_,_ in groups}) if k not in ("Board","Ring")])
    for (k,blocking,mat),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[k],mat,batch,blocking)!=len(batch):
            raise RuntimeError("Incomplete coast cluster "+k)
    dome=body(sphere,(0,0,0),0,(8700.,)*3,"SurfDome",sky)
    dome.set_actor_enable_collision(False)
    dome.static_mesh_component.set_cast_shadow(False)
    bounce=spawn(u.SkyLight,0,0,2800).get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(hdr)
    bounce.set_intensity(1.55)
    sun=spawn(u.DirectionalLight,0,0,7200,-112,-6.15)
    sun.set_editor_property("tags",[u.Name("SurfSun")])
    key=sun.get_component_by_class(u.DirectionalLightComponent)
    key.set_mobility(u.ComponentMobility.MOVABLE)
    key.set_intensity(40.)
    key.set_light_color(u.LinearColor(1.,.624,.316,1))
    key.set_editor_property("volumetric_scattering_intensity",.79)
    key.set_editor_property("light_source_angle",.72)
    key.set_editor_property("contact_shadow_length",.062)
    u.log(f"Strand: {len(marks)} charted reefs and {sum(len(b) for b in groups.values())} instanced props")
