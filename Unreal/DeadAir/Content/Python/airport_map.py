"""Level 36. Arrivals under the lanterns, two galleries above the sorting pit."""
from math import sin,cos,pi
import unreal as u
import surfaces


def moving(tag):
    return bool(tag and tag.startswith(("AirCase","AirBand","AirMark","AirStep","AirHand",
                      "AirWalk","AirSeal","AirGate","AirBeam","AirFlip","AirStamp","AirGlow")))


def assets(load,entries,transfer,library,meshes,s,sky):
    items={}
    for key,entry in entries.items():
        model=items[key]=load(transfer/entry["file"],"/Game/Imported/Airport/"+key,u.StaticMesh)
        if meshes.get_simple_collision_count(model)==0:
            if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
                raise RuntimeError("No collision on "+key)
        for slot in model.get_editor_property("static_materials"):
            s.grade_source(slot.get_editor_property("material_interface"),key)
        library.save_loaded_asset(model,False)
    m,n=s.graph("M_AirportDusk")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    direction=s.wire(n("CameraVectorWS",-1090,0),n("Multiply",-896,0,const_b=-1.),"A")
    sample=s.wire(direction,n("TextureSample",-635,0,texture=sky,
        sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR),"UVs")
    s.output(s.wire(sample,n("Multiply",-303,0,const_b=6.1),"A","RGB"),s.P.MP_EMISSIVE_COLOR)
    return items,s.save(m)


def windblown(s,wear):
    # Two velocities of the imported grain scan. The small plume fades at
    # the rail and on the glass, without a screen-space colour overlay.
    m,n=s.graph("M_AirsideDust")
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    m.set_editor_property("two_sided",True)
    uv=n("TextureCoordinate",-1730,-750)
    delta=s.wire(uv,n("Subtract",-1490,-750,const_b=.5),"A")
    dot=s.wire(delta,n("DotProduct",-1240,-770),"A")
    s.wire(delta,dot,"B")
    falloff=s.wire(dot,n("Multiply",-1020,-770,const_b=-4.35),"A")
    rim=s.wire(s.wire(falloff,n("Add",-810,-770,const_b=1.),"A"),n("Saturate",-600,-770))
    mask=s.wire(rim,n("Multiply",-410,-576),"A")
    s.wire(n("DepthFade",-734,-410,fade_distance_default=29.,opacity_default=.52),mask,"B")
    for i,speed in enumerate((.27,.41)):
        y=i*390
        coord=n("TextureCoordinate",-1710,y,u_tiling=.83+i*.33,v_tiling=.44+i*.23)
        flow=s.wire(coord,n("Panner",-1470,y,speed_x=speed,speed_y=.019-i*.04))
        scan=s.wire(flow,n("TextureSample",-1170,y,texture=wear,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_COLOR),"UVs")
        alpha=s.wire(scan,n("Multiply",-853,y,const_b=24.),"A","G")
        mask=s.wire(mask,n("Multiply",-280+i*180,y-146),"A")
        s.wire(s.wire(alpha,n("Saturate",-605,y)),mask,"B")
    s.output(mask,s.P.MP_OPACITY)
    s.output(n("Constant3Vector",-117,-470,constant=u.LinearColor(3.1,1.78,.82,1)),s.P.MP_EMISSIVE_COLOR)
    return s.save(m)


