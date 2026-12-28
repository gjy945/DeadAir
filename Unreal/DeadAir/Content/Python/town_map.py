"""The street is a small playable set between distant rolling hills.
The glass walk connects the final hill to a suspended, walkable fairground.
"""
from random import Random
from math import atan2, degrees, hypot, sin
import unreal as u
import hills

WOOD={"Uniform","Mandible","WoodArmL","WoodArmR","WoodLegL","WoodLegR"}
FIGURES={*WOOD,"Patrol","Scanner",*(p+s for p in ("Femur","Shin") for s in ("FL","FR","RL","RR"))}
def figure_tag(name):
    return "TownNutcracker" if name=="Uniform" else "Town"+name


DYNAMIC={"TownGrille","TownRide","TownCrown","TownCurtain","TownPrism",
         *(figure_tag(name) for name in FIGURES)}
def moving(tag):
    return bool(tag and (tag in DYNAMIC or tag.startswith("TownLeaf")))


def countryside(props,world):
    rand=Random(941)
    groups={}
    def put(name,x,y,height,yaw,width,tall):
        t=u.Transform()
        t.translation=u.Vector(x,y,height+100*hills.height(x*.01,y*.01))
        t.rotation=u.Rotator(yaw=yaw,roll=0,pitch=0).quaternion()
        t.scale3d=u.Vector(width,width,tall)
        groups.setdefault(name,[]).append(t)
    for side in (-1,1):
        for i in range(31):
            x=-570+i*191
            put("Hedge",x,side*2730,-42,rand.uniform(-4,4),1.14,rand.uniform(1.47,1.86))
        for i in range(29):
            y=-2690+i*192
            # At the bridge the hedge is a low parapet. Keep it underneath
            # the first pane, but taller than a standing jump from the road.
            low=side>0 and abs(y)<306
            put("Hedge",-635 if side<0 else 5060,y,-8 if low else -42,90+rand.uniform(-3,3),1.17,.69 if low else 1.66)
        for i in range(82):
            x=rand.uniform(-8400,13400)
            y=side*rand.uniform(3500,11500)
            if i%7<4:
                put(rand.choice(("Alder","Beech","Poplar")),x,y,-102,rand.uniform(0,360),rand.uniform(.77,1.13),rand.uniform(.75,1.47))
            else:
                put("Boulder",x,y,-225,rand.uniform(0,360),rand.uniform(1.67,3.35),rand.uniform(1.,2.2))
    for i in range(2350):
        x=rand.uniform(-590,5180)
        y=rand.uniform(-2940,2940)
        if hills.path(x*.01,y*.01)>.15 or any(abs(x-a)<w and abs(y-b)<d for a,b,w,d in
           ((1600,-1100,330,257),(2700,1100,329,245),(3100,-725,1260,151),(4600,0,315,334))):continue
        put("Flowers" if i%4==0 else "Grass",x,y,-4,rand.uniform(0,360),rand.uniform(.65,1.31),rand.uniform(.25,.78))
    for x,y in ((155,1012),(1836,-1883),(2830,-1419),(1695,1874),(4815,-2032),(3545,1809),
                (350,-1780),(-702,733),(3230,2331),(4790,1566),(4191,-1865)):
        put("Beech" if x%2 else "Alder",x,y,-27,x%360,1.,rand.uniform(.74,1.1))
        for i in range(4):
            put("Shrub",x+rand.uniform(-151,178),y+rand.uniform(-112,153),-24,rand.uniform(0,360),.68,.62)
    for name,batch in groups.items():
        if u.DAMapAuthor.plant(world,props[name],None,batch,name=="Hedge")!=len(batch):
            raise RuntimeError("Incomplete town planting for "+name)
        u.log(f"Town planted {len(batch)} {name}")


