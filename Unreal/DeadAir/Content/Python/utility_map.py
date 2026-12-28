"""Level 2. Hot oil return, inclined haulage, overhead inspection way and relay gallery."""
import unreal as u
from math import atan2,degrees,hypot,sin,cos,radians


def moving(tag):
    return bool(tag and tag.startswith(("UtilDial","UtilWheel","UtilCar","UtilBridge","UtilLamp",
                                       "UtilDoor","UtilCold","UtilWarm","UtilGuide","UtilShutter")))


def import_plant(load,manifest,transfer,library,meshes,s):
    models={}
    for key,entry in manifest.items():
        model=models[key]=load(transfer/entry["file"],"/Game/Imported/Utility/"+key,u.StaticMesh)
        if key in ("CabinetCart","LoadingTruck","TubeBank","Cooler","Separator","Receiver"):
            u.DAMapAuthor.use_surface_collision(model)
        for slot in model.get_editor_property("static_materials"):
            s.grade_source(slot.get_editor_property("material_interface"),key)
        library.save_loaded_asset(model,False)
    return models


def assemble(spawn,body,box,p,cube,mats,paint,bulbs,light,spill,steam,glass,world):
    groups={}
    cylinder=u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Cylinder")
    plane=u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Plane")
    def scales(s):return s if isinstance(s,tuple) else (s,s,s)
    def prop(k,x,y,z=0,yaw=0,sc=1.,tag=None,solid=False,pitch=0):
        a=body(p[k],(x,y,z),yaw,scales(sc),tag,pitch=pitch)
        if not solid:a.set_actor_enable_collision(False)
        return a
    def group(k,x,y,z=0,yaw=0,sc=1.,pitch=0):
        t=u.Transform()
        t.translation=u.Vector(x,y,z)
        t.rotation=u.Rotator(yaw=yaw,pitch=pitch,roll=0).quaternion()
        t.scale3d=u.Vector(*scales(sc))
        groups.setdefault(k,[]).append(t)
    def detail(mat,pos,size,tag=None,yaw=0,pitch=0,mesh=cube,solid=False):
        a=body(mesh,pos,yaw,tuple(v*.01 for v in size),tag,mat,pitch)
        if not solid:a.set_actor_enable_collision(False)
        return a
    def glow(k,pos,size,tag=None):
        a=detail(bulbs[k],pos,size,tag)
        a.static_mesh_component.set_cast_shadow(False)
    def fill(x,y,z,lm,r,k=4350,shadow=False,tag="PipeBounce"):
        a=light(x,y,z,tag,lm,r,k)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",shadow)
        c.set_editor_property("volumetric_scattering_intensity",.63 if shadow else .26)
        c.set_editor_property("specular_scale",.56 if shadow else .26)
        c.set_editor_property("source_radius",12.)
        c.set_editor_property("source_length",58.)
        return a
    def tube(x,y,z,k,lm,r,shade=False):
        ceiling=(779 if x<1590 else 983 if x<7320 else 388 if x<7920 else
                 451 if x<9350 else 338 if abs(y-2000)>250 else 420)
        for dx in (-52,52):
            box("Rail",(x+dx,y,(ceiling+z+9)*.5),(1.8,1.8,ceiling-z-6))
        box("Oxide",(x,y,z+6),(143,26,8))
        for v in (-6,6):glow("OldTube" if k<4000 else "Opal",(x,y+v,z),(127,4.6,5))
        for v in (-63,63):box("Rail",(x+v,y,z+1),(4,25,9))
        fill(x,y,z-21,lm,r,k,shade)
    def jet(x,y,z,w,h,yaw):
        a=body(plane,(x,y,z),yaw,(w*.01,h*.01,1.),mat=steam)
        a.set_actor_rotation(u.Rotator(roll=90,yaw=yaw,pitch=0),False)
        a.set_actor_enable_collision(False)
        a.static_mesh_component.set_cast_shadow(False)
    def ramp(a,b,z0,z1,y,w,mat="BayFloor",h=26):
        length=hypot(b-a,z1-z0)
        pitch=degrees(atan2(z1-z0,b-a))
        return box(mat,((a+b)/2,y,(z0+z1)*.5-h*.5*length/(b-a)),(length,w,h),pitch=pitch)
    def rail(a,b,z0,z1,y):
        for dz in (12,57,107):
            ramp(a,b,z0+dz,z1+dz,y,6,"Oxide",18 if dz==12 else 5.5)
        n=max(1,round((b-a)/161))
        for i in range(n+1):
            box("Oxide",(a+(b-a)*i/n,y,53+z0+(z1-z0)*i/n),(6,6,109))
    def spill_at(x,y,z,w,d):
        a=detail(spill,(x,y,z+.37),(w,d,.52))
        a.static_mesh_component.set_cast_shadow(False)

    # The same shaft rim and ladder seen from the previous boiler room.
    spawn(u.PlayerStart,-182,-65,335,6,-5)
    box("BayFloor",(755,0,222),(3090,1140,36))
    box("Limewash",(405,0,792),(2420,1140,28))
    box("Limewash",(-794,0,510),(20,1140,540))
    for s in (-1,1):
        box("Limewash",(405,s*565,510),(2420,24,540))
        box("Oxide",(399,s*546,267),(2400,11,54))
        for i in range(6):
            group("Steam",i*355-481,499*s,244,s*90-90,(1.06,1.2,1.23))
            group("PipeTray",i*379-470,s*514,610,0,(.89,1.16,.9))
        prop("Loom",1356,513*s,599,0,1.49)
    box("Limewash",(1555,397,509),(48,320,540))
    box("Limewash",(1555,-525,509),(48,80,540))
    box("Oxide",(1555,-127,736),(55,754,103))
    prop("Ducts",385,165,703,0,(.73,.6,.16))
    prop("Breather",-617,356,240,8,1.19)
    prop("ReachLadder",-545,8,247,90,(.69,1.08,.88),pitch=1)
    prop("Grate",-536,21,234,0,(3.1,3.1,.33))
    prop("ValveDrum",-720,52,356,0,1.04)
    prop("LoadingTruck",-349,-348,242,81,.92,solid=True)
    prop("ToolCart",206,-279,240,-23,1.,solid=True)
    prop("Inspection",213,-266,340,-61,1.38,"Torch",True)
    prop("CabinetCart",334,382,240,26,1.05,solid=True)
    prop("Barrel",136,421,240,4,.93,solid=True)
    prop("Hose",533,-399,240,-103,1.34)
    prop("CabinetSwitch",1279,507,307,0,1.28)
    for i,s in enumerate((-1,1)):
        # Needle, round bezel and wheel face the operator on the centre walk.
        x=891+141*i
        prop("Compressor",x,s*411,240,90,1.06,solid=True)
        # Floor-mounted flange, return riser and tube join the pressure
        # head and valve. There is no freestanding gauge in mid-air.
        box("Oxide",(x,s*342,249),(83,62,18))
        box("Rail",(x,s*342,335),(38,28,168))
        box("Oxide",(x,s*341,396),(63,34,76))
        box("Rail",(x,s*333,415),(41,41,31))
        for h in (269,320,367):
            detail(paint["Alloy"],(x,s*343,h),(53,42,7),mesh=cylinder)
        for dx in (-31,31):
            detail(paint["Handle"],(x+dx,s*336,260),(9,9,7),mesh=cylinder)
        prop("ValveDrum",x,s*300,343,-90*s,1.18,f"UtilWheel{i}",True)
        box("Oxide",(x,s*340,339),(15,86,14))
        for y,d,th,mat in ((321,53,16,mats["Rail"]),(314,49,8,paint["Ink"]),
                           (311,46,4,mats["Paper"]),(309,43,1.8,paint["Ivory"])):
            detail(mat,(x,s*y,418),(d,d,th),yaw=90,pitch=90,mesh=cylinder)
        # Fine divisions sit behind the needle. The eye reads a single
        # long pointer with a short tail, rather than two opposite values.
        for t in range(-24,25):
            angle=radians(t*4.5)
            h=3.4 if t%4==0 else 1.27
            r=19.5-h*.5
            detail(paint["Red" if t>=7 else "Ink"],(x+s*r*sin(angle),s*307.9,418+r*cos(angle)),
                   (h,.32,.55 if t%4==0 else .27),pitch=90-s*degrees(angle))
        for angle in (134,226,0):
            a=radians(angle)
            detail(mats["Rail"],(x+22.5*sin(a),s*309.3,418+22.5*cos(a)),(1.65,1.65,1.6),
                   yaw=90,pitch=90,mesh=cylinder)
        detail(paint["Red"],(x,s*306.6,418),(23,.8,1.05),f"UtilDial{i}")
        detail(paint["Alloy"],(x,s*305.9,418),(4.8,4.8,2.2),yaw=90,pitch=90,mesh=cylinder)
        detail(glass,(x,s*304.2,418),(46,46,.66),yaw=90,pitch=90,mesh=cylinder)
        fill(x,s*211,467,227,372,3780)
    for x,y,k in ((-211,74,3040),(675,-157,5290),(1315,115,3650)):
        tube(x,y,655,k,1410,726,x==675)
    fill(161,266,423,516,617,4580)
    fill(1142,-403,548,312,553,3330)
    fill(-337,-297,328,268,433,4070)
    spill_at(661,0,240,731,436)
    jet(1101,284,463,242,395,32)
    prop("Conduit",86,534,244,180,1.23)
    prop("Junction",-64,537,446,180,1.17)
    prop("Loom",-65,518,382,180,.81)
    prop("Fan",1267,-524,481,0,1.69)
    prop("Rack",1116,-481,240,7,1.04,solid=True)
    prop("Pallet",202,302,240,24,.95)
    prop("Box",187,302,255,23,1.)
    prop("Box",226,331,255,19,.75)
    prop("Box",183,296,289,7,.77)
    prop("Shale",642,419,240,14,(.57,.37,.13))
    prop("Spanner",167,-286,337.1,-63,1.14)
    prop("Toolbox",305,-333,240,-38,1.04)
    prop("Loom",659,-516,533,0,1.72)
    prop("Radiator",537,511,306,180,1.14)
    for x,y in ((-418,553),(226,-554),(1364,553)):
        box("Poured",(x,y,491),(58,39,504))
        box("Rail",(x,y,276),(73,57,72))

    # Two walks in a single open process hall. The south ramp goes over the
    # pipe bed; the cart and the opposite inspection aisle descend together.
    box("Limewash",(4475,-746,481),(5780,28,1024))
    box("Limewash",(4475,1230,481),(5780,28,1024))
    box("Limewash",(4475,242,1001),(5782,2012,27))
    box("Limewash",(1594,855,484),(26,745,1015))
    box("Limewash",(1594,-656,484),(26,202,1015))
    box("Limewash",(1594,0,889),(26,1240,223))
    for y,w in ((-633,157),(894,669)):box("BayFloor",(1950,y,226),(700,w,28))
    ramp(2300,5100,240,0,451,1542)
    ramp(5100,7350,0,0,451,1542)
    for a,b,z0,z1 in ((2300,3150,240,505),(3150,5380,505,505),(5380,7050,505,0)):
        ramp(a,b,z0,z1,-521,402,"Rail",24)
        for y in (-333,-701):rail(a,b,z0,z1,y)
    ramp(7050,7350,0,0,-521,402)
    box("Oxide",(4751,-711,107),(3934,40,255))
    for x in (2664,3419,4204,4985,5715,6420):
        group("Gantry",x,-493,-14,0,(1.17,1.51,1.07))
        if 3160<x<5300:group("Bracing",x,-493,200,0,(1.13,1.23,1.33))
    for x in (1910,3230,4980,6360,7200):
        for y in (-711,1174):
            box("Oxide",(x,y,491),(64,37,982))
        box("Oxide",(x,240,940),(40,1979,63))
        box("Rail",(x,240,904),(72,1979,9))
    # A slotted guard between the haul road and patrol aisle; both ends and
    # both crossovers really are open to the pursuer.
    def deck(x):return 240*max(0,min(1,(5100-x)/2800))
    for a,b in ((2380,3210),(3760,5030),(5180,5740),(6340,7270)):
        rail(a,b,deck(a),deck(b),231)
    for x in (2620,3910,5410,6630):
        h=deck(x)
        box("Oxide",(x,229,h+277),(51,51,578))
        box("Rail",(x,229,h+24),(81,77,49))
        group("Loom",x,242,h+483,90,1.67)
    prop("Headers",2944,936,180,0,(.51,.17,.29))
    prop("Receiver",3625,939,132,0,(.31,.31,.33))
    prop("Separator",4380,940,64,-90,(.83,.58,.235))
    prop("Cooler",5670,922,0,0,(.77,.68,.44),solid=True)
    prop("TubeBank",6924,918,0,90,(.61,.42,.75),solid=True)
    # Low steel curbs keep feet and pathfinding off the raised plant plinth.
    for a,b in ((1870,2300),(2300,5100),(5100,7330)):
        ramp(a,b,deck(a)+53,deck(b)+53,643,31,"Oxide",63)
    prop("ProcessRack",3582,59,574,0,(1.05,.87,.22))
    prop("Ducts",6200,375,599,0,(.63,1.24,.24))
    prop("FeedPumps",4417,-661,511,0,(.82,.89,.86))
    for x in (2146,2986,3830,4650,5490,6331,7134):
        group("Steam",x,-716,668,180,(2.41,.9,.96))
        group("PipeTray",x,511,768,0,(1.97,1.63,1.43))
    for x,y,z,k in ((1920,-165,599,4100),(2754,208,598,2960),(3570,83,526,4930),
                    (4167,-489,891,4400),(4855,304,462,3280),(5723,-418,787,2740),
                    (6240,-135,431,4450),(7060,318,473,2950)):
        tube(x,y,z,k,1766,817,x in (2754,4167,6240))
    for x,y,z in ((3500,823,413),(4492,588,363),(5880,739,244),(3071,-466,694)):
        fill(x,y,z,382,642,4730)
    # Cool reflected light under the walkway, a service light inside
    # the tower and a low warm pool on the return side of the shield.
    for x,y,z,lm,r,k in ((2421,-511,456,538,576,4680),(3366,-564,267,529,723,5520),
                         (4258,548,268,1122,661,3790),(4031,102,417,589,547,5120),
                         (5258,53,249,552,654,4350),(4775,-573,308,416,728,3900),
                         (5043,-619,673,609,695,5010),(6156,-434,227,597,704,3630),
                         (6780,-250,272,486,573,5160),(7552,-35,196,269,533,4240),
                         (2942,827,612,812,824,4310),(4563,863,749,991,941,5180)):
        fill(x,y,z,lm,r,k,x==4258)
    # Low inspection lights on the inside of the gantry. The warm key
    # comes from the operator side of the shield, clear of the rail.
    for x in (3060,3782,4663,5536):
        z=deck(x)+222
        box("Rail",(x,-335,z+18),(102,37,18))
        glow("OldTube",(x,-310,z+11),(96,10,9))
        fill(x,-241,z,573,434,3890,x==3782)
    prop("Steam",5087,643,21,0,(1.58,1.4,1.31))
    prop("PipeTray",4301,1004,857,0,(5.36,1.2,1.37))
    prop("Loom",4960,205,396,93,1.37)
    for x in (3124,3840,4864,5316):
        prop("Junction",x,-693,533,0,.86)
    for x,y,z,rot in ((3590,640,340,29),(4700,668,239,65),(6015,550,218,23)):
        jet(x,y,z,736,469,rot)
    for y in (-41,81):
        for a,b in ((1620,2300),(2300,5100),(5100,7285)):
            ramp(a,b,deck(a)+3,deck(b)+3,y,8,"Oxide",5)
    for x in range(1980,7080,231):
        detail(paint["Ochre"],(x,-82,deck(x)+.8),(76,7,.68),pitch=-4.9 if 2300<x<5100 else 0)
    spill_at(6017,236,0,794,511)
    # Inspection trolley, welded shield and manual brake share a rigid frame.
    prop("Trolley",2070,20,244,0,1.14,"UtilCarDeck",True)
    box("Oxide",(2070,60,374),(207,8,205),"UtilCarApron")
    for i,x in enumerate((1973,2167)):
        box("Rail",(x,57,371),(8,17,219),f"UtilCarPost{i}")
    detail(paint["Ochre"],(2070,55,460),(181,3,12),"UtilCarStripe")
    prop("Loom",2114,49,450,0,.83,"UtilCarCable")
    prop("ValveDrum",2070,-61,361,90,.93,"UtilCarBrake",True)
    box("Rail",(2070,-38,361),(12,69,12),"UtilCarPin")
    prop("LightSwitch",1810,-685,369,0,2.2,"UtilPull",True)
    box("Oxide",(1810,-714,370),(48,46,69))

    # A caged trench: one working bridge and a full drop underneath it.
    box("Limewash",(7635,206,-412),(575,1945,39))
    for x in (7340,7931):box("Poured",(x,209,-214),(20,1958,374))
    for y in (-545,561):box("Limewash",(7635,y,243),(570,24,1365))
    for y,w in ((-504,430),(615,1202)):
        box("Oxide",(7336,y,459),(23,w,1038))
    box("Oxide",(7347,-137,689),(19,307,658))
    box("Oxide",(7635,0,411),(574,1134,48))
    for i,y in enumerate((-309,13)):
        box("Rail",(7634,y,57),(574,12,121),f"UtilBridgeEdge{i}")
    box("Rail",(7635,-148,-12),(570,323,24),"UtilBridgeWay")
    for i in range(8):
        detail(paint["Ochre"],(7379+73*i,-149,1.4),(18,286,1.2),f"UtilBridgeBar{i}",yaw=-6)
    for x in (7311,7983):
        for y in (-349,67):
            box("Rail",(x,y,194),(31,32,391))
            box("Oxide",(x,y,47),(42,53,94))
        box("Rail",(x,-144,367),(48,491,33))
    prop("Loom",7275,141,282,91,1.4)
    prop("CabinetSwitch",7280,126,107,90,1.39)
    prop("Conduit",7291,269,0,90,1.18)
    prop("Pallet",6780,-586,0,26,.95)
    prop("Barrel",6758,-566,14,-4,1.,solid=True)
    prop("Shale",6518,-478,0,91,(.6,.5,.14))
    prop("Hoist",7120,152,0,11,.97,solid=True)
    prop("Steam",7662,518,-317,-90,1.23)
    prop("Manifold",7666,-514,-175,90,1.33)
    fill(7564,-173,-206,472,580,2570)
    tube(7647,-131,348,4670,699,638)
    for a,b in ((2300,5100),(5100,7050)):
        rail(a,b,deck(a),deck(b),-317)
    box("Shutter",(7349,-138,115),(14,299,233),"UtilShutter")
    for i in range(4):
        detail(paint["Ochre"],(7340,-244+70*i,82),(4,36,16),f"UtilShutterMark{i}",pitch=17)
    # Two perpendicular runs break the sight line from the rail bed. The
    # long overhead lamp has no power beyond its own moving contact shoes.
    box("BayFloor",(8635,861,-16),(1430,2790,32))
    box("Limewash",(8635,861,467),(1430,2790,34))
    for y,w in ((-417,230),(1132,2236)):
        box("Limewash",(7926,y,221),(24,w,463))
    box("Limewash",(7929,-144,407),(26,339,103))
    box("Limewash",(8635,-528,219),(1431,22,475))
    box("Limewash",(9346,610,228),(30,2283,478))
    box("Limewash",(8635,2250,219),(1431,23,474))
    for x in (8106,8524,8940):
        group("Steam",x,-480,3,180,(1.18,1.,1.36))
    for y in (292,699,1106,1513,1920):
        group("PipeTray",7997,y,251,90,(.98,1.,1.22))
        group("PipeTray",9238,y,327,-90,(.98,1.2,.97))
    prop("Breather",9155,-215,0,180,1.59,solid=True)
    prop("LoadingTruck",8241,471,0,-35,.98,solid=True)
    prop("Toolbox",8424,345,0,136,.81)
    prop("Barrel",8146,363,0,-11,.88,solid=True)
    prop("Hose",8502,-406,3,51,1.08)
    prop("CabinetCart",9154,1090,0,8,1.13,solid=True)
    prop("Generator",8266,2015,0,-16,.97,solid=True)
    prop("Junction",8158,1576,0,0,.75)
    for x,y,z,k in ((8711,-166,358,3450),(8610,993,373,4900),(8992,1973,351,2990)):
        tube(x,y,z,k,1550,816,y==993)
    jet(8530,426,211,406,321,67)
    spill_at(8651,715,0,755,649)
    prop("Radiator",8511,2209,21,180,1.17)
    prop("Conduit",8880,2208,1,180,1.26)
    prop("Junction",9045,2213,261,180,1.32)
    prop("Loom",8925,2198,182,180,1.08)
    prop("ToolCart",8489,2058,1,-13,.94,solid=True)
    prop("Toolbox",8490,2050,91,32,.87)
    prop("Pallet",8246,1431,0,3,1.04)
    prop("Barrel",8244,1433,15,12,.98,solid=True)
    prop("Hose",8874,2121,1,-29,1.21)
    prop("Rack",9242,2090,0,90,.91,solid=True)
    prop("Shale",9312,2148,0,16,(.97,.4,.16))
    box("Rail",(9030,2216,122),(132,48,243))
    box("Oxide",(9030,2187,135),(114,10,168))
    for x in (8982,9079):
        for z in (65,201):detail(paint["Handle"],(x,2180,z),(6,6,5),yaw=90,pitch=90,mesh=cylinder)
    prop("CabinetSwitch",8970,2171,123,14,.8)
    prop("PipeTray",8560,1701,371,0,(3.12,1.1,1.08))
    prop("Loom",9300,1460,244,90,1.23)
    prop("Junction",9312,1433,127,90,.96)
    prop("Conduit",9323,1281,5,90,1.26)
    fill(8771,1853,174,306,512,4430)
    box("Rail",(9030,2164,122),(17,49,17))
    prop("ValveDrum",9030,2147,122,-90,1.25,"UtilSend",True)
    glow("Apricot",(9030,2188,215),(47,8,8))
    box("Rail",(9030,2219,312),(6,8,183))
    box("Rail",(9230,2219,401),(404,8,6))
    box("Rail",(9425,2110,401),(6,220,6))

    # Inset, operable door pockets and wired glass. A working desk phone
    # can ring in either room. Both are furnished and reachable in each run.
    box("BayFloor",(12425,2000,-15),(6150,513,30))
    box("Limewash",(12425,2000,434),(6150,513,27))
    box("Limewash",(15500,2000,209),(29,524,436))
    for i,(x,s) in enumerate(((12120,-1),(13640,1))):
        y=2000+250*s
        def wall(a,b,z=211,h=425):
            box("Limewash",((a+b)*.5,y,z),(b-a,26,h))
        wall(9350,x-507)
        wall(x-168,x-97)
        wall(x+97,15500)
        wall(x-97,x+97,338,174)
        wall(x-507,x-168,51,102)
        wall(x-507,x-168,331,190)
        detail(glass,(x-337,y,169),(340,6,136),solid=True)
        for dx in (-505,-397,-285,-170):
            box("Rail",(x+dx,y,169),(7,28,138))
        for z in (101,185,234):
            box("Rail",(x-337,y,z),(340,35,5))
        box("Shutter",(x,y-23*s,124),(193,13,248),f"UtilDoor{i}")
        for side in (-1,1):
            box("Oxide",(x-72,y+side*10-23*s,111),(7,8,45),f"UtilDoorGrip{i}_{side}")
        box("Rail",(x+91,y-19*s,251),(392,37,12))
        glow("Blue",(x-122,y-16*s,159),(21,6,14),f"UtilCold{i}")
        glow("Apricot",(x-122,y-16*s,159),(21,6,14),f"UtilWarm{i}")
        box("Linoleum",(x,y+471*s,-10),(1240,946,20))
        box("Acoustic",(x,y+471*s,348),(1240,946,21))
        box("Chalk",(x,y+940*s,169),(1251,20,352))
        for dx in (-620,620):
            box("Chalk",(x+dx,y+470*s,169),(22,936,352))
        for dx in (-594,588):
            box("Rail",(x+dx,y+480*s,16),(32,930,32))
        desk=2000+823*s
        prop("Writing",x+263,desk,0,180 if i else 0,1.,solid=True)
        prop("Bakelite",x+215,desk-8*s,76.8,16 if i else 184,1.25,f"UtilPhone{i}",True)
        prop("Books",x+326,y+892*s,0,180 if i else 0,1.09,solid=True)
        prop("Cabinet",x+495,y+877*s,0,166 if i else -8,1.04,solid=True)
        prop("Radiator",x-14,y+915*s,23,180 if i else 0,1.23)
        prop("Conduit",x+109,y+903*s,1,180 if i else 0,1.16)
        prop("Fan",x+422,y+911*s,244,180 if i else 0,1.07)
        prop("Box",x+441,y+776*s,0,58,1.11)
        prop("Box",x+449,y+775*s,37,38,.95)
        prop("Box",x+90,y+808*s,0,-32,.94)
        prop("Portrait",x-146,y+905*s,149,180 if i else 0,1.21)
        prop("Cabinet",x+573,y+447*s,0,90,.97,solid=True)
        prop("DrawerBank",x+572,y+627*s,0,90,.81,solid=True)
        box("Rail",(x,y+925*s,13),(1190,12,25))
        box("Rail",(x,y+926*s,112),(1190,10,7))
        for a in (-484,-202,102,475):
            box("Rail",(x+a,y+468*s,334),(4,882,5))
        for b in (225,534,816):
            box("Rail",(x,y+b*s,334),(1188,4,5))
        fill(x+318,y+801*s,256,555,578,4360)
        prop("Swivel",x+332,desk-101*s,0,32 if i else 146,1.,solid=True)
        prop("DutyClock",x+26,y+916*s,213,180 if i else 0,1.54)
        prop("Locker",x+526,y+197*s,0,-90,1.,solid=True)
        prop("Waste",x-519,y+648*s,0,86,.76)
        prop("LightSwitch",x-138,y+17*s,137,180 if i else 0,1.56,f"UtilRecall{i}",True)
        box("Rail",(x-138,y+10*s,137),(34,7,51))
        if i:
            prop("DrawerBank",x-297,y+817*s,0,180,1.,solid=True)
            prop("Printer",x-282,y+822*s,100,-173,.92)
            prop("LoadingTruck",x-409,y+218*s,0,104,1.,solid=True)
            prop("Box",x-348,y+267*s,0,31,.93)
            spill_at(x-85,y+730*s,0,523,216)
        else:
            prop("Settee",x-451,y+471*s,0,90,1.,solid=True)
            prop("Tea",x-251,y+498*s,0,-2,1.,solid=True)
            prop("Credenza",x-303,y+824*s,0,12,.89,solid=True)
            prop("Lamp",x-547,y+226*s,0,41,1.23)
        for j in range(3):
            prop("Box",x-526+j*37,y+93*s,0,(-23,12,-4)[j],(.76,.92,.85)[j])
        fill(x-312,y-128*s,178,498,533,4770)
        fill(x-386,y+214*s,217,371,466,4290)
        tube(x-245,y+443*s,311,3910 if i else 5450,1427,694,True)
        tube(x+325,y+371*s,315,4370,715,484)
        fill(x+219,desk-50*s,182,463,374,2810,True,f"UtilGuide{i}")

    for dx in (-29,29):
        box("Rail",(12200,2000+dx,393),(5654,6,12))
    for x in range(9440,15250,412):
        box("Oxide",(x,2000,407),(11,486,12))
        for s in (-1,1):
            group("PipeTray",x+161,2000+175*s,325,0,(.97,.92,.76))
            if (s==-1 and 11420<x<12410) or (s==1 and 12950<x<13980):continue
            group("Steam",x+105,2000+s*204,8,90*s-90,(1.23,.59,.87))
            if (x//412+s)%3==1:
                prop("Junction",x+94,2000+217*s,192,180 if s==1 else 0,1.07)
                prop("Loom",x+147,2000+208*s,132,0,.82)
    for x,s,k in ((9647,-1,5020),(10421,1,3220),(11541,-1,5390),(12746,1,2750),
                  (13889,-1,3670),(14890,1,4750)):
        tube(x,2000+s*102,288,k,806,685,x in (10421,13889))
    for x,s in ((9862,1),(10878,-1),(12991,1),(14186,-1),(15085,1)):
        prop("Loom",x,2000+191*s,267,0,1.15)
        if s<0:prop("Hose",x,2000+174*s,1,36,.9)
    prop("CabinetCart",10760,2146,0,-6,1.03,solid=True)
    prop("LoadingTruck",12487,2149,0,92,.96,solid=True)
    prop("Breather",14445,1829,0,84,1.14,solid=True)
    prop("Manifold",15346,2000,0,90,1.06)
    prop("Barrel",15166,1844,0,0,.98,solid=True)
    spill_at(10232,1980,0,726,327)
    spill_at(14332,2105,0,674,244)
    jet(11153,1811,197,539,394,48)
    jet(14726,2177,174,367,289,-61)
    for x,s in ((9584,-1),(10478,1),(11149,-1),(12899,-1),(14243,1),(15072,-1)):
        prop("Conduit",x,2000+206*s,0,180 if s>0 else 0,1.)
        prop("Fan",x+115,2000+208*s,206,180 if s>0 else 0,1.13)
    prop("Shale",10227,1828,1,118,(.65,.29,.1))
    prop("Pallet",11178,2163,0,8,.97)
    prop("Barrel",11173,2154,15,21,.92,solid=True)
    prop("Hose",13749,1815,0,-56,1.26)
    box("Oxide",(9420,2000,364),(86,94,35),"UtilLampCarriage")
    box("Rail",(9420,2000,320),(10,12,79),"UtilLampRod")
    box("Rail",(9420,2000,284),(91,76,13),"UtilLampHood")
    glow("Opal",(9420,2000,267),(69,55,26),"UtilLampLens")
    fill(9420,2000,239,1460,595,5970,True,"UtilLampLight")
    for k,batch in groups.items():
        if u.DAMapAuthor.plant(world,p[k],None,batch,False)!=len(batch):
            raise RuntimeError("Could not instance "+k)
    u.log("Level 2 installed %d service pieces"%sum(map(len,groups.values())))