def assemble(spawn,body,box,p,cube,paint,bulbs,light,glass,black,day,skymat,world,dune,dust):
    sphere=u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Sphere")
    groups={}
    def prop(k,x,y,z=0,yaw=0,size=1.,tag=None,solid=False):
        scale=size if isinstance(size,tuple) else (size,)*3
        if not tag:
            t=u.Transform()
            t.translation=u.Vector(x,y,z)
            t.rotation=u.Rotator(yaw=yaw,roll=0,pitch=0).quaternion()
            t.scale3d=u.Vector(*scale)
            groups.setdefault((k,solid),[]).append(t)
            return
        a=body(p[k],(x,y,z),yaw,scale,tag)
        if not solid:a.set_actor_enable_collision(False)
        return a
    def panel(k,pos,size,tag=None,yaw=0,pitch=0,solid=False,round=False):
        mat=paint.get(k,bulbs.get(k)) if isinstance(k,str) else k
        a=body(sphere if round else cube,pos,yaw,tuple(w/100 for w in size),tag,mat,pitch)
        if not solid:a.set_actor_enable_collision(False)
        if (isinstance(k,str) and k in bulbs) or mat==glass:a.static_mesh_component.set_cast_shadow(False)
        return a
    def hit(pos,size,tag,pitch=0):
        a=box("Rail",pos,size,tag,pitch=pitch)
        a.set_actor_hidden_in_game(True)
        a.static_mesh_component.set_cast_shadow(False)
    def trim(key,x,y,z,size,yaw=0,pitch=0,tag=None):
        a=box(key,(x,y,z),size,tag,yaw=yaw,pitch=pitch)
        a.set_actor_enable_collision(False)
        return a
    def fill(x,y,z,power,radius,kelvin=4060,shadow=False):
        a=light(x,y,z,"TerminalLamp",power,radius,kelvin)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",shadow)
        c.set_editor_property("source_radius",26.)
        c.set_editor_property("source_length",74.)
        c.set_editor_property("specular_scale",.32 if shadow else .12)
        c.set_editor_property("volumetric_scattering_intensity",.37 if shadow else .12)
    def pendant(x,y,z,w=315,watts=13500,warm=False):
        for d in (-.41*w,.41*w):panel("Alloy",(x,y+d,(z+1160)/2),(2.6,2.6,1160-z))
        panel("Ink",(x,y,z),(38,w+9,14))
        for s in (-1,1):panel("OldTube" if warm else "Opal",(x+s*8,y,z-7),(12,w,4))
        fill(x,y,z-41,watts,1260,3260 if warm else 4920,True)
    def sign(tag,x,y,z,w,h=78,yaw=0):
        panel("Ink",(x,y,z),(12,w,h),tag,yaw)
        for s in (-1,1):
            panel("Alloy",(x-s*(w*.5-1)*sin(yaw*pi/180),y+s*(w*.5-1)*cos(yaw*pi/180),z),(14,3,h+4),yaw=yaw)
        panel("Alloy",(x,y,z+h*.5),(17,w+4,5),yaw=yaw)
        panel("Handle",(x,y,z-h/2),(14,w,3),yaw=yaw)
        if z<971:
            for i in (-1,1):
                panel("Alloy",(x-i*.36*w*sin(yaw*pi/180),y+i*.36*w*cos(yaw*pi/180),(z+1160)*.5),(3,3,1160-z))
    def guard(x,y,w,along=False):
        def sz(a,b,c):return (a,b,c) if along else (b,a,c)
        panel(glass,(x,y,554),sz(w,4,103),solid=True)
        for h in (507,599,608):panel("Alloy",(x,y,h),sz(w,10,6))
        n=max(1,round(w/155))
        for i in range(n+1):
            d=w*(i/n-.5)
            panel("Alloy",(x+d*along,y+d*(not along),553),sz(5,12,108))
    def pane(x,y,z,w,h,along=False):
        def sz(a,b,c):return (a,b,c) if along else (b,a,c)
        panel(glass,(x,y,z+h/2),sz(w,3,h),f"AirWindow{x}_{y}",solid=True)
        for dz in (0,h*.68,h):panel("Alloy",(x,y,z+dz),sz(w,18,6))
        n=max(1,round(w/272))
        for i in range(n+1):
            d=w*(i/n-.5)
            panel("Alloy",(x+d*along,y+d*(not along),z+h*.5),sz(7,22,h))
    # Long banks of real skylights. Deep fascia and staggered balcony edges
    # distinguish the two storeys from the instant the bridge is left.
    spawn(u.PlayerStart,-554,0,100,2,-4)
    box("TerminalTile",(1025,0,-13),(3950,4400,26))
    box("SmokePaint",(-965,0,585),(32,4410,1170))
    box("Acoustic",(1525,-1660,1182),(4950,1080,24))
    box("Acoustic",(1525,1660,1182),(4950,1080,24))
    for i in range(8):
        for j in (-1,1):prop("AirRoof",-641+618*i,j*560,1142,0,(1.03,1.868,1.))
    for i in range(9):
        x=-946+618*i
        box("Rail",(x,0,1137),(27,4400,49))
        for j in (-1,1):
            if i%2:prop("FlutedPost",x,j*1174,0,0,(1.68,1.68,2.46),solid=True)
    for s in (-1,1):
        box("Limewash",(1025,s*2212,190),(3970,26,380))
        trim("Rail",1025,s*2192,37,(3970,17,74))
        trim("Oxide",1025,s*2190,357,(3970,25,46))
        for x in (-573,133,1004,1713,2412):
            prop("Vent",x,s*2177,259,90-90*s,(1.9,1.13,1.04))
            prop("Conduit",x+218,s*2175,16,90-90*s,.96)
        for x in (-625,492,1609,2726):
            prop("PipeTray",x,s*1675,982,0,(2.6,1.14,1.47))
            panel("Alloy",(x,s*1675,1068),(8,13,195))
        pane(1025,s*2200,378,3950,790,True)
        box("SmokePaint",(3433,s*1278,238),(867,1840,476))
        # Service wall closes the void beneath both landings.
        box("Limewash",(3008,s*1278,243),(22,1840,486))
        trim("Shutter",2981,1278*s,398,(36,1840,82))
        trim("Rail",2982,1278*s,28,(46,1840,56))
        trim("Rail",2984,1278*s,468,(52,1840,31))
        for y in (522,742,965,1188,1411,1634,1857,2080):
            prop("Vent",2954,s*y,356,90,(1.89,.89,.94))
            trim("Rail",2973,s*y,199,(36,9,330))
        pane(3000,s*1278,485,1840,628)
        box("Rail",(3000,s*1278,1120),(31,1840,102))
        for y in (803,1704):
            prop("Slats",3026,s*y,544,90,(6.8,1.3,3.4))
            fill(3192,s*y,829,9810,862,2760)
        for y in (671,1526):
            prop("PaddedBench",2899,y*s,0,90,1.47,solid=True)
            prop("CurbBin",2877,(y+157)*s,0,81,1.1,solid=True)
        prop("Vend",2860,1112*s,0,90,1.23,solid=True)
        prop("Ficus",2835,1943*s,0,0,1.18,solid=True)
        fill(2462,807*s,383,10240,891,3720,True)
        for y in (438,977,1481,2084):
            prop("Grate",2497,y*s,.2,0,(1.,1.,.013))
        for x in (-680,87,1710):
            prop("MallBench",x,2030*s,0,90-90*s,1.,solid=True)
        for x in (-338,1340):prop("Ficus",x,2021*s,0,0,.85,solid=True)
        prop("FlutedPost",2930,335*s,0,0,(1.35,1.35,2.46),solid=True)
        panel("Blue" if s<0 else "Apricot",(2781,s*138,11),(9,146,5))
    # Lower wall on each side meets the stair cheek without covering the ramp.
    # A belt drive and lower cart bay are visible under the clerestory.
    for i in range(3):
        prop("BagCart",500+i*120,-2010,0,71+i*11,1.,solid=True)
    prop("BagTrain",-753,-779,0,0,.92,solid=True)
    prop("Agency",2240,-1625,0,0,.94,solid=True)
    prop("Kiosk",1934,-1255,0,-78,1.,"AirDesk",True)
    sign("AirDirectory",1930,-1315,363,430,171,-27)
    fill(1628,-1198,275,5210,735,4400,True)
    prop("BagDesk",180,-1660,0,0,1.59,solid=True)
    prop("DisplayCase",389,-1675,0,0,1.12,"AirLost",True)
    prop("Suitcase",390,-1673,53,0,.77,"AirFound")
    sign("AirLeft",365,-1722,258,263,62,-90)
    prop("BagDesk",-244,-368,0,0,1.07,solid=True)
    panel("Ivory",(-239,-353,104),(49,31,3),"AirStub",-19,solid=True)
    prop("Inspection",-282,-372,104,-37,1.15,"Torch",True)
    pendant(-50,-171,596,273,19950)
    for x in (550,790):
        for y in (-630,-230,170):prop("Roller",x,y,0,0,(1.14,1.,.83))
        hit((x,-230,40),(98,1200,81),f"ClaimRail{x}")
    for s in (-1,1):
        cy=-230+s*600
        for d in (-1,1):
            yaw=0 if s<0 and d<0 else 90 if s<0 else 180 if d>0 else 270
            prop("Bend",670+d*83.5,cy+s*83.5,0,yaw,(1.14,1.14,.83))
        hit((670,cy+75*s,40),(292,160,81),f"ClaimCurve{s}")
    panel("Alloy",(670,-230,35),(148,1205,70),solid=True)
    for i,y in enumerate((-644,212)):
        trim("Rail",670,y,138,(10,16,139))
        panel("Ink",(670,y,208),(17,174,62),f"AirPanel{i}")
        for dz in (177,239):trim("Rail",670,y,dz,(21,176,4))
        panel("Apricot",(659,y,184),(2,164,2))
        for d in (-77,77):panel("Alloy",(670,y+d,135),(6,6,117))
    for i,x in enumerate((82,353,1026)):
        prop("QueueRail",x,709,0,0,1.,solid=True)
    prop("QueueRail",942,-1149,0,0,.82,solid=True)
    prop("Trolley",-127,-918,0,121,.92,"LuggageCart",True)
    prop("BagCart",-230,-1017,0,82,1.1,solid=True)
    prop("Suitcase",-177,-741,1,-28,.76,"AbandonedCase",True)
    prop("Pallet",1900,-612,0,29,1.07)
    for j in range(3):
        prop("Box",1865+50*j,-623,16,32-j*17,1.26)
    prop("CurbBin",-114,1015,0,-19,1.,solid=True)
    prop("BagCart",310,903,0,131,1.04,solid=True)
    prop("Suitcase",482,1031,0,31,.65,"LeftBehind",True)
    prop("Box",1895,-622,59,30,1.06)
    for x,y,r in ((-180,-322,14),(-266,-363,35),(87,-323,-7),(1251,1443,81),
                  (1678,1353,71),(1973,1221,32),(1733,-855,2),(1904,-1186,84)):
        panel("Ivory",(x,y,1.8),(18,28,.18),yaw=r)
        for line in range(3):
            panel("Alloy",(x+line*2*cos(r*pi/180),y+line*2*sin(r*pi/180),1.94),(.29,12,.09),yaw=r)
    sign("AirBeltNo",670,-229,313,478,89)
    for i in range(6):
        prop("Suitcase",550,-830,72,0,(.62,1.08,.86),f"AirCase{i}",True)
        panel(("Petrol","Red","Ochre")[i%3],(550,-830,96),(18,31,50),f"AirBand{i}")
        for side in range(2):
            panel("Ink",(550,-830,95),(49,2,28),f"AirMark{i*2+side}")
    pendant(662,-271,506,772,28000,True)
    for i,x in enumerate((660,1330,2000)):
        prop("BagDesk",x,1658,0,0,(2.9,1.4,1.14),solid=True)
        prop("BeltEnd",x-224,1688,0,0,1.,solid=True)
        prop("Swivel",x,1820,0,175-i*17,1.)
        prop("Display",x-89,1658,108,13+i*6,.78)
        prop("Printer",x+122,1640,108,45,.91)
        prop("Bakelite",x-18,1645,107,30,.91)
        for d in (-91,91):
            prop("QueueRail",x+d,1284,0,90,.92,solid=True)
        for d in range(3):trim("Rail",x-62+d*61,1546,2,(43,5,1))
        prop("Kiosk",x+65,1552,0,180,.91,f"AirCheck{i}",True)
        sign(f"AirFlight{i}",x,1640,289,345,85,90)
        pendant(x,1550,422,381,10910,i==2)
    prop("ScanGate",-742,1023,0,90,.82,solid=True)
    prop("Cashpoint",2530,1830,0,-162,1.,solid=True)
    fill(1950,-60,556,18090,1360,4360)
    # One continuous sloped collider, two independent chains of moving treads.
    prop("StairMotor",3533,0,-30,0,(1.,1.45,1.))
    hit((3433,0,239),(1000,464,19),"RampDeck",30)
    for k,y in enumerate((-247,0,247)):
        hit((3433,y,287),(1000,62 if y else 91,100),f"RampWall{k}",30)
        for n,(x,z) in enumerate(((2879,42),(3964,542))):
            hit((x,y,z),(237,56 if y else 91,85),f"RampCap{k}_{n}")
    for s in (-1,1):
        # Close the tapered seam between the escalator skirting and the wall.
        hit((3433,s*313,238),(873,98,476),f"RampSkirt{s}")
    for j in range(2):
        for i in range(32):
            prop("StairPan",2760+i*40,(-1 if j==0 else 1)*138,0,0,(.976,1.45,1.17),f"AirStep{32*j+i}")
    sign("AirUp",2814,0,425,482)
    pendant(3240,0,855,620,29700)
    # The sorting room below the galleries is visible from both directions.
    box("TerminalTile",(4603,0,486),(1474,6560,28))
    box("TerminalTile",(7550,0,486),(1700,6560,28))
    box("Poured",(6020,0,-12),(1360,2560,24))
    for x in (5340,6700):
        guard(x,0,2560)
        box("WainscotTile",(x,0,234),(28,2560,468))
    for x in (5565,6402):
        prop("PipeTray",x,0,322,90,(5.9,1.42,1.14))
        for s in (-1,1):
            for z in (730,890):
                panel("Alloy",(x,1203*s,z),(4,4,227))
            panel("Opal",(x,1203*s,617),(17,102,7))
    for i in range(3):
        prop("BagTrain",6020,(i-1)*728,0,90,.82)
        fill(6020,(i-1)*728,350,6090,843,3140)
    for s in (-1,1):
        box("TerminalTile",(6020,2280*s,486),(1360,2000,28))
        box("WainscotTile",(6020,1280*s,234),(1360,25,468))
        guard(6020,1280*s,1360,True)
        pane(6134,3280*s,500,4533,677,True)
        pane(3866,2750*s,500,1100,677)
        guard(3870,1272*s,1840)
        for i in range(7):
            prop("AirRoof",4189+i*648,s*492,1148,0,(1.08,1.64,.87))
        box("Acoustic",(6133,s*2132,1189),(4534,2296,24))
        for i in range(7):
            x=4127+i*673
            box("Rail",(x,1640*s,1141),(23,3280,49))
            if i%2:prop("FlutedPost",x,1534*s,500,0,(1.28,1.28,1.4),solid=True)
            for h in (0,166):panel("Opal" if i%3 else "OldTube",(x,1960*s+h,1115),(16,154,6))
        for x in (4673,5672,6705,7855):pendant(x,s*2275,1001,466,15540,x==5672)
        for x,y in ((4370,2944),(5596,3081),(7526,3063)):
            prop("Ficus",x,y*s,500,0,.91,solid=True)
        for x in (4863,5186,5956,6361,6684):
            prop("ConcourseSeat",x,3084*s,500,90-90*s,1.38,solid=True)
        for x in (5757,6097,6437):
            prop("PaddedBench",x,s*1704,500,90+90*s,1.28,solid=True)
        for i,x in enumerate((4592,5345,7086)):
            prop("CurbBin",x,(2960-106*(i%2))*s,500,17+i*36,1.04,solid=True)
        prop("Vend",4120,2806*s,500,90,1.14,solid=True)
        prop("BagCart",7574,1651*s,500,-71*s,1.13,solid=True)
        prop("Suitcase",5508,1744*s,501,26*s,.62,f"LeaveBag{int(s>0)}",True)
        for x in (4312,4735,5158,5581,6004,6427,6850,7273,7696,8119):
            prop("PipeTray",x,2833*s,1070,0,(.99,1.18,1.15))
            panel("Alloy",(x,s*2833,1138),(9,12,102))
    prop("Kiosk",4641,0,500,-90,1.,"AirMap",True)
    sign("AirFlip",4664,0,826,582,111)
    pendant(4590,0,1039,710,18400)
    # Minute brake, long lens, stamp press. Downstairs identifiers are
    # repeated as physical letters and numerals, including on both bag faces.
    for j,s in enumerate((-1,1)):
        y=2130*s
        box("Shutter",(5122,y,671),(39,242,342))
        for mark in (-1,1):
            trim("Rail",5099,y+119*mark,672,(12,10,344))
        # Original enamel dial and a separately exported counterweighted hand.
        prop("DeparturesClock",5081,y,602,90,6.92)
        prop("MinuteArm",5064,y,683,90,(11.7,7.,6.9),f"AirHand{j}")
        panel("Alloy",(5060,y,706),(9,13,13),round=True)
        prop("RelayBox",5040,y,500,90,(1.7,1.45,.89),f"AirBrake{j}",True)
        prop("LightSwitch",5005,y,570,90,3.36,f"AirSwitch{j}",True)
        panel("Red",(5001,y,609),(9,14,10),round=True)
        trim("CarbonPile",4860,y,501,(325,226,2))
        for off in (-115,115):trim("Oxide",4860,y+off,501.5,(327,4,3))
        fill(4794,y-143,758,3180,487,3560,True)
        sign(f"AirWing{j}",5120,y,923,363,103)
        prop("CameraStand",7914,2500*s,500,0,.97,solid=True)
        prop("CameraBody",7914,2500*s,629,90,2.7,f"AirScope{j}",True)
        panel("Alloy",(7924,2500*s,629),(66,45,6))
        fill(7860,2524*s,832,4600,560,3690)
        for i in range(3):
            x=5810+i*288
            prop("BagDesk",x,2550*s,500,90-90*s,(2.35,1.12,1.14),solid=True)
            prop("FilmCounter",x,2630*s,500,90-90*s,(1.16,.75,.83))
            panel("Ink",(x,2540*s,614),(84,52,14),solid=True)
            panel("Handle",(x,2555*s,664),(10,16,104))
            panel("Alloy",(x,2530*s,707),(25,72,11))
            index=i+j*3
            panel("Red",(x,2503*s,670),(39,37,35),f"AirSeal{index}")
            panel("Ivory",(x,2480*s,638),(71,18,36),f"AirPress{index}",solid=True)
        sign(f"AirBank{j}",6109,2606*s,825,747,73,90)
        prop("Kiosk",7070,2220*s,500,90 if j else -90,.83,f"AirReverse{j}",True)
        panel("Alloy",(7270,s*1120,739),(348,45,25))
        for d in (-1,1):
            panel("Alloy",(7270+167*d,s*1120,618),(14,40,236),solid=True)
        panel("Red",(7270,s*1120,721),(306,20,8),f"AirBeam{j}")
        panel("Blue",(7270,s*1120,721),(306,20,8),f"AirGlow{j}")
        for x in (7105,7435):
            guard(x,1380*s,1530)
        for i in range(8):
            panel("Ivory",(7270,(-1910+i*237)*s,503),(29,3,2),f"AirWalk{j*8+i}")
    panel("Alloy",(7270,0,500.6),(300,4440,1))
    for i in range(37):
        panel(black if i%5 else "Floor",(7270,-2160+i*120,501.6),(290,118,1),f"AirWalk{i+16}")
    # The inked face under the glazed plate appears when the photo develops.
    panel("Ink",(7763,0,502),(276,427,3),"AirPlate")
    panel(glass,(7763,0,506),(272,423,1))
    for d in (-1,1):
        panel("Apricot",(7763,d*205,505),(268,6,3))
        panel("Alloy",(7763+d*132,0,505),(7,420,5))
    # Curtain wall and the two independent sliding leaves. Service equipment
    # and other bridges remain outside, never behind a fake usable door.
    for j,s in enumerate((-1,1)):
        pane(8400,1744*s,500,3072,680)
        box("Rail",(8400,205*s,645),(34,16,290))
        panel(glass,(8398,102*s,637),(16,207,274),f"AirGate{j}",solid=True)
        for n,(y,z,w,h) in enumerate(((102*s,543,207,86),(102*s,753,207,42),(s*4,637,10,274),(196*s,637,10,274),(102*s,644,204,17))):
            trim("Shutter" if w>150 and h>20 else "Rail",8392,y,z,(22,w,h),tag=f"AirGate{4+2*n+j}")
        panel("Apricot",(8388,102*s,646),(5,200,4),f"AirGate{j+2}")
        box("Rail",(8396,1744*s,539),(42,3072,78))
        prop("Jetway",9780,5813*s,0,90,.91)
    box("SmokePaint",(8400,0,978),(30,422,414))
    sign("AirM17",8354,0,843,481,115)
    prop("Kiosk",8157,242,500,-90,.89,"AirReader",True)
    panel("Ink",(8148,241,698),(21,144,51),"AirTime")
    for d in (-70,70):trim("Rail",8148,241+d,698,(23,5,54))
    trim("Rail",8148,241,672,(26,149,6))
    for s in (-1,1):prop("QueueRail",8058,s*497,500,0,1.,solid=True)
    pendant(7990,0,960,500,14650,True)
    box("Tread",(9630,0,482),(2460,422,36))
    box("Shutter",(9630,0,795),(2460,442,28))
    for i in range(20):trim("Rail",8461+i*122,0,500.4,(1.2,407,1.1))
    for s in (-1,1):
        trim("Oxide",9630,s*186,501,(2460,13,2))
        for x in (8830,9706,10586):
            prop("PipeTray",x,s*169,728,0,(2.04,.79,.62))
    for s in (-1,1):
        box("Shutter",(9630,211*s,547),(2460,18,94))
        pane(9630,211*s,594,2460,192,True)
        for h in (573,603):panel("Alloy",(9630,189*s,h),(2460,7,6))
    for i in range(10):
        x=8530+i*245
        for s in (-1,1):
            panel("Alloy",(x,s*206,640),(14,21,280))
            panel("Alloy",(x,s*206,640),(13,17,353),pitch=38 if i%2 else -38)
        panel("Alloy",(x,0,773),(22,440,9))
        if i%2:
            panel("OldTube",(x,0,766),(19,142,5))
            fill(x,0,734,3570,523,3810 if i<5 else 2710,True)
    # The airport gives way to the next level through the end glass. Sand
    # comes through the joints and builds up against both sides of the bridge.
    bank=body(p["FirstDrift"],(10510,0,500),0,(1.,1.,1.),mat=dune)
    bank.set_actor_enable_collision(False)
    pane(10856,0,500,425,293)
    box("Rail",(10862,0,538),(21,432,76))
    prop("Potsherd",10403,128,514,81,.88)
    prop("Potsherd",10130,-162,503,21,.56)
    for i in range(51):
        x=9988+((i*89)%620)
        side=1 if i%3 else -1
        prop("ShardStone",x,side*(48+((i*97)%126)),500+(x-9918)*.011,47*i,.49+(i*13%8)*.084)
    for x,y,z,scale in ((10930,-104,346,1.04),(11076,191,383,.98),(11326,-21,365,1.27)):
        prop("DuneRock",x,y,z,x%61,scale)
    prop("ColonnadeEnd",11152,166,515,162,1.57)
    prop("ColonnadeEnd",11471,-277,453,22,1.95)
    plane=u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Plane")
    for i in range(7):
        plume=body(plane,(10350+97*i,51*sin(i*1.8),534+32*i),6*i,(3.1+i*.38,5.6,1.),mat=dust,pitch=83)
        plume.set_actor_enable_collision(False)
        plume.static_mesh_component.set_cast_shadow(False)
    fill(10745,21,675,12177,668,2490)
    fill(11074,-63,782,33645,825,2770)
    # Parking identifiers sit high enough to sight over the central bridge.
    # Real meter dimensions, visible right out to the distant hangars.
    box("Apron",(17050,0,-27),(44000,56000,47))
    for j,(key,x,y) in enumerate((("TurboProp",12890,-4220),("Airliner",13320,0),("Charter",12600,4230))):
        prop(key,x,y,-3,0 if j!=2 else -13)
        prop("AirStairs",x-618,y+821,-3,72)
        prop("Pushback",x-537,y-1130,-3,42)
        prop("FuelTruck",x+1043,y+755,-3,164)
        for d in (-233,233):
            panel("Alloy",(11205,y+d,622),(21,19,1250))
            prop("Cones",11149,y+d,0,37,1.1)
        fill(11041,y,1381,15624,758,3250)
        panel("Ink",(11205,y,1272),(36,663,179),f"AirTail{j}")
        panel("Apricot",(11184,y,1195),(7,659,12))
        panel("Ochre",(14530,y,-2),(10400,20,2))
        for d in (-1,1):
            panel("Ivory",(13000,y+d*1700,-2),(6520,13,2))
        for i in range(13):
            panel("Red",(10100+i*480,y+1566,-2),(291,28,2))
    for s in (-1,1):
        prop("ControlTower",16710,10530*s,-3,35*s)
        for i in range(4):
            prop("Hangar",24250+1397*i,(3790+6603*i)*s,-3,90,1.09)
            prop("PostVan",10014+i*2050,s*(3350+i*544),-3,26+s*i*31)
            prop("FuelTruck",4600+i*1352,(5932+740*i)*s,-3,82+s*8)
            prop("SlabBlock",2906+i*5039,(17916+1913*i)*s,-21,i*13,.76)
            if i<2:prop("Hangar",1000+6041*i,12533*s,-5,181)
            prop("NarrowBlock",-7311+i*3165,(9668+i*545)*s,-7,i*8,.72)
            prop("ApronLamp",9130+i*2910,(6320+1960*i)*s,0,12*s)
        for i in range(35):
            panel("Blue",(18085,s*(i*463+177),10),(22,22,18),round=True)
    # The glTF material parents supplied by Interchange don't compile their
    # instanced permutation by default. Enable it on the project copies only.
    surfaces.motorway_materials([p[key] for key in sorted({k for k,_ in groups})])
    for (name,solid),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[name],None,batch,solid)!=len(batch):
            raise RuntimeError("Airport instances: "+name)
    sky=spawn(u.SkyLight,0,0,450)
    lighting=sky.get_component_by_class(u.SkyLightComponent)
    lighting.set_mobility(u.ComponentMobility.MOVABLE)
    lighting.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    lighting.set_cubemap(day)
    lighting.set_intensity(.84)
    dome=body(sphere,(8400,0,0),0,(2260.,)*3,mat=skymat)
    dome.set_actor_enable_collision(False)
    dome.static_mesh_component.set_cast_shadow(False)
    sun=spawn(u.DirectionalLight,0,0,3910,-119,-19)
    ray=sun.get_component_by_class(u.DirectionalLightComponent)
    ray.set_mobility(u.ComponentMobility.MOVABLE)
    ray.set_intensity(79.)
    ray.set_editor_property("volumetric_scattering_intensity",1.57)
    ray.set_light_color(u.LinearColor(1.,.65,.34,1))
    ray.set_editor_property("light_source_angle",1.07)
    ray.set_editor_property("contact_shadow_length",.084)
