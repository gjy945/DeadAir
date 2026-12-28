"""Terror Hotel. Both lift cars have working shafts and distinct landings."""
from math import atan2,degrees,hypot
import unreal as u


def moving(tag):
    return bool(tag and tag.startswith(("InnLeaf","InnGate","InnCar","InnSlide","InnBack",
                                         "InnMoth","InnHandle","InnFan","InnShutter","InnPanel","InnPiano","InnCase",
                                         "InnRoof","InnButton","InnCage")))


def assemble(spawn,body,box,props,light,glass,spill,cube):
    print_material=next(m for slot in props["Album"].get_editor_property("static_materials")
                        if "artwork" in (m:=slot.get_editor_property("material_interface")).get_name().lower())
    def place(key,x,y,z=0,yaw=0,scale=1.,tag=None,decor=False):
        actor=body(props[key],(x,y,z),yaw,scale if isinstance(scale,tuple) else (scale,)*3,tag)
        if key in ("Postcard","Album","Portrait"):
            c=actor.static_mesh_component
            for i in range(c.get_num_materials()):
                name=c.get_material(i).get_name().lower()
                if "glass" in name:c.set_material(i,glass)
                if key=="Portrait" and "artwork" in name:
                    # The wall-frame insert is a size card. Use the actual
                    # beach photograph included with the desktop frame.
                    c.set_material(i,print_material)
        if decor:actor.set_actor_enable_collision(False)
        return actor
    def bulb(x,y,z,power,radius,heat=3010,tag="WallLight",shadow=False):
        a=light(x,y,z,tag,power,radius,heat)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",shadow)
        c.set_editor_property("volumetric_scattering_intensity",.33)
        return a
    def bounce(x,y,z,power,radius,heat):
        c=bulb(x,y,z,power,radius,heat).get_component_by_class(u.PointLightComponent)
        c.set_editor_property("specular_scale",0.)
        c.set_editor_property("volumetric_scattering_intensity",0.)
    def dry(key,pos,size,yaw=0,pitch=0):
        a=box(key,pos,size,yaw=yaw,pitch=pitch)
        a.set_actor_enable_collision(False)
        return a
    def moulding(x,y,width,yaw,height):
        dry("StageOak",(x,y,13),(width,4,26),yaw)
        dry("StageOak",(x,y,99),(width,4,6),yaw)
        dry("StageOak",(x,y,height-14),(width,9,26),yaw)
    def wall(x,y,width,yaw=0,height=348):
        box("Brocade",(x,y,height*.5),(width,18,height),yaw=yaw)
        for j in (-1,1):
            moulding(x+(11*j if yaw else 0),y+(0 if yaw else 11*j),width,yaw,height)
    def floorlight(x,y,z,yaw,power=571):
        place("Tulip",x,y,z,yaw,1.04,decor=True)
        dx,dy={90:(-28,0),0:(0,28),180:(0,-28),-90:(28,0)}[yaw]
        bulb(x+dx,y+dy,z+22,power,531,2750)
    # Two 6 m double-height rooms flank a much lower run of inhabited rooms.
    # Both share the brass, tile and chandelier set, but the ballroom has
    # only one table and no lobby counter.
    for start in (-200,3800):
        lobby=start<0
        box("Poured",(start+800,0,-13),(1600,1600,23))
        box("Poured",(start+800,0,656),(1610,1610,22))
        for i in range(4):
            x=start+200+400*i
            for j in range(4):
                y=-600+400*j
                place("Inlay",x,y,-2.9,0,1.,decor=True)
                place("Coffer",x,y,597,0,1.,decor=True)
            for s in (-1,1):
                arch=i in ((0,2,3) if lobby else (1,2)) and (s<0 or not lobby)
                place("CornicedBay" if arch else "Marble",x,797*s,0,180 if s>0 else 0,1.,decor=True)
                if arch:
                    place("Drapes",x,762*s,38,180 if s>0 else 0,(1.46,1.,1.84),decor=True)
                    bulb(x,699*s,315,926 if lobby else 470,717,5840)
                elif i!=1:
                    floorlight(x,774*s,235,180 if s>0 else 0,720)
        for s in (-1,1):
            box("StageOak",(start+800,830*s,300),(1620,35,610))
            for d in (338,1262):
                place("Flute",start+d,532*s,0)
                bulb(start+d+48,497*s,66,264,363,2800)
        if lobby:
            for j in range(4):place("Marble",-200,-600+400*j,0,-90,1.,decor=True)
            box("Brocade",(-225,0,299),(24,1600,610))
        centre=start+800
        dry("Rail",(centre,0,535),(5,5,152))
        place("Pendant",centre,0,348,12,1.62,decor=True)
        bulb(centre,0,355,3350 if lobby else 3250,1085,3080,"InnChandelier" if not lobby else "WallLight",True)
        bulb(centre,0,484,1489,1046,3200)
        for dx in (-496,496):
            bulb(centre+dx,40,397,789 if lobby else 465,884,3640)
    # A thin walkable cap keeps contact with the imported marble, whose
    # ornamental insert has no simple collision.
    for x in (600,4600):box("Poured",(x,0,-2.5),(1600,1600,4.6))
    for x in (1400,3800):
        for s in (-1,1):
            wall(x,514*s,569,90,600)
            place("Flute",x+(-43 if x==1400 else 43),285*s,0,0,.99)
            floorlight(x+(-14 if x==1400 else 14),402*s,204,90 if x==1400 else -90,602)
        box("Brocade",(x,0,474),(27,475,258))
        dry("StageOak",(x,0,356),(53,492,25))
    for i in range(3):
        place("Crimson",74+i*518,0,.7,90,(1.32,1.,1.),decor=True)
    for s in (-1,1):
        # The guest wing extends beyond both halls, including behind the beds.
        for x in (1400,3800):
            wall(x,953*s,310,90)
        for x in (1383,3817,5383):
            for z,width in ((109,8),(391,14)):
                dry("StageOak",(x,s*513,z),(562,8,width),90)
        place("Portrait",1382,560*s,151,90,1.68,decor=True)
        place("Portrait",5382,554*s,156,90,1.61,decor=True)
    # West-facing desk. The two phones and the key are reachable from the
    # runner. The idle phone belongs to the voice pretending to work here.
    place("Porter",620,-437,0,0,1.,"InnLedger")
    place("Medallion",609,-768,171,0,1.66,decor=True)
    place("Taper",465,-385,111,14,.9,decor=True)
    bulb(465,-368,177,185,292,2300)
    place("Phone",732,-382,110,0,.89,"InnService")
    place("Album",588,-388,111,81,1.14,"InnBook")
    place("Porcelain",788,-406,111,14,.89,decor=True)
    place("Trolley",1097,-620,0,42,.83)
    place("Linen",1176,-484,0,4,.97)
    place("Books",928,-710,0,4,.89)
    place("Linen",912,-416,0,12,1.)
    place("Suitcase",310,-399,0,-28,.85)
    place("Cordon",615,-225,0,0,1.)
    place("Settee",598,680,0,180,1.23)
    place("Lounge",339,551,0,-121,.92)
    place("Tea",580,515,0,-6,1.22)
    place("Taper",590,514,61,37,.86,decor=True)
    place("Planter",855,637,0,26,2.)
    place("Bench",-70,331,0,-90,1.19)
    place("Trolley",-39,-405,0,62,.8)
    bulb(590,522,128,209,340,2310)
    # Six actual door leaves, cut through the original decorative back walls.
    # The south three are a connected service route through the building.
    box("Pile",(2600,0,-14),(2400,2210,28))
    box("Poured",(2600,0,358),(2405,2230,20))
    for i in range(10):
        x=1520+240*i
        for s in (-1,1):
            place("Runner",x,116*s,.8,0,(1.,.97,1.),decor=True)
            place("Cornice",x,116*s,340,0,(1.,.97,1.),decor=True)
    for s in (-1,1):
        yaw=180 if s>0 else 0
        wall(2600,1098*s,2420)
        box("Brocade",(2600,234*s,304),(2402,19,88))
        for j,x in enumerate((1800,2600,3400)):
            for a in (-260,260):
                box("Brocade",(x+a,234*s,130),(280,16,260))
                place("Wainscot",x+a,227*s,0,yaw,(280/240,1.,1.),decor=True)
            place("GuestFrame",x,234*s,0,yaw)
            place("GuestLeaf",x+45*s,236.5*s,0,yaw,1.,"InnLeaf"+str(2*j+int(s>0)))
            place("NightLamp",x-169,206*s,171,yaw,1.,decor=True)
            bulb(x-169,175*s,207,742 if j!=1 else 415,504,2940)
            place("Postcard",x+223,214*s,154,yaw,2.02,decor=True)
            place("Pendant",x+88,s*713,259,26,1.16,decor=True)
            bulb(x+88,s*713,251,(977,730,1249)[j],624,(2830,4210,3230)[j],shadow=True)
            floorlight(x+172,1083*s,184,yaw)
        for x in (2200,3000):
            if s<0:wall(x,-668,869,90)
            else:
                wall(x,494,524,90)
                box("Brocade",(x,928,302),(20,348,92))
    # One room per profession. A second object in each room points back to
    # the case on the bed, even when the player has left the ledger behind.
    for j,x in enumerate((1800,2600,3400)):
        place("Bedstead",x-233,-908,0,0,(1.,1.28,1.))
        place("Suitcase",x-225,-865,67,-7+8*j,.72,"InnCase"+str(j))
        place("Lamp",x-148,-571,58,34,.57,decor=True)
        place("Credenza",x-206,-567,0,0,.88)
        bulb(x-159,-543,117,222,303,2500)
        place("Crimson",x+14,-665,.3,0,(1.27,.89,.72),decor=True)
        place("Postcard",x-385,-735,174,-90,2.32,decor=True)
        place("Portrait",x-232,-1084,142,0,1.19,decor=True)
        place("Radiator",x+11,-1075,9,0,1.15)
        place("Album",x-257,-563,58,84+13*j,.9,decor=True)
        bounce(x-88,-713,201,303,476,3380)
    place("Porcelain",1605,-562,58,15,.81,decor=True)
    place("Books",2128,-533,0,90,.92)
    place("Taper",2811,-910,74,11,.56,decor=True)
    place("Porcelain",3677,-885,65,38,1.,decor=True)
    place("Piano",2021,-838,0,-8,.96)
    place("PianoSeat",2013,-611,0,16,1.12)
    place("Desk",2850,-886,0,90,.93)
    place("Cine",2840,-847,75,-39,3.71)
    place("Reel",2837,-937,74,9,1.16)
    place("Chair",2731,-829,0,-77,1.04)
    place("Desk",3627,-870,0,0,.83)
    place("Radio",3623,-873,65,0,1.35)
    place("Books",3734,-507,0,90,.92)
    place("Chair",3557,-735,0,-169)
    place("Closet",1514,644,0,-90)
    for i in range(4):place("Linen",1610+i*98,1010,0,5+11*i,1.19)
    place("Trolley",2007,590,0,94,.81)
    place("Lounge",2324,665,0,-56)
    place("Tea",2585,921,0,0,1.42)
    place("Porcelain",2597,894,71,4,.83)
    place("Settee",2713,596,0,0,.8)
    place("Cupboard",3654,840,0,90)
    place("Cabinet",3129,605,0,-90,.81)
    place("Box",3443,997,0,12)
    place("Suitcase",3570,468,0,50,.7)
    # The light switch is beside the piano. Throwing the opposite lamp
    # or aiming a held beam at its shade can draw the scout off the key.
    place("Piano",4009,-563,0,44,.92)
    place("Rocker",3822,-377,141,-90,2.3,"InnPiano")
    place("Lamp",4047,-490,110,14,.67,decor=True)
    bulb(3913,-358,181,250,301,2530)
    place("Tea",4600,0,1,0,1.54,"InnTable")
    place("Tiles",4594,0,78,6,4.02,"InnTiles")
    place("Passkey",4560,34,81,38,1.81,"InnKey")
    for i,(x,y,angle) in enumerate(((4614,-131,7),(4730,-8,95),(4487,-18,-83),(4578,159,174))):
        place("Chair",x,y,1,angle,1.07)
    place("Crimson",4600,0,.25,5,(2.67,.76,.6),decor=True)
    place("Credenza",4290,696,.5,180,1.19)
    place("Lamp",4305,693,79,180,.89,"InnSide")
    bulb(4311,607,178,0,480,3290,"InnShade",True)
    place("Medallion",4611,757,219,180,2.38,decor=True)
    place("Lounge",4974,-620,0,36,1.1)
    place("Bench",4889,667,0,180,1.11)
    place("Taper",4988,-503,0,1,1.51,decor=True)
    bulb(4977,-506,107,316,409,2360)
    for n in range(2):
        for part in ("Imago","ForeL","ForeR","HindL","HindR"):
            place(part,4600 if n==0 else 8250,0,145 if n==0 else -463,0,.34 if n==0 else .98,
                  "InnMoth"+str(n)+part,True)
    lift(place,bulb,box,dry,wall)
    plant(place,bulb,bounce,box,dry,body,spill,cube)
    spawn(u.PlayerStart,0,58,96,-14)