def assemble(spawn,body,box,props,cube,spill,day,sky_mat,slope,walk,light,world):
    def place(name,x,y,z=0,yaw=0,scale=1.,tag=None,decor=False):
        obj=body(props[name],(x,y,z),yaw,scale if isinstance(scale,tuple) else (scale,)*3,tag)
        if decor:obj.set_actor_enable_collision(False)
        return obj
    def lamp(tag,x,y,z,power,reach,kelvin=3060,shadow=True):
        actor=light(x,y,z,"Town"+tag,power,reach,kelvin)
        c=actor.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",shadow)
        c.set_editor_property("volumetric_scattering_intensity",.46)
        return actor
    place("Hills",0,0).static_mesh_component.set_material(0,slope)
    countryside(props,world)

    def cottage(index,cx,cy,s):
        angle=0 if s>0 else 180
        def item(key,x,y,z=0,yaw=0,scale=1,tag=None,decor=False):
            return place(key,cx+s*x,cy+s*y,z+36,yaw+angle,scale,tag,decor)
        box("Poured",(cx,cy,7),(602,402,18))
        for x in (-200,0,200):
            for y in (-100,100):
                item("Boards",x,y)
                item("Boards",x,y,280)
            item("Roofing",x,0,280,scale=(1.008,1.,1.),decor=True)
            for side in (-1,1):
                face=0 if side==1 else 180
                if x==0:
                    item("Jamb",x,side*200,0,face)
                    item("Leaf",-side*45,side*198,0,face,tag="TownLeaf"+str(index*2+(side<0)))
                    item("Stoop",x,side*200,0,face)
                    if side==1:item("Awning",x,side*200,0,face,decor=True)
                else:item("Casement" if (x>0 and side>0) or index==1 else "Cladding",x,side*200,0,face)
        for side in (-1,1):
            for y in (-100,100):
                item("Casement" if side*y<0 and (index or side>0) else "Cladding",side*300,y,0,-90*side)
            item("Gable",side*300,0,280,-90*side,decor=True)
        item("Flue",186,-77,285,0,.77,decor=True)
        item("Closet",215,-155,tag="TownHide"+str(index))
        item("ClockLamp",76,213,decor=True)
        lamp("Porch"+str(index),cx+s*76,cy+s*249,230,258,562)
        item("Planter",95,287,0,26)
        item("Drapes",197,171,5,180,(.68,1.,1.),decor=True)
        if index==0:
            item("Piano",-175,-47,0,6,.93,"TownPiano")
            item("Clockface",-164,-187,173,0,1.63,decor=True)
            item("PianoSeat",200,91,0,111)
            item("Books",-277,-5,0,-90,.83)
            lamp("Pulse",cx-153,cy+19,166,440,313,2910)
            lamp("Inside0",cx+21,cy-68,265,605,511,3670)
        else:
            item("Bedstead",-169,30,0,90,.94)
            item("Credenza",251,33,0,90)
            item("Lamp",256,68,66,97,.72,decor=True)
            item("Album",245,21,66,100,1.12,decor=True)
            item("Portrait",-114,-185,98,0,1.32,decor=True)
            item("Inspection",257,-23,66,43,1.,"Torch")
            lamp("Inside1",cx-194,cy-59,174,483,438,2940)
    cottage(0,1600,-1100,1)
    cottage(1,2700,1100,-1)
    # A shortcut along the covered market, reached by a full flight of stairs.
    place("Steps",1970,-773,0)
    for i in range(10):
        x=2470+200*i
        place("Boards",x,-710,280)
        if i<7 and i%2==0:
            for side in (-1,1):
                place("Pillar",x,-710+side*82,-7,0,(.42,.42,.707))
        if i in (0,2,4,6):place("Paddock",x+100,-818,281,0,(1.,.62,.73))
    for i in range(3):
        place("Bandstand" if i!=1 else "PorchShop",2490+319*i,-677,0,0,.94)
    place("Recess",790,584,0,176)
    place("Bandstand",946,-1192,0,17,1.04)
    place("PianoSeat",882,-964,0,49)
    place("Planter",1030,-1093,0,123,.94)
    place("Pallet",253,776,0,-37)
    place("Box",260,768,15,28)
    place("Barrow",380,779,0,21)
    place("Recess",2840,-1231,0,14)
    place("Paddock",728,837,0,3)
    place("Paddock",368,921,0,-28)
    place("Paddock",1160,810,0,-9)
    place("Sack",1230,700,0,42)
    for i in range(10):
        x=3365+135*i
        place("Rubble",x,766,100*hills.height(x*.01,7.66)-12,i*47,(1.75,1.8,1.5),decor=True)
    for x,y in ((57,-334),(399,495),(1023,552),(1161,-467),(1780,613),(2417,-466),(1977,-1328),(3754,-625)):
        place("Shrub",x,y,100*hills.height(x*.01,y*.01)-16,x%173,(.34,.32,.23),decor=True)
    place("Planter",3316,706,5,11)
    place("Recess",355,-504,0,22)
    place("HandCart",1037,1034,0,5)
    place("Bicycle",2226,673,0,52)
    place("PianoSeat",3031,-2077,100*hills.height(30.31,-20.77),-81,1.12)
    place("Cask",1842,-499,0)
    place("Reel",1843,-498,90,46)
    # Keep the print visible through the cover. The GLB uses a glass
    # extension that Interchange otherwise imports as an opaque surface.
    place("Fountain",728,0,1,90,1.96)
    place("Dais",545,-61,0,5,.71)
    frame=place("Postcard",538,-57,106,83,1.41,"TownPrint").static_mesh_component
    for slot in range(frame.get_num_materials()):
        if "glass" in frame.get_material(slot).get_name().lower():frame.set_material(slot,walk)
    lamp("PrintLight",454,-98,170,137,227,4120,False)
    for i,(x,y) in enumerate(((734,153),(1675,162),(2166,48),(3221,-100),(351,-96))):
        wet=body(cube,(x,y,1.2),0,(2.12,1.48,.013),None,spill)
        wet.set_actor_enable_collision(False)
        wet.static_mesh_component.set_cast_shadow(False)
    for i,(x,y) in enumerate(((432,-341),(1282,365),(2107,-387),(2941,262),(3938,-424),(4665,407))):
        z=hills.height(x*.01,y*.01)*100
        place("Boulevard",x,y,z,0 if y<0 else 180,.61)
        lamp("Street"+str(i),x,y+(101 if y<0 else -101),z+431,1100,998,3210)
    # A tripod looks through the centre of the twin reservoirs to the castle.
    place("Tripod",2595,7,0,-90,1.,"TownTripod")
    place("Cine",2595,7,138,-90,1.72,"TownLens")
    for sign,side in ((-1,"Left"),(1,"Right")):
        place("GrainTank",4000,sign*1350,156,0 if sign<0 else 180,1.07)
        lamp("Beacon"+side,3540,sign*1110,696,0,887,2270)
        place("CageLight",3699,sign*1151,709,90,1.51,decor=True)
        place("Recess",4560,sign*473,241,180 if sign>0 else 0)
    place("Dais",4510,-152,240,4,1.)
    place("Prism",4510,-152,393,90,1.21,"TownPrism")
    lamp("Signal",4530,-137,406,0,472,4800)
    # The deck of the supplied drawbridge starts 10.8 m ahead of the gate.
    # Its lower lip meets the incline without a step. A single collision
    # surface avoids tiny seams between the reflected panes.
    z=1180
    start,end=4650,7230
    landing=z+32  # top of the drawbridge planks above the castle pivot
    incline=degrees(atan2(landing-240,end-start))
    ramp=body(cube,((start+end)*.5,0,(landing+240)*.5-5),0,(hypot(landing-240,end-start)/100,2.91,.106),"TownGlass",walk,incline)
    ramp.static_mesh_component.set_cast_shadow(False)
    for i in range(12):
        x=start+(end-start)*(i+.5)/12
        top=240+(landing-240)*(i+.5)/12
        for s in (-1,1):
            box("Rail",(x,s*142,top-3),(231,5,8),"SpanDetail",pitch=incline)
        box("Trim",(x,0,top-.8),(5,284,3),"SpanDetail",pitch=incline)
        if i%3==0:lamp("Bridge"+str(i),x,128,top+32,0,325,4230,False)
    # The town falls away beneath the full, solid gatehouse.
    place("Castle",8300,0,z,90)
    place("Grille",8300,0,z,90,1.,"TownGrille")
    for side in (-1,1):
        place("Curtain",7701,side*479,z+920,90,(1.4,.95,1.74),decor=True)
        place("CageLight",7706,side*431,z+415,90,2.4,decor=True)
        for i in range(8):
            y=side*(289+146*i)
            place("MossDrape",7703+31*sin(i),y,z+87+63*sin(i),92,(1.68,1.33,1.8+.86*sin(i*1.86)),decor=True)
            place("Rubble",7783,y,z-253,side*23*i,(3.28,3.29,6.32),decor=True)
    box("Cobble",(9760,0,z-41),(4160,3170,82))
    for s in (-1,1):
        lamp("Battlement"+str(0 if s<0 else 1),7552,s*464,z+323,330,1058,2970)
        lamp("Battlement"+str(2 if s<0 else 3),7820,s*1114,z+549,330,1248,5390)
        place("Turret",8270,s*1278,z-352,90,.69)
        place("Turret",11390,s*1320,z-301,-90,.53)
        for i in range(6):
            place("Rampart",8350+i*532,s*1492,z-150,0,(.67,.57,.41))
        place("Curtain",8991,s*271,z+529,-90,(1.44,1.,1.38),decor=True)
        for i in range(5):
            place("Boulder",8100+738*i,s*948,z-522,i*23,(4.3,3.86,3.52),decor=True)
            place("Ledge",7930+706*i,s*1252,z-387,i*31,(3.65,3.71,3.15),decor=True)
    for i in range(9):
        y=-1360+340*i
        place("Boulder",8176,y,z-560-56*sin(i*2.19),91+11*i,(4.8,3.61,3.74),decor=True)
        place("Granite",8030,y,z-712-77*sin(i*1.71),27*i,(3.7,3.64,4.7),decor=True)
    for i in range(4):
        place("Rampart",11731,-1590+i*804,z-230,90,(1.01,.59,.93))
    place("FairWheel",10432,1110,z,-94,.325,decor=True)
    place("RideBase",9820,-779,z,-23,.77)
    place("Roundabout",9820,-779,z,-23,.77,"TownRide",True)
    place("Cask",9419,-262,z,13)
    place("Recess",9500,-1324,z,13)
    place("Recess",10456,1097,z,193)
    place("PorchShop",9832,1174,z,176)
    place("Box",9770,1042,z,11)
    place("Cask",9560,1164,z,87)
    place("PianoSeat",9702,1082,z,163)
    place("Reel",9770,1038,z+34,149)
    place("Bleed",9419,-262,z+110,90,1.75,"TownBrake")
    place("Dais",9140,806,z,-90)
    # The striking clock is the only one in the courtyard. Seat its
    # housing on the pedestal, with the pillar supporting the dial.
    place("Clockface",9100,806,z+170,90,2.50,"TownBell")
    place("Pillar",9140,806,z+119,0,(1.09,1.09,.49))
    place("Lantern",9141,806,z+316,-43,1.,decor=True)
    lamp("Alarm",9023,774,z+218,248,432)
    lamp("Horse",9720,-755,z+212,1803,812,2600)
    # The miniature restores one of the two towers. Its position in the
    # negative is a changeable clue, not a fixed left/right solution.
    place("ModelTable",10190,488,z,90,1.)
    for sign,side in ((-1,"Left"),(1,"Right")):
        place("GrainTank",10184,488+sign*101,z+76,90,.101,"TownModel"+side)
    place("Castle",10189,488,z+77,90,.056,decor=True)
    lamp("Maquette",10187,489,z+274,683,389,3190)
    # A theatre bay and a raised proscenium are visible past the red cloth.
    for dx in (0,400):
        place("Canopy",10940+dx,0,z-16,0,(1.,1.33,.91),decor=True)
    for y in (-502,502):
        for x in (10758,11155,11535):
            place("Pillar",x,y,z)
            place("ClockLamp",x-51,y,z,90,1.22,decor=True)
            lamp("Hall"+str(x)+str(y),x-87,y,z+222,710,653,2830)
    place("KingSeat",11031,-224,z,90,1.43)
    place("Statue",10992,-224,z+80,90,3.94,"TownCrown")
    # The cloth closes a real opening. Wall returns prevent slipping
    # behind the stage from the sides of the courtyard.
    for center,width in ((-339,352),(406,218)):
        box("Masonry",(11382,center,z+186),(32,width,372))
    for side in (-1,1):
        box("Masonry",(11553,side*499,z+186),(373,32,372))
        place("Curtain",11349,side*393,z+366,90,(1.32,1.,1.08),decor=True)
    box("Masonry",(11722,0,z+186),(36,1004,372))
    place("Curtain",11380,65,z+373,90,(3.77,1.,1.26),"TownCurtain")
    for j in range(5):
        place("Boards",11549,-340+200*j,z+18)
    place("PianoSeat",11531,231,z+18,106)
    place("Piano",11543,-114,z+18,92,.81)
    lamp("Footlights",11556,82,z+278,0,411,3980)
    for piece in sorted(FIGURES):
        town=piece in WOOD
        place(piece,3630 if town else 9660,557 if town else 70,54 if town else z,
              90,5.27 if town else 1.63,figure_tag(piece),True)
    sky=spawn(u.SkyLight,0,0,430)
    sky.set_editor_property("tags",[u.Name("TownScatter")])
    lightbox=sky.get_component_by_class(u.SkyLightComponent)
    lightbox.set_mobility(u.ComponentMobility.MOVABLE)
    lightbox.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    lightbox.set_cubemap(day)
    lightbox.set_intensity(.51)
    dome=body(u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Sphere"),(4500,0,0),0,(1470.,)*3,"TownSky",sky_mat)
    dome.set_actor_enable_collision(False)
    dome.static_mesh_component.set_cast_shadow(False)
    sun=spawn(u.DirectionalLight,0,0,4100,-42,-29)
    sun.set_editor_property("tags",[u.Name("TownSun")])
    ray=sun.get_component_by_class(u.DirectionalLightComponent)
    ray.set_mobility(u.ComponentMobility.MOVABLE)
    ray.set_intensity(26.)
    ray.set_editor_property("contact_shadow_length",.112)
    ray.set_editor_property("light_source_angle",1.4)
    spawn(u.PlayerStart,24,17,96,0)
