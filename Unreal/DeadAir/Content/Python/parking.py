"""Level 35. Heights and offsets match the deck, landings and booms of the CC0 mesh."""
import unreal as u

# Height above the loading apron, X at rest, Y, direction of the front bumper.
# Leave both the narrow service lane and one end of every aisle clear.
TRAFFIC = (
    (1200, -1480, 705, -90), (900, 1460, -730, 90),
    (600, 1460, 700, 90), (300, -1450, 166, -90),
    (300, 1450, -730, 90), (5, -1480, 706, -90),
)
# Once the gate loop is energised the previously empty bays are occupied.
PARKED = (-1740, -1480, -980, -721, -199, 102, 668, 974)


def assemble(spawn, body, box, models, kit, sets, garage, light, hubs):
    def item(key, pos, yaw=0, tag=None, scale=1.):
        mesh = garage.get(key) or models.get(key) or sets[key]
        prop=body(mesh, pos, yaw, (scale,)*3, tag)
        if key=="Sedan":
            for hub in hubs:
                rim=garage["RimLeft" if hub[0]>0 else "RimRight"]
                u.DAMapAuthor.fit_wheel(prop,rim,u.Vector(*hub))
        return prop

    def spill(x, y, z, power, reach, kelvin, tag="Spill"):
        source=light(x,y,z,tag,power,reach,kelvin)
        source.get_component_by_class(u.PointLightComponent).set_editor_property("cast_shadows",False)

    for key,z in (("DeckBase",0),("DeckSpan",300),("DeckSpan",600),("DeckTop",600)):
        item(key,(0,0,z))
    item("EntryArm",(1593,1200,100),0,"EntryArm")
    item("ExitArm",(1657,1200,100),0,"ExitArm")
    # The garage perimeter is a void. A weak, cold reflected sky on paint and
    # wet concrete keeps the unlit parapet visible without adding a skyline.
    sky=spawn(u.SkyLight,0,0,1800).get_component_by_class(u.SkyLightComponent)
    sky.set_mobility(u.ComponentMobility.MOVABLE)
    sky.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    sky.set_cubemap(sets["Sky"])
    sky.set_light_color(u.LinearColor(.53,.66,.83,1))
    sky.set_intensity(.78)
    for x,y in ((-920,700),(-920,-800),(1080,-800),(1080,700)):
        light(x,y,2060,"Mains",4350 if y>0 else 2360,1650,3910 if x>0 else 6350)
    # Side aisles have real strip lights in the imported shell. Not all work.
    for i in range(5):
        z=i*300
        # Scuffed toe guards cover the joint between the slab and the pier.
        # The perimeter gets only reflected light, including in the blackout.
        base=z+(5 if i==0 else 0)
        for x in (-1200,-400,400,1200):
            for y in (420,-1020):
                box("Poured",(x,y,base+27),(52,62,54))
                box("Rail",(x,y,base+50),(53,63,6))
        for x in (-1380,-478,562,1390):
            for y in (-1216,1240):
                spill(x,y,base+153,129,583,6800)
        for side,y in enumerate((700,-730)):
            for k,x in enumerate(range(-1800,1801,400)):
                if (k+i+side)%4==1: continue
                power=523+((k*73+i*319+side*119)%435)
                lamp=light(x,y,z+249,"Mains",power,682,3920 if k%4==2 else 5580+(i%3)*660)
                diffuser=box("Fluorescent",(x,y,z+255),(111,12,1.5),"LitStrip" if i==0 else None)
                diffuser.set_actor_enable_collision(False)
                if i==0: lamp.set_editor_property("tags",[u.Name("ExitBank")])
                if k%2==0: spill(x,y,z+175,211,513,5200)
        for x in (-1099,-174,825):
            spill(x,179,z+155,198,541,6410)
        spill(1540,-263,z+165,322,527,3410)
        spill(-416,-310,z+236,144,484,4310)
        spill(603,-310,z+359,106,432,6340)
        spill(-1530,-304,z+169,282,588,7380)
        item("Cables",(-427 if i%2 else 408,-74,z+118),180)
        item("Mirror",(-1380 if i%2 else 1340,382,z),-28 if i%2 else 24,scale=.56)
        for x in (-1022,-822,728,928):
            item("Drain",(x,555,z-35.4+(5 if i==0 else 0)))
    # The burned shell has the stub, the trolley below carries a jump starter.
    item("Burnt",(-565,278,1500),-68,"Donor")
    item("ToolCart",(-812,197,1500),9)
    item("Wheel",(-642,61,1500),-15)
    item("Bollard",(-654,-55,1500),180,scale=.76)
    item("Bollard",(1030,1086,1500),-21,scale=.70)
    body(kit["Inspection"],(-806,205,1597),18,(1,)*3,"Torch")
    spill(-639,91,1595,404,460,3260)
    spill(-1351,847,1676,124,718,6880)
    spill(951,398,1662,172,1010,6830)
    item("ToolCart",(-1567,152,1200),-15)
    item("Toolbox",(-1567,152,1297),-10,"JumpPack")
    item("Hose",(-1696,202,1200),-7)
    item("Pallet",(-873,1167,1200),-8)
    item("Barrel",(-892,1170,1215),24)
    spill(-1520,206,1355,740,488,2980)
    # Ramp 4 -> 3. The roller has one lane along the south edge. A person
    # can walk beside it on the wider strip at the north edge, even at rest.
    item("Sedan",(1510,-338,900),90,"Roller")
    item("Bollard",(-640,1166,900),9,scale=.75)
    item("Burnt",(-117,1121,900),-5)
    item("CabinetSwitch",(-1664,-52,600),-136,"Winch")
    item("Compressor",(-1721,80,600),-10)
    for x in (-1640,-1510,-1380):
        box("Rail",(x,-332,600.9),(9,230,1.4))
    spill(-1570,-110,739,516,391,2940)
    spill(-1612,-46,684,375,281,4300,"LoopLamp")
    item("Loom",(-927,-66,705),-4,scale=.60)
    item("Bollard",(265,1236,600),0,scale=.72)
    # Direct the remaining supply to one of the two exit arms.
    item("RelayBox",(1481,362,300),96,"Reverser")
    item("Generator",(1524,494,300),173)
    item("Cables",(1490,390,390),-90,scale=.6)
    spill(1401,349,469,320,419,3040)
    spill(1432,335,380,292,255,4300,"CircuitLamp")
    item("Burnt",(-835,1174,300),13)
    for z,x,y,yaw in TRAFFIC:
        item("Sedan",(x,y,z),yaw,"Traffic")
    for i,x in enumerate(PARKED):
        car=item("Sedan",(x,1204+(i%3)*7,5),180+(i*3%7)-3,"Occupied")
        car.set_actor_hidden_in_game(True)
        car.set_actor_enable_collision(False)
    item("Pay",(1201,953,5),118,"Pay")
    item("Bollard",(1236,1300,5),90,scale=.70)
    item("Mirror",(1656,918,5),138,scale=.60)
    spill(1300,949,167,470,400,3030)
    for tag,x in (("GateBlue",1553),("GateAmber",1697)):
        spill(x,1178,122,425,342,4300,tag)
    # Utility crossing into the next level. Rails and a real wall
    # close off both ends, including the curb outside the static gate island.
    box("Rail",(1626,1870,-8),(748,780,25))
    for x in (1250,2002):
        box("Poured",(x,1870,126),(18,781,275))
    box("Poured",(1626,2250,128),(760,34,268))
    box("Poured",(1626,1870,269),(754,780,27))
    for x in (1294,1917):
        item("Conduit",(x,2150,8),180)
        item("Loom",(x,2112,137),180,scale=.70)
    item("CabinetSwitch",(1618,2188,106),180,"Grid")
    item("Steam",(1620,2190,153),180,scale=1.4)
    light(1622,1975,222,"Crossing",927,635,3960)
    spawn(u.PlayerStart,-1415,492,1597,-9)
