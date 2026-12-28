"""Level 9. The dark street runs +X, the matching houses face +Y.
Door leaves, stairs and loft openings use the kit's actual hinges/grid.
"""
from math import sin, cos
import unreal as u

HOMES=((2080,-1640,0),(5080,-1640,0),(3580,1690,180))


def assemble(spawn,body,box,models,kit,sets,houses,home,roads,garage,cube,spill,sky_mat,light):
    props={**models,**kit,**sets,**houses,**home,**roads,**garage}
    decoration={"Grass","Beech","Alder","Ginkgo","Shrub","Branches","Corn","Portrait","Album","Drapes","Sconce",
                "YardHose","Grate","Gutter","LightSwitch","Porcelain","Quoin","Flue","Gable","Roofing","Lamp"}
    def place(name,x,y,z,yaw=0,scale=1.,tag=None):
        size=scale if isinstance(scale,tuple) else (scale,)*3
        actor=body(props[name],(x,y,z),yaw,size,tag)
        if name in decoration and not tag:actor.set_actor_enable_collision(False)
        return actor
    def glow(x,y,z,name,lm,reach,temp,shadow=False):
        obj=light(x,y,z,name,lm,reach,temp)
        c=obj.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",shadow)
        if name=="ReceiverGlow":c.set_editor_property("specular_scale",.018)
        c.set_editor_property("volumetric_scattering_intensity",.22)
        return obj
    def down(x,y,z,yaw,pitch,lm,temp,reach,cone,tag):
        obj=light(x,y,z,"Mains",lm,reach,temp)
        obj.set_actor_rotation(u.Rotator(roll=0,yaw=yaw,pitch=pitch),False)
        obj.set_editor_property("tags",[u.Name(tag)])
        c=obj.get_component_by_class(u.SpotLightComponent)
        c.set_editor_property("inner_cone_angle",cone*.52)
        c.set_editor_property("outer_cone_angle",cone)
        c.set_editor_property("volumetric_scattering_intensity",.91)
        return obj
    def house(index,cx,cy,axis):
        sign=1 if axis==0 else -1
        def item(name,x,y,z=0,yaw=0,scale=1.,tag=None):
            return place(name,cx+sign*x,cy+sign*y,z+40,axis+yaw,scale,tag)
        def point(x,y,z,tag,lm,reach,temp,shadow=False):
            return glow(cx+sign*x,cy+sign*y,z+40,tag,lm,reach,temp,shadow)
        floors=2 if index==2 else 1
        box("Poured",(cx,cy,10),(1206,804,24))
        # The module contains an actual opening and window sill. Doors are
        # separate moving mesh actors. Every house has a second way out.
        for floor in range(floors):
            z=280*floor
            for x in range(-500,600,200):
                for y in (-300,-100,100,300):
                    if floor and y==-300 and x in (-100,100): continue
                    item("Boards",x,y,z)
                for side in (-1,1):
                    # Behind the stair stringer there is no landing. Keep the
                    # rear door one module beyond the stair, in the hall.
                    door_x=300 if index==2 and side<0 else -100*side
                    if not floor and x==door_x:
                        item("Jamb",x,side*400,z,0 if side==1 else 180)
                        item("Leaf",x-side*45,side*398,z,0 if side==1 else 180,
                             tag="HouseDoor"+str(index*2+(side<0)))
                        item("Stoop",x,side*400,z,0 if side==1 else 180)
                        if side>0:item("Awning",x,400)
                        item("Sconce",x+side*74,side*421,172,0 if side==1 else 180,.9)
                        if side>0:
                            point(x+74,463,183,"Porch",137 if index!=2 else 332,482,2820,True)
                            item("Planter",x+81,543,0,24)
                        continue
                    if floor and side==1 and abs(x)==100:
                        # One wide centre window in front of the receiver.
                        if x<0:item("Casement",0,400,z,0,(2.,1.,1.))
                        continue
                    window=x in (-300,300)
                    item("Casement" if window else "Cladding",x,400*side,z,0 if side==1 else 180)
                    if window and x==300 and side==1 and floor==0:
                        item("Drapes",x,371,z+4,180,.96)
            for side in (1,-1):
                for y in (-300,-100,100,300):
                    item("Casement" if y==(100 if side==1 else -100) else "Cladding",600*side,y,z,-90*side)
                item("Quoin",600*side,400,z,90 if side<0 else 0)
                item("Quoin",-600*side,-400,z,-90 if side<0 else 180)
            if floor:item("Well",-200,-400,z)
            if not floor:
                for y in (-300,-100,100,300):
                    if index!=2 or y!=-300:
                        item("Passage" if y==100 else "Partition",-200,y,z,90)
                    if index!=2:item("Passage" if y==-100 else "Partition",200,y,0,90)
                if index==2:item("Steps",-200,-400)
            else:
                for y in (-300,-100,100,300):item("Passage" if y==100 else "Partition",-200,y,z,90)
        top=280*floors
        for x in range(-500,600,200):
            for y in (-300,-100,100,300):item("Boards",x,y,top)
            item("Roofing",x,0,top,0,(1.015,1.87,1.12))
        for side in (-1,1):item("Gable",600*side,0,top,-90*side,(2.,1.,1.22))
        item("Flue",493 if index!=1 else -491,-110,top)
        item("Counter",-416,-341,0)
        item("Hanging",-414,-361,134)
        item("ColdBox",-546,-205,0,-90)
        item("Porcelain",-476,-336,90,42)
        item("Planter",-549,334)
        item("Portrait",-216,-120,113,90)
        item("Lounge",-504,171,0,-117,.72)
        item("Tea",-382,143,0,14,.9)
        if index==2:
            item("Settee",533,45,0,90)
            item("Tea",442,283,0,13,.73)
            item("Lamp",442,283,36,12,.66)
            item("Books",282,349,0,180)
            item("Album",13,324,0,137)
            item("Phone",-213,248,114,90,1.,"StreetTelephone")
            item("Cupboard",-516,-249,280,-90,.83)
            item("Cot",-475,232,280,90)
            item("Closet",537,-199,280,90)
            item("Credenza",123,351,280,180)
            item("TV",122,344,346,180,1.22,"StreetMonitor")
            item("Lamp",190,351,346,145,.68)
            item("Settee",34,53,280)
            item("Tea",-64,144,280,15,.75)
            item("Portrait",-212,-5,395,90)
            item("Box",417,-248,280,9,1.16)
            item("Box",498,-276,280,44)
            item("Box",470,-281,314,-12,.82)
            point(123,300,369,"ReceiverGlow",48,337,7800,True)
            point(-314,-281,130,"StairLight",99,437,3720)
            point(270,-253,399,"StairLight",119,496,3230)
            item("Credenza",161,279,0,90)
            item("Inspection",161,270,66,-9,1.,"Torch")
        else:
            side="East" if index else "West"
            item("Radio",-403,-57,75,180,1.08,"StreetRadio"+side)
            item("Desk",-404,-55,0,0,(.9,.85,.95))
            item("Lamp",-471,-46,75,38,.61)
            item("Album",-340,-42,75,45,.8)
            item("Books" if not index else "Cabinet",291,-342,0,0,.92)
            item("Cot",507,219,0,0 if not index else 180)
            item("Credenza",534,-95,0,90)
            item("Tape",527,-49,66,90,1.52,"StreetTape"+side)
            item("Portrait",582,-191,108,-90)
            item("Album",533,-148,66,95 if index else 71,.86)
            item("Porcelain",532,-92,66,-81,.76)
            item("LightSwitch",582,-2,107,-90)
            item("Lounge",331,13,0,32 if index else 52,.62)
            item("Box",450,-315,0,13,1.3)
            item("Suitcase",268,279,0,90,.68)
            item("Closet",-29,-344,0,0,.91)
            item("Sconce",573,-95,165,90)
            item("YardHose",-155,-428,72,180)
            item("Meter",308,-426,98,180,1.,"StreetFuse" if not index else None)
            if index:item("Planter",-317,-477,-37,23,1.6)
            point(-410,-32,142,"Tuner"+side,62,249,3390)
            point(500,-50,128,"TapeGlow"+side,55,201,3550)
            item("Rocker",6,413,130,0,2.,"StreetBell")
        # Light spilling through windows, no uniform ceiling fill.
        point(-300,263,166,"Bounce",88,573,5360)
        point(308,-290,148,"Bounce",77,615,6470)
        point(-11,234,183,"Bounce",58,422,3550)

    # Road crown at zero. The sidewalk and lawn meet the first porch tread.
    box("Asphalt",(3440,0,-12),(8980,760,24))
    for side in (-1,1):
        box("Verge",(3550,side*2085,-7),(9580,3410,20))
        for j in range(48):
            box("Poured",(-788+j*180,side*478,-2),(179.65,196,16))
        for j in range(42):
            place("Hedge",j*198-500,side*3040,0,0,(1.,1.,1.22+.08*sin(j)))
        for j in range(22):
            x=j*404-590
            place(("Alder","Ginkgo","Beech")[(j+side)%3],x,side*(3390+440*cos(j*5)),0,39*j,.52+.18*sin(j*9))
            for h in range(2):
                place("Grass",x+139*h,side*(637+70*cos(j*3+h)),1,41*j,(1.18,1.21,.64+.21*sin(j)))
            if j%2==0:place("Branches",x,side*(317+38*sin(j)),.4,j*31,.33+.18*cos(j))
        for j in range(14):
            place("Hedge",-460,side*(601+194*j),2,90,(1.,1.,1.27))
            place("Hedge",7480,side*(301+194*j),2,90,(1.,1.,1.27))
        for x in (910,3221 if side<0 else 2370,6130):
            place("Ginkgo" if side<0 else "Alder",x,side*962,0,7*x,.68)
            # The crown has no collision. A trunk must still stop a sprint.
            trunk=body(cube,(x,side*962,119),0,(.25,.25,2.35),"StreetTrunk")
            trunk.set_actor_hidden_in_game(True)
            trunk.static_mesh_component.set_cast_shadow(False)
            place("Shrub",x+135,side*805,-6,59,.31)
        for x in (1360,2850,4380,5840):
            place("Shrub",x,side*2460,-5,x,.44)
    for i,loc in enumerate(HOMES):house(i,*loc)
    for x,side in ((2080,-1),(5080,-1),(3580,1)):
        place("Letterbox",x-273,side*647,-19,0 if side<0 else 180,.95)
        place("Grate",x-246,side*333,-34.4,0)
        place("Pole",x+574,side*814,-42,95,.88)
    for i,(x,sy) in enumerate(((2310,-1),(4560,-1),(705,1),(3510,1),(6730,-1))):
        pole=place("Streetlight",x,sy*613,3,0 if sy<0 else 180,.91,
                   ("BulbWest","BulbEast")[i] if i<2 else None)
        if i<2 and "lamp_led" not in pole.static_mesh_component.get_material(1).get_name():
            raise RuntimeError("Level 9 requires the original separate lamp diffuser")
        down(x,sy*488,821,-sy*90,-69,3380 if i<2 else 2800,2910 if i!=3 else 3770,
             1710,56,("DropWest","DropEast","ApproachLamp","LandingLamp","GarageLamp")[i])
    for x,y,w,d in ((1080,-193,328,143),(1788,84,598,184),(3834,297,458,92),(4890,-267,310,165),(5985,38,690,201)):
        actor=body(cube,(x,y,-.6),0,(w/100,d/100,.019),"StreetWater",spill)
        actor.set_actor_enable_collision(False)
    place("Bicycle",3890,959,3,75)
    place("Van",4470,274,0,82)
    place("Hydrant",5434,-560,4,41,.77)
    place("Manhole",910,203,-.3,25)
    # A pulled-off wheel, two open cases and a handcart make a break in
    # the street silhouette. Keep the unpainted carriageway unobstructed.
    place("Wheel",4742,472,6,117,.86)
    place("Toolbox",4789,404,6,-8,.8)
    place("Box",4243,485,6,-19,.92)
    place("Box",4299,472,6,28,1.09)
    place("Trolley",4192,513,6,-23,.73)
    place("Branches",1470,177,.65,43,.56)
    place("Branches",1697,140,.7,149,.32)
    place("Branches",3450,-294,1,38,.47)
    place("Bench",4620,1257,3,191,1.15)
    place("Waste",4720,1184,3,-7)
    place("Box",4685,1256,4,6)
    # Garage crank and floor contact. The far fence slides into the hedge.
    place("Shed",6600,1420,3,180)
    place("TiltDoor",6600,1122,228,180,1.,"StreetShutter")
    place("CabinetSwitch",6433,1099,99,180,.8,"StreetWinch")
    place("Toolbox",6497,1619,18,145)
    place("Wheel",6710,1598,18)
    place("Rack",6725,1459,18,90,.74)
    place("Sconce",6600,1095,245,180)
    box("Rail",(6600,1493,19),(131,122,3),"StreetPlate")
    glow(6580,1385,217,"GarageInside",270,529,3690,True)
    glow(6560,1057,221,"GarageTorch",242,430,2950,True)
    place("Paddock",7480,0,0,90,1.,"StreetGate")
    # The hedges turn into a short farm lane past the sliding fence.
    for side in (-1,1):
        for i in range(7):
            place("Hedge",7633+i*198,side*317,0,0,(1.03,1.,1.1))
    for i in range(35):
        place("Corn",8010+(i%5)*367,-1010+(i//5)*346,-2,i*51,1.1)
    box("Shingle",(8550,0,-9),(1440,3630,18))
    down(8370,0,805,180,-62,8530,5600,1912,59,"FieldLamp")
    # Match the previous level's portal. Recessed lamp gives the dead end depth.
    place("Portal",256,0,0,-90)
    place("Liner",256,0,0,-90)
    box("Shutter",(-378,0,389),(22,1060,778))
    down(70,0,592,0,-75,740,3420,907,54,"TunnelLamp")
    sky=spawn(u.SkyLight,0,0,420).get_component_by_class(u.SkyLightComponent)
    sky.set_mobility(u.ComponentMobility.MOVABLE)
    sky.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    sky.set_cubemap(sets["Sky"])
    sky.set_light_color(u.LinearColor(.57,.73,.94,1))
    sky.set_intensity(.43)
    dome=body(u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Sphere"),(3740,0,0),0,(1500.,)*3,mat=sky_mat)
    dome.set_actor_enable_collision(False)
    dome.static_mesh_component.set_cast_shadow(False)
    moon=spawn(u.DirectionalLight,0,0,3250)
    moon.set_actor_rotation(u.Rotator(roll=0,pitch=-27,yaw=37),False)
    sun=moon.get_component_by_class(u.DirectionalLightComponent)
    sun.set_mobility(u.ComponentMobility.MOVABLE)
    sun.set_editor_property("light_color",u.Color(156,189,227,255))
    sun.set_intensity(.91)
    spawn(u.PlayerStart,132,46,94,-3)
