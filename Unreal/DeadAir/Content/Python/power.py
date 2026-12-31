"""Level 3. One brick switch house, two return paths on opposite sides of the line."""
from math import atan2, degrees, hypot
import unreal as u

RISE=310
START=(184,1765,94)
# Device code, mesh, pivot in centimetres, yaw and uniform scale.
DEVICES={
    "Diesel":("Generator",(682,1498,0),15,1.31),
    "Selector":("CabinetSwitch",(934,2048,99),-90,1.34),
    "PhaseDial":("RelayBox",(3100,396,351),0,1.25),
    "Purge":("Bleed",(3424,3299,118),180,1.7),
    "Tie":("CabinetSwitch",(4782,1691,103),90,1.46),
    "Road":("Van",(5830,2098,0),91,1.),
}


def ramp_centre(end,run):
    # Rotate about the centre of the slab, then align its *walking surface*
    # with the floor and the landing. The old pivot left a 31-34 mm air gap.
    length=hypot(run,RISE)
    return end-.5*run+10.5*RISE/length*(1 if run>0 else -1),631,RISE*.5-10.5*abs(run)/length


def assemble(spawn,body,box,models,kit,sets,garage,power,light,cube,liquid):
    def prop(key,x,y,z,yaw=0,size=1.,tag=None,pitch=0,collision=True):
        scale=size if isinstance(size,tuple) else (size,)*3
        mesh=power.get(key) or garage.get(key) or models.get(key) or sets.get(key) or kit[key]
        a=body(mesh,(x,y,z),yaw,scale,tag,pitch=pitch)
        if not collision: a.set_actor_enable_collision(False)
        return a

    def bounce(x,y,z,lm=190,r=494,k=4550,tag="Bounce"):
        a=light(x,y,z,tag,lm,r,k)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",False)
        return a

    def pool(x,y,z,lm,radius,k,tag="Live",tilt=-90,angle=0):
        a=light(x,y,z,"Mains",lm,radius,k)
        a.set_actor_rotation(u.Rotator(roll=0,pitch=tilt,yaw=angle),False)
        a.set_editor_property("tags",[u.Name(tag)])
        return a

    def fixture(x,y,z,yaw=0,bridge=False):
        if z>390:
            for off in (-46,46):
                px,py=(x,y+off) if yaw else (x+off,y)
                box("Rail",(px,py,(z+836)/2),(2.5,2.5,836-z))
        box("Rail",(x,y,z),(135,36,11),yaw=yaw)
        for off in (-8,8):
            px,py=(x+off,y) if yaw else (x,y+off)
            d=box("Fluorescent",(px,py,z-6),(123,8,2),"BridgeTube" if bridge else None,yaw)
            d.set_actor_enable_collision(False)
        pool(x,y,z-13,(2570 if bridge else 2500) if z>410 else 1360,1175 if z>410 else 733,5690 if bridge else 4130,
             "BridgeLamp" if bridge else "Live")
        bounce(x,y,z-96,216,613,5400 if bridge else 4360)

    # Narrow handover from the garage before the space opens up. Keep the
    # sill of both apertures flush and the real lift door free of trim.
    box("BayFloor",(3000,1800,-13),(4000,3600,26))
    box("Poured",(3000,1800,856),(4020,3620,32))
    for y in (-18,3618):box("Masonry",(3000,y,421),(4036,36,842))
    for x,a,b in ((985,1390,2220),(5015,1750,2510)):
        box("Masonry",(x,a/2,420),(30,a,840))
        box("Masonry",(x,(3600+b)/2,420),(30,3600-b,840))
        box("Masonry",(x,(a+b)/2,594),(30,b-a,492))
    box("BayFloor",(485,1805,-13),(1030,830,26))
    box("Masonry",(-15,1805,183),(30,882,366))
    box("Poured",(490,1805,363),(1050,870,30))
    for y in (1375,2235):
        box("Masonry",(483,y,174),(1030,30,348))
        box("Rail",(476,y+(16 if y<1800 else -16),24),(970,4,47))
    prop("Manifold",452,1420,212,90)
    prop("Cables",314,2203,198,180)
    prop("Junction",888,2209,153,180)
    prop("Radiator",251,2197,16,180,1.58)
    prop("ToolCart",605,2091,0,-6)
    prop("Inspection",606,2085,96.7,23,tag="Torch")
    prop("Hose",382,1474,0,25)
    prop("Vent",120,1412,209,0)
    prop("Conduit",925,2138,0,-90)
    box("Rail",(933,2092,79),(36,20,158))
    fixture(515,1745,333)
    bounce(733,1612,131,231,395,3170)
    bounce(845,2022,165,180,300,4910)
    for n in range(4):prop("PipeTray",259+429*n,2076,293,0)
    # The old transformer firewall separates two real rooms. Only the
    # catwalk clears it. The other passage has a low lintel and flooded sill.
    box("Masonry",(2740,1395,141),(61,2790,282))
    box("Poured",(2740,1375,290),(70,2750,16))
    box("Masonry",(2740,3488,229),(61,224,458))
    box("Masonry",(2740,3080,313),(61,605,342))
    box("Rail",(2740,3080,144),(87,607,12))
    for y in (2838,3320):
        box("Rail",(2740,y,77),(85,17,154))
    for x in (2490,2670,2850,3030):
        prop("Drain",x,3073,-35.4,90)
    wet=body(cube,(2760,3080,-.15),0,(6.38,4.76,.025),mat=liquid)
    wet.set_actor_enable_collision(False)
    for x in (2533,2945):
        bounce(x,3074,38,210,297,11200,"LiveWater")
    # The drains carry the leak back into the low duct.
    for y in (2690,3452):
        prop("Steam",2678,y,19,90,.71,collision=False)
    prop("Fan",2692,3100,198,90,1.48)
    prop("Vent",2813,3042,237,90,1.6)
    prop("Cables",2688,2450,105,90)
    prop("Loom",2641,2801,154,-134,1.23)
    prop("Vessel",3536,3300,0,0,1.23)
    prop("Manifold",3672,3321,99,0,.77)
    box("Rail",(3455,3299,118),(52,15,15))
    bounce(3256,3184,192,239,520,3750)
    # Equipment in the two bays is placed at the scale of the scanned valves.
    prop("Transformer",1950,1615,0,-90,.94)
    prop("Transformer",3720,1805,0,90,.92)
    prop("Switchyard",3850,3500,0,180,(.96,.31,1.05))
    prop("Boiler",1450,3095,0,-31,.95)
    prop("Hoist",1832,2591,0,37)
    prop("Vessel",1189,2694,0,8,.95)
    prop("Exhaust",1542,3199,440,0,1.36)
    prop("Chimney",1452,3420,355,0,1.16)
    prop("Compressor",2369,2488,0,12)
    prop("Pallet",4077,2780,0,25)
    prop("Barrel",4081,2775,15,13)
    prop("Wheel",3977,2827,0,6)
    prop("Steam",4971,1108,215,90,1.25)
    prop("Conduit",4912,1634,0,90)
    prop("Loom",4892,1448,95,90)
    box("Poured",(4842,1669,149),(47,163,298))
    prop("Radiator",4935,2895,27,90,1.42)
    for x in (1064,2653,4875):
        prop("Cables",x,1250,397,90 if x<2500 else -90)
    # Two sloped runs, both traversable by the player and the four-legged rig.
    # Rails are separate modules. No collision hull spans the open space below.
    # Give both ends a proper landing. The east run must leave room to
    # turn a standing capsule between the rail and the end wall.
    for end,run in ((2290,1000),(3940,-900)):
        x=end-run/2
        pitch=degrees(atan2(RISE,abs(run)))*(1 if run>0 else -1)
        length=hypot(run,RISE)
        box("Rail",ramp_centre(end,run),(length,378,21),pitch=pitch)
        for y in (452,810):
            box("Rail",(x,y,247),(length,7,6),pitch=pitch)
            box("Rail",(x,y,201),(length,4,4),pitch=pitch)
            for i in range(6):
                box("Rail",(x+abs(run)*(i/5-.5),y,48+(i if pitch>0 else 5-i)*62),(6,6,96))
    box("Rail",(3115,631,299),(1650,378,22))
    for i in range(8):
        for y in (450,812):
            x=2394+206*i
            if y==450 and 2890<x<3330: continue
            prop("Rails",x,y,310)
    for x in (2322,3902):
        for y in (463,801):
            box("Rail",(x,y,145),(27,27,290))
            box("Poured",(x,y,20),(51,51,40))
    box("Poured",(3096,325,330),(281,75,660))
    # Bridge the maintenance gap beneath the cabinet. A sightline from
    # the ground floor must stop on steel, not reach the underside of the dial.
    box("Rail",(3100,390,299),(348,114,22))
    box("Rail",(3100,394,330),(70,62,42))
    box("Rail",(3096,359,405),(192,12,189))
    prop("Loom",3044,364,493,0,1.3)
    for x in (3003,3197):
        bounce(x,419,443,213,146,2760,"PulseLeft" if x<3100 else "PulseRight")
        prop("Sconce",x,380,439,0,1.23)
    for x in (1660,3096,4460):fixture(x,634,665,0,True)
    for x in (1254,2310,3961,4830):
        box("Poured",(x,1800,801),(64,3599,75))
    for y in (89,2547,3490):
        for j in range(9):prop("PipeTray",1277+429*j,y,699)
    # Short lengths bolted to the firewall. Trays, brackets and cable
    # bundles lead to the fan and the low switchgear instead of floor arrows.
    for y in (350,1030,1790,2480):
        prop("Junction",2697,y,182,90,1.12)
    prop("Conduit",2684,2024,0,90,.92)
    prop("Cables",2685,1700,91,90,1.32)
    prop("Cables",1018,2688,312,-90,1.69)
    for x in (1475,2196,3805,4632):
        prop("PipeTray",x,3541,527)
        prop("Vent",x,3582,436,180,1.36)
    prop("Hose",2373,2636,0,-37,.88)
    prop("Pallet",1312,2999,0,12)
    prop("Toolbox",1236,2531,0,-13)
    prop("Rack",2583,1856,0,90)
    prop("Waste",2965,1306,0,90,1.1)
    prop("Loom",4931,2653,91,90,1.69)
    prop("Hose",4159,2901,0,-14)
    prop("Barrel",4294,2900,0,24)
    for x,y in ((1290,2280),(2304,2291),(4495,1561),(4347,3119),(2260,3022)):
        fixture(x,y,565,90)
    for x,y,z,lm,r,k in (
        (1207,1830,182,391,711,3300),(1771,1230,324,319,682,5400),
        (2466,1720,330,286,673,6570),(2814,1099,351,312,542,5230),
        (1783,2805,187,588,524,2980),(2427,3150,216,327,500,7430),
        (3410,690,472,301,691,4320),(3763,2701,216,246,591,4400),
        (4627,2091,233,407,746,4160),(1343,690,151,278,522,4180),
        (3712,1104,160,317,692,5470),(4671,683,303,308,748,5710)):
        bounce(x,y,z,lm,r,k)
    # Light reflected off the underside of the lattice should reveal the
    # cable saddles overhead. Spill stays local, including at the door end.
    for x,y,k in ((1610,1670,4450),(2990,1360,4670),(4120,1580,4150),(4630,2750,4080)):
        bounce(x,y,625,532,1040,k)
    # Grilles and risers in the high wall cut soft, oblique strips of light.
    for x in (1730,4020):
        prop("Vent",x,28,455,0,2.09)
        pool(x,91,540,5020,1620,9940,"Daylight",-34,86)
    # The tunnel's first vehicle is visible while the real rolling shutter lifts.
    box("Shutter",(5008,2132,175),(24,767,351),"PowerDoor")
    box("Asphalt",(5703,2130,-12),(1420,760,24))
    box("Poured",(5703,2130,361),(1420,760,26))
    box("Poured",(6410,2130,169),(32,760,351))
    for y in (1735,2525):
        box("Poured",(5711,y,169),(1439,30,351))
        prop("Cables",5630,y+(26 if y<2000 else -26),217,0 if y<2000 else 180)
    for y in (2024,2172):
        pool(5508,y,83,1080,1340,3810,"TunnelLight",-6,180)
    bounce(5728,2142,288,254,673,4250)
    for x in (1161,2043,2903,3763,4618):
        for y in (89,2547,3490):
            for offset in (-29,29):
                box("Rail",(x,y+offset,769),(2.7,2.7,142))
            box("Rail",(x,y,698),(6,70,4))
    for key,(name,pos,yaw,size) in DEVICES.items():
        prop(name,*pos,yaw,size,key)
    spawn(u.PlayerStart,*START,4)