def lift(place,bulb,box,dry,wall):
    # Local X on the lift kit points towards +Y in the ballroom. Each
    # shutter runs in the reveal; the physical rear gate travels with the car.
    place("LiftHall",5400,0,0,90,1.,decor=True)
    for s in (-1,1):
        wall(5400,522*s,566,90,600)
        floor_y=s*205
        box("StageOak",(5401,floor_y,106),(22,69,212))
        place("Tulip",5383,364*s,188,90,1.3,decor=True)
        bulb(5308,364*s,217,934,644,2740)
    box("StageOak",(5401,0,106),(22,138,212))
    box("Brocade",(5401,0,406),(22,490,389))
    dry("StageOak",(5390,0,277),(52,532,23))
    place("Clockface",5370,0,325,90,2.17,decor=True)
    box("Rail",(5477,0,-11),(155,478,22))
    box("Poured",(5472,0,-335),(146,498,630))
    for y in (-242,0,242):
        box("StageOak",(5589,y,-175),(372,12,924))
    box("Poured",(5660,0,280),(237,508,28))
    for i,s in enumerate((-1,1)):
        y=120*s
        for face,key in enumerate(("CarL","CarR")):
            place(key,5402,y,0,90,1.,"InnSlide"+str(i)+str(face))
        bulb(5350,y,228,0,197,2650,"InnSignal"+str(i))
        box("Rail",(5661,y,-9),(210,226,18),"InnCar"+str(i))
        box("Rail",(5757,y,117),(9,223,236),"InnBack"+str(i))
        box("Rail",(5563,y,117),(8,222,236),"InnGate"+str(i))
        place("Meter",5650,228*s,99,180 if s>0 else 0,.54,"InnPanel"+str(i))
        box("StageOak",(5544,y,-339),(22,228,557))
        # This is one moving cabin. A fixed shaft bulb made the controls
        # disappear between stations, and the car had no ceiling.
        box("StageOak",(5661,y,243),(207,226,14),"InnRoof"+str(i))
        place("Rocker",5650,222*s,111,180 if s>0 else 0,1.85,"InnButton"+str(i))
        place("CageLight",5625,218*s,171,180 if s>0 else 0,.51,"InnCage"+str(i),True)
        bulb(5627,171*s,185,839,412,3110,"InnGlow"+str(i))
        bulb(5471,y,169,223,289,3240)
    # A solid wall separates the upper and lower landings. The abnormal
    # stop leads into the laundry, then down a sloped linen return.
    box("StageOak",(5782,0,92),(34,507,345))
    box("Poured",(6069,0,-317),(614,497,34))
    box("Poured",(6069,0,-42),(614,514,24))
    box("Masonry",(6069,-257,-338),(614,20,658))
    box("Masonry",(6069,259,-484),(614,18,270))
    box("Masonry",(6373,0,-193),(19,507,282))
    box("Masonry",(5862,258,-185),(197,22,280))
    box("Pile",(6072,0,-630),(625,500,20))
    place("Linen",5900,-169,-300,9,1.2)
    place("Linen",6006,-150,-300,-12)
    place("Rack",6310,-122,-300,90,1.)
    place("Linen",6289,-14,-300,70,1.14)
    place("Linen",6295,47,-300,98,.89)
    place("Trolley",6287,179,-300,87,.78)
    place("DividerCloth",5876,213,-300,0,.78,decor=True)
    place("CageLight",6346,104,-129,90,.69,decor=True)
    place("Steam",6139,-234,-279,0,.85,decor=True)
    place("Junction",6329,-44,-120,90,.79,decor=True)
    bulb(6260,94,-130,367,370,2770)
    length=hypot(800,320)
    for x in (5981,6347):
        dry("Rail",(x,650,-368),(length,6,7),yaw=90,pitch=-degrees(atan2(320,800)))
        for i in range(5):
            dry("Rail",(x,280+180*i,-269-72*i),(5,5,88))
    bulb(6163,576,-237,519,486,4190)
    bulb(6038,5,-92,631,523,4210)
    bulb(6021,0,-405,882,585,2970)
    box("Rail",(6164,650,-472),(length,403,22),yaw=90,pitch=-degrees(atan2(320,800)))
    for x in (5954,6376):
        box("Masonry",(x,644,-166),(20,796,319))
        if x<6000: box("Masonry",(x,644,-492),(20,798,332))
    box("Poured",(6164,663,-17),(445,840,34))
    box("Masonry",(6160,1200,-304),(440,24,643))
    box("Masonry",(5948,1121,-304),(20,170,643))
    box("BayFloor",(6170,1124,-632),(436,157,24))
    bulb(6163,814,-182,383,518,3840)
    # The lower corridor exits towards the boiler room, the upper one
    # may only exit down the chute. Close the exposed edges below the ramp.
    box("Rail",(6374,568,-500),(18,631,256))
    box("Masonry",(6370,-713,-343),(26,903,607))


