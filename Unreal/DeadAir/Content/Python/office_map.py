"""Level 4. Streetless windows, a photographic registry and the airside annex."""
import unreal as u
from math import sin,cos,radians

def moving(tag):
    return bool(tag and tag.startswith(("LabBlind","LabDoor","LabScreen","LabPassGate","LabBag",
                                        "LabSlide","LabDrum","LabBelt","LabPrint","LabTab")))

def assets(load,entries,transfer,library,meshes,s,dirt):
    fittings={}
    for key,entry in entries.items():
        model=fittings[key]=load(transfer/entry["file"],"/Game/Imported/Office/"+key,u.StaticMesh)
        if key in ("BagTrain","FilmCounter"):
            u.DAMapAuthor.use_surface_collision(model)
        elif meshes.get_simple_collision_count(model)==0:
            if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
                raise RuntimeError("No collision on "+key)
        for slot in model.get_editor_property("static_materials"):
            s.grade_source(slot.get_editor_property("material_interface"),key)
        library.save_loaded_asset(model,False)
    m,n=s.graph("M_SilverBlack")
    dust=n("TextureSample",-990,50,texture=dirt,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_COLOR)
    s.output(s.wire(dust,n("LinearInterpolate",-330,175,const_a=.13,const_b=.32),"Alpha","R"),s.P.MP_ROUGHNESS)
    s.output(n("Constant3Vector",-430,-91,constant=u.LinearColor(.045,.075,.082,1)),s.P.MP_BASE_COLOR)
    s.output(n("Constant",-330,350,r=.55),s.P.MP_METALLIC)
    glass=s.save(m)
    # A single capture feeds the ground glass and the developing sheet.
    # The print is an opaque object with a photographic emulsion, not a HUD.
    displays=[]
    for paper in (False,True):
        m,n=s.graph("M_ContactSheet" if paper else "M_Registration")
        image=n("TextureSampleParameter2D",-750,-250,parameter_name="Exposure",
            texture=u.EditorAssetLibrary.load_asset("/Engine/EngineResources/WhiteSquareTexture"),
            sampler_type=u.MaterialSamplerType.SAMPLERTYPE_COLOR)
        uv=n("TextureCoordinate",-1500,20)
        flip=s.wire(uv,n("Multiply",-1300,20),"A")
        s.wire(n("Constant2Vector",-1500,210,r=1 if paper else -1,g=1),flip,"B")
        bias=s.wire(flip,n("Add",-1060,20),"A")
        s.wire(n("Constant2Vector",-1270,231,r=0 if paper else 1,g=0),bias,"B")
        s.wire(bias,image,"UVs")
        ink=s.wire(image,n("DotProduct",-540,-285),"A","RGB")
        s.wire(n("Constant3Vector",-821,-430,constant=u.LinearColor(.22,.71,.07,1)),ink,"B")
        tint=n("Constant3Vector",-612,-66,constant=u.LinearColor(*((.73,.8,.75) if paper else (.72,.9,.91)),1))
        rgb=s.wire(ink,n("Multiply",-319,-191),"A")
        s.wire(tint,rgb,"B")
        s.output(s.wire(rgb,n("Multiply",-99,-110,const_b=1.8 if paper else 3.5),"A"),s.P.MP_EMISSIVE_COLOR)
        s.output(n("Constant",-334,164,r=.32 if paper else .17),s.P.MP_ROUGHNESS)
        s.output(n("Constant3Vector",-394,275,constant=u.LinearColor(.021,.025,.023,1)),s.P.MP_BASE_COLOR)
        displays.append(s.save(m))
    return fittings,glass,displays


