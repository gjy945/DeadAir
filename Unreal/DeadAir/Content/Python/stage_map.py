"""A single theatre bowl, two service loops, a stage lift and a hotel landing."""
from math import atan2, degrees, hypot
from random import Random
import unreal as u


def moving(tag):
    return bool(tag and (tag.startswith("ShowLeaf") or tag in
        ("ShowBrake","ShowTruck","ShowFlat","ShowCloth","ShowTrap","ShowFrontL","ShowFrontR")))


def assemble(spawn,body,box,props,light,world,glass):
    def place(name,x,y,z=0,yaw=0,scale=1.,tag=None,decor=False):
        a=body(props[name],(x,y,z),yaw,scale if isinstance(scale,tuple) else (scale,)*3,tag)
        if name=="Postcard":
            c=a.static_mesh_component
            for slot in range(c.get_num_materials()):
                if "glass" in c.get_material(slot).get_name().lower():c.set_material(slot,glass)
        if decor:a.set_actor_enable_collision(False)
        return a
    def lamp(x,y,z,flux,reach,heat=2920,tag="WallLight",shadow=False):
        a=light(x,y,z,tag,flux,reach,heat)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",shadow)
        c.set_editor_property("volumetric_scattering_intensity",.3)
        return a
    def spot(x,y,z,tx,ty,tz,lumens,outer,kelvin,tag):
        a=light(x,y,z,"Mains",lumens,2100,kelvin)
        a.set_editor_property("tags",[u.Name(tag)])
        a.set_actor_rotation(u.Rotator(roll=0,yaw=degrees(atan2(ty-y,tx-x)),
            pitch=degrees(atan2(tz-z,hypot(tx-x,ty-y)))),False)
        beam=a.get_component_by_class(u.SpotLightComponent)
        beam.set_editor_property("inner_cone_angle",outer*.57)
        beam.set_editor_property("outer_cone_angle",outer)
        beam.set_editor_property("volumetric_scattering_intensity",.84)
        beam.set_editor_property("source_radius",5.)
        return a

    # Every fifth row opens onto both side passages. Leave a cross aisle
    # wide enough for a wheelchair at every door and two clear stair lanes.
    box("Masonry",(-222,0,492),(30,2930,1050))
    box("Poured",(1844,0,1015),(4126,2930,30))
    box("Poured",(1315,0,-20),(3050,2920,40))
    box("Masonry",(3930,0,568),(28,2190,872))
    for i in range(8):
        place("Velvet",-192,-924+i*264,0,-90,(1.56,1.,3.85),decor=True)
    for i in range(13):
        place("Runner",-90+i*233,0,.75,90,(.82,.973,1.),decor=True)
    chairs=[]
    rng=Random(74)
    for r in range(20):
        for s in (-1,1):
            for seat in range(10):
                t=u.Transform()
                t.translation=u.Vector(460+94*r+110*(r//5),(136+68*seat)*s,.4)
                t.rotation=u.Rotator(roll=0,pitch=0,yaw=-90+rng.uniform(-1.6,1.6)).quaternion()
                t.scale3d=u.Vector(1.17,1.06,1.04)
                chairs.append(t)
    if u.DAMapAuthor.plant(world,props["Chair"],None,chairs,True)!=400:
        raise RuntimeError("Incomplete theatre seats")
    for s in (-1,1):
        rot=0 if s==1 else 180
        box("Masonry",(1315,1458*s,190),(3060,24,405))
        box("Poured",(1315,1260*s,346),(3060,400,22))
        box("Masonry",(2832,1264*s,174),(16,398,370))
        box("Masonry",(1856,1071*s,673),(4132,22,785))
        box("Masonry",(3380,1071*s,52),(1092,22,492))
        cursor=-211
        for i in range(4):
            x=350+580*i
            box("Masonry",((cursor+x-100)/2,s*1060,140),(x-100-cursor,23,280))
            cursor=x+100
            place("Jamb",x,1060*s,0,rot)
            place("Leaf",x-45*s,1058*s,0,rot,1.,"ShowLeaf"+str(2*i+int(s>0)))
            place("Pillar",x-212,1014*s,0,0,(.65,.65,1.98))
            place("ClockLamp",x-133,1048*s,16,180-rot,.92,decor=True)
            lamp(x-129,991*s,193,244 if i!=2 else 115,507,2680)
            place("Velvet",x+236,s*1021,279,rot,(3.37,.81,2.78),decor=True)
            if i==(2 if s>0 else 0):
                place("Postcard",x+176,1444*s,152,180-rot,1.81,decor=True)
            place("CageLight",x+9,1431*s,218,180-rot,.54,decor=True)
            lamp(x+12,1372*s,245,(486,252,354,560)[i],520,3850 if i==1 else 2760,shadow=True)
        box("Masonry",((cursor+2842)/2,1060*s,140),(2842-cursor,23,280))
        for z in (278,304,811):
            box("StageOak",(1350,1042*s,z),(3110,21,18))
        for x in (250,1410,2570):
            box("Rail",(x,0,931),(32,2115,36))
            for y in (146,629):
                box("Rail",(x,s*y,961),(9,12,86))
        # The fly rail is well above the two exit paths. The slope underneath
        # the individual treads is shared by the player and pursuer.
        incline=degrees(atan2(140,400))
        box("StageOak",(2641,916*s,62.2),(hypot(400,140),182,16),pitch=incline)
        for step in range(10):
            z=14*(step+1)
            box("StageOak",(2460+40*step,916*s,z*.5-1),(40,181,z)).set_actor_enable_collision(False)
            box("Rail",(2441+40*step,916*s,z-2),(4,181,4)).set_actor_enable_collision(False)
        for x in (2530,2750):
            lamp(x,1033*s,(x-2440)*.35+27,61,172,2620)
        place("Cordon",97,s*667,0,88 if s>0 else -81)
        place("Bench",95,s*963,0,rot,1.01)
        lamp(16,s*650,382,832,830,3200)
        place("Lantern",0,s*650,363,rot,.66,decor=True)
        box("Rail",(0,s*650,698),(2,2,595))
    # The programme and the follow spot controls sit at opposite ends of
    # the pit. Keep a clear sightline from the operator to all three marks.
    place("Piano",111,-366,0,-8,.87,"ShowProgram")
    place("PianoSeat",46,-189,0,6,.88)
    place("Album",111,-266,94,-12,1.23,"ShowBook")
    lamp(114,-281,190,235,315,3090,"ScoreLamp",True)
    place("ModelTable",1377,-1379,0,0,.92)
    place("CabinetSwitch",1377,-1365,71,0,1.16,"ShowHouse")
    place("Reel",1247,-1355,71,0,1.16,decor=True)
    place("Radio",1496,-1385,71,0,.86,decor=True)
    lamp(1377,-1280,153,209,284,2050,"ShowPilot")
    place("Suitcase",635,-1380,0,-8,.85)
    place("Books",2334,-1397,0,0,1.)
    place("Settee",778,1393,0,180,1.)
    place("Tea",746,1289,0,-12,1.)
    place("Cupboard",1884,1408,0,180,.95)
    place("Trolley",2452,1347,0,173,.85)
    place("Hose",2184,1355,0,187,.75,decor=True)
    place("Desk",2206,0,0,90,.81)
    place("Cine",2177,0,65,-90,3.28,"ShowLight")
    place("Tape",2227,47,65,-80,.76,"ShowReel")
    lamp(2105,71,163,122,250,3600,"ShowConsole")
    for i,x in enumerate((474,1210,1890,2543)):
        spot(x,(-1)**i*325,792,x+56,0,1,3180,43,3360,"ShowHouseLight"+str(i))

    # Soft return from the three overhead rails and the side walls. Keep
    # these diffuse so they never put a second highlight on the masks or
    # fill the follow spot with haze. The deck has its own lighting.
    for x,y,z,power,reach in ((475,-208,707,722,931),(1476,294,685,814,939),
                              (2420,-155,716,695,882),(932,630,349,349,684),
                              (1806,-621,362,419,701)):
        bounce=lamp(x,y,z,power,reach,3730).get_component_by_class(u.PointLightComponent)
        bounce.set_editor_property("specular_scale",0.)
        bounce.set_editor_property("volumetric_scattering_intensity",0.)
        bounce.set_editor_property("source_radius",82.)
    # An actual hole in the deck. The whole platform, including its
    # collision, travels to the service floor beneath it.
    box("StageOak",(3175,0,128),(670,2120,24))
    box("StageOak",(3823,0,128),(186,2120,24))
    for s in (-1,1):
        box("StageOak",(3620,585*s,128),(220,950,24))
        box("Rail",(3620,114*s,140),(220,7,1))
        place("Velvet",3050,995*s,140,90,(1.21,.86,3.33),decor=True)
        place("Velvet",3560,997*s,140,90,(1.20,.89,3.18),decor=True)
    box("StageOak",(2834,0,-42),(16,2120,358))
    box("StageOak",(3620,0,130),(219,218,20),"ShowTrap")
    for x in (3510,3730):box("Rail",(x,0,140),(4,226,1))
    place("Rigging",3398,0,-5,90,(.952,.71,.93),decor=True)
    for i in range(7):
        place("Velvet",3797,-930+i*310,140,90,(1.874,1.51,3.43),decor=True)
    for side,name in ((-1,"L"),(1,"R")):
        place("Velvet",2902,498*side,139,90,(5.8,1.11,3.32),"ShowFront"+name,True)
        place("Pillar",2892,1011*side,140,0,(.82,.82,2.14))
        lamp(3692,737*side,211,836,635,2140,shadow=True)
        spot(2810,548*side,796,3170,318*side,262,2160,37,3210 if side<0 else 5500,"ShowWash"+name)
    for k in range(3):
        # The dancers stand on three worn brass-edged rostrums.
        y=370*(k-1)
        box("StageOak",(3100,y,141),(148,165,2))
        box("Rail",(3026,y,142),(4,165,3))
        for dy in (-74,74):
            # ClockLamp retains its original wall pivot, 1.745m below
            # the fitting. Mount the bracket on the toe board at deck height.
            box("Rail",(3002,y+dy,149),(9,14,18))
            place("ClockLamp",2998,y+dy,149-174.5*.59,90,.59,decor=True)
            lamp(2987,y+dy,163,17,116,2670)
    for i in range(4):
        place("Pillar",3733,-723+i*482,140,0,(.67,.67,1.87))
    # Rake light along the velvet. Keep the back wall free of shiny
    # rectangles above the actors so the delayed bow stays legible.
    for side in (-1,1):
        lamp(3701,291*side,218,172,512,2590)
    spot(2420,0,875,3100,0,240,0,10.5,5050,"ShowBeam")
    spot(2780,380,730,3620,0,140,6600,13,3780,"ShowWork")
    place("Bleed",3462,-712,233,180,1.55,"ShowBrake")
    box("Rail",(3488,-712,184),(12,21,91))
    box("Rail",(3478,-712,233),(29,13,12))
    place("HandCart",3527,-798,140,87,.77,"ShowCart")
    lamp(3365,-693,333,218,405,2790)
    # The flat casts the shadow used by the release catch. The cart and
    # cloth travel with it. Only the full-height panel blocks movement.
    box("StageOak",(3330,676,300),(23,244,320),"ShowFlat")
    place("Velvet",3310,676,191,90,(1.415,.72,1.11),"ShowCloth",True)
    place("Trolley",3330,676,140,90,(1.54,.64,.41),"ShowTruck",True)
    for x in (3301,3359):box("Rail",(x,405,140.8),(5,853,1.5))
    box("Poured",(3420,0,-226),(1160,2120,32))
    box("Poured",(3971,0,82),(115,241,18))
    for side in (-1,1):
        box("Masonry",(3925,side*589,-47),(22,940,343))
        place("PipeTray",3485,side*661,-54,0,.77,decor=True)
        place("Box",3210,side*510,-210,3,.86)
        place("Cask",3133,side*606,-210,0,1.2)
    place("ToolCart",3120,-158,-210,18)
    place("Hoist",3008,278,-210,30,1.)
    place("Rack",3823,-587,-210,92)
    place("Suitcase",3802,352,-210,42)
    lamp(3397,-219,24,515,615,3260,"ShowCellar",True)
    lamp(3631,660,43,310,570,3830)
    box("Poured",(4360,0,-230),(864,272,39))
    for i in range(4):
        x=4043+i*239
        place("Runner",x,0,-209,90,1.,decor=True)
        place("Cornice",x,0,46,90,1.,decor=True)
        for s in (-1,1):
            place("Wainscot",x,s*131,-210,180 if s>0 else 0,1.,decor=True)
            box("Poured",(x,138*s,-80),(242,28,260))
        if i in (0,2):lamp(x,3,-4,187,382,2790)
    box("StageOak",(4870,0,-81),(19,286,275))
    place("Desk",4781,0,-210,90,.94)
    place("Phone",4751,0,-135,90,1.12,"ShowLanding")
    place("Lamp",4770,-65,-135,56,.65,decor=True)
    lamp(4694,-58,-86,138,258,2550)
    spawn(u.PlayerStart,0,0,96,0)
