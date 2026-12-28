"""Level 10. A single wind pump feeds two channels, one uphill, one downhill."""
from random import Random
from math import sin
import unreal as u

MOVABLE={"FarmDoorL","FarmDoorR","FarmHead","FarmRotor","FarmPointer","GrainDoorL","GrainDoorR",
         "FarmWater","FarmFloatWest","FarmFloatEast","FarmWake","FarmVeil","FarmBrake","FarmVane",
         "FarmRibbon","FarmSpool","FarmTakeup"}
BARN=(7950,-2290)
PUMP=(3700,1300)
SHED=(1340,-1130)


def landscape(props,world,grain):
    rng=Random(2183)
    batches={}
    def put(key,x,y,z=0,angle=0,width=1.,height=1.):
        t=u.Transform()
        t.translation=u.Vector(x,y,z)
        t.rotation=u.Rotator(roll=0,pitch=0,yaw=angle).quaternion()
        t.scale3d=u.Vector(width,width,height)
        batches.setdefault(key,[]).append(t)
    # Leave a verge at both sides of the worn track. Cultivated patches fan
    # out behind the hedge, with open yards around the machinery and ponds.
    voids=[(*SHED,520,1190),(*PUMP,585,1270),(7950,-1820,1370,1740),(5680,0,440,1160),
           (1210,2380,650,850),(3180,-2370,630,910),(5760,2570,1000,800),
           (8560,2400,1280,935),(9080,800,500,700)]
    for x in range(-1450,11500,368):
        for sign in (-1,1):
            for i in range(14):
                y=sign*(615+i*365+sin(x*.004+sign)*79)
                if any(abs(x-a)<w and abs(y-b)<d for a,b,w,d in voids):continue
                put("Corn",x+rng.uniform(-13,13),y+rng.uniform(-49,49),-4,
                    rng.choice((0,90,180,270))+rng.uniform(-5,5),rng.uniform(1.02,1.15),rng.uniform(1.13,1.57))
    for sign in (-1,1):
        for i in range(53):
            x=-540+i*198
            put("Hedge",x,sign*(3820+11*rng.random()),-15,rng.uniform(-3,3),1.08,rng.uniform(1.15,1.56))
            if i%8 in (1,2,3,5):
                put("Poplar" if i%8!=5 else "Alder",x+rng.uniform(-96,96),sign*rng.uniform(4340,5550),
                    -32,rng.uniform(0,360),rng.uniform(.83,1.4),rng.uniform(.59,1.04))
            if i%3==0:
                put("Shrub",x,sign*rng.uniform(3740,4510),-29,rng.uniform(0,360),.72,rng.uniform(.49,.87))
        for i in range(39):
            put("Hedge",-590 if sign<0 else 9780,-3770+i*198,-9,90,1.08,rng.uniform(1.2,1.57))
            if rng.random()<.47:
                put(rng.choice(("Alder","Beech","Poplar")),rng.choice((-1560,11070)),-5520+290*i,-47,
                    rng.uniform(0,360),rng.uniform(.78,1.31),rng.uniform(.52,.98))
        for i in range(112):
            x=i*86+rng.uniform(-30,30)
            put("Grass",x,sign*rng.uniform(217,351),-4,rng.uniform(0,360),rng.uniform(.66,1.34),rng.uniform(.38,.98))
            if i%5==0:
                put("Shrub",x,sign*rng.uniform(303,387),-25,rng.uniform(0,360),rng.uniform(.19,.37),rng.uniform(.17,.37))
        for i in range(24):
            if (i in (2,3,4,18,19,20) and sign<0) or (i in (8,9,10,21,22) and sign>0) or i in (13,14):continue
            put("Paddock",i*400,sign*247,-3,rng.uniform(-2,2),1.01,rng.uniform(.83,1.))
        for i in range(50):
            x=rng.uniform(-40,9300)
            put("Grass",x,rng.uniform(-32,32),1,rng.uniform(0,360),rng.uniform(.21,.4),rng.uniform(.16,.41))
    for i in range(65):
        x,y=rng.choice((SHED,BARN))
        offset=rng.choice((-1,1))
        edge=rng.uniform(166,237) if x<2000 else rng.uniform(885,1034)
        put("Grass",x+edge*offset,y+rng.uniform(-185,482),-5,rng.uniform(0,360),rng.uniform(.65,1.1),rng.uniform(.43,1.))
    for i in range(35):
        side=rng.choice((-1,1))
        put("Grass",7950+side*rng.uniform(344,909),-1750+rng.uniform(0,185),-4,rng.uniform(0,360),1.,rng.uniform(.3,.84))
    for x,y in ((1880,850),(714,-1887),(4130,2190),(6800,-2345),(9280,-1000),(2980,1640)):
        put("Alder",x,y,-45,rng.uniform(0,360),.88,.97)
        put("Shrub",x-40,y+45,-58,rng.uniform(0,360),.58,.57)
    for i in range(24):
        put("Reeds",rng.uniform(5040,6430),rng.choice((1980,3210))+rng.uniform(-45,65),-47,rng.uniform(0,360),.62,rng.uniform(.37,.78))
    for i in range(19):
        put("Branches",rng.uniform(400,9080),rng.choice((-1,1))*rng.uniform(145,213),3,rng.uniform(0,360),.39,.43)
    for key,group in batches.items():
        count=u.DAMapAuthor.plant(world,props[key],grain if key=="Corn" else None,group,key in ("Hedge","Paddock"))
        if count!=len(group):raise RuntimeError("Missing planting "+key)
        u.log(f"Field: {count} {key}")


