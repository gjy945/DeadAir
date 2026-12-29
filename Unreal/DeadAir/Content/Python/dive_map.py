"""Level 7. The sitting room's floor is perpendicular to the water."""
from math import atan2,cos,degrees,hypot,radians,sin
import random
import unreal as u
from soundings import height
from surfaces import L,motorway_materials

def moving(tag):
    return bool(tag and tag.startswith("Dive") and tag not in ("DiveFloor","DiveSky","DiveBow","DiveArch"))

def assemble(spawn,body,box,p,mats,bulbs,light,looks,hdr,world):
    sky,water,silt,carpet,paint,pane=looks
    stone=L.load_asset("/Game/Imported/Surfaces/M_VolcanicShelf")
    rng=random.Random(723004)
    roll,pick=rng.uniform,rng.choice
    groups={}
    p.update(Pin=L.load_asset("/Engine/BasicShapes/Cylinder"),Ball=L.load_asset("/Engine/BasicShapes/Sphere"),
             Board=L.load_asset("/Engine/BasicShapes/Cube"))
    def pos(x,y,z):return 100*x,100*y,100*z
    def put(k,x,y,z,yaw=0,s=1.,tag=None,solid=False,pitch=0,bank=0,mat=None,rotation=None):
        scale=s if isinstance(s,tuple) else (s,s,s)
        rot=rotation or u.Rotator(yaw=yaw,pitch=pitch,roll=bank)
        if tag:
            ob=body(p[k],pos(x,y,z),yaw,scale,tag,mat,pitch)
            if k in paint:
                for index,slot in enumerate(p[k].get_editor_property("static_materials")):
                    name=slot.get_editor_property("material_interface").get_name().lower()
                    if name.endswith("_lod0"):
                        ob.static_mesh_component.set_material(index,paint[k])
                    elif k=="BellCab" and name=="acrylic":
                        ob.static_mesh_component.set_material(index,paint["Acrylic"])
            if rotation or bank:ob.set_actor_rotation(rot,False)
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
    def bulb(x,y,z,s,key,tag=None):
        ob=put("Ball",x,y,z,s=s,tag=tag,mat=bulbs[key])
        if ob:ob.static_mesh_component.set_cast_shadow(False)
    def lit(x,y,z,tag,lm=425,r=625,t=3180,shade=False):
        c=light(*pos(x,y,z),tag,lm,r,t).get_component_by_class(u.PointLightComponent)
        c.set_cast_shadows(shade)
        return c
    def port(x,y,z,tag,lm=310,blue=False):
        put("SignalLamp",x,y,z,roll(-90,90),1.49)
        bulb(x,y,z+.18,.115,"Blue" if blue else "Apricot",tag+"Glass")
        lit(x,y,z+.24,tag,lm,690,9400 if blue else 2270)
    def line(a,b,rings,offset=.36):
        prev=a
        for i in range(1,rings+1):
            t=i/rings
            x,y,z=[s+(e-s)*t for s,e in zip(a,b)]
            y+=offset*sin(t*3.14159)
            z-=.29*sin(t*3.14159)
            rod(prev,(x,y,z),.044,"Tread")
            if i%5==2:
                put("Ball",x,y,z,s=(.175,.175,.13),mat=mats["Oxide"])
                bulb(x,y,z+.045,.106,"Apricot")
            prev=x,y,z
    spawn(u.PlayerStart,*pos(0,.08,11.12),0,0)
    put("OceanFloor",0,0,0,tag="DiveFloor",solid=True,mat=silt)
    sheet=put("HighWater",0,0,0,tag="DiveWater",mat=water)
    sheet.static_mesh_component.set_cast_shadow(False)
    sheet.static_mesh_component.set_editor_property("bounds_scale",2.2)
    # Local forward runs down the world Z axis. Furniture, walls, the hand
    # and the player's view all go through this same rigid transform.
    fall=u.Rotator(pitch=-90.,yaw=0.,roll=0.).quaternion()
    def room(k,d,v,h,yaw=0,s=1.,tag=None,solid=False,pitch=0):
        q=fall*u.Rotator(pitch=pitch,roll=0.,yaw=yaw).quaternion()
        return put(k,h-1.55,v,4.5-d,s=s,tag=tag,solid=solid,rotation=q.rotator())
    def wall(k,d,v,h,w,b,a,tag=None):
        return box(k,pos(h-1.55,v,4.5-d),pos(w,b,a),tag,pitch=-90.)
    wall("Pile",-4.11,0,-.1,8.36,7.42,.2).static_mesh_component.set_material(0,carpet)
    wall("SmokePaint",-4.11,0,3.65,8.36,7.42,.2)
    wall("Brocade",-8.25,0,1.78,.15,7.28,3.56)
    for side in (-1,1):
        wall("Brocade",-4.12,side*3.64,1.78,8.3,.16,3.56)
        wall("Brine",0,side*2.42,1.78,.15,2.43,3.56)
        for ht in (.08,.95,3.45):
            wall("WakeOak",-4.11,side*3.515,ht,8.3,.106,.155 if ht!=.95 else .044)
        wall("Flake",-.086,1.16*side,1.26,.187,.15,2.55)
        wall("WainscotTile",-4.1,3.53*side,.49,8.25,.028,.88)
    wall("Brine",0,0,3.06,.15,2.46,1.04)
    wall("Flake",-.086,0,2.54,.187,2.46,.12)
    room("GuestLeaf",-.018,-1.11,0.,90.,(1.24,1.,1.2),"DiveDoor",True)
    room("GuestLeaf",-.018,1.11,0.,-90.,(1.24,1.,1.2),"DiveRight",True)
    for side in (-1.,1.):
        wall("WakeOak",-.098,side*2.36,.115,.09,2.24,.23)
        wall("WakeOak",-.098,side*2.36,3.41,.09,2.24,.175)
        room("LightSwitch",-.128,side*1.39,1.31,90.,1.26)
    room("DutyClock",-.122,-2.43,1.69,90.,1.71)
    room("SeaPrint",-.112,2.5,1.32,90.,2.25)
    room("Credenza",-.316,2.45,.0,90.,.91)
    room("NightLamp",-.31,2.82,.601,90.,1.33)
    room("LiBooks",-.316,2.14,.604,96.,.94)
    lit(-.57,2.77,5.06,"DiveWindowGlow",371,411,2420,True)
    put("Board",-.244,-3.398,5.95,s=(1.83,.06,1.66),mat=pane)
    for v in (-.85,-.26,.26,.85):
        wall("WakeOak",-1.45+v,-3.32,1.31,.055,.075,1.91)
    for ht in (.39,1.28,2.22):
        wall("WakeOak",-1.45,-3.32,ht,1.78,.085,.064)
    wall("Flake",-1.45,-3.23,.37,1.91,.39,.084)
    for j,h in enumerate((.12,.45,.765,1.09,1.43,1.755)):
        for i in range(3):
            if (j,i) in ((1,1),(3,0),(4,1)):continue
            room("LiBooks",-2.69+i*.36,3.015,h,roll(130.,227.),roll(1.1,1.53))
    room("BudVase",-2.61,3.06,1.09,120.,1.42)
    room("Porcelain",-2.17,2.99,1.43,42.,.75)
    room("BookOpen",-3.23,-.86,.02,36.,1.46)
    room("BookOpen",-1.61,1.24,.04,-31.,.94)
    room("Settee",-4.86,-2.88,0,3.)
    room("Tea",-3.84,-1.18,0,12.,1.05)
    room("LeadReel",-3.84,-1.18,.535,-18.,1.12,"DiveReel",True)
    room("Tea",-4.75,1.43,0,14.,.93)
    room("Inspection",-4.73,1.28,.48,2.,1.,"Torch",True)
    room("Album",-4.54,1.6,.48,-16.,.64)
    room("Books",-2.31,3.16,0,180.,1.04)
    room("Credenza",-5.15,3.33,0,179.)
    room("Radio",-5.46,3.19,.67,168.,.94)
    room("Portrait",-5.22,3.46,1.33,180.,1.39)
    room("Lounge",-6.86,2.54,0,-128.,.84)
    room("Lounge",-2.16,-2.37,0,32.,.92)
    room("Chair",-.94,.04,0,14.,1.18,"DiveChair")
    room("Drapes",-1.45,-3.28,0,1.,.95)
    room("Porcelain",-2.7,3.09,0,67.)
    room("Pendant",-5.24,-.09,2.75,0,1.)
    room("NightLamp",-5.84,3.22,.67,140.)
    for i in range(11):
        room("LiBooks",roll(-3.,-1.),roll(1.65,2.97),.025,roll(-55,135),roll(.66,1.08))
    for x,y,z,tag,lm,t in ((.97,.07,9.74,"DivePendant",980,3210),(-.39,2.83,10.27,"DiveSide",321,2300),
                           (.35,-2.15,6.3,"DiveTube",692,6770),(-.48,-1.46,8.48,"DiveTea",53,2770)):
        lit(x,y,z,tag,lm,688,t,tag in ("DivePendant","DiveTube","DiveTea"))
    lit(-.54,-2.87,5.8,"DiveSash",1140,628,7540,True)
    for i in range(2):
        put("Pin",1.84,-2.35+.155*i,6.24,s=(.052,.052,1.49),mat=bulbs["Opal"])
    # The grab points at both ends remain reachable with a 2.46 m arm trace.
    rod((-.71,.84,5.78),(-.31,.84,.34),.055,"Tread","DiveRope")
    put("BoatLine",-.65,.82,5.25,76.,.92,"DiveGrip",True,pitch=80.)
    put("BoatLine",-.4,.82,.61,12.,.94,"DiveFoot",True,pitch=78.)
    port(-.36,1.19,.37,"DiveHook",150)

    # At sea the ceiling is the exposed back of the room. Run the old
    # building services across it, broken off at the two torn edges. Keep
    # the rope and the whole opening below the sliding panels clear.
    for face,x in ((1,2.218),(-1,-1.78)):
        box("WetArc",pos(x,0,8.61),pos(.072,7.38,8.34))
        for z in (4.54,8.03,12.73):
            box("Poured",pos(x+.075*face,0,z),pos(.27,7.78,.31))
        for y in (-3.61,-1.41,3.58):
            box("Poured",pos(x+.069*face,y,8.61),pos(.24,.25,8.52))
        for y,z in ((-2.68,8.59),(1.93,10.82),(-.24,5.14)):
            put("Vent",x+face*.13,y,z,90*face,1.23)
    for side in (-1,1):
        box("Brine",pos(.23,3.778*side,8.61),pos(4.29,.101,8.42))
        for z in (4.54,8.03,12.73):
            box("Poured",pos(.28,3.79*side,z),pos(4.46,.24,.31))
        put("Sounder",.34,3.9*side,8.37,180 if side>0 else 0,1.13)
        put("Conduit",.76,3.97*side,4.53,180 if side>0 else 0,1.31)
        put("PipeTray",.24,3.92*side,11.68,0,1.07)
    put("Steam",2.52,.82,5.17,90,1.23)
    put("Junction",2.55,1.92,8.93,90,1.32)
    put("Meter",2.38,-.43,9.16,90,1.42)
    put("Conduit",2.55,-2.41,4.29,90,1.38)
    put("Loom",2.44,2.13,9.46,90,1.13)
    put("PipeTray",2.58,1.03,11.97,90,1.27)
    put("Exhaust",2.44,-2.46,10.44,0,1.18,pitch=-90)
    for y,z1,z2,dia in ((-3.43,3.21,13.28,.159),(-3.08,5.51,13.04,.074),
                         (.55,8.19,13.72,.14),(3.35,3.91,12.18,.261)):
        rod((2.67,y,z1),(2.67,y,z2),dia)
        for i in range(int((z2-z1)/1.45)):
            z=z1+.71+i*1.45
            rod((2.67,y,z),(2.67,y,z+.088),dia+.074,"Rail")
            rod((2.31,y,z),(2.66,y,z),.067)
    # Wind has pulled the lower cable loop clear of the tray. The short
    # broken leads under the sill leave only one line going down to water.
    for a,b,drop,z in ((-3.43,3.35,1.9,12.08),(-3.43,.55,1.02,11.98),
                       (-2.19,3.35,1.62,4.51),(-2.19,3.35,1.36,4.49)):
        last=(2.66,a,z)
        for i in range(1,21):
            t=i/20.
            pt=(2.66+.3*sin(3.14159*t),a+(b-a)*t,z-drop*4*t*(1-t))
            rod(last,pt,.049,"Tread")
            last=pt
    for y,base,length,dx in ((-3.43,3.22,1.13,.23),(-2.29,4.56,2.83,-.36),
                             (3.35,3.94,1.66,.49),(.55,13.71,-.92,.41)):
        tip=(2.67+dx,y+.26,base-length*.58)
        rod((2.67,y,base),tip,.067)
        rod(tip,(2.64+1.37*dx,y+.18,base-length),.053,"Tread")
    put("Sconce",2.74,2.76,5.01,90,1.38)
    bulb(2.84,2.76,5.24,.151,"Apricot")
    lit(3.09,2.72,5.24,"DiveReturnLamp",823,485,2340,True)

    # Furniture washed against the exposed crown of the reef. Leave the
    # armchair's outstretched spear clear of both the wave crest and the rock.
    for a in (.29,1.28,2.14,3.98,5.02,5.61):
        for i in range(26):
            b=a+roll(-.41,.41)
            r=roll(3.67,6.6)
            x,y=19+cos(b)*r/.84,-12+sin(b)*r/1.16
            k=pick(("IsletBoulder","ShoreRock","LavaReef","Pebble"))
            size=roll(.24,1.13)
            put(k,x,y,height(x,y)-.24*size,roll(-180,180),size,pitch=roll(-12.,12.),mat=stone)
    for i in range(8):
        x,y=roll(13.,24.),roll(-14.,-9.5)
        put("Pallet",x,y,height(x,y)-.063,roll(-180.,180.),roll(.69,1.05),bank=roll(-9.,16.))
    put("Skiff",21.91,-8.32,.56,68.,.94,pitch=-17.,bank=14.)
    put("DipNet",21.46,-8.28,1.05,53.,1.57)
    put("Flex",21.,-9.,1.18,67.,1.13)
    for i in range(4):
        x,y=20.3+i*.37,-13.37-i*.13
        put("Settee" if i%2==0 else "Books",x,y,1.15+.62*i,20-38*i,.97,pitch=8*i,bank=6*i)
    for i in range(15):
        x,y=roll(17.5,22.1),roll(-14.82,-11.3)
        put(pick(("Chair","Credenza","FruitBox","Album","SaltCask")),x,y,1.23+roll(0.,.38),roll(-180,180),roll(.65,1.05),bank=roll(-27,42))
    put("Lounge",17.95,-11.48,1.22,61.,.92)
    put("Harpoon",17.86,-10.93,2.08,28.,.95,"DiveSpear",True,8.,11.)
    put("Piano",15.66,-12.13,1.02,9.,.84,bank=16.)
    put("Radio",16.22,-11.85,2.27,41.,.97)
    port(17.24,-11.56,1.74,"DiveIsle",825)
    rod((21,-13,1.),(21.25,-13,6.41),.12)
    port(21.25,-13,6.4,"DiveWatch",1380)
    for i in range(19):
        a=roll(-.45,3.6)
        r=roll(7.,18.)
        put(pick(("Chair","FruitBox","Books","Pall","Tea","Album")),19.+r*cos(a),-12.+r*sin(a),roll(-.67,-.2),
            roll(-180,180),roll(.59,.88),bank=roll(-68.,82.))
    # Sound the severed steam run, or cut the trawl at the wreck. Neither
    # route needs a second visit to the same interaction point.
    put("Sounder",33.29,2.18,-.61,82.,1.04,"DiveGong",True)
    for i in (-1,1):
        put("GasFloat",33.48,2.09+i*1.21,-.58,13.,1.33)
    rod((33.17,3.43,.22),(33.17,3.43,1.66),.087,"Oxide")
    rod((33.17,3.43,1.64),(33.17,3.43,1.68),.32,"Rail")
    rod((33.49,3.27,.42),(33.17,3.43,1.36),.043)
    rod((33.49,.84,.45),(33.17,3.43,1.17),.042)
    for i in range(5):
        put("Board",33.34,1.12+i*.5,.544,roll(0,5),(.72,.47,.06),mat=mats["WakeOak"])
    put("BoatLine",33.31,1.21,.58,18.,.94)
    put("Flex",33.19,2.36,.58,-71.,.93)
    port(33.17,3.43,1.67,"DiveBuoy",1800)
    # Mount the loose drum and lamp on a tilted davit, not in open water.
    put("Anchor",35.1,7.36,-26.46,28.,.82,bank=-18.)
    for y in (6.3,7.66):
        rod((34.27,y,-22.37),(38.61,y,-25.4),.14,"Oxide")
        rod((35.,y,-22.37),(35.9,y,-24.05),.079,"Rail")
        rod((34.3,y,-22.39),(36.3,y,-22.39),.13)
    put("Board",35.,7.,-22.42,s=(1.83,1.62,.086),mat=mats["WakeOak"])
    put("Hose",35.51,6.72,-22.37,-21.,.77)
    # Follow the actual gunwale heights of the wreck. The missing section
    # faces the broken pipe. A crane still hangs over the deck hatch.
    for edge,x0 in enumerate((38.24,45.71)):
        prev=None
        for i in range(9):
            y=6.4+i*.843
            x=x0-i*.085
            z=(-25.38 if not edge else -25.1)+(y-6.)*.125
            top=x+(.11 if edge else -.055),y,z+roll(.8,1.04)
            rod((x,y,z-.32),top,.047)
            if prev and i!=4:
                rod(prev,top,.046)
                rod((*prev[:2],prev[2]-.47),(top[0],top[1],top[2]-.47),.025)
            prev=top
    for i in range(3):
        put("Pallet",39.6+.29*i,14.72+i*.29,-21.98+.16*i,13.-i*8.,1.05,bank=5.)
    put("CoolBox",39.95,15.21,-21.39,134.,1.19,bank=5.)
    put("SaltCask",41.2,14.43,-21.79,-28.,1.1,bank=5.)
    put("GasFloat",43.,16.83,-21.38,14.,1.22,bank=6.)
    put("Flex",41.33,15.18,-21.72,87.,1.6)
    put("BoatLine",40.26,16.62,-21.38,45.,1.74,bank=4.)
    rod((39.2,16.,-21.93),(37.91,16.2,-14.32),.181)
    rod((37.91,16.2,-14.54),(42.53,15.67,-15.17),.097)
    rod((39.35,16.,-17.5),(42.51,15.67,-15.19),.085)
    rod((37.91,16.2,-14.32),(38.5,7.45,-24.82),.033,"Tread")
    rod((37.91,16.2,-14.32),(44.08,15.2,-21.74),.041,"Tread")
    rod((42.47,15.72,-15.19),(42.19,15.43,-19.5),.043)
    put("DipNet",42.19,15.43,-20.04,-63.,2.03,pitch=64.,bank=-19.)
    put("ReachLadder",39.43,13.,-23.51,-84.,1.09,pitch=79.)
    put("Vent",40.91,12.98,-23.57,3.,.87)
    for i in range(22):
        x,y=roll(39.,44.),roll(6.45,11.92)
        put(pick(("Sack","Pallet","FruitBox","GasFloat")),x,y,max(height(x,y),-27.64)-.16,roll(-180.,180.),roll(.68,1.3),bank=roll(-28,24))
    put("Bow",42.,10.81,-28.6,6.,1.07,"DiveBow",True,3.,-5.)
    put("Sounder",36.,7.,-23.87,-76.,1.17)
    put("LeadReel",35.,7.,-22.37,-72.,1.42,"DiveWinch",True)
    port(35.64,7.83,-22.39,"DiveWreck",2700)
    lit(38.7,5.05,-18.5,"DiveKeel",11510,1780,8700,True)
    lit(41.6,10.3,-21.4,"DiveBunk",3900,1180,2630)
    line((33.27,2.1,-.32),(35.1,7.,-22.1),44,1.4)
    line((22.7,-9.22,.47),(35.1,7.,-22.1),49,-.58)
    line((35.,7.,-22.3),(17.,9.,-40.),47,1.)
    for i in range(29):
        x=roll(33.4,50.2)
        y=roll(5.,16.)
        put(pick(("LavaReef","Shale","Pall","FruitBox")),x,y,height(x,y)-.19,roll(-180,180),roll(.38,1.47),bank=roll(-16.,22.))
    # An air bank clips to a chain on its way down to the observation bell.
    put("GasFloat",17.6,9.41,-40.94,22.,1.52)
    put("GasBottle",17.,9.,-40.47,-33.,1.81,"DiveAir",True)
    put("GasBottle",17.6,8.34,-40.67,14.,1.61,pitch=13.)
    port(17.76,9.18,-39.61,"DiveValve",2070,True)
    line((17.6,9.41,-40.28),(6.5,5.81,-49.52),32)
    put("BellCab",6.,5.,-51.75,22.,1.58,"DiveCab",True)
    put("CageLight",7.47,6.13,-49.33,-1.,.78,"DiveAim",True)
    for x,y in ((6.57,5.73),(6.44,6.38)):
        rod((x,y,-49.47),(7.54,y,-49.36),.095)
        rod((x+.17,y,-50.28),(7.53,y,-49.34),.081)
    rod((7.48,5.73,-49.39),(7.48,6.38,-49.39),.17,"Rail")
    rod((6.37,6.24,-49.81),(6.76,7.16,-49.56),.1)
    put("Hose",5.4,4.73,-48.67,65.,.86)
    for j in (0,1):
        rod((5.97+j*.23,4.,-49.),(5.96+j*.24,4.,-47.62+j*.34),.041)
    put("GasBottle",6.07,3.55,-48.73,-31.,1.02,pitch=85.)
    # Two steel guards follow the surveyed acrylic radius. The cylindrical
    # sockets sit where the guards meet the shell, clear of the lamp lever.
    def dome_point(a,t):
        r=1.253
        x=r*cos(a)*cos(t)
        y=.9325*1.58+r*sin(t)
        return (6.+x*cos(.38397)-y*sin(.38397),5.+x*sin(.38397)+y*cos(.38397),
                -51.75+1.205*1.58+r*sin(a)*cos(t))
    for a in (1.02,2.122):
        end=dome_point(a,-.02)
        for i in range(1,25):
            v=dome_point(a,3.18159*i/24.-.02)
            rod(end,v,.043,"Rail")
            if i in (1,23):put("Ball",*v,s=.105,mat=mats["Oxide"])
            end=v
    # Instrument lights on the observation bubble.
    for x,y in ((4.38,6.77),(5.47,7.39)):
        bulb(x,y,-49.57,.093,"OldTube")
        lit(x,y,-49.5,"DiveCockpit"+str(int(x)),163,255,2700)
    lit(7.49,6.39,-48.14,"DiveBell",2690,1220,2960,True).set_editor_property("source_radius",24.)
    port(6.76,7.16,-49.53,"DiveControl",520)
    bulb(8.,6.,-49.,.33,"Opal","DiveBait")
    lit(8.,6.,-49.,"DiveFlash",19330,1930,8450)
    line((5.,4.,-51.73),(-12.,-6.,-63.1),46,.92)
    for i in range(5):
        x=i*.64+3.7
        rod((x,5.,-50.),(x+.55,4.96,-71.4),.044)
    # The scan opens along local +Y. Its actual hollow is off-centre. Aim
    # the three lamps into the hollow, with the last one behind the lip.
    put("SeaArch",-21.,-5.,-67.2,-90.,1.,"DiveArch",True)
    for a in (1.41,-1.3,.58,2.1,-2.,-2.74,.96,-.77):
        x,y=-21.+cos(a)*8.62,-5.+sin(a)*7.41
        z=height(x,y)-1.
        put("GreyCrag",x,y,z,roll(0.,150.),(.93,1.14,roll(1.41,2.51)),bank=roll(-18.,18.),mat=stone)
    for i in range(48):
        a=roll(-3.14159,3.14159)
        if abs(a)<.56:continue
        x,y=-20.+roll(7,12)*cos(a),-6.+roll(6,13)*sin(a)
        put(pick(("GreyCrag","LavaReef","Shale")),x,y,height(x,y)-.61,roll(0,360),roll(.63,1.7),bank=roll(-18.,31.),mat=stone)
    for y in (-9.12,-2.73):
        rod((-12.,y,-67.4),(-12.,y,-61.78),.14)
        rod((-12.,y,-65.),(-10.73,y,-66.94),.078)
        put("Anchor",-11.77,y,-67.19,37.,.54)
        port(-12.,y,-61.78,"DivePost"+str(int(-y)),590)
    rod((-12.,-9.1,-62.1),(-12.,-5.98,-63.08),.037,"Oxide")
    for i in range(15):
        y=-9.+i*.43
        rod((-12.,y,-66.88),(-12.,y+.13,-61.23-.16*abs(i-7)),.041,"Tread","DiveNet"+str(i))
    for i in range(10):
        rod((-12.,-9.,-66.7+i*.52),(-12.,-2.92,-66.7+i*.52),.037,"Tread","DiveNet"+str(15+i))
    for x,y,z,tag,lm,temp in ((-11.,-6.,-61.2,"DiveShelf",5600,7560),(-15.,-6.35,-63.5,"DiveLip",3200,2750),
                             (-19.,-6.,-64.4,"DivePassage",4300,8650),(-4.,-4.,-56.4,"DiveSink",2350,8520)):
        lit(x,y,z,tag,lm,1350,temp)
    # Sparse silty backscatter. Never occludes a trace or casts opaque speck shadows.
    for i in range(1470):
        t=roll(0,1)
        x,y,z=36.-53.*t+roll(-9.,9.),8.-14.*t+roll(-8.,9.),-20.-42.*t+roll(-8.,8.)
        put("Ball",x,y,z,s=roll(.005,.027),mat=bulbs["Milk"])
    motorway_materials([p[k] for k in sorted({k for k,_,_ in groups}) if k not in ("Ball","Pin","Board")])
    for (k,solid,mat),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[k],mat,batch,solid)!=len(batch):raise RuntimeError(k)
    dome=put("Ball",0,0,0,s=8700.,tag="DiveSky",mat=sky)
    dome.static_mesh_component.set_cast_shadow(False)
    bounce=spawn(u.SkyLight,0,0,2400).get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(hdr)
    bounce.set_intensity(1.25)
    sun=spawn(u.DirectionalLight,0,0,7400,122.,-33.)
    key=sun.get_component_by_class(u.DirectionalLightComponent)
    key.set_mobility(u.ComponentMobility.MOVABLE)
    key.set_intensity(8.2)
    key.set_light_color(u.LinearColor(.77,.91,1.,1))
    key.set_editor_property("light_source_angle",3.3)
    key.set_editor_property("contact_shadow_length",.044)
    key.set_editor_property("volumetric_scattering_intensity",.41)
    u.log(f"Sounding line: {sum(len(b) for b in groups.values())} instances")