def plant(place,bulb,bounce,box,dry,body,spill,cube):
    # Industrial loop below the hotel. Boiler placement creates two distinct
    # lanes with a crossover in front of the pressure manifold.
    box("BayFloor",(7618,0,-637),(2492,2404,34))
    box("Poured",(7618,0,-37),(2512,2428,36))
    for s in (-1,1):
        box("Masonry",(7620,1205*s,-341),(2494,24,590))
        box("Masonry",(8864,689*s,-341),(28,1034,590))
        for i,x in enumerate((6618,7034,7452,7870,8288,8706)):
            place("PipeTray",x,995*s,-145,0,1.,decor=True)
            place("Manifold",x,1146*s,-443,90 if s<0 else -90,1.04,decor=True)
            if i%2==int(s>0):
                place("CageLight",x,1157*s,-295,180 if s>0 else 0,.59,decor=True)
                bulb(x,1030*s,-246,1222 if i!=3 else 672,723,4030 if s<0 else 2530)
        place("Boiler",7463,408*s,-620,0 if s<0 else 180,.98)
        place("Vessel",8170,340*s,-620,18,.96)
        place("Pallet",8533,1027*s,-620,18,.87)
        place("Mound",8550,1032*s,-608,18,(.72,.67,2.1),decor=True)
        # The active discharge and warning light are tied to the same clock.
        place("Steam",7480,1117*s,-599,0 if s<0 else 180,.86,decor=True)
        place("Radiator",7034,1165*s,-599,0 if s<0 else 180,1.35)
        place("Junction",8230,1179*s,-532,180 if s>0 else 0,1.31,decor=True)
        for x in (6864,7832,8430):
            dry("Rail",(x,993*s,-99),(7,61,85))
        for x in (7202,7904):
            place("CageLight",x,671*s,-167,90,.63,decor=True)
            dry("Rail",(x,671*s,-106),(4,4,100))
            bulb(x,671*s,-221,1570,680,4980 if s>0 else 2850,shadow=True)
        bounce(7025,382*s,-436,566,704,3340)
        bounce(7958,638*s,-427,397,640,4770)
        bulb(7490,834*s,-403,0,468,2280,"InnHeat"+str(int(s>0)))
        puddle=body(cube,(7625,779*s,-619),7*s,(2.04,1.28,.008),None,spill)
        puddle.set_actor_enable_collision(False)
    place("Toolbox",6568,-881,-523,7,.79)
    place("Rubble",6813,-1125,-624,27,(1.14,1.28,.5),decor=True)
    place("Rubble",8510,-973,-622,41,(1.27,1.32,.64),decor=True)
    place("Hose",8530,1032,-570,0,.84,decor=True)
    place("Cables",8842,605,-481,90,1.11,decor=True)
    place("Steam",8824,652,-612,90,1.26,decor=True)
    place("CageLight",8821,715,-294,90,.71,decor=True)
    bulb(8659,747,-285,1343,676,2580)
    # Center line deliberately blocked. Either outer passage leads to
    # the exhaust, and both connect behind the boilers.
    place("Vessel",7463,0,-620,0,(1.37,1.69,1.36))
    box("Rail",(7470,0,-514),(166,434,212))
    place("Meter",7328,0,-505,90,1.05,"InnPressure")
    place("Bleed",7304,0,-499,0,1.63,"InnHandle")
    place("Manifold",7354,0,-571,0,.83,decor=True)
    bulb(7190,15,-410,803,522,2930,shadow=True)
    place("Rack",6480,-1029,-620,-90,1.0)
    place("ToolCart",6625,-864,-620)
    place("Lamp",6646,-847,-532,90,.72,"InnBait")
    bulb(6644,-842,-424,73,677,4590,"InnBaitBulb")
    place("Hoist",6897,479,-620,-17,1.)
    place("Cask",6800,415,-620)
    place("Sack",6840,317,-620,-13,1.29)
    for i,x in enumerate((6740,8050,8470)):
        dry("Rail",(x,0,-90),(19,2385,56))
        bulb(x,(-1)**i*106,-202,1050,816,4420 if i!=2 else 2610)
    place("CageLight",8818,-369,-313,90,.7,decor=True)
    place("Fan",8823,-391,-492,90,1.53,"InnFan",True)
    place("CabinetSwitch",8793,-387,-522,90,1.14,"InnStarter")
    bulb(8698,-379,-339,825,496,4270)
    box("Shutter",(8862,0,-460),(18,346,320),"InnShutter")
    box("Masonry",(8866,0,-177),(36,356,253))
    # A service stair is visible beyond the exhaust instead of
    # another sealed corridor. The turn leads into the next stairwell.
    box("Poured",(9072,0,-635),(418,369,30))
    box("Poured",(9174,1046,-313),(590,396,26))
    box("Masonry",(8876,702,-166),(25,1070,923))
    box("Masonry",(9404,322,-162),(25,1053,940))
    box("Masonry",(9202,-182,-166),(670,22,950))
    box("Masonry",(8876,0,125),(25,355,350))
    box("Masonry",(9180,1252,0),(634,22,666))
    box("Masonry",(9470,1054,-4),(25,422,657))
    box("Masonry",(9225,531,308),(780,1494,28))
    box("Poured",(9101,504,-476),(hypot(700,320),369,24),yaw=90,pitch=degrees(atan2(320,700)))
    for i in range(20):
        dry("Poured",(9101,172.5+35*i,-615+16*(i+1)),(370,35,22))
        dry("Rail",(9101,156+35*i,-603+16*i),(369,3,3))
    for side in (-1,1):
        dry("Rail",(9101+side*174,505,-368),(hypot(700,320),5,6),yaw=90,pitch=degrees(atan2(320,700)))
        for i in range(6):
            dry("Rail",(9101+side*174,195+126*i,-556+57.6*i),(4,4,112))
    box("Masonry",(9375,512,-327),(175,670,602))
    box("Masonry",(9355,0,-334),(168,349,572))
    place("Phone",9110,1230,-213,180,1.13,"InnReceiver")
    place("CageLight",9109,1227,28,180,.75,decor=True)
    place("Junction",9418,1218,-233,180,1.11,decor=True)
    place("Steam",8904,449,-326,-90,1.61,decor=True)
    place("Cables",9250,491,-208,90,1.28,decor=True)
    place("CageLight",8932,432,-210,-90,.66,decor=True)
    bulb(9022,0,-389,585,504,2990)
    bulb(8990,357,-238,725,509,3810,shadow=True)
    bounce(9120,207,-431,465,534,3090)
    bulb(9130,974,-63,941,753,4670)
