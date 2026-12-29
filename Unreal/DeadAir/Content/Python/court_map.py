"""Level 188. A sunken courtyard, two ward wings and opposing glass galleries.
All dimensions in centimetres. +X faces into the court from the entry pane.
"""
from math import atan2,cos,degrees,hypot,pi,radians,sin
import random
import unreal as u
from surfaces import L,motorway_materials


def moving(tag):
    return bool(tag and tag.startswith(("YLeaf","YEntry","YGhost","YProof","YShutter","YClick",
        "YHand","YBed","YBlanket","YBar","YPaper","YSea","YDisk","YCoast","YScreen","YFilm",
        "YProbe","YDial","YHook","YLocal","YKnob","YBlind","YReveal","YArm","YDoorBolt")))


def assemble(spawn,body,box,p,mats,bulbs,light,glass,optics,prints,world,hdr):
    rng=random.Random(1887401)
    cube=L.load_asset("/Engine/BasicShapes/Cube")
    sphere=L.load_asset("/Engine/BasicShapes/Sphere")
    cylinder=L.load_asset("/Engine/BasicShapes/Cylinder")
    groups={}
    growth=random.Random(1880928)
    def instance(mesh,at,scale,yaw=0,pitch=0,mat=None,solid=False):
        t=u.Transform()
        t.translation=u.Vector(*at)
        t.rotation=u.Rotator(yaw=yaw,pitch=pitch,roll=0).quaternion()
        t.scale3d=u.Vector(*scale)
        groups.setdefault((mesh,mat,solid),[]).append(t)
    def prop(key,x,y,z,yaw=0,s=1.,tag=None,solid=False,pitch=0):
        scale=s if isinstance(s,tuple) else (s,s,s)
        if tag or solid:
            a=body(p[key],(x,y,z),yaw,scale,tag,None,pitch)
            if not solid:a.set_actor_enable_collision(False)
            return a
        instance(p[key],(x,y,z),scale,yaw,pitch)
    def rect(mat,at,size,turn=0,tag=None,solid=False,pitch=0,mesh=cube):
        scale=tuple(v*.01 for v in size)
        if tag or solid:
            a=body(mesh,at,turn,scale,tag,mat,pitch)
            if not solid:a.set_actor_enable_collision(False)
            return a
        instance(mesh,at,scale,turn,pitch,mat)
    def trim(key,at,size,turn=0,pitch=0):rect(mats[key],at,size,turn,pitch=pitch)
    def solid(key,x,y,z,w,d,h,turn=0,pitch=0):
        return box(key,(x,y,z),(w,d,h),yaw=turn,pitch=pitch)
    def pool(x,y,z,power,reach,temp=4500,tag="Infirmary",shadows=False,tint=None):
        a=light(x,y,z,tag,power,reach,temp)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_cast_shadows(shadows)
        c.set_editor_property("source_length",31.)
        c.set_editor_property("source_radius",11.)
        c.set_editor_property("volumetric_scattering_intensity",.47)
        if tint:c.set_light_color(u.LinearColor(*tint,1))
        return a
    def fluorescent(x,y,h,turn=0,tag=None,flux=1620):
        trim("Oxide",(x,y,h),(157,44,6),turn)
        trim("Chalk",(x,y,h-4),(148,39,4),turn)
        for i in (-1,1):
            dx=-i*9*sin(radians(turn))
            dy=i*9*cos(radians(turn))
            rect(bulbs["Opal"],(x+dx,y+dy,h-8),(137,6,5),turn,tag+str(i) if tag else None)
        pool(x,y,h-42,flux,678,4870,tag or "Infirmary")
    def doorway(i,x,y,z):
        prop("YardFrame",x,y,z,0,(1.405,1.38,1.24),solid=True)
        prop("YardLeaf",x,y,z+1,0,(1.41,1.11,1.24),"YLeaf"+str(i),True)
        trim("MapleDrum",(x,y,z+269),(165,21,9))
        for dx in (-78,78):
            trim("HoneyOak",(x+dx,y,z+134),(6,20,267))
        prop("NightLamp",x+132,y-23,z+185,180,.96)
        pool(x+131,y-63,z+203,555,414,2680)
    def ramp(x1,y1,z1,x2,y2,z2,width):
        dx,dy,dz=x2-x1,y2-y1,z2-z1
        run=hypot(dx,dy)
        hyp=hypot(run,dz)
        a=degrees(atan2(dy,dx))
        pitch=degrees(atan2(dz,run))
        # Each riser is visible. One smooth collision slope avoids a camera
        # bump at every step. Leave both landings open at capsule height.
        def at(t,k,h):
            return (x1+dx*t-dy/run*k,y1+dy*t+dx/run*k,z1+dz*t+h)
        n=round(dz/15)
        for j in range(n):
            rect(mats["NursesTile"],at((j+.5)/n,0,-7),(run/n+.4,width,17),a)
            trim("Trim",at(j/n,0,.12),(4.5,width,1.5),a)
            if not j%4:
                for k in (-1,1):
                    trim("Rail",at(j/n,k*(width*.5-5),44),(4,4,113),a)
        floor=body(cube,at(0.5+dz/hyp*10/run,0,-10*run/hyp),a,(hyp*.01,width*.01,.2),None,None,pitch)
        floor.set_actor_hidden_in_game(True)
        floor.static_mesh_component.set_cast_shadow(False)
        for k in (-1,1):
            for h,r in ((93,7),(37,3)):
                trim("Rail",at(.5,k*(width*.5-5),h),(hyp,r,r),a,pitch)
            solid("PoolPlaster",*at(.5,k*(width*.5+3),-21),hyp,14,66,a,pitch)
        trim("PoolPlaster",at(.5,0,-30),(hyp,width,26),a,pitch)
    # The mark left on the wall behind the player continues the cloud bridge.
    spawn(u.PlayerStart,-1660,0,103)
    solid("StormRunoff",0,0,-19,4490,4490,33)
    rect(optics["Paving"],(0,0,-1.35),(4420,4420,2),solid=True)
    # Five-sided path embedded in real moss, with four intersecting walks.
    for sx in (-1,1):
        for sy in (-1,1):
            for a in range(3):
                for b in range(3):
                    x,y=sx*(439+553*a),sy*(439+553*b)
                    solid("MossLawn",x,y,1.5,553,553,7.8)
            for d in (1,-1):
                trim("RingCurb",(sx*(159 if d==1 else 991),sy*(991 if d==1 else 159),5),
                     (10,1677,8),0 if d==1 else 90)
            for i in range(5):
                prop("Drain",sx*(312+355*i),sy*1920,-33,0,(1.79,.74,1.))
            for j in range(12):
                x,y=sx*rng.uniform(212,1748),sy*rng.uniform(202,1776)
                prop("Ivy",x,y,4,rng.uniform(0,360),rng.uniform(1.1,2.12))
    corners=[(1410*cos(i*2*pi/5),1410*sin(i*2*pi/5)) for i in range(5)]
    for (x,y),(a,b) in zip(corners,corners[1:]+corners[:1]):
        t=degrees(atan2(b-y,a-x))
        rect(optics["Paving"],((x+a)/2,(y+b)/2,4.21),(hypot(a-x,b-y)+137,184,5),t,solid=True)
        for side in (-1,1):
            trim("RingCurb",((x+a)/2-side*95*sin(radians(t)),(y+b)/2+side*95*cos(radians(t)),6.4),
                 (hypot(a-x,b-y)+137,9,3.),t)
    # The central axis and the clock stay clear, including from the lens.
    # Unkempt corners form four irregular islands under the leaking gutters.
    for x,y,k in ((-808,1570,.63),(1640,-1493,.66),(1540,1520,.52),(-1944,1893,.33)):
        prop("Alder",x,y,-7,growth.uniform(-150,150),k)
        rect(mats["MossBeam"],(x,y,95),(35*k,35*k,180),solid=True,mesh=cylinder)
        for j in range(6):
            a=j*1.046
            prop("Shrub",x+165*cos(a),y+133*sin(a),3,-j*51,growth.uniform(.14,.31))
    for j in range(152):
        a,b=growth.uniform(245,1760),growth.uniform(245,1760)
        if abs(a-1140)<135 and b<930:continue
        if a<615 and b<560:continue
        if 1050<a<1440 and b<1110:continue
        x,y=(-a if j%2 else a),(-b if j%4<2 else b)
        kind=growth.choice(("Grass","Grass","Grass","Rush","Ivy","Branches"))
        prop(kind,x,y,3.4,growth.uniform(0,360),growth.uniform(.24,.73))
    for j in range(17):
        x,y=growth.uniform(-1900,1600),growth.choice((-1824,1820))+growth.uniform(-97,93)
        if -1550<x<-960 and y<0:continue
        prop("Branches",x,y,1.7,j*17,growth.uniform(.26,.92))
    prop("JettyBench",1384,-1646,5,142,1.17)
    prop("Bicycle",1536,-1567,6,36,.98)
    prop("Wheelchair",-522,1773,4,42,1.08)
    prop("Fallen",-659,1717,3,122,.95)
    prop("Manhole",1871,561,-.2,19,1.1)
    prop("Barrow",-1773,1669,4,-11,1.23)
    # Sunken clock, readable from the bridge without a floating objective.
    for r,z,h,key in ((574,4.9,8,"Rail"),(556,8.3,5,"MapleDrum"),(426,11,2.7,"Oxide"),(403,12,2.8,"MapleDrum")):
        rect(mats[key],(0,0,z),(r,r,h),mesh=cylinder,solid=True)
    for i in range(60):
        t=i*pi/30
        trim("Oxide",(173*cos(t),173*sin(t),14.6),(36 if i%5==0 else 11,9 if i%5==0 else 2,1.3),6*i)
    for i in (-1,1):trim("Oxide",(-171,15*i,16),(47,7,3.))
    rect(mats["Oxide"],(-80,0,16),(184,7,3),tag="YDiskMinute")
    rect(mats["Oxide"],(0,0,19),(153,19,5),tag="YDiskHour")
    rect(mats["Oxide"],(0,0,22),(22,22,12),mesh=cylinder)
    # A trestle with a still-life and an overrun print survives after the
    # original opening fades away. Camera and lamp share the arrival stool.
    prop("QuietBench",-1509,-104,.2,90,(.77,1.09,1.),solid=True)
    prop("CameraBody",-1509,-61,49,0,1.54,"YCamera",True)
    prop("Inspection",-1505,-141,49,45,1.53,"Torch",True)
    prop("ClimbPack",-1568,-202,.2,111,1.11)
    prop("ModelTable",-1683,-1410,6.,90,1.,solid=True)
    prop("BudVase",-1694,-1536,83,17,1.79)
    prop("LiBooks",-1682,-1443,83,-13,1.69)
    prop("LiBooks",-1692,-1381,83,8,1.12)
    prop("SeaPrint",-1705,-1323,83,77,1.2)
    prop("CastIronPlant",-1664,-1615,6,1,1.43)
    prop("Chair",-1570,-1508,5,112,1.)
    rect(optics["Cloud"],(-1662,-1295,84),(35,52,2),9,"YProofSpare",True)
    prop("Lamp",-1698,-1226,83,56,.69)
    prop("Trolley",-1973,-1617,.1,9,.92,solid=True)
    prop("Box",-1831,-1604,1,12,1.3)
    prop("Linen",-1754,-1692,2,-16,1.1)
    prop("Branches",-1813,-1368,3,71,.65)
    prop("Hydrant",-2111,521,0,29,1.02)
    prop("YardHose",-2150,692,79,90,1.35)
    pool(-1645,-1315,145,430,386,3350)
    # Recessed cells: grid pitch 6 m, each room has a sill, a reveal, a
    # reflective pane and either a blind, an empty room or a live occupant.
    openings=0
    for face,angle in enumerate((90,180,-90,0)):
        def local(u0,v,z):
            return ((-v,u0,z),(u0,-v,z),(v,u0,z),(u0,v,z))[face]
        def outer(mat,u0,v,h,w,d,z):
            if mat in ("PoolPlaster","LimeStucco"):
                return rect(optics["Facade"],local(u0,v,h),(w,d,z),angle,solid=True)
            return solid(mat,*local(u0,v,h),w,d,z,angle)
        def edge(mat,u0,v,h,w,d,z):
            trim(mat,local(u0,v,h),(w,d,z),angle)
        for f in range(7):
            z=450*f
            outer("PoolPlaster",0,2221,z+424,4444,42,52)
            edge("RingCurb",0,2193,z+396,4440,14,6)
            edge("LimeStucco",0,2187,z+391,4440,9,4)
            for j in range(-3,4):
                k=600*j
                door=face==1 and j==-2 and f==0
                slot=(face in (1,3)) and ((f==2 and j==2) or (f==3 and j==-2))
                w=155 if door else 382 if slot else 216
                # Solid piers continue through the corners with no fake doors.
                for s in (-1,1):
                    gap=300-w*.5+(120 if abs(j)==3 and j==s*3 else 0)
                    outer("LimeStucco",k+s*(w+gap)*.5,2220,z+199,gap,40,398)
                if door or slot:
                    height=275 if door else 375
                    outer("PoolPlaster",k,2220,z+(398+height)*.5,w,40,398-height)
                    if door:doorway(0,-1200,-2220,0)
                    continue
                openings+=1
                base=z+72
                outer("PoolPlaster",k,2220,z+36,w,40,72)
                outer("LimeStucco",k,2220,z+349,w,40,98)
                edge("RingCurb",k,2185,base,237,41,10)
                edge("Rail",k,2162,base-2,240,4,5)
                special=(face==0 and (f==3 and abs(j)<2 or f==0 and j==0)) or (face==3 and f==2 and abs(j)<2)
                if f>=4 and not special and face in (0,2):
                    prop("StormSash",*local(k,2199,z+46),angle,(1.235,1.08,1.025))
                else:
                    for s in (-1,1):
                        edge("RingCurb",k+113*s,2192,base+115,11,24,243)
                    for h in (base,base+224):
                        edge("Oxide",k,2197,h,220,10,8)
                    edge("RingCurb",k,2193,base+235,238,24,13)
                if not special and growth.random()<.146:
                    prop("Drapes",*local(k,2219,base+5),angle,(.985,.6,.91))
                if not special and f<5 and growth.random()<.215:
                    prop("CastIronPlant",*local(k+growth.choice((-57,55)),2230,base+1),angle,growth.uniform(.65,1.22))
                if not special and growth.random()<.077:
                    prop("Fan",*local(k+158,2176,z+226),angle,.89)
                edge("Oxide",k,2196,base+113,5,8,222)
                edge("Oxide",k,2197,base+167,w,7,5)
                for s in (-1,1):
                    edge("Oxide",k+s*105,2199,base+114,6,10,229)
                cloud=face==0 and f==0 and j==0
                west=face==0 and f==3 and abs(j)<2
                attack=face==3 and f==2 and abs(j)<2
                if attack:
                    rect(glass,local(k,2224,z+186),(w,4,230),angle,solid=True)
                    rect(optics["Cold"],local(k,1953,z+186),(w+233,6,271),angle,tag="YLocal"+str(j+1))
                    edge("Rail",k,2188,z+67,w+33,58,6)
                    edge("Trim",k,2247,z+194,w,6,6)
                    continue
                if cloud:
                    rect(optics["Cloud"],local(k,2285,z+186),(w+76,4,277),angle,"YEntry",True)
                    rect(optics["Out"],local(k,2334,z+186),(w+76,4,282),angle,solid=True)
                    prop("CloudRail",-2241,0,71,90,(1.,1.,.73))
                    prop("Garland",-2175,-48,3,90,(.69,.55,.89))
                    continue
                lit=rng.random()
                key="Cold" if lit<.08 else "Lit" if lit<.255 else "Out" if lit<.70 else "Rain"
                if west:
                    rect(optics["Lit"],local(k,2326,z+186),(w+106,5,337),angle,solid=True)
                    prop("Shade",*local(k,2246,z+191),angle,(1.82,1.5,1.),"YShutter"+str(j+1))
                    rect(glass,local(k,2203,z+186),(w,4,230),angle)
                else:
                    hide=rng.random()
                    if hide<.42:
                        prop("Slats",*local(k,2226,base+3),angle,(1.72,1.05,1.64))
                    elif hide<.81:
                        high=rng.choice((102,164,211))
                        prop("Shade",*local(k,2225,base+225-high),angle,(1.83,1.33,high/111.5))
                    rect(optics[key],local(k,2268,z+186),(w+117,5,321),angle,solid=True)
                    rect(glass,local(k,2205,z+186),(w,3,230),angle)
                    if lit<.088:
                        edge("Chalk",k,2254,z+270,183,14,4)
                        rect(bulbs["OldTube" if key=="Lit" else "Opal"],local(k,2245,z+268),(106,8,4),angle)
        for i in (-1,1):
            corner=i*2070
            for b in range(10):
                edge("Oxide",corner,2184,157+b*315,9,11,316)
                edge("Rail",corner,2182,b*315+28,16,16,7)
        for j in range(-3,4):
            k=j*600+253
            if j in (-3,0,2):
                edge("RingCurb",k,2195,1550,13,19,3160)
                for h in range(115,3100,315):edge("Rail",k,2183,h,22,13,5)
            if j in (-3,-1,2) or growth.random()<.38:
                top=growth.choice((1260,1735,2170,2635,3118))
                for i in range(growth.randint(2,5)):
                    tall=growth.uniform(.46,1.42)
                    prop("RunnerVine",*local(k+growth.uniform(-102,71),2146,top-tall*1029),
                        angle+growth.uniform(-46,46),(1.23,1.13,tall))
                prop("Garland",*local(k,2156,top-221),angle,(.98,.8,.75))
            if j%2==0:
                prop("Vent",*local(k-98,2191,44),angle,(.91,.88,.72))
                prop("Ivy",*local(k-17,2174,0),angle,1.56)
        for j in (-3,-1,1,3):
            k=j*600
            if face==1 and j==-1:continue
            prop("Sconce",*local(k+201,2170,219),angle,1.39)
            if (face,j) in ((1,-3),(1,1),(2,-1),(3,1),(0,-1)):
                pool(*local(k+201,2126,246),1340,578,3040)
            prop("Shrub",*local(k+211,2112,-4),angle+32,growth.uniform(.21,.36))
    assert openings==191
    u.log(f"Yard: {openings} recessed panes, four gallery apertures and one full wooden jamb")
    # Left wing. The three receivers share one cable trunk running into
    # the wall. One cradle jumps with its ring, even with audio disabled.
    solid("NursesTile",-1310,-2730,-10,1340,1020,20)
    solid("PoolPlaster",-1970,-2715,221,24,1010,474)
    solid("LimeStucco",-1300,-3225,221,1360,24,474)
    solid("Chalk",-1310,-2710,453,1340,993,26)
    solid("LimeStucco",-650,-2370,213,20,273,436)
    solid("LimeStucco",-650,-3050,213,20,371,436)
    for j in range(3):
        y=-2485-j*282
        prop("Desk",-1858,y,.1,-90,(1.15,1.17,.9),solid=True)
        prop("Bakelite",-1829,y,73,90,1.65,"YHook"+str(j),True)
        prop("LiBooks",-1858,y+74,72,7-j*16,1.43)
        prop("NightLamp",-1951,y,199,90,.83)
        rect(bulbs["OldTube"],(-1940,y,208),(6,19,23),tag="YClick"+str(j))
        trim("Oxide",(-1946,y-61,250),(5,5,362))
        prop("LightSwitch",-1946,y+49,134,90,1.28)
    prop("Swivel",-1744,-2512,0,-71,.93)
    prop("Swivel",-1753,-3063,0,-120,.98)
    prop("Lamp",-1894,-2678,71,49,.66)
    prop("Tape",-1809,-2799,72,11,.89)
    prop("Vials",-1852,-2996,73,9,1.1)
    prop("Loom",-1930,-2892,225,90,1.24)
    prop("Conduit",-1930,-2668,256,90,.91)
    prop("Locker",-728,-3056,.1,-90,1.33)
    prop("Radiator",-1166,-3194,18,180,1.33)
    prop("CoatRail",-1183,-3196,178,180,1.5)
    prop("ClimbPack",-1222,-3131,5,-33,.88)
    prop("Box",-1766,-3176,0,-15,.96)
    prop("Fallen",-969,-2398,0,115,.71)
    prop("Linen",-1539,-3132,0,18,1.35)
    prop("Vials",-1820,-2446,73,24,1.34)
    for x in (-1860,-1560,-935):
        trim("Oxide",(x,-2715,407),(5,974,6))
    for z in (13,106,112,351):
        trim("HoneyOak",(-1317,-3207,z),(1275,9,8 if z>20 else 26))
    prop("Screen",-948,-3104,0,5,.87)
    prop("CastIronPlant",-742,-2389,0,15,1.37)
    prop("Linen",-892,-3054,0,-6,1.25)
    prop("Bench",-1387,-3164,0,180,1.36,solid=True)
    prop("Surgical",-788,-2966,0,-22,.94)
    prop("Postcard",-1430,-3203,154,0,2.6)
    prop("Fan",-1431,-3205,325,0,1.17)
    fluorescent(-1438,-2717,425,90,flux=2180)
    fluorescent(-894,-2690,426,flux=1710)
    pool(-1750,-2790,188,418,471,3160)
    # Two flights of 30 rising treads and one level landing.
    ramp(-640,-2680,0,80,-2680,450,329)
    solid("NursesTile",222,-2680,439,290,329,22)
    ramp(365,-2680,450,1085,-2680,900,329)
    # Seal both side returns. A steep camera pitch used to expose sky here.
    for y in (-2854,-2506):
        solid("LimeStucco",-598,y,222,114,23,474)
        solid("LimeStucco",1044,y,1000,106,23,657)
        for x,z in ((-280,225),(725,675)):
            solid("PoolPlaster",x,y,z+180,850,23,536,0,32.005)
            trim("HoneyOak",(x,y+(11 if y<-2600 else -11),z+97),(851,9,7),0,32.005)
        solid("PoolPlaster",222,y,629,310,23,552)
    for x,z in ((-280,225),(725,675)):
        solid("Chalk",x,-2680,z+420,861,370,23,0,32.005)
        fluorescent(x,-2682,z+352,90,flux=1550)
    solid("Chalk",222,-2680,869,305,369,20)
    prop("NightLamp",226,-2844,637,0,.92)
    prop("Vent",213,-2830,743,0,1.35)
    prop("Junction",-294,-2829,394,0,1.35,pitch=32.)
    prop("Loom",6,-2837,548,0,.94)
    for y in (-2826,-2813):
        trim("Oxide",(-280,y,529),(848,6,7),0,32.005)
        trim("Oxide",(221,y,755),(298,6,6))
        trim("Oxide",(725,y,980),(848,6,7),0,32.005)
    pool(-505,-2784,223,519,372,2910)
    # Recorder desk and wall dial overlooking the first gallery.
    solid("NursesTile",1580,-2720,888,995,1000,24)
    solid("Acoustic",1580,-2720,1313,1004,1000,27)
    solid("PoolPlaster",2074,-2720,1106,20,1002,422)
    solid("LimeStucco",1583,-3208,1106,1002,18,422)
    for y in (-3025,-2356):solid("LimeStucco",1086,y,1100,15,339 if y<-2600 else 310,428)
    prop("Bed2",1531,-3096,900,-5)
    prop("Screen",1540,-2991,900,6)
    prop("LiBooks",1932,-3093,900,19,1.65)
    prop("Fallen",1934,-3007,900,0,.68)
    prop("CastIronPlant",1898,-2330,900,0,1.9)
    prop("Vent",2054,-2676,1223,90,1.34)
    for dx in range(3):
        trim("Oxide",(2058,-3030+dx*15,1095),(5,5,394))
    # The wall clock and the central disk have the same long twelve mark.
    # A large physical dial keeps aiming accessible without a menu.
    rect(mats["Oxide"],(2050,-2679,1060),(198,198,16),pitch=90,mesh=cylinder)
    rect(mats["MapleDrum"],(2038,-2679,1060),(179,179,11),pitch=90,mesh=cylinder)
    rect(mats["MapleDrum"],(2030,-2679,1060),(3,172,172),tag="YDial",solid=True)
    for j in range(12):
        a=j*pi/6.
        trim("Oxide",(2025,-2679+72*sin(a),1060+72*cos(a)),(4,6,19 if j%3==0 else 9))
    for i in (-1,1):trim("Oxide",(2025,-2679+i*8,1132),(4,3,19))
    rect(mats["Oxide"],(2020,-2679,1060),(5,5,73),tag="YHand")
    rect(mats["Rail"],(2013,-2679,1060),(16,16,16),mesh=sphere)
    fluorescent(1498,-2650,1288,flux=2540)
    pool(1847,-2652,1156,568,529,3250)
    # Both bridges cross the same courtyard. The observation bay has an
    # uninterrupted waist-high sightline to the entrance facade.
    for g,(x,z) in enumerate(((1200,900),(-1200,1350))):
        solid("NursesTile",x,0,z-13,375,4486,26)
        solid("PoolPlaster",x,0,z+367,409,4486,20)
        for sign in (-1,1):
            side=x+sign*182
            solid("RingCurb",side,0,z+26,16,4460,64)
            trim("Rail",(side,0,z+101),(9,4470,7))
            trim("Rail",(side,0,z+298),(12,4460,10))
            trim("Oxide",(side,0,z+348),(24,4460,16))
            rect(glass,(side,0,z+208),(3.,4460,304),solid=True)
            for j in range(-6,7):
                y=j*354+(100 if not j else 0)
                trim("Oxide",(side,y,z+185),(13,8,364))
                trim("Rail",(side,y,z-32),(23,19,92))
                trim("Rail",(side,y+1,z+346),(27,21,20))
                if sign==1:
                    trim("Rail",(x,y,z-36),(412,22,31))
                    trim("Oxide",(x,y,z+343),(393,12,19))
        for j in range(-3,4):
            if (g+j)%3:fluorescent(x,j*644,z+344,90,flux=942)
        for y in (-1913,1897):
            prop("Vent",x+168,y,z+128,90,.96)
            prop("NightLamp",x+168,y,z+206,90)
            pool(x+122,y,z+221,410,340,2630)
    for x,z in ((1200,900),(-1200,1350)):
        for j in (-5,-3,3,5):
            prop("Loom",x+162,j*363,z+226,90,.76)
        for s in (-1,1):
            trim("Rail",(x+s*138,0,z+323),(6,4452,6))
            for j in range(-6,7):
                trim("Oxide",(x+s*138,354*j,z+330),(13,6,24))
        for j in (-4,-1,3):
            prop("DrapeVine",x-211,j*465,z-382,90,(1.26,.74,.87))
    prop("Surgical",1317,-782,900,87,.97)
    prop("Vials",1323,-782,997,87,1.29)
    prop("Drip",1334,1094,900,58,.88)
    prop("Fallen",-1080,-1259,1350,15,.8)
    prop("CameraStand",1077,0,900,-90,.97,solid=True)
    prop("CameraBody",1077,0,1034,-90,1.81,"YClockLens",True)
    prop("CastIronPlant",1312,-1183,900,47,1.24)
    prop("Wheelchair",1321,1270,901,194,.9)
    prop("LiBooks",1318,1216,900,7,1.46)
    # The ward's moving screen runs on the bed rail. The player follows
    # on the far side; shutters are live windows, not a patrol behind a wall.
    solid("NursesTile",203,2490,887,3367,548,26)
    solid("PoolPlaster",1876,2491,1109,24,548,458)
    solid("PoolPlaster",-1483,2491,1109,30,548,458)
    solid("Acoustic",201,2490,1325,3410,548,21)
    for x,w in ((-1109,723),(670,2403)):
        solid("LimeStucco",x,2749,1116,w,23,458)
    solid("PoolPlaster",-644,2749,1256,211,23,185)
    doorway(1,-644,2749,900)
    for x,w in ((-1111,714),(670,2403)):
        for h in (15,102,114):
            trim("HoneyOak",(x,2734,900+h),(w,10,9 if h>20 else 30))
    prop("Gurney",1123,2361,901,90,1.06,"YBed",True)
    prop("Screen",1121,2352,904,0,(1.16,.7,1.08),"YBlanket",True)
    prop("Linen",1127,2360,1008,41,.83,"YBar")
    trim("Oxide",(0,2322,900.7),(2650,6,1.4))
    trim("Oxide",(0,2400,900.7),(2650,6,1.4))
    prop("Wheelchair",1669,2544,900,-62)
    prop("Postcard",56,2726,1022,180,2.8)
    prop("Fallen",-1347,2610,900,21,.69)
    prop("Surgical",559,2676,900,-3,1.)
    prop("Fan",-1117,2728,1137,180,1.03)
    for j in (-1,0,1):
        prop("Loom",600*j+182,2247,1105,180,.89)
        prop("Radiator",600*j,2256,904,0,.81)
    for x in (-1035,-339,448,1460):fluorescent(x,2521,1297,flux=1890)
    # Darkroom. Three chained fluorescent circuits and a physical film tray.
    solid("NursesTile",-755,3428,887,2600,1342,26)
    solid("PoolPlaster",-760,4086,1099,2600,24,442)
    # The landing behind the tray is one storey taller than the darkroom.
    # Continue the rear wall up to its ceiling, without closing the way in.
    solid("PoolPlaster",-1644.5,4086,1544,831,24,448)
    solid("PoolPlaster",528,3424,1099,24,1365,442)
    solid("PoolPlaster",-2042,3329,1320,22,1545,901)
    solid("PoolPlaster",-1241,3142,1069.5,24,796,463)
    solid("PoolPlaster",-1241,3368,1534,24,1448,466)
    solid("PoolPlaster",-1749,2751,1095,600,24,408)
    solid("Acoustic",-362,3437,1316,1756,1341,21)
    for i in range(3):
        y=3010+i*242
        prop("LightSwitch",509,y,1042,-90,2.19,"YKnob"+str(i),True)
        rect(bulbs["Milk"],(504,y,1082),(5,13,13),tag="YClickStrip"+str(i))
        fluorescent(-398,y,1294,0,"YSafe"+str(i),2280)
        trim("Oxide",(506,y+4,1201),(4,6,188))
    prop("LabIsland",-891,3956,900,180,(1.,.86,1.))
    prop("StationSink",-206,3998,900,180,(1.28,1.4,.95))
    prop("Specimens",-1166,3471,900,90,1.1)
    prop("DrawerBank",351,4000,900,180,1.36)
    prop("Vials",-225,3971,996,-16,1.46)
    prop("Vials",350,3995,1036,8,1.25)
    prop("Drip",-1035,3985,900,33,1.11)
    prop("Surgical",89,3738,900,-22,.94)
    prop("Swivel",-681,3890,900,39,.92)
    prop("Loom",-304,4053,1117,180,1.01)
    prop("Radiator",-48,2822,927,0,1.25)
    for i in range(3):
        trim("Oxide",(-334,4048,1174+i*11),(1743,7,6))
        trim("Oxide",(-632+i*11,4051,1090),(7,7,167))
    for x in (-511,-390,-105):
        trim("Rail",(x,3981,1137),(4,4,314))
    trim("Rail",(-302,3981,1106),(420,5,5))
    for j in range(4):
        prop("SeaPrint",-356+54*j,3978,1052-j*3,178+j*3,.68)
    pool(-941,3898,1107,855,503,3150,"DarkPrint",False,(1.,.053,.018))
    prop("Desk",-490,3950,900,180,(1.45,1.27,1.),solid=True)
    prop("FilmTray",-462,3896,982,0,1.8,"YFilmTray",True)
    prop("LiBooks",-579,3904,982,9,1.63)
    prop("FilmTray",-375,3907,982,9,1.44)
    prop("BudVase",-414,3996,982,0,1.29)
    prop("SeaPrint",-610,4031,982,180,1.48)
    prop("Optical",82,3950,982,45,1.29)
    prop("Desk",91,3979,900,178,1.,solid=True)
    prop("FilmCounter",-1103,3159,900,90,.52)
    prop("Linen",-991,3319,900,25)
    prop("Screen",-811,3197,900,48,.98)
    prop("CastIronPlant",327,3820,900,0,1.33)
    prop("Surgical",218,2907,900,34,1.16)
    prop("Vent",123,4062,1131,180)
    prop("NightLamp",-488,4064,1111,180,.85)
    rect(bulbs["Red"],(-488,4033,1140),(15,19,26))
    pool(-480,3888,1135,1420,679,2400,"DarkRed",False,(1.,.037,.015))
    rect(prints[1],(-459,3896,992),(48,31,1.2),tag="YPaper")
    # Upper stair and projection landing.
    ramp(-1650,3600,900,-1650,2660,1350,317)
    solid("NursesTile",-1426,2448,1339,1219,450,22)
    solid("Acoustic",-1638,3321,1768,810,1543,22)
    solid("Acoustic",-1431,2430,1768,1212,466,22)
    for x in (-2036,-833):
        solid("LimeStucco",x,2441,1561,23,479,422)
    solid("LimeStucco",-1041,2652,1550,406,25,440)
    prop("Vent",-2021,2925,1450,90)
    fluorescent(-1650,3126,1664,90)
    fluorescent(-1427,2438,1741)
    prop("CameraStand",-1295,14,1350,-90,.95)
    prop("CameraBody",-1295,14,1480,-90,1.58,"YProbe",True)
    prop("CameraStand",-1297,237,1350,-90,.93)
    rect(mats["Oxide"],(-1295,237,1525),(12,182,113),tag="YCase",solid=True)
    rect(prints[0],(-1287,237,1525),(2,165,99),tag="YScreen")
    # One opening onto the coast, cut through the opposite wall.
    solid("NursesTile",-1310,-2678,1339,1384,895,22)
    solid("LimeStucco",-1994,-2678,1543,24,895,425)
    solid("LimeStucco",-627,-2678,1543,24,895,425)
    solid("Chalk",-1310,-2678,1766,1384,895,26)
    for x,w in ((-1740,512),(-841,432)):
        solid("LimeStucco",x,-3121,1559,w,22,445)
    solid("PoolPlaster",-1271,-3120,1704,436,26,159)
    solid("PoolPlaster",-1271,-3120,1385,436,26,70)
    rect(optics["Coast"],(-1270,-3412,1519),(1510,4,790),tag="YCoast",solid=True)
    rect(mats["Rail"],(-1273,-3103,1423),(440,46,12))
    prop("Shade",-1273,-3110,1425,0,(3.7,1.3,1.8),"YSeaBlind",True)
    rect(glass,(-1273,-3098,1524),(428,5,201),tag="YSeaWindow",solid=True)
    prop("Drapes",-1275,-3068,1360,180,(2.35,1.38,1.44))
    prop("Radiator",-1283,-3078,1352,0,(1.65,1.11,.81))
    prop("MossDrape",-1516,-3089,1550,0,.92)
    prop("Linen",-1736,-2831,1350,12,1.23)
    prop("Hurricane",-1676,-3008,1350,-6,1.5)
    prop("Trolley",-803,-2930,1350,40,1.16,solid=True)
    prop("Loom",-1604,-3075,1432,180,1.92)
    prop("Fallen",-920,-2860,1350,34,.8)
    prop("JettyBench",-1794,-2410,1350,90,1.12)
    prop("SeaPrint",-988,-3093,1498,180,2.3)
    for x in (-1511,-1045):
        trim("SaltOak",(x,-3096,1520),(24,53,262))
        trim("Oxide",(x,-3061,1492),(5,7,248))
    trim("Flake",(-1275,-3058,1417),(495,84,12))
    trim("Rail",(-1275,-3100,1630),(487,24,22))
    for i in range(3):
        trim("Rail",(-1310,-3091,1371+i*11),(1345,6,6))
    prop("Bench",-732,-2630,1350,-90,1.38,solid=True)
    prop("CastIronPlant",-1880,-2941,1350,6,2.23)
    prop("LiBooks",-766,-2668,1416,16,1.44)
    prop("SeaPrint",-1966,-2622,1461,90,3.35)
    prop("Dinghy",-1270,-3259,1311,25,.69)
    prop("Cord",-1098,-3066,1430,0,.89)
    prop("StormLight",-1455,-3095,1431,33,1.12)
    fluorescent(-1450,-2670,1740,flux=1170)
    pool(-1288,-3019,1500,1451,512,2580,"YRevealLight",True)
    # One static mesh batch per material. No distance cutoff on the facade.
    motorway_materials([m for m in {k[0] for k in groups} if m!=cube and m!=cylinder])
    for (mesh,finish,block),poses in groups.items():
        if u.DAMapAuthor.plant(world,mesh,finish,poses,block)!=len(poses):
            raise RuntimeError("Missing windows or trimmed props")
    sky=spawn(u.SkyLight,0,0,2600)
    bounce=sky.get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(hdr)
    bounce.set_intensity(1.44)
    dome=body(sphere,(0,0,0),0,(1610.,)*3,None,optics["Sky"])
    dome.set_actor_enable_collision(False)
    dome.static_mesh_component.set_cast_shadow(False)
    sun=spawn(u.DirectionalLight,0,0,8700,-38,-51)
    key=sun.get_component_by_class(u.DirectionalLightComponent)
    key.set_mobility(u.ComponentMobility.MOVABLE)
    key.set_intensity(32.)
    key.set_light_color(u.LinearColor(1.,.89,.744,1))
    key.set_editor_property("light_source_angle",4.47)
    key.set_editor_property("contact_shadow_length",.076)
    key.set_editor_property("volumetric_scattering_intensity",.76)