def assemble(spawn,body,box,p,cube,paint,bulbs,light,glass,black,displays,sky,spill):
    def prop(k,x,y,z=0,yaw=0,scale=1.,tag=None,solid=False,pitch=0):
        a=body(p[k],(x,y,z),yaw,scale if isinstance(scale,tuple) else (scale,)*3,tag,pitch=pitch)
        if not solid:a.set_actor_enable_collision(False)
        return a
    def panel(mat,pos,size,tag=None,yaw=0,pitch=0,solid=False,mesh=cube):
        a=body(mesh,pos,yaw,tuple(t/100 for t in size),tag,mat,pitch)
        if not solid:a.set_actor_enable_collision(False)
        return a
    def lit(k,pos,size,tag=None,yaw=0,pitch=0):
        a=panel(bulbs[k],pos,size,tag,yaw,pitch)
        a.static_mesh_component.set_cast_shadow(False)
        return a
    def bulb(x,y,z,lm,r,k=4650,shadow=False,tag="LabFill",warm=False):
        a=light(x,y,z,tag,lm*4.6,r*1.26,k)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",shadow)
        c.set_editor_property("specular_scale",.17 if shadow else .057)
        c.set_editor_property("source_length",58.)
        c.set_editor_property("source_radius",17.)
        c.set_editor_property("volumetric_scattering_intensity",.54 if shadow else .17)
        if warm:c.set_light_color(u.LinearColor(1.,.20,.075,1))
    def strip(x,y,lm=2230,k=4580,shadow=False,z=335):
        panel(paint["Alloy"],(x,y,z+4),(137,54,7))
        for d in (-13,0,13):
            lit("OldTube" if k<3900 else "Opal",(x,y+d,z),(122,10,4))
        for d in range(-60,61,20):panel(paint["Alloy"],(x+d,y,z-2),(1.3,49,3))
        bulb(x,y,z-28,lm,768,k,shadow)
    def wall(x,y,w,d,h=350,z=175,mat="SmokePaint"):
        box(mat,(x,y,z),(w,d,h))
        if z-h*.5<3:
            panel(paint["Alloy"],(x,y,6.7),(w+3,d+3,13))
            panel(paint["Ivory"],(x,y,14),(w+4,d+4,1.1))
    def slab(x0,x1,y0,y1,kind="CarbonPile"):
        box(kind,((x0+x1)/2,(y0+y1)/2,-12),(x1-x0,y1-y0,24))
    def screen(x,y,w,h,along=False):
        def dim(a,b,c):return (a,b,c) if along else (b,a,c)
        panel(glass,(x,y,96+h*.5),dim(w,3,h),solid=True)
        for z in (96,96+h*.59,96+h):panel(paint["Alloy"],(x,y,z),dim(w,15,4.8))
        for d in (-w/2,0,w/2):panel(paint["Alloy"],(x+d*along,y+d*(not along),96+h*.5),dim(5,17,h))
    def venetian(x,y,w,i):
        # Pivot along the top rail. The bottom edge drops to the sill.
        prop("Slats",x,y,91,0,(w/124.,1.,1.57),"LabBlind"+str(i))
        panel(paint["Alloy"],(x,y,307),(w+12,22,14))
    def switch(x,y,z,yaw,tag):
        prop("LightSwitch",x,y,z,yaw,2.35,tag,True)
        lit("Apricot",(x,y,z+27),(12,10,3))
    slab(-601,2710,-2040,2040)
    slab(2710,4940,-2040,-480,"Linoleum")
    slab(2710,4940,-480,480)
    slab(2710,4940,480,2040,"StageOak")
    for y in (-1020,1020):
        box("Acoustic",(2169.5,y,364),(5541,2040,28))
    for x in range(-600,4941,124):panel(paint["Alloy"],(x,0,348),(2.3,4077,3))
    for y in range(-1984,2010,124):panel(paint["Alloy"],(2169,y,348),(5537,2.3,3))
    wall(-604,0,27,4096)
    for side in (-1,1):
        y=side*2040
        for a,b in ((-597,65),(635,1785),(2355,2710)):
            wall((a+b)*.5,y,b-a,24)
        for j,x in enumerate((350,2070)):
            i=j*2+int(side==1)
            wall(x,y,570,24,92,46)
            wall(x,y,570,24,42,329)
            panel(paint["Ivory"],(x,y-side*7,92),(595,62,9))
            for offset in (-264,0,264):
                panel(paint["Alloy"],(x+offset,y-side*10,199),(10,24,218))
            # The same aperture can be sealed or look out on an impossible sky.
            panel(glass,(x,y,199),(565,4,213),f"LabPane{i}",solid=True)
            panel(black,(x,y+6*side,199),(570,3,217),f"LabDark{i}")
            panel(sky,(x,y+22*side,199),(604,5,248),f"LabSky{i}")
            lit("Opal",(x,y+14*side,198),(564,4,208),f"LabDay{i}")
            venetian(x,y-26*side,547,i)
            bulb(x,y-77*side,201,4370,890,6740,True,f"LabSun{i}")
            for d in (-267,267):
                panel(paint["Alloy"],(x+d,y-side*23,141),(9,8,21))
            lit("Apricot",(x-267,y-side*29,146),(6,4,6),f"LabChecked{i}")
            prop("Radiator",x+138,y-48*side,16,180 if side==1 else 0,1.14)
            panel(paint["Ink"],(x-139,y-26*side,64),(82,8,16))
            for row in range(4):
                panel(paint["Alloy"],(x-139,y-31*side,58+row*4),(79,1.4,1.5))
        for x in (-195,1201,2604):
            wall(x,side*1942,89,184,mat="Chalk")
            panel(paint["Alloy"],(x,side*1850,250),(53,5,4))
        for x in (592,1870):
            wall(x,side*823,84,95,mat="Chalk")
            panel(paint["Alloy"],(x,side*823,333),(126,129,31))
            panel(paint["Body"],(x,side*823,97),(86,97,4))
        # Two staggered rows leave a wide, acoustically exposed outer aisle.
        for x,y0 in ((262,613),(1490,1209),(2300,724)):
            strip(x,y0*side,2250 if x!=1490 else 1670,5250 if side==1 else 4290,x==1490)
        bulb(640,side*1430,215,711,674,5370)
    # Returning telephone, illuminated reception hatch, evidence card and flash.
    spawn(u.PlayerStart,-337,-143,96,8)
    prop("Writing",-266,-465,0,5,1.,solid=True)
    prop("Bakelite",-294,-454,77,-11,1.24)
    prop("Swivel",-177,-344,0,-139,1.,solid=True)
    prop("Box",-112,-367,0,9,1.12,solid=True)
    prop("Inspection",-112,-367,38.4,-37,1.15,"Torch",True)
    prop("CoatBench",-543,560,0,-90,1.5,solid=True)
    prop("Vend",-514,1267,0,-90,1.08,solid=True)
    prop("Waste",-449,1123,0,-22,.87)
    prop("CoatRail",-577,-732,154,-90,1.47)
    prop("Settee",-432,-1380,0,-90,1.11,solid=True)
    prop("Tea",-261,-1426,0,19,.94,solid=True)
    prop("Album",-242,-1442,47,43,.85)
    prop("Credenza",1183,-1928,0,-4,1.22,solid=True)
    prop("Lamp",1197,-1923,80,26,.9)
    bulb(1202,-1847,195,758,456,2720,True)
    prop("Portrait",1140,2006,145,180,1.7)
    prop("Fan",1338,2006,262,180,1.28)
    prop("Box",1595,1878,0,4,1.21,solid=True)
    prop("Box",1596,1877,41,-19,.93)
    prop("CoatBench",1403,1970,0,180,1.12,solid=True)
    for x,y,k in ((253,134,3840),(461,-1154,6910),(1731,-1632,5310),(2194,1688,6400),
                  (-67,1654,5080),(1176,462,5310),(1689,355,3710),(2816,-47,4090),(4567,-70,5290)):
        strip(x,y,1834,k,x==253)
    for x,y,lm,k in ((212,-488,907,3530),(183,883,647,5780),(1277,138,563,3810),
                     (1773,-820,562,4330),(1193,1416,832,5970),(2054,-1679,503,3880),
                     (-251,-1231,689,4620),(139,-1735,764,5690),(1618,535,451,3780)):
        bulb(x,y,190,lm,633,k)
    strip(-300,120,2380,3550,True)
    strip(1027,0,2140,4630,True)
    strip(2324,0,1280,3580)
    # Clerks' island. No inaccessible doors. A dusty glass screen looks
    # back at the amber bars above the entrance through the camera lens.
    wall(1486,0,25,844,96,48)
    wall(1486,0,25,844,92,304)
    screen(1486,-313,209,163)
    screen(1486,313,209,163)
    panel(black,(1481,0,177),(7,415,161),"LabGlass",solid=True)
    panel(displays[0],(1474,0,177),(3,224,140),"LabPhoto")
    for z in (102,250):panel(paint["Alloy"],(1458,0,z),(45,432,8))
    for y in (-201,-116,116,201):panel(paint["Alloy"],(1466,y,174),(26,7,159))
    box("SaltOak",(1446,0,95),(111,862,7))
    prop("CameraStand",1323,140,0,94,.82)
    prop("CameraBody",1325,140,113,90,1.55,"LabCamera",True)
    prop("Bakelite",1431,-271,99,81,1.03)
    prop("DutyClock",1460,22,275,90,1.62)
    switch(1396,-174,125,90,"LabCord")
    panel(paint["Alloy"],(1410,-174,135),(25,57,66))
    for x,y in ((1050,894),(936,-1120),(2242,1310)):
        prop("Writing",x,y,0,180 if y>0 else 0,1.,solid=True)
        prop("Swivel",x+47,y+(-107 if y>0 else 106),0,28 if y>0 else -151,1.,solid=True)
    prop("Printer",1011,879,77,162,.91)
    prop("Display",899,-1132,77,8,.82)
    prop("Box",1108,-1051,0,9,.8,solid=True)
    prop("LightSwitch",1850,769,131,180,2.28,"LabTest",True)
    prop("Microphone",2067,1126,0,28,.86)
    prop("FilmCounter",1896,-340,0,88,1.,solid=True)
    # Filing department: a few occupied desks, empty spaces between long runs.
    prop("CoatBench",169,661,0,94,1.14,solid=True)
    prop("Box",269,654,0,26,.91,solid=True)
    prop("Box",276,658,31,11,.78)
    prop("Suitcase",384,644,0,-17,.58,solid=True)
    prop("Desk",535,-534,0,7,1.,solid=True)
    prop("Swivel",560,-408,0,147,.95,solid=True)
    prop("Display",512,-532,79,3,.91)
    prop("Bakelite",451,-511,79,-23,1.12)
    prop("Album",585,-528,79,15,1.25)
    prop("Waste",693,-538,0,19,.72)
    prop("Lamp",610,-561,79,77,.73)
    bulb(587,-443,167,393,341,2670,True)
    prop("Credenza",1027,1886,0,188,.98,solid=True)
    prop("Album",996,1876,65,13,1.12)
    prop("Bakelite",1074,1882,65,-164,1.14)
    for i,(x,y) in enumerate(((44,693),(1175,508),(526,1383),(1285,-662))):
        panel(paint["Ivory"],(x,y,.26),(23,32,.16),yaw=38*i-23)
        panel(paint["Ink"],(x+3,y+2,.41),(11,1.2,.1),yaw=38*i-23)
    for sign in (-1,1):
        for x in (592,1870):
            for z in (12,297):
                panel(paint["Seat"],(x,sign*823,z),(87,97,4))
            panel(paint["Alloy"],(x-43,sign*823,241),(2,48,4))
            prop("LightSwitch",x-45,sign*823,119,-90,1.18)
        prop("Bench",1260,sign*466,0,180 if sign==-1 else 0,1.,solid=True)
        panel(paint["Body"],(1447,sign*403,57),(15,8,76))
        prop("Sconce",1434,sign*391,184,-90,.86)
        bulb(1382,sign*387,192,358,329,3380)
    # Protect the registration switch with a worn metal enclosure and conduit.
    panel(paint["Alloy"],(1416,-174,141),(16,45,54))
    panel(paint["Handle"],(1395,-174,161),(2,32,4))
    for yy in (-194,-154):
        for zz in (116,154):panel(paint["Ivory"],(1395,yy,zz),(1.6,2,2))
    box("Rail",(1421,-175,200),(3,3,93))
    for off in (-330,330):
        prop("Portrait",1456,off,268,90,.7)
    prop("Box",1150,212,0,-14,.86,solid=True)
    prop("Box",1133,265,0,36,.92,solid=True)
    prop("Box",1141,262,31,14,.81)
    prop("Swivel",1706,-289,0,-6,1.)
    prop("Box",1776,-518,0,50,.88)
    prop("Books",2574,-1630,0,90,1.,solid=True)
    prop("Books",2574,-1497,0,90,.95,solid=True)
    prop("Swivel",843,1472,0,-23,1.,solid=True)
    prop("Waste",772,1520,0,-26,.72)
    # The registration camera looks back at a signal box above the film returns.
    # The same tally is embossed on the three physical file drawers.
    panel(paint["Body"],(-562,0,257),(42,232,107))
    panel(paint["Ink"],(-539,0,257),(7,215,90))
    for y in (-107,107):
        for z in (213,298):panel(paint["Handle"],(-534,y,z),(4,4,4))
    prop("Credenza",-542,0,0,-90,1.36,solid=True)
    prop("Album",-529,-36,90,17,1.65)
    prop("Printer",-532,61,90,-90,1.22)
    prop("Conduit",-569,-170,0,-90,1.64)
    bulb(-336,122,267,356,498,3740)
    for i in range(3):
        lit("Opal",(-526,(i-1)*50,254),(13,22,68),f"LabBar{i}")
        cy=-356+356*i
        prop("Cabinet",2533,cy,0,90,1.,f"LabFile{i}",True)
        # Open steel racks need a back and supports for the tally and pull.
        box("SaltOak",(2560,cy,95),(6,114,188))
        for z in (119,186):
            box("SaltOak",(2533,cy,z),(48,112,3))
        for d in (-54,54):
            panel(paint["Alloy"],(2533,cy+d,155),(46,4,62))
        panel(paint["Alloy"],(2512,cy,139),(7,107,34))
        panel(paint["Ink"],(2507,cy,139),(4,94,27))
        for j in range(i+1):
            panel(paint["Handle"],(2504,cy+12*(j-i*.5),139),(3,5,16))
        for d in (-43,43):
            for z in (130,148):panel(paint["Ivory"],(2504,cy+d,z),(2,1.5,1.5))
        for j in range(7-i):
            panel(paint[("Body","Ivory","Seat","Floor")[(i+j)%4]],(2534,cy-45+11*j,169),(39,10,21+j%3))
            panel(paint["Ink"],(2514,cy-45+11*j,166),(1,7,5))
        for d in (-14,14):panel(paint["Alloy"],(2504,cy+d,105),(16,3,4),f"LabSlidePin{i}_{d}")
        panel(paint["Handle"],(2496,cy,105),(4,33,3.5),f"LabSlide{i}")
        panel(paint["Floor"],(2509,cy,106),(2,105,18),f"LabSlideFront{i}")
        for d in (-49,49):panel(paint["Alloy"],(2526,cy+d,106),(32,3,16),f"LabSlideSide{i}_{d}")
        if i!=1:prop("Box",2533,cy+25,188,91-i*4,.81+.09*i)
        if i==0:prop("Box",2511,cy-91,0,-14,.99,solid=True)
        if i==2:prop("Waste",2553,cy+76,0,13,.67)
        bulb(2334,cy,228,404,354,3490,i==1)
    prop("Lamp",2531,-32,188,130,.83)
    prop("Album",2530,14,188,87,1.23)
    prop("Suitcase",2576,617,0,74,.76,solid=True)
    bulb(3159,310,235,351,411,3290,True)
    # North wing with a second circulation through the photographic rooms.
    for side in (-1,1):
        y=side*480
        wall(2709,side*1260,26,1560)
        wall(4941,side*1187,28,1706)
        for a,b in ((2710,3075),(3305,4295),(4525,4940)):
            wall((a+b)*.5,y,b-a,20)
        for j,x in enumerate((3190,4410)):
            i=j+2*int(side==1)
            wall(x,y,230,21,91,305)
            yy=y-20*side
            box("Shutter",(x,yy,131),(226,12,261),f"LabDoor{i}")
            for j2 in (-1,1):
                panel(paint["Handle"],(x-83,yy+10*j2,120),(7,9,47),f"LabDoorGrip{i}_{j2}")
            panel(paint["Alloy"],(x+95,yy,263),(460,24,12))
            for dx in (-106,66,251):
                panel(paint["Alloy"],(x+dx,yy,277),(12,27,22))
                panel(paint["Handle"],(x+dx,yy,277),(5,30,5))
            for dx in (-122,122):
                panel(paint["Alloy"],(x+dx,y,129),(10,26,258))
            lit("Red" if side<0 else "Apricot",(x-151,yy,208),(33,13,14))
            for d in (-1,1):
                panel(paint["Alloy"],(x-151,y+side*d*11,126),(29,4,48))
                panel(paint["Alloy"],(x-151,y+side*d*11,205),(3,3,115))
                switch(x-151,y+side*d*14,121,180 if side*d==1 else 0,f"LabPress{i}_{d}")
        strip(3784,side*213,1620,4160 if side<0 else 5710,side==1)
    wall(4938,0,27,670,86,307)
    wall(3821,-829,28,694)
    wall(3821,-2011,28,82)
    wall(3821,-1572,26,806,92,304)
    wall(3068,-2040,716,23)
    wall(4631,-2040,620,23)
    wall(3874,-2040,898,23,96,48)
    wall(3874,-2040,898,23,43,328)
    panel(glass,(3874,-2040,203),(896,4,217),solid=True)
    lit("Opal",(3874,-2061,203),(897,7,223))
    venetian(3874,-2013,886,4)
    for x in (3432,3658,3884,4110,4317):panel(paint["Alloy"],(x,-2030,204),(8,21,216))
    bulb(3784,-1885,239,3760,877,6430,True,"LabSun4")
    switch(3795,-1081,130,90,"LabShade")
    box("SaltOak",(3821,-1572,194),(11,795,132),"LabScreen")
    panel(paint["Handle"],(3821,-1558,149),(23,37,16),"LabScreenGrip")
    # The pull on either edge is within reach from the low-light crossing.
    switch(3845,-1081,130,-90,"LabShadeBack")
    prop("Locker",2805,-1833,0,-90,1.,solid=True)
    prop("CoatBench",2971,-1993,0,0,.96,solid=True)
    prop("Display",2917,-1138,77,274,.75)
    prop("Desk",2915,-1063,0,-90,1.,solid=True)
    panel(paint["Ink"],(2961,-1033,82),(68,78,13),"LabBag",solid=True)
    panel(paint["Ivory"],(2962,-1034,89),(63,5,3),"LabTab")
    panel(paint["Alloy"],(2983,-1031,48),(31,66,29),"LabSlot",solid=True)
    lit("Red",(3001,-1031,51),(4,55,7))
    prop("Box",2862,-1310,0,21,.94)
    prop("Tape",2961,-985,80,-19,.58)
    bulb(3048,-1068,217,1580,551,2850,True, warm=True)
    panel(paint["Alloy"],(2926,-1022,302),(133,39,19))
    for x in (2878,2974):panel(paint["Alloy"],(x,-1022,331),(3,5,39))
    lit("Red",(2926,-1022,291),(114,21,8))
    prop("StationSink",2773,-1529,0,-90,1.03,solid=True)
    prop("DrawerBank",2771,-1335,0,-90,1.,solid=True)
    prop("Optical",2778,-1355,100,-72,1.15)
    prop("Vials",2784,-1294,100,74,1.21)
    prop("Loom",2734,-832,84,-90,1.25)
    prop("Conduit",2749,-693,0,-90,1.17)
    prop("Fan",2747,-1541,212,-90,1.18)
    prop("Waste",2782,-831,0,22,.83)
    prop("CoatRail",2731,-1087,203,-90,1.86)
    prop("Radiator",3263,-1997,17,0,1.41)
    prop("Box",2852,-1759,0,21,1.07)
    prop("Box",2853,-1754,36.6,6,.87)
    prop("Lamp",2905,-999,79,-110,.7)
    # Film clips on a return line that ends at the darkroom sink.
    box("Rail",(2745,-1093,233),(7,638,5))
    for yy in (-1408,-778):
        box("Rail",(2736,yy,233),(29,6,8))
        box("Rail",(2737,yy,114),(6,6,228))
    for j,yy in enumerate((-1330,-1251,-1166,-1034,-903)):
        panel(paint["Ivory"],(2746,yy,187),(2,61,78),yaw=3-j)
        panel(black,(2749,yy,190),(2,54,61),yaw=3-j)
        panel(paint["Handle"],(2751,yy+4,226),(8,5,26))
    for z in (22,43,51):
        panel(paint["Alloy"],(2727,-1258,z),(7,1518,5))
    bulb(2872,-1498,221,455,475,3990,True)
    bulb(3287,-1662,249,862,553,3740)
    # Wash basins and a hanging contact print. Left to right: rinse, developer, fixer.
    prop("StationSink",4041,-823,0,-90,1.,solid=True)
    prop("Box",4103,-612,0,13,.96)
    prop("Vials",4831,-1089,100,35,1.19)
    prop("Vials",4831,-885,100,-25,.91)
    for x in (4318,4692):box("Rail",(x,-502,180),(5,8,335))
    prop("Conduit",4908,-1218,0,90,1.15)
    prop("Radiator",4884,-1841,19,90,1.05)
    prop("Loom",4897,-1350,140,90,.88)
    prop("Locker",4480,-1987,0,-2,.97,solid=True)
    prop("Waste",4651,-735,0,-42,.95)
    prop("Box",4825,-655,0,26,.98)
    prop("Box",4827,-649,33,20,.85)
    prop("CoatRail",4903,-1020,244,90,1.68)
    for y in (-1240,-736):
        box("Rail",(4918,y,168),(18,12,336))
        box("Rail",(4889,y,202),(55,8,8))
    for y in (-1080,-903):
        box("Rail",(4891,y,177),(77,5,6))
    box("Rail",(4845,-975,247),(6,442,5))
    for y in (-1035,-956):
        panel(paint["Handle"],(4835,y,227),(11,6,46))
    for y in (-1154,-856):
        panel(paint["Ivory"],(4843,y,193),(2,81,77),pitch=2)
        panel(paint["Alloy"],(4839,y,194),(2,73,61))
        panel(paint["Handle"],(4838,y,236),(8,7,31))
    for y in (-1181,-817):
        box("Rail",(4778,y,78),(8,6,157))
    for z in (30,81):
        panel(paint["Body"],(4915,-1221,z),(16,1605,5))
    for x in (3973,4435):panel(paint["Ink"],(x,-1073,.3),(36,503,.32))
    prop("LabIsland",4663,-1568,0,90,.9,solid=True)
    for j in range(2):
        prop("DrawerBank",4812,-929-119*j,0,90,1.,solid=True)
    for i in range(3):
        y=-1056+80*i
        prop("FilmTray",4779,y,100.3,0,1.59,f"LabTray{i}",True)
        panel(spill,(4778,y,107),(39,48,.66))
        panel(paint[("Ivory","Ochre","Petrol")[i]],(4744,y,96),(5,41,7))
    panel(paint["Alloy"],(4849,-992,173),(5,225,128))
    panel(paint["Ivory"],(4844,-992,176),(3,104,73),"LabBorder")
    panel(displays[1],(4841,-992,176),(3,93,61),"LabPrint")
    prop("Fan",4908,-771,249,90,.92)
    bulb(4527,-941,237,815,550,3310,True, warm=True)
    bulb(4673,-846,207,373,375,2830)
    panel(paint["Alloy"],(4680,-914,326),(137,29,19))
    for x in (4630,4730):panel(paint["Alloy"],(x,-914,342),(3,5,16))
    lit("Red",(4680,-914,314),(113,17,9))
    strip(4475,-1719,1199,3970)
    # Exchange side. Staggered partitions, two shortcuts, acoustically distinct phones.
    wall(3821,857,21,754)
    wall(3821,1933,21,214)
    wall(3821,1530,21,596,89,305)
    wall(3825,2042,2241,25)
    # A continuous cable duct feeds the individual telephone bays. Keep
    # the three receivers visible from both entrances, even with no sound.
    for z in (27,65,179,185):
        panel(paint["Alloy"],(3790,2019,z),(2126,10,5))
    for x in (2801,3087,3418,3737):
        box("SaltOak",(x,1852,80),(11,346,160))
        panel(paint["Alloy"],(x,1852,162),(14,351,5))
        panel(paint["Seat"],(x,1958,211),(12,145,95))
        panel(paint["Alloy"],(x,2017,158),(9,14,316))
    prop("DutyClock",3251,2016,239,180,1.68)
    prop("Fan",3657,2005,231,180,.94)
    prop("Loom",2818,2004,82,177,1.27)
    prop("Box",3461,1858,0,8,1.15)
    prop("Waste",3134,1709,0,-17,.74)
    prop("Printer",3300,1790,77,168,.8)
    prop("Lamp",2883,1801,77,-105,.78)
    prop("Album",3618,1796,77,159,.97)
    prop("Box",3649,1620,0,-15,1.12)
    prop("Box",3645,1621,38.3,26,.76)
    bulb(2870,1732,148,223,344,2790,True)
    for i,x in enumerate((2929,3246,3563)):
        prop("Writing",x,1791,0,180,1.,solid=True)
        prop("Bakelite",x-15,1771,77,-174,1.45,f"LabPhone{i}",True)
        panel(paint["Alloy"],(x,2017,134),(178,19,69))
        panel(paint["Seat"],(x,2005,134),(169,7,59))
        panel(paint["Alloy"],(x,1996,177),(45,20,18))
        lit("Apricot",(x,1984,177),(32,7,9),f"LabRing{i}")
        bulb(x,1931,168,208,157,2730,False,f"LabBell{i}")
        for j in range(i+1):
            panel(paint["Ivory"],(x-19*(j-i*.5),1999,133),(8,6,26))
        for dx in (-80,80):
            for z in (109,158):panel(paint["Handle"],(x+dx,2000,z),(3,5,3))
        if i!=1:prop("Swivel",x+79,1632,0,13-i*33,1.,solid=True)
        bulb(x,1653,215,604 if i!=2 else 439,360,3970 if i!=2 else 3110)
    prop("CoatBench",2781,769,0,-90,.88,solid=True)
    prop("Books",2771,1153,0,-90,1.,solid=True)
    prop("Cabinet",3679,881,0,90,1.,solid=True)
    prop("Loom",2770,922,58,-90,.86)
    strip(3277,1097,1964,5110,True)
    prop("Desk",4237,1826,0,180,1.,solid=True)
    prop("Tape",4218,1802,79,180,1.65,"LabSpool",True)
    prop("Microphone",4369,1803,0,34,.81)
    prop("Radio",4314,1825,79,165,1.31)
    for i in range(2):
        prop("Reel",4173+i*62,1789,98,180,1.76,f"LabDrum{i}",True)
    lit("Red",(4218,1781,140),(36,9,9),"LabCrash")
    prop("Album",4154,1830,79,-23,1.22)
    prop("Swivel",4348,1642,0,35,.97,solid=True)
    prop("Box",4083,1816,0,9,1.3)
    prop("CoatRail",4050,2020,161,180,1.31)
    prop("Books",4510,1994,0,180,1.06,solid=True)
    prop("Conduit",4364,2002,0,180,1.15)
    prop("Loom",4245,2002,118,180,1.41)
    prop("Portrait",4079,2013,194,180,1.37)
    prop("Cabinet",3965,1984,0,180,.81,solid=True)
    prop("Radio",3963,1983,152,166,.77)
    bulb(4275,1689,258,1961,684,3560,True)
    strip(4178,953,1281,5910)
    # The halves coincide only from a crouch to the left of the optical bench.
    box("SaltOak",(4917,1204,147),(37,296,264))
    panel(black,(4896,1204,143),(14,271,215))
    for y in (1070,1337):panel(paint["Alloy"],(4884,y,154),(11,7,246))
    for z in (29,254):panel(paint["Alloy"],(4884,1203,z),(11,273,8))
    prop("Credenza",4890,1203,0,90,1.54,solid=True)
    prop("Album",4867,1289,102,178,.91)
    prop("Vials",4862,1114,102,-35,.97)
    prop("Loom",4897,1448,103,90,1.34)
    panel(paint["Alloy"],(4866,1204,115),(32,38,27))
    for y in (1145,1263):
        for z in (107,173):panel(paint["Handle"],(4867,y,z),(8,6,6))
    panel(paint["Ink"],(4866,1204,140),(17,97,62))
    prop("CameraBody",4844,1188,122,90,2.04,"LabLens",True)
    panel(paint["Alloy"],(4879,1204,139),(17,138,109),"LabView",solid=True)
    for side,x,y,z,rad in ((1,4750,1150,110,17.65),(-1,4800,1172.5,121.67,27.9)):
        for j in range(15):
            a=radians(12*j+6)
            lit("Milk" if side==1 else "Apricot",(x,y+side*rad*sin(a),z+rad*cos(a)),
                (rad*.23,2.1,1.9),yaw=-90*side,pitch=a*180/3.14159265)
    panel(paint["Alloy"],(4750,1168,55),(4,4,110))
    panel(paint["Alloy"],(4750,1168,2),(53,43,4))
    panel(paint["Alloy"],(4800,1144.6,60),(4,4,120))
    panel(paint["Alloy"],(4800,1144.6,2),(43,36,4))
    panel(paint["Ivory"],(4664,1111,.65),(46,5,1))
    panel(paint["Ivory"],(4664,1111,.65),(5,46,1))
    bulb(4651,1129,239,782,393,4420)
    # The end of the office gives way to the terminal. Two distinct lanes:
    # the moving walk against the flow and a luggage-strewn side aisle.
    slab(4940,8180,-337,337,"Linoleum")
    box("Acoustic",(6560,0,364),(3241,692,28))
    for s in (-1,1):
        y=s*349
        wall(6560,y,3241,20,90,45)
        wall(6560,y,3241,20,54,323)
        # Keep the sky beyond the outside apron, away from the film rooms.
        panel(sky,(6880,y+s*6590,565),(32100,11,7700))
        for x in range(5120,8110,360):
            screen(x,y,360,200,True)
            panel(paint["Alloy"],(x-180,y,173),(16,35,348))
            panel(paint["Alloy"],(x-172,y-s*14,299),(36,20,10))
        for x in (5580,6510,7540):
            bulb(x,s*306,214,2108,784,5420)
        box("BayFloor",(7245,s*3561,-34),(5762,6435,31))
        for x in range(4630,9945,518):
            panel(paint["Ivory"],(x,s*1021,-18),(319,12,.7))
            prop("IronRail",x,s*2200,-18,0,2.54)
        for x in (5417,6924,8613):
            prop("Mast",x,s*1724,-18,180 if s>0 else 0,1.22)
            prop("Cones",x-31,s*1414,-18,18,1.)
            lit("Apricot",(x,s*1705,601),(17,17,11))
            bulb(x,s*1299,439,7642,1195,4250,True)
        for x,k,h in ((4581,"MixedBlock",.74),(6694,"ShopBlock",.66),(8028,"NarrowBlock",.75),(10449,"SlabBlock",.64)):
            prop(k,x,s*4633,-72,180 if s>0 else 0,(1.,1.,h))
            bulb(x,s*3084,567,13580,2120,6100)
        for dy in (543,1130):
            panel(paint["Ochre"],(7210,s*dy,-18),(5702,9,.6))
    panel(sky,(13742,0,518),(11,14000,7200))
    prop("BagTrain",6590,757,-20,88,1.)
    prop("PostVan",8269,1141,-18,-41,.95)
    prop("Cones",7189,600,-18,-3,.93)
    prop("Cones",7301,627,-18,41,.93)
    prop("Pallet",7571,907,-18,32,1.1)
    prop("PostVan",5730,-855,-18,23,.93)
    prop("Cones",7158,-540,-18,61,1.)
    prop("FilmCounter",5191,238,0,90,.89,solid=True)
    prop("Ticket",4889,310,125,90,2.86,"LabGate")
    panel(paint["Ink"],(4906,310,137),(26,62,66),"LabReader",solid=True)
    panel(paint["Alloy"],(4890,310,124),(7,42,8))
    lit("Apricot",(4886,310,140),(3,14,4))
    box("Shutter",(4989,0,131),(21,671,264),"LabPassGate")
    for j in range(3):lit("Apricot",(4976,-140+140*j,149),(3,81,7),f"LabPassGateLine{j}")
    for y in (-204,65):
        panel(glass,(6480,y,47),(2224,7,94),solid=True)
        box("Rail",(6480,y,93),(2224,14,8))
        for x in range(5370,7600,200):panel(paint["Alloy"],(x,y,46),(7,8,94))
    for i in range(19):
        panel(paint["Alloy"],(5400+i*120,-70,.75),(114,240,1.4),f"LabBelt{i}")
    for x,y,a,k in ((5581,283,13,.7),(6104,279,-14,.69),(6697,278,-36,.71),(7221,283,26,.63)):
        prop("Suitcase",x,y,0,a,k,solid=True)
    prop("Bench",6310,294,0,180,1.34,solid=True)
    prop("Waste",6437,277,0,-16,.71)
    prop("Trolley",6891,285,0,84,.89,solid=True)
    prop("Box",7074,268,0,36,1.01)
    prop("Cones",7610,279,0,-22,.97)
    for x in (5280,7748):
        for y in (-138,-6):
            panel(paint["Ochre"],(x,y,.81),(12,118,1.6))
    for y in (-287,287):
        for x in (5334,7793):prop("BlackPost",x,y,0,0,1.)
    for x in (5150,5970,6880,7840):strip(x,0,1690,5480,x==5970)
    wall(8180,0,26,700)
    prop("Locker",8130,224,0,90,1.)
    prop("Fare",8148,-11,156,90,3.)
    panel(paint["Alloy"],(8156,0,156),(21,191,96))
    lit("Opal",(8144,0,181),(4,167,6))
    prop("Bench",8080,-186,0,90,1.11,solid=True)
    prop("Suitcase",7993,-283,0,28,.76)
    bulb(8070,0,213,1011,561,3830)
