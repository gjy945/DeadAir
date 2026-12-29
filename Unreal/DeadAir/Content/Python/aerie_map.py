"""Level 63. A hinged span between an observation spur and a flooded courtyard."""
import random
from math import atan2,cos,degrees,hypot,pi,radians,sin,sqrt
import unreal as u
from surfaces import L,motorway_materials

def moving(tag):
    return bool(tag and tag.startswith(("AirSpan","AirHinge","AirBanner","AirShade","AirCount","AirLeaf",
                                        "AirSun","AirSky","AirBreak","AirPlate","AirLatch","AirBell","AirCoil","AirClimb","AirCord","AirTackle","AirBale","AirFall","AirSwing")))

def assemble(spawn,body,p,mats,light,sky,hdr,world):
    rng=random.Random(63039)
    roll,choose=rng.uniform,rng.choice
    groups={}
    cube=L.load_asset("/Engine/BasicShapes/Cube")
    sphere=L.load_asset("/Engine/BasicShapes/Sphere")
    def pos(x,y,z):return (100*x,100*y,100*z)
    def put(key,x,y,z,yaw=0,s=1.,tag=None,solid=False,pitch=0,bank=0,wood=None):
        scale=s if isinstance(s,tuple) else (s,s,s)
        where=pos(x,y,z)
        mat=mats[wood] if wood else None
        if tag:
            a=body(p[key],where,yaw,scale,tag,mat,pitch)
            if bank:a.set_actor_rotation(u.Rotator(roll=bank,pitch=pitch,yaw=yaw),False)
            if not solid:a.set_actor_enable_collision(False)
            return a
        t=u.Transform()
        t.translation=u.Vector(*where)
        t.rotation=u.Rotator(yaw=yaw,pitch=pitch,roll=bank).quaternion()
        t.scale3d=u.Vector(*scale)
        groups.setdefault((key,solid,wood),[]).append(t)
    def beam(x,y,z,l,w,h,yaw=0,pitch=0,finish="HoneyOak",tag=None,block=False):
        a=body(cube,pos(x,y,z),yaw,(l,w,h),tag,mats[finish],pitch)
        if not block:a.set_actor_enable_collision(False)
        return a
    def floor(x,y,z,l,w,yaw=0,pitch=0,tag=None):
        t=radians(pitch)
        dx,dy=.091*sin(t)*cos(radians(yaw)),.091*sin(t)*sin(radians(yaw))
        a=body(cube,pos(x+dx,y+dy,z-.091*cos(t)),yaw,(l,w,.182),tag,None,pitch)
        a.set_actor_hidden_in_game(True)
        a.static_mesh_component.set_cast_shadow(False)
        return a
    def gantry(x,y,z,w,turn=0,h=3.36):
        # Braced posts with metal straps, exposed tenons and overhead foliage.
        dx,dy=cos(radians(turn)),sin(radians(turn))
        def at(a,b,c):return x+a*dx-b*dy,y+a*dy+b*dx,z+c
        for side in (-1,1):
            q=side*w*.5
            beam(*at(0,q,h*.5),.165,.19,h+.18,turn,finish="HoneyOak")
            beam(*at(0,q,.21),.215,.234,.41,turn,finish="Oxide")
            for top in (.43,h-.5,h-.31):
                beam(*at(0,q,top),.192,.203,.044,turn,finish="Trim")
            beam(*at(0,q-side*.344,h-.46),1.026,.139,.16,turn+90,42*side,finish="HoneyOak")
            put("Cord",*at(0,q,h-.16),turn+32,.67)
            put("Tassel",*at(.12,q,h-1.57),turn,(.45,.5,.52))
        beam(*at(0,0,h),.183,w+.73,.195,turn,finish="HoneyOak")
        put("Garland",*at(-.1,.21,h-1.43),turn+90,(w*.313,.63,.49))
        for i in range(5):put("Ivy",*at(0,(i-2)*w*.19,h+.081),turn+137*i,1.06)
    def canopy(x,y,z,w,l):
        for dx in (-l*.5,l*.5):gantry(x+dx,y,z,w,h=3.32)
        for i in (-1,1):
            q=y+i*w*.5
            beam(x,q,z+3.5,l+.71,.18,.197,finish="HoneyOak")
            for j in (-1,1):
                beam(x+j*(l*.5-.48),q,z+2.989,1.34,.127,.19,0,j*42,finish="HoneyOak")
                put("Garland",x+j*l*.24,q,z+1.03,0,(.79,.69,.8))
        for i in range(11):
            xx=x+l*(i-5)*.099
            beam(xx,y,z+3.659,.144,w+1.1,.1,roll(-1.6,1.6),finish="HoneyOak")
            for j in range(3):
                a=(j-1)*.394*w+roll(-.19,.19)
                if abs(a)<.72 and i%4==0:continue
                put("Ivy",xx,y+a,z+3.67,roll(-180.,180.),(1.46,1.79,1.89))
        for i in range(6):
            q=(-1 if i%3 else 1)*(w*.5+.03)
            put("DrapeVine",x+roll(-.54,.54)*l,y+q,z+roll(-.93,1.23),roll(0,160),(.94,.72,.67))
    def disc(x,y,z,r=2.4):
        put("ListeningDisc",x,y,z-.409,0,(r*.5,r*.5,1.),solid=True)
        for i in range(4):
            angle=i*45+11
            beam(x,y,z-.52,r*1.87,.183,.27,angle,finish="HoneyOak")
        for i in range(8):
            a=pi*i/4
            put("Ivy",x+(r-.35)*cos(a),y+(r-.35)*sin(a),z-.038,i*45,roll(.78,1.14))
            if i%3==0:put("RunnerVine",x+r*cos(a),y+r*sin(a),z-8.2,i*45,(1.1,1.1,.8))
    def walk(x1,y1,z1,x2,y2,z2,w=2.7,rail=(-1,1),move=False,far=False):
        dx,dy,dz=x2-x1,y2-y1,z2-z1
        flat=hypot(dx,dy)
        length=hypot(flat,dz)
        yaw,pitch=degrees(atan2(dy,dx)),degrees(atan2(dz,flat))
        fx,fy=dx/flat,dy/flat
        def loc(t,h=0.,side=0.):
            offset=-h*dz/length
            return x1+dx*t+offset*fx-fy*side,y1+dy*t+offset*fy+fx*side,z1+dz*t+h*flat/length
        n=max(1,round(length/4))
        if not far:floor(*loc(.5),length+.02,w-.018,yaw,pitch,"AirHinge" if move else None)
        for i in range(n):
            art="CloudPier" if far else "OakSpan"
            put(art,*loc((i+.5)/n,-.411),yaw,(length/n/4,w/2.73,1),
                "AirSpanDeck"+str(i) if move else None,pitch=pitch)
        for side in rail:
            nr=max(1,round(length/2))
            for i in range(nr):
                put("CloudRail",*loc((i+.5)/nr,-.012,side*(w*.5-.074)),yaw,(length/nr/2,1.,1.),
                    f"AirSpanRail{side}_{i}" if move else None,not far,pitch,wood="SilverRail")
            if far or move:continue
            for j in range(n):
                xx,yy,zz=loc((j+.5)/n,-.26,side*(w*.5-.04))
                beam(xx,yy,zz,length/n,.19,.395,yaw,pitch,finish="HoneyOak")
                xx,yy,zz=loc((j+.05)/n,-.23,side*(w*.5-.04))
                beam(xx,yy,zz,.11,.23,.464,yaw,pitch,finish="Oxide")
                if (j+side)%3==0:
                    put("Ivy",*loc((j+.46)/n,-.015,side*(w*.5-.29)),yaw+67*j,.91)
                    put("Garland",*loc((j+.43)/n,-1.13,side*(w*.5+.05)),yaw,(.78,.62,.64),pitch=pitch)
            for j in range(n):
                if rng.random()<.61:
                    v=choose(("Tassel","DrapeVine","Garland"))
                    q=roll(.61,1.22)
                    depth=(4.22 if v=="DrapeVine" else 3.23)*q
                    put(v,*loc((j+.5)/n,.96-depth,side*w*.5),yaw,q,pitch=pitch)
    def paper(x,y,z,runs=1,turn=0):
        dx,dy=cos(radians(turn)),sin(radians(turn))
        for i in range(runs+1):
            a,b=x+3.71*i*dx,y+3.71*i*dy
            beam(a,b,z+1.59,.10,.10,3.39,turn,finish="HoneyOak")
            if i<runs:put("CloudLamp",a+1.855*dx,b+1.855*dy,z+2.49,turn)
    def vapour(x,y,z,r,d):
        volume=spawn(u.LocalFogVolume,*pos(x,y,z))
        volume.set_actor_scale3d(u.Vector(r,r,r))
        fog=volume.get_component_by_class(u.LocalFogVolumeComponent)
        fog.set_editor_property("radial_fog_extinction",d)
        fog.set_editor_property("height_fog_extinction",.06)
        fog.set_editor_property("fog_albedo",u.LinearColor(.79,.87,.94,1))
        fog.set_editor_property("fog_emissive",u.LinearColor(.48,.55,.66,1))
        return volume
    spawn(u.PlayerStart,0,0,103)
    # The first stretch continues the lamp wire from the icy ridge.
    walk(-4,0,0,2,0,0)
    put("CloudBridge",-19.27,0,-3.509,0,(.85,1.,1.),solid=True)
    for i in range(9):
        put("Moraine",roll(-37,-31),roll(-7,7),-3.,roll(0,360),roll(2.4,4.7))
    disc(4,0,0,2.67)
    canopy(3.55,0,0,3.65,4.36)
    put("Bedroll",4.86,-1.84,.011,43,1.13)
    put("SurveySheet",3.86,-1.1,.479,-16,1.44)
    put("StormLight",2.32,-1.013,.019,54,1.39)
    put("RoughFence",4.05,-1.96,.006,0,(.64,.71,.77))
    for i in range(4):put("Ivy",3.+.51*i,-1.78,.067,i*137,.94)
    put("QuietBench",4,-1.16,.002,-4,(.86,1.18,1.),"AirRest",True,wood="SeatOak")
    put("Inspection",3.46,-1.11,.49,27,1.62,"Torch",True)
    put("ClimbPack",5.25,-1.52,.023,41,.92)
    put("Cord",3.05,-1.71,.032,15,1.11)
    walk(6.27,0,0,12.,0,0)
    paper(-3.,1.29,0.,4)
    disc(14.,0,0,2.59)
    gantry(11.84,0.,0.,2.64)
    put("Beacon",11.84,-.9,1.94,0,.705)
    put("Cord",11.85,-1.24,.04,7,1.33)
    for side in (-1,1):
        y=18.*side
        # The guard is missing only at the outside edge of the exposed span.
        walk(14,1.96*side,0,14,16.17*side,0,2.58)
        disc(14,y,0,2.32)
        walk(15.7,y,0,30.3,y,3.6,1.98,(-side,))
        disc(32,y,3.6,2.34)
        walk(32,16.25*side,3.6,32,2*side,3.6,2.79)
        paper(30.77,side*2.57,3.6,3,90*side)
        for j in range(4):
            x=15.67+4.5*j
            z=(x-15.7)*3.6/14.6
            beam(x,y-side*1.03,z+1.57,.107,.107,3.31,finish="MossBeam")
            put("Tassel",x,y-side*1.03,z+.94,10,(.87,.87,.68),f"AirLeaf{side}_{j}")
        put("Beacon",14,y+side*1.78,-1.74,0,.88)
        put("RoughFence",32+1.51,y,3.6,90,(.66,.79,.78),solid=True)
    disc(32,0,3.6,2.71)
    walk(33.76,0,3.6,35.28,0,3.6,2.,())
    # Three hauling lines, each passing over two separate pulleys. The
    # ropes swap sides ABOVE the player. A side load never blocks a walkway.
    walk(25.3,0,3.6,30.1,0,3.6,2.63)
    beam(25.34,0,4.21,.14,2.54,1.26,finish="HoneyOak",block=True)
    gantry(27.63,0,3.6,2.5)
    for side in (-1,1):
        y=side*2.34
        beam(35.08,y,8.9,.22,.24,11.68,finish="HoneyOak")
        beam(34.3,y,6.83,3.78,.17,.17,pitch=64.,finish="HoneyOak")
        for h in (3.93,4.2,7.06,10.4,13.68,14.35):beam(35.08,y,h,.25,.27,.102,finish="Oxide")
        beam(33.14,y,8.98,.161,.17,11.42,finish="HoneyOak")
        beam(34.11,y,14.41,2.93,.26,.24,finish="HoneyOak")
        put("Garland",34.1,y,11.13,0,(.74,.84,1.06))
        put("RunnerVine",35.25,y,3.75,11,(.76,.77,1.03))
    for x in (35.02,33.21):
        beam(x,0,14.57,.27,5.51,.27,finish="HoneyOak")
        for i in range(3):
            y=(i-1)*(1.64 if x>34 else 1.39)
            put("ValveDrum",x,y,14.37,90,1.35)
            beam(x,y,14.42,.19,.17,.47,finish="Oxide")
    for i in range(3):
        y=(i-1)*1.39
        put("Cord",33.21,y,4.54,-3,1.32,"AirTackle"+str(i),True,pitch=81)
        # These three sets of rope transforms are posed from their exact
        # endpoints in game, including the segment leading to the palm.
        for stem in ("AirCord","AirSwing","AirFall"):
            beam(33.21,y,7.58,.032,.032,5.,finish="HoneyOak",tag=stem+str(i))
        if i!=1:
            put("ClimbPack" if i==0 else "Rucksack",35.02,(i-1)*1.64,3.89,163,1.29,"AirBale"+str(i))
    for i in range(2):
        put("SkyLadder",35.02,0,3.6+3.2*i,90,(1.72,1.32,1.08),"AirClimb"+str(i),True)
    for y in (-.48,.48):beam(35.02,y,7.21,.13,.12,7.4,finish="MossBeam")
    walk(35.34,0,10,41.27,0,10,2.68)
    disc(43.2,0,10,2.48)
    walk(43.2,-1.91,10,43.2,-9.11,10,2.64)
    disc(43.2,-11,10,2.72)
    canopy(43.2,-11.,10.,3.4,3.54)
    put("WreckedCrate",42.,-11.72,10.,-8.,1.03)
    put("SurveySheet",42.33,-11.11,10.024,7.,1.41)
    put("Cord",42.81,-11.94,10.,35.,1.07)
    put("Tripod",44.37,-11.38,10.01,18,.94)
    put("DesertScope",44.37,-11.38,11.28,-105,2.16,"AirGlass",True)
    put("SurveyRoll",43.06,-12.21,10.015,74,1.35)
    put("RoughFence",43.12,-12.81,10.,9,(.71,.88,.76),solid=True)
    # One moving break frames three hanging clusters. These are physical
    # lanterns, also visible from the deck without using the binoculars.
    beam(65,-18,17.44,.17,13.2,.19,finish="MossBeam")
    for side in (-1,1):
        beam(65,-18+6.34*side,13.7,.19,.19,7.6,finish="WakeOak")
        for j in range(7):
            put("DrapeVine",62.+roll(-.3,.3),-17.1+side*(4.84+j*.72),8.28+roll(-.16,.16),
                roll(-29,29),(1.93,1.9,2.26),f"AirShade{side}_{j}")
    for side in (-1,1):
        beam(65,-18+side*5.59,16.63,2.18,.13,.14,90,44*side,finish="HoneyOak")
        put("RunnerVine",65,-18+side*6.37,-.44,11,(1.82,1.9,1.72))
        put("Garland",65,-18+side*4.63,14.62,90,(1.21,.78,.89))
    for col in range(3):
        beam(65,-20.86+2.86*col,15.23,.033,.033,4.29,finish="HoneyOak")
        for index in range(3):
            put("Beacon",65,-20.86+2.86*col,16.-index*1.45,0,.71,f"AirCount{col}_{index}")
    walk(45.1,0,10,51.83,0,10)
    paper(45.28,1.28,10,2)
    disc(56.1,0,10,5.14)
    gantry(58.31,0.,10.,7.31,h=3.9)
    for i in (-1,1):
        beam(57.72,i*3.67,11.18,2.86,.16,.17,0,63,finish="HoneyOak")
        for h in (10.31,10.46,13.17,13.51):beam(58.32,i*3.67,h,.25,.26,.084,finish="Oxide")
    # Three spring boards. Count the rope coils, then step on the timber.
    for i in range(3):
        y=2.58*(i-1)
        put("OakSpan",56.86,y,9.744,0,(.58,.695,.85),"AirPlate"+str(i),True,wood="WakeOak")
        for j in range(i+1):
            put("Cord",57.57,y+(j-i*.5)*.49,10.109,17*j,.88,f"AirCoil{i}_{j}")
        beam(58.31,y,12.11,.026,.026,3.45,finish="Oxide")
        put("Cord",58.31,y,13.67,0,.63)
        put("Beacon",58.31,y,10.23,0,.34,"AirBell"+str(i))
    beam(59.72,.83,10.49,.25,.23,1.,finish="HoneyOak")
    for z in (10.13,10.26,10.81,10.94):beam(59.72,.83,z,.28,.27,.076,finish="Oxide")
    put("ValveDrum",59.59,.83,10.62,-2.,1.09)
    put("Cord",59.65,1.24,10.035,52,.94)
    for y in (-1.16,1.16):
        beam(60.62,y,10.55,.16,.17,1.18,finish="HoneyOak")
        for z in (10.04,10.99):beam(60.62,y,z,.19,.2,.093,finish="Oxide")
    put("Cord",59.72,.83,10.997,0,1.16,"AirLatch",True)
    # Both rails and the collision ribbon rotate with the timber about
    # the same pin. There is no load-bearing geometry before it docks.
    walk(61.10,0,10,81.10,0,10,2.47,move=True)
    put("Garland",71.10,0,6.54,0,.93,"AirSpanSwag")
    disc(84.3,0,10,3.62)
    gantry(83.64,0.,10.,3.55,h=3.49)
    put("ClimbPack",84.76,-2.15,10.028,75,.92)
    put("Bedroll",85.14,-1.9,10.041,26,1.07)
    disc(107.3,0,10,3.62)
    # Upper hand traverse and the lower, roofed alternative.
    for x in (86.59,104.94):
        for side in (-1,1):beam(x,side*.71,11.26,.144,.14,2.85,finish="WakeOak")
    for side in (-1,1):beam(95.76,.68*side,12.58,18.72,.137,.21,finish="MossBeam")
    for i in range(29):
        beam(86.65+i*.65,0,12.43,.093,1.4,.097,finish="HoneyOak")
    for x in (86.6,104.89):
        for side in (-1,1):
            for h in (10.16,11.21,12.43):
                beam(x,side*.71,h,.187,.174,.137,finish="Oxide")
            put("DrapeVine",x,side*.81,8.57,8.,(.74,.68,.93))
            put("Cord",x,.71*side,12.636,7,.76)
    for i in range(7):
        for side in (-1,1):
            put("Garland",87.95+2.62*i,.78*side,10.66+roll(-.16,.13),0,(.81,.42,.61))
    for i,x in enumerate((86.31,105.18)):
        put("Cord",x,-.71,11.13,-14,1.05,"AirGrip"+str(i),True,pitch=71)
    walk(84.3,3.,10,84.3,14.,6.8,2.74)
    walk(107.3,3.,10,107.3,14.,6.8,2.74)
    for x in (84.3,107.3):disc(x,16.,6.80,2.66)
    put("CloudBridge",95.8,16.,3.30,0,(.645,.83,1.))
    floor(95.8,16.,6.82,19.38,3.96)
    for side in (-1,1):
        beam(95.8,16.+side*1.95,7.43,16.32,.15,1.28,finish="HoneyOak",block=True)
        paper(89.38,16.+side*1.47,6.8,3)
        for x in (89.,95.,102.):put("Garland",x,16.+side*1.84,7.06,0,1.)
    # The final landing fans out into three similar, unguarded ends.
    walk(110.22,0,10,112.73,0,10)
    disc(115.,0,10,3.08)
    canopy(114.78,0,10,4.,4.1)
    put("QuietBench",115.,-1.21,10.01,-6,(.85,1.18,1.),"AirListen",True,wood="SeatOak")
    for side in (-1,1):
        walk(115.,side*2.25,10,115.,side*11.3,10,2.66)
        disc(115.,side*13.,10,2.36)
    for i in range(3):
        y=13.*(i-1)
        walk(117.33 if i==1 else 116.84,y,10,125.,y,10)
        walk(125.,y,10,129.,y,10,2.26,())
        paper(117.48,y+1.24,10,2)
        put("Tassel",128.8,y+1.,6.68,0,1.)
        put("Ivy",128.64,y+.83,9.96,18,.94)
        put("Cord",128.38,y-.91,10.026,63,.74)
        put("Ivy",128.55,y-.81,9.972,-72,1.03)
        # Only one column of mist opens, with a view down into the court.
        a=vapour(133.,y,1.,1.93,6.2)
        a.set_editor_property("tags",[u.Name(f"AirBreak{i}")])
        a.get_component_by_class(u.LocalFogVolumeComponent).set_mobility(u.ComponentMobility.MOVABLE)
    # The well below the timber is lit from inside. All four walls use the
    # hospital's window linings. The openings have depth and uneven blinds.
    for row in range(7):
        z=-28.+row*3.
        for col in range(19):
            y=(col-9)*2.04
            put("StormSash",142.,y,z,90)
            if rng.random()<.72:put("Shade",142.23,y,z+1.74,90,(1.14,1.,roll(.29,.95)))
            if col%4==1:put("Slats",142.31,y,z+1.15,90)
        beam(142.37,0,z-.13,1.05,39.1,.34,finish="Limewash")
        beam(143.12,0,z+1.41,.24,39.1,3.,finish="SmokePaint")
        for side in (-1,1):
            for i in range(8):put("StormSash",126.7+i*2.04,side*19.64,z,0)
            beam(134.,side*20.48,z+1.4,16.1,.21,3.,finish="SmokePaint")
        for y in (-12.98,0.,13.12):
            lamp=light(*pos(142.62,y,z+1.9),f"Court{row}_{int(y)}",roll(290.,864.),370.,roll(3090.,4900.))
            lamp.get_component_by_class(u.PointLightComponent).set_cast_shadows(False)
    beam(134.,0.,-28.2,16.,40.,.52,finish="WetArc")
    # Vines rise well past the upper and lower paths. Sway happens in the
    # foliage vertex shader, keeping individual cards out of the game tick.
    for side in (-1,1):
        for i in range(126):
            x=-69+i*2.34+roll(-1.2,1.2)
            y=side*(83.+15.*sin(.075*x+side)+13.*cos(.134*x)+roll(0.,9.))
            length=roll(13.6,23.9)
            put("RunnerVine",x,y,roll(-98.,-74.),roll(0,360),(roll(7,14),roll(5,9),length))
            if i%3:
                put("DrapeVine",x,y+side*roll(7,12),roll(-67.,-53.),roll(0,360),(roll(6.,14.),roll(5.,10.),roll(28.,54.)))
            if i%7==1:put("Garland",x,y,roll(-10.,23.),roll(-36,36),roll(5.,13.))
        for i in range(9):
            x=roll(-35.,174.)
            y=side*roll(32.,65.)
            z=roll(-26.,-9.) if i%2 else roll(22.,43.)
            a=choose((-1,1))
            walk(x,y,z,x+roll(25.,70.),y,z+roll(-3,5),2.5,(-1,1),far=True)
            walk(x,y,z,x,y-side*roll(9.,20.),z,2.5,(a,),far=True)
            put("MoonBridge",x+2.,y,z-1.4,0,2.)
            if i%2:put("CloudBridge",x+9,y,z-2.13,0,(.51,.69,.61))
            for j in range(6):
                put("RunnerVine",x+roll(0,19.),y+side*1.28,z-roll(8.,16.),roll(0,360),roll(.8,1.5))
    # Leave negative space between floating spans, but show a mass of
    # layered fibres beyond them instead of isolated, cut-off tips.
    for j in range(38):
        y=roll(-109,98.)
        put("RunnerVine",roll(197.,215.),y,roll(-87.,-43.),roll(0.,360.),(7.,9.,17.))
    # Separate the two far networks with backlit cloud. Keep the
    # observation cone, the hoist and the last drop outside the fog cores.
    for side in (-1,1):
        for i in range(8):
            vapour(-24.+i*25.4,side*(53.+8.*sin(2.1*i)),7.5+9.*cos(i),6.7,1.38)
    for x,y,z,r,q in ((57.,27.,15.,3.7,1.14),(129.,-26.,8.,3.6,1.72),(33.,-18.,-6.,2.85,1.72),
                      (167.,-11.,12.,7.84,1.52),(191.,20.,42.,8.47,1.69)):
        vapour(x,y,z,r,q)
    for i in range(31):
        vapour(roll(-60.,197.),roll(-65.,61.),roll(-45.,-19.),roll(3.,8.7),roll(2.1,5.3))
    for x,y,z,r,q in ((-17.,.5,2.,3.,2.1),(24.,-22.,-6.,2.8,1.38),(33.,9.,-9.,3.,2.4),
                      (62.,-24.,6.,2.,1.09),(77.,4.,-3.,3.82,2.35),(103.,27.,3.,2.8,1.39),
                      (126.,0.,-10.,2.6,2.8),(140.,-32.,-9.,3.88,4.2)):
        vapour(x,y,z,r,q)
    # Angular glints from nearby paper are carried over from the snow pass.
    for i,(x,y,z) in enumerate(((2.,1.,2.9),(31.,-7.,6.56),(95.4,16.8,9.68),(120.5,-11.9,12.77))):
        bulb=light(*pos(x,y,z),"AirLantern"+str(i),390.,488.,2530.)
        bulb.get_component_by_class(u.PointLightComponent).set_cast_shadows(False)
    for i,(x,y,z) in enumerate(((2.32,-1.013,.239),(11.84,-.87,2.39),(58.21,0.,12.11),(33.09,-1.61,5.14))):
        lamp=light(*pos(x,y,z),"CedarLamp"+str(i),610. if i in (0,2) else 318.,530.,2530.)
        lamp.get_component_by_class(u.PointLightComponent).set_cast_shadows(False)
    motorway_materials([p[name] for name in sorted({k for k,_,_ in groups})])
    for (key,solid,finish),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[key],mats[finish] if finish else None,batch,solid)!=len(batch):
            raise RuntimeError("Missing bridge set "+key)
    sky_actor=spawn(u.SkyLight,0,0,2400)
    sky_actor.set_editor_property("tags",[u.Name("AirDiffuse")])
    bounce=sky_actor.get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(hdr)
    bounce.set_intensity(1.67)
    dome=body(sphere,(5800,0,0),0,(3390.,)*3,"AirSky",sky)
    dome.set_actor_enable_collision(False)
    dome.static_mesh_component.set_cast_shadow(False)
    sun=spawn(u.DirectionalLight,0,0,7800,137,-27)
    sun.set_editor_property("tags",[u.Name("AirSun")])
    beamlight=sun.get_component_by_class(u.DirectionalLightComponent)
    beamlight.set_mobility(u.ComponentMobility.MOVABLE)
    beamlight.set_intensity(53.)
    beamlight.set_light_color(u.LinearColor(1.,.788,.578,1))
    beamlight.set_editor_property("volumetric_scattering_intensity",1.14)
    beamlight.set_editor_property("light_source_angle",.94)
    beamlight.set_editor_property("contact_shadow_length",.08)