def assemble(spawn,body,box,props,cube,spill,liquid,cloud,overcast,grain,earth,siding,light,world):
    def place(name,x,y,z=0,yaw=0,scale=1.,tag=None,decor=False):
        size=scale if isinstance(scale,tuple) else (scale,)*3
        override=siding if name in ("Barn","BarnLeft","BarnRight") else earth if name=="Mound" else None
        obj=body(props[name],(x,y,z),yaw,size,tag,override)
        if decor:obj.set_actor_enable_collision(False)
        return obj
    def lamp(x,y,z,tag,power,reach,kelvin=3240):
        obj=light(x,y,z,tag,power,reach,kelvin)
        c=obj.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",True)
        c.set_editor_property("volumetric_scattering_intensity",.38)
        return obj
    def water(x,y,w,d,z,tag=None):
        obj=body(cube,(x,y,z),0,(w/100,d/100,.018),tag,liquid if tag else spill)
        obj.set_actor_enable_collision(False)
        obj.static_mesh_component.set_cast_shadow(False)
    landscape(props,world,grain)
    body(cube,(4480,0,-17),0,(320.,250.,.34),"Tilled",earth)
    body(cube,(4590,0,-5),0,(105.,4.37,.15),"FarmPath",earth)
    for x,y,w,d in ((686,91,310,53),(1135,-101,455,69),(2780,91,351,41),(3910,-112,261,54),
                    (5620,96,629,78),(6907,-93,291,48),(7968,104,741,71),(8752,-109,456,69)):
        water(x,y,w,d,1.9)
    water(5740,2590,1420,1250,-.32)
    place("FarmWell",5330,1660,0,24)
    place("Silos",8500,2570,0,179)
    place("Tankhouse",3090,-2500,0,-12)
    place("Tractor",1260,1830,0,162)
    place("Trailer",1470,2630,0,-12)
    place("HandCart",7390,-1210,0,137)
    place("Bale",7300,-1510,0,7)
    place("Bale",7177,-1472,0,19)
    place("Bale",7264,-1488,53,-5)
    place("Cask",7490,-1598,0,22)
    place("Pallet",8580,-1345,0,-27)
    place("Cask",8589,-1337,15,56)
    place("Sack",8651,-1462,0,181)
    place("Sack",8652,-1550,0,-27)
    place("Bicycle",8780,-1500,0,96)
    place("Barrel",8515,-1544,0,32)
    place("Paddock",8876,-1093,0,11)
    place("Paddock",9278,-1014,0,12)
    place("Branches",7669,-574,1,47,1.,decor=True)
    place("Branches",7475,-725,1,13,.82,decor=True)
    place("Sconce",8428,-1750,333,0,1.22,decor=True)
    water(7537,-897,398,379,-.3)
    water(8417,-834,308,545,-.4)
    water(1338,-646,256,151,-.58)
    water(3650,650,571,292,-.41)
    place("HandCart",834,546,0,72)
    place("Cask",881,354,0,47)
    place("Hose",912,385,0,31,.85)
    place("Paddock",520,-265,0,0,.77)
    place("Barrow",1160,-826,0,47)
    place("Bale",1620,-1052,0,-18)
    place("Bale",1683,-1028,55,4,.86)
    place("Cask",1570,-812,0,96)
    place("FarmWell",9010,-1070,0,-34)
    # A shallow step, two asymmetric real hinges, belt case on the worktop.
    x,y=SHED
    place("Store",x,y,-27,scale=(1.,1.,1.15))
    for side,leaf in ((1,"L"),(-1,"R")):
        place("Store"+("Left" if side>0 else "Right"),x+side*73,y+126,1.75,scale=(1.,1.,1.15),tag="FarmDoor"+leaf)
    place("Desk",x,y-58,2,0,.92)
    place("Toolbox",x-21,y-40,75,7,1.3,"FarmBelt")
    place("Sack",x+118,y,2,83)
    place("Cask",x-106,y+48,2,46,.74)
    place("Sconce",x-109,y+131,157,0,.82,decor=True)
    lamp(x-101,y+151,166,"FarmPorch",196,453)
    lamp(x+12,y+22,204,"FarmWork",290,367,3690)
    # With the brake released the rotor spins on its *local* axle. A small
    # duplicate vane at hand height repeats the orientation on the tower.
    x,y=PUMP
    place("Tower",x,y)
    place("Vane",x,y,777,tag="FarmHead",decor=True)
    place("Rotor",x,y+66,777,tag="FarmRotor",decor=True)
    place("RelayBox",x-93,y-138,0,180,.94)
    place("CabinetSwitch",x+88,y-137,63,180,1.14,"FarmBrake")
    place("Bleed",x-93,y-162,86,90,1.23,"FarmVane")
    place("Vane",x-93,y-135,121,0,.23,"FarmPointer",True)
    place("Cask",x+105,y-137,0,0,.76)
    place("Branches",x-263,y-259,.2,53,1.14,decor=True)
    place("Barrow",x-406,y-85,0,154)
    place("Pallet",x+299,y-324,0,29)
    place("Wheel",x+309,y-331,15,137)
    place("Box",x+270,y-287,15,7)
    place("Sack",x+239,y-299,0,8)
    for i in range(9):
        place("Grass",x-340+i*86,y+174+(i%3)*34,-15,39*i,.71,decor=True)
    lamp(x-20,y-207,226,"FarmMotorLamp",318,558,3050)
    place("Sconce",x-24,y-180,214,180,.73,decor=True)
    box("Rail",(x-24,y-109,246),(5,142,4))
    place("Hose",x+179,y-62,0,17,1.42)
    place("Sack",x-182,y-104,0,34)
    for side,where in ((-1,"West"),(1,"East")):
        x,y=5620,side*747
        place("Channel",x,y,tag="Farm"+where)
        g=body(props["Gauge"],(x,y,22),0,(1.,1.,1.),"FarmFloat"+where,liquid)
        g.set_actor_enable_collision(False)
        place("Bleed",x-72,y-side*42,48,90,1.,decor=True)
        place("Hose",x+152,y,0,-28,1.25)
    place("Mound",3710,850,-104,tag="FarmWake",decor=True)
    # The farmhouse kit retains its physical sloped entry up to the loft.
    x,y=BARN
    place("Barn",x,y)
    place("BarnLeft",x,y+12,tag="GrainDoorL")
    place("BarnRight",x,y+12,tag="GrainDoorR")
    for i in range(-4,5):
        for j in range(-2,3):
            place("Boards",x+i*200,y+j*200,100)
    water(x,y+152,1720,760,149,"FarmWater")
    for i,j in ((-7,1),(-7,2),(-7,3),(-6,1),(7,4),(6,4),(6,3),(4,-3)):
        place("Bale",x+i*103,y+j*91,100,i*13)
    place("Desk",x-439,y+203,100,-8)
    place("Reel",x-414,y+229,179,133,1.22,"FarmFilm")
    place("Box",x-495,y+202,179,6)
    place("DividerCloth",x-498,y-16,100,-13)
    place("Cask",x-699,y-88,100,11)
    place("Rack",x+567,y-124,100,-4,1.08)
    place("Fan",x+570,y-86,186,-5,1.05,"FarmDry")
    place("Generator",x+411,y-88,100,41,1.18)
    place("ToolCart",x+204,y+165,100,-4)
    place("Cine",x+203,y+156,190,156,3.9,"FarmProjector")
    box("Rail",(x+202,y+153,247),(6,53,4),yaw=-24).set_actor_enable_collision(False)
    for a,b in ((210,172),(195,138)):
        box("Rail",(x+a-4,y+b,255),(3,4,20)).set_actor_enable_collision(False)
        box("Rail",(x+a,y+b,262),(13,2,2),yaw=-24).set_actor_enable_collision(False)
    place("Reel",x+210,y+172,248,66,1.13,"FarmTakeup",True)
    place("Reel",x+195,y+138,249,66,1.10,"FarmSpool",True)
    # Three field recorders. Audition tapes by walking up to each recorder.
    for i,(a,b) in enumerate(((-665,-275),(-132,385),(665,91))):
        place("Cask",x+a,y+b,100,i*24)
        place("Tape",x+a,y+b,190,90 if i==0 else -90 if i==2 else 180,1.8,"FarmTape"+str(i))
    # Expose the gust at eye height beside the fan.
    place("Drapes",x+690,y-77,110,0,(.34,.71,.81),"FarmRibbon",True)
    place("CageLight",x-423,y+136,445,90,.61,decor=True)
    lamp(x-411,y+177,386,"FarmBench",991,683,3000)
    lamp(x+434,y+71,351,"FarmDrier",868,614,4270)
    lamp(x+446,y+591,344,"FarmPorchBarn",746,888,2860)
    lamp(x-12,y-157,509,"FarmRafters",517,835,3410)
    # A lit miniature of the next town lies behind the retracting canvas.
    # No baked screenshot. Parallax changes as the player approaches.
    box("Canvas",(x,y-296,261),(519,5,313),"FarmVeil")
    box("Rail",(x,y-296,422),(561,14,13))
    box("Verge",(x,y-412,117),(543,214,31),"FarmScreen")
    for a,b,h in ((-181,-430,1.1),(-72,-467,.75),(58,-403,1.25),(172,-462,.93)):
        size=.225*h
        for side in (-1,1):
            place("Casement",x+a,y+b+side*91*size,133,0 if side==1 else 180,size,"VillageFacade")
            place("Partition",x+a+side*95*size,y+b,133,90,size,"VillageFacade")
        place("Roofing",x+a,y+b,133+280*size,90,(size*.98,size*.54,size*.62),"VillageFacade")
        place("Gable",x+a,y+b+92*size,133+280*size,0,(size*.49,size,size*.70),decor=True)
        place("Gable",x+a,y+b-92*size,133+280*size,180,(size*.49,size,size*.70),decor=True)
        place("Flue",x+a+10,y+b-4,136,0,size*.83,decor=True)
        place("Poplar",x+a-32,y+b+9,132,27,size*.26,decor=True)
        place("Shrub",x+a+26,y+b+23,129,16,size*.27,decor=True)
    lamp(x,y-350,285,"FarmTown",0,459,5280)
    projector=light(x+187,y+127,218,"Mains",0,873,4750)
    projector.set_actor_rotation(u.Rotator(roll=0,pitch=4,yaw=-116),False)
    projector.set_editor_property("tags",[u.Name("FarmBeam")])
    beam=projector.get_component_by_class(u.SpotLightComponent)
    beam.set_editor_property("outer_cone_angle",25.)
    beam.set_editor_property("inner_cone_angle",19.)
    beam.set_editor_property("volumetric_scattering_intensity",3.1)
    sky=spawn(u.SkyLight,0,0,430).get_component_by_class(u.SkyLightComponent)
    sky.set_mobility(u.ComponentMobility.MOVABLE)
    sky.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    sky.set_cubemap(cloud)
    sky.set_intensity(.26)
    dome=body(u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Sphere"),(4360,0,0),0,(1350.,)*3,mat=overcast)
    dome.set_actor_enable_collision(False)
    dome.static_mesh_component.set_cast_shadow(False)
    sun=spawn(u.DirectionalLight,0,0,4000,-33,-26).get_component_by_class(u.DirectionalLightComponent)
    sun.set_mobility(u.ComponentMobility.MOVABLE)
    sun.set_intensity(3.65)
    sun.set_editor_property("contact_shadow_length",.103)
    sun.set_editor_property("light_source_angle",2.4)
    sun.set_editor_property("light_color",u.Color(245,236,219,255))
    spawn(u.PlayerStart,132,46,96,-3)
