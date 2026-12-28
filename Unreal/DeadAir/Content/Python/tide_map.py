"""Two turns of a salt-rotted stair around one continuous, flooded light well."""
from math import atan2,cos,degrees,hypot,radians,sin,sqrt
import unreal as u

CORNERS=((0,0),(1200,0),(1200,1200),(0,1200))
RISE=240


def moving(tag):
    return bool(tag and tag.startswith(("TideBridge","TideWest","TideEast","TideBeam",
        "TideWeight","TideFeed","TideWaste","TideFloat","TideBand","TideGate",
        "TideBead","TideSump","TideBypass","TideLatch","TideDrop","TideSurf")))


def assemble(spawn,body,box,props,light,liquid,spill,cube,sea,glow,mats):
    sphere=u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Sphere")
    def place(key,x,y,z,yaw=0,scale=1.,tag=None,decor=False,pitch=0):
        a=body(props[key],(x,y,z),yaw,scale if isinstance(scale,tuple) else (scale,)*3,tag,pitch=pitch)
        if key in ("OakFlight","StormSash","Balustrade","JettyBench"):
            a.static_mesh_component.set_material(0,mats["SaltOak"] if key=="OakFlight" else mats["Flake"])
        if decor:a.set_actor_enable_collision(False)
        return a
    def trim(key,pos,size,yaw=0,pitch=0,tag=None):
        a=box(key,pos,size,tag,yaw,pitch)
        a.set_actor_enable_collision(False)
        return a
    def film(mat,pos,size,tag=None,yaw=0):
        a=body(cube,pos,yaw,tuple(k/100 for k in size),tag,mat)
        a.set_actor_enable_collision(False)
        return a
    def light_at(x,y,z,lm,radius,heat,tag="SaltLamp",shade=False,tint=None,bounce=False):
        a=light(x,y,z,tag,lm,radius,heat)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",shade)
        c.set_editor_property("volumetric_scattering_intensity",0 if bounce else .58)
        if tint:c.set_light_color(u.LinearColor(*tint,1))
        if bounce:c.set_editor_property("specular_scale",0.)
        return a
    def bulb(x,y,z,yaw,energy=440):
        place("CageLight",x,y,z-25,yaw,.56,decor=True)
        light_at(x-34*sin(radians(yaw)),y+34*cos(radians(yaw)),z,energy,584,2930,shade=True)
    def ramp(start,end,width,tag=None):
        x,y,z=start
        a,b,c=end
        flat=hypot(a-x,b-y)
        length=hypot(flat,c-z)
        yaw=degrees(atan2(b-y,a-x))
        pitch=degrees(atan2(c-z,flat))
        actor=box("Tread",((x+a)/2,(y+b)/2,(z+c)/2-5*length/flat),(length,width,10),tag,yaw,pitch)
        actor.set_actor_hidden_in_game(True)
        return actor
    def rail(x,y,z,yaw,w,height=114):
        if w>99:
            place("Balustrade",x,y,z,yaw,(w/200,1,height/101),decor=True)
        else:
            trim("Flake",(x,y,z+height/2),(6,7,height),yaw=yaw)
            trim("Rail",(x,y,z+52),(w,5,5),yaw=yaw)
        # Slender wood cap and kickboard stop jumps without a sight-blocking wall.
        for h in (11,height-4):
            box("Flake",(x,y,z+h),(w,13,11),yaw=yaw)
        for s in (-1,1):
            angle=radians(yaw)
            box("Flake",(x+s*(w/2-5)*cos(angle),y+s*(w/2-5)*sin(angle),z+height/2),(10,10,height),yaw=yaw)

    # Tall shaft walls with real openings. Each return lands one storey
    # lower on the same wall. No second flight is hidden behind a door.
    for i,(x,y) in enumerate(CORNERS):
        dx,dy=((1,0),(0,1),(-1,0),(0,-1))[i]
        yaw=i*90
        def side(d,f,h,w,thick,tall,key="Brine"):
            box(key,(x+d*dx-f*dy,y+d*dy+f*dx,h),(w,thick,tall),yaw=yaw)
        side(400,-213,-949,1216,26,3130)
        side(1043,-213,-949,108,26,3130)
        side(1357,-213,-949,108,26,3130)
        low=-2514
        for j in reversed(range((i+1)%4,9,4)):
            z=-RISE*j
            if z>low:side(1200,-213,(low+z)/2,206,26,z-low)
            low=z+282
            for sign in (-1,1):side(1200+103*sign,-204,z+141,13,45,282,"Flake")
            side(1200,-205,z+282,214,44,14,"Flake")
        side(1200,-213,(616+low)/2,206,26,616-low)
        for along in (239,652,976):
            side(along,-190,-950,15,17,3118,"Flake")
        for j in range(i,8,4):
            z=-j*RISE
            side(600,-184,z+379,1200,17,23,"Flake")
            bulb(x+622*dx+175*dy,y+622*dy-175*dx,z+94,yaw,583 if j%3 else 326)
            for h in (88,105):
                trim("Rail",(x+491*dx+185*dy,y+491*dy-185*dx,z+h),(937,5,5),yaw,-16.7)
            for d in (49,510,925):
                side(d,-190,z+96-(d-491)*.3,12,24,33,"Rail")
        for along in (160,1032):
            side(along,-173,-950,6,6,3100,"Rail")
    box("Flake",(600,600,603),(1608,1608,32))
    for x in (82,379,691,957,1210):
        box("StageOak",(x,600,559),(28,1600,58))
    for z in (525,-2186):
        for i in range(4):
            x,y=CORNERS[i]
            trim("Flake",(600 if i%2==0 else x,600 if i%2 else y,z),(1568,19,31),i*90)
    for i in range(9):
        x,y=CORNERS[i%4]
        z=-RISE*i
        yaw=90*(i%4)
        box("Tread",(x,y,z-12),(400,400,24),yaw=yaw)
        for step in (-166,0,166):
            box("StageOak",(x+step,y,z-37),(16,399,26))
        # Angle stays walkable for a swept capsule. The visual model supplies
        # all 13 individual nosings, risers, fasteners, newels and stringers.
        dx,dy=((1,0),(0,1),(-1,0),(0,-1))[i%4]
        def p(d,f,h):
            return x+dx*d-dy*f,y+dy*d+dx*f,z+h
        if i in (0,8):
            if i==8:rail(*p(193,0,0),90,391)
            if i==0:rail(*p(0,192,0),0,378)
        if i in (4,6):
            # The diagonal trestle overlaps the square only at its ends.
            box("Tread",p(130,130,-12),(200,201,24),yaw=yaw+45)
        if i==8:continue
        for s in (-1,1):
            if i in (4,6) and s==1:continue
            rail(*p(196,169*s,0),yaw+90,65)
        if i==2:
            # A broken run. The winch actually lowers the two bridge spans,
            # their collision and the safety rails into the empty gap.
            offset=423
            ramp(p(200,0,offset),p(1000,0,offset-240),234,"TideBridgeDeck")
            for j in (0,1):
                a=400+j*400
                place("Pier",*p(a-11,0,offset-(a-200)*.3-43),yaw,(1.045,1.84,1.04),
                      "TideBridgeTimber"+str(j),True,-16.70)
                for s in (-1,1):
                    trim("Rail",p(a,s*121,offset+241-(a-200)*.3),(4,4,510),tag=f"TideBridgeWire{j}_{s}")
            for s in (-1,1):
                for j in range(9):
                    d=211+j*97
                    trim("Flake",p(d,124*s,offset+43-(d-200)*.3),(10,12,128),yaw,tag=f"TideBridgeUpright{j}_{s}")
                box("Flake",p(600,124*s,offset-18),(844,14,18),f"TideBridgeRail{s}",yaw,-16.70)
            box("Flake",p(192,0,112),(17,289,21),"TideLatch",yaw)
            for side in (-1,1):
                box("StageOak",p(189,side*139,76),(17,17,152),yaw=yaw)
            continue
        ramp(p(200,0,0),p(1000,0,-240),271)
        place("OakFlight",*p(600,5,-248),yaw-90,(3.19,2.20,.923),decor=True)
        for s in (-1,1):
            # The wall rail and well rail have genuine gaps for light and sight.
            # Let a wide quadruped turn from the flight onto the diagonal.
            # Posts at the inside corners used to pinch it at both ends.
            lo=275 if s>0 and i in (4,6) else 200
            hi=925 if s>0 and i in (3,5) else 1000
            middle=(lo+hi)/2
            for h in (-28,45,103):
                box("Flake" if h!=45 else "Rail",p(middle,135*s,h-(middle-200)*.3),
                    ((hi-lo)*1.044,12,13 if h!=-28 else 37),yaw=yaw,pitch=-16.70)
            for j in range(9):
                d=lo+j*(hi-lo)/8
                trim("Flake",p(d,135*s,44-(d-200)*.3),(9,10,125),yaw)
        light_at(*p(630,76,82),461,750,6380,bounce=True)
        # Moisture collects under the return flights. Vary the drip line
        # with the stagger of the joists rather than stamping the entire wall.
        place("Conduit",*p(879,-171,-208),yaw,.95,decor=True)
        place("Vent",*p(766,-186,31),yaw,.96,decor=True)
        if i%3!=1:
            place("MossDrape",*p(917,-180,58),yaw,1.04 if i%2 else .74,decor=True)
            place("Cables",*p(687,-175,150),yaw,1.28,decor=True)
        place("Rubble",*p(117,-140,1),yaw-13,(1.04,.61,.36),decor=True)
        if i in (0,3,4,7):
            place("Hurricane",*p(124,-93,2),yaw+22,1.36,decor=True)
            light_at(*p(117,-83,43),161,279,2270,shade=True)
        light_at(*p(-31,63,220),561 if i%2 else 738,685,4870,bounce=True)
        light_at(*p(143,362,134),590,878,7750,tint=(.54,.8,1.))
    light_at(10,66,-1740,571,673,5850,bounce=True)

    # A shorter, exposed crossing. Its boards conduct running footsteps.
    pitch=-degrees(atan2(480,800*sqrt(2)))
    ramp((200,200,-960),(1000,1000,-1440),202)
    for j in range(3):
        d=200+800*(j+.5)/3
        place("Pier",d-11,d-11,-960-(d-200)*.6-43,45,(1.025,1.62,1.),decor=True,pitch=pitch)
    for s in (-1,1):
        for h in (-18,101):
            box("Flake",(600+s*69,600-s*69,-1200+h),(1229,12,16),yaw=45,pitch=pitch)
        for d in range(200,1001,80):
            # Tie each rail to the deck at each floor joist.
            trim("Flake",(d+s*69,d-s*69,-915-(d-200)*.6),(11,11,134),yaw=45)
            trim("Rail",(d+s*69,d-s*69,-872-(d-200)*.6),(12,12,8),yaw=45)
        for d in (246,500,766,958):
            trim("Rail",(d+s*69,d-s*69,-398-(d-200)*.3),(4,4,1250+(d-200)*.6))
    # Sea water at the foot of the well. The emergency exit shares its level.
    box("BayFloor",(600,600,-2385),(1620,1620,30))
    film(liquid,(600,600,-1982),(1594,1594,17),"TideSump")
    place("Dinghy",706,601,-2004,29,1.56,"TideDropBoat",True)
    place("Mooring",877,325,-779,0,.61,"TideDropAnchor",True,90)
    trim("Rail",(862,347,-40.5),(6,6,1211),tag="TideDropCable")
    light_at(592,356,-836,741,661,3280,shade=True)
    for h in (270,-712,-1673,-2108):
        light_at(644,637,h,1780,1420,8100,tint=(.43,.77,1.),bounce=True)
    body(sphere,(592,524,-265),0,(.56,.56,.56),"TideBead",glow).set_actor_enable_collision(False)
    light_at(592,524,-265,1310,736,7900,"TideGleam",tint=(.041,.59,1.))
    rooms(place,box,trim,film,bulb,light_at,sea,spill,glow)
    spawn(u.PlayerStart,-629,-18,96,0)


def rooms(place,box,trim,film,bulb,light_at,sea,spill,glow):
    # The ward walls and furniture appear through the grille before it lifts.
    depths=(650,548,614,421,457,506,735,406,1061)
    for i,depth in enumerate(depths):
        x,y=CORNERS[i%4]
        z=-RISE*i
        yaw=i%4*90
        dx,dy=((-1,0),(0,-1),(1,0),(0,1))[i%4]
        def loc(out,across,h):
            return x+dx*out-dy*across,y+dy*out+dx*across,z+h
        def part(key,out,across,h,d,w,t):
            return box(key,loc(out,across,h),(d,w,t),yaw=yaw)
        distance=200+depth/2
        finish=200+depth
        skin="Tile" if i==8 else "Brine"
        part("Tile" if i==8 else "Tread",distance,0,-10,depth,728,20)
        part("Flake" if i!=8 else "Ceiling",distance,0,364,depth,730,28)
        if i!=1:part(skin,finish+10,0,168,20,749,378)
        for s in (-1,1):
            part(skin,distance,s*365,171,depth,23,368)
            part(skin,211,s*283,171,22,166,369)
            part("Flake",distance,s*350,14,depth,7,27)
            part("Flake",distance,s*350,332,depth,9,32)
        for d in range(265,finish,272):
            part("Flake",d,0,336,15,701,27)
        p=loc(distance,24,213)
        place("Rubble",*loc(finish-82,283,1),yaw+17,(1.43,1.06,.43),decor=True)
        if i in (0,1,3,4,6):
            place("MossDrape",*loc(finish-29,247,134),yaw-90,1.07,decor=True)
        place("Vent",*loc(distance+65,-337,218),yaw,1.02,decor=True)
        light_at(*p,256 if i%2 else 301,671,4950,bounce=True)
        if i not in (1,6,8):
            bulb(*loc(finish-13,-114,211),yaw-90,751)
        if i in (0,1,2,5,6,8):
            film(spill,loc(distance,69,.18),(depth*.6,235,.26),yaw=yaw)
    # The hotel stair ends at an abandoned caretaker's desk.
    place("Credenza",-443,302,0,180,1.21)
    place("Radio",-488,296,80,173,.93)
    place("Inspection",-401,290,81,-38,1.06,"Torch")
    place("Hurricane",-364,292,80,21,1.21,decor=True)
    light_at(-359,272,101,146,259,2240)
    place("Portrait",-527,281,81,157,.94,decor=True)
    place("Steam",-538,-333,10,0,1.17,decor=True)
    place("Radiator",-676,-300,0,0,1.53)
    place("JettyBench",-341,-233,0,80,.86)
    place("Linen",-786,235,0,112)
    place("Cables",-574,-306,177,0,1.,decor=True)
    place("Waste",-580,-146,0,21,.86)
    place("Pallet",-129,-118,0,18,.64)

    # Two distinct sea openings. One seam breathes with a crest of the swell.
    for i,x in enumerate((1031,1369)):
        box("Brine",(x,-758,-196),(338,21,89))
        box("Brine",(x,-758,65),(338,21,91))
        for s in (-1,1):box("Brine",(x+s*135,-758,-66),(69,21,172))
        place("StormSash",x,-753,-240,0,(1.54,1.25,1.25),decor=True)
        film(sea,(x,-782,-63),(238,7,192))
        for division in (-44,44):
            trim("Rail",(x+division,-749,-66),(4,5,171))
        trim("Rail",(x,-748,-41),(203,5,5))
        trim("Flake",(x,-738,24),(231,22,16))
        box("Flake",(x,-729,-66),(176,9,142),"TideEast" if i else "TideWest")
        trim("Flake",(x,-723,-144),(231,35,11))
        place("Radiator",x,-724,-240,0,1.11)
        for side in (-1,1):
            trim("Rail",(x+side*73,-721,-211),(4,6,56))
            trim("Rail",(x+side*66,-721,-184),(17,6,6))
        place("Rubble",x+44,-678,-238,26,(.84,.49,.18),decor=True)
        light_at(x,-690,-51,285,420,7500,"TideWave"+str(i),tint=(.25,.72,1.))
        film(glow,(x,-741,-139),(146,3,3),"TideSurf"+str(i))
    box("Brine",(1200,-757,-65),(69,28,354))
    place("Clockface",1200,-727,-31,0,1.11,decor=True)
    place("MossDrape",922,-702,-126,0,(1.04,1,1.13),decor=True)
    place("Drapes",1047,-688,-203,0,.86,decor=True)
    place("MossDrape",1460,-693,-87,0,(1.2,.87,.91),decor=True)
    place("JettyBench",1345,-571,-240,16,1.)
    place("BoatLine",1289,-584,-194,12,1.12,decor=True)
    place("Hurricane",1420,-550,-194,27,1.26,decor=True)
    light_at(1420,-543,-161,171,294,2360,shade=True)
    place("Cables",1156,-720,22,0,1.25,decor=True)
    place("Linen",1054,-544,-240,-19,.83)
    place("Chair",962,-479,-240,115,1.03)
    place("Cask",1499,-404,-240,27,.83)
    place("BoatLine",1481,-391,-175,-28,1.24,decor=True)
    bulb(855,-385,-38,-90,298)
    # A suspended counterweight at the hoist. The two brass cheeks are the
    # actual catch width. Pulling late kicks the pawl back into motion.
    place("Hoist",1626,965,-480,32,1.1)
    place("Drydock",1963,1381,-480,90,1.)
    place("Toolbox",1963,1373,-387,-49,.79,decor=True)
    place("Hurricane",1910,1316,-387,0,1.18,decor=True)
    light_at(1910,1306,-357,197,303,2520)
    place("Steam",1993,1054,-475,90,.82,decor=True)
    place("Cables",1761,866,-280,0,1.15,decor=True)
    box("Flake",(1937,1061,-327),(25,232,281))
    box("Rail",(1917,1061,-248),(34,164,17))
    trim("Rail",(1885,1061,-309),(6,7,124),tag="TideBeam")
    place("Wheel",1885,1061,-369,90,.69,"TideWeight",True)
    trim("Rail",(1905,1061,-373),(116,149,8))
    trim("Rail",(1905,1061,-474),(116,149,13))
    for sign in (-1,1):
        trim("Rail",(1858,1061+sign*61,-424),(12,11,93))
        trim("Rail",(1897,1061+sign*71,-425),(95,12,8))
    place("Vent",1854,1061,-461,-90,(.74,.87,.56),decor=True)
    place("Manifold",1937,1067,-477,0,.73,decor=True)
    place("ClockLamp",1852,950,-272,-90,.95,decor=True)
    light_at(1802,970,-281,296,366,3440,shade=True)
    for s in (-1,1):
        trim("Rail",(1908,1061+s*28,-370),(38,9,42))
    place("Bleed",1856,1061,-399,0,1.74,"TideBrake")
    box("Shutter",(1909,1061,-424),(98,132,109),"TideGear")
    place("JettyBench",1600,1499,-480,6,.9)
    place("BoatLine",1593,1504,-435,13,1.31,decor=True)
    # Below the winch the wall is full of tide marks and drying furniture.
    place("Sack",-228,1649,-720,-15,.85)
    place("Cask",-233,1513,-720,31,1.24)
    place("Dinghy",163,1616,-719,87,1.04)
    place("BoatLine",4,1676,-680,50,1.03,decor=True)
    place("Manifold",-2,1792,-607,90,1.23,decor=True)
    place("Hurricane",-301,1470,-720,-9,1.38)
    light_at(-301,1446,-689,121,293,2470)
    # Release the suspended anchor from the landing or head straight down.
    place("Hoist",-424,197,-960,-24,1.12)
    place("Drydock",-606,-152,-960,-90,1.36)
    place("Cables",-412,330,-818,180,.83,decor=True)
    place("BoatLine",-363,-98,-960,-16,1.52,"TideAnchor")
    place("Hurricane",-371,-173,-960,35,1.69)
    light_at(-376,-151,-931,158,382,2830)
    # Long route. The bypass slows both valves on the lower level.
    place("Vessel",974,-548,-1200,8,1.14)
    place("Manifold",1298,-629,-1134,90,1.,decor=True)
    place("Radiator",1488,-503,-1200,90,1.26)
    place("Steam",1219,-656,-1131,0,1.14,decor=True)
    place("Wheel",1280,-587,-1097,0,1.07,"TideBypass")
    # The high and low feeds frame a moving float and two reference lines.
    for i,y in enumerate((1090,1310)):
        place("Vessel",2016,y,-1440,17*(i-1),1.02)
        trim("Rail",(1895,y,-1335),(105,16,15))
        place("Bleed",1844,y,-1335,0,1.89,"TideWaste" if i else "TideFeed")
        place("Manifold",2114,1014+i*377,-1263,0,.78,decor=True)
        # A raised plus or minus on a bolted plate at the valve stem.
        trim("Rail",(1888,y,-1302),(9,8,87))
        trim("Flake",(1881,y,-1270),(7,55,42))
        trim("Rail",(1876,y,-1270),(4,31,5))
        if not i:trim("Rail",(1876,y,-1270),(4,5,29))
        for s in (-1,1):
            trim("Rail",(1877,y+s*23,-1270),(4,4,4))
        trim("Rail",(1897,y,-1373),(19,11,135))
        trim("Rail",(1897,y,-1434),(48,30,12))
    box("Shutter",(1927,1200,-1314),(25,72,194))
    box("Rail",(1934,1200,-1424),(71,93,32))
    trim("Rail",(1901,1200,-1223),(59,75,8))
    for sign in (-1,1):
        trim("Rail",(1903,1200+sign*24,-1315),(12,9,181))
        film(glow,(1884,1200,-1315+sign*11),(4,76,2.7),"TideBand"+str(sign))
    trim("Flake",(1894,1200,-1296),(16,39,12),tag="TideFloat")
    place("Cables",1658,1530,-1250,180,1.24,decor=True)
    place("Cask",1506,933,-1440,28,1.14)
    place("Radiator",1742,878,-1440,0,1.21)
    place("JettyBench",1693,1490,-1440,0,1.12)
    bulb(1708,872,-1221,0,842)
    light_at(1663,1267,-1236,437,526,6300,shade=True)
    place("Steam",1649,1512,-1424,180,1.12,decor=True)
    place("Toolbox",1640,1486,-1387,6,.72,decor=True)
    place("Hurricane",1786,1493,-1388,-18,1.14,decor=True)
    light_at(1788,1471,-1360,111,288,2450,shade=True)
    place("Surgical",-179,1659,-1680,76)
    place("DividerCloth",-64,1755,-1680,-19,1.1)
    place("Wheelchair",218,1563,-1680,126,1.07)
    place("Gurney",-13,1576,-1680,84,1.)
    # Rolling steel flood door and the first tiled, curtained ward bay.
    box("Shutter",(-212,0,-1778),(24,218,283),"TideGate")
    trim("Rail",(-197,0,-1907),(17,215,16),tag="TideGateLip")
    for x in (-417,-936):
        trim("Rail",(x,0,-1599),(58,194,11))
        for s in (-1,1):trim("Fluorescent",(x+s*13,0,-1605),(12,175,4))
        light_at(x,0,-1641,586,545,5350,shade=True)
    place("DividerCloth",-517,-226,-1920,5,1.29)
    place("DividerCloth",-882,231,-1920,15,1.21)
    place("Gurney",-764,-174,-1920,63,1.08)
    place("Surgical",-942,-262,-1920,-35,1.03)
    place("Wheelchair",-486,239,-1920,-107,.98)
    place("Radiator",-1016,322,-1920,180,1.41)
    place("Phone",-1221,-3,-1820,-90,1.38,"TidePhone")
    place("Cables",-1233,-9,-1710,-90,1.22,decor=True)
    light_at(-1145,17,-1751,227,363,2940)
